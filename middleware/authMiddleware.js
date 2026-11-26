
function requireUser(req, res, next) {
    if (req.session.role !== 'user' || !req.session.userId) {
        return res.status(401).json({
            success: false,
            message: 'Silakan masuk sebagai User terlebih dahulu.'
        });
    }

    next();
}

function requireAdmin(req, res, next) {
    if (req.session.role !== 'admin' || !req.session.adminId) {
        return res.status(401).json({
            success: false,
            message: 'Akses ditolak. Hanya Admin yang dapat membuka halaman ini.'
        });
    }

    next();
}

module.exports = {
    requireUser,
    requireAdmin
};
