// Project each garrison once. Pack the visible signs in CSS pixels, not world
// units: their size never depends on screen resolution or perspective.
import { Vector3 } from '../vendor/three.module.min.js';

const anchor = new Vector3();
const _s = new Vector3();
/** the signs and the towns' names on a canvas of their own over the board, in the screen's full resolution however coarse the board is drawn: g has the
 *  window's measures; names: sprites of the board. Only what the camera shows (layer 1) */
export function drawSigns(g, board, names, camera, width, height) {
  g.clearRect(0, 0, width, height); g.imageSmoothingQuality = 'high';
  if (!camera.layers.isEnabled(1)) return;
  for (const s of names) {
    const depth = -_s.copy(s.position).applyMatrix4(camera.matrixWorldInverse).z, img = s.material.map?.image; if (depth <= camera.near || !img) continue;
    _s.copy(s.position).project(camera); if (Math.abs(_s.x) > 1.2 || Math.abs(_s.y) > 1.2) continue;
    const h = Math.min(50, s.scale.y * height * camera.projectionMatrix.elements[5] / (2 * depth)), w = h * img.width / img.height;
    if (h < 15) continue;                                // too small to be read: nearer it comes
    const x = (_s.x + 1) / 2 * width; let y = (1 - _s.y) / 2 * height;
    for (const b of board.terr) if (b.label.visible && b.rect && Math.abs(b.rect.x - x) < (b.rect.w + w * .7) / 2 && Math.abs(b.rect.y - y) < (b.rect.h + h * .6) / 2) y = b.rect.y + b.rect.h / 2 + h * .36;      // never under a sign: below it
    g.globalAlpha = s.material.opacity; g.drawImage(img, x - w / 2, y - h / 2, w, h);
  }
  for (let i = board.terr.length - 1; i >= 0; i--) {
    const b = board.terr[i], img = b.label.material.map?.image; if (!b.label.visible || !b.rect || !img) continue;
    const h = b.rect.h / .6, w = h * (b.labelAspect || 1);
    g.globalAlpha = b.label.material.opacity; g.drawImage(img, b.rect.x - w / 2, b.rect.y - h / 2, w, h);
    if (b.edge !== null && b.edge !== undefined) { const r = b.rect.w / 2 + 11; g.save(); g.translate(b.rect.x + Math.cos(b.edge) * r, b.rect.y + Math.sin(b.edge) * (b.rect.h / 2 + 11)); g.rotate(b.edge); g.beginPath(); g.moveTo(8, 0); g.lineTo(-4, -6); g.lineTo(-4, 6); g.closePath(); g.fillStyle = '#f2ead2'; g.strokeStyle = '#08121e'; g.lineWidth = 3; g.stroke(); g.fill(); g.restore(); }
  }
  g.globalAlpha = 1;
}
export function placeLabels(board, state, camera, selected, hover, targets, width, height, top = 0, bottom = 0) {
  const active = [], placed = [];
  camera.updateMatrixWorld();
  for (let i = 0; i < board.terr.length; i++) {
    const b = board.terr[i], t = state.terr[i];
    b.label.visible = false;
    anchor.set(t.x, b.y + 1.65 * board.S * (board.camp ?? 1), t.z).project(camera);
    b.edge = null; const out = Math.abs(anchor.z) > 1 || Math.abs(anchor.x) > 1 || Math.abs(anchor.y) > 1, home = board.camp < 1 && i === board.home;
    if (home && (out || (1 - anchor.y) * height / 2 < top + 18 || (1 - anchor.y) * height / 2 > height - bottom)) {      // below the board: the land's own sign stays, at the edge, and points to its camp
      _s.set(t.x, b.y, t.z).applyMatrix4(camera.matrixWorldInverse); const back = _s.z > 0, dx = out ? (back ? -1 : 1) * anchor.x : anchor.x, dy = out ? (back ? -1 : 1) * anchor.y : anchor.y, w = width / 2 - 40, h = (height - top - bottom) / 2 - 40, k = Math.min(w / Math.max(1e-6, Math.abs(dx * width / 2)), h / Math.max(1e-6, Math.abs(dy * height / 2)), back ? 1e9 : 1);
      b.ax = width / 2 + dx * width / 2 * k; b.ay = (top + height - bottom) / 2 - dy * height / 2 * k; b.edge = Math.atan2(-dy * height, dx * width); b.z = 0.5; b.priority = 5; active.push(b); continue;
    }
    if (out) continue;
    if (board.camp < 0.5 && i !== selected && !home && Math.hypot(t.x - camera.position.x, t.z - camera.position.z) > 3 * board.reach) continue;      // far below the board only the camp one stands at
    b.ax = (anchor.x + 1) * width / 2;
    b.ay = (1 - anchor.y) * height / 2;
    if (b.ay < top - 8 || b.ay > height - bottom + 24) continue;
    b.z = anchor.z;
    b.priority = i === selected ? 4 : i === hover ? 3 : targets.has(i) ? 2 : 1;
    active.push(b);
  }
  active.sort((a, b) => b.priority - a.priority);
  const base = width < 720 ? 29 : 36;
  for (const b of active) {
    // Prefer a full-size sign right above the banner, then a smaller one.
    // In a dense overview defer the least important signs until hover/zoom.
    search: for (const size of [base, 25]) {
      const aspect = b.labelAspect || 1;
      const w = size * (aspect - .15), h = size * .6;
      for (const dx of [0, -.38, .38, -.7, .7]) {
        const x = Math.max(w / 2, Math.min(width - w / 2, b.ax + dx * w));
        const y = Math.max(top + h / 2 + 3, Math.min(height - bottom - h / 2 - 3, b.ay - h / 2 - 2));
        if (placed.some(p => Math.abs(p.x - x) < (w + p.w) / 2 + 2 && Math.abs(p.y - y) < (h + p.h) / 2 + 2)) continue;
        placed.push(b.rect = { x, y, w, h });
        const sprite = b.label;
        sprite.position.set(2 * x / width - 1, 1 - 2 * y / height, b.z).unproject(camera);
        const depth = -anchor.copy(sprite.position).applyMatrix4(camera.matrixWorldInverse).z;
        const scale = 2 * size * depth / (height * camera.projectionMatrix.elements[5]);
        sprite.scale.set(scale * aspect, scale, 1);
        sprite.visible = true;
        break search;
      }
    }
  }
}
