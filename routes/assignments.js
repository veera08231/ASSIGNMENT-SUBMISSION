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
      where = ' WHERE tags LIKE $1';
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
      const rows_u = await db.query('SELECT department, year, section FROM users WHERE id = $1', [id]);
      const user = rows_u[0];
      
      const audienceFilter = `
        (a.department IS NULL OR a.department = $1) AND
        (a.year IS NULL OR a.year = $2) AND
        (a.section IS NULL OR a.section = $3)
      `;
      const studentParams = [user.department, user.year, user.section];
      
      const rows = await db.query(`
        SELECT a.*, s.id as submission_id, s.status as submission_status, s.submitted_at
        FROM assignments a
        LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = $4
        WHERE ${audienceFilter} ${tag ? ' AND tags LIKE $5' : ''}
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
    const rows = await db.query('SELECT * FROM assignments WHERE id = $1', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/', auth, staffOnly, async (req, res) => {
  const data = Array.isArray(req.body) ? req.body : [req.body];
  const results = [];
  
  const client = await db.pool.connect();

  try {
    await client.query('BEGIN');
    for (const a of data) {
      if (!a.title || !a.subject || !a.deadline) continue;
      const r = await client.query(`
        INSERT INTO assignments (title, subject, description, deadline, department, year, section, staff_id, tags)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id
      `, [a.title, a.subject, a.description || null, a.deadline, a.department || null, a.year || null, a.section || null, req.user.id, a.tags || null]);
      results.push({ id: r.rows[0].id, title: a.title });
    }
    await client.query('COMMIT');
    res.status(201).json({ ok: true, count: results.length, assignments: results });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Database error' });
  } finally {
    client.release();
  }
});

router.patch('/:id/pin', auth, staffOnly, async (req, res) => {
  try {
    const { is_pinned } = req.body;
    const result = await db.pool.query('UPDATE assignments SET is_pinned = $1 WHERE id = $2', [is_pinned ? 1 : 0, req.params.id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;