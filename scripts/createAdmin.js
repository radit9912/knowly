require('dotenv').config();

const bcrypt = require('bcryptjs');
const { db } = require('../config/database');

async function createAdmin() {
    const username = process.env.ADMIN_USERNAME;
    const password = process.env.ADMIN_PASSWORD;

    if (!username || !password) {
        console.error('ADMIN_USERNAME dan ADMIN_PASSWORD harus diisi sementara di .env');
        process.exitCode = 1;
        return;
    }

    try {
        const passwordHash = await bcrypt.hash(password, 12);

        await db.execute(
            `INSERT INTO admins (username, password_hash)
             VALUES (?, ?)
             ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)`,
            [username, passwordHash]
        );

        console.log('Akun Admin Knowly berhasil dibuat atau diperbarui.');
        console.log('Username:', username);

    } catch (error) {
        console.error('Gagal membuat Admin:', error.message);
        process.exitCode = 1;
    } finally {
        await db.end();
    }
}

createAdmin();
