const express = require('express');
const db = require('../db/schema');
const { auth, staffOnly } = require('../middleware/auth');

const router = express.Router();

router.get('/', auth, async (req, res) => {
  try {
    const rows = await db.query('SELECT n.*, u.name as staff_name FROM notices n JOIN users u ON n.staff_id = u.id ORDER BY n.created_at DESC LIMIT 10');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/', auth, staffOnly, async (req, res) => {
  try {
    const { title, content } = req.body;
    if (!title) return res.status(400).json({ error: 'Title required' });
    await db.query('INSERT INTO notices (staff_id, title, content) VALUES ($1, $2, $3)', [req.user.id, title, content]);
    res.status(201).json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;