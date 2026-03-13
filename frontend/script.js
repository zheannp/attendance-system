let events = [];     // All events from backend
let students = [];   // All students from backend

// --------------------- Helper Functions ---------------------
function showSection(id) {
  document.querySelectorAll('.section').forEach(sec =>
    sec.classList.remove('active')
  );
  document.getElementById(id).classList.add('active');
}

// --------------------- Fetch Initial Data ---------------------
async function fetchData() {
  try {
    // Fetch events
    const resEvents = await fetch('http://localhost:3000/api/events');
    events = await resEvents.json();
    console.log('Events:', events);

    // Fetch students
    const resStudents = await fetch('http://localhost:3000/api/students');
    students = await resStudents.json();
    console.log('Students:', students);

    populateEvents();

  } catch (err) {
    console.error('Fetch data error:', err);
  }
}

// --------------------- Populate Events List ---------------------
function populateEvents() {
  const list = document.getElementById('eventsList');
  list.innerHTML = '';

  events.forEach(e => {
    const li = document.createElement('li');

    li.textContent = `${e.event_name} (${e.event_date})`;

    li.addEventListener('click', () => {
      const uploadDiv = document.getElementById('uploadAttendance');

      uploadDiv.style.display = 'block';
      uploadDiv.dataset.eventId = e.id;

      document.getElementById('selectedEventName').textContent =
        e.event_name;
    });

    list.appendChild(li);
  });

  // Populate dropdown
  const select = document.getElementById('selectEvent');
  select.innerHTML = '<option value="">Select Event</option>';

  events.forEach(e => {
    const option = document.createElement('option');

    option.value = e.id;
    option.textContent = e.event_name;

    select.appendChild(option);
  });
}

// --------------------- Add Event ---------------------
document.getElementById('addEventForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const name = document.getElementById('eventName').value;
  const date = document.getElementById('eventDate').value;

  try {
    const res = await fetch('http://localhost:3000/api/events/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event_name: name,
        event_date: date
      })
    });

    const data = await res.json();

    if (data.success) {

      events.push({
        id: data.id,
        event_name: name,
        event_date: date
      });

      populateEvents();

      alert('Event added!');

      document.getElementById('eventName').value = '';
      document.getElementById('eventDate').value = '';

    } else {
      alert('Failed to add event.');
    }

  } catch (err) {
    console.error('Add event error:', err);
  }
});

// --------------------- Select Event ---------------------
document.getElementById('selectEvent').addEventListener('change', async (e) => {

  const eventId = e.target.value;

  const uploadDiv = document.getElementById('uploadAttendance');
  const uploadStatus = document.getElementById('uploadStatus');
  const tbody = document.getElementById('attendanceTable');

  uploadStatus.textContent = '';
  tbody.innerHTML = '';

  if (!eventId) {
    uploadDiv.style.display = 'none';
    return;
  }

  uploadDiv.style.display = 'block';
  uploadDiv.dataset.eventId = eventId;

  await loadAttendanceTable(eventId);
});

// --------------------- Upload CSV ---------------------
function setupUpload() {

  const uploadBtn = document.getElementById('uploadBtn');
  const fileInput = document.getElementById('attendanceFile');
  const uploadDiv = document.getElementById('uploadAttendance');
  const uploadStatus = document.getElementById('uploadStatus');

  uploadBtn.addEventListener('click', async () => {

    const eventId = uploadDiv.dataset.eventId;

    if (!eventId) return alert('Select an event first');
    if (!fileInput.files.length) return alert('Select CSV file');

    const formData = new FormData();
    formData.append('file', fileInput.files[0]);

    uploadStatus.textContent = 'Uploading...';

    try {

      const res = await fetch(
        `http://localhost:3000/api/attendance/upload/${eventId}`,
        {
          method: 'POST',
          body: formData
        }
      );

      const data = await res.json();

      if (data.success) {

        uploadStatus.textContent =
          `Attendance uploaded! Marked ${data.inserted} students.`;

      } else {
        uploadStatus.textContent =
          data.message || 'Something went wrong.';
      }

      fileInput.value = '';

      await loadAttendanceTable(eventId);

    } catch (err) {

      console.error('Upload error:', err);
      uploadStatus.textContent = 'Upload failed';

    }
  });
}

// --------------------- Load Attendance Table ---------------------
async function loadAttendanceTable(eventId) {

  const tbody = document.getElementById('attendanceTable');
  const counter = document.getElementById('attendanceCount');

  tbody.innerHTML = '';
  counter.textContent = 'Total Present: 0';

  try {

    const res = await fetch(
      `http://localhost:3000/api/attendance/event/${eventId}`
    );

    const data = await res.json();

    if (!data || data.length === 0) {

      tbody.innerHTML = `
        <tr>
          <td colspan="3" style="text-align:center;">
            No attendance yet
          </td>
        </tr>
      `;

      return;
    }

    counter.textContent = `Total Present: ${data.length}`;

    data.forEach(s => {

      tbody.innerHTML += `
        <tr>
          <td>${s.student_id}</td>
          <td>${s.first_name} ${s.middle_name || ''} ${s.last_name}</td>
          <td>${s.course_year}</td>
        </tr>
      `;

    });

  } catch (err) {
    console.error('Load error:', err);
  }
}

// --------------------- Search Student ---------------------
async function searchStudent() {

  const query =
    document.getElementById('searchInput').value.trim().toLowerCase();

  const tbody = document.getElementById('studentResults');
  const detailsDiv = document.getElementById('studentDetails');

  tbody.innerHTML = '';
  detailsDiv.innerHTML = '';

  if (!query) return;

  const student = students.find(s =>
    s.student_id.toLowerCase() === query ||
    `${s.first_name} ${s.last_name}`.toLowerCase().includes(query)
  );

  if (!student) {

    detailsDiv.innerHTML =
      '<p style="color:red;">Student not found</p>';

    return;
  }

  // Show info
  detailsDiv.innerHTML = `
    <table>
      <tr>
        <td><strong>ID:</strong></td>
        <td>${student.student_id}</td>
      </tr>

      <tr>
        <td><strong>Name:</strong></td>
        <td>${student.first_name} ${student.middle_name || ''} ${student.last_name}</td>
      </tr>

      <tr>
        <td><strong>Course:</strong></td>
        <td>${student.course_year}</td>
      </tr>

      <tr>
        <td><strong>Section:</strong></td>
        <td>${student.section || ''}</td>
      </tr>
    </table>
  `;

  try {

    const res = await fetch(
      `http://localhost:3000/api/attendance/student/${student.student_id}`
    );

    const data = await res.json();

    events.forEach(ev => {

      const attended =
        data.some(a => a.event_name === ev.event_name);

      tbody.innerHTML += `
        <tr>
          <td>${ev.event_name}</td>
          <td>${ev.event_date}</td>
          <td>${attended ? 'Present' : 'Absent'}</td>
        </tr>
      `;

    });

  } catch (err) {
    console.error('Search error:', err);
  }
}

const role = localStorage.getItem("role");
if (role === "checker") {
  document.querySelectorAll('.sidebar li').forEach(li => {
    const text = li.textContent.trim(); // remove extra spaces
    if (!['View Attendance', 'Search Student'].includes(text)) {
      li.style.display = 'none';
    }
  });
}



//login script

// --------------------- INIT ---------------------
fetchData();
setupUpload();
