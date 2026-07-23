# Data Addition and Verification Report

Successfully added 5 default teachers and 25 students to the system, with each teacher "allocated" to 5 students through their shared department and section (Year 2, Section A).

## 1. Seeded Data Overview

| Teacher | Department | Students (5 each) |
| :--- | :--- | :--- |
| Teacher 1 (`teacher1@college.edu`) | CSE | Student 1 - Student 5 |
| Teacher 2 (`teacher2@college.edu`) | ECE | Student 6 - Student 10 |
| Teacher 3 (`teacher3@college.edu`) | IT | Student 11 - Student 15 |
| Teacher 4 (`teacher4@college.edu`) | MECH | Student 16 - Student 20 |
| Teacher 5 (`teacher5@college.edu`) | CIVIL | Student 21 - Student 25 |

> [!NOTE]
> All teachers use the password: `staff123`
> All students use the password: `pass123`

## 2. Testing & Verification

Each process was tested using automated integration requests:
- [x] **Database Seeding**: Truncated all existing tables and re-initialized with 5 staff and 25 students.
- [x] **Staff Login**: Verified `teacher1@college.edu` can successfully log in and receive a JWT token.
- [x] **Student Login**: Verified `student1@college.edu` can successfully log in and receive a JWT token.
- [x] **Assignment Creation**: Automatically created 1 starter assignment for each department (5 total).
- [x] **Global Verification**: Confirmed exact counts: 5 Staff, 25 Students, 5 Assignments.

## 3. How to Run Further Tests
You can manually run the integration test script:
```bash
node tests/test_processes.js
```
Or use the seeding script if you need to reset the data:
```bash
node db/seed_default.js
```
