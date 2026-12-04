/* =========================================================
   GEEKSTORM VIDEO NOTES - FINAL FIXED (THEME COLORS)
   ========================================================= */

let renderPending = false;
let isAnimating = false;
let animFrameId = null;

let COLOR_BLUE = '#094069';         
let COLOR_BLUE_DARK = '#052640';    
let COLOR_YELLOW = '#faba09';       
let COLOR_WHITE = '#ffffff';        
let LOGO_PATH = 'logo/logo.png';

const BOX_EXIT_START_MS = 5000;
const BOX_EXIT_DURATION_MS = 1000;
const ANIM_DURATION_MS = BOX_EXIT_START_MS + BOX_EXIT_DURATION_MS;
const SHOW_LOGO = false;

const THEMES = {
    default: { blue: '#094069', dark: '#052640', yellow: '#faba09', white: '#ffffff', logo: 'logo/logo.png' },
    gs_podcast: { blue: '#094069', dark: '#052640', yellow: '#faba09', white: '#ffffff', logo: 'logo/GS-Pod-Logo.png' },
    fora_consola: { blue: '#000000', dark: '#094060', yellow: '#f3b509', white: '#faba09', logo: 'logo/ForaDaConsola-logo.png' },
    ficha_tecnica: { blue: '#ffffff', dark: '#eeeeee', yellow: '#faba09', white: '#333333', logo: 'logo/FichaTecnica-logo.png' },
    ntsc: { blue: '#00010b', dark: '#024101', yellow: '#aa9405', white: '#FFFFFF', logo: 'logo/NTSC-logo.png' },
    discussio_dorayakis: { blue: '#f6e7d5', dark: '#dbae97', yellow: '#432a19', white: '#432a19', logo: 'logo/DD-logo.png' }
};

const canvas = document.getElementById('ltCanvas');
const ctx = canvas.getContext('2d', { alpha: true });

// Inputs
const noteTextInput = document.getElementById('noteText');
const resolutionInput = document.getElementById('resolution');
const logoInput = document.getElementById('logoInput');
const fontSizeInput = document.getElementById('fontSizeInput');
const fontSizeValText = document.getElementById('fontSizeVal');
const podcastSelect = document.getElementById('podcastSelect');

// Botões
const playAnimBtn = document.getElementById('playAnimBtn');
const recordVideoBtn = document.getElementById('recordVideoBtn');
const downloadPngBtn = document.getElementById('downloadPngBtn');
const statusMsg = document.getElementById('statusMsg');
const resBadge = document.getElementById('resBadge');

let cachedLogoCanvas = null;

/* =========================================================
   FUNÇÕES AUXILIARES (COM CONVERSÃO DE COR)
   ========================================================= */

// Função essencial para criar o efeito "Glass" com a cor do tema
function hexToRgba(hex, alpha) {
    let r = 0, g = 0, b = 0;
    if (hex.length === 4) {
        r = parseInt(hex.substring(1, 3), 16);
        g = parseInt(hex.substring(3, 5), 16);
        b = parseInt(hex.substring(5, 7), 16);
        if (hex.length === 4) {
            r = (r >> 8) | (r << 4) & 0xff;
            g = (g >> 4) | (g << 4) & 0xff;
            b = (b >> 8) | (b << 4) & 0xff;
        }
    } else if (hex.length === 7) {
        r = parseInt(hex.substring(1, 3), 16);
        g = parseInt(hex.substring(3, 5), 16);
        b = parseInt(hex.substring(5, 7), 16);
    }
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }

function roundRect(ctx, x, y, width, height, radius) {
    radius = Math.max(0, Math.min(radius, width / 2, height / 2));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}
// function roundRect(ctx, x, y, width, height, radius) {
//     ctx.beginPath();
//     ctx.moveTo(x + radius, y);
//     ctx.lineTo(x + width - radius, y);
//     ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
//     ctx.lineTo(x + width, y + height - radius);
//     ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
//     ctx.lineTo(x + radius, y + height);
//     ctx.quadraticCurveTo(x, y + height, x + radius, y + height - radius);
//     ctx.lineTo(x, y, x + radius, y);
//     ctx.quadraticCurveTo(x, y, x + radius, y + radius);
//     ctx.closePath();
// }

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = text.split(' ');
    let line = '';
    const lines = [];
    for (let n = 0; n < words.length; n++) {
        let testLine = line + words[n] + ' ';
        let metrics = ctx.measureText(testLine);
        let testWidth = metrics.width;
        if (testWidth > maxWidth && n > 0) {
            lines.push(line);
            line = words[n] + ' ';
        } else {
            line = testLine;
        }
    }
    lines.push(line);
    return lines;
}

