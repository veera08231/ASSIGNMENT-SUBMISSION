/**
 * BETA Auth handlers
 */
async function handleStudentLogin(form, btn) {
  const id = form.querySelector('#id')?.value;
  const password = form.querySelector('#password')?.value;
  if (!id || !password) { alert('Enter ID and password'); return; }
  btn.disabled = true;
  btn.textContent = 'Logging in...';
  try {
    const res = await API.post('/api/auth/login/student', { id, password });
    API.setAuth(res.token, res.user);
    location.href = 'student-dashboard.html';
  } catch (e) {
    alert(e.error || 'Login failed');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Login';
  }
}

async function handleStudentSignup(form, btn) {
  const name = form.querySelector('#name')?.value;
  const register_no = form.querySelector('#register_no')?.value;
  const email = form.querySelector('#email')?.value;
  const department = form.querySelector('#department')?.value;
  const year = form.querySelector('#year')?.value;
  const section = form.querySelector('#section')?.value;
  const password = form.querySelector('#password')?.value;

  if (!name || !register_no || !email || !password) {
    alert('Please fill in Name, Register No, Email, and Password');
    return;
  }
  
  btn.disabled = true;
  btn.textContent = 'Signing up...';
  try {
    const res = await API.post('/api/auth/signup/student', { 
      name, register_no, email, department, 
      year: year ? parseInt(year, 10) : null, 
      section, password 
    });
    API.setAuth(res.token, res.user);
    location.href = 'student-dashboard.html';
  } catch (e) {
    alert(e.error || 'Signup failed');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Sign Up';
  }
}

async function handleCreateAssignment(form, btn) {
  const title = form.querySelector('#title')?.value;
  const subject = form.querySelector('#subject')?.value;
  const description = form.querySelector('#description')?.value;
  const deadline = form.querySelector('#deadline')?.value;
  const department = form.querySelector('#department')?.value;
  const year = form.querySelector('#year')?.value;
  const section = form.querySelector('#section')?.value;
  if (!title || !subject || !deadline) { alert('Title, subject and deadline required'); return; }
  btn.disabled = true;
  btn.textContent = 'Creating...';
  try {
    await API.post('/api/assignments', { title, subject, description, deadline, department: department || null, year: year ? +year : null, section: section || null });
    alert('Assignment created');
    location.href = 'staff-dashboard.html';
  } catch (e) {
    alert(e.error || 'Failed');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Create Assignment';
  }
}

async function handleUploadSubmission(form, btn) {
  const assignmentId = form.querySelector('input[name="assignment_id"]')?.value;
  if (!assignmentId) { alert('Assignment required'); return; }
  const fd = new FormData(form);
  fd.set('assignment_id', assignmentId);
  fd.delete('file');
  const fileInput = form.querySelector('#file');
  if (fileInput?.files?.[0]) fd.append('file', fileInput.files[0]);
  btn.disabled = true;
  btn.textContent = 'Submitting...';
  try {
    await API.post('/api/submissions', fd, true);
    alert('Submission uploaded');
    location.reload();
  } catch (e) {
    alert(e.error || 'Upload failed');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Submit';
  }
}

async function handleStaffLogin(form, btn) {
  const id = form.querySelector('#id')?.value;
  const password = form.querySelector('#password')?.value;
  if (!id || !password) { alert('Enter ID and password'); return; }
  btn.disabled = true;
  btn.textContent = 'Logging in...';
  try {
    const res = await API.post('/api/auth/login/staff', { id, password });
    API.setAuth(res.token, res.user);
    location.href = 'staff-dashboard.html';
  } catch (e) {
    alert(e.error || 'Login failed');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Login';
  }
}
