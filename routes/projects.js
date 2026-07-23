const express = require('express');
const router = express.Router();
const db = require('../db/schema');
const { auth } = require('../middleware/auth');

// Get all projects/OD for the feed with filters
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
      sql += ` AND (p.title LIKE ? OR u.name LIKE ? OR p.description LIKE ?)`;
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (status) {
      sql += ` AND p.status = ?`;
      params.push(status);
    }
    if (type) {
      sql += ` AND p.type = ?`;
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

// Post a new project/OD with duplicate detection
router.post('/', auth, async (req, res) => {
  try {
    const { title, description, link, type } = req.body;
    if (!title) return res.status(400).json({ error: 'Title is required' });

    // Duplicate detection
    const existing = await db.query('SELECT id FROM projects WHERE student_id = ? AND (title = ? OR (link = ? AND link IS NOT NULL))', [req.user.id, title, link]);
    if (existing.length > 0) {
      return res.status(400).json({ error: 'DUPLICATE', message: 'You have already posted this.' });
    }

    const result = await db.query(`
      INSERT INTO projects (student_id, type, title, description, link, status)
      VALUES (?, ?, ?, ?, ?, 'pending')
    `, [req.user.id, type || 'Project', title, description, link]);

    const rows = await db.query('SELECT p.*, u.name as student_name FROM projects p JOIN users u ON p.student_id = u.id WHERE p.id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error creating project' });
  }
});

// Staff update status
router.patch('/:id/status', auth, async (req, res) => {
  if (req.user.role !== 'staff') return res.status(403).json({ error: 'Forbidden' });
  try {
    const { id } = req.params;
    const { status, feedback } = req.body;
    if (!['approved', 'rejected', 'resubmit'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const result = await db.query(`
      UPDATE projects 
      SET status = ?, feedback = ?, updated_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `, [status, feedback, id]);
    
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Post not found' });
    res.json({ message: 'Status updated successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error updating status' });
  }
});

// Student resubmit
router.put('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, link, type } = req.body;
    
    const rows = await db.query('SELECT student_id, status, version FROM projects WHERE id = ?', [id]);
    const current = rows[0];
    if (!current) return res.status(404).json({ error: 'Post not found' });
    if (current.student_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
    if (!['rejected', 'resubmit'].includes(current.status)) {
      return res.status(400).json({ error: 'Only rejected or resubmit posts can be edited' });
    }

    await db.query(`
      UPDATE projects 
      SET title = ?, description = ?, link = ?, type = ?, status = 'pending', version = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [title, description, link, type || 'Project', current.version + 1, id]);

    res.json({ message: 'Post resubmitted successfully', version: current.version + 1 });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error resubmitting project' });
  }
});

// Like a project
router.patch('/:id/like', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query('UPDATE projects SET likes = likes + 1 WHERE id = ?', [id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Project not found' });
    
    const rows = await db.query('SELECT likes FROM projects WHERE id = ?', [id]);
    res.json({ likes: rows[0].likes });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error liking project' });
  }
});

module.exports = router;