function optimizeImageToCanvas(img, maxHeight) {
    const aspect = img.width / img.height;
    const targetHeight = Math.min(img.height, maxHeight);
    const targetWidth = Math.round(targetHeight * aspect);
    const offscreen = document.createElement('canvas');
    offscreen.width = targetWidth;
    offscreen.height = targetHeight;
    const offCtx = offscreen.getContext('2d');
    offCtx.drawImage(img, 0, 0, targetWidth, targetHeight);
    return offscreen;
}

function applyTheme(themeKey) {
    const theme = THEMES[themeKey];
    if (!theme) return;
    COLOR_BLUE = theme.blue;
    COLOR_BLUE_DARK = theme.dark;
    COLOR_YELLOW = theme.yellow;
    COLOR_WHITE = theme.white;
    loadLogo(theme.logo);
}

function loadLogo(path) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => { cachedLogoCanvas = optimizeImageToCanvas(img, 100); scheduleDraw(); };
    img.onerror = () => { cachedLogoCanvas = null; };
    img.src = path;
}

/* =========================================================
   MOTOR DE RENDERIZAÇÃO
   ========================================================= */

function getAnimationProgress(elapsedMs) {
    let boxProgress = 1;
    let textProgress = 1;

    if (elapsedMs < 1000) {
        boxProgress = easeOutCubic(elapsedMs / 1000);
        textProgress = 0;
    } else if (elapsedMs < 4000) {
        boxProgress = 1;
        textProgress = easeOutCubic((elapsedMs - 1000) / 3000);
    } else if (elapsedMs >= BOX_EXIT_START_MS) {
        const exitProgress = Math.min((elapsedMs - BOX_EXIT_START_MS) / BOX_EXIT_DURATION_MS, 1);
        boxProgress = 1 - exitProgress ** 3;
    }
    return { boxProgress, textProgress };
}

function drawNotes(boxProgress, textProgress) {
    const W = canvas.width;
    const H = canvas.height;
    const scale = W / 1920;
    
    ctx.clearRect(0, 0, W, H);

    const fullText = noteTextInput.value.trim() || "Escreve algo aqui...";
    const fontSize = parseInt(fontSizeInput.value) * scale;
    
    const marginX = 80 * scale;
    const marginY = 60 * scale;
    const boxWidth = W - (marginX * 2);
    const boxHeight = 180 * scale;
    
    const startY = H; 
    const endY = H - boxHeight - marginY;
    const currentY = startY + (endY - startY) * boxProgress;

    // 1. Desenhar a Caixa "Glass" (AGORA COM A COR DO TEMA!)
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
    ctx.shadowBlur = 30 * scale;
    ctx.shadowOffsetY = 15 * scale;
    
    // USAMOS A COR DARK DO TEMA COM TRANSPARÊNCIA PARA O EFEITO GLASS
    ctx.fillStyle = hexToRgba(COLOR_BLUE_DARK, 0.75); 
    roundRect(ctx, marginX, currentY, boxWidth, boxHeight, 50*scale);
    ctx.fill();
    
    // Borda fina elegante (Glass look)
    ctx.strokeStyle = `rgba(255, 255, 255, 0.15)`;
    ctx.lineWidth = 2 * scale;
    ctx.stroke();
    ctx.restore();

    // 2. Detalhe de Cor (Accent Stripe) - Usa o amarelo do tema
    ctx.fillStyle = COLOR_YELLOW;
    roundRect(ctx, marginX, currentY, 15 * scale, boxHeight, 25 * scale);
    //ctx.fillRect(marginX, currentY, 15, boxHeight);
    ctx.fill();

    // 3. Texto (Typewriter)
    ctx.fillStyle = COLOR_WHITE;
    //ctx.font = `600 ${fontSize}px "Segoe UI", sans-serif`;
    ctx.font = `500 ${fontSize}px "Aldrich", sans-serif`;
    ctx.textBaseline = 'top';

    const paddingX = 50 * scale;
    const paddingY = 45 * scale;
    const maxTextWidth = boxWidth - (80 * scale);

    const lines = fullText.split(/\r\n|\r|\n/).flatMap(line => wrapText(ctx, line, marginX + paddingX + (20 * scale), currentY + paddingY, maxTextWidth, fontSize * 1.5));
    const totalLines = lines.length;
    
    lines.forEach((line, index) => {
        const lineOpacity = index < Math.floor(textProgress * totalLines) ? 1 : (textProgress * totalLines - index) > 0 ? textProgress * totalLines - index : 0;
        if (lineOpacity > 0) {
            ctx.globalAlpha = Math.min(lineOpacity, 1);
            ctx.fillText(line, marginX + paddingX + (20 * scale), currentY + paddingY + (index * fontSize * 1.6));
        }
    });

    ctx.globalAlpha = 1.0;

    // 4. Logo
    if (SHOW_LOGO && cachedLogoCanvas) {
        const logoSize = 80 * scale;
        const logoX = marginX + boxWidth - logoSize - 30 * scale;
        const logoY = currentY + (boxHeight/2) - (logoSize/2);
        ctx.save();
        ctx.translate(logoX + logoSize/2, logoY + logoSize/2);
        ctx.rotate(5 * Math.PI / 180);
        ctx.drawImage(cachedLogoCanvas, -logoSize/2, -logoSize/2, logoSize, logoSize);
        ctx.restore();
    }
}

