const express = require('express');
const XLSX = require('xlsx');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const db = require('../db/schema');
const { auth, staffOnly } = require('../middleware/auth');

const router = express.Router();
const defaultPassword = 'pass123';
const hash = (p) => bcrypt.hashSync(p, 10);

function getCol(row, cols, aliases) {
  for (const a of aliases) {
    const key = cols[String(a).toLowerCase().replace(/\s+/g, '_')] || a;
    const v = row[key];
    if (v != null && String(v).trim() !== '') return String(v).trim();
  }
  return null;
}

function normalizeHeaders(first) {
  const keys = Object.keys(first || {});
  const out = {};
  keys.forEach((k) => {
    const n = String(k || '').trim().toLowerCase().replace(/\s+/g, '_');
    if (n) out[n] = k;
  });
  return out;
}

router.post('/import', auth, staffOnly, async (req, res) => {
  if (!req.file || !req.file.path) return res.status(400).json({ error: 'No file uploaded' });
  const filePath = req.file.path;
  
  const client = await db.pool.connect();

  try {
    const workbook = XLSX.readFile(filePath);
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sheet);
    fs.unlinkSync(filePath);

    const cols = normalizeHeaders(rows[0]);
    const inserted = [];
    const skipped = [];

    await client.query('BEGIN');

    for (let i = 0; i < rows.length; i++) {
       const row = rows[i];
       const name = getCol(row, cols, ['name', 'Student Name', 'Name']);
       const email = getCol(row, cols, ['email', 'Email']);
       const registerNo = getCol(row, cols, ['register_no', 'Register No', 'RegNo']) || email;
       const dept = getCol(row, cols, ['department', 'Dept']) || null;
       const year = parseInt(getCol(row, cols, ['year', 'Year'])) || null;
       const sec = getCol(row, cols, ['section', 'Sec']) || null;

       if (!name && !email) continue;
       const emailVal = email || (registerNo ? registerNo + '@college.edu' : null);

       try {
         await client.query(`
           INSERT INTO users (email, password_hash, role, register_no, name, department, year, section)
           VALUES ($1, $2, 'student', $3, $4, $5, $6, $7)
         `, [emailVal, hash(defaultPassword), registerNo, name, dept, year, sec]);
         inserted.push({ name, email: emailVal });
       } catch (err) {
         skipped.push({ row: i + 2, reason: err.code === '23505' ? 'Duplicate' : 'Error' });
       }
    }

    await client.query('COMMIT');
    res.json({ inserted: inserted.length, skipped: skipped.length, details: { inserted, skipped } });
  } catch (err) {
    await client.query('ROLLBACK');
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

router.get('/', auth, staffOnly, async (req, res) => {
  try {
    const rows = await db.query(`
      SELECT s.id, s.name, s.email, s.register_no, s.department, s.year, s.section, s.points, s.mentor_id, m.name as mentor_name
      FROM users s
      LEFT JOIN users m ON s.mentor_id = m.id
      WHERE s.role = 'student' 
      ORDER BY s.year, s.name
    `);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.get('/my-mentees', auth, staffOnly, async (req, res) => {
  try {
    const rows = await db.query(`
      SELECT id, name, email, register_no, department, year, section, points 
      FROM users 
      WHERE role = 'student' AND mentor_id = $1
      ORDER BY year, name
    `, [req.user.id]);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/assign-mentee/:id', auth, staffOnly, async (req, res) => {
  try {
    await db.pool.query('UPDATE users SET mentor_id = $1 WHERE id = $2 AND role = $3', [req.user.id, req.params.id, 'student']);
    res.json({ success: true, message: 'Student assigned as mentee' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/unassign-mentee/:id', auth, staffOnly, async (req, res) => {
  try {
    await db.pool.query('UPDATE users SET mentor_id = NULL WHERE id = $1 AND mentor_id = $2', [req.params.id, req.user.id]);
    res.json({ success: true, message: 'Student unassigned' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

router.get('/:id', auth, staffOnly, async (req, res) => {
  try {
    const rows = await db.query('SELECT id, email, name, register_no, department, year, section, points, created_at FROM users WHERE id = $1', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Student not found' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;