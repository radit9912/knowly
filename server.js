
require('dotenv').config();

const express = require('express');
const session = require('express-session');
const multer = require('multer');
const path = require('path');

const chatbotRoutes = require('./routes/chatbot');
const { db, testConnection } = require('./config/database');
const { readProductText } = require('./services/ocrService');
const { recognizeProduct } = require('./services/deepseekService');

const authRoutes = require('./routes/auth');
const sessionRoutes = require('./routes/session');
const adminRoutes = require('./routes/admin');

const { requireUser } = require('./middleware/authMiddleware');

const app = express();

// ===================================
// PENGATURAN RAILWAY
// ===================================

if (process.env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
}

// ===================================
// PENGATURAN DASAR SERVER
// ===================================

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (!process.env.SESSION_SECRET) {
    throw new Error('SESSION_SECRET belum diatur.');
}

app.use(session({
    name: 'knowly.sid',
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 24 * 60 * 60 * 1000
    }
}));

// ===================================
// ROUTE AUTENTIKASI DAN SESI
// ===================================

app.use('/api/auth', authRoutes);
app.use('/api/session', sessionRoutes);

// ===================================
// ROUTE ADMIN DAN CHATBOT
// ===================================

app.use('/api/admin', adminRoutes);
app.use('/api/chatbot', chatbotRoutes);

// ===================================
// FOLDER PUBLIC DAN UPLOADS
// ===================================

app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ===================================
// PENGATURAN UPLOAD GAMBAR
// ===================================

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, 'uploads'));
    },

    filename: (req, file, cb) => {
        const extensions = {
            'image/jpeg': '.jpg',
            'image/png': '.png',
            'image/webp': '.webp'
        };

        const extension = extensions[file.mimetype];

        cb(null, 'knowly-' + Date.now() + extension);
    }
});

const upload = multer({
    storage,

    limits: {
        fileSize: 5 * 1024 * 1024
    },

    fileFilter: (req, file, cb) => {
        const allowed = [
            'image/jpeg',
            'image/png',
            'image/webp'
        ];

        if (allowed.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Format gambar tidak didukung.'));
        }
    }
});

// ===================================
// FUNGSI PENDUKUNG
// ===================================

function normalizeText(text) {
    return String(text || '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
}

function extractJSON(text) {
    if (typeof text !== 'string') {
        return null;
    }

    const cleaned = text
        .replace(/```json/gi, '')
        .replace(/```/g, '')
        .trim();

    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');

    if (start === -1 || end === -1) {
        return null;
    }

    try {
        return JSON.parse(cleaned.substring(start, end + 1));
    } catch {
        return null;
    }
}

// ===================================
// SARAN PRODUK BERDASARKAN USIA
// ===================================

function getAgeSuggestion(age) {
    if (age === null || age === undefined || age === '') {
        return null;
    }

    const userAge = Number(age);

    if (!Number.isInteger(userAge) || userAge < 1 || userAge > 120) {
        return null;
    }

    let suggestions = [];

    if (userAge <= 12) {
        suggestions = [
            'Di usia pertumbuhan, penting untuk mengonsumsi makanan yang beragam. Perhatikan kandungan gula dan garam pada kemasan, ya.',
            'Makanan ini bisa menjadi bagian dari variasi camilan. Jangan lupa tetap mengonsumsi makanan bergizi seperti buah dan sayuran.',
            'Yuk, perhatikan informasi gizi pada kemasan. Pilih camilan secukupnya dan tetap utamakan makanan bergizi.',
            'Pada usia ini, kebutuhan gizi masih penting untuk pertumbuhan. Jangan menjadikan camilan sebagai pengganti makanan utama.'
        ];
    } else if (userAge <= 17) {
        suggestions = [
            'Di usia remaja, tubuh masih membutuhkan beragam zat gizi. Nikmati camilan secukupnya dan tetap imbangi dengan makanan bergizi.',
            'Jangan lupa memperhatikan kandungan gula, garam, dan lemak pada label nutrisi. Keseimbangan makanan tetap penting.',
            'Camilan boleh menjadi teman aktivitas, tetapi jangan sampai menggantikan makanan utama yang bergizi.',
            'Kebutuhan gizi setiap orang berbeda. Perhatikan informasi nutrisi dan variasikan pilihan makanan sehari-hari.'
        ];
    } else if (userAge <= 59) {
        suggestions = [
            'Untuk menjaga pola makan seimbang, perhatikan ukuran porsi serta kandungan gula, garam, dan lemak pada produk ini.',
            'Produk ini dapat dipertimbangkan sebagai bagian dari variasi makanan. Tetap imbangi dengan makanan bergizi lainnya.',
            'Yuk, biasakan membaca label nutrisi sebelum memilih produk. Kebutuhan setiap orang bisa berbeda.',
            'Menjaga pola makan tidak harus menghindari semua camilan. Perhatikan porsi dan variasikan makanan sehari-hari.'
        ];
    } else {
        suggestions = [
            'Pada usia ini, memperhatikan kandungan gula, garam, dan lemak dapat membantu dalam memilih makanan sehari-hari.',
            'Perhatikan informasi nutrisi dan ukuran porsi pada kemasan. Kebutuhan setiap orang dapat berbeda sesuai kondisi masing-masing.',
            'Pilih makanan secara bervariasi dan jangan lupa memperhatikan kandungan nutrisi pada produk ini.',
            'Jika memiliki pantangan atau kondisi kesehatan tertentu, sesuaikan pilihan makanan dengan anjuran tenaga kesehatan.'
        ];
    }

    const randomIndex = Math.floor(Math.random() * suggestions.length);

    return suggestions[randomIndex];
}

// ===================================
// STATUS SERVER
// ===================================

app.get('/api/status', (req, res) => {
    res.json({
        success: true,
        message: 'Server Knowly berjalan!'
    });
});

// ===================================
// STATUS DATABASE
// ===================================

app.get('/api/database', async (req, res) => {
    try {
        await db.query('SELECT 1');

        res.json({
            success: true,
            message: 'Database Knowly terhubung!'
        });

    } catch (error) {
        console.error('Database error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Database gagal terhubung.'
        });
    }
});

