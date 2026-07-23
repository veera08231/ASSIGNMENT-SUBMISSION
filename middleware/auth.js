const jwt = require('jsonwebtoken');
const db = require('../db/schema');

const JWT_SECRET = process.env.JWT_SECRET || 'beta-secret-key-change-in-prod';

async function auth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    const payload = jwt.verify(authHeader.slice(7), JWT_SECRET);
    const rows = await db.query('SELECT id, email, name, register_no, role, points FROM users WHERE id = ?', [payload.id]);
    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'User not found' });
    req.user = user;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
}

function staffOnly(req, res, next) {
  if (req.user?.role !== 'staff') return res.status(403).json({ error: 'Staff only' });
  next();
}

function studentOnly(req, res, next) {
  if (req.user?.role !== 'student') return res.status(403).json({ error: 'Student only' });
  next();
}

module.exports = { auth, staffOnly, studentOnly };
