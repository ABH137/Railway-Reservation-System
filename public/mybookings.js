
const API_BASE = "https://railway-reservation-system-qrko.onrender.com";

const myBookingsBtn = document.getElementById('myBookingsBtn');
const myBookingsResult = document.getElementById('myBookingsResult');
const logoutMessage = document.getElementById('logoutMessage');

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[char]));
}

function formatDate(value) {
    return value ? String(value).split('T')[0] : '';
}

myBookingsBtn.addEventListener('click', async function () {
    myBookingsResult.textContent = 'Loading bookings...';
    try {
        const response = await fetch(`${API_BASE}/api/my-bookings`, { credentials: 'include' });
        const data = await response.json();
        if (!response.ok) {
            myBookingsResult.innerHTML = `<p>${escapeHtml(data.message || 'Please login first')}</p>`;
            return;
        }
        if (!Array.isArray(data) || data.length === 0) {
            myBookingsResult.innerHTML = '<p>No bookings found.</p>';
            return;
        }

        const quotaLabels = {
            GENERAL: 'General',
            TATKAL: 'Tatkal',
            PREMIUM_TATKAL: 'Premium Tatkal'
        };

        myBookingsResult.innerHTML = data.map(booking => `
            <div class="booking-card">
                <h3>${escapeHtml(booking.train_name)}</h3>
                <p><b>Train Number:</b> ${escapeHtml(booking.train_number)}</p>
                <p><b>Route:</b> ${escapeHtml(booking.source)} → ${escapeHtml(booking.destination)}</p>
                <p><b>PNR:</b> ${escapeHtml(booking.pnr)}</p>
                <p><b>Passenger:</b> ${escapeHtml(booking.passenger_name)}</p>
                <p><b>Age:</b> ${escapeHtml(booking.age)}</p>
                <p><b>Gender:</b> ${escapeHtml(booking.gender)}</p>
                <p><b>Journey Date:</b> ${escapeHtml(formatDate(booking.journey_date))}</p>
                <p><b>Ticket Quota:</b> ${escapeHtml(quotaLabels[booking.quota_type] || 'General')}</p>
                <p><b>Ticket Fare:</b> ₹${Number(booking.ticket_fare || 0).toLocaleString('en-IN', {minimumFractionDigits: 2})}</p>
                <p><b>Booking Status:</b> ${escapeHtml(booking.booking_status)}</p>
                <hr>
                <p><b>Payment Status:</b> ${escapeHtml(booking.payment_status || 'NOT_RECORDED')}</p>
                <p><b>Payment Method:</b> ${escapeHtml(booking.payment_method || '—')}</p>
                <p><b>Transaction ID:</b> ${escapeHtml(booking.transaction_id || '—')}</p>
            </div>
        `).join('');
    } catch (error) {
        myBookingsResult.textContent = 'Server Error. Please try again.';
    }
});

document.getElementById('logoutBtn').addEventListener('click', async function () {
    try {
        const response = await fetch(`${API_BASE}/api/logout`, {
            method: 'POST',
            credentials: 'include'
        });
        const data = await response.json();
        logoutMessage.textContent = data.message || 'Logout completed';
        if (response.ok) {
            myBookingsResult.innerHTML = '';
        }
    } catch (error) {
        logoutMessage.textContent = 'Logout failed';
    }
});
