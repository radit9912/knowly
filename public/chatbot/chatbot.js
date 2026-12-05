
const chatForm = document.getElementById('chatForm');
const messageInput = document.getElementById('messageInput');
const chatMessages = document.getElementById('chatMessages');
const sendButton = document.getElementById('sendButton');

let isSending = false;

// Menampilkan pesan di area percakapan
function addMessage(message, sender) {
    const messageElement = document.createElement('div');
    messageElement.className =
        sender === 'user'
            ? 'message user-message'
            : 'message bot-message';

    const avatar = document.createElement('div');
    avatar.className =
        sender === 'user'
            ? 'message-avatar user-avatar'
            : 'message-avatar';

    avatar.textContent = sender === 'user' ? 'U' : '✦';

    const content = document.createElement('div');
    content.className = 'message-content';

    // Tampilkan teks dengan aman tanpa memasukkan HTML dari server
    content.textContent = message;

    messageElement.appendChild(avatar);
    messageElement.appendChild(content);

    chatMessages.appendChild(messageElement);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    return messageElement;
}

// Indikator chatbot sedang berpikir
function showTyping() {
    const typing = document.createElement('div');
    typing.className = 'message bot-message';
    typing.id = 'typingIndicator';

    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = '✦';

    const content = document.createElement('div');
    content.className = 'message-content';
    content.textContent = 'Sedang mencari informasi...';

    typing.appendChild(avatar);
    typing.appendChild(content);

    chatMessages.appendChild(typing);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function removeTyping() {
    const typing = document.getElementById('typingIndicator');

    if (typing) {
        typing.remove();
    }
}

// Mengirim pertanyaan ke backend
async function sendMessage(message) {
    const cleanMessage = String(message || '').trim();

    if (!cleanMessage || isSending) {
        return;
    }

    isSending = true;
    sendButton.disabled = true;
    messageInput.disabled = true;

    addMessage(cleanMessage, 'user');
    messageInput.value = '';

    showTyping();

    try {
        const response = await fetch('/api/chatbot', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                message: cleanMessage
            })
        });

        const data = await response.json();

        removeTyping();

        if (!response.ok || !data.success) {
            throw new Error(
                data.message || 'Gagal mendapatkan jawaban.'
            );
        }

        addMessage(
            data.reply || 'Belum ada jawaban dari Knowly Assistant.',
            'bot'
        );

    } catch (error) {
        removeTyping();

        console.error('Chatbot error:', error);

        addMessage(
            error.message ||
            'Maaf, terjadi kesalahan. Silakan coba kembali.',
            'bot'
        );

    } finally {
        isSending = false;
        sendButton.disabled = false;
        messageInput.disabled = false;
        messageInput.focus();
    }
}

// Ketika pengguna mengirim pesan
chatForm.addEventListener('submit', function (event) {
    event.preventDefault();

    sendMessage(messageInput.value);
});

// Tombol pertanyaan rekomendasi
function sendSuggestion(message) {
    sendMessage(message);
}