// ===================================
// PEMINDAIAN PRODUK KNOWLY
// ===================================

app.post(
    '/api/scan/upload',
    requireUser,
    upload.single('productImage'),

    async (req, res) => {
        let scanId = null;

        try {
            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    message: 'Gambar belum dikirim.'
                });
            }

            const imagePath = '/uploads/' + req.file.filename;

            // Mengambil umur pengguna yang sedang login
            const [userRows] = await db.execute(
                'SELECT age FROM users WHERE id = ? LIMIT 1',
                [req.session.userId]
            );

            const userAge = userRows.length > 0
                ? userRows[0].age
                : null;

            // Menyimpan riwayat awal
            const [insert] = await db.execute(
                `INSERT INTO scan_history
                (scanned_image, user_id, scan_status)
                VALUES (?, ?, 'not_found')`,
                [imagePath, req.session.userId]
            );

            scanId = insert.insertId;

            // 1. MEMBACA TEKS DENGAN OCR

            let ocrText = '';

            try {
                console.log('KNOWLY: Memulai OCR...');

                ocrText = await readProductText(req.file.path);

                console.log('KNOWLY: OCR selesai.');
                console.log('HASIL OCR:', ocrText);

            } catch (error) {
                console.error('OCR gagal:', error.message);
            }

            // 2. DEEPSEEK VISION

            let visionResult = null;
            let visionRaw = '';

            if (process.env.ENABLE_DEEPSEEK === 'true') {
                try {
                    console.log('KNOWLY: Memulai DeepSeek Vision...');

                    visionRaw = await recognizeProduct(
                        req.file.path,
                        req.file.mimetype
                    );

                    visionResult = extractJSON(visionRaw);

                } catch (error) {
                    console.error('DeepSeek gagal:', error.message);
                }
            } else {
                console.log('KNOWLY: DeepSeek dinonaktifkan. Menggunakan OCR.');
            }

            const candidateName = String(
                visionResult?.product_name || ''
            ).trim();

            // 3. MENGAMBIL DATA PRODUK

            const [products] = await db.execute(
                'SELECT * FROM products'
            );

            const normalizedOCR = normalizeText(ocrText);
            const normalizedCandidate = normalizeText(candidateName);

            const ocrWords = String(ocrText || '')
                .toLowerCase()
                .split(/[^a-z0-9]+/)
                .filter(word => word.length >= 3);

            const ocrWordSet = new Set(ocrWords);

            let matchedProduct = null;
            let highestScore = 0;

            // 4. MENCOCOKKAN PRODUK

            for (const product of products) {
                const productName = String(
                    product.product_name || ''
                );

                const normalizedName = normalizeText(productName);

                if (!normalizedName) {
                    continue;
                }

                let score = 0;

                // Pencocokan nama dari Vision
                if (
                    normalizedCandidate &&
                    (
                        normalizedCandidate === normalizedName ||
                        normalizedCandidate.includes(normalizedName) ||
                        normalizedName.includes(normalizedCandidate)
                    )
                ) {
                    score = 1;
                }

                // Pencocokan teks OCR
                if (
                    normalizedOCR &&
                    (
                        normalizedOCR.includes(normalizedName) ||
                        normalizedName.includes(normalizedOCR)
                    )
                ) {
                    score = Math.max(score, 1);
                }

                // Pencocokan berdasarkan kata
                const productWords = productName
                    .toLowerCase()
                    .split(/[^a-z0-9]+/)
                    .filter(word => word.length >= 3);

                if (productWords.length > 0) {
                    const matchedWords = productWords.filter(
                        word => ocrWordSet.has(word)
                    );

                    const wordScore =
                        matchedWords.length / productWords.length;

                    if (matchedWords.length >= 2 && wordScore >= 0.75) {
                        score = Math.max(score, wordScore);
                    }
                }

                if (score > highestScore) {
                    highestScore = score;
                    matchedProduct = product;
                }
            }

            // 5. MEMASTIKAN HASIL COCOK

            if (highestScore < 0.75) {
                matchedProduct = null;
            }

            // 6. MENENTUKAN STATUS

            let scanStatus = 'not_found';
            let recognizedName = candidateName || null;

            if (matchedProduct) {
                recognizedName = matchedProduct.product_name;

                scanStatus =
                    matchedProduct.verification_status === 'verified'
                        ? 'found'
                        : 'unverified';
            }

            // 7. MENYIMPAN HASIL

            await db.execute(
                `UPDATE scan_history
                SET recognized_name = ?,
                    ocr_text = ?,
                    product_id = ?,
                    scan_status = ?
                WHERE id = ?`,
                [
                    recognizedName,
                    ocrText,
                    matchedProduct?.id || null,
                    scanStatus,
                    scanId
                ]
            );

            // 8. MEMBUAT SARAN BERDASARKAN USIA

            const ageSuggestion = getAgeSuggestion(userAge);

            // 9. MENGIRIM HASIL KE SCANNER

            res.json({
                success: true,
                message: 'Pemindaian selesai.',
                scanId,
                image: imagePath,
                ocrText,
                vision: visionResult,
                visionRaw,
                product: matchedProduct,
                scanStatus,
                age: userAge,
                ageSuggestion
            });

        } catch (error) {
            console.error('Kesalahan scan:', error);

            res.status(500).json({
                success: false,
                message: 'Pemindaian gagal diproses.'
            });
        }
    }
);

// ===================================
// PENANGANAN ERROR UPLOAD
// ===================================

app.use((error, req, res, next) => {
    if (error instanceof multer.MulterError) {
        return res.status(400).json({
            success: false,
            message: error.code === 'LIMIT_FILE_SIZE'
                ? 'Ukuran gambar maksimal 5 MB.'
                : 'Upload gambar gagal.'
        });
    }

    if (error.message === 'Format gambar tidak didukung.') {
        return res.status(400).json({
            success: false,
            message: error.message
        });
    }

    console.error(error);

    res.status(500).json({
        success: false,
        message: 'Terjadi kesalahan pada server.'
    });
});

// ===================================
// HALAMAN UTAMA
// ===================================

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ===================================
// MENJALANKAN SERVER
// ===================================

const PORT = process.env.PORT || 3000;

app.listen(PORT, async () => {
    console.log('================================');
    console.log('KNOWLY SERVER BERHASIL DIMULAI');
    console.log(`Port server: ${PORT}`);
    console.log('================================');

    await testConnection();
});
