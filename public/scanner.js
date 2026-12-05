const camera = document.getElementById('camera');
const previewImage = document.getElementById('previewImage');
const cameraPlaceholder = document.getElementById('cameraPlaceholder');

const cameraButton = document.getElementById('cameraButton');
const switchCameraButton = document.getElementById('switchCameraButton');
const galleryButton = document.getElementById('galleryButton');
const galleryInput = document.getElementById('galleryInput');
const scanButton = document.getElementById('scanButton');
const retakeButton = document.getElementById('retakeButton');
const logoutButton = document.getElementById('logoutButton');

const statusMessage = document.getElementById('statusMessage');
const scanLine = document.getElementById('scanLine');
const resultCard = document.getElementById('resultCard');
const scannerWorkspace = document.getElementById('scannerWorkspace');

const ageAdvice = document.getElementById('ageAdvice');
const ageAdviceText = document.getElementById('ageAdviceText');

let cameraStream = null;
let capturedBlob = null;
let previewURL = null;
let userAge = null;

// Pengaturan kamera
let currentFacingMode = 'environment';
let availableCameras = [];
let currentCameraIndex = 0;
let isSwitchingCamera = false;


// ===================================
// SARAN BERDASARKAN UMUR
// ===================================

const ageAdviceGroups = {
    child: [
        'Pada usia ini, penting untuk memperhatikan variasi makanan sehari-hari. Periksa kandungan gula dan komposisi produk sebelum mengonsumsinya.',
        'Produk ini dapat menjadi salah satu pilihan makanan, tetapi jangan lupa mengonsumsi makanan bergizi seimbang seperti sayur, buah, dan sumber protein.',
        'Biasakan membaca label kemasan bersama orang tua agar lebih memahami kandungan gula, garam, dan bahan yang digunakan.',
        'Kebutuhan nutrisi masih penting diperhatikan pada masa pertumbuhan. Jangan menjadikan makanan kemasan sebagai pengganti makanan utama.'
    ],

    teenager: [
        'Pada masa pertumbuhan, tubuh membutuhkan asupan yang beragam. Perhatikan kandungan gula, lemak, dan protein pada produk ini.',
        'Kamu dapat mengenal produk ini melalui komposisi dan informasi nutrisinya. Tetap variasikan pilihan makanan sehari-hari.',
        'Perhatikan ukuran sajian pada label. Kandungan nutrisi yang tertera bisa berbeda dengan jumlah yang kamu konsumsi.',
        'Jadikan produk ini sebagai bagian dari pilihan makanan yang bervariasi, bukan satu-satunya sumber nutrisi.'
    ],

    adult: [
        'Pada usia dewasa, penting untuk memperhatikan jumlah konsumsi dan kandungan nutrisi. Sesuaikan pilihan makanan dengan kebutuhan sehari-hari.',
        'Periksa kandungan gula, lemak, dan natrium sebelum memilih produk. Perhatikan juga ukuran sajian pada kemasan.',
        'Produk ini dapat dipertimbangkan sebagai bagian dari pola makan yang bervariasi. Tetap imbangi dengan makanan bergizi lainnya.',
        'Jangan hanya melihat nama atau merek produk. Perhatikan komposisi dan informasi nutrisi sebelum mengonsumsinya.'
    ],

    senior: [
        'Pada usia lanjut, kebutuhan setiap orang dapat berbeda. Perhatikan kandungan gula, natrium, dan ukuran sajian produk ini.',
        'Sebelum memilih produk, periksa komposisi dan informasi nutrisinya. Sesuaikan dengan kebutuhan pribadi dan anjuran tenaga kesehatan jika ada.',
        'Pilih makanan secara bervariasi dan perhatikan kandungan garam maupun gula pada label kemasan.',
        'Produk ini tidak otomatis cocok untuk semua orang pada usia lanjut. Pertimbangkan kondisi dan kebutuhan masing-masing.'
    ]
};

function getRandomAdvice(age) {
    if (age === null || age === undefined || age === '') {
        return null;
    }

    const numericAge = Number(age);

    if (!Number.isFinite(numericAge) || numericAge < 1 || numericAge > 120) {
        return null;
    }

    let group;

    if (numericAge <= 12) {
        group = 'child';
    } else if (numericAge <= 18) {
        group = 'teenager';
    } else if (numericAge <= 59) {
        group = 'adult';
    } else {
        group = 'senior';
    }

    const suggestions = ageAdviceGroups[group];
    const randomIndex = Math.floor(Math.random() * suggestions.length);

    return suggestions[randomIndex];
}

