/**
 * BETA - College Assignment Submission & Monitoring System
 */

(function () {
  'use strict';

  function initSidebarToggle() {
    const menuBtn = document.querySelector('.topbar-menu-btn');
    const sidebar = document.querySelector('.sidebar');
    if (!menuBtn || !sidebar) return;
    menuBtn.addEventListener('click', function () {
      sidebar.classList.toggle('open');
    });
  }

  function initActiveNav() {
    const path = window.location.pathname || '';
    const filename = path.split('/').pop() || 'index.html';
    document.querySelectorAll('.sidebar-nav a').forEach(function (link) {
      const href = link.getAttribute('href') || '';
      const linkFile = href.split('/').pop().split('?')[0];
      if (linkFile === filename || (filename === '' && linkFile === 'index.html')) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    });
  }

  function initLogout() {
    document.querySelectorAll('a[href="index.html"]').forEach(function (a) {
      if (a.closest('.sidebar-nav')) {
        a.addEventListener('click', function (e) {
          e.preventDefault();
          if (typeof API !== 'undefined') API.clearAuth();
          location.href = 'index.html';
        });
      }
    });
  }

  function initForms() {
    document.querySelectorAll('form[data-api]').forEach(function (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        const btn = form.querySelector('button[type="submit"]');
        const action = form.dataset.api;
        if (action && typeof window[action] === 'function') {
          window[action](form, btn);
        }
      });
    });
  }

  function initSidebar() {
    const sidebar = document.getElementById('mainSidebar');
    if (!sidebar) return;
    
    const user = typeof API !== 'undefined' ? API.getUser() : {};
    const role = user.role || localStorage.getItem('role');
    
    let links = '';
    if (role === 'student') {
      links = `
        <a href="student-dashboard.html"><i class="fa-solid fa-house-chimney"></i> Dashboard</a>
        <a href="student-assignments.html"><i class="fa-solid fa-clipboard-list"></i> View Assignments</a>
        <a href="student-upload.html"><i class="fa-solid fa-file-arrow-up"></i> Upload Assignment</a>
        <a href="student-submissions.html"><i class="fa-solid fa-list-check"></i> Submission Status</a>
        <a href="student-od.html"><i class="fa-solid fa-calendar-day"></i> On-Duty Requests</a>
        <a href="student-profile.html"><i class="fa-solid fa-user"></i> Student Profile</a>
        <a href="notifications.html"><i class="fa-solid fa-bell"></i> Notifications</a>
      `;
    } else if (role === 'staff') {
      links = `
        <a href="staff-dashboard.html"><i class="fa-solid fa-house-chimney"></i> Dashboard</a>
        <a href="staff-create-assignment.html"><i class="fa-solid fa-plus"></i> Create Assignment</a>
        <a href="staff-import-students.html"><i class="fa-solid fa-file-import"></i> Import Students</a>
        <a href="staff-students.html"><i class="fa-solid fa-users"></i> Student Directory</a>
        <a href="staff-submissions.html"><i class="fa-solid fa-file-circle-check"></i> View Submissions</a>
        <a href="staff-od-approval.html"><i class="fa-solid fa-calendar-check"></i> OD Management</a>
        <a href="staff-approvals.html"><i class="fa-solid fa-check-double"></i> Project Approvals</a>
        <a href="reports.html"><i class="fa-solid fa-chart-line"></i> Reports</a>
        <a href="notifications-staff.html"><i class="fa-solid fa-bell"></i> Notifications</a>
      `;
    } else if (role === 'mentor') {
      links = `
        <a href="mentor-dashboard.html"><i class="fa-solid fa-house-chimney"></i> Dashboard</a>
        <a href="staff-students.html"><i class="fa-solid fa-users"></i> My Students</a>
        <a href="staff-submissions.html"><i class="fa-solid fa-gauge-high"></i> Activity</a>
        <a href="notifications-staff.html"><i class="fa-solid fa-bell"></i> Notifications</a>
      `;
    }
    
    if (links) {
      sidebar.innerHTML = `
        <div class="sidebar-brand">BETA</div>
        <nav class="sidebar-nav">
          ${links}
          <a href="index.html" style="color: #EF4444;"><i class="fa-solid fa-right-from-bracket"></i> Logout</a>
        </nav>
      `;
    } else {
      // If role not found yet, try again in 1s
      sidebar.innerHTML = '<div class="sidebar-brand">BETA</div><div style="padding: 2rem; font-size: 11px; color: var(--text-muted);">Syncing Portal...</div>';
      setTimeout(initSidebar, 1000);
    }

    // Dynamic Topbar Text
    const topbarTitle = document.querySelector('.topbar span, .topbar h2');
    if (topbarTitle && role) {
      if (role === 'student') topbarTitle.textContent = 'Student Portal';
      else if (role === 'staff') topbarTitle.textContent = 'Staff Portal';
      else if (role === 'mentor') topbarTitle.textContent = 'Mentor Portal';
    }

    initActiveNav();
    initLogout();
  }

  function initPreview() {
    const modal = document.createElement('div');
    modal.id = 'previewModal';
    modal.style = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.8);z-index:9999;display:none;align-items:center;justify-content:center;padding:2rem;';
    modal.innerHTML = `
      <div style="background:white;width:100%;max-width:1000px;height:90vh;border-radius:12px;position:relative;display:flex;flex-direction:column;">
        <div style="padding:1rem;border-bottom:1px solid #eee;display:flex;justify-content:space-between;align-items:center;">
          <strong id="previewTitle">File Preview</strong>
          <button onclick="document.getElementById('previewModal').style.display='none'" style="border:none;background:none;font-size:1.5rem;cursor:pointer;">&times;</button>
        </div>
        <div id="previewBody" style="flex:1;overflow:auto;display:flex;align-items:center;justify-content:center;background:#f8fafc;"></div>
      </div>
    `;
    document.body.appendChild(modal);

    window.previewFile = function(url, title = 'File Preview') {
      const body = document.getElementById('previewBody');
      const ext = url.split('.').pop().toLowerCase();
      document.getElementById('previewTitle').textContent = title;
      
      if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) {
        body.innerHTML = `<img src="${url}" style="max-width:100%;max-height:100%;object-fit:contain;">`;
      } else if (ext === 'pdf') {
        body.innerHTML = `<iframe src="${url}" style="width:100%;height:100%;border:none;"></iframe>`;
      } else {
        body.innerHTML = `<div style="text-align:center;"><p>Preview not available for this file type.</p><a href="${url}" target="_blank" class="btn btn-primary">Download File</a></div>`;
      }
      modal.style.display = 'flex';
    };
  }

  function initToasts() {
    const container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);

    window.showToast = function (message, type = 'info') {
      const toast = document.createElement('div');
      toast.className = `toast toast-${type} animate-fade`;
      toast.innerHTML = `<span>${message}</span><button style="background:none;border:none;color:white;cursor:pointer;margin-left:10px;">&times;</button>`;
      container.appendChild(toast);
      toast.querySelector('button').onclick = () => toast.remove();
      setTimeout(() => toast.remove(), 5000);
    };
  }

  function initCountUp() {
    window.animateCount = function (el, target) {
      if (!el) return;
      let start = 0;
      const duration = 1000;
      const step = (timestamp) => {
        if (!start) start = timestamp;
        const progress = Math.min((timestamp - start) / duration, 1);
        el.innerText = Math.floor(progress * target);
        if (progress < 1) window.requestAnimationFrame(step);
      };
      window.requestAnimationFrame(step);
      el.classList.add('count-up');
    };
  }

  function initDragDrop() {
    window.initFileUpload = function (dropZoneId, fileInputId, onUpload) {
      const zone = document.getElementById(dropZoneId);
      const input = document.getElementById(fileInputId);
      if (!zone || !input) return;

      zone.onclick = () => input.click();
      zone.ondragover = (e) => { e.preventDefault(); zone.classList.add('active'); };
      zone.ondragleave = () => zone.classList.remove('active');
      zone.ondrop = (e) => {
        e.preventDefault();
        zone.classList.remove('active');
        if (e.dataTransfer.files.length) {
          input.files = e.dataTransfer.files;
          if (onUpload) onUpload(e.dataTransfer.files[0]);
        }
      };
    };
  }

  function initFAB() {
    const user = typeof API !== 'undefined' ? API.getUser() : {};
    if (!user.id) return;

    const fab = document.createElement('div');
    fab.className = 'fab-wrapper';
    
    let menuItems = '';
    if (user.role === 'student') {
      menuItems = `
        <a href="student-upload.html" class="fab-item">Submit Assignment</a>
        <a href="student-od.html" class="fab-item">Request OD</a>
      `;
    } else if (user.role === 'mentor') {
      menuItems = `
        <a href="mentor-dashboard.html" class="fab-item">Mentor Dashboard</a>
        <a href="staff-students.html" class="fab-item">View Mentees</a>
        <a href="reports.html" class="fab-item">View Reports</a>
      `;
    } else {
      menuItems = `
        <a href="staff-create-assignment.html" class="fab-item">New Assignment</a>
        <a href="staff-dashboard.html" class="fab-item">View Activity</a>
      `;
    }

    fab.innerHTML = `
      <div class="fab animate-bounce"><span>+</span></div>
      <div class="fab-menu">${menuItems}</div>
    `;
    document.body.appendChild(fab);
  }

  function initAIChat() {
    const launcher = document.createElement('div');
    launcher.className = 'ai-chat-launcher animate-bounce';
    launcher.innerHTML = '✨';
    launcher.title = 'Ask BETA Assistant';
    
    const chatWindow = document.createElement('div');
    chatWindow.className = 'ai-chat-window glass';
    chatWindow.innerHTML = `
      <div class="ai-chat-header">
        <div><strong>BETA Assistant</strong><span class="ai-typing"> is typing...</span></div>
        <button id="close-ai" style="background:none;border:none;color:white;font-size:1.5rem;cursor:pointer;">&times;</button>
      </div>
      <div class="ai-chat-body" id="ai-chat-body">
        <div class="ai-msg ai-msg-bot">Hello! I am your BETA Assistant. How can I help you today?</div>
      </div>
      <div class="ai-chat-input-area">
        <input type="text" id="ai-input" class="ai-chat-input" placeholder="Type your question...">
        <button id="send-ai" class="btn btn-primary btn-sm" style="padding: 10px 16px;">Send</button>
      </div>
    `;
    
    document.body.appendChild(launcher);
    document.body.appendChild(chatWindow);
    
    launcher.onclick = () => {
      launcher.classList.remove('animate-bounce');
      chatWindow.style.display = chatWindow.style.display === 'flex' ? 'none' : 'flex';
      const body = document.getElementById('ai-chat-body');
      body.scrollTop = body.scrollHeight;
    };
    
    document.getElementById('close-ai').onclick = () => chatWindow.style.display = 'none';
    
    const sendBtn = document.getElementById('send-ai');
    const input = document.getElementById('ai-input');
    const body = document.getElementById('ai-chat-body');
    const typing = document.querySelector('.ai-typing');
    
    async function handleSend() {
      const text = input.value.trim();
      if (!text) return;
      
      body.innerHTML += `<div class="ai-msg ai-msg-user animate-fade">${text}</div>`;
      input.value = '';
      body.scrollTop = body.scrollHeight;
      
      typing.style.display = 'inline';
      
      // AI Response Logic
      setTimeout(() => {
        let reply = "I'm not sure about that. Try checking the Documentation or contact support.";
        const low = text.toLowerCase();
        
        if (low.includes('assignment')) {
          reply = "You can view assignments in the 'View Assignments' tab. If you're a staff member, use 'Create Assignment' to post new ones.";
        } else if (low.includes('od') || low.includes('duty')) {
          reply = "On-Duty requests can be submitted through the 'On-Duty' tab. Staff can approve them in 'OD Management'.";
        } else if (low.includes('points') || low.includes('score')) {
          reply = "You earn points by submitting assignments before the deadline and participating in project tasks.";
        } else if (low.includes('hello') || low.includes('hi')) {
          reply = "Hello! Hope your day is going well. I'm BETA Assistant, how can I assist with your college work today?";
        } else if (low.includes('deadlines')) {
          reply = "Urgent deadlines are listed on your Dashboard under 'Pending Deadlines'. Always stay ahead!";
        } else if (low.includes('thank')) {
          reply = "You're very welcome! I'm here to help you succeed in BETA.";
        }
        
        body.innerHTML += `<div class="ai-msg ai-msg-bot animate-fade">${reply}</div>`;
        typing.style.display = 'none';
        body.scrollTop = body.scrollHeight;
      }, 1200);
    }
    
    sendBtn.onclick = handleSend;
    input.onkeypress = (e) => { if (e.key === 'Enter') handleSend(); };
  }

  function init() {
    initSidebar();
    initSidebarToggle();
    initActiveNav();
    initLogout();
    initForms();
    initPreview();
    initToasts();
    initCountUp();
    initDragDrop();
    initFAB();
    initAIChat();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
