
const API_BASE = "https://railway-reservation-system-qrko.onrender.com";

// CHECK PNR STATUS
document.getElementById('pnrForm').addEventListener('submit', async function (e) {
    e.preventDefault();

    const pnr = document.getElementById('pnrNumber').value.trim();
    const result = document.getElementById('pnrResult');

    try {
        const response = await fetch(
            `${API_BASE}/api/pnr/${encodeURIComponent(pnr)}`,
            {
                method: 'GET'
            }
        );

        const data = await response.json();

        if (!response.ok) {
            result.textContent = data.message || 'PNR not found';
            return;
        }

        const quotaLabels = {
            GENERAL: 'General',
            TATKAL: 'Tatkal',
            PREMIUM_TATKAL: 'Premium Tatkal'
        };

        result.innerHTML = `
            <div class="booking-card">
                <h3>PNR Details</h3>
                <p><b>PNR:</b> ${data.pnr}</p>
                <p><b>Passenger:</b> ${data.passenger_name}</p>
                <p><b>Train:</b> ${data.train_name}</p>
                <p><b>Route:</b> ${data.source} → ${data.destination}</p>
                <p><b>Journey Date:</b> ${String(data.journey_date).split('T')[0]}</p>
                <p><b>Ticket Quota:</b> ${quotaLabels[data.quota_type] || 'General'}</p>
                <p><b>Ticket Fare:</b> ₹${Number(data.ticket_fare).toLocaleString('en-IN')}</p>
                <p><b>Status:</b> ${data.booking_status}</p>
            </div>
        `;

    } catch (error) {
        console.error('PNR Check Error:', error);
        result.textContent = 'Something went wrong. Please try again.';
    }
});


// CANCEL TICKET
document.getElementById('cancelForm').addEventListener('submit', async function (e) {
    e.preventDefault();

    const pnr = document.getElementById('cancelPnr').value.trim();
    const message = document.getElementById('cancelMessage');

    try {
        const response = await fetch(
            `${API_BASE}/api/cancel/${encodeURIComponent(pnr)}`,
            {
                method: 'PUT',
                credentials: 'include'
            }
        );

        const data = await response.json();

        message.textContent = data.message || (
            response.ok ? 'Ticket cancelled successfully' : 'Unable to cancel ticket'
        );

    } catch (error) {
        console.error('Ticket Cancellation Error:', error);
        message.textContent = 'Something went wrong. Please try again.';
    }
});
