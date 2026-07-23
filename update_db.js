const pool = require('./db/config');

async function update() {
  try {
    const client = await pool.connect();
    try {
      await client.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS mentor_id INT DEFAULT NULL REFERENCES users(id)');
      console.log('Table updated successfully');
    } catch (e) {
      if (e.code === '42701') {
        console.log('Column already exists');
      } else {
        throw e;
      }
    }
    client.release();
    process.exit(0);
  } catch (err) {
    console.error('Update failed:', err.message);
    process.exit(1);
  }
}

update();