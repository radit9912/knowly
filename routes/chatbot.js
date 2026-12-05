
const express = require('express');
const { db } = require('../config/database');

const router = express.Router();

function normalizeText(value) {
    return String(value || '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

const stopWords = [
    'apa', 'apakah', 'berapa', 'bagaimana', 'dimana',
    'produk', 'merek', 'brand', 'nama', 'dari', 'yang',
    'dan', 'atau', 'ini', 'itu', 'untuk', 'dengan',
    'tentang', 'tolong', 'jelaskan', 'carikan', 'cari',
    'tampilkan', 'informasi', 'info', 'saya', 'ingin',
    'mau', 'mengetahui', 'kandungan', 'nutrisi',
    'komposisi', 'kalori', 'gula', 'lemak', 'protein',
    'natrium', 'sodium', 'pada', 'dalam', 'ada'
];

function getKeywords(message) {
    return normalizeText(message)
        .split(' ')
        .filter(word => word.length >= 2 && !stopWords.includes(word));
}

function formatValue(value, unit = '') {
    if (value === null || value === undefined || value === '') {
        return 'Belum tersedia dalam database';
    }

    return `${value}${unit}`;
}

function productDetails(product) {
    return [
        `**Nama produk:** ${product.product_name || '-'}`,
        `**Merek:** ${product.brand || '-'}`,
        `**Kategori:** ${product.category || '-'}`,
        `**Deskripsi:** ${product.description || 'Belum tersedia'}`,
        `**Komposisi:** ${product.ingredients || 'Belum tersedia'}`,
        `**Kalori:** ${formatValue(product.calories, ' kkal')}`,
        `**Gula:** ${formatValue(product.sugar, ' g')}`,
        `**Lemak:** ${formatValue(product.fat, ' g')}`,
        `**Protein:** ${formatValue(product.protein, ' g')}`,
        `**Natrium:** ${formatValue(product.sodium, ' mg')}`,
        `**Status:** ${product.verification_status || 'Belum diketahui'}`
    ].join('\n');
}

router.post('/', async (req, res) => {
    try {
        const message = String(req.body.message || '').trim();

        if (!message) {
            return res.status(400).json({
                success: false,
                message: 'Silakan tulis pertanyaan terlebih dahulu.'
            });
        }

        if (message.length > 500) {
            return res.status(400).json({
                success: false,
                message: 'Pertanyaan maksimal 500 karakter.'
            });
        }

        const normalizedMessage = normalizeText(message);

        // Pertanyaan tentang cara menggunakan Knowly
        if (
            normalizedMessage.includes('cara menggunakan') ||
            normalizedMessage.includes('cara memakai') ||
            normalizedMessage.includes('cara scan') ||
            normalizedMessage.includes('cara memindai') ||
            normalizedMessage.includes('fungsi knowly')
        ) {
            return res.json({
                success: true,
                reply:
                    'Knowly membantu mengenali produk makanan dan minuman kemasan. ' +
                    'Untuk menggunakannya, buka halaman pemindaian, arahkan kamera ke bagian depan kemasan produk atau unggah gambar produk, lalu tekan tombol Scan. ' +
                    'Knowly akan mencoba mengenali produk dan menampilkan informasi yang tersedia di database.'
            });
        }

        // Pertanyaan tentang Knowly
        if (
            normalizedMessage === 'apa itu knowly' ||
            normalizedMessage.includes('tentang knowly')
        ) {
            return res.json({
                success: true,
                reply:
                    'Knowly adalah website yang membantu pengguna mengenali produk makanan dan minuman kemasan serta melihat informasi produk seperti merek, komposisi, dan kandungan nutrisi apabila datanya tersedia.'
            });
        }

        const [products] = await db.execute(
            `SELECT id, product_name, brand, category, description,
                    ingredients, calories, sugar, fat, protein,
                    sodium, verification_status
             FROM products`
        );

        const keywords = getKeywords(message);

        if (keywords.length === 0) {
            return res.json({
                success: true,
                reply:
                    'Silakan sebutkan nama produk yang ingin kamu ketahui. ' +
                    'Contoh: "Apa kandungan gula Beng-Beng?"'
            });
        }

        // Mencari produk berdasarkan nama, merek, kategori,
        // deskripsi, dan komposisi.
        const matches = products
            .map(product => {
                const searchableText = normalizeText([
                    product.product_name,
                    product.brand,
                    product.category,
                    product.description,
                    product.ingredients
                ].join(' '));

                let score = 0;

                for (const keyword of keywords) {
                    if (searchableText.includes(keyword)) {
                        score += 1;
                    }
                }

                const productName = normalizeText(product.product_name);

                if (
                    productName &&
                    normalizedMessage.includes(productName)
                ) {
                    score += 5;
                }

                return { product, score };
            })
            .filter(item => item.score > 0)
            .sort((a, b) => b.score - a.score);

        if (matches.length === 0) {
            return res.json({
                success: true,
                reply:
                    'Maaf, saya belum menemukan produk yang sesuai di database Knowly. ' +
                    'Coba periksa kembali nama produk atau gunakan nama mereknya.'
            });
        }

        const bestMatch = matches[0].product;

        const nutritionQuestion =
            /kalori|gula|lemak|protein|natrium|sodium|nutrisi|kandungan/i.test(message);

        let reply;

        if (nutritionQuestion) {
            reply =
                `Berikut informasi nutrisi **${bestMatch.product_name}** berdasarkan database Knowly:\n\n` +
                `- **Kalori:** ${formatValue(bestMatch.calories, ' kkal')}\n` +
                `- **Gula:** ${formatValue(bestMatch.sugar, ' g')}\n` +
                `- **Lemak:** ${formatValue(bestMatch.fat, ' g')}\n` +
                `- **Protein:** ${formatValue(bestMatch.protein, ' g')}\n` +
                `- **Natrium:** ${formatValue(bestMatch.sodium, ' mg')}\n\n` +
                `Status verifikasi: **${bestMatch.verification_status || 'Belum diketahui'}**.`;
        } else {
            reply =
                `Saya menemukan informasi produk berikut di database Knowly:\n\n` +
                productDetails(bestMatch);
        }

        return res.json({
            success: true,
            reply,
            product: {
                id: bestMatch.id,
                product_name: bestMatch.product_name,
                brand: bestMatch.brand,
                verification_status: bestMatch.verification_status
            }
        });

    } catch (error) {
        console.error('Chatbot error:', error);

        return res.status(500).json({
            success: false,
            message: 'Maaf, chatbot sedang mengalami gangguan. Silakan coba lagi.'
        });
    }
});

module.exports = router;
