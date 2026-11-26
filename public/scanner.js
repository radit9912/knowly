
const camera = document.getElementById('camera');
const previewImage = document.getElementById('previewImage');
const cameraPlaceholder = document.getElementById('cameraPlaceholder');

const cameraButton = document.getElementById('cameraButton');
const galleryButton = document.getElementById('galleryButton');
const galleryInput = document.getElementById('galleryInput');
const scanButton = document.getElementById('scanButton');
const retakeButton = document.getElementById('retakeButton');
const logoutButton = document.getElementById('logoutButton');

const statusMessage = document.getElementById('statusMessage');
const scanLine = document.getElementById('scanLine');
const resultCard = document.getElementById('resultCard');

let cameraStream = null;
let capturedBlob = null;
let previewURL = null;

// ===================================
// MEMERIKSA SESI USER
// ===================================

async function checkUserSession() {
    try {
        const response = await fetch('/api/session/user');

        if (!response.ok) {
            window.location.href = '/';
            return;
        }

        const result = await response.json();

        document.getElementById('userGreeting').textContent =
            'Selamat datang, ' + result.username + '!';

    } catch (error) {
        window.location.href = '/';
    }
}

// ===================================
// MENGAKTIFKAN KAMERA
// ===================================

async function activateCamera() {
    try {
        stopCamera();

        if (!navigator.mediaDevices?.getUserMedia) {
            throw new Error('Browser tidak mendukung akses kamera.');
        }

        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: { ideal: 'environment' }
            },
            audio: false
        });

        camera.srcObject = cameraStream;
        await camera.play();

        camera.classList.add('active');
        previewImage.classList.remove('active');
        cameraPlaceholder.hidden = true;

        capturedBlob = null;
        scanButton.disabled = false;
        cameraButton.disabled = true;
        galleryButton.disabled = false;
        retakeButton.hidden = true;

        resultCard.hidden = true;

        statusMessage.textContent =
            'Kamera aktif. Arahkan produk ke kamera.';

    } catch (error) {
        statusMessage.textContent =
            'Kamera gagal diaktifkan: ' + error.message;
    }
}

// ===================================
// MEMILIH GAMBAR DARI GALERI
// ===================================

function openGallery() {
    galleryInput.click();
}

function handleGallerySelection(event) {
    const file = event.target.files[0];

    if (!file) return;

    const allowedTypes = [
        'image/jpeg',
        'image/png',
        'image/webp'
    ];

    if (!allowedTypes.includes(file.type)) {
        statusMessage.textContent =
            'Format gambar harus JPG, PNG, atau WEBP.';

        galleryInput.value = '';
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        statusMessage.textContent =
            'Ukuran gambar maksimal 5 MB.';

        galleryInput.value = '';
        return;
    }

    stopCamera();

    capturedBlob = file;

    if (previewURL) {
        URL.revokeObjectURL(previewURL);
    }

    previewURL = URL.createObjectURL(file);
    previewImage.src = previewURL;

    previewImage.classList.add('active');
    camera.classList.remove('active');
    cameraPlaceholder.hidden = true;

    scanButton.disabled = false;
    cameraButton.disabled = false;
    retakeButton.hidden = false;

    resultCard.hidden = true;

    statusMessage.textContent =
        'Gambar berhasil dipilih. Tekan SCAN untuk memindai.';

    galleryInput.value = '';
}

// ===================================
// MENGHENTIKAN KAMERA
// ===================================

function stopCamera() {
    if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
        cameraStream = null;
    }

    camera.srcObject = null;
}

// ===================================
// MENGAMBIL GAMBAR DARI KAMERA
// ===================================

async function captureImage() {
    if (!camera.videoWidth || !camera.videoHeight) {
        throw new Error('Kamera belum siap.');
    }

    const canvas = document.createElement('canvas');

    canvas.width = camera.videoWidth;
    canvas.height = camera.videoHeight;

    const context = canvas.getContext('2d');

    context.drawImage(
        camera,
        0,
        0,
        canvas.width,
        canvas.height
    );

    return new Promise((resolve, reject) => {
        canvas.toBlob(blob => {
            if (!blob) {
                reject(new Error('Gambar gagal diambil.'));
                return;
            }

            resolve(blob);
        }, 'image/jpeg', 0.9);
    });
}

// ===================================
// PROSES PEMINDAIAN PRODUK
// ===================================

