
const express = require('express');
const { db } = require('../config/database');
const { requireAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

// Semua endpoint hanya dapat digunakan oleh Admin yang sudah login.
router.use(requireAdmin);

// Ringkasan dashboard
router.get('/dashboard', async (req, res) => {
    try {
        const [[users]] = await db.query(
            'SELECT COUNT(*) AS total FROM users'
        );

        const [[scans]] = await db.query(
            'SELECT COUNT(*) AS total FROM scan_history'
        );

        const [[products]] = await db.query(
            'SELECT COUNT(*) AS total FROM products'
        );

        const [[verified]] = await db.query(
            "SELECT COUNT(*) AS total FROM products WHERE verification_status = 'verified'"
        );

        res.json({
            success: true,
            username: req.session.username,
            totalUsers: Number(users.total),
            totalScans: Number(scans.total),
            totalProducts: Number(products.total),
            verifiedProducts: Number(verified.total)
        });
    } catch (error) {
        console.error('Dashboard Admin gagal:', error);
        res.status(500).json({
            success: false,
            message: 'Gagal memuat ringkasan dashboard.'
        });
    }
});

// Daftar pengguna
router.get('/users', async (req, res) => {
    try {
        const [users] = await db.query(
            `SELECT id, username, gender, age, created_at
             FROM users
             ORDER BY id DESC
             LIMIT 500`
        );

        res.json({ success: true, users });
    } catch (error) {
        console.error('Data pengguna gagal dimuat:', error);
        res.status(500).json({
            success: false,
            message: 'Gagal memuat data pengguna.'
        });
    }
});

// Riwayat pemindaian
router.get('/history', async (req, res) => {
    try {
        const [history] = await db.query(
            `SELECT
                sh.id,
                sh.recognized_name,
                sh.scan_status,
                sh.scanned_at,
                u.username
             FROM scan_history AS sh
             LEFT JOIN users AS u ON u.id = sh.user_id
             ORDER BY sh.id DESC
             LIMIT 500`
        );

        res.json({ success: true, history });
    } catch (error) {
        console.error('Riwayat scan gagal dimuat:', error);
        res.status(500).json({
            success: false,
            message: 'Gagal memuat riwayat pemindaian.'
        });
    }
});

// Daftar produk
router.get('/products', async (req, res) => {
    try {
        const [products] = await db.query(
            `SELECT
                id, product_name, brand, category, description,
                ingredients, image_path, source_url, calories,
                sugar, fat, protein, sodium, verification_status,
                created_at
             FROM products
             ORDER BY id DESC
             LIMIT 500`
        );

        res.json({ success: true, products });
    } catch (error) {
        console.error('Data produk gagal dimuat:', error);
        res.status(500).json({
            success: false,
            message: 'Gagal memuat data produk.'
        });
    }
});

// Verifikasi produk
router.patch('/products/:id/verify', async (req, res) => {
    try {
        const productId = Number(req.params.id);

        if (!Number.isInteger(productId) || productId < 1) {
            return res.status(400).json({
                success: false,
                message: 'ID produk tidak valid.'
            });
        }

        const [result] = await db.execute(
            `UPDATE products
             SET verification_status = 'verified'
             WHERE id = ?`,
            [productId]
        );

        if (result.affectedRows === 0) {
            const [existing] = await db.execute(
                'SELECT id FROM products WHERE id = ? LIMIT 1',
                [productId]
            );

            if (existing.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Produk tidak ditemukan.'
                });
            }
        }

        res.json({
            success: true,
            message: 'Status produk berhasil diperbarui menjadi terverifikasi.'
        });
    } catch (error) {
        console.error('Verifikasi produk gagal:', error);
        res.status(500).json({
            success: false,
            message: 'Gagal memverifikasi produk.'
        });
    }
});

module.exports = router;
