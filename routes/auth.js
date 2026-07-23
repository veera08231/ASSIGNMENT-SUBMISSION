const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db/schema');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'beta-secret-key-change-in-prod';

router.post('/student/login', async (req, res) => {
  try {
    const { id, password } = req.body;
    if (!id || !password) return res.status(400).json({ error: 'ID and password required' });

    const rows = await db.query(
      'SELECT * FROM users WHERE (email = $1 OR register_no = $1) AND role = $2',
      [id, 'student']
    );
    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    if (!bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign({ id: user.id, role: 'student' }, JWT_SECRET);
    res.json({ token, user: { id: user.id, email: user.email, name: user.name, register_no: user.register_no, role: 'student' } });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/student/signup', async (req, res) => {
  try {
    const { name, email, register_no, department, year, section, password } = req.body;
    if (!name || !email || !register_no || !password) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Check if exists
    const exists = await db.query('SELECT id FROM users WHERE email = $1 OR register_no = $2', [email, register_no]);
    if (exists.length > 0) return res.status(409).json({ error: 'User already exists' });

    const password_hash = bcrypt.hashSync(password, 10);
    
    const result = await db.query(`
      INSERT INTO users (email, password_hash, role, register_no, name, department, year, section)
      VALUES ($1, $2, 'student', $3, $4, $5, $6, $7) RETURNING id
    `, [email, password_hash, register_no, name, department || null, year ? Number(year) : null, section || null]);
    
    const userId = result[0].id;
    const token = jwt.sign({ id: userId, role: 'student' }, JWT_SECRET);
    res.status(201).json({ token, user: { id: userId, email, name, register_no, role: 'student' } });
  } catch (err) {
    res.status(500).json({ error: 'Database error creating user' });
  }
});

router.post('/staff/login', async (req, res) => {
  try {
    const { id, password } = req.body;
    if (!id || !password) return res.status(400).json({ error: 'ID and password required' });

    const rows = await db.query('SELECT * FROM users WHERE email = $1 AND role = $2', [id, 'staff']);
    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    if (!bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign({ id: user.id, role: 'staff' }, JWT_SECRET);
    res.json({ token, user: { id: user.id, email: user.email, name: user.name, role: 'staff' } });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/mentor/login', async (req, res) => {
  try {
    const { id, password } = req.body;
    if (!id || !password) return res.status(400).json({ error: 'ID and password required' });

    const rows = await db.query('SELECT * FROM users WHERE email = $1 AND role = $2', [id, 'mentor']);
    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    if (!bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign({ id: user.id, role: 'mentor' }, JWT_SECRET);
    res.json({ token, user: { id: user.id, email: user.email, name: user.name, role: 'mentor' } });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

router.get('/me', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'No token' });
  try {
    const payload = jwt.verify(authHeader.slice(7), JWT_SECRET);
    const rows = await db.query('SELECT id, email, name, register_no, role FROM users WHERE id = $1', [payload.id]);
    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'User not found' });
    res.json(user);
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
});

module.exports = router;