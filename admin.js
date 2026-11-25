
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const bcrypt = require('bcryptjs');

// ADMIN AUTHENTICATION
function adminAuth(req, res, next) {
    if (!req.session.admin) {
        return res.status(401).json({ message: 'Admin login required' });
    }
    next();
}

// ADMIN LOGIN
router.post('/login', (req, res) => {
    const { email, password } = req.body;

    db.query(
        'SELECT * FROM admins WHERE email = ?',
        [email],
        async (err, results) => {
            if (err) return res.status(500).json({ message: 'Database error' });

            if (results.length === 0) {
                return res.status(401).json({ message: 'Invalid email or password' });
            }

            try {
                const admin = results[0];
                const match = await bcrypt.compare(password, admin.password);

                if (!match) {
                    return res.status(401).json({ message: 'Invalid email or password' });
                }

                req.session.admin = {
                    admin_id: admin.admin_id,
                    admin_name: admin.admin_name,
                    email: admin.email
                };

                res.json({
                    message: 'Admin login successful',
                    admin: req.session.admin
                });
            } catch (error) {
                res.status(500).json({ message: 'Login error' });
            }
        }
    );
});

// ADMIN LOGOUT
router.post('/logout', adminAuth, (req, res) => {
    req.session.admin = null;
    res.json({ message: 'Admin logged out successfully' });
});

// DASHBOARD COUNTS
router.get('/dashboard', adminAuth, async (req, res) => {
    try {
        const [trains] = await db.promise().query(
            'SELECT COUNT(*) AS total FROM trains'
        );
        const [bookings] = await db.promise().query(
            'SELECT COUNT(*) AS total FROM bookings'
        );
        const [users] = await db.promise().query(
            'SELECT COUNT(*) AS total FROM users'
        );

        res.json({
            totalTrains: trains[0].total,
            totalBookings: bookings[0].total,
            totalUsers: users[0].total
        });
    } catch (error) {
        res.status(500).json({ message: 'Dashboard data error' });
    }
});

// VIEW ALL TRAINS
router.get('/trains', adminAuth, (req, res) => {
    db.query(
        'SELECT * FROM trains ORDER BY train_id DESC',
        (err, results) => {
            if (err) return res.status(500).json({ message: 'Could not fetch trains' });
            res.json(results);
        }
    );
});

// ADD TRAIN
router.post('/trains', adminAuth, (req, res) => {
    const {
        train_number, train_name, source, destination,
        departure_time, arrival_time, fare, total_seats
    } = req.body;

    const sql = `INSERT INTO trains
        (train_number, train_name, source, destination,
         departure_time, arrival_time, fare, total_seats)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;

    db.query(sql, [
        train_number, train_name, source, destination,
        departure_time, arrival_time, fare, total_seats
    ], (err) => {
        if (err) {
            return res.status(400).json({
                message: 'Train could not be added. Check train number.'
            });
        }

        res.status(201).json({ message: 'Train added successfully' });
    });
});

// UPDATE TRAIN
router.put('/trains/:id', adminAuth, (req, res) => {
    const {
        train_number, train_name, source, destination,
        departure_time, arrival_time, fare, total_seats
    } = req.body;

    const sql = `UPDATE trains SET
        train_number = ?, train_name = ?, source = ?, destination = ?,
        departure_time = ?, arrival_time = ?, fare = ?, total_seats = ?
        WHERE train_id = ?`;

    db.query(sql, [
        train_number, train_name, source, destination,
        departure_time, arrival_time, fare, total_seats,
        req.params.id
    ], (err, result) => {
        if (err) return res.status(400).json({ message: 'Train update failed' });

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Train not found' });
        }

        res.json({ message: 'Train updated successfully' });
    });
});

// DELETE TRAIN
router.delete('/trains/:id', adminAuth, (req, res) => {
    db.query(
        'DELETE FROM trains WHERE train_id = ?',
        [req.params.id],
        (err, result) => {
            if (err) {
                return res.status(400).json({
                    message: 'Cannot delete this train. It may have existing bookings.'
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Train not found' });
            }

            res.json({ message: 'Train deleted successfully' });
        }
    );
});

// VIEW ALL BOOKINGS
router.get('/bookings', adminAuth, (req, res) => {
    const sql = `SELECT b.*, t.train_name, t.train_number
                 FROM bookings b
                 LEFT JOIN trains t ON b.train_id = t.train_id
                 ORDER BY b.booking_id DESC`;

    db.query(sql, (err, results) => {
        if (err) return res.status(500).json({ message: 'Could not fetch bookings' });
        res.json(results);
    });
});

// CANCEL BOOKING
router.put('/bookings/:id/cancel', adminAuth, (req, res) => {
    const sql = `UPDATE bookings
                 SET booking_status = 'CANCELLED'
                 WHERE booking_id = ?
                 AND booking_status != 'CANCELLED'`;

    db.query(sql, [req.params.id], (err, result) => {
        if (err) {
            return res.status(500).json({ message: 'Booking cancellation failed' });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Booking not found or already cancelled'
            });
        }

        res.json({ message: 'Booking cancelled successfully' });
    });
});

// VIEW ALL USERS
router.get('/users', adminAuth, (req, res) => {
    db.query(
        'SELECT user_id, full_name, email, created_at FROM users ORDER BY user_id DESC',
        (err, results) => {
            if (err) return res.status(500).json({ message: 'Could not fetch users' });
            res.json(results);
        }
    );
});

module.exports = router;
