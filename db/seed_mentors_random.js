const bcrypt = require('bcryptjs');
const { pool, initDB } = require('./schema');

const hash = (p) => bcrypt.hashSync(p, 10);

async function seedMentorsAndStudents() {
  await initDB();
  const connection = await pool.getConnection();

  try {
    console.log('Clearing users for clean seed...');
    await connection.query('SET FOREIGN_KEY_CHECKS = 0');
    await connection.query('DELETE FROM users');
    await connection.query('SET FOREIGN_KEY_CHECKS = 1');

    const defaultPassword = 'pass123';
    const mentors = [];
    const students = [];

    // Create 5 Mentors
    console.log('Creating 5 Mentors...');
    for (let i = 1; i <= 5; i++) {
      const email = `mentor${i}@college.edu`;
      const name = `Mentor ${i}`;
      const [res] = await connection.query(`
        INSERT INTO users (email, password_hash, role, name, department)
        VALUES (?, ?, 'staff', ?, 'CSE')
      `, [email, hash(defaultPassword), name]);
      mentors.push(res.insertId);
    }

    // Create 25 Students
    console.log('Creating 25 Students...');
    for (let i = 1; i <= 25; i++) {
      const email = `student${i}@college.edu`;
      const regNo = `20CS${String(i).padStart(3, '0')}`;
      const name = `Student ${i}`;
      const [res] = await connection.query(`
        INSERT INTO users (email, password_hash, role, register_no, name, department, year, section)
        VALUES (?, ?, 'student', ?, ?, 'CSE', 2, 'A')
      `, [email, hash(defaultPassword), regNo, name]);
      students.push(res.insertId);
    }

    // Shuffle students randomly
    for (let i = students.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [students[i], students[j]] = [students[j], students[i]];
    }

    // Assign 5 students to each mentor
    console.log('Assigning 5 mentees to each mentor...');
    for (let i = 0; i < mentors.length; i++) {
      const mentorId = mentors[i];
      const menteeIds = students.slice(i * 5, (i + 1) * 5);
      
      for (const studentId of menteeIds) {
        await connection.query('UPDATE users SET mentor_id = ? WHERE id = ?', [mentorId, studentId]);
      }
      console.log(`Mentor ${i+1} assigned ${menteeIds.length} mentees.`);
    }

    console.log('Random assignment completed successfully.');
  } catch (err) {
    console.error('Assignment failed:', err);
  } finally {
    connection.release();
    process.exit();
  }
}

seedMentorsAndStudents();
