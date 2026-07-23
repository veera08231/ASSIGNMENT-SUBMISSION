# BETA – College Assignment Submission & Monitoring System

A responsive web app for college assignment submission and monitoring, with **Node.js + Express** backend and **SQLite** database.

## Tech Stack

- **Frontend**: HTML, CSS, vanilla JavaScript
- **Backend**: Node.js, Express
- **Database**: SQLite (via better-sqlite3)
- **Auth**: JWT

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Seed the database (creates `db/beta.db` with sample users and data):
   ```bash
   npm run seed
   ```

3. Start the server:
   ```bash
   npm start
   ```

4. Open **http://localhost:3000** in your browser.

## Demo Credentials

**Student:**
- Email/Register: `20CS001` or `20CS001@college.edu`
- Password: `pass123`

**Staff:**
- Email: `staff@college.edu`
- Password: `staff123`

## API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | /api/auth/login/student | - | Student login |
| POST | /api/auth/login/staff | - | Staff login |
| GET | /api/dashboard/student | Student | Dashboard stats |
| GET | /api/dashboard/staff | Staff | Dashboard stats |
| GET | /api/assignments | Both | List assignments |
| GET | /api/assignments/:id | Both | Get assignment |
| POST | /api/assignments | Staff | Create assignment |
| GET | /api/submissions | Both | List submissions |
| POST | /api/submissions | Student | Submit assignment |
| PATCH | /api/submissions/:id/status | Staff | Accept/Reject/Resubmit |
| POST | /api/students/import | Staff | Bulk import students from Excel/CSV |
| GET | /api/students/template | Staff | Download Excel template |
| GET | /api/reports | Staff | Reports (with filters) |
| GET | /api/notifications | Both | Notifications |

## Project Structure

```
e:\student\
├── server.js
├── package.json
├── db/
│   ├── schema.js
│   ├── seed.js
│   └── beta.db
├── routes/
│   ├── auth.js
│   ├── assignments.js
│   ├── submissions.js
│   ├── reports.js
│   ├── notifications.js
│   └── dashboard.js
├── middleware/
│   └── auth.js
├── uploads/
├── assets/
│   ├── css/styles.css
│   └── js/
│       ├── api.js
│       ├── auth.js
│       └── main.js
├── index.html
├── student-*.html
├── staff-*.html
├── reports.html
├── notifications.html
└── notifications-staff.html
```
