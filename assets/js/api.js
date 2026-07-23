/**
 * BETA API client
 */
const API = {
  BASE: '',
  getToken() { return localStorage.getItem('token'); },
  getUser() { try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; } },
  setAuth(token, user) {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user || {}));
  },
  saveAuth(token, user) { this.setAuth(token, user); },
  clearAuth() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('role');
  },
  async request(method, path, body, isForm) {
    const opts = { method, headers: {} };
    const token = this.getToken();
    if (token) opts.headers['Authorization'] = 'Bearer ' + token;
    if (!isForm && body) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    } else if (body && body instanceof FormData) {
      opts.body = body;
    }
    const r = await fetch(this.BASE + path, opts);
    const data = r.ok ? (r.headers.get('content-type')?.includes('json') ? await r.json() : null) : await r.json().catch(() => ({}));
    if (!r.ok) throw { status: r.status, ...data };
    return data;
  },
  get(path) { return this.request('GET', path); },
  post(path, body, isForm) { return this.request('POST', path, body, isForm); },
  patch(path, body) { return this.request('PATCH', path, body); },
  requireAuth(expectedRole) {
    const token = this.getToken();
    const user = this.getUser();
    if (!token) {
      if (expectedRole === 'student') location.href = 'student-login.html';
      else if (expectedRole === 'staff') location.href = 'staff-login.html';
      else if (expectedRole === 'mentor') location.href = 'mentor-login.html';
      else location.href = 'index.html';
      return false;
    }
    
    if (expectedRole) {
      const allowedRoles = Array.isArray(expectedRole) ? expectedRole : [expectedRole];
      if (!allowedRoles.includes(user.role)) {
        this.clearAuth();
        if (allowedRoles.includes('student')) location.href = 'student-login.html';
        else if (allowedRoles.includes('mentor')) location.href = 'mentor-login.html';
        else location.href = 'staff-login.html';
        return false;
      }
    }
    return true;
  }
};
