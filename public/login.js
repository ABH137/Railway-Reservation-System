

const API_BASE = "https://railway-reservation-system-qrko.onrender.com";

const registerForm = document.getElementById('registerForm');
const loginForm = document.getElementById('loginForm');
const logoutBtn = document.getElementById('logoutBtn');


// ==========================================
// USER REGISTRATION
// ==========================================

if (registerForm) {
    registerForm.addEventListener('submit', async function (e) {
        e.preventDefault();

        const full_name = document.getElementById('fullName').value.trim();
        const email = document.getElementById('email').value.trim();
        const password = document.getElementById('password').value;

        try {
            const response = await fetch(`${API_BASE}/api/register`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include',
                body: JSON.stringify({
                    full_name,
                    email,
                    password
                })
            });

            const data = await response.json();

            document.getElementById('registerMessage').innerText =
                data.message || 'Registration failed';

            if (response.ok) {
                registerForm.reset();
            }

        } catch (error) {
            console.error('Registration Error:', error);

            document.getElementById('registerMessage').innerText =
                'Server Error';
        }
    });
}


// ==========================================
// USER LOGIN
// ==========================================

if (loginForm) {
    loginForm.addEventListener('submit', async function (e) {
        e.preventDefault();

        const email = document.getElementById('loginEmail').value.trim();
        const password = document.getElementById('loginPassword').value;

        const loginMessage = document.getElementById('loginMessage');

        try {
            const response = await fetch(`${API_BASE}/api/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include',
                body: JSON.stringify({
                    email,
                    password
                })
            });

            const data = await response.json();

            loginMessage.innerText = data.message || 'Login failed';

            if (response.ok) {
                loginForm.reset();

                // CHECK PENDING BOOKING
                const pendingBooking =
                    sessionStorage.getItem('pendingBooking');

                if (pendingBooking) {
                    const booking = JSON.parse(pendingBooking);

                    const params = new URLSearchParams({
                        source: booking.source,
                        destination: booking.destination,
                        date: booking.journey_date,
                        resumeBooking: '1'
                    });

                    setTimeout(() => {
                        window.location.href =
                            `search.html?${params.toString()}`;
                    }, 700);

                } else {
                    setTimeout(() => {
                        window.location.href = 'index.html';
                    }, 700);
                }
            }

        } catch (error) {
            console.error('Login Error:', error);

            loginMessage.innerText = 'Server Error';
        }
    });
}


// ==========================================
// USER LOGOUT
// ==========================================

if (logoutBtn) {
    logoutBtn.addEventListener('click', async function () {

        try {
            const response = await fetch(`${API_BASE}/api/logout`, {
                method: 'POST',
                credentials: 'include'
            });

            const data = await response.json();

            document.getElementById('logoutMessage').innerText =
                data.message || 'Logout failed';

            if (response.ok) {
                sessionStorage.removeItem('pendingBooking');

                setTimeout(() => {
                    window.location.href = 'login.html';
                }, 700);
            }

        } catch (error) {
            console.error('Logout Error:', error);

            document.getElementById('logoutMessage').innerText =
                'Logout failed';
        }
    });
}
