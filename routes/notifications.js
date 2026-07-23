const express = require('express');
const db = require('../db/schema');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.get('/', auth, async (req, res) => {
  try {
    const { role, id } = req.user;
    const items = [];

    if (role === 'student') {
      const assignments = await db.query(`
        SELECT a.*, s.id as sub_id, s.status as sub_status
        FROM assignments a
        LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = $1
        WHERE s.id IS NULL OR s.status IN ('accepted','rejected','resubmit')
      `, [id]);

      const now = new Date();
      for (const a of assignments) {
        const d = new Date(a.deadline);
        const days = Math.ceil((d - now) / 86400000);
        if (days > 0 && days <= 3) {
          items.push({ type: 'reminder', text: `${a.title} due in ${days} days`, deadline: a.deadline });
        } else if (days <= 0 && !a.sub_id) {
          items.push({ type: 'late', text: `${a.title} deadline passed`, deadline: a.deadline });
        }
      }

      const statuses = await db.query(`
        SELECT s.status, a.title FROM submissions s
        JOIN assignments a ON a.id = s.assignment_id
        WHERE s.student_id = $1 AND s.status IN ('accepted','rejected','resubmit')
        ORDER BY s.submitted_at DESC LIMIT 10
      `, [id]);
      for (const r of statuses) {
        items.push({
          type: 'info',
          text: `Your submission for ${r.title} was ${r.status}.`,
          status: r.status
        });
      }
    } else {
      const late = await db.query(`
        SELECT a.title, COUNT(*) as c FROM submissions s
        JOIN assignments a ON a.id = s.assignment_id
        WHERE s.submitted_at > a.deadline AND s.status = 'pending'
        GROUP BY a.id, a.title
      `);
      for (const r of late) {
        items.push({ type: 'late', text: `${r.c} late submissions for ${r.title}` });
      }

      const pending = await db.query(`
        SELECT a.title, COUNT(*) as c FROM submissions s
        JOIN assignments a ON a.id = s.assignment_id
        WHERE s.status = 'pending'
        GROUP BY a.id, a.title
      `);
      for (const r of pending) {
        items.push({ type: 'info', text: `${r.c} submissions pending review for ${r.title}` });
      }
    }

    res.json(items.slice(0, 20));
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;