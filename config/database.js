
const mysql = require('mysql2/promise');
require('dotenv').config();

const db = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: Number(process.env.DB_PORT) || 3306,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

async function testConnection() {
    try {
        const connection = await db.getConnection();

        console.log('================================');
        console.log('KNOWLY DATABASE CONNECTED!');
        console.log('Database: knowly_db');
        console.log('================================');

        connection.release();
    } catch (error) {
        console.error('Koneksi database gagal:', error.message);
    }
}

module.exports = { db, testConnection };
