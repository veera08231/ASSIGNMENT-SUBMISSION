const pool = require('./db/config');

async function update() {
  try {
    const connection = await pool.getConnection();
    await connection.query('ALTER TABLE users ADD COLUMN mentor_id INT DEFAULT NULL');
    await connection.query('ALTER TABLE users ADD CONSTRAINT fk_mentor FOREIGN KEY (mentor_id) REFERENCES users(id)');
    console.log('Table updated successfully');
    connection.release();
    process.exit(0);
  } catch (err) {
    console.error('Update failed:', err.message);
    process.exit(1);
  }
}

update();
