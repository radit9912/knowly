const express = require('express');
const bcrypt = require('bcryptjs');
const { db } = require('../config/database');

const router = express.Router();

// ===================================
// PENDAFTARAN USER
// ===================================
router.post('/user/register', async (req, res) => {
    try {
        const username = String(req.body.username || '').trim();
        const gender = req.body.gender || null;

        const age = req.body.age === '' || req.body.age == null
            ? null
            : Number(req.body.age);

        if (!username || username.length > 100) {
            return res.status(400).json({
                success: false,
                message: 'Nama pengguna wajib diisi dan maksimal 100 karakter.'
            });
        }

        if (gender && !['Laki-laki', 'Perempuan'].includes(gender)) {
            return res.status(400).json({
                success: false,
                message: 'Jenis kelamin tidak valid.'
            });
        }

        if (age !== null && (!Number.isInteger(age) || age < 1 || age > 120)) {
            return res.status(400).json({
                success: false,
                message: 'Usia harus antara 1 sampai 120.'
            });
        }

        const [result] = await db.execute(
            `INSERT INTO users (username, gender, age)
             VALUES (?, ?, ?)`,
            [username, gender, age]
        );

        req.session.regenerate((error) => {
            if (error) {
                console.error(error);
                return res.status(500).json({
                    success: false,
                    message: 'Gagal membuat sesi User.'
                });
            }

            req.session.userId = result.insertId;
            req.session.role = 'user';
            req.session.username = username;

            req.session.save((saveError) => {
                if (saveError) {
                    console.error(saveError);
                    return res.status(500).json({
                        success: false,
                        message: 'Gagal menyimpan sesi User.'
                    });
                }

                res.json({
                    success: true,
                    message: 'Pendaftaran User berhasil.',
                    username
                });
            });
        });

    } catch (error) {
        console.error('Pendaftaran User gagal:', error);

        res.status(500).json({
            success: false,
            message: 'Terjadi kesalahan saat pendaftaran.'
        });
    }
});

// ===================================
// LOGIN ADMIN UTAMA
// HANYA ADMIN DENGAN ID 1
// ===================================
router.post('/admin/login', async (req, res) => {
    try {
        const username = String(req.body.username || '').trim();
        const password = String(req.body.password || '');

        if (!username || !password) {
            return res.status(400).json({
                success: false,
                message: 'Username dan password wajib diisi.'
            });
        }

        const [admins] = await db.execute(
            `SELECT id, username, password_hash
             FROM admins
             WHERE id = 1 AND username = ?
             LIMIT 1`,
            [username]
        );

        if (admins.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'Username atau password Admin salah.'
            });
        }

        const admin = admins[0];

        const passwordValid = await bcrypt.compare(
            password,
            admin.password_hash
        );

        if (!passwordValid) {
            return res.status(401).json({
                success: false,
                message: 'Username atau password Admin salah.'
            });
        }

        req.session.regenerate((error) => {
            if (error) {
                console.error(error);
                return res.status(500).json({
                    success: false,
                    message: 'Gagal membuat sesi Admin.'
                });
            }

            req.session.adminId = admin.id;
            req.session.role = 'admin';
            req.session.username = admin.username;

            req.session.save((saveError) => {
                if (saveError) {
                    console.error(saveError);
                    return res.status(500).json({
                        success: false,
                        message: 'Gagal menyimpan sesi Admin.'
                    });
                }

                res.json({
                    success: true,
                    message: 'Login Admin berhasil.',
                    username: admin.username
                });
            });
        });

    } catch (error) {
        console.error('Login Admin gagal:', error);

        res.status(500).json({
            success: false,
            message: 'Terjadi kesalahan saat login Admin.'
        });
    }
});

// ===================================
// LOGOUT USER DAN ADMIN
// ===================================
router.post('/logout', (req, res) => {
    req.session.destroy((error) => {
        if (error) {
            console.error(error);

            return res.status(500).json({
                success: false,
                message: 'Gagal logout.'
            });
        }

        res.clearCookie('connect.sid');

        res.json({
            success: true,
            message: 'Berhasil logout.'
        });
    });
});

module.exports = router;