/* =========================================================
   EVENTOS E CONTROLO
   ========================================================= */

function scheduleDraw() {
    if (isAnimating || renderPending) return;
    renderPending = true;
    requestAnimationFrame(() => { 
        drawNotes(1, 1); 
        renderPending = false; 
    });
}

resolutionInput.addEventListener('change', () => {
    if (resolutionInput.value === '1080') { canvas.width = 1920; canvas.height = 1080; resBadge.textContent = '1920x1080 (Full HD)'; } 
    else { canvas.width = 1280; canvas.height = 720; resBadge.textContent = '1280x720 (HD)'; }
    scheduleDraw();
});

[noteTextInput, fontSizeInput].forEach(el => {
    el.addEventListener('input', () => {
        fontSizeValText.textContent = fontSizeInput.value + 'px';
        scheduleDraw();
    });
});

podcastSelect.addEventListener('change', (e) => applyTheme(e.target.value));

logoInput.addEventListener('change', (e) => {
    const file = e.target.files[0]; if (!file) return;
    const img = new Image();
    img.onload = () => { cachedLogoCanvas = optimizeImageToCanvas(img, 200); scheduleDraw(); };
    img.src = URL.createObjectURL(file);
});

playAnimBtn.addEventListener('click', () => {
    if (isAnimating) return;
    isAnimating = true; playAnimBtn.disabled = true; recordVideoBtn.disabled = true;
    const startTime = performance.now();
    function step(now) {
        const elapsed = now - startTime;
        if (elapsed <= ANIM_DURATION_MS) {
            const prog = getAnimationProgress(elapsed);
            drawNotes(prog.boxProgress, prog.textProgress);
            animFrameId = requestAnimationFrame(step);
        } else {
            isAnimating = false; playAnimBtn.disabled = false; recordVideoBtn.disabled = false;
            drawNotes(1, 1);
        }
    }
    requestAnimationFrame(step);
});

recordVideoBtn.addEventListener('click', () => {
    if (!window.MediaRecorder) return alert('Usa o Chrome!');
    isAnimating = true; 
    recordVideoBtn.textContent = '🔴 A gravar...';
    const stream = canvas.captureStream(30);
    const chunks = [];
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' });
    
    recorder.ondataavailable = e => chunks.push(e.data);
    recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const link = document.createElement('a');
        link.download = podcastSelect.selectedOptions[0].dataset.pod+'_Notes.webm';
        link.href = URL.createObjectURL(blob); link.click();
        statusMsg.textContent = 'Vídeo descarregado!'; statusMsg.style.display = 'block';
        resetButtons(); drawNotes(1, 1);
    };
    
    recorder.start();
    const startTime = performance.now();
    function recordStep(now) {
        const elapsed = now - startTime;
        if (elapsed <= ANIM_DURATION_MS) {
            const prog = getAnimationProgress(now - startTime);
            drawNotes(prog.boxProgress, prog.textProgress);
            requestAnimationFrame(recordStep);
        } else {
            drawNotes(0, 1);
            requestAnimationFrame(() => recorder.stop());
        }
    }
    requestAnimationFrame(recordStep);
});

function resetButtons() {
    isAnimating = false; playAnimBtn.disabled = false; recordVideoBtn.disabled = false;
    recordVideoBtn.textContent = '🎥 Gravar Vídeo (.webm)';
}

downloadPngBtn.addEventListener('click', () => {
    canvas.toBlob(blob => {
        const link = document.createElement('a');
        link.download = 'GS_Note.png'; link.href = URL.createObjectURL(blob); link.click();
    }, 'image/png');
});

applyTheme('default');
scheduleDraw();

