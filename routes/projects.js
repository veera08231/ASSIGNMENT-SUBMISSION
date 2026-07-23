const express = require('express');
const router = express.Router();
const db = require('../db/schema');
const { auth } = require('../middleware/auth');

router.get('/', auth, async (req, res) => {
  try {
    const { q, status, type } = req.query;
    let sql = `
      SELECT p.*, u.name as student_name, u.register_no
      FROM projects p
      JOIN users u ON p.student_id = u.id
      WHERE 1=1
    `;
    const params = [];

    if (q) {
      sql += ` AND (p.title ILIKE $1 OR u.name ILIKE $2 OR p.description ILIKE $3)`;
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (status) {
      sql += ` AND p.status = $${params.length + 1}`;
      params.push(status);
    }
    if (type) {
      sql += ` AND p.type = $${params.length + 1}`;
      params.push(type);
    }

    sql += ` ORDER BY p.updated_at DESC`;
    const projects = await db.query(sql, params);
    res.json(projects);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error fetching projects' });
  }
});

router.post('/', auth, async (req, res) => {
  try {
    const { title, description, link, type } = req.body;
    if (!title) return res.status(400).json({ error: 'Title is required' });

    const existing = await db.query('SELECT id FROM projects WHERE student_id = $1 AND (title = $2 OR (link = $3 AND link IS NOT NULL))', [req.user.id, title, link]);
    if (existing.length > 0) {
      return res.status(400).json({ error: 'DUPLICATE', message: 'You have already posted this.' });
    }

    const result = await db.query(`
      INSERT INTO projects (student_id, type, title, description, link, status)
      VALUES ($1, $2, $3, $4, $5, 'pending') RETURNING id
    `, [req.user.id, type || 'Project', title, description, link]);

    const rows = await db.query('SELECT p.*, u.name as student_name FROM projects p JOIN users u ON p.student_id = u.id WHERE p.id = $1', [result[0].id]);
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error creating project' });
  }
});

router.patch('/:id/status', auth, async (req, res) => {
  if (req.user.role !== 'staff') return res.status(403).json({ error: 'Forbidden' });
  try {
    const { id } = req.params;
    const { status, feedback } = req.body;
    if (!['approved', 'rejected', 'resubmit'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const result = await db.pool.query(`
      UPDATE projects 
      SET status = $1, feedback = $2, updated_at = CURRENT_TIMESTAMP 
      WHERE id = $3
    `, [status, feedback, id]);
    
    if (result.rowCount === 0) return res.status(404).json({ error: 'Post not found' });
    res.json({ message: 'Status updated successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error updating status' });
  }
});

router.put('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, link, type } = req.body;
    
    const rows = await db.query('SELECT student_id, status, version FROM projects WHERE id = $1', [id]);
    const current = rows[0];
    if (!current) return res.status(404).json({ error: 'Post not found' });
    if (current.student_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
    if (!['rejected', 'resubmit'].includes(current.status)) {
      return res.status(400).json({ error: 'Only rejected or resubmit posts can be edited' });
    }

    await db.query(`
      UPDATE projects 
      SET title = $1, description = $2, link = $3, type = $4, status = 'pending', version = $5, updated_at = CURRENT_TIMESTAMP
      WHERE id = $6
    `, [title, description, link, type || 'Project', current.version + 1, id]);

    res.json({ message: 'Post resubmitted successfully', version: current.version + 1 });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error resubmitting project' });
  }
});

router.patch('/:id/like', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.pool.query('UPDATE projects SET likes = likes + 1 WHERE id = $1', [id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Project not found' });
    
    const rows = await db.query('SELECT likes FROM projects WHERE id = $1', [id]);
    res.json({ likes: rows[0].likes });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error liking project' });
  }
});

module.exports = router;