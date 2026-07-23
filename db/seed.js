const bcrypt = require('bcryptjs');
const { pool, initDB } = require('./schema');

const hash = (p) => bcrypt.hashSync(p, 10);

async function seed() {
  await initDB();
  const connection = await pool.getConnection();

  try {
    // Clear existing data (optional, be careful with production)
    await connection.query('SET FOREIGN_KEY_CHECKS = 0');
    await connection.query('TRUNCATE TABLE submission_partners');
    await connection.query('TRUNCATE TABLE submissions');
    await connection.query('TRUNCATE TABLE projects');
    await connection.query('TRUNCATE TABLE assignments');
    await connection.query('TRUNCATE TABLE users');
    await connection.query('SET FOREIGN_KEY_CHECKS = 1');

    console.log('Seeding users...');
    await connection.query(`
      INSERT INTO users (email, password_hash, role, register_no, name, department, year, section)
      VALUES 
      (?, ?, 'student', '20CS001', 'John Doe', 'CSE', 2, 'A'),
      (?, ?, 'student', '20CS002', 'Jane Smith', 'CSE', 2, 'A'),
      (?, ?, 'student', '21CS005', 'Alex Kumar', 'CSE', 2, 'B'),
      (?, ?, 'staff', NULL, 'Dr. Smith', 'CSE', NULL, NULL)
    `, [
      '20CS001@college.edu', hash('pass123'),
      '20CS002@college.edu', hash('pass123'),
      '21CS005@college.edu', hash('pass123'),
      'staff@college.edu', hash('staff123')
    ]);

    const [staff] = await connection.query('SELECT id FROM users WHERE role = "staff" LIMIT 1');
    const staffId = staff[0].id;

    console.log('Seeding assignments...');
    await connection.query(`
      INSERT INTO assignments (title, subject, description, deadline, department, year, section, staff_id, is_pinned, tags)
      VALUES 
      ('Database Design Project', 'Database Systems', 'Design and implement a normalized schema.', '2025-06-15 23:59:00', 'CSE', 2, 'A', ?, 1, '#SQL, #Design'),
      ('Web Development Lab 3', 'Web Technologies', 'Build a responsive layout.', '2025-06-18 23:59:00', 'CSE', 2, 'A', ?, 0, '#HTML, #CSS'),
      ('OS Assignment 2', 'Operating Systems', 'Process scheduling algorithms.', '2025-06-10 23:59:00', 'CSE', 2, 'A', ?, 0, '#C++, #OS'),
      ('Data Structures Quiz', 'Data Structures', 'Implement BST operations.', '2025-06-20 23:59:00', 'CSE', 2, 'B', ?, 0, '#Java')
    `, [staffId, staffId, staffId, staffId]);

    const [users] = await connection.query('SELECT id FROM users WHERE role = "student"');
    const john = users[0], jane = users[1], alex = users[2];

    const [assignments] = await connection.query('SELECT id FROM assignments');
    const a1 = assignments[0], a2 = assignments[1], a3 = assignments[2];

    console.log('Seeding submissions...');
    const [subResult] = await connection.query(`
      INSERT INTO submissions (assignment_id, student_id, custom_id, share_uuid, video_link, file_path, original_filename, notes, status, version, submitted_at)
      VALUES (?, ?, 'SUB2025-001', 'sub-uuid-1', 'https://youtube.com/watch?v=123', 'uploads/placeholder.pdf', 'db_design_final.pdf', 'Finished basic schema.', 'accepted', 1, '2025-06-12 10:00:00')
    `, [a1.id, john.id]);

    const submissionId = subResult.insertId;
    await connection.query('INSERT INTO submission_partners (submission_id, student_id) VALUES (?, ?)', [submissionId, alex.id]);

    await connection.query(`
       INSERT INTO submissions (assignment_id, student_id, custom_id, share_uuid, video_link, file_path, original_filename, notes, status, version, submitted_at)
       VALUES (?, ?, 'SUB2025-002', 'sub-uuid-2', NULL, 'uploads/placeholder2.pdf', 'layout_draft.pdf', NULL, 'rejected', 1, '2025-06-08 14:00:00')
    `, [a2.id, jane.id]);

    console.log('Seeding projects...');
    await connection.query(`
      INSERT INTO projects (student_id, type, title, description, link, likes, status, feedback, version)
      VALUES 
      (?, 'Project', 'Campus Navigation App', 'A full-stack app for finding paths on campus.', 'https://github.com/johndoe/nav-app', 12, 'approved', 'Excellent implementation!', 1),
      (?, 'Project', 'AI Chat Interface', 'React frontend for exploring LLM capabilities.', 'https://github.com/janesmith/ai-chat', 34, 'pending', NULL, 1),
      (?, 'OD', 'Inter-College Hackathon', 'Participation in the Tech-A-Thon at MIT.', 'https://techathon.com/alex-kumar', 0, 'rejected', 'Please provide a valid certificate link.', 1)
    `, [john.id, jane.id, alex.id]);

    console.log('Seed completed successfully.');
  } catch (err) {
    console.error('Seed failed:', err);
  } finally {
    connection.release();
    process.exit();
  }
}

seed();
