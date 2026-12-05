
/* ===================================
   MEMBUKA DAN MENUTUP FORM
=================================== */

function showUserForm() {
    closeModals();
    document.getElementById('userModal').classList.add('show');
}

function showAdminForm() {
    closeModals();
    document.getElementById('adminModal').classList.add('show');
}

function closeModals() {
    document.getElementById('userModal').classList.remove('show');
    document.getElementById('adminModal').classList.remove('show');
}


/* ===================================
   PENDAFTARAN USER
=================================== */

document.getElementById('userForm').addEventListener('submit', async (event) => {
    event.preventDefault();

    const message = document.getElementById('userMessage');
    const button = event.target.querySelector('button[type="submit"]');

    message.textContent = 'Memproses pendaftaran...';
    button.disabled = true;

    try {
        const response = await fetch('/api/auth/user/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'same-origin',
            body: JSON.stringify({
                username: document.getElementById('username').value,
                gender: document.getElementById('gender').value,
                age: document.getElementById('age').value
            })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || 'Pendaftaran gagal.');
        }

        message.style.color = 'green';
        message.textContent =
            'Pendaftaran berhasil! Mengarahkan ke scanner...';

        window.setTimeout(() => {
            window.location.href = '/scanner.html';
        }, 800);

    } catch (error) {
        message.style.color = '#d33';
        message.textContent = error.message;
        button.disabled = false;
    }
});


/* ===================================
   LOGIN ADMIN
=================================== */

document.getElementById('adminForm').addEventListener('submit', async (event) => {
    event.preventDefault();

    const message = document.getElementById('adminMessage');
    const button = event.target.querySelector('button[type="submit"]');

    message.textContent = 'Memeriksa akun Admin...';
    button.disabled = true;

    try {
        const response = await fetch('/api/auth/admin/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'same-origin',
            body: JSON.stringify({
                username: document.getElementById('adminUsername').value,
                password: document.getElementById('adminPassword').value
            })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || 'Login Admin gagal.');
        }

        message.style.color = 'green';
        message.textContent =
            'Login berhasil! Membuka dashboard Admin...';

        window.setTimeout(() => {
            window.location.href = '/admin/admin.html';
        }, 500);

    } catch (error) {
        message.style.color = '#d33';
        message.textContent = error.message;
        button.disabled = false;
    }
});
