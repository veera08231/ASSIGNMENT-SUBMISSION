const BASE_URL = 'http://localhost:3000/api';

async function testAll() {
  console.log('--- Starting Integration Test ---');
  
  try {
    // 1. Staff Login
    console.log('\n1. Testing Staff Login (teacher1@college.edu)...');
    const staffLoginRes = await fetch(`${BASE_URL}/auth/staff/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'teacher1@college.edu', password: 'staff123' })
    });
    const staffData = await staffLoginRes.json();
    if (!staffData.token) throw new Error('Staff login failed');
    console.log('✓ Staff Login Successful');
    const staffToken = staffData.token;

    // 2. Student Login
    console.log('\n2. Testing Student Login (student1@college.edu)...');
    const studentLoginRes = await fetch(`${BASE_URL}/auth/student/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'student1@college.edu', password: 'pass123' })
    });
    const studentData = await studentLoginRes.json();
    if (!studentData.token) throw new Error('Student login failed');
    console.log('✓ Student Login Successful');
    const studentToken = studentData.token;

    // 3. Get Me
    console.log('\n3. Testing Auth Me (Student)...');
    const meRes = await fetch(`${BASE_URL}/auth/me`, {
      headers: { 'Authorization': `Bearer ${studentToken}` }
    });
    const meData = await meRes.json();
    console.log(`✓ Auth Me: Logged in as ${meData.name} (${meData.email})`);

    // 4. List Assignments
    console.log('\n4. Testing Assignment Fetching...');
    const assignmentsRes = await fetch(`${BASE_URL}/assignments`, {
      headers: { 'Authorization': `Bearer ${studentToken}` }
    });
    const assignments = await assignmentsRes.json();
    console.log(`✓ Found ${assignments.length} assignments`);
    if (assignments.length > 0) {
        console.log(`  - Latest: ${assignments[0].title}`);
    }

    // 5. Staff Dashboard Stats
    console.log('\n5. Testing Staff Dashboard Stats...');
    const statsRes = await fetch(`${BASE_URL}/dashboard/staff/stats`, {
      headers: { 'Authorization': `Bearer ${staffToken}` }
    });
    const statsData = await statsRes.json();
    console.log(`✓ Dashboard Stats: Active Assignments: ${statsData.activeAssignments || 0}, Total Submissions: ${statsData.totalSubmissions || 0}`);

    console.log('\n--- All Basic Verification Tests Passed! ---');
  } catch (err) {
    console.error('\n✖ Test Failed:', err.message);
    process.exit(1);
  }
}

testAll();
