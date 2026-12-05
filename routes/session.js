
const express = require('express');
const { db } = require('../config/database');
const {
    requireUser,
    requireAdmin
} = require('../middleware/authMiddleware');

const router = express.Router();

// DATA SESI PENGGUNA
router.get('/user', requireUser, async (req, res) => {
    try {
        const [rows] = await db.execute(
            'SELECT username, age FROM users WHERE id = ? LIMIT 1',
            [req.session.userId]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Data pengguna tidak ditemukan.'
            });
        }

        const user = rows[0];

        res.json({
            success: true,
            role: 'user',
            username: user.username,
            age: user.age === null || user.age === ''
                ? null
                : Number(user.age)
        });

    } catch (error) {
        console.error('Gagal mengambil sesi pengguna:', error);

        res.status(500).json({
            success: false,
            message: 'Gagal mengambil data pengguna.'
        });
    }
});

// DATA SESI ADMIN
router.get('/admin', requireAdmin, (req, res) => {
    res.json({
        success: true,
        role: 'admin',
        username: req.session.username
    });
});

module.exports = router;
