const pool = require('./db/config');

async function update() {
  try {
    const connection = await pool.getConnection();
    // Use IF NOT EXISTS equivalent logic for MySQL
    try {
        await connection.query('ALTER TABLE users ADD COLUMN mentor_id INT DEFAULT NULL');
        await connection.query('ALTER TABLE users ADD CONSTRAINT fk_mentor FOREIGN KEY (mentor_id) REFERENCES users(id)');
        console.log('Table updated successfully');
    } catch (e) {
        if (e.code === 'ER_DUP_FIELDNAME') {
            console.log('Column already exists');
        } else {
            throw e;
        }
    }
    connection.release();
    process.exit(0);
  } catch (err) {
    console.error('Update failed:', err.message);
    process.exit(1);
  }
}

update();
