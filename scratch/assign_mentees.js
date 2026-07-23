const { pool } = require('../db/schema');

async function assignMentees() {
  try {
    const connection = await pool.getConnection();
    
    // Get all mentors (role = 'mentor')
    const [mentors] = await connection.query("SELECT id FROM users WHERE role = 'mentor' ORDER BY id");
    
    // Get all students
    const [students] = await connection.query("SELECT id FROM users WHERE role = 'student' ORDER BY id");
    
    if (mentors.length === 0 || students.length === 0) {
      console.log('No mentors or students found. Run the seed script first.');
      process.exit(1);
    }

    console.log(`Assigning ${students.length} students to ${mentors.length} mentors...`);
    
    for (let i = 0; i < mentors.length; i++) {
      const mentorId = mentors[i].id;
      // Assign 5 students per mentor
      const menteeIds = students.slice(i * 5, (i + 1) * 5).map(s => s.id);
      
      if (menteeIds.length > 0) {
        await connection.query('UPDATE users SET mentor_id = ? WHERE id IN (?)', [mentorId, menteeIds]);
        console.log(`Mentor (ID: ${mentorId}) assigned students: ${menteeIds.join(', ')}`);
      }
    }

    console.log('Assignment completed successfully!');
    connection.release();
    process.exit(0);
  } catch (err) {
    console.error('Assignment failed:', err.message);
    process.exit(1);
  }
}

assignMentees();