function showAgeAdvice() {
    const advice = getRandomAdvice(userAge);

    if (!advice) {
        ageAdvice.hidden = true;
        ageAdviceText.textContent = '';
        return;
    }

    ageAdviceText.textContent = advice;
    ageAdvice.hidden = false;
}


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

        userAge = result.age;

    } catch (error) {
        console.error('Gagal memeriksa sesi:', error);
        window.location.href = '/';
    }
}


// ===================================
// MENGAMBIL DAFTAR KAMERA
// ===================================

async function getAvailableCameras() {
    try {
        const devices = await navigator.mediaDevices.enumerateDevices();

        availableCameras = devices.filter(
            device => device.kind === 'videoinput'
        );

        return availableCameras;

    } catch (error) {
        console.error('Gagal mendapatkan daftar kamera:', error);
        availableCameras = [];
        return [];
    }
}


// ===================================
// MENGAKTIFKAN KAMERA
// ===================================

async function activateCamera() {
    try {
        stopCamera();

        if (!navigator.mediaDevices?.getUserMedia) {
            throw new Error(
                'Browser tidak mendukung akses kamera. Gunakan HTTPS atau localhost.'
            );
        }

        currentFacingMode = 'environment';

        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: { ideal: currentFacingMode }
            },
            audio: false
        });

        camera.srcObject = cameraStream;
        await camera.play();

        await getAvailableCameras();
        updateCurrentCameraIndex();

        camera.classList.add('active');
        previewImage.classList.remove('active');
        cameraPlaceholder.hidden = true;

        capturedBlob = null;

        scanButton.disabled = false;
        cameraButton.disabled = true;
        galleryButton.disabled = false;
        retakeButton.hidden = true;

        switchCameraButton.hidden = false;
        switchCameraButton.disabled = false;

        resultCard.hidden = true;
        scannerWorkspace.classList.remove('has-result');

        statusMessage.textContent =
            'Kamera aktif. Arahkan produk ke kamera.';

    } catch (error) {
        stopCamera();

        switchCameraButton.hidden = true;

        statusMessage.textContent =
            'Kamera gagal diaktifkan: ' + error.message;
    }
}


// ===================================
// MEMPERBARUI POSISI KAMERA AKTIF
// ===================================

function updateCurrentCameraIndex() {
    if (!cameraStream) return;

    const track = cameraStream.getVideoTracks()[0];

    if (!track) return;

    const settings = track.getSettings();

    if (settings.deviceId) {
        const index = availableCameras.findIndex(
            device => device.deviceId === settings.deviceId
        );

        if (index !== -1) {
            currentCameraIndex = index;
        }
    }
}


// ===================================
// FITUR PUTAR / GANTI KAMERA
// ===================================

