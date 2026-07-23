const bcrypt = require('bcryptjs');
const { pool, initDB } = require('./schema');

const hash = (p) => bcrypt.hashSync(p, 10);

async function seed() {
  await initDB();
  const client = await pool.connect();

  try {
    await client.query('SET FOREIGN_KEY_CHECKS = 0');
    await client.query('TRUNCATE TABLE submission_partners RESTART IDENTITY CASCADE');
    await client.query('TRUNCATE TABLE submissions RESTART IDENTITY CASCADE');
    await client.query('TRUNCATE TABLE projects RESTART IDENTITY CASCADE');
    await client.query('TRUNCATE TABLE assignments RESTART IDENTITY CASCADE');
    await client.query('TRUNCATE TABLE users RESTART IDENTITY CASCADE');
    await client.query('TRUNCATE TABLE notifications RESTART IDENTITY CASCADE');
    await client.query('TRUNCATE TABLE od_requests RESTART IDENTITY CASCADE');
    await client.query('TRUNCATE TABLE attendance RESTART IDENTITY CASCADE');
    await client.query('TRUNCATE TABLE notices RESTART IDENTITY CASCADE');
    await client.query('TRUNCATE TABLE comments RESTART IDENTITY CASCADE');
    await client.query('TRUNCATE TABLE reactions RESTART IDENTITY CASCADE');
    await client.query('TRUNCATE TABLE activity_feed RESTART IDENTITY CASCADE');
    await client.query('TRUNCATE TABLE user_badges RESTART IDENTITY CASCADE');
    await client.query('SET FOREIGN_KEY_CHECKS = 1');

    console.log('Seeding 20 students...');
    const studentIds = [];
    for (let i = 1; i <= 20; i++) {
      const dept = i <= 10 ? 'CSE' : 'IT';
      const regNo = `23${dept}${String(i).padStart(3, '0')}`;
      const result = await client.query(`
        INSERT INTO users (email, password_hash, role, register_no, name, department, year, section)
        VALUES ($1, $2, 'student', $3, $4, $5, 2, 'A')
        RETURNING id
      `, [
        `student${i}@college.edu`,
        hash('pass123'),
        regNo,
        `Student ${i}`,
        dept
      ]);
      studentIds.push(result.rows[0].id);
    }

    console.log('Seeding 4 staff members...');
    const staffIds = [];
    const staffMembers = [
      { name: 'Dr. Smith', subject: 'DBMS', email: 'staff1@college.edu' },
      { name: 'Prof. Johnson', subject: 'OS', email: 'staff2@college.edu' },
      { name: 'Ms. Williams', subject: 'PYTHON', email: 'staff3@college.edu' },
      { name: 'Mr. Brown', subject: 'JAVA', email: 'staff4@college.edu' }
    ];

    for (const s of staffMembers) {
      const result = await client.query(`
        INSERT INTO users (email, password_hash, role, name, department)
        VALUES ($1, $2, 'staff', $3, 'Engineering')
        RETURNING id
      `, [s.email, hash('staff123'), s.name]);
      staffIds.push(result.rows[0].id);
    }

    console.log('Each staff posting assignments...');
    const assignmentIds = [];
    for (let i = 0; i < staffIds.length; i++) {
      const result = await client.query(`
        INSERT INTO assignments (title, subject, description, deadline, department, year, section, staff_id, is_pinned, tags)
        VALUES ($1, $2, $3, $4, NULL, NULL, NULL, $5, 1, $6)
        RETURNING id
      `, [
        `${staffMembers[i].subject} Assignment 1`,
        staffMembers[i].subject,
        `Welcome to ${staffMembers[i].subject}. Complete this introductory task.`,
        '2026-12-31 23:59:00',
        staffIds[i],
        `#${staffMembers[i].subject}`
      ]);
      assignmentIds.push(result.rows[0].id);
    }

    console.log('Simulating submissions for first 10 students...');
    for (let i = 0; i < 10; i++) {
      const sId = studentIds[i];
      const numTasks = i < 5 ? 5 : 2;
      const subset = [...assignmentIds].sort(() => 0.5 - Math.random()).slice(0, numTasks);
      
      for (const aId of subset) {
        await client.query(`
          INSERT INTO submissions (assignment_id, student_id, custom_id, share_uuid, file_path, original_filename, notes, status, version, submitted_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7, 'accepted', 1, NOW())
        `, [
          aId, sId, `SUB-${sId}-${aId}`, `uuid-${sId}-${aId}`,
          'uploads/completed.pdf', 'completed.pdf', 'Done.'
        ]);
        
        await client.query('UPDATE users SET points = points + 25 WHERE id = $1', [sId]);
      }
    }

    console.log('Seed completed successfully.');
  } catch (err) {
    console.error('Seed failed:', err);
  } finally {
    client.release();
    process.exit();
  }
}

seed();