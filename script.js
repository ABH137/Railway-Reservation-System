
const form = document.getElementById('searchForm');

// SEARCH TRAINS
form.addEventListener('submit', async function(event) {

    event.preventDefault();

    const source = document.getElementById('source').value;
    const destination = document.getElementById('destination').value;
    const results = document.getElementById('results');

    results.innerHTML = "Searching Trains...";

    try {
        const response = await fetch(
            `/api/trains?source=${encodeURIComponent(source)}&destination=${encodeURIComponent(destination)}`
        );

        const trains = await response.json();

        if (!response.ok) {
            results.innerHTML = "Train search failed!";
            return;
        }

        if (trains.length === 0) {
            results.innerHTML = "No trains found!";
            return;
        }

        results.innerHTML = "<h2>Available Trains</h2>";

        trains.forEach(train => {
            results.innerHTML += `
                <div class="train-card">
                    <h3>${train.train_name}</h3>
                    <p>Train Number: ${train.train_number}</p>
                    <p>${train.source} → ${train.destination}</p>
                    <p>Departure: ${train.departure_time}</p>
                    <p>Arrival: ${train.arrival_time}</p>
                    <p>Fare: ₹${train.fare}</p>
                    <p>Total Seats: ${train.total_seats}</p>

                    <button type="button"
                        onclick="selectTrain(${train.train_id})">
                        Book Now
                    </button>
                </div>
            `;
        });

    } catch (error) {
        results.innerHTML = "Something went wrong!";
        console.log(error);
    }
});

// SELECT TRAIN
function selectTrain(trainId) {

    document.getElementById('selectedTrainId').value = trainId;

    document.getElementById('bookingDate').value =
        document.getElementById('journeyDate').value;

    document.getElementById('passengerBooking').scrollIntoView({
        behavior: 'smooth'
    });
}

// CONFIRM BOOKING
document.getElementById('bookingForm').addEventListener('submit', async function(event) {

    event.preventDefault();

    const bookingData = {
        passenger_name: document.getElementById('passengerName').value,
        age: document.getElementById('age').value,
        gender: document.getElementById('gender').value,
        train_id: document.getElementById('selectedTrainId').value,
        journey_date: document.getElementById('bookingDate').value
    };

    const message = document.getElementById('bookingMessage');

    if (!bookingData.train_id) {
        message.innerHTML = "Please select a train first!";
        return;
    }

    try {
        const response = await fetch('/api/bookings', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(bookingData)
        });

        const result = await response.json();

        if (!response.ok) {
            message.innerHTML = "Error: " + (result.error || result.message);
            return;
        }

        message.innerHTML =
            result.message + "<br>PNR: " + result.pnr;

    } catch (error) {
        message.innerHTML = "Server Error: " + error.message;
        console.log(error);
    }
});

// CHECK PNR STATUS
document.getElementById('pnrForm').addEventListener('submit', async function(event) {

    event.preventDefault();

    const pnr = document.getElementById('pnrNumber').value.trim();
    const resultBox = document.getElementById('pnrResult');

    resultBox.innerHTML = "Checking PNR...";

    try {
        const response = await fetch(`/api/pnr/${encodeURIComponent(pnr)}`);
        const data = await response.json();

        if (!response.ok) {
            resultBox.innerHTML = data.message || "PNR not found!";
            return;
        }

        resultBox.innerHTML = `
            <div class="train-card">
                <h3>PNR: ${data.pnr}</h3>
                <p>Passenger: ${data.passenger_name}</p>
                <p>Age: ${data.age}</p>
                <p>Gender: ${data.gender}</p>
                <p>Train: ${data.train_name}</p>
                <p>Train Number: ${data.train_number}</p>
                <p>Route: ${data.source} → ${data.destination}</p>
                <p>Departure: ${data.departure_time}</p>
                <p>Arrival: ${data.arrival_time}</p>
                <p>Journey Date: ${data.journey_date}</p>
                <p>Booking Status: ${data.booking_status}</p>
            </div>
        `;

    } catch (error) {
        resultBox.innerHTML = "Server Error: " + error.message;
        console.log(error);
    }
});

