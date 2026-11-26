
require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('./config/db');
const adminRoutes = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('trust proxy', 1);

const promiseDB = db.promise();

// ------------------------------------
// 1. MIDDLEWARE
// ------------------------------------

app.use(cors({
    origin: 'https://railway-reservationsystem.netlify.app',
    credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const sessionSecret = process.env.SESSION_SECRET;

if (!sessionSecret) {
    throw new Error('SESSION_SECRET is missing in environment variables');
}

app.use(session({
    name: 'connect.sid',
    secret: sessionSecret,
    proxy: true,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        path: '/',
        maxAge: 24 * 60 * 60 * 1000
    }
}));

app.use(express.static(path.join(__dirname, 'public')));

// ADMIN ROUTES
app.use('/api/admin', adminRoutes);


// ------------------------------------
// 2. HELPER FUNCTIONS
// ------------------------------------

const quotaMultipliers = {
    GENERAL: 1,
    TATKAL: 1.30,
    PREMIUM_TATKAL: 1.50
};

const paymentMethods = ['UPI', 'CARD', 'NET_BANKING'];

function generatePnr() {
    return 'PNR' + crypto.randomBytes(6).toString('hex').toUpperCase();
}

function generateDemoTransactionId() {
    return 'DEMO' + crypto.randomBytes(7).toString('hex').toUpperCase();
}

function validJourneyDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const parsed = new Date(value + 'T00:00:00');

    if (Number.isNaN(parsed.getTime())) {
        return false;
    }

    const [year, month, day] = value.split('-').map(Number);

    return parsed.getFullYear() === year &&
        parsed.getMonth() + 1 === month &&
        parsed.getDate() === day;
}


// ------------------------------------
// 3. SEARCH TRAINS WITH QUOTA SEATS
// ------------------------------------

app.get('/api/trains', async (req, res) => {
    try {
        const { source, destination, journeyDate } = req.query;

        if (!source || !destination || !journeyDate) {
            return res.status(400).json({
                message: 'Please provide source, destination and journey date'
            });
        }

        const sql = `
            SELECT
                t.*,
                GREATEST(
                    t.total_seats - COALESCE(b.total_booked, 0),
                    0
                ) AS available_seats,
                GREATEST(
                    FLOOR(t.total_seats * 0.70) -
                    COALESCE(b.general_booked, 0),
                    0
                ) AS general_available_seats,
                GREATEST(
                    FLOOR(t.total_seats * 0.20) -
                    COALESCE(b.tatkal_booked, 0),
                    0
                ) AS tatkal_available_seats,
                GREATEST(
                    (
                        t.total_seats -
                        FLOOR(t.total_seats * 0.70) -
                        FLOOR(t.total_seats * 0.20)
                    ) - COALESCE(b.premium_booked, 0),
                    0
                ) AS premium_tatkal_available_seats
            FROM trains t
            LEFT JOIN (
                SELECT
                    train_id,
                    journey_date,
                    COUNT(*) AS total_booked,
                    SUM(CASE WHEN quota_type = 'GENERAL' THEN 1 ELSE 0 END) AS general_booked,
                    SUM(CASE WHEN quota_type = 'TATKAL' THEN 1 ELSE 0 END) AS tatkal_booked,
                    SUM(CASE WHEN quota_type = 'PREMIUM_TATKAL' THEN 1 ELSE 0 END) AS premium_booked
                FROM bookings
                WHERE booking_status = 'CONFIRMED'
                GROUP BY train_id, journey_date
            ) b
            ON t.train_id = b.train_id
            AND b.journey_date = ?
            WHERE t.source LIKE ?
            AND t.destination LIKE ?
            ORDER BY t.departure_time
        `;

        const [trains] = await promiseDB.execute(sql, [
            journeyDate,
            `%${source}%`,
            `%${destination}%`
        ]);

        res.json(trains);

    } catch (error) {
        console.error('TRAIN SEARCH FULL ERROR:', error);

        res.status(500).json({
            message: 'Error searching trains',
            error: error.message,
            code: error.code,
            sqlMessage: error.sqlMessage
        });
    }
});


// ------------------------------------
// 4. CREATE PAYMENT
// ------------------------------------

app.post('/api/payments/create', async (req, res) => {
    if (!req.session.user) {
        return res.status(401).json({
            message: 'Please login before booking'
        });
    }

    const {
        train_id,
        passenger_name,
        age,
        gender,
        journey_date,
        quota_type
    } = req.body;

    const cleanName = typeof passenger_name === 'string'
        ? passenger_name.trim()
        : '';

    const numericTrainId = Number(train_id);
    const numericAge = Number(age);

    if (
        !cleanName ||
        cleanName.length > 100 ||
        !Number.isInteger(numericTrainId) ||
        numericTrainId <= 0 ||
        !Number.isInteger(numericAge) ||
        numericAge < 1 ||
        numericAge > 120 ||
        !['Male', 'Female', 'Other'].includes(gender) ||
        !validJourneyDate(journey_date) ||
        !Object.prototype.hasOwnProperty.call(quotaMultipliers, quota_type)
    ) {
        return res.status(400).json({
            message: 'Please provide valid passenger and journey details'
        });
    }

    try {
        const [trains] = await promiseDB.execute(
            `SELECT train_id, train_number, train_name, source,
                    destination, departure_time, arrival_time, fare
             FROM trains WHERE train_id = ?`,
            [numericTrainId]
        );

        if (trains.length === 0) {
            return res.status(404).json({
                message: 'Selected train was not found'
            });
        }

        const train = trains[0];

        const amount = Number(
            (Number(train.fare) * quotaMultipliers[quota_type]).toFixed(2)
        );

        const paymentRef = 'PAY' +
            crypto.randomBytes(10).toString('hex').toUpperCase();

        await promiseDB.execute(
            `INSERT INTO payment_transactions
            (payment_ref, user_id, train_id, passenger_name, age, gender,
             journey_date, quota_type, amount, payment_status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
            [
                paymentRef,
                req.session.user.user_id,
                numericTrainId,
                cleanName,
                numericAge,
                gender,
                journey_date,
                quota_type,
                amount
            ]
        );

        res.status(201).json({
            message: 'Demo payment initiated',
            payment_ref: paymentRef,
            amount,
            currency: 'INR',
            train: {
                train_name: train.train_name,
                train_number: train.train_number,
                source: train.source,
                destination: train.destination,
                departure_time: train.departure_time,
                arrival_time: train.arrival_time
            },
            passenger_name: cleanName,
            quota_type,
            payment_status: 'PENDING'
        });

    } catch (error) {
        console.error('Create Payment Error:', error.message);

        res.status(500).json({
            message: 'Unable to start demo payment'
        });
    }
});


// ------------------------------------
// 5. FETCH PAYMENT DETAILS
// ------------------------------------

app.get('/api/payments/:paymentRef', async (req, res) => {
    if (!req.session.user) {
        return res.status(401).json({
            message: 'Please login first'
        });
    }

    try {
        const [rows] = await promiseDB.execute(
            `SELECT p.payment_ref, p.passenger_name, p.journey_date,
                    p.quota_type, p.amount, p.payment_status,
                    p.payment_method, p.transaction_id, p.failure_reason,
                    t.train_name, t.train_number, t.source, t.destination,
                    t.departure_time, t.arrival_time
             FROM payment_transactions p
             JOIN trains t ON p.train_id = t.train_id
             WHERE p.payment_ref = ? AND p.user_id = ?`,
            [req.params.paymentRef, req.session.user.user_id]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                message: 'Payment request not found'
            });
        }

        res.json(rows[0]);

    } catch (error) {
        console.error('Fetch Payment Error:', error.message);

        res.status(500).json({
            message: 'Unable to load payment details'
        });
    }
});


// ------------------------------------
// 6. COMPLETE DEMO PAYMENT
// ------------------------------------

app.post('/api/payments/:paymentRef/complete', async (req, res) => {
    if (!req.session.user) {
        return res.status(401).json({
            message: 'Please login first'
        });
    }

    const outcome = String(req.body.outcome || '').toUpperCase();
    const paymentMethod = String(req.body.payment_method || '').toUpperCase();

    if (
        !['SUCCESS', 'FAILED'].includes(outcome) ||
        !paymentMethods.includes(paymentMethod)
    ) {
        return res.status(400).json({
            message: 'Invalid payment result or payment method'
        });
    }

    let connection;

    try {
        connection = await promiseDB.getConnection();
        await connection.beginTransaction();

        const [paymentRows] = await connection.execute(
            `SELECT * FROM payment_transactions
             WHERE payment_ref = ? AND user_id = ? FOR UPDATE`,
            [req.params.paymentRef, req.session.user.user_id]
        );

        if (paymentRows.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                message: 'Payment request not found'
            });
        }

        const payment = paymentRows[0];

        if (payment.payment_status !== 'PENDING') {
            await connection.rollback();

            return res.status(409).json({
                message: 'This payment request has already been processed',
                payment_status: payment.payment_status
            });
        }

        const transactionId = generateDemoTransactionId();

        if (outcome === 'FAILED') {
            await connection.execute(
                `UPDATE payment_transactions
                 SET payment_status = 'FAILED',
                     payment_method = ?,
                     transaction_id = ?,
                     failure_reason = 'Demo failure selected by user',
                     updated_at = CURRENT_TIMESTAMP
                 WHERE payment_id = ?`,
                [paymentMethod, transactionId, payment.payment_id]
            );

            await connection.commit();

            return res.json({
                message: 'Demo payment failed. No ticket was booked.',
                payment_status: 'FAILED',
                transaction_id: transactionId
            });
        }

        const [trainRows] = await connection.execute(
            'SELECT train_id, total_seats FROM trains WHERE train_id = ? FOR UPDATE',
            [payment.train_id]
        );

        if (trainRows.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                message: 'Train no longer exists'
            });
        }

        const totalSeats = Number(trainRows[0].total_seats);
        const generalCapacity = Math.floor(totalSeats * 0.70);
        const tatkalCapacity = Math.floor(totalSeats * 0.20);
        const premiumCapacity = totalSeats - generalCapacity - tatkalCapacity;

        const quotaCapacity = payment.quota_type === 'GENERAL'
            ? generalCapacity
            : payment.quota_type === 'TATKAL'
                ? tatkalCapacity
                : premiumCapacity;

        const [countRows] = await connection.execute(
            `SELECT COUNT(*) AS booked FROM bookings
             WHERE train_id = ? AND journey_date = ?
             AND quota_type = ? AND booking_status = 'CONFIRMED'`,
            [payment.train_id, payment.journey_date, payment.quota_type]
        );

        if (Number(countRows[0].booked) >= quotaCapacity) {
            await connection.execute(
                `UPDATE payment_transactions
                 SET payment_status = 'FAILED',
                     payment_method = ?,
                     transaction_id = ?,
                     failure_reason = 'Selected quota became full before confirmation',
                     updated_at = CURRENT_TIMESTAMP
                 WHERE payment_id = ?`,
                [paymentMethod, transactionId, payment.payment_id]
            );

            await connection.commit();

            return res.status(409).json({
                message: 'Sorry, this quota became full. No ticket was generated.',
                payment_status: 'FAILED',
                transaction_id: transactionId
            });
        }

        const pnr = generatePnr();

        const [bookingResult] = await connection.execute(
            `INSERT INTO bookings
             (pnr, passenger_name, age, gender, train_id, journey_date,
              booking_status, user_id, quota_type, ticket_fare)
             VALUES (?, ?, ?, ?, ?, ?, 'CONFIRMED', ?, ?, ?)`,
            [
                pnr,
                payment.passenger_name,
                payment.age,
                payment.gender,
                payment.train_id,
                payment.journey_date,
                payment.user_id,
                payment.quota_type,
                payment.amount
            ]
        );

        await connection.execute(
            `UPDATE payment_transactions
             SET payment_status = 'SUCCESS',
                 payment_method = ?,
                 transaction_id = ?,
                 booking_id = ?,
                 failure_reason = NULL,
                 updated_at = CURRENT_TIMESTAMP
             WHERE payment_id = ?`,
            [
                paymentMethod,
                transactionId,
                bookingResult.insertId,
                payment.payment_id
            ]
        );

        await connection.commit();

        res.json({
            message: 'Demo payment successful and ticket confirmed',
            payment_status: 'SUCCESS',
            payment_method: paymentMethod,
            transaction_id: transactionId,
            booking_id: bookingResult.insertId,
            pnr,
            passenger_name: payment.passenger_name,
            ticket_fare: Number(payment.amount),
            booking_status: 'CONFIRMED'
        });

    } catch (error) {
        if (connection) await connection.rollback();

        console.error('Complete Payment Error:', error.message);

        res.status(500).json({
            message: 'Unable to complete demo payment'
        });

    } finally {
        if (connection) connection.release();
    }
});


// ------------------------------------
// 7. MY BOOKINGS
// ------------------------------------

app.get('/api/my-bookings', async (req, res) => {
    try {
        if (!req.session.user) {
            return res.status(401).json({
                message: 'Please login first'
            });
        }

        const sql = `
            SELECT
                b.booking_id,
                b.pnr,
                b.passenger_name,
                b.age,
                b.gender,
                b.journey_date,
                b.booking_status,
                b.quota_type,
                b.ticket_fare,
                COALESCE(p.payment_status, 'NOT_RECORDED') AS payment_status,
                p.payment_method,
                p.transaction_id,
                t.train_number,
                t.train_name,
                t.source,
                t.destination,
                t.departure_time,
                t.arrival_time
            FROM bookings b
            JOIN trains t ON b.train_id = t.train_id
            LEFT JOIN payment_transactions p
                ON p.booking_id = b.booking_id
                AND p.payment_status = 'SUCCESS'
            WHERE b.user_id = ?
            ORDER BY b.booking_id DESC
        `;

        const [bookings] = await promiseDB.execute(sql, [
            req.session.user.user_id
        ]);

        res.json(bookings);

    } catch (error) {
        console.error('My Bookings Error:', error.message);

        res.status(500).json({
            message: 'Unable to fetch bookings'
        });
    }
});


// ------------------------------------
// 8. CHECK PNR STATUS
// ------------------------------------

app.get('/api/pnr/:pnr', async (req, res) => {
    try {
        const sql = `
            SELECT
                b.booking_id,
                b.pnr,
                b.passenger_name,
                b.age,
                b.gender,
                b.journey_date,
                b.booking_status,
                b.quota_type,
                b.ticket_fare,
                t.train_number,
                t.train_name,
                t.source,
                t.destination,
                t.departure_time,
                t.arrival_time
            FROM bookings b
            JOIN trains t ON b.train_id = t.train_id
            WHERE b.pnr = ?
        `;

        const [rows] = await promiseDB.execute(sql, [req.params.pnr]);

        if (rows.length === 0) {
            return res.status(404).json({
                message: 'Invalid PNR number'
            });
        }

        res.json(rows[0]);

    } catch (error) {
        console.error('PNR Error:', error.message);

        res.status(500).json({
            message: 'Unable to check PNR'
        });
    }
});


// ------------------------------------
// 9. CANCEL TICKET
// ------------------------------------

app.put('/api/cancel/:pnr', async (req, res) => {
    try {
        if (!req.session.user) {
            return res.status(401).json({
                message: 'Please login first'
            });
        }

        const [result] = await promiseDB.execute(
            `UPDATE bookings
             SET booking_status = 'CANCELLED'
             WHERE pnr = ?
             AND user_id = ?
             AND booking_status = 'CONFIRMED'`,
            [req.params.pnr, req.session.user.user_id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Booking not found or already cancelled'
            });
        }

        res.json({
            message: 'Ticket cancelled successfully'
        });

    } catch (error) {
        console.error('Cancellation Error:', error.message);

        res.status(500).json({
            message: 'Cancellation failed'
        });
    }
});


// ------------------------------------
// 10. USER REGISTRATION
// ------------------------------------

app.post('/api/register', async (req, res) => {
    try {
        const { full_name, email, password } = req.body;

        if (
            typeof full_name !== 'string' ||
            typeof email !== 'string' ||
            typeof password !== 'string' ||
            !full_name.trim() ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                message: 'Please fill all fields'
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                message: 'Password must be at least 6 characters'
            });
        }

        const cleanName = full_name.trim();
        const cleanEmail = email.trim().toLowerCase();

        const [existingUsers] = await promiseDB.execute(
            'SELECT user_id FROM users WHERE email = ?',
            [cleanEmail]
        );

        if (existingUsers.length > 0) {
            return res.status(409).json({
                message: 'Email already registered'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await promiseDB.execute(
            `INSERT INTO users (full_name, email, password)
             VALUES (?, ?, ?)`,
            [cleanName, cleanEmail, hashedPassword]
        );

        res.status(201).json({
            message: 'Registration successful'
        });

    } catch (error) {
        console.error('Registration Error:', error.message);

        res.status(500).json({
            message: 'Registration failed'
        });
    }
});


// ------------------------------------
// 11. USER LOGIN
// ------------------------------------

app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (
            typeof email !== 'string' ||
            typeof password !== 'string' ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                message: 'Please enter email and password'
            });
        }

        const cleanEmail = email.trim().toLowerCase();

        const [users] = await promiseDB.execute(
            'SELECT * FROM users WHERE email = ?',
            [cleanEmail]
        );

        if (users.length === 0) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        const user = users[0];

        const passwordMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!passwordMatch) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        req.session.regenerate((regenerateError) => {
            if (regenerateError) {
                console.error('Session Regenerate Error:', regenerateError);

                return res.status(500).json({
                    message: 'Unable to create login session'
                });
            }

            req.session.user = {
                user_id: user.user_id,
                full_name: user.full_name,
                email: user.email
            };

            req.session.save((saveError) => {
                if (saveError) {
                    console.error('Session Save Error:', saveError);

                    return res.status(500).json({
                        message: 'Unable to save login session'
                    });
                }

                res.json({
                    message: 'Login successful',
                    user: req.session.user
                });
            });
        });

    } catch (error) {
        console.error('Login Error:', error.message);

        res.status(500).json({
            message: 'Login failed'
        });
    }
});


// ------------------------------------
// 12. USER LOGOUT
// ------------------------------------

app.post('/api/logout', (req, res) => {
    req.session.destroy((error) => {
        if (error) {
            console.error('Logout Error:', error);

            return res.status(500).json({
                message: 'Logout failed'
            });
        }

        res.clearCookie('connect.sid', {
            httpOnly: true,
            secure: true,
            sameSite: 'none',
            path: '/'
        });

        res.json({
            message: 'Logout successful'
        });
    });
});


// ------------------------------------
// 13. SERVER START
// ------------------------------------

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
