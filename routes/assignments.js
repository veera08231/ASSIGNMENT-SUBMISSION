const express = require('express');
const db = require('../db/schema');
const { auth, staffOnly } = require('../middleware/auth');

const router = express.Router();

router.get('/', auth, async (req, res) => {
  try {
    const { role, id } = req.user;
    const { tag } = req.query;
    let where = '';
    let params = [];

    if (tag) {
      where = ' WHERE tags LIKE ?';
      params.push(`%${tag}%`);
    }

    if (role === 'staff') {
      const rows = await db.query(`
        SELECT a.*, u.name as staff_name
        FROM assignments a
        JOIN users u ON a.staff_id = u.id
        ${where}
        ORDER BY a.is_pinned DESC, a.deadline DESC
      `, params);
      return res.json(rows);
    } else {
      const rows_u = await db.query('SELECT department, year, section FROM users WHERE id = ?', [id]);
      const user = rows_u[0];
      
      const audienceFilter = `
        (a.department IS NULL OR a.department = ?) AND
        (a.year IS NULL OR a.year = ?) AND
        (a.section IS NULL OR a.section = ?)
      `;
      const studentParams = [user.department, user.year, user.section];
      
      const rows = await db.query(`
        SELECT a.*, s.id as submission_id, s.status as submission_status, s.submitted_at
        FROM assignments a
        LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = ?
        WHERE ${audienceFilter} ${tag ? ' AND tags LIKE ?' : ''}
        ORDER BY a.is_pinned DESC, a.deadline ASC
      `, [id, ...studentParams, ...(tag ? [`%${tag}%`] : [])]);
      res.json(rows);
    }
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

router.get('/:id', auth, async (req, res) => {
  try {
    const rows = await db.query('SELECT * FROM assignments WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/', auth, staffOnly, async (req, res) => {
  const data = Array.isArray(req.body) ? req.body : [req.body];
  const results = [];
  
  const connection = await db.pool.getConnection();
  await connection.beginTransaction();

  try {
    for (const a of data) {
      if (!a.title || !a.subject || !a.deadline) continue;
      const [r] = await connection.query(`
        INSERT INTO assignments (title, subject, description, deadline, department, year, section, staff_id, tags)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [a.title, a.subject, a.description || null, a.deadline, a.department || null, a.year || null, a.section || null, req.user.id, a.tags || null]);
      results.push({ id: r.insertId, title: a.title });
    }
    await connection.commit();
    res.status(201).json({ ok: true, count: results.length, assignments: results });
  } catch (err) {
    await connection.rollback();
    res.status(500).json({ error: 'Database error' });
  } finally {
    connection.release();
  }
});

router.patch('/:id/pin', auth, staffOnly, async (req, res) => {
  try {
    const { is_pinned } = req.body;
    const result = await db.query('UPDATE assignments SET is_pinned = ? WHERE id = ?', [is_pinned ? 1 : 0, req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