async function scanProduct() {
    try {
        scanButton.disabled = true;
        galleryButton.disabled = true;
        cameraButton.disabled = true;

        resultCard.hidden = true;

        statusMessage.textContent =
            'Sedang memindai produk...';

        scanLine.classList.add('active');

        if (!capturedBlob && cameraStream) {
            capturedBlob = await captureImage();

            if (previewURL) {
                URL.revokeObjectURL(previewURL);
            }

            previewURL = URL.createObjectURL(capturedBlob);
            previewImage.src = previewURL;

            previewImage.classList.add('active');
            camera.classList.remove('active');
        }

        if (!capturedBlob) {
            throw new Error('Silakan ambil atau pilih gambar produk.');
        }

        const formData = new FormData();

        formData.append(
            'productImage',
            capturedBlob,
            capturedBlob.name || 'produk.jpg'
        );

        stopCamera();

        const response = await fetch('/api/scan/upload', {
            method: 'POST',
            body: formData
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || 'Pemindaian gagal.');
        }

        showResult(result);

        statusMessage.textContent = 'Pemindaian selesai.';

        retakeButton.hidden = false;

    } catch (error) {
        statusMessage.textContent = error.message;

    } finally {
        scanLine.classList.remove('active');

        scanButton.disabled = !capturedBlob;
        galleryButton.disabled = false;
        cameraButton.disabled = false;
    }
}

// ===================================
// MENAMPILKAN HASIL PEMINDAIAN
// ===================================

function showResult(result) {
    const product = result.product;

    resultCard.hidden = false;

    document.getElementById('resultStatus').textContent =
        result.scanStatus === 'found'
            ? 'Produk ditemukan dan terverifikasi.'
            : result.scanStatus === 'unverified'
                ? 'Produk dikenali sebagai kandidat, tetapi belum terverifikasi.'
                : 'Produk belum berhasil dikenali.';

    document.getElementById('productName').textContent =
        product?.product_name ||
        result.vision?.product_name ||
        'Belum dikenali';

    document.getElementById('productBrand').textContent =
        product?.brand || result.vision?.brand || '-';

    document.getElementById('productCategory').textContent =
        product?.category || result.vision?.category || '-';

    document.getElementById('verificationStatus').textContent =
        product?.verification_status === 'verified'
            ? 'Terverifikasi'
            : 'Belum terverifikasi';

    document.getElementById('productDescription').textContent =
        product?.verification_status === 'verified'
            ? product.description || '-'
            : 'Informasi produk belum terverifikasi.';

    document.getElementById('productIngredients').textContent =
        product?.verification_status === 'verified'
            ? product.ingredients || '-'
            : 'Komposisi belum terverifikasi.';

    const nutritionSection =
        document.getElementById('nutritionSection');

    if (product?.verification_status === 'verified') {
        nutritionSection.hidden = false;

        document.getElementById('calories').textContent =
            product.calories ?? '-';

        document.getElementById('sugar').textContent =
            product.sugar ?? '-';

        document.getElementById('fat').textContent =
            product.fat ?? '-';

        document.getElementById('protein').textContent =
            product.protein ?? '-';

        document.getElementById('sodium').textContent =
            product.sodium ?? '-';

    } else {
        nutritionSection.hidden = true;
    }
}

// ===================================
// MENGULANG PEMINDAIAN
// ===================================

function retakeImage() {
    capturedBlob = null;

    if (previewURL) {
        URL.revokeObjectURL(previewURL);
        previewURL = null;
    }

    previewImage.removeAttribute('src');
    previewImage.classList.remove('active');
    camera.classList.remove('active');

    resultCard.hidden = true;

    scanButton.disabled = true;
    retakeButton.hidden = true;

    cameraPlaceholder.hidden = false;

    statusMessage.textContent =
        'Silakan aktifkan kamera atau pilih gambar dari galeri.';
}

// ===================================
// LOGOUT
// ===================================

async function logout() {
    try {
        await fetch('/api/auth/logout', {
            method: 'POST'
        });
    } finally {
        stopCamera();
        window.location.href = '/';
    }
}

// ===================================
// EVENT TOMBOL
// ===================================

cameraButton.addEventListener('click', activateCamera);
galleryButton.addEventListener('click', openGallery);

galleryInput.addEventListener(
    'change',
    handleGallerySelection
);

scanButton.addEventListener('click', scanProduct);
retakeButton.addEventListener('click', retakeImage);
logoutButton.addEventListener('click', logout);

checkUserSession();
