export interface InviteCardCanvasOptions {
  roomId: string;
  gameTitle: string;
  gameIcon: string;
  roomName: string;
  hostName: string;
  hostAvatar?: string;
  stake?: number;
  lang?: 'ar' | 'en';
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    const timer = setTimeout(() => resolve(null), 2500);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

export async function generateInviteCardBlob(opts: InviteCardCanvasOptions): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  const {
    roomId,
    gameTitle,
    gameIcon,
    roomName,
    hostName,
    hostAvatar,
    stake = 50,
    lang = 'ar',
  } = opts;

  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const bgGrad = ctx.createLinearGradient(0, 0, 1200, 630);
  bgGrad.addColorStop(0, '#040b1c');
  bgGrad.addColorStop(0.5, '#0b1936');
  bgGrad.addColorStop(1, '#1a0f2e');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1200, 630);

  const amberOrb = ctx.createRadialGradient(1050, 90, 20, 1050, 90, 260);
  amberOrb.addColorStop(0, 'rgba(245, 158, 11, 0.25)');
  amberOrb.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = amberOrb;
  ctx.fillRect(0, 0, 1200, 630);

  const cyanOrb = ctx.createRadialGradient(140, 540, 20, 140, 540, 260);
  cyanOrb.addColorStop(0, 'rgba(34, 211, 238, 0.22)');
  cyanOrb.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = cyanOrb;
  ctx.fillRect(0, 0, 1200, 630);

  drawRoundedRect(ctx, 28, 28, 1144, 574, 34);
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  drawRoundedRect(ctx, 64, 58, 370, 56, 28);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fcd34d';
  ctx.font = 'bold 26px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(`${gameIcon}  ${gameTitle}`, 90, 86);

  drawRoundedRect(ctx, 930, 58, 206, 56, 28);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#6ee7b7';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`🪙 ${stake}`, 1033, 86);

  drawRoundedRect(ctx, 64, 150, 1072, 310, 32);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const cx = 200;
  const cy = 305;
  const r = 82;
  const ringGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  ringGrad.addColorStop(0, '#fbbf24');
  ringGrad.addColorStop(1, '#22d3ee');
  ctx.beginPath();
  ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
  ctx.fillStyle = ringGrad;
  ctx.fill();

  const avatarImg = hostAvatar ? await loadImage(hostAvatar) : null;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  if (avatarImg) {
    ctx.drawImage(avatarImg, cx - r, cy - r, r * 2, r * 2);
  } else {
    const initGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    initGrad.addColorStop(0, '#f59e0b');
    initGrad.addColorStop(1, '#ea580c');
    ctx.fillStyle = initGrad;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 68px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((hostName || 'P').charAt(0).toUpperCase(), cx, cy + 4);
  }
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(
    lang === 'ar' ? '👑 دعوة لعب خاصة • PRIVATE INVITE' : '👑 PRIVATE TABLE INVITE',
    320,
    240
  );

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 50px sans-serif';
  ctx.fillText(hostName.slice(0, 24), 320, 308);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 28px sans-serif';
  ctx.fillText(
    lang === 'ar' ? `يدعوك للانضمام إلى: ${roomName.slice(0, 28)}` : `Invites you to: ${roomName.slice(0, 28)}`,
    320,
    365
  );

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(
    lang === 'ar' ? 'MYTHIC GAMES PORTAL • منصة ألعاب الممالك' : 'MYTHIC GAMES PORTAL',
    320,
    414
  );

  drawRoundedRect(ctx, 64, 494, 440, 74, 20);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 22px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('ROOM CODE:', 94, 531);

  ctx.fillStyle = '#22d3ee';
  ctx.font = 'bold 34px monospace';
  ctx.fillText(roomId.toUpperCase(), 265, 531);

  drawRoundedRect(ctx, 796, 494, 340, 74, 22);
  const ctaGrad = ctx.createLinearGradient(796, 494, 1136, 568);
  ctaGrad.addColorStop(0, '#10b981');
  ctaGrad.addColorStop(1, '#06b6d4');
  ctx.fillStyle = ctaGrad;
  ctx.fill();

  ctx.fillStyle = '#020617';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(lang === 'ar' ? '🚀 انضم الآن • JOIN' : '🚀 JOIN NOW', 966, 531);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}
