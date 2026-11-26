
const API_BASE = "https://railway-reservation-system-qrko.onrender.com";

const params = new URLSearchParams(window.location.search);
const paymentRef = params.get('ref');
const summary = document.getElementById('paymentSummary');
const paymentForm = document.getElementById('paymentForm');
const resultBox = document.getElementById('paymentResult');
const payNowBtn = document.getElementById('payNowBtn');
const failPaymentBtn = document.getElementById('failPaymentBtn');

let paymentDetails = null;
let processing = false;

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[char]));
}

function formatDate(value) {
    if (!value) return '';
    return String(value).split('T')[0];
}

// LOAD PAYMENT DETAILS
async function loadPayment() {
    if (!paymentRef) {
        summary.innerHTML = '<p class="error-message">Payment reference is missing. Please start booking again.</p>';
        paymentForm.hidden = true;
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/api/payments/${encodeURIComponent(paymentRef)}`, {
            credentials: 'include'
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Unable to load payment.');
        }

        paymentDetails = data;

        summary.innerHTML = `
            <div class="payment-summary-card">
                <p><strong>Payment Reference:</strong> ${escapeHtml(data.payment_ref)}</p>
                <p><strong>Train:</strong> ${escapeHtml(data.train_name)} (${escapeHtml(data.train_number)})</p>
                <p><strong>Route:</strong> ${escapeHtml(data.source)} → ${escapeHtml(data.destination)}</p>
                <p><strong>Passenger:</strong> ${escapeHtml(data.passenger_name)}</p>
                <p><strong>Journey Date:</strong> ${escapeHtml(formatDate(data.journey_date))}</p>
                <p><strong>Quota:</strong> ${escapeHtml(data.quota_type)}</p>
                <h2 class="payment-amount">Amount: ₹${Number(data.amount).toLocaleString('en-IN', {minimumFractionDigits: 2})}</h2>
                <p><strong>Current Payment Status:</strong> ${escapeHtml(data.payment_status)}</p>
            </div>`;

        if (data.payment_status !== 'PENDING') {
            paymentForm.hidden = true;

            resultBox.innerHTML = `
                <p class="error-message">This payment has already been processed: ${escapeHtml(data.payment_status)}.</p>
                <p><a href="mybookings.html">Go to My Bookings</a></p>
            `;
        }

    } catch (error) {
        summary.innerHTML = `<p class="error-message">${escapeHtml(error.message)}</p>`;
        paymentForm.hidden = true;
    }
}

// COMPLETE PAYMENT
async function completePayment(outcome) {
    if (processing || !paymentDetails) return;

    const selected = document.querySelector('input[name="paymentMethod"]:checked');

    if (!selected) {
        resultBox.textContent = 'Please select a payment method.';
        return;
    }

    processing = true;
    payNowBtn.disabled = true;
    failPaymentBtn.disabled = true;

    resultBox.textContent = outcome === 'SUCCESS'
        ? 'Processing demo payment...'
        : 'Simulating payment failure...';

    try {
        const response = await fetch(`${API_BASE}/api/payments/${encodeURIComponent(paymentRef)}/complete`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify({
                outcome,
                payment_method: selected.value
            })
        });

        const data = await response.json();

        if (!response.ok && !data.payment_status) {
            throw new Error(data.message || 'Payment could not be processed.');
        }

        paymentForm.hidden = true;

        if (data.payment_status === 'SUCCESS') {

            resultBox.innerHTML = `
                <div class="success-message payment-result-card">
                    <h2>🎉 Demo Payment Successful!</h2>
                    <p><strong>Booking Status:</strong> CONFIRMED</p>
                    <p><strong>PNR:</strong> ${escapeHtml(data.pnr)}</p>
                    <p><strong>Transaction ID:</strong> ${escapeHtml(data.transaction_id)}</p>
                    <p><strong>Amount:</strong> ₹${Number(data.ticket_fare).toLocaleString('en-IN', {minimumFractionDigits: 2})}</p>
                    <p>Your ticket is confirmed. Save your PNR.</p>
                    <p>
                        <a href="mybookings.html">View My Bookings</a> |
                        <a href="pnr.html">Check PNR</a>
                    </p>
                </div>
            `;

        } else {

            resultBox.innerHTML = `
                <div class="error-message payment-result-card">
                    <h2>Payment Failed</h2>
                    <p>${escapeHtml(data.message || 'Demo payment failed. No ticket was booked.')}</p>
                    <p><strong>Payment Status:</strong> FAILED</p>
                    ${data.transaction_id ? `<p><strong>Transaction ID:</strong> ${escapeHtml(data.transaction_id)}</p>` : ''}
                    <p>No PNR has been generated.</p>
                    <p><a href="search.html">Try Booking Again</a></p>
                </div>
            `;
        }

    } catch (error) {
        resultBox.textContent = error.message;
        payNowBtn.disabled = false;
        failPaymentBtn.disabled = false;

    } finally {
        processing = false;
    }
}

// PAYMENT FORM SUBMIT
paymentForm.addEventListener('submit', event => {
    event.preventDefault();
    completePayment('SUCCESS');
});

// FAIL PAYMENT BUTTON
failPaymentBtn.addEventListener('click', () => {
    completePayment('FAILED');
});

// INITIALIZE
loadPayment();
