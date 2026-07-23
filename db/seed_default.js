const bcrypt = require('bcryptjs');
const { pool, initDB } = require('./schema');

const hash = (p) => bcrypt.hashSync(p, 10);

async function seed() {
  await initDB();
  const connection = await pool.getConnection();

  try {
    // Clear existing data
    await connection.query('SET FOREIGN_KEY_CHECKS = 0');
    await connection.query('TRUNCATE TABLE submission_partners');
    await connection.query('TRUNCATE TABLE submissions');
    await connection.query('TRUNCATE TABLE projects');
    await connection.query('TRUNCATE TABLE assignments');
    await connection.query('TRUNCATE TABLE users');
    await connection.query('TRUNCATE TABLE notifications');
    await connection.query('TRUNCATE TABLE od_requests');
    await connection.query('TRUNCATE TABLE attendance');
    await connection.query('TRUNCATE TABLE notices');
    await connection.query('TRUNCATE TABLE comments');
    await connection.query('TRUNCATE TABLE reactions');
    await connection.query('TRUNCATE TABLE activity_feed');
    await connection.query('TRUNCATE TABLE user_badges');
    await connection.query('SET FOREIGN_KEY_CHECKS = 1');

    console.log('Seeding 5 staff members with specific subjects...');
    const staffMembers = [
        { name: 'Dr. DBMS Specialist', subject: 'DBMS', email: 'teacher1@college.edu' },
        { name: 'Prof. OS Expert', subject: 'OS', email: 'teacher2@college.edu' },
        { name: 'Mr. Python Coder', subject: 'PYTHON', email: 'teacher3@college.edu' },
        { name: 'Ms. Java Developer', subject: 'JAVA', email: 'teacher4@college.edu' },
        { name: 'Sr. Web Artisan', subject: 'Web Development', email: 'teacher5@college.edu' }
    ];
    
    const staffIds = [];
    for (const s of staffMembers) {
        const [result] = await connection.query(`
            INSERT INTO users (email, password_hash, role, name, department)
            VALUES (?, ?, 'staff', ?, ?)
        `, [
            s.email,
            hash('staff123'),
            s.name,
            'Engineering'
        ]);
        staffIds.push({ id: result.insertId, subject: s.subject });
    }

    console.log('Seeding 25 students...');
    const studentIds = [];
    for (let i = 1; i <= 25; i++) {
        const dept = i <= 15 ? 'CSE' : 'ECE';
        const regNo = `23${dept}${String(i).padStart(3, '0')}`;
        const [result] = await connection.query(`
            INSERT INTO users (email, password_hash, role, register_no, name, department, year, section, points)
            VALUES (?, ?, 'student', ?, ?, ?, 2, 'A', 0)
        `, [
            `student${i}@college.edu`,
            hash('pass123'),
            regNo,
            `Student ${i}`,
            dept
        ]);
        studentIds.push(result.insertId);
    }

    console.log('Each teacher posting a global assignment...');
    const assignmentIds = [];
    for (const { id: staffId, subject } of staffIds) {
        const [result] = await connection.query(`
            INSERT INTO assignments (title, subject, description, deadline, department, year, section, staff_id, is_pinned, tags)
            VALUES (?, ?, ?, ?, NULL, NULL, NULL, ?, ?, ?)
        `, [
            `${subject} Assignment 1`,
            subject,
            `Welcome to the ${subject} course. Please complete this introductory task.`,
            '2026-12-31 23:59:00',
            staffId,
            1,
            `#${subject}`
        ]);
        assignmentIds.push(result.insertId);
    }

    console.log('Simulating completion for some students...');
    // We'll set student 1-5 as high performers (complete 4-5 tasks)
    // and student 6-10 as partial (1-2 tasks)
    for (let i = 0; i < 10; i++) {
        const sId = studentIds[i];
        const numTasks = i < 5 ? 5 : 2; // High vs low performance
        const subset = [...assignmentIds].sort(() => 0.5 - Math.random()).slice(0, numTasks);
        
        for (const aId of subset) {
            await connection.query(`
                INSERT INTO submissions (assignment_id, student_id, custom_id, share_uuid, file_path, original_filename, notes, status, version, submitted_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, 'accepted', 1, NOW())
            `, [
                aId, sId, `SUB-${sId}-${aId}`, `uuid-${sId}-${aId}`, 
                'uploads/completed.pdf', 'completed.pdf', 'Done.'
            ]);
            
            // Award points for completion
            await connection.query('UPDATE users SET points = points + 25 WHERE id = ?', [sId]);
        }
    }

    console.log('Seed completed successfully. Data is ready for dashboard/rank viewing.');
  } catch (err) {
    console.error('Seed failed:', err);
  } finally {
    connection.release();
    process.exit();
  }
}

seed();
