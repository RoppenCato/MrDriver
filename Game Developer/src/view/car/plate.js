// A Swedish number plate as a texture: white with black letters, the blue EU band with an S on the left. The text is
// the car's own (step 9 lets the player choose it). Null without a DOM.
import * as THREE from 'three';

const cache = new Map();

export function plateTexture(text) {
  if (typeof document === 'undefined') return null;
  const t = String(text || '').toUpperCase().slice(0, 7);
  if (cache.has(t)) return cache.get(t);
  const W = 256;
  const H = 56;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f6f6f2';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, W - 3, H - 3);
  ctx.fillStyle = '#1f4fbf';
  ctx.fillRect(3, 3, 30, H - 6);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('S', 18, H - 12);
  ctx.fillStyle = '#111';
  ctx.font = 'bold 38px "Arial Narrow", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(t, (W + 33) / 2, H / 2 + 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(t, tex);
  return tex;
}
