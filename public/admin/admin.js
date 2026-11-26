
const API = '/api/admin';

const elements = {
    username: document.getElementById('adminUsername'),
    totalUsers: document.getElementById('totalUsers'),
    totalScans: document.getElementById('totalScans'),
    totalProducts: document.getElementById('totalProducts'),
    verifiedProducts: document.getElementById('verifiedProducts'),
    userTable: document.getElementById('userTable'),
    historyTable: document.getElementById('historyTable'),
    productTable: document.getElementById('productTable'),
    verificationList: document.getElementById('verificationList'),
    message: document.getElementById('pageMessage')
};

function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[character]);
}

function showMessage(message, isError = false) {
    elements.message.textContent = message;
    elements.message.classList.toggle('error', isError);
    elements.message.hidden = false;
}

function formatDate(value) {
    if (!value) return '-';

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '-';

    return date.toLocaleString('id-ID');
}

function statusBadge(status) {
    const safeStatus = escapeHTML(status || 'unknown');

    let label = safeStatus;
    if (status === 'verified') label = 'Terverifikasi';
    if (status === 'unverified') label = 'Belum Terverifikasi';
    if (status === 'found') label = 'Ditemukan';
    if (status === 'not_found') label = 'Tidak Ditemukan';

    return `<span class="status ${safeStatus}">${label}</span>`;
}

async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
        credentials: 'same-origin',
        ...options,
        headers: {
            ...(options.headers || {}),
            ...(options.body ? { 'Content-Type': 'application/json' } : {})
        }
    });

    const data = await response.json().catch(() => ({}));

    if (response.status === 401) {
        window.location.href = '/';
        throw new Error('Sesi Admin berakhir. Silakan login kembali.');
    }

    if (!response.ok || data.success === false) {
        throw new Error(data.message || 'Permintaan gagal.');
    }

    return data;
}

async function loadDashboard() {
    try {
        const data = await apiRequest(`${API}/dashboard`);

        elements.username.textContent = data.username || 'Admin';
        elements.totalUsers.textContent = data.totalUsers ?? 0;
        elements.totalScans.textContent = data.totalScans ?? 0;
        elements.totalProducts.textContent = data.totalProducts ?? 0;
        elements.verifiedProducts.textContent = data.verifiedProducts ?? 0;
    } catch (error) {
        showMessage(error.message, true);
        throw error;
    }
}

async function loadUsers() {
    const data = await apiRequest(`${API}/users`);

    if (!data.users.length) {
        elements.userTable.innerHTML =
            '<tr><td colspan="5">Belum ada pengguna.</td></tr>';
        return;
    }

    elements.userTable.innerHTML = data.users.map(user => `
        <tr>
            <td>${user.id}</td>
            <td>${escapeHTML(user.username)}</td>
            <td>${escapeHTML(user.gender || '-')}</td>
            <td>${escapeHTML(user.age ?? '-')}</td>
            <td>${escapeHTML(formatDate(user.created_at))}</td>
        </tr>
    `).join('');
}

async function loadHistory() {
    const data = await apiRequest(`${API}/history`);

    if (!data.history.length) {
        elements.historyTable.innerHTML =
            '<tr><td colspan="5">Belum ada riwayat pemindaian.</td></tr>';
        return;
    }

    elements.historyTable.innerHTML = data.history.map(item => `
        <tr>
            <td>${item.id}</td>
            <td>${escapeHTML(item.username || 'Pengguna tidak tersedia')}</td>
            <td>${escapeHTML(item.recognized_name || 'Belum dikenali')}</td>
            <td>${statusBadge(item.scan_status)}</td>
            <td>${escapeHTML(formatDate(item.scanned_at))}</td>
        </tr>
    `).join('');
}

async function loadProducts() {
    const data = await apiRequest(`${API}/products`);

    if (!data.products.length) {
        elements.productTable.innerHTML =
            '<tr><td colspan="5">Belum ada produk.</td></tr>';
        return;
    }

    elements.productTable.innerHTML = data.products.map(product => `
        <tr>
            <td>${product.id}</td>
            <td>${escapeHTML(product.product_name)}</td>
            <td>${escapeHTML(product.brand || '-')}</td>
            <td>${escapeHTML(product.category || '-')}</td>
            <td>${statusBadge(product.verification_status)}</td>
        </tr>
    `).join('');

    const unverified = data.products.filter(
        product => product.verification_status === 'unverified'
    );

    if (!unverified.length) {
        elements.verificationList.innerHTML =
            '<p>Tidak ada produk yang menunggu verifikasi.</p>';
        return;
    }

    elements.verificationList.innerHTML = unverified.map(product => `
        <article class="verification-card">
            <h3>${escapeHTML(product.product_name)}</h3>
            <p>Merek: ${escapeHTML(product.brand || '-')}</p>
            <p>Kategori: ${escapeHTML(product.category || '-')}</p>
            <p>Status: ${statusBadge(product.verification_status)}</p>
            <button class="verify-button"
                data-product-id="${product.id}">
                Verifikasi Produk
            </button>
        </article>
    `).join('');
}

async function verifyProduct(productId) {
    const confirmed = window.confirm(
        'Apakah informasi produk ini sudah diperiksa berdasarkan sumber tepercaya dan ingin diverifikasi?'
    );

    if (!confirmed) return;

    try {
        await apiRequest(`${API}/products/${productId}/verify`, {
            method: 'PATCH'
        });

        showMessage('Status produk berhasil diperbarui.');
        await refreshAll();
    } catch (error) {
        showMessage(error.message, true);
    }
}

async function refreshAll() {
    try {
        await Promise.all([
            loadDashboard(),
            loadUsers(),
            loadHistory(),
            loadProducts()
        ]);
    } catch (error) {
        console.error('Gagal memuat dashboard:', error);
    }
}

elements.verificationList.addEventListener('click', event => {
    const button = event.target.closest('[data-product-id]');
    if (!button) return;

    verifyProduct(button.dataset.productId);
});

document.getElementById('refreshButton').addEventListener('click', refreshAll);

document.getElementById('logoutButton').addEventListener('click', async () => {
    if (!window.confirm('Apakah kamu yakin ingin logout?')) return;

    try {
        await fetch('/api/auth/logout', {
            method: 'POST',
            credentials: 'same-origin'
        });

        window.location.href = '/';
    } catch (error) {
        showMessage('Logout gagal. Silakan coba kembali.', true);
    }
});

// Memastikan hanya Admin yang dapat membuka dashboard.
refreshAll();