async function switchCamera() {
    if (isSwitchingCamera) return;

    if (!cameraStream) {
        statusMessage.textContent = 'Aktifkan kamera terlebih dahulu.';
        return;
    }

    isSwitchingCamera = true;
    switchCameraButton.disabled = true;
    scanButton.disabled = true;

    try {
        const oldFacingMode = currentFacingMode;

        const track = cameraStream.getVideoTracks()[0];
        const settings = track ? track.getSettings() : {};

        const oldDeviceId = settings.deviceId;

        // Memperbarui daftar kamera yang tersedia.
        await getAvailableCameras();

        // Hentikan kamera sebelumnya.
        stopCamera();

        let newStream = null;

        // Coba mengganti kamera berdasarkan posisi depan/belakang.
        const newFacingMode =
            oldFacingMode === 'environment'
                ? 'user'
                : 'environment';

        try {
            newStream = await navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: {
                        exact: newFacingMode
                    }
                },
                audio: false
            });

            currentFacingMode = newFacingMode;

        } catch (facingError) {
            console.log(
                'Pergantian berdasarkan posisi kamera tidak tersedia.',
                facingError
            );
        }

        // Jika facingMode tidak berhasil, coba kamera lain berdasarkan deviceId.
        if (!newStream) {
            await getAvailableCameras();

            if (availableCameras.length < 2) {
                throw new Error(
                    'Perangkat ini hanya menyediakan satu kamera.'
                );
            }

            let nextIndex = availableCameras.findIndex(
                device => device.deviceId === oldDeviceId
            );

            if (nextIndex === -1) {
                nextIndex = currentCameraIndex;
            }

            nextIndex = (nextIndex + 1) % availableCameras.length;

            const nextCamera = availableCameras[nextIndex];

            newStream = await navigator.mediaDevices.getUserMedia({
                video: {
                    deviceId: {
                        exact: nextCamera.deviceId
                    }
                },
                audio: false
            });

            currentCameraIndex = nextIndex;

            const label = nextCamera.label.toLowerCase();

            currentFacingMode =
                label.includes('front') ||
                label.includes('user') ||
                label.includes('depan')
                    ? 'user'
                    : 'environment';
        }

        cameraStream = newStream;

        camera.srcObject = cameraStream;
        await camera.play();

        await getAvailableCameras();
        updateCurrentCameraIndex();

        statusMessage.textContent =
            currentFacingMode === 'environment'
                ? 'Kamera belakang aktif.'
                : 'Kamera depan aktif.';

    } catch (error) {
        console.error('Gagal mengganti kamera:', error);

        stopCamera();

        switchCameraButton.hidden = true;
        cameraButton.disabled = false;
        scanButton.disabled = true;

        statusMessage.textContent = error.message ||
            'Kamera tidak dapat diganti. Silakan aktifkan kamera kembali.';

    } finally {
        isSwitchingCamera = false;
        switchCameraButton.disabled = false;

        if (cameraStream) {
            scanButton.disabled = false;
        }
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
    switchCameraButton.hidden = true;
    retakeButton.hidden = false;

    resultCard.hidden = true;
    scannerWorkspace.classList.remove('has-result');

    statusMessage.textContent =
        'Gambar berhasil dipilih. Tekan SCAN PRODUK untuk memindai.';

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
        switchCameraButton.disabled = true;

        resultCard.hidden = true;
        scannerWorkspace.classList.remove('has-result');

        statusMessage.textContent =
            'Sedang memindai produk. Mohon tunggu...';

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

        switchCameraButton.hidden = true;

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
        switchCameraButton.disabled = false;
    }
}


// ===================================
// MENAMPILKAN HASIL PEMINDAIAN
// ===================================

function showResult(result) {
    const product = result.product;

    resultCard.hidden = false;
    scannerWorkspace.classList.add('has-result');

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
        product?.brand ||
        result.vision?.brand ||
        '-';

    document.getElementById('productCategory').textContent =
        product?.category ||
        result.vision?.category ||
        '-';

    document.getElementById('verificationStatus').textContent =
        product?.verification_status === 'verified'
            ? 'Terverifikasi'
            : product
                ? 'Belum terverifikasi'
                : 'Belum dikenali';

    document.getElementById('productDescription').textContent =
        product?.description || 'Informasi produk belum tersedia.';

    document.getElementById('productIngredients').textContent =
        product?.ingredients || 'Komposisi belum tersedia.';

    const nutritionSection =
        document.getElementById('nutritionSection');

    const hasNutrition = product && [
        product.calories,
        product.sugar,
        product.fat,
        product.protein,
        product.sodium
    ].some(value => value !== null && value !== undefined && value !== '');

    if (hasNutrition) {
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

    showAgeAdvice();
}


// ===================================
// MENGULANG PEMINDAIAN
// ===================================

function retakeImage() {
    capturedBlob = null;

    stopCamera();

    if (previewURL) {
        URL.revokeObjectURL(previewURL);
        previewURL = null;
    }

    previewImage.removeAttribute('src');
    previewImage.classList.remove('active');
    camera.classList.remove('active');

    resultCard.hidden = true;
    scannerWorkspace.classList.remove('has-result');

    ageAdvice.hidden = true;
    ageAdviceText.textContent = '';

    scanButton.disabled = true;
    cameraButton.disabled = false;
    switchCameraButton.hidden = true;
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

switchCameraButton.addEventListener('click', switchCamera);

galleryButton.addEventListener('click', openGallery);

galleryInput.addEventListener(
    'change',
    handleGallerySelection
);

scanButton.addEventListener('click', scanProduct);

retakeButton.addEventListener('click', retakeImage);

logoutButton.addEventListener('click', logout);


// ===================================
// MULAI
// ===================================

checkUserSession();
