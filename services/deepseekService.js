const fs = require('fs');

async function recognizeProduct(imagePath) {
    const apiKey = process.env.DEEPSEEK_API_KEY;

    if (!apiKey) {
        throw new Error('API Key DeepSeek belum diatur.');
    }

    const imageBuffer = fs.readFileSync(imagePath);
    const base64Image = imageBuffer.toString('base64');

    const response = await fetch(
        'https://api.deepseek.com/chat/completions',
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: 'deepseek-flash',
                messages: [
                    {
                        role: 'system',
                        content: `Kamu adalah sistem pengenalan produk Knowly.
Kenali produk berdasarkan gambar.
Jangan mengarang informasi.
Jika tidak yakin, nyatakan bahwa produk belum dikenali.
Jangan menebak kandungan nutrisi.`
                    },
                    {
                        role: 'user',
                        content: [
                            {
                                type: 'text',
                                text: `Identifikasi produk pada gambar.
Jawab hanya dengan JSON berikut:
{
  "product_name": "",
  "brand": "",
  "category": "",
  "visible_text": "",
  "confidence": "tinggi/sedang/rendah",
  "notes": ""
}`
                            },
                            {
                                type: 'image_url',
                                image_url: {
                                    url: `data:image/jpeg;base64,${base64Image}`,
                                    detail: 'original'
                                }
                            }
                        ]
                    }
                ],
                temperature: 0.1,
                max_tokens: 1000
            })
        }
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(
            result.error?.message || 'DeepSeek gagal memproses gambar.'
        );
    }

    return result.choices?.[0]?.message?.content || '';
}

module.exports = { recognizeProduct };
