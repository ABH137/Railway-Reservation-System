
const loginForm = document.getElementById('adminLoginForm');
const loginSection = document.getElementById('adminLoginSection');
const dashboard = document.getElementById('adminDashboard');
const logoutBtn = document.getElementById('adminLogoutBtn');

async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {})
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || 'Something went wrong');
    }

    return data;
}

// ADMIN LOGIN
loginForm.addEventListener('submit', async function(e) {
    e.preventDefault();

    try {
        const data = await apiRequest('/api/admin/login', {
            method: 'POST',
            body: JSON.stringify({
                email: document.getElementById('adminEmail').value,
                password: document.getElementById('adminPassword').value
            })
        });

        loginSection.hidden = true;
        dashboard.hidden = false;
        logoutBtn.hidden = false;

        document.getElementById('adminName').innerText = data.admin.admin_name;

        await loadDashboard();
        await loadTrains();

    } catch (error) {
        document.getElementById('adminLoginMessage').innerText = error.message;
    }
});

// DASHBOARD COUNTS
async function loadDashboard() {
    try {
        const data = await apiRequest('/api/admin/dashboard');

        document.getElementById('totalTrains').innerText = data.totalTrains;
        document.getElementById('totalBookings').innerText = data.totalBookings;
        document.getElementById('totalUsers').innerText = data.totalUsers;

    } catch (error) {
        alert(error.message);
    }
}

// CLEAR TRAIN FORM
function clearTrainForm() {
    document.getElementById('trainForm').reset();
    document.getElementById('trainId').value = '';
    document.getElementById('trainFormTitle').innerText = 'Add New Train';
    document.getElementById('saveTrainBtn').innerText = 'Add Train';
}

document.getElementById('resetTrainBtn').addEventListener('click', clearTrainForm);

// ADD OR UPDATE TRAIN
document.getElementById('trainForm').addEventListener('submit', async function(e) {
    e.preventDefault();

    const id = document.getElementById('trainId').value;

    const train = {
        train_number: document.getElementById('trainNumber').value,
        train_name: document.getElementById('trainName').value,
        source: document.getElementById('trainSource').value,
        destination: document.getElementById('trainDestination').value,
        departure_time: document.getElementById('departureTime').value,
        arrival_time: document.getElementById('arrivalTime').value,
        fare: document.getElementById('trainFare').value,
        total_seats: document.getElementById('totalSeats').value
    };

    try {
        const data = await apiRequest(
            id ? `/api/admin/trains/${id}` : '/api/admin/trains',
            {
                method: id ? 'PUT' : 'POST',
                body: JSON.stringify(train)
            }
        );

        document.getElementById('trainMessage').innerText = data.message;

        clearTrainForm();
        await loadTrains();
        await loadDashboard();

    } catch (error) {
        document.getElementById('trainMessage').innerText = error.message;
    }
});

// LOAD TRAINS
async function loadTrains() {
    const container = document.getElementById('adminTrains');
    container.innerHTML = 'Loading trains...';

    try {
        const trains = await apiRequest('/api/admin/trains');

        if (trains.length === 0) {
            container.innerHTML = '<p>No trains found.</p>';
            return;
        }

        container.innerHTML = trains.map(train => `
            <div class="booking-card">
                <h3>${train.train_name}</h3>
                <p>Train Number: ${train.train_number}</p>
                <p>Route: ${train.source} to ${train.destination}</p>
                <p>Departure: ${train.departure_time}</p>
                <p>Arrival: ${train.arrival_time}</p>
                <p>Fare: ₹${train.fare}</p>
                <p>Total Seats: ${train.total_seats}</p>
                <button type="button" data-edit="${train.train_id}">Edit</button>
                <button type="button" data-delete="${train.train_id}">Delete</button>
            </div>
        `).join('');

        container.querySelectorAll('[data-edit]').forEach(button => {
            button.addEventListener('click', () => {
                const train = trains.find(t => t.train_id == button.dataset.edit);
                editTrain(train);
            });
        });

        container.querySelectorAll('[data-delete]').forEach(button => {
            button.addEventListener('click', () => deleteTrain(button.dataset.delete));
        });

    } catch (error) {
        container.innerText = error.message;
    }
}

