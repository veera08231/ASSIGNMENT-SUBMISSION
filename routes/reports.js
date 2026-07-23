const express = require('express');
const db = require('../db/schema');
const { auth, staffOnly } = require('../middleware/auth');

const router = express.Router();

router.get('/', auth, staffOnly, async (req, res) => {
  try {
    const { department, year, section, assignment, from, to } = req.query;

    let sql = `
      SELECT
        a.id, a.title, a.subject,
        COUNT(s.id) as total,
        SUM(CASE WHEN s.status = 'accepted' THEN 1 ELSE 0 END) as accepted,
        SUM(CASE WHEN s.status = 'pending' THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN s.submitted_at > a.deadline AND s.id IS NOT NULL THEN 1 ELSE 0 END) as late
      FROM assignments a
      LEFT JOIN submissions s ON s.assignment_id = a.id
      WHERE 1=1
    `;
    const params = [];

    if (department) { sql += ` AND a.department = $${params.length + 1}`; params.push(department); }
    if (year) { sql += ` AND a.year = $${params.length + 1}`; params.push(Number(year)); }
    if (section) { sql += ` AND a.section = $${params.length + 1}`; params.push(section); }
    if (assignment) { sql += ` AND a.id = $${params.length + 1}`; params.push(Number(assignment)); }
    if (from) { sql += ` AND DATE(a.deadline) >= DATE($${params.length + 1})`; params.push(from); }
    if (to) { sql += ` AND DATE(a.deadline) <= DATE($${params.length + 1})`; params.push(to); }

    sql += ` GROUP BY a.id, a.title, a.subject, a.deadline ORDER BY a.deadline DESC`;

    const rows = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;