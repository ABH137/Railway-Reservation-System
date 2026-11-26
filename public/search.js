
const API_BASE = "https://railway-reservation-system-qrko.onrender.com";

const form = document.getElementById("searchForm");
const bookingForm = document.getElementById("bookingForm");

let currentTrains = [];
let selectedTrain = null;

const params = new URLSearchParams(window.location.search);


// READ API RESPONSE SAFELY
async function readApiResponse(response) {
    const text = await response.text();

    try {
        return text ? JSON.parse(text) : {};
    } catch (error) {
        throw new Error(
            `Server returned an invalid response (HTTP ${response.status}).`
        );
    }
}


// HOMEPAGE SE SEARCH DETAILS RECEIVE KARNA
window.addEventListener("DOMContentLoaded", () => {
    const source = params.get("source");
    const destination = params.get("destination");
    const date = params.get("date");

    if (source) {
        document.getElementById("source").value = source;
    }

    if (destination) {
        document.getElementById("destination").value = destination;
    }

    if (date) {
        document.getElementById("journeyDate").value = date;
    }

    if (source && destination && date) {
        searchTrains();
    }
});


// SEARCH FORM SUBMIT
if (form) {
    form.addEventListener("submit", function (event) {
        event.preventDefault();
        searchTrains();
    });
}


// SEARCH TRAINS
async function searchTrains() {
    const source = document.getElementById("source").value.trim();
    const destination = document.getElementById("destination").value.trim();
    const journeyDate = document.getElementById("journeyDate").value;

    const results = document.getElementById("results");
    const fareBox = document.getElementById("fareComparison");

    if (!source || !destination || !journeyDate) {
        results.innerHTML = "<p>Please enter source, destination and journey date.</p>";
        return;
    }

    if (source.toLowerCase() === destination.toLowerCase()) {
        results.innerHTML = "<p>Source and destination cannot be the same.</p>";
        return;
    }

    const query = new URLSearchParams({
        source: source,
        destination: destination,
        journeyDate: journeyDate
    });

    results.innerHTML = "<p>Searching available trains...</p>";

    if (fareBox) {
        fareBox.innerHTML = "";
    }

    try {
        const response = await fetch(
            `${API_BASE}/api/trains?${query.toString()}`,
            {
                method: "GET",
                credentials: "include"
            }
        );

        const data = await readApiResponse(response);

        console.log("Train Search Status:", response.status);
        console.log("Train Search Response:", data);

        if (!response.ok) {
            throw new Error(data.message || "Train search failed.");
        }

        currentTrains = Array.isArray(data) ? data : [];

        if (currentTrains.length === 0) {
            results.innerHTML = "<h3>No trains found for this route.</h3>";

            if (fareBox) {
                fareBox.innerHTML = "";
            }

            return;
        }

        renderFareComparison(currentTrains);
        renderTrainResults(currentTrains);

        // LOGIN KE BAAD BOOKING RESTORE
        if (params.get("resumeBooking") === "1") {
            restorePendingBooking();
        }

    } catch (error) {
        console.error("Train Search Error:", error);
        results.innerHTML = `<p>${error.message}</p>`;
    }
}


// SMART TRAIN RECOMMENDATION
function getRecommendedTrains(trains) {
    const preferenceElement =
        document.getElementById("recommendationPreference");

    const preference = preferenceElement
        ? preferenceElement.value
        : "balanced";

    const sortedTrains = [...trains];

    if (preference === "budget") {
        sortedTrains.sort(
            (a, b) => Number(a.fare) - Number(b.fare)
        );

    } else if (preference === "seats") {
        sortedTrains.sort(
            (a, b) =>
                Number(b.available_seats) - Number(a.available_seats)
        );

    } else if (preference === "time") {
        sortedTrains.sort(
            (a, b) =>
                String(a.departure_time).localeCompare(
                    String(b.departure_time)
                )
        );

    } else {
        sortedTrains.sort((a, b) => {
            const scoreA =
                Number(a.fare) / 100 +
                (100 - Number(a.available_seats || 0)) / 10;

            const scoreB =
                Number(b.fare) / 100 +
                (100 - Number(b.available_seats || 0)) / 10;

            return scoreA - scoreB;
        });
    }

    return sortedTrains;
}


