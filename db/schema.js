const pool = require('./config');

async function initDB() {
  try {
    const connection = await pool.getConnection();

    await connection.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role ENUM('student', 'staff', 'mentor') NOT NULL,
        register_no VARCHAR(50),
        name VARCHAR(100),
        department VARCHAR(100),
        year INT,
        section VARCHAR(10),
        points INT DEFAULT 0,
        mentor_id INT DEFAULT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (mentor_id) REFERENCES users(id)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS assignments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        subject VARCHAR(100) NOT NULL,
        description TEXT,
        deadline DATETIME NOT NULL,
        department VARCHAR(100),
        year INT,
        section VARCHAR(10),
        staff_id INT NOT NULL,
        is_pinned TINYINT(1) DEFAULT 0,
        tags TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (staff_id) REFERENCES users(id)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS submissions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        assignment_id INT NOT NULL,
        student_id INT NOT NULL,
        custom_id VARCHAR(50),
        file_path TEXT,
        original_filename VARCHAR(255),
        video_link TEXT,
        share_uuid VARCHAR(100) UNIQUE,
        notes TEXT,
        status ENUM('pending', 'accepted', 'rejected', 'resubmit') DEFAULT 'pending',
        version INT DEFAULT 1,
        file_hash VARCHAR(64),
        submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        reviewed_at DATETIME,
        FOREIGN KEY (assignment_id) REFERENCES assignments(id),
        FOREIGN KEY (student_id) REFERENCES users(id)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS submission_partners (
        id INT AUTO_INCREMENT PRIMARY KEY,
        submission_id INT NOT NULL,
        student_id INT NOT NULL,
        FOREIGN KEY (submission_id) REFERENCES submissions(id),
        FOREIGN KEY (student_id) REFERENCES users(id)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS projects (
        id INT AUTO_INCREMENT PRIMARY KEY,
        student_id INT NOT NULL,
        type ENUM('Project', 'OD') DEFAULT 'Project',
        title VARCHAR(255) NOT NULL,
        description TEXT,
        link TEXT,
        likes INT DEFAULT 0,
        status ENUM('pending', 'approved', 'rejected', 'resubmit') DEFAULT 'pending',
        feedback TEXT,
        version INT DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (student_id) REFERENCES users(id)
      )
    `);

    // Indexes
    const createIndex = async (name, table, col) => {
      try { await connection.query(`CREATE INDEX ${name} ON ${table}(${col})`); } catch (err) { /* ignore duplicate index */ }
    };

    await createIndex('idx_submissions_assignment', 'submissions', 'assignment_id');
    await createIndex('idx_submissions_student', 'submissions', 'student_id');
    await createIndex('idx_projects_student', 'projects', 'student_id');
    await createIndex('idx_projects_status', 'projects', 'status');
    await createIndex('idx_projects_type', 'projects', 'type');
    
    await connection.query(`
      CREATE TABLE IF NOT EXISTS od_requests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        student_id INT NOT NULL,
        event_name VARCHAR(255) NOT NULL,
        reason TEXT,
        from_date DATE NOT NULL,
        to_date DATE NOT NULL,
        proof_link TEXT,
        proof_file TEXT,
        status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
        feedback TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (student_id) REFERENCES users(id)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS attendance (
        id INT AUTO_INCREMENT PRIMARY KEY,
        student_id INT NOT NULL,
        date DATE NOT NULL,
        status ENUM('present', 'absent', 'od') NOT NULL,
        UNIQUE KEY uidx_student_date (student_id, date),
        FOREIGN KEY (student_id) REFERENCES users(id)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS notices (
        id INT AUTO_INCREMENT PRIMARY KEY,
        staff_id INT NOT NULL,
        title VARCHAR(255) NOT NULL,
        content TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (staff_id) REFERENCES users(id)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        type VARCHAR(50) DEFAULT 'info',
        text TEXT NOT NULL,
        is_read TINYINT(1) DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS comments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        submission_id INT NOT NULL,
        user_id INT NOT NULL,
        content TEXT NOT NULL,
        parent_id INT DEFAULT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (submission_id) REFERENCES submissions(id),
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (parent_id) REFERENCES comments(id) ON DELETE CASCADE
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS reactions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        project_id INT NOT NULL,
        user_id INT NOT NULL,
        type VARCHAR(20) DEFAULT 'like',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uidx_project_user (project_id, user_id),
        FOREIGN KEY (project_id) REFERENCES projects(id),
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS activity_feed (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        action TEXT NOT NULL,
        target_id INT,
        target_type VARCHAR(50),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS user_badges (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        badge_name VARCHAR(100) NOT NULL,
        awarded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uidx_user_badge (user_id, badge_name),
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);

    await createIndex('idx_od_student', 'od_requests', 'student_id');
    await createIndex('idx_od_status', 'od_requests', 'status');
    await createIndex('idx_attendance_date', 'attendance', 'date');
    await createIndex('idx_notifications_user', 'notifications', 'user_id');
    await createIndex('idx_comments_submission', 'comments', 'submission_id');
    await createIndex('idx_reactions_project', 'reactions', 'project_id');
    await createIndex('idx_activity_user', 'activity_feed', 'user_id');
    await createIndex('idx_submissions_hash', 'submissions', 'file_hash');

    connection.release();
    console.log('Database initialized successfully.');
  } catch (err) {
    console.error('Database initialization failed:', err);
  }

}
module.exports = {
  pool,
  query: (sql, params) => pool.execute(sql, params).then(([rows]) => rows),
  initDB
};
