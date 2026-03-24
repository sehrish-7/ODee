const express = require('express');
const { Pool } = require('pg');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = 3000;

// --- DATABASE CONNECTION ---
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { 
        rejectUnauthorized: false 
    },
    // Adding a timeout to prevent the server from hanging on a bad connection
    connectionTimeoutMillis: 5000 
});

// Detailed Connection Test
pool.connect((err, client, release) => {
    if (err) {
        console.error('❌ DATABASE CONNECTION ERROR:');
        console.error('Message:', err.message);
        console.log('\n👉 TROUBLESHOOTING TIP:');
        console.log('If you see ENOTFOUND, try removing "-pooler" from your DATABASE_URL in the .env file.');
    } else {
        console.log('✅ DATABASE CONNECTED SUCCESSFULLY TO NEON!');
        release();
    }
});

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// --- ROUTES ---

// Login logic
app.post('/login', async (req, res) => {
    const { username, password, role } = req.body;
    try {
        const result = await pool.query(
            'SELECT * FROM users WHERE username = $1 AND password = $2 AND role = $3',
            [username, password, role]
        );
        if (result.rows.length > 0) {
            res.json({ success: true, redirectTo: `${role}_dashboard.html` });
        } else {
            res.status(401).json({ success: false });
        }
    } catch (err) {
        res.status(500).json({ success: false });
    }
});

// Fetching requests based on approval level
app.get('/get-requests', async (req, res) => {
    const role = req.query.role;
    try {
        let query = 'SELECT * FROM od_requests';
        let params = [];

        if (role === 'hod') {
            query += ' WHERE status = $1';
            params = ['Pending'];
        } else if (role === 'faculty') {
            query += ' WHERE status = $1';
            params = ['HOD_Approved'];
        } else if (role === 'staff') {
            query += ' WHERE status = $1';
            params = ['Fully_Approved'];
        }

        const result = await pool.query(query + ' ORDER BY request_id DESC', params);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json([]);
    }
});

// Approval Logic (HOD -> Faculty -> Staff)
app.post('/update-status', async (req, res) => {
    const { id, currentRole, action } = req.body;
    let nextStatus = 'Rejected';

    if (action === 'Approve') {
        if (currentRole === 'hod') nextStatus = 'HOD_Approved';
        else if (currentRole === 'faculty') nextStatus = 'Fully_Approved';
    }

    try {
        await pool.query('UPDATE od_requests SET status = $1 WHERE request_id = $2', [nextStatus, id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false });
    }
});

// Student Submission
app.post('/apply-od', async (req, res) => {
    const { student_id, event_date, reason, duration } = req.body;
    try {
        await pool.query(
            'INSERT INTO od_requests (student_id, event_date, reason, duration, status) VALUES ($1, $2, $3, $4, \'Pending\')',
            [student_id, event_date, reason, duration]
        );
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false });
    }
});

// Delete Request
app.delete('/delete-request/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM od_requests WHERE request_id = $1', [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false });
    }
});

app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
});