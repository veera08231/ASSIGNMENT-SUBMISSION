const express = require('express');
const db = require('../db/schema');
const { auth } = require('../middleware/auth');

const router = express.Router();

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

router.post('/projects/:id/react', auth, async (req, res) => {
  try {
    const { type } = req.body;
    const project_id = req.params.id;
    const user_id = req.user.id;

    const exists = await db.query('SELECT * FROM reactions WHERE project_id = $1 AND user_id = $2', [project_id, user_id]);
    
    if (exists.length > 0) {
      if (exists[0].type === type) {
        await db.query('DELETE FROM reactions WHERE id = $1', [exists[0].id]);
        await db.query('UPDATE projects SET likes = likes - 1 WHERE id = $1', [project_id]);
        return res.json({ action: 'removed' });
      } else {
        await db.query('UPDATE reactions SET type = $1 WHERE id = $2', [type, exists[0].id]);
        return res.json({ action: 'changed' });
      }
    } else {
      await db.query('INSERT INTO reactions (project_id, user_id, type) VALUES ($1, $2, $3)', [project_id, user_id, type]);
      await db.query('UPDATE projects SET likes = likes + 1 WHERE id = $1', [project_id]);
      
      await db.query('INSERT INTO activity_feed (user_id, action, target_id, target_type) VALUES ($1, $2, $3, $4)', 
        [user_id, `Reacted ${type} to a project`, project_id, 'project']);
        
      res.json({ action: 'added' });
    }
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

router.get('/gamification', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await db.query('SELECT points FROM users WHERE id = $1', [userId]);
    const badges = await db.query('SELECT badge_name FROM user_badges WHERE user_id = $1', [userId]);
    
    const points = user[0].points;
    const currentBadges = badges.map(b => b.badge_name);
    
    if (points >= 100 && !currentBadges.includes('Top Performer 🏆')) {
      await db.query('INSERT INTO user_badges (user_id, badge_name) VALUES ($1, $2)', [userId, 'Top Performer 🏆']);
      currentBadges.push('Top Performer 🏆');
    }
    
    res.json({ points, badges: currentBadges });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;