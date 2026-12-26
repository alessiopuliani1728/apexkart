import * as THREE from 'three';
import type { TrackControlPoint } from '../data/tracks';

const portraitUrlCache = new Map<string, string>();
const faceTextureCache = new Map<string, THREE.CanvasTexture>();

function drawFaceOnCanvas(ctx: CanvasRenderingContext2D, charId: string, size: number, is3DTexture: boolean): void {
  const s = size / 128;
  ctx.save();
  ctx.scale(s, s);

  // Base skin / head background
  const bgMap: Record<string, string> = {
    volt: '#fcd34d', // warm peach-gold skin
    pip: '#fde047',  // bright sunny yellow fur/skin
    kora: '#fdba74', // sporty tan skin
    nyx: '#312e81',  // shadowy cyber hood face
    rex: '#fb923c',  // orange dino-brawler scales
    bram: '#fed7aa', // rugged veteran skin
  };
  ctx.fillStyle = bgMap[charId] ?? '#fcd34d';
  ctx.fillRect(0, 0, 128, 128);

  if (!is3DTexture) {
    // Portrait circular backdrop aura
    const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 64);
    const auraMap: Record<string, [string, string]> = {
      volt: ['#ef4444', '#7f1d1d'],
      pip: ['#06b6d4', '#164e63'],
      kora: ['#22c55e', '#14532d'],
      nyx: ['#a855f7', '#3b0764'],
      rex: ['#f97316', '#7c2d12'],
      bram: ['#3b82f6', '#1e3a8a'],
    };
    const [c0, c1] = auraMap[charId] ?? ['#38bdf8', '#0f172a'];
    grad.addColorStop(0, c0);
    grad.addColorStop(1, c1);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    // Head silhouette inside portrait
    ctx.fillStyle = bgMap[charId] ?? '#fcd34d';
    ctx.beginPath();
    ctx.arc(64, 70, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();
  }

  // Character-specific hair / helmet / hat top in 2D portrait & 3D face forehead
  if (charId === 'volt') {
    // Red/white racing cap + lightning cheek marks
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.arc(64, 54, 41, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(26, 44, 76, 10);
    // Goggles resting on forehead
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(32, 34, 28, 14);
    ctx.fillRect(68, 34, 28, 14);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(35, 37, 22, 8);
    ctx.fillRect(71, 37, 22, 8);
    // Eyes: confident determined eyes
    drawEyes(ctx, '#0f172a', '#ffffff', -0.14);
    // Lightning cheek bolt
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(32, 80);
    ctx.lineTo(39, 83);
    ctx.lineTo(35, 89);
    ctx.stroke();
    // Confident wide grin
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(64, 84, 15, 0.1, Math.PI - 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (charId === 'pip') {
    // Cute cyan pilot cap + big round cheerful eyes + rosy cheeks
    if (!is3DTexture) {
      // Cute pointed ears in portrait
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(28, 52);
      ctx.lineTo(14, 20);
      ctx.lineTo(44, 36);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(100, 52);
      ctx.lineTo(114, 20);
      ctx.lineTo(84, 36);
      ctx.fill();
    }
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(26, 36, 76, 14);
    // Big sparkling eyes
    for (const ex of [46, 82]) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(ex, 67, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 3, 63, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + 3, 70, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Rosy cheeks
    ctx.fillStyle = 'rgba(244, 63, 94, 0.55)';
    ctx.beginPath();
    ctx.arc(33, 80, 6.5, 0, Math.PI * 2);
    ctx.arc(95, 80, 6.5, 0, Math.PI * 2);
    ctx.fill();
    // Happy cat-like smile
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(64, 83, 10, 0, Math.PI);
    ctx.fill();
  } else if (charId === 'kora') {
    // Lime sporty headband + emerald eyes + confident smirk
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.arc(64, 52, 41, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#a3e635';
    ctx.fillRect(24, 43, 80, 11);
    // Diamond emblem on headband
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(64, 41);
    ctx.lineTo(71, 48.5);
    ctx.lineTo(64, 56);
    ctx.lineTo(57, 48.5);
    ctx.closePath();
    ctx.fill();
    drawEyes(ctx, '#15803d', '#ffffff', -0.08);
    // Sporty smirk + nose bandage
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(56, 73, 16, 5);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(66, 84, 12, 0.15, Math.PI * 0.8);
    ctx.stroke();
  } else if (charId === 'nyx') {
    // Mysterious cyber-ninja hood + glowing neon magenta/cyan eyes + face mask
    ctx.fillStyle = '#581c87';
    ctx.beginPath();
    ctx.arc(64, 56, 42, Math.PI, 0);
    ctx.fill();
    // Lower cyber mask
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(28, 76, 72, 34);
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(32, 82);
    ctx.lineTo(52, 88);
    ctx.lineTo(76, 88);
    ctx.lineTo(96, 82);
    ctx.stroke();
    // Glowing neon cyber eyes
    ctx.shadowColor = '#e879f9';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#f0abfc';
    ctx.beginPath();
    ctx.moveTo(34, 62);
    ctx.lineTo(56, 66);
    ctx.lineTo(52, 73);
    ctx.lineTo(36, 70);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(94, 62);
    ctx.lineTo(72, 66);
    ctx.lineTo(76, 73);
    ctx.lineTo(92, 70);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (charId === 'rex') {
    // Heavy Dino-Brawler: spiked dark brow, fierce yellow reptile eyes, fang grin!
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(24, 34, 80, 17);
    // Orange horns/spikes
    ctx.fillStyle = '#facc15';
    for (const hx of [40, 64, 88]) {
      ctx.beginPath();
      ctx.moveTo(hx - 7, 36);
      ctx.lineTo(hx, 18);
      ctx.lineTo(hx + 7, 36);
      ctx.fill();
    }
    drawEyes(ctx, '#eab308', '#0f172a', -0.25, true);
    // Big toothy fang grin
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(38, 84, 52, 16);
    ctx.fillStyle = '#ffffff';
    for (const tx of [43, 57, 71, 83]) {
      ctx.beginPath();
      ctx.moveTo(tx - 4, 84);
      ctx.lineTo(tx, 95);
      ctx.lineTo(tx + 4, 84);
      ctx.fill();
    }
  } else {
    // Bram: Steel-blue & gold Viking racer helm + thick golden beard & eyebrows
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.arc(64, 54, 42, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#eab308';
    ctx.fillRect(24, 46, 80, 9);
    ctx.fillRect(60, 22, 8, 32); // nasal/crest bar
    drawEyes(ctx, '#1e3a8a', '#ffffff', -0.18);
    // Thick golden eyebrows
    ctx.fillStyle = '#eab308';
    ctx.fillRect(35, 54, 22, 6);
    ctx.fillRect(71, 54, 22, 6);
    // Mighty golden mustache & beard
    ctx.fillStyle = '#ca8a04';
    ctx.beginPath();
    ctx.arc(64, 92, 26, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(51, 84, 15, 7, -0.2, 0, Math.PI * 2);
    ctx.ellipse(77, 84, 15, 7, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawEyes(
  ctx: CanvasRenderingContext2D,
  irisColor: string,
  pupilHighlight: string,
  browTilt: number,
  slitPupil = false,
): void {
  for (const side of [-1, 1]) {
    const ex = 64 + side * 18;
    const ey = 67;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 9.5, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = irisColor;
    ctx.beginPath();
    ctx.arc(ex, ey, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    if (slitPupil) {
      ctx.fillRect(ex - 1.5, ey - 5, 3, 10);
    } else {
      ctx.beginPath();
      ctx.arc(ex, ey, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pupilHighlight;
      ctx.beginPath();
      ctx.arc(ex - 1.8, ey - 2, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Expressive eyebrow
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(ex - 9, ey - 10 + side * browTilt * 14);
    ctx.lineTo(ex + 9, ey - 10 - side * browTilt * 14);
    ctx.stroke();
  }
}

export function getCharacterPortraitUrl(charId: string): string {
  const cached = portraitUrlCache.get(charId);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  drawFaceOnCanvas(ctx, charId, 128, false);
  const url = canvas.toDataURL('image/png');
  portraitUrlCache.set(charId, url);
  return url;
}

export function getCharacterFaceTexture(charId: string): THREE.CanvasTexture {
  const cached = faceTextureCache.get(charId);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  drawFaceOnCanvas(ctx, charId, 128, true);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  faceTextureCache.set(charId, tex);
  return tex;
}

/**
 * Generates an inline SVG mini-preview of a track's 2D layout for Track Selection cards.
 */
export function buildTrackPreviewSvg(points: TrackControlPoint[], strokeHex: string): string {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  const pad = 10;
  const w = 96;
  const h = 64;
  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const sc = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
  const ox = pad + (w - pad * 2 - spanX * sc) * 0.5;
  const oy = pad + (h - pad * 2 - spanZ * sc) * 0.5;

  const coords = points.map((p) => `${(ox + (p.x - minX) * sc).toFixed(1)},${(oy + (p.z - minZ) * sc).toFixed(1)}`);
  const d = `M ${coords.join(' L ')} Z`;
  const [sx, sy] = coords[0].split(',');
  return `<svg class="track-mini-svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <path d="${d}" fill="none" stroke="rgba(15,23,42,0.75)" stroke-width="6.5" stroke-linejoin="round"/>
    <path d="${d}" fill="none" stroke="${strokeHex}" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="${sx}" cy="${sy}" r="3.8" fill="#facc15" stroke="#0f172a" stroke-width="1.2"/>
  </svg>`;
}
