const express = require('express');
const db = require('../db/schema');
const { auth, staffOnly, studentOnly } = require('../middleware/auth');
const path = require('path');

const router = express.Router();

module.exports = (upload) => {
  // Submit OD Request
  router.post('/submit', auth, studentOnly, upload.single('proof'), async (req, res) => {
    try {
      const { event_name, reason, from_date, to_date, proof_link } = req.body;
      const student_id = req.user.id;
      const proof_file = req.file ? `uploads/${req.file.filename}` : null;

      if (!event_name || !from_date || !to_date) {
        return res.status(400).json({ error: 'Missing required fields' });
      }

      await db.query(`
        INSERT INTO od_requests (student_id, event_name, reason, from_date, to_date, proof_link, proof_file)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [student_id, event_name, reason, from_date, to_date, proof_link || null, proof_file]);

      res.status(201).json({ message: 'OD request submitted successfully' });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Database error' });
    }
  });

  // Get My OD Requests (Student)
  router.get('/my-requests', auth, studentOnly, async (req, res) => {
    try {
      const student_id = req.user.id;
      const rows = await db.query(`
        SELECT od.*, u.name as student_name
        FROM od_requests od
        JOIN users u ON od.student_id = u.id
        WHERE od.student_id = ?
        ORDER BY od.created_at DESC
      `, [student_id]);
      res.json(rows);
    } catch (err) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  // Get All OD Requests (Staff)
  router.get('/all', auth, staffOnly, async (req, res) => {
    try {
      const { search, status } = req.query;
      let query = `
        SELECT od.*, u.name as student_name, u.register_no, u.department, u.year
        FROM od_requests od
        JOIN users u ON od.student_id = u.id
        WHERE 1=1
      `;
      const params = [];

      if (search) {
        query += ` AND (u.name LIKE ? OR u.register_no LIKE ?)`;
        params.push(`%${search}%`, `%${search}%`);
      }

      if (status && status !== 'all') {
        query += ` AND od.status = ?`;
        params.push(status);
      }

      query += ` ORDER BY CASE WHEN od.status = 'pending' THEN 0 ELSE 1 END, od.created_at DESC`;

      const rows = await db.query(query, params);
      res.json(rows);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Database error' });
    }
  });

  // Update Status (Staff)
  router.patch('/:id/status', auth, staffOnly, async (req, res) => {
    try {
      const { id } = req.params;
      const { status, feedback } = req.body;

      if (!['approved', 'rejected'].includes(status)) {
        return res.status(400).json({ error: 'Invalid status' });
      }

      const result = await db.query(`
        UPDATE od_requests 
        SET status = ?, feedback = ?
        WHERE id = ?
      `, [status, feedback || null, id]);

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'OD request not found' });
      }

      // If approved, sync attendance and notify student
      if (status === 'approved') {
        const [od] = await db.query('SELECT * FROM od_requests WHERE id = ?', [id]);
        if (od) {
          // Sync attendance
          const start = new Date(od.from_date);
          const end = new Date(od.to_date);
          for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
            const dateStr = d.toISOString().split('T')[0];
            await db.query(`
              INSERT INTO attendance (student_id, date, status)
              VALUES (?, ?, 'od')
              ON DUPLICATE KEY UPDATE status = 'od'
            `, [od.student_id, dateStr]);
          }

          // Notify student
          await db.query(`
            INSERT INTO notifications (user_id, type, text)
            VALUES (?, 'success', ?)
          `, [od.student_id, `Your OD request for ${od.event_name} has been approved!`]);
        }
      } else if (status === 'rejected') {
        const [od] = await db.query('SELECT student_id, event_name FROM od_requests WHERE id = ?', [id]);
        if (od) {
          await db.query(`
            INSERT INTO notifications (user_id, type, text)
            VALUES (?, 'error', ?)
          `, [od.student_id, `Your OD request for ${od.event_name} was rejected. Feedback: ${feedback || 'None'}`]);
        }
      }

      res.json({ message: `OD request ${status} successfully` });
    } catch (err) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  return router;
};
