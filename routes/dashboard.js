const express = require('express');
const db = require('../db/schema');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.get('/student', auth, async (req, res) => {
  try {
    const { id } = req.user;
    
    // Filter by student profile
    const [uProfile] = await db.query(`
      SELECT s.department, s.year, s.section, s.mentor_id, m.name as mentor_name 
      FROM users s
      LEFT JOIN users m ON s.mentor_id = m.id
      WHERE s.id = ?
    `, [id]);
    const audienceFilter = `
      (a.department IS NULL OR a.department = ?) AND
      (a.year IS NULL OR a.year = ?) AND
      (a.section IS NULL OR a.section = ?)
    `;
    const studentParams = [uProfile.department, uProfile.year, uProfile.section];

    // Assignment stats - only show assignments for this student's level
    const assignments = await db.query(`
      SELECT a.id, a.title, a.deadline, a.is_pinned,
             (SELECT status FROM submissions s WHERE s.assignment_id = a.id AND s.student_id = ? ORDER BY version DESC LIMIT 1) as sub_status,
             (SELECT submitted_at FROM submissions s WHERE s.assignment_id = a.id AND s.student_id = ? ORDER BY version DESC LIMIT 1) as sub_time
      FROM assignments a
      WHERE ${audienceFilter}
    `, [id, id, ...studentParams]);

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
    // Smart Status
    let performanceStatus = "Average";
    let smartStatus = "On Track";
    if (performancePerc >= 80) performanceStatus = "Good";
    else if (performancePerc < 50) { 
      performanceStatus = "Poor";
      smartStatus = "Needs Attention";
    }

    // Leaderboard (Top 5)
    const leaderboard = await db.query(`
      SELECT name, points, register_no FROM users 
      WHERE role = 'student' 
      ORDER BY points DESC LIMIT 5
    `);

    // Student Rank
    const [rankResult] = await db.query(`
      SELECT COUNT(*) + 1 as \`rank\` FROM users 
      WHERE role = 'student' AND points > (SELECT points FROM users WHERE id = ?)
    `, [id]);
    const rank = rankResult.rank;

    // Weekly Summary (Last 7 days)
    const [weeklySubmitted] = await db.query(`
      SELECT COUNT(*) as c FROM submissions 
      WHERE student_id = ? AND submitted_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
    `, [id]);
    const [weeklyPending] = await db.query(`
      SELECT COUNT(*) as c FROM assignments 
      WHERE deadline >= NOW() AND deadline <= DATE_ADD(NOW(), INTERVAL 7 DAY)
      AND id NOT IN (SELECT assignment_id FROM submissions WHERE student_id = ?)
    `, [id]);

    // OD Stats from new table
    const [odStats] = await db.query(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected
      FROM od_requests 
      WHERE student_id = ?
    `, [id]);

    // Latest Notice
    const notices = await db.query('SELECT title, content, created_at FROM notices ORDER BY created_at DESC LIMIT 3');

    // Attendance
    const [attCount] = await db.query('SELECT COUNT(*) as c FROM attendance WHERE student_id = ? AND status = "od"', [id]);

    // Heatmap data (last 30 days)
    const heatmap = await db.query(`
      SELECT DATE(submitted_at) as date, COUNT(*) as count 
      FROM submissions 
      WHERE (student_id = ? OR id IN (SELECT submission_id FROM submission_partners WHERE student_id = ?))
      AND submitted_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
      GROUP BY DATE(submitted_at)
    `, [id, id]);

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
        submitted: weeklySubmitted.c || 0,
        pending: weeklyPending.c || 0
      },
      posts: {
        total: odStats.total || 0,
        approved: odStats.approved || 0,
        pending: odStats.pending || 0,
        rejected: odStats.rejected || 0
      },
      notices,
      od_attendance: attCount.c || 0,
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
    const [createdRows] = await db.query('SELECT COUNT(*) as c FROM assignments WHERE staff_id = ?', [currentStaffId]);
    const [totalRows] = await db.query("SELECT COUNT(*) as c FROM users WHERE role = 'student'");
    const [receivedRows] = await db.query('SELECT COUNT(DISTINCT CONCAT(assignment_id, "_", student_id)) as c FROM submissions');
    const [pendingRows] = await db.query("SELECT COUNT(*) as c FROM submissions WHERE status = 'pending'");
    const [postRows] = await db.query("SELECT COUNT(*) as c FROM projects WHERE status = 'pending'");
    const [lateRows] = await db.query(`
      SELECT COUNT(DISTINCT CONCAT(s.assignment_id, "_", s.student_id)) as c 
      FROM submissions s
      JOIN assignments a ON a.id = s.assignment_id
      WHERE s.submitted_at > a.deadline
    `);

    const [menteeRows] = await db.query("SELECT COUNT(*) as c FROM users WHERE mentor_id = ?", [currentStaffId]);
    const [menteePendingRows] = await db.query(`
      SELECT COUNT(*) as c FROM submissions s
      JOIN users u ON s.student_id = u.id
      WHERE u.mentor_id = ? AND s.status = 'pending'
    `, [currentStaffId]);

    res.json({ 
      created: createdRows.c || 0, 
      received: receivedRows.c || 0, 
      pending: pendingRows.c || 0, 
      pending_posts: postRows.c || 0,
      late: lateRows.c || 0, 
      totalStudents: totalRows.c || 0,
      mentees: menteeRows.c || 0,
      menteePending: menteePendingRows.c || 0
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.get('/mentor', auth, async (req, res) => {
  try {
    const mentorId = req.user.id;

    // Get all mentees assigned to this mentor
    const mentees = await db.query(`
      SELECT id, name, register_no, email, points 
      FROM users 
      WHERE mentor_id = ? AND role = 'student'
    `, [mentorId]);

    const menteeStats = [];

    for (const student of mentees) {
      // Get submission stats for this student
      const [stats] = await db.query(`
        SELECT 
          COUNT(*) as total_subs,
          SUM(CASE WHEN status = 'accepted' THEN 1 ELSE 0 END) as accepted,
          SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
          SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected,
          SUM(CASE WHEN status = 'resubmit' THEN 1 ELSE 0 END) as resubmit
        FROM submissions 
        WHERE student_id = ?
      `, [student.id]);

      // Get flagged submissions (rejected or resubmit)
      const flagged = await db.query(`
        SELECT s.id, a.title, s.status, s.submitted_at, s.reviewed_at
        FROM submissions s
        JOIN assignments a ON s.assignment_id = a.id
        WHERE s.student_id = ? AND s.status IN ('rejected', 'resubmit')
        ORDER BY s.submitted_at DESC
      `, [student.id]);

      menteeStats.push({
        ...student,
        stats: stats[0] || { total_subs: 0, accepted: 0, pending: 0, rejected: 0, resubmit: 0 },
        flagged
      });
    }

    // Global mentor stats
    const [globalStats] = await db.query(`
      SELECT 
        COUNT(DISTINCT s.id) as total_mentee_subs,
        SUM(CASE WHEN s.status = 'rejected' THEN 1 ELSE 0 END) as total_rejected,
        SUM(CASE WHEN s.status = 'resubmit' THEN 1 ELSE 0 END) as total_resubmit
      FROM submissions s
      JOIN users u ON s.student_id = u.id
      WHERE u.mentor_id = ?
    `, [mentorId]);

    res.json({
      mentees: menteeStats,
      summary: globalStats[0] || { total_mentee_subs: 0, total_rejected: 0, total_resubmit: 0 }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
