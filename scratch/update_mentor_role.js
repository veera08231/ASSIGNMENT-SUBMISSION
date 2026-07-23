const { pool } = require('../db/schema');

async function update() {
  try {
    const connection = await pool.getConnection();
    await connection.query("ALTER TABLE users MODIFY COLUMN role ENUM('student', 'staff', 'mentor') NOT NULL");
    console.log('Role column updated to include mentor');
    
    const bcrypt = require('bcryptjs');
    const hash = (p) => bcrypt.hashSync(p, 10);
    const pass = hash('mentor123');

    console.log('Creating 5 separate Mentor accounts...');
    for (let i = 1; i <= 5; i++) {
      await connection.query(`
        INSERT INTO users (email, password_hash, role, name, department)
        VALUES (?, ?, 'mentor', ?, 'CSE')
        ON DUPLICATE KEY UPDATE role = 'mentor'
      `, [`mentor${i}@college.edu`, pass, `Mentor ${i}`]);
    }
    
    console.log('Mentors created successfully!');
    connection.release();
    process.exit(0);
  } catch (err) {
    console.error('Update failed:', err.message);
    process.exit(1);
  }
}

update();
