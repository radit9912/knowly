
const { createWorker } = require('tesseract.js');
const sharp = require('sharp');

async function readProductText(imagePath) {
    let worker;

    try {
        console.log('KNOWLY: Memulai OCR...');
        console.log('KNOWLY: Memperbaiki kualitas gambar...');

        // Versi gambar asli yang dipertajam.
        const originalImage = await sharp(imagePath)
            .rotate()
            .resize({
                width: 2000,
                withoutEnlargement: true
            })
            .sharpen()
            .png()
            .toBuffer();

        // Versi gambar grayscale.
        const grayImage = await sharp(imagePath)
            .rotate()
            .resize({
                width: 2000,
                withoutEnlargement: true
            })
            .grayscale()
            .normalize()
            .sharpen()
            .png()
            .toBuffer();

        // Versi gambar threshold.
        const thresholdImage = await sharp(imagePath)
            .rotate()
            .resize({
                width: 2000,
                withoutEnlargement: true
            })
            .grayscale()
            .normalize()
            .sharpen()
            .threshold(150)
            .png()
            .toBuffer();

        console.log('KNOWLY: Gambar berhasil diproses.');

        // Menjalankan Tesseract.
        worker = await createWorker('eng+ind');

        const imageVariants = [
            {
                name: 'Original',
                buffer: originalImage
            },
            {
                name: 'Grayscale',
                buffer: grayImage
            },
            {
                name: 'Threshold',
                buffer: thresholdImage
            }
        ];

        const pageModes = ['6', '11'];
        const allTexts = [];

        // Mencoba beberapa versi gambar dan mode OCR.
        for (const variant of imageVariants) {
            for (const mode of pageModes) {
                await worker.setParameters({
                    tessedit_pageseg_mode: mode,
                    preserve_interword_spaces: '1'
                });

                console.log(
                    `KNOWLY: OCR ${variant.name}, mode ${mode}...`
                );

                const result = await worker.recognize(
                    variant.buffer
                );

                const text = result.data.text.trim();

                if (text) {
                    allTexts.push(text);

                    console.log(
                        `HASIL OCR ${variant.name}:`
                    );

                    console.log(text);
                }
            }
        }

        // Menggabungkan semua hasil pembacaan.
        const finalText = [...new Set(allTexts)].join('\n');

        console.log('================================');
        console.log('HASIL GABUNGAN OCR KNOWLY:');
        console.log(finalText || 'Tidak ada teks yang terbaca.');
        console.log('================================');

        console.log('KNOWLY: OCR selesai.');

        return finalText;

    } catch (error) {
        console.error('OCR gagal:', error.message);
        throw error;

    } finally {
        if (worker) {
            await worker.terminate();
        }
    }
}

module.exports = {
    readProductText
};
