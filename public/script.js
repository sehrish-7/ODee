document.addEventListener('DOMContentLoaded', () => {
    // 1. Identify current role from URL (e.g., student_dashboard.html)
    const path = window.location.pathname;
    const currentRole = path.includes('_dashboard') ? path.split('/').pop().split('_')[0] : 'student';
    const tableBody = document.getElementById('odTableBody');

    // --- LOGIN LOGIC ---
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('loginBtn');
            btn.innerText = "Authenticating...";
            btn.disabled = true;

            const res = await fetch('/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    role: document.getElementById('userRole').value,
                    username: document.getElementById('username').value,
                    password: document.getElementById('password').value
                })
            });
            const result = await res.json();
            if (result.success) {
                window.location.href = result.redirectTo;
            } else {
                alert("Invalid User ID or Password");
                btn.disabled = false;
                btn.innerText = "LOGIN";
            }
        });
    }

    // --- DATA LOADING (With Purple Status Pills) ---
    async function loadData() {
        if (!tableBody) return;
        
        try {
            const res = await fetch(`/get-requests?role=${currentRole}`);
            const data = await res.json();

            if (data.length === 0) {
                tableBody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:50px; color:#aaa;">No requests found in this category.</td></tr>';
                return;
            }

            tableBody.innerHTML = data.map(req => {
                const statusClass = req.status.toLowerCase();
                return `
                <tr>
                    <td><span class="id-badge">${req.student_id}</span></td>
                    <td>${new Date(req.event_date).toLocaleDateString('en-GB')}</td>
                    <td><strong>${req.reason}</strong></td>
                    <td>${req.duration} Day(s)</td>
                    <td>
                        <span class="status ${statusClass}">${req.status.replace('_', ' ')}</span>
                        
                        ${(currentRole === 'hod' || currentRole === 'faculty') ? `
                            <div class="action-btns" style="margin-top:10px;">
                                <button onclick="updateStat(${req.request_id}, 'Approve')" class="btn-approve" title="Approve">✔</button>
                                <button onclick="updateStat(${req.request_id}, 'Reject')" class="btn-reject" title="Reject">✖</button>
                            </div>
                        ` : ''}

                        ${currentRole === 'student' && req.status === 'Pending' ? `
                            <button onclick="delReq(${req.request_id})" class="btn-del">Delete</button>
                        ` : ''}
                    </td>
                </tr>
                `;
            }).join('');
        } catch (err) {
            console.error("Error loading dashboard:", err);
        }
    }

    // --- APPROVAL ACTIONS ---
    window.updateStat = async (id, action) => {
        const res = await fetch('/update-status', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, currentRole, action })
        });
        if (res.ok) loadData();
    };

    // --- DELETE ACTION ---
    window.delReq = async (id) => {
        if (confirm("Are you sure you want to delete this request?")) {
            await fetch(`/delete-request/${id}`, { method: 'DELETE' });
            loadData();
        }
    };

    // --- STUDENT SUBMISSION (With Double-Click Protection) ---
    const odForm = document.getElementById('odForm');
    if (odForm) {
        odForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = odForm.querySelector('button[type="submit"]');
            
            // Lock UI
            btn.disabled = true;
            btn.innerText = "Submitting...";

            const odData = {
                student_id: "STU101", // In a real app, this comes from session
                event_date: document.getElementById('eventDate').value,
                reason: document.getElementById('reason').value,
                duration: document.getElementById('duration').value
            };

            try {
                const res = await fetch('/apply-od', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(odData)
                });

                if (res.ok) {
                    // Success Visual
                    btn.style.backgroundColor = "#2ecc71";
                    btn.innerText = "Successfully Sent! ✔";
                    
                    setTimeout(() => {
                        document.getElementById('odModal').style.display = 'none';
                        odForm.reset();
                        btn.disabled = false;
                        btn.innerText = "Submit Request";
                        btn.style.backgroundColor = ""; // Reset to CSS default
                        loadData();
                    }, 1500);
                }
            } catch (err) {
                alert("Network error. Try again.");
                btn.disabled = false;
            }
        });
    }

    // Initial Load
    if (tableBody) loadData();
});