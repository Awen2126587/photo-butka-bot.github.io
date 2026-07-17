// ========== TELEGRAM WEB APP ==========
const tg = window.Telegram.WebApp;
tg.expand(); // Разворачиваем на весь экран
tg.ready();

// Настройка цветов под тему Telegram
document.documentElement.style.setProperty('--tg-theme-bg', tg.backgroundColor || '#1a1a2e');
document.documentElement.style.setProperty('--tg-theme-text', tg.textColor || '#ffffff');
document.documentElement.style.setProperty('--tg-theme-button', tg.buttonColor || '#d4a574');

// ========== ПЕРЕМЕННЫЕ ==========
let stream = null;
let currentPhoto = null;
let facingMode = 'environment';
const PHOTOGRAPHER_CHAT_ID = '826237808'; // ⚠️ ЗАМЕНИТЕ на реальный ID
const BOT_TOKEN = 'ВАШ_ТОКЕН_БОТА8943954159:AAF1PWd2I1kEBdR73-ER9Yw1Xe4p5WchSAQ'; // ⚠️ ЗАМЕНИТЕ на реальный токен

// ========== НАВИГАЦИЯ ==========
function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(screenId).classList.add('active');
}

function goBack() {
    stopCamera();
    showScreen('mainScreen');
}

function goToMain() {
    showScreen('mainScreen');
}

// ========== КАМЕРА ==========
async function openCamera() {
    showScreen('cameraScreen');
    await startCamera();
}

async function startCamera() {
    try {
        if (stream) stopCamera();
        
        stream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: facingMode,
                width: { ideal: 1920 },
                height: { ideal: 1920 }
            },
            audio: false
        });
        
        document.getElementById('camera').srcObject = stream;
    } catch (error) {
        console.error('Ошибка камеры:', error);
        alert('Не удалось открыть камеру. Разрешите доступ в настройках.');
        goBack();
    }
}

function stopCamera() {
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
        stream = null;
    }
}

function switchCamera() {
    facingMode = facingMode === 'user' ? 'environment' : 'user';
    startCamera();
}

function capturePhoto() {
    const video = document.getElementById('camera');
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0);
    
    currentPhoto = canvas.toDataURL('image/jpeg', 0.95);
    
    // Эффект вспышки
    flashEffect();
    
    stopCamera();
    showPreview(currentPhoto);
}

function flashEffect() {
    const flash = document.createElement('div');
    flash.style.cssText = `
        position: fixed; top: 0; left: 0; width: 100%; height: 100%;
        background: white; z-index: 9999; pointer-events: none;
        animation: flash 0.3s ease-out forwards;
    `;
    document.body.appendChild(flash);
    setTimeout(() => flash.remove(), 300);
}

// ========== ГАЛЕРЕЯ ==========
function openGallery() {
    document.getElementById('galleryInput').click();
}

function handleGallery(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (e) => {
        // Сжатие для оптимизации
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const maxSize = 1920;
            let w = img.width, h = img.height;
            
            if (w > maxSize) { h = (maxSize / w) * h; w = maxSize; }
            if (h > maxSize) { w = (maxSize / h) * w; h = maxSize; }
            
            canvas.width = w;
            canvas.height = h;
            canvas.getContext('2d').drawImage(img, 0, 0, w, h);
            
            currentPhoto = canvas.toDataURL('image/jpeg', 0.95);
            showPreview(currentPhoto);
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
    event.target.value = '';
}

// ========== ПРЕВЬЮ ==========
function showPreview(dataUrl) {
    document.getElementById('preview').src = dataUrl;
    showScreen('previewScreen');
}

function retake() {
    currentPhoto = null;
    openCamera();
}

// ========== ОТПРАВКА ФОТОГРАФУ ==========
async function sendToPhotographer() {
    if (!currentPhoto) return;
    
    // Показываем статус
    showScreen('statusScreen');
    document.getElementById('statusIcon').textContent = '⏳';
    document.getElementById('statusTitle').textContent = 'Отправляем...';
    document.getElementById('statusText').textContent = 'Фото передаётся фотографу';
    document.getElementById('statusBtn').style.display = 'none';
    
    try {
        // Конвертируем base64 в Blob
        const response = await fetch(currentPhoto);
        const blob = await response.blob();
        
        // Создаём FormData для Telegram API
        const formData = new FormData();
        formData.append('chat_id', PHOTOGRAPHER_CHAT_ID);
        formData.append('document', blob, `wedding_${Date.now()}.jpg`);
        formData.append('caption', '📸 Новое свадебное фото!\n💑 Александр & Екатерина\n#SashaKatya2026');
        
        // Отправка через Telegram Bot API
        const result = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendDocument`, {
            method: 'POST',
            body: formData
        });
        
        const data = await result.json();
        
        if (data.ok) {
            // Успех
            document.getElementById('statusIcon').textContent = '💕';
            document.getElementById('statusTitle').textContent = 'Фото отправлено!';
            document.getElementById('statusText').textContent = 'Фотограф уже получил ваше фото';
            document.getElementById('statusBtn').style.display = 'block';
            
            // Виброотклик
            if (tg.HapticFeedback) {
                tg.HapticFeedback.notificationOccurred('success');
            }
        } else {
            throw new Error(data.description || 'Ошибка отправки');
        }
        
    } catch (error) {
        console.error('Ошибка:', error);
        document.getElementById('statusIcon').textContent = '😔';
        document.getElementById('statusTitle').textContent = 'Не удалось отправить';
        document.getElementById('statusText').textContent = 'Проверьте подключение к интернету';
        document.getElementById('statusBtn').style.display = 'block';
        document.getElementById('statusBtn').textContent = 'Попробовать снова';
        document.getElementById('statusBtn').onclick = sendToPhotographer;
    }
}

// ========== QR-КОД ==========
function showQR() {
    showScreen('qrScreen');
    
    // Генерируем QR-код (если библиотека загружена)
    if (typeof QRCode !== 'undefined') {
        document.getElementById('qrcode').innerHTML = '';
        new QRCode(document.getElementById('qrcode'), {
            text: 'https://telegra.ph/Vasha-ssylka-na-meropriyatie-11-07',
            width: 200,
            height: 200,
            colorDark: '#2C3E50',
            colorLight: '#ffffff'
        });
    }
}

// ========== ИНИЦИАЛИЗАЦИЯ ==========
// Добавляем анимацию flash в стили
const style = document.createElement('style');
style.textContent = `
    @keyframes flash {
        0% { opacity: 1; }
        100% { opacity: 0; }
    }
`;
document.head.appendChild(style);