const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const multer = require('multer');
const fs = require('fs');
const csv = require('csv-parser');

const upload = multer({ dest: 'uploads/' }); // multer setup

const app = express();
app.use(express.json());
app.use(cors());

// ---------------------- MySQL Connection ---------------------- //
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '5316',
  database: 'attendance_system'
});

db.connect(err => {
  if (err) throw err;
  console.log('Connected to MySQL database');
});

// ---------------------- Serve Frontend ---------------------- //
app.use(express.static('../frontend'));

// ---------------------- API ROUTES ---------------------- //

// Get all students
app.get('/api/students', (req, res) => {
  db.query('SELECT * FROM students', (err, results) => {
    if (err) return res.status(500).send(err);
    res.json(results);
  });
});

// Get all events
app.get('/api/events', (req, res) => {
  db.query('SELECT * FROM events', (err, results) => {
    if (err) return res.status(500).send(err);
    res.json(results);
  });
});

// Add event
app.post('/api/events/add', (req, res) => {
  const { event_name, event_date } = req.body;

  db.query(
    'INSERT INTO events (event_name, event_date) VALUES (?, ?)',
    [event_name, event_date],
    (err, result) => {
      if (err) return res.status(500).send(err);
      res.json({ success: true, id: result.insertId });
    }
  );
});

// Get attendance of student
app.get('/api/attendance/student/:student_id', (req, res) => {
  const studentId = req.params.student_id;

  const query = `
    SELECT e.event_name, e.event_date
    FROM attendance a
    JOIN students s ON a.student_id = s.id
    JOIN events e ON a.event_id = e.id
    WHERE s.student_id = ?
  `;

  db.query(query, [studentId], (err, results) => {
    if (err) return res.status(500).send(err);
    res.json(results);
  });
});

// Get attendance of event
app.get('/api/attendance/event/:event_id', (req, res) => {
  const eventId = req.params.event_id;

  const query = `
    SELECT 
      s.student_id,
      s.first_name,
      s.middle_name,
      s.last_name,
      s.course_year
    FROM attendance a
    JOIN students s ON a.student_id = s.id
    WHERE a.event_id = ?
  `;

  db.query(query, [eventId], (err, results) => {
    if (err) return res.status(500).send(err);
    res.json(results);
  });
});

// Login database
app.post('/api/login', (req, res) => {

  const { username, password } = req.body;

  const query =
  "SELECT * FROM users WHERE username=? AND password=?";

  db.query(query, [username, password], (err, results) => {

    if(err) return res.status(500).send(err);

    if(results.length > 0){

      res.json({
        success:true,
        role: results[0].role
      });

    }else{

      res.json({
        success:false,
        message:"Invalid login"
      });

    }

  });

});


// Upload CSV
app.post('/api/attendance/upload/:event_id', upload.single('file'), (req, res) => {
  const eventId = req.params.event_id;

  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No file uploaded' });
  }

  const filePath = req.file.path;
  const attendees = [];

  fs.createReadStream(filePath)
    .pipe(csv())
    .on('data', (row) => {
      if (row['ID Number']) {
        attendees.push(row['ID Number'].trim());
      }
    })
    .on('end', () => {

      if (attendees.length === 0) {
        fs.unlinkSync(filePath);
        return res.json({ success: false, message: 'CSV wrong format.' });
      }

      db.query(
        'SELECT id FROM students WHERE student_id IN (?)',
        [attendees],
        (err, studentsFound) => {
          if (err) return res.status(500).send(err);

          if (studentsFound.length === 0) {
            fs.unlinkSync(filePath);
            return res.json({ success: false, message: 'No students matched.' });
          }

          const attendanceData = studentsFound.map(s => [
            s.id,
            eventId
          ]);

          db.query(
            'INSERT IGNORE INTO attendance (student_id, event_id) VALUES ?',
            [attendanceData],
            (err, result) => {
              fs.unlinkSync(filePath);

              if (err) return res.status(500).send(err);

              res.json({
                success: true,
                inserted: result.affectedRows
              });
            }
          );
        }
      );
    });
});

// ---------------------- Start Server ---------------------- //
const PORT = 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
