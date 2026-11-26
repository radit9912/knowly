
const express = require('express');
const { requireUser, requireAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/user', requireUser, (req, res) => {
    res.json({
        success: true,
        role: 'user',
        username: req.session.username
    });
});

router.get('/admin', requireAdmin, (req, res) => {
    res.json({
        success: true,
        role: 'admin',
        username: req.session.username
    });
});

module.exports = router;
