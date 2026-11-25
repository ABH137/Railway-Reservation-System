
// Check PNR Status
document.getElementById('pnrForm').addEventListener('submit', async function(e) {
    e.preventDefault();

    const pnr = document.getElementById('pnrNumber').value;

    try {
        const response = await fetch(`/api/pnr/${pnr}`);
        const data = await response.json();

        if (!response.ok) {
            document.getElementById('pnrResult').innerHTML =
                `<p>${data.message || 'PNR not found'}</p>`;
            return;
        }

        document.getElementById('pnrResult').innerHTML = `
            <div class="booking-card">
                <h3>PNR Details</h3>
                <p><b>PNR:</b> ${data.pnr}</p>
                <p><b>Passenger:</b> ${data.passenger_name}</p>
                <p><b>Train:</b> ${data.train_name}</p>
                <p><b>Journey Date:</b> ${data.journey_date}</p>
                <p><b>Status:</b> ${data.booking_status}</p>
            </div>
        `;
    } catch (error) {
        document.getElementById('pnrResult').innerHTML =
            '<p>Something went wrong. Please try again.</p>';
    }
});


// Cancel Ticket
document.getElementById('cancelForm').addEventListener('submit', async function(e) {
    e.preventDefault();

    const pnr = document.getElementById('cancelPnr').value;

    try {
        const response = await fetch(`/api/cancel/${pnr}`, {
            method: 'PUT'
        });

        const data = await response.json();

        document.getElementById('cancelMessage').innerHTML =
            `<p>${data.message}</p>`;

    } catch (error) {
        document.getElementById('cancelMessage').innerHTML =
            '<p>Something went wrong. Please try again.</p>';
    }
});

document.getElementById('pnrForm').addEventListener('submit', async function(e) {
    e.preventDefault();

    const pnr = document.getElementById('pnrNumber').value;

    try {
        const response = await fetch(`/api/pnr/${encodeURIComponent(pnr)}`);
        const data = await response.json();

        if (!response.ok) {
            document.getElementById('pnrResult').innerHTML =
                `<p>${data.message || 'PNR not found'}</p>`;
            return;
        }

        const quotaLabels = {
            GENERAL: 'General',
            TATKAL: 'Tatkal',
            PREMIUM_TATKAL: 'Premium Tatkal'
        };

        document.getElementById('pnrResult').innerHTML = `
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
        document.getElementById('pnrResult').innerHTML =
            '<p>Something went wrong. Please try again.</p>';
    }
});

// CANCEL TICKET
document.getElementById('cancelForm').addEventListener('submit', async function(e) {
    e.preventDefault();

    const pnr = document.getElementById('cancelPnr').value;

    try {
        const response = await fetch(`/api/cancel/${encodeURIComponent(pnr)}`, {
            method: 'PUT'
        });

        const data = await response.json();

        document.getElementById('cancelMessage').innerHTML =
            `<p>${data.message}</p>`;

    } catch (error) {
        document.getElementById('cancelMessage').innerHTML =
            '<p>Something went wrong. Please try again.</p>';
    }
});

