const mysql = require('mysql2');
require('dotenv').config();

const db = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 4000),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,

    ssl: {
        minVersion: 'TLSv1.2'
    },

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

db.getConnection((err, connection) => {
    if (err) {
        console.log('Database Connection Failed!');
console.log('Error Code:', err.code);
console.log('DB ERROR CODE:', err.code);
console.log('DB ERROR DETAILS:', err);
console.error('Train Search Full Error:', err);
    } else {
        console.log('MySQL Connected Successfully!');
        connection.release();
    }
});

module.exports = db;