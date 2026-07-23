const express = require('express');
const db = require('../db/schema');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.get('/student', auth, async (req, res) => {
  try {
    const { id } = req.user;
    
    const [uProfile] = await db.query(`
      SELECT s.department, s.year, s.section, s.mentor_id, m.name as mentor_name 
      FROM users s
      LEFT JOIN users m ON s.mentor_id = m.id
      WHERE s.id = $1
    `, [id]);
    const audienceFilter = `
      (a.department IS NULL OR a.department = $1) AND
      (a.year IS NULL OR a.year = $2) AND
      (a.section IS NULL OR a.section = $3)
    `;
    const studentParams = [uProfile.department, uProfile.year, uProfile.section];

    const assignments = await db.query(`
      SELECT a.id, a.title, a.deadline, a.is_pinned,
             (SELECT status FROM submissions s WHERE s.assignment_id = a.id AND s.student_id = $4 ORDER BY version DESC LIMIT 1) as sub_status,
             (SELECT submitted_at FROM submissions s WHERE s.assignment_id = a.id AND s.student_id = $4 ORDER BY version DESC LIMIT 1) as sub_time
      FROM assignments a
      WHERE ${audienceFilter}
    `, [id, ...studentParams]);

    const now = new Date();
    let totalAssignments = assignments.length;
    let submittedAssignments = 0;
    let pendingAssignments = 0;
    let lateAssignments = 0;
    let pendingList = [];

    for (const row of assignments) {
      if (row.sub_status && ["accepted", "pending", "resubmit"].includes(row.sub_status)) {
        submittedAssignments++;
        if (row.sub_time && new Date(row.sub_time) > new Date(row.deadline)) lateAssignments++;
      } else {
        pendingAssignments++;
        pendingList.push({ ...row, daysLeft: Math.ceil((new Date(row.deadline) - now) / (1000 * 60 * 60 * 24)) });
        if (new Date(row.deadline) < now) lateAssignments++;
      }
    }

    const performancePerc = totalAssignments === 0 ? 0 : Math.round((submittedAssignments / totalAssignments) * 100);
    let performanceStatus = "Average";
    let smartStatus = "On Track";
    if (performancePerc >= 80) performanceStatus = "Good";
    else if (performancePerc < 50) { 
      performanceStatus = "Poor";
      smartStatus = "Needs Attention";
    }

    const leaderboard = await db.query(`
      SELECT name, points, register_no FROM users 
      WHERE role = 'student' 
      ORDER BY points DESC LIMIT 5
    `);

    const [rankResult] = await db.query(`
      SELECT COUNT(*) + 1 as rank FROM users 
      WHERE role = 'student' AND points > (SELECT points FROM users WHERE id = $1)
    `, [id]);

    const [weeklySubmitted] = await db.query(`
      SELECT COUNT(*) as c FROM submissions 
      WHERE student_id = $1 AND submitted_at >= NOW() - INTERVAL '7 days'
    `, [id]);

    const [weeklyPending] = await db.query(`
      SELECT COUNT(*) as c FROM assignments 
      WHERE deadline >= NOW() AND deadline <= NOW() + INTERVAL '7 days'
      AND id NOT IN (SELECT assignment_id FROM submissions WHERE student_id = $1)
    `, [id]);

    const [odStats] = await db.query(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected
      FROM od_requests 
      WHERE student_id = $1
    `, [id]);

    const notices = await db.query('SELECT title, content, created_at FROM notices ORDER BY created_at DESC LIMIT 3');

    const [attCount] = await db.query('SELECT COUNT(*) as c FROM attendance WHERE student_id = $1 AND status = $2', [id, 'od']);

    const heatmap = await db.query(`
      SELECT DATE(submitted_at) as date, COUNT(*) as count 
      FROM submissions 
      WHERE (student_id = $1 OR id IN (SELECT submission_id FROM submission_partners WHERE student_id = $2))
      AND submitted_at >= NOW() - INTERVAL '30 days'
      GROUP BY DATE(submitted_at)
    `, [id, id]);

    const rank = rankResult.rank;

    res.json({ 
      total: totalAssignments, 
      submitted: submittedAssignments, 
      pending: pendingAssignments, 
      late: lateAssignments, 
      performancePerc, 
      performanceStatus, 
      smartStatus,
      rank,
      points: req.user.points || 0,
      leaderboard,
      pendingList,
      heatmap,
      weekly: {
        submitted: parseInt(weeklySubmitted.c) || 0,
        pending: parseInt(weeklyPending.c) || 0
      },
      posts: {
        total: parseInt(odStats.total) || 0,
        approved: parseInt(odStats.approved) || 0,
        pending: parseInt(odStats.pending) || 0,
        rejected: parseInt(odStats.rejected) || 0
      },
      notices,
      od_attendance: parseInt(attCount.c) || 0,
      mentor_name: uProfile.mentor_name
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.get('/staff', auth, async (req, res) => {
  try {
    const currentStaffId = req.user.id;
    const [createdRows] = await db.query('SELECT COUNT(*) as c FROM assignments WHERE staff_id = $1', [currentStaffId]);
    const [totalRows] = await db.query("SELECT COUNT(*) as c FROM users WHERE role = 'student'");
    const [receivedRows] = await db.query("SELECT COUNT(DISTINCT CONCAT(assignment_id, '_', student_id)) as c FROM submissions");
    const [pendingRows] = await db.query("SELECT COUNT(*) as c FROM submissions WHERE status = 'pending'");
    const [postRows] = await db.query("SELECT COUNT(*) as c FROM projects WHERE status = 'pending'");
    const [lateRows] = await db.query(`
      SELECT COUNT(DISTINCT CONCAT(s.assignment_id, '_', s.student_id)) as c 
      FROM submissions s
      JOIN assignments a ON a.id = s.assignment_id
      WHERE s.submitted_at > a.deadline
    `);

    const [menteeRows] = await db.query("SELECT COUNT(*) as c FROM users WHERE mentor_id = $1", [currentStaffId]);
    const [menteePendingRows] = await db.query(`
      SELECT COUNT(*) as c FROM submissions s
      JOIN users u ON s.student_id = u.id
      WHERE u.mentor_id = $1 AND s.status = 'pending'
    `, [currentStaffId]);

    res.json({ 
      created: parseInt(createdRows.c) || 0, 
      received: parseInt(receivedRows.c) || 0, 
      pending: parseInt(pendingRows.c) || 0, 
      pending_posts: parseInt(postRows.c) || 0,
      late: parseInt(lateRows.c) || 0, 
      totalStudents: parseInt(totalRows.c) || 0,
      mentees: parseInt(menteeRows.c) || 0,
      menteePending: parseInt(menteePendingRows.c) || 0
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.get('/mentor', auth, async (req, res) => {
  try {
    const mentorId = req.user.id;

    const mentees = await db.query(`
      SELECT id, name, register_no, email, points 
      FROM users 
      WHERE mentor_id = $1 AND role = 'student'
    `, [mentorId]);

    const menteeStats = [];

    for (const student of mentees) {
      const [stats] = await db.query(`
        SELECT 
          COUNT(*) as total_subs,
          SUM(CASE WHEN status = 'accepted' THEN 1 ELSE 0 END) as accepted,
          SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
          SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected,
          SUM(CASE WHEN status = 'resubmit' THEN 1 ELSE 0 END) as resubmit
        FROM submissions 
        WHERE student_id = $1
      `, [student.id]);

      const flagged = await db.query(`
        SELECT s.id, a.title, s.status, s.submitted_at, s.reviewed_at
        FROM submissions s
        JOIN assignments a ON s.assignment_id = a.id
        WHERE s.student_id = $1 AND s.status IN ('rejected', 'resubmit')
        ORDER BY s.submitted_at DESC
      `, [student.id]);

      menteeStats.push({
        ...student,
        stats: stats || { total_subs: 0, accepted: 0, pending: 0, rejected: 0, resubmit: 0 },
        flagged
      });
    }

    const [globalStats] = await db.query(`
      SELECT 
        COUNT(DISTINCT s.id) as total_mentee_subs,
        SUM(CASE WHEN s.status = 'rejected' THEN 1 ELSE 0 END) as total_rejected,
        SUM(CASE WHEN s.status = 'resubmit' THEN 1 ELSE 0 END) as total_resubmit
      FROM submissions s
      JOIN users u ON s.student_id = u.id
      WHERE u.mentor_id = $1
    `, [mentorId]);

    res.json({
      mentees: menteeStats,
      summary: globalStats || { total_mentee_subs: 0, total_rejected: 0, total_resubmit: 0 }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;