const express = require('express');
const db = require('../db/schema');
const { auth } = require('../middleware/auth');

const router = express.Router();

// GET Activity Feed (Recent global activity)
router.get('/activity', auth, async (req, res) => {
  try {
    const rows = await db.query(`
      SELECT f.*, u.name as user_name, u.role as user_role 
      FROM activity_feed f
      JOIN users u ON f.user_id = u.id 
      ORDER BY f.created_at DESC LIMIT 20
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Toggle Reaction to Project
router.post('/projects/:id/react', auth, async (req, res) => {
  try {
    const { type } = req.body;
    const project_id = req.params.id;
    const user_id = req.user.id;

    // Check if user already reacted
    const exists = await db.query('SELECT * FROM reactions WHERE project_id = ? AND user_id = ?', [project_id, user_id]);
    
    if (exists.length > 0) {
      if (exists[0].type === type) {
        // Remove reaction
        await db.query('DELETE FROM reactions WHERE id = ?', [exists[0].id]);
        await db.query('UPDATE projects SET likes = likes - 1 WHERE id = ?', [project_id]);
        return res.json({ action: 'removed' });
      } else {
        // Change type
        await db.query('UPDATE reactions SET type = ? WHERE id = ?', [type, exists[0].id]);
        return res.json({ action: 'changed' });
      }
    } else {
      // Add reaction
      await db.query('INSERT INTO reactions (project_id, user_id, type) VALUES (?, ?, ?)', [project_id, user_id, type]);
      await db.query('UPDATE projects SET likes = likes + 1 WHERE id = ?', [project_id]);
      
      // Log to feed
      await db.query('INSERT INTO activity_feed (user_id, action, target_id, target_type) VALUES (?, ?, ?, ?)', 
        [user_id, `Reacted ${type} to a project`, project_id, 'project']);
        
      res.json({ action: 'added' });
    }
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get User Gamification Data
router.get('/gamification', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await db.query('SELECT points FROM users WHERE id = ?', [userId]);
    const badges = await db.query('SELECT badge_name FROM user_badges WHERE user_id = ?', [userId]);
    
    // Auto-award badges based on points
    const points = user[0].points;
    const currentBadges = badges.map(b => b.badge_name);
    
    if (points >= 100 && !currentBadges.includes('Top Performer 🏆')) {
      await db.query('INSERT INTO user_badges (user_id, badge_name) VALUES (?, ?)', [userId, 'Top Performer 🏆']);
      currentBadges.push('Top Performer 🏆');
    }
    
    res.json({ points, badges: currentBadges });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