// RENDER TRAIN RESULTS
function renderTrainResults(trains) {
    const results = document.getElementById("results");
    const recommendedTrains = getRecommendedTrains(trains);

    let html = `
        <h2>Available Trains</h2>
        <p>${recommendedTrains.length} trains found</p>
    `;

    recommendedTrains.forEach((train, index) => {
        const isRecommended = index === 0;
        const availableSeats = Number(train.available_seats || 0);

        html += `
            <div class="train-card ${isRecommended ? "recommended-train" : ""}">

                ${isRecommended
                    ? '<span class="recommended-badge">⭐ RECOMMENDED TRAIN</span>'
                    : ""
                }

                <h3>${train.train_name || "Train"}</h3>

                <p><strong>Train Number:</strong> ${train.train_number}</p>

                <div class="train-details">
                    <p><strong>From:</strong> ${train.source}</p>
                    <p><strong>To:</strong> ${train.destination}</p>
                    <p><strong>Departure:</strong> ${train.departure_time}</p>
                    <p><strong>Arrival:</strong> ${train.arrival_time}</p>
                    <p><strong>Fare:</strong> ₹${train.fare}</p>
                    <p><strong>Available Seats:</strong> ${availableSeats}</p>
                </div>

                <button
                    type="button"
                    onclick="selectTrain(${Number(train.train_id)})"
                    ${availableSeats <= 0 ? "disabled" : ""}
                >
                    ${availableSeats <= 0 ? "Sold Out" : "Select Train"}
                </button>

            </div>
        `;
    });

    results.innerHTML = html;
}


// RECOMMENDATION FILTER
const recommendationPreference =
    document.getElementById("recommendationPreference");

if (recommendationPreference) {
    recommendationPreference.addEventListener("change", () => {
        if (currentTrains.length > 0) {
            renderTrainResults(currentTrains);
        }
    });
}


// FARE COMPARISON
function renderFareComparison(trains) {
    const container = document.getElementById("fareComparison");

    if (!container || trains.length === 0) {
        return;
    }

    const sortedTrains = [...trains].sort(
        (a, b) => Number(a.fare) - Number(b.fare)
    );

    const cheapestFare = Number(sortedTrains[0].fare);

    let html = `
        <section class="fare-comparison">

            <div class="fare-heading">
                <div>
                    <h2>Compare Train Fares</h2>
                    <p>Choose the best fare for your journey</p>
                </div>

                <span class="fare-count">
                    ${trains.length} Trains
                </span>
            </div>

            <div class="fare-table-wrapper">
                <table class="fare-table">
                    <thead>
                        <tr>
                            <th>Train</th>
                            <th>Train Number</th>
                            <th>Departure</th>
                            <th>Arrival</th>
                            <th>Fare</th>
                        </tr>
                    </thead>

                    <tbody>
    `;

    sortedTrains.forEach(train => {
        const isCheapest = Number(train.fare) === cheapestFare;

        html += `
            <tr class="${isCheapest ? "cheapest-fare-row" : ""}">
                <td>
                    <strong>${train.train_name}</strong>
                    ${isCheapest
                        ? '<span class="cheapest-label">LOWEST FARE</span>'
                        : ""
                    }
                </td>

                <td>${train.train_number}</td>
                <td>${train.departure_time}</td>
                <td>${train.arrival_time}</td>
                <td><strong>₹${train.fare}</strong></td>
            </tr>
        `;
    });

    html += `
                    </tbody>
                </table>
            </div>
        </section>
    `;

    container.innerHTML = html;
}


// SELECT TRAIN
function selectTrain(trainId) {
    selectedTrain = currentTrains.find(
        train => Number(train.train_id) === Number(trainId)
    );

    if (!selectedTrain) {
        alert("Train not found.");
        return;
    }

    document.getElementById("selectedTrainId").value =
        selectedTrain.train_id;

    document.getElementById("bookingDate").value =
        document.getElementById("journeyDate").value;

    const message =
        document.getElementById("selectedTrainMessage");

    if (message) {
        message.innerHTML = `
            <p>
                Selected Train:
                <strong>${selectedTrain.train_name}</strong>
                (${selectedTrain.train_number})
            </p>
        `;
    }

    updateQuotaOptions();

    document.getElementById("passengerBooking").scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}


// QUOTA OPTIONS
function updateQuotaOptions() {
    if (!selectedTrain) {
        return;
    }

    const quotaSelect = document.getElementById("quotaType");

    if (!quotaSelect) {
        return;
    }

    const generalSeats = Number(
        selectedTrain.general_available_seats ??
        selectedTrain.available_seats ?? 0
    );

    const tatkalSeats = Number(
        selectedTrain.tatkal_available_seats ?? 0
    );

    const premiumSeats = Number(
        selectedTrain.premium_tatkal_available_seats ?? 0
    );

    const quotas = [
        {
            value: "GENERAL",
            label: "General",
            seats: generalSeats
        },
        {
            value: "TATKAL",
            label: "Tatkal",
            seats: tatkalSeats
        },
        {
            value: "PREMIUM_TATKAL",
            label: "Premium Tatkal",
            seats: premiumSeats
        }
    ];

    quotaSelect.innerHTML = "";

    quotas.forEach(quota => {
        const option = document.createElement("option");

        option.value = quota.value;
        option.textContent =
            `${quota.label} (${quota.seats} seats available)`;

        option.disabled = quota.seats <= 0;

        quotaSelect.appendChild(option);
    });

    const availableQuota = quotas.find(
        quota => quota.seats > 0
    );

    if (availableQuota) {
        quotaSelect.value = availableQuota.value;
    }

    updateQuotaFareInfo();
}