// EDIT TRAIN
function editTrain(train) {
    document.getElementById('trainId').value = train.train_id;
    document.getElementById('trainNumber').value = train.train_number;
    document.getElementById('trainName').value = train.train_name;
    document.getElementById('trainSource').value = train.source;
    document.getElementById('trainDestination').value = train.destination;
    document.getElementById('departureTime').value = String(train.departure_time).slice(0, 5);
    document.getElementById('arrivalTime').value = String(train.arrival_time).slice(0, 5);
    document.getElementById('trainFare').value = train.fare;
    document.getElementById('totalSeats').value = train.total_seats;

    document.getElementById('trainFormTitle').innerText = 'Update Train';
    document.getElementById('saveTrainBtn').innerText = 'Update Train';

    document.getElementById('trainFormTitle').scrollIntoView({ behavior: 'smooth' });
}

// DELETE TRAIN
async function deleteTrain(id) {
    if (!confirm('Are you sure you want to delete this train?')) return;

    try {
        const data = await apiRequest(`/api/admin/trains/${id}`, {
            method: 'DELETE'
        });

        alert(data.message);
        await loadTrains();
        await loadDashboard();

    } catch (error) {
        alert(error.message);
    }
}

document.getElementById('loadTrainsBtn').addEventListener('click', loadTrains);

// LOAD BOOKINGS
async function loadBookings() {
    const container = document.getElementById('adminBookings');
    container.innerHTML = 'Loading bookings...';

    try {
        const bookings = await apiRequest('/api/admin/bookings');

        if (bookings.length === 0) {
            container.innerHTML = '<p>No bookings found.</p>';
            return;
        }

        container.innerHTML = bookings.map(b => {
            const cancelled = String(b.booking_status).toUpperCase() === 'CANCELLED';

            return `
                <div class="booking-card">
                    <h3>${b.train_name || 'Train unavailable'}</h3>
                    <p>PNR: ${b.pnr}</p>
                    <p>Passenger: ${b.passenger_name}</p>
                    <p>Train Number: ${b.train_number || '-'}</p>
                    <p>Journey Date: ${b.journey_date}</p>
                    <p>Status: <strong>${b.booking_status}</strong></p>

                    ${
                        cancelled
                        ? '<p>Booking already cancelled.</p>'
                        : `<button type="button" data-cancel="${b.booking_id}">
                               Cancel Booking
                           </button>`
                    }
                </div>
            `;
        }).join('');

        container.querySelectorAll('[data-cancel]').forEach(button => {
            button.addEventListener('click', () => {
                cancelBooking(button.dataset.cancel);
            });
        });

    } catch (error) {
        container.innerText = error.message;
    }
}

// CANCEL BOOKING
async function cancelBooking(id) {
    if (!confirm('Are you sure you want to cancel this booking?')) {
        return;
    }

    try {
        const data = await apiRequest(`/api/admin/bookings/${id}/cancel`, {
            method: 'PUT'
        });

        alert(data.message);

        await loadBookings();
        await loadDashboard();

    } catch (error) {
        alert(error.message);
    }
}

document.getElementById('loadBookingsBtn').addEventListener('click', loadBookings);

// LOAD USERS
document.getElementById('loadUsersBtn').addEventListener('click', async function() {
    const container = document.getElementById('adminUsers');
    container.innerHTML = 'Loading users...';

    try {
        const users = await apiRequest('/api/admin/users');

        if (users.length === 0) {
            container.innerHTML = '<p>No users found.</p>';
            return;
        }

        container.innerHTML = users.map(user => `
            <div class="booking-card">
                <h3>${user.full_name}</h3>
                <p>Email: ${user.email}</p>
                <p>User ID: ${user.user_id}</p>
                <p>Joined: ${user.created_at}</p>
            </div>
        `).join('');

    } catch (error) {
        container.innerText = error.message;
    }
});

// ADMIN LOGOUT
logoutBtn.addEventListener('click', async function() {
    try {
        const data = await apiRequest('/api/admin/logout', {
            method: 'POST'
        });

        alert(data.message);

        dashboard.hidden = true;
        loginSection.hidden = false;
        logoutBtn.hidden = true;
        loginForm.reset();

    } catch (error) {
        alert(error.message);
    }
});