// CANCEL TRAIN TICKET
document.getElementById('cancelForm').addEventListener('submit', async function(event) {

    event.preventDefault();

    const pnr = document.getElementById('cancelPnr').value.trim();
    const message = document.getElementById('cancelMessage');

    if (!confirm("Are you sure you want to cancel this ticket?")) {
        return;
    }

    message.innerHTML = "Cancelling Ticket...";

    try {
        const response = await fetch(`/api/cancel/${encodeURIComponent(pnr)}`, {
            method: 'PUT'
        });

        const text = await response.text();
console.log("Server Response:", text);

let result;

try {
    result = JSON.parse(text);
} catch (error) {
    message.innerHTML = "Server returned HTML instead of JSON. Check Console.";
    return;
}
        if (!response.ok) {
            message.innerHTML = result.message;
            return;
        }

        message.innerHTML = result.message + "<br>PNR: " + result.pnr;

    } catch (error) {
        message.innerHTML = "Server Error: " + error.message;
        console.log(error);
    }

});

// USER REGISTRATION
document.getElementById('registerForm').addEventListener('submit', async function(event) {

    event.preventDefault();

    const userData = {
        full_name: document.getElementById('fullName').value,
        email: document.getElementById('email').value,
        password: document.getElementById('password').value
    };

    const message = document.getElementById('registerMessage');

    message.innerHTML = "Registering...";

    try {

        const response = await fetch('/api/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(userData)
        });

        const result = await response.json();

        if (!response.ok) {
            message.innerHTML = result.message;
            return;
        }

        message.innerHTML = result.message;

        document.getElementById('registerForm').reset();

    } catch (error) {

        message.innerHTML = "Server Error: " + error.message;
        console.log(error);

    }

});

// USER LOGIN
document.getElementById('loginForm').addEventListener('submit', async function(event) {

    event.preventDefault();

    const loginData = {
        email: document.getElementById('loginEmail').value,
        password: document.getElementById('loginPassword').value
    };

    const message = document.getElementById('loginMessage');

    message.innerHTML = "Logging in...";

    try {

        const response = await fetch('/api/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(loginData)
        });

        const result = await response.json();

        if (!response.ok) {
            message.innerHTML = result.message;
            return;
        }

        message.innerHTML = "Welcome, " + result.user.full_name + "!";

        document.getElementById('loginForm').reset();

    } catch (error) {

        message.innerHTML = "Server Error: " + error.message;
        console.log(error);

    }

});
// MY BOOKINGS
document.getElementById('myBookingsBtn').addEventListener('click', async () => {

    const resultDiv = document.getElementById('myBookingsResult');

    try {
        const response = await fetch('/api/my-bookings');
        const bookings = await response.json();

        if (!response.ok) {
            resultDiv.innerHTML = bookings.message;
            return;
        }

        if (bookings.length === 0) {
            resultDiv.innerHTML = "<p>No bookings found!</p>";
            return;
        }

        resultDiv.innerHTML = bookings.map(booking => `
            <div class="booking-card">
                <h3>${booking.train_name}</h3>
                <p><b>PNR:</b> ${booking.pnr}</p>
                <p><b>Passenger:</b> ${booking.passenger_name}</p>
                <p><b>Train:</b> ${booking.train_number}</p>
                <p><b>Route:</b> ${booking.source} → ${booking.destination}</p>
                <p><b>Journey Date:</b> ${booking.journey_date}</p>
                <p><b>Status:</b> ${booking.booking_status}</p>
                <p><b>Fare:</b> ₹${booking.fare}</p>
            </div>
        `).join('');

    } catch (error) {
        resultDiv.innerHTML = "Something went wrong!";
        console.log(error);
    }
});
// USER LOGOUT
document.getElementById('logoutBtn').addEventListener('click', async () => {

    try {
        const response = await fetch('/api/logout', {
            method: 'POST'
        });

        const data = await response.json();

        document.getElementById('logoutMessage').innerText = data.message;

    } catch (error) {
        console.log(error);
    }
});