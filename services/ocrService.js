
const { createWorker } = require('tesseract.js');
const sharp = require('sharp');

async function readProductText(imagePath) {
    let worker;

    try {
        console.log('KNOWLY: Memperbaiki kualitas gambar...');

        // Memperbesar dan memperjelas gambar
        const processedImage = await sharp(imagePath)
            .rotate()
            .resize({
                width: 1800,
                withoutEnlargement: false
            })
            .grayscale()
            .normalize()
            .sharpen()
            .png()
            .toBuffer();

        console.log('KNOWLY: Gambar berhasil diproses.');

        // Menjalankan OCR
        worker = await createWorker('eng+ind');

        await worker.setParameters({
            tessedit_pageseg_mode: '6',
            preserve_interword_spaces: '1'
        });

        const result = await worker.recognize(processedImage);

        const extractedText = result.data.text.trim();

        console.log('HASIL OCR KNOWLY:');
        console.log(extractedText || 'Tidak ada teks yang terbaca.');

        return extractedText;

    } catch (error) {
        console.error('OCR gagal:', error.message);
        throw error;

    } finally {
        if (worker) {
            await worker.terminate();
        }
    }
}

module.exports = { readProductText };
