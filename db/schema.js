const pool = require('./config');

// Helper: pg wrapper that returns rows array (like mysql2 convenience)
async function query(text, params) {
  const result = await pool.query(text, params);
  return result.rows;
}

async function initDB() {
  const client = await pool.connect();
  try {
    // ENUM type for status fields (PG)
    await client.query(`CREATE TYPE IF NOT EXISTS user_role AS ENUM ('student', 'staff', 'mentor')`);
    await client.query(`CREATE TYPE IF NOT EXISTS sub_status AS ENUM ('pending', 'accepted', 'rejected', 'resubmit')`);
    await client.query(`CREATE TYPE IF NOT EXISTS project_type AS ENUM ('Project', 'OD')`);
    await client.query(`CREATE TYPE IF NOT EXISTS project_status AS ENUM ('pending', 'approved', 'rejected', 'resubmit')`);
    await client.query(`CREATE TYPE IF NOT EXISTS od_status AS ENUM ('pending', 'approved', 'rejected')`);
    await client.query(`CREATE TYPE IF NOT EXISTS att_status AS ENUM ('present', 'absent', 'od')`);
  } catch (e) {
    // ENUM may already exist — ignore
  }

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'student',
        register_no VARCHAR(50),
        name VARCHAR(100),
        department VARCHAR(100),
        year INT,
        section VARCHAR(10),
        points INT DEFAULT 0,
        mentor_id INT DEFAULT NULL REFERENCES users(id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS assignments (
        id SERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        subject VARCHAR(100) NOT NULL,
        description TEXT,
        deadline TIMESTAMP NOT NULL,
        department VARCHAR(100),
        year INT,
        section VARCHAR(10),
        staff_id INT NOT NULL REFERENCES users(id),
        is_pinned INT DEFAULT 0,
        tags TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS submissions (
        id SERIAL PRIMARY KEY,
        assignment_id INT NOT NULL REFERENCES assignments(id),
        student_id INT NOT NULL REFERENCES users(id),
        custom_id VARCHAR(50),
        file_path TEXT,
        original_filename VARCHAR(255),
        video_link TEXT,
        share_uuid VARCHAR(100) UNIQUE,
        notes TEXT,
        status VARCHAR(20) DEFAULT 'pending',
        version INT DEFAULT 1,
        file_hash VARCHAR(64),
        submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        reviewed_at TIMESTAMP
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS submission_partners (
        id SERIAL PRIMARY KEY,
        submission_id INT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
        student_id INT NOT NULL REFERENCES users(id)
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS projects (
        id SERIAL PRIMARY KEY,
        student_id INT NOT NULL REFERENCES users(id),
        type VARCHAR(20) DEFAULT 'Project',
        title VARCHAR(255) NOT NULL,
        description TEXT,
        link TEXT,
        likes INT DEFAULT 0,
        status VARCHAR(20) DEFAULT 'pending',
        feedback TEXT,
        version INT DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS od_requests (
        id SERIAL PRIMARY KEY,
        student_id INT NOT NULL REFERENCES users(id),
        event_name VARCHAR(255) NOT NULL,
        reason TEXT,
        from_date DATE NOT NULL,
        to_date DATE NOT NULL,
        proof_link TEXT,
        proof_file TEXT,
        status VARCHAR(20) DEFAULT 'pending',
        feedback TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS attendance (
        id SERIAL PRIMARY KEY,
        student_id INT NOT NULL REFERENCES users(id),
        date DATE NOT NULL,
        status VARCHAR(10) NOT NULL DEFAULT 'present',
        UNIQUE (student_id, date)
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS notices (
        id SERIAL PRIMARY KEY,
        staff_id INT NOT NULL REFERENCES users(id),
        title VARCHAR(255) NOT NULL,
        content TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id SERIAL PRIMARY KEY,
        user_id INT NOT NULL REFERENCES users(id),
        type VARCHAR(50) DEFAULT 'info',
        text TEXT NOT NULL,
        is_read INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS comments (
        id SERIAL PRIMARY KEY,
        submission_id INT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
        user_id INT NOT NULL REFERENCES users(id),
        content TEXT NOT NULL,
        parent_id INT DEFAULT NULL REFERENCES comments(id) ON DELETE CASCADE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS reactions (
        id SERIAL PRIMARY KEY,
        project_id INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        user_id INT NOT NULL REFERENCES users(id),
        type VARCHAR(20) DEFAULT 'like',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (project_id, user_id)
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS activity_feed (
        id SERIAL PRIMARY KEY,
        user_id INT NOT NULL REFERENCES users(id),
        action TEXT NOT NULL,
        target_id INT,
        target_type VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS user_badges (
        id SERIAL PRIMARY KEY,
        user_id INT NOT NULL REFERENCES users(id),
        badge_name VARCHAR(100) NOT NULL,
        awarded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (user_id, badge_name)
      )
    `);

    // Indexes
    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_submissions_assignment ON submissions(assignment_id)',
      'CREATE INDEX IF NOT EXISTS idx_submissions_student ON submissions(student_id)',
      'CREATE INDEX IF NOT EXISTS idx_projects_student ON projects(student_id)',
      'CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status)',
      'CREATE INDEX IF NOT EXISTS idx_projects_type ON projects(type)',
      'CREATE INDEX IF NOT EXISTS idx_od_student ON od_requests(student_id)',
      'CREATE INDEX IF NOT EXISTS idx_od_status ON od_requests(status)',
      'CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(date)',
      'CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_comments_submission ON comments(submission_id)',
      'CREATE INDEX IF NOT EXISTS idx_reactions_project ON reactions(project_id)',
      'CREATE INDEX IF NOT EXISTS idx_activity_user ON activity_feed(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_submissions_hash ON submissions(file_hash)',
    ];
    for (const idx of indexes) {
      try { await client.query(idx); } catch (e) { /* ignore duplicate */ }
    }

    console.log('Database initialized successfully.');
  } catch (err) {
    console.error('Database initialization failed:', err);
  } finally {
    client.release();
  }
}

module.exports = {
  pool,
  query,
  initDB
};