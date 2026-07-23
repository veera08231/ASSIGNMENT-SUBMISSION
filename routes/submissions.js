const express = require('express');
const path = require('path');
const fs = require('fs');
const db = require('../db/schema');
const { auth, staffOnly, studentOnly } = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');

module.exports = (upload) => {
  const router = express.Router();
  
  const calculateHash = (filePath) => {
    return new Promise((resolve, reject) => {
      const hash = crypto.createHash('md5');
      const stream = fs.createReadStream(filePath);
      stream.on('data', data => hash.update(data));
      stream.on('end', () => resolve(hash.digest('hex')));
      stream.on('error', err => reject(err));
    });
  };

  router.get('/', auth, async (req, res) => {
    try {
      const { role, id } = req.user;
      const baseSql = `
        SELECT s.*, u.name as student_name, u.register_no, u.year as student_year, u.section as student_section, a.title as assignment_title, a.subject,
               (SELECT GROUP_CONCAT(u2.name SEPARATOR ', ') 
                FROM submission_partners sp 
                JOIN users u2 ON sp.student_id = u2.id 
                WHERE sp.submission_id = s.id) as partners
        FROM submissions s
        JOIN users u ON s.student_id = u.id
        JOIN assignments a ON s.assignment_id = a.id
      `;

      if (role === 'staff') {
        const rows = await db.query(`${baseSql} ORDER BY s.submitted_at DESC`);
        res.json(rows);
      } else {
        const rows = await db.query(`
          ${baseSql}
          WHERE s.student_id = ? OR s.id IN (SELECT submission_id FROM submission_partners WHERE student_id = ?)
          ORDER BY s.submitted_at DESC
        `, [id, id]);
        res.json(rows);
      }
    } catch (err) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  router.get('/share/:uuid', async (req, res) => {
    try {
      const rows = await db.query(`
        SELECT s.*, u.name as student_name, u.register_no, a.title as assignment_title, a.subject,
               (SELECT GROUP_CONCAT(u2.name SEPARATOR ', ') 
                FROM submission_partners sp 
                JOIN users u2 ON sp.student_id = u2.id 
                WHERE sp.submission_id = s.id) as partners
        FROM submissions s
        JOIN users u ON s.student_id = u.id
        JOIN assignments a ON s.assignment_id = a.id
        WHERE s.share_uuid = ?
      `, [req.params.uuid]);
      
      if (rows.length === 0) return res.status(404).json({ error: 'Submission not found' });
      res.json(rows[0]);
    } catch (err) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  // Duplicate Check for Staff
  router.get('/duplicates', auth, staffOnly, async (req, res) => {
    try {
      const rows = await db.query(`
        SELECT file_hash, assignment_id, a.title as assignment_title, 
               GROUP_CONCAT(u.name SEPARATOR ', ') as student_names,
               GROUP_CONCAT(u.register_no SEPARATOR ', ') as register_nos,
               COUNT(*) as duplicate_count
        FROM submissions 
        JOIN users u ON submissions.student_id = u.id
        JOIN assignments a ON submissions.assignment_id = a.id
        WHERE file_hash IS NOT NULL
        GROUP BY file_hash, assignment_id
        HAVING duplicate_count > 1
        ORDER BY duplicate_count DESC
      `);
      res.json(rows);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Server error check' });
    }
  });

  router.post('/', auth, studentOnly, upload.single('file'), async (req, res) => {
    try {
      const { assignment_id, notes, allow_duplicate, video_link, partners } = req.body;
      if (!assignment_id) return res.status(400).json({ error: 'assignment_id required' });

      const originalname = req.file ? req.file.originalname : null;
      const filePath = req.file ? path.join('uploads', req.file.filename) : null;

      if (originalname && allow_duplicate !== 'true') {
        const prev = await db.query('SELECT id FROM submissions WHERE student_id = ? AND original_filename = ?', [req.user.id, originalname]);
        if (prev.length > 0) {
          if (req.file) fs.unlink(path.join(__dirname, '..', filePath), () => {});
          return res.status(409).json({ error: 'Possible duplicate submission detected.', duplicate: true });
        }
      }

      const shareUuid = uuidv4();
      const year = new Date().getFullYear();
      const rowsCount = await db.query('SELECT COUNT(*) as c FROM submissions');
      const customId = `SUB${year}-${String(rowsCount[0].c + 1).padStart(3, '0')}`;

      let version = 1;
      const fileHash = req.file ? await calculateHash(path.join(__dirname, '..', filePath)) : null;

      // Duplicate content check across ALL students for the same assignment
      if (fileHash && allow_duplicate !== 'true') {
        const global_dup = await db.query('SELECT id FROM submissions WHERE assignment_id = ? AND file_hash = ?', [assignment_id, fileHash]);
        if (global_dup.length > 0) {
           if (req.file) fs.unlink(path.join(__dirname, '..', filePath), () => {});
           return res.status(409).json({ error: 'Identical file content detected from another student.', duplicate: true });
        }
      }

      const result = await db.query(`
        INSERT INTO submissions (assignment_id, student_id, custom_id, share_uuid, video_link, file_path, original_filename, notes, status, version, file_hash)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
      `, [assignment_id, req.user.id, customId, shareUuid, video_link || null, filePath, originalname, notes || null, version, fileHash]);
      
      const submissionId = result.insertId;

      if (partners && typeof partners === 'string') {
        const regNos = partners.split(',').map(s => s.trim()).filter(s => s.length > 0);
        for (const reg of regNos) {
          const pUserRows = await db.query('SELECT id FROM users WHERE register_no = ? AND role = "student"', [reg]);
          if (pUserRows.length > 0 && pUserRows[0].id !== req.user.id) {
            await db.query('INSERT INTO submission_partners (submission_id, student_id) VALUES (?, ?)', [submissionId, pUserRows[0].id]);
          }
        }
      }

      // Points System
      const [assignment] = await db.query('SELECT deadline, title FROM assignments WHERE id = ?', [assignment_id]);
      const isLate = new Date() > new Date(assignment.deadline);
      const pointsChange = isLate ? -5 : 10;
      
      await db.query('UPDATE users SET points = points + ? WHERE id = ?', [pointsChange, req.user.id]);
      
      // Notify user about points
      await db.query(`
        INSERT INTO notifications (user_id, type, text)
        VALUES (?, ?, ?)
      `, [req.user.id, isLate ? 'error' : 'success', `You earned ${pointsChange} points for ${isLate ? 'late' : 'on-time'} submission of ${assignment.title}!`]);

      // Activity feed
      await db.query('INSERT INTO activity_feed (user_id, action, target_id, target_type) VALUES (?, ?, ?, ?)', [req.user.id, `Submitted assignment: ${assignment.title}`, submissionId, 'submission']);

      res.status(201).json({ ok: true, customId, shareUuid, pointsEarned: pointsChange });
    } catch (err) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  router.patch('/:id/status', auth, staffOnly, async (req, res) => {
    try {
      const { status } = req.body;
      if (!['accepted', 'rejected', 'resubmit'].includes(status)) {
        return res.status(400).json({ error: 'Invalid status' });
      }
      const result = await db.query(
        'UPDATE submissions SET status = ?, reviewed_at = CURRENT_TIMESTAMP WHERE id = ?',
        [status, req.params.id]
      );
      if (result.affectedRows === 0) return res.status(404).json({ error: 'Not found' });

      // Log to activity feed
      await db.query('INSERT INTO activity_feed (user_id, action, target_id, target_type) VALUES (?, ?, ?, ?)', [req.user.id, `Status updated for submission: ${status}`, req.params.id, 'submission']);

      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  // GET Comments
  router.get('/:id/comments', auth, async (req, res) => {
    try {
      const rows = await db.query(`
        SELECT c.*, u.name as user_name, u.role as user_role 
        FROM comments c 
        JOIN users u ON c.user_id = u.id 
        WHERE c.submission_id = ? 
        ORDER BY c.created_at ASC
      `, [req.params.id]);
      res.json(rows);
    } catch (err) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  // POST Comment
  router.post('/:id/comments', auth, async (req, res) => {
    try {
      const { content, parent_id } = req.body;
      if (!content) return res.status(400).json({ error: 'Content required' });
      
      const result = await db.query(`
        INSERT INTO comments (submission_id, user_id, content, parent_id) 
        VALUES (?, ?, ?, ?)
      `, [req.params.id, req.user.id, content, parent_id || null]);
      
      res.status(201).json({ id: result.insertId, user_name: req.user.name });
    } catch (err) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  return router;
};
