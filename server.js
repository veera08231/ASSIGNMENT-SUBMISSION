const express = require('express');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
const fs = require('fs');

const { initDB } = require('./db/schema');

const authRouter = require('./routes/auth');
const assignmentsRouter = require('./routes/assignments');
const submissionsRouter = require('./routes/submissions');
const reportsRouter = require('./routes/reports');
const notificationsRouter = require('./routes/notifications');
const dashboardRouter = require('./routes/dashboard');
const studentsRouter = require('./routes/students');
const projectsRouter = require('./routes/projects');
const odRouter = require('./routes/od');
const noticesRouter = require('./routes/notices');
const interactionsRouter = require('./routes/interactions');

const app = express();
initDB();
const PORT = process.env.PORT || 3000;

// Ensure uploads dir exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const upload = multer({
  dest: uploadsDir,
  limits: { fileSize: 10 * 1024 * 1024 },
});

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(express.static(__dirname));
app.use('/uploads', express.static(uploadsDir));

// API routes
app.use('/api/auth', authRouter);
app.use('/api/assignments', assignmentsRouter);
app.use('/api/submissions', submissionsRouter(upload));
app.use('/api/reports', reportsRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/students', upload.single('file'), studentsRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/od', odRouter(upload));
app.use('/api/notices', noticesRouter);
app.use('/api/interactions', interactionsRouter);

// Serve React frontend build from raja-project/dist/
const reactBuildPath = path.join(__dirname, 'raja-project', 'dist');
if (fs.existsSync(reactBuildPath)) {
  app.use(express.static(reactBuildPath));
  // SPA fallback: all non-API routes serve index.html
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(path.join(reactBuildPath, 'index.html'));
    }
  });
} else {
  // Fallback: serve original index.html when React build doesn't exist
  app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`BETA server running at http://localhost:${PORT}`);
});