// QUOTA FARE INFORMATION
function updateQuotaFareInfo() {
    if (!selectedTrain) {
        return;
    }

    const quotaSelect = document.getElementById("quotaType");
    const quotaInfo = document.getElementById("quotaInfo");

    if (!quotaSelect || !quotaInfo) {
        return;
    }

    const quotaType = quotaSelect.value;
    const baseFare = Number(selectedTrain.fare);

    let multiplier = 1;
    let quotaName = "General";

    if (quotaType === "TATKAL") {
        multiplier = 1.30;
        quotaName = "Tatkal";

    } else if (quotaType === "PREMIUM_TATKAL") {
        multiplier = 1.50;
        quotaName = "Premium Tatkal";
    }

    const finalFare = baseFare * multiplier;

    quotaInfo.innerHTML = `
        <strong>${quotaName} Quota</strong>
        <p>Base Fare: ₹${baseFare.toFixed(2)}</p>
        <p>Estimated Ticket Fare: ₹${finalFare.toFixed(2)}</p>
    `;
}


// QUOTA CHANGE EVENT
const quotaSelect = document.getElementById("quotaType");

if (quotaSelect) {
    quotaSelect.addEventListener("change", updateQuotaFareInfo);
}


// BOOKING FORM -> CREATE DEMO PAYMENT -> PAYMENT PAGE
if (bookingForm) {
    bookingForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const trainId =
            document.getElementById("selectedTrainId").value;

        if (!trainId) {
            alert("Please select a train first.");
            return;
        }

        const bookingData = {
            passenger_name:
                document.getElementById("passengerName").value.trim(),

            age:
                Number(document.getElementById("age").value),

            gender:
                document.getElementById("gender").value,

            train_id:
                Number(trainId),

            journey_date:
                document.getElementById("bookingDate").value,

            quota_type:
                document.getElementById("quotaType").value
        };

        if (
            !bookingData.passenger_name ||
            !bookingData.age ||
            !bookingData.gender ||
            !bookingData.journey_date
        ) {
            alert("Please fill all passenger details.");
            return;
        }

        const bookingMessage =
            document.getElementById("bookingMessage");

        bookingMessage.textContent =
            "Preparing secure demo payment...";

        try {
            const response = await fetch(
                `${API_BASE}/api/payments/create`,
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    credentials: "include",

                    body: JSON.stringify(bookingData)
                }
            );

            const data = await readApiResponse(response);

            console.log("Payment API Status:", response.status);
            console.log("Payment API Response:", data);

            if (response.status === 401) {
                sessionStorage.setItem(
                    "pendingBooking",
                    JSON.stringify(bookingData)
                );

                alert(
                    "Please login first. Your passenger details have been saved."
                );

                window.location.href = "login.html?return=booking";
                return;
            }

            if (!response.ok) {
                throw new Error(
                    data.message || "Could not start payment."
                );
            }

            if (!data.payment_ref) {
                throw new Error(
                    "Payment reference was not received from the server."
                );
            }

            sessionStorage.removeItem("pendingBooking");

            window.location.href =
                `payment.html?ref=${encodeURIComponent(data.payment_ref)}`;

        } catch (error) {
            console.error("Payment Initiation Error:", error);
            bookingMessage.textContent = error.message;
        }
    });
}


// RESTORE BOOKING AFTER LOGIN
function restorePendingBooking() {
    const savedBooking =
        sessionStorage.getItem("pendingBooking");

    if (!savedBooking) {
        return;
    }

    let booking;

    try {
        booking = JSON.parse(savedBooking);

    } catch (error) {
        console.error("Saved booking data is invalid:", error);

        sessionStorage.removeItem("pendingBooking");
        return;
    }

    const train = currentTrains.find(
        item => Number(item.train_id) === Number(booking.train_id)
    );

    if (!train) {
        alert(
            "Your previously selected train is not available in this search."
        );
        return;
    }

    selectTrain(train.train_id);

    document.getElementById("passengerName").value =
        booking.passenger_name || "";

    document.getElementById("age").value =
        booking.age || "";

    document.getElementById("gender").value =
        booking.gender || "";

    document.getElementById("bookingDate").value =
        booking.journey_date || "";

    const quotaSelect =
        document.getElementById("quotaType");

    if (
        quotaSelect &&
        [...quotaSelect.options].some(option =>
            option.value === booking.quota_type && !option.disabled
        )
    ) {
        quotaSelect.value = booking.quota_type;
    }

    updateQuotaFareInfo();

    document.getElementById("bookingMessage").innerHTML = `
        <p class="success-message">
            Login successful! Your passenger details have been restored.
            Please confirm your booking.
        </p>
    `;

    document.getElementById("passengerBooking").scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    // REMOVE RESUME PARAMETER FROM URL
    const cleanParams =
        new URLSearchParams(window.location.search);

    cleanParams.delete("resumeBooking");

    const newQuery = cleanParams.toString();

    window.history.replaceState(
        {},
        document.title,
        window.location.pathname +
        (newQuery ? "?" + newQuery : "")
    );
}
