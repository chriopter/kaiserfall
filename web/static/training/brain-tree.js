// brain-tree.js -- what a player weighs in one decision, as small boards: each what that choice would bring, under it how the net values it. The worse
// half falls, then the next, one is left and flies to its land on the table. All of it is what the net really said (brain.js treeOf); nothing is played on
//
//   tree.stage({list: [{id, name, long (with the attacker's land, where there is room), land, from, n, bar, stays, best, pick}], owner, me, last}, time) ─▶ the tiles take their places
//   tree.draw(g, time, calm, focus); tree.tiles: for the pointer {x, y, w, h}
//     land: where it happens (−1: nowhere, to stop), from: the attacker's land, n: the armies it brings (0: the land changes hands),
//     bar: 0 … 1; best: what the net likes most; pick: what he takes, not always the same
import { clamp, ease, curve, WARM, IVORY, BRASS, rgba, glow, trace, spot, flatOf, drawFlat, colorOf } from '/training/brain-draw.js?v=3';

const GROW = 360, EACH = 55, JUDGE = 380, FALL = 460, REST = 480, FLY = 700;
/** until it is judged: the boards come, each choice appears, a look at them */
const until = (n, last) => (last ? GROW : GROW + 420 + EACH * n);
/** how long a stage with n boards stands */
export const stageTime = (n, last) => until(n, last) + JUDGE + (last ? REST + FLY : FALL);
export function makeTree(map, table, W, top, low, narrow, dpr, team) {
  const flat = flatOf(map), ratio = flat.H / flat.W, tiles = new Map(), root = { x: table.box.x + table.box.w / 2, y: table.box.y + 6 }, plain = document.createElement('canvas'), pg = plain.getContext('2d');
  let now = null, began = 0, size = 0;
  /** the tiles of a stage: rows of equal boards in the middle, as many in a row as make them largest */
  const places = n => {
    const gap = narrow ? 7 : 14, foot = narrow ? 20 : 27, room = low - top, most = narrow ? W * .5 : 330;
    const wide = per => { const rows = Math.ceil(n / per); return Math.min((W * .94 - gap * (per - 1)) / per, ((room - (rows - 1) * gap) / rows - foot) / ratio, most); };
    let per = n; for (let k = n; k > 0; k--) if (wide(k) > wide(per) + 1) per = k;
    const rows = Math.ceil(n / per), w = wide(per), h = w * ratio, all = rows * (h + foot) + (rows - 1) * gap;
    return Array.from({ length: n }, (_, i) => { const r = Math.floor(i / per), m = Math.min(per, n - r * per); return { x: W / 2 + (i % per - (m - 1) / 2) * (w + gap), y: top + (room - all) / 2 + r * (h + foot + gap) + h / 2, w }; });
  };
  /** the board as it stands, once for all tiles */
  function ground(w) {
    const px = Math.round(w * dpr); if (px === size) return;
    size = px; plain.width = px; plain.height = Math.round(px * ratio); drawFlat(pg, flat, now.owner, now.me, team, px);
  }
  return {
    tiles: [],
    clear() { tiles.clear(); this.tiles = []; now = null; },
    stage(s, time) {
      const first = !now || s.first; if (first) tiles.clear();
      now = s; began = time; size = 0;
      const at = places(s.list.length), was = new Map(tiles), order = first ? s.list : [...s.list].sort((a, b) => was.get(a.id).slot - was.get(b.id).slot); tiles.clear();
      order.forEach((t, i) => { const old = was.get(t.id); tiles.set(t.id, { ...t, from3: old ? { x: old.x, y: old.y, w: old.w } : { ...(t.land >= 0 ? table.lands[t.land] : root), w: 4 }, to: at[i], slot: i, shown: old ? 1 : 0, x: at[i].x, y: at[i].y, w: at[i].w }); });
      this.tiles = [...tiles.values()];
    },
    /** calm: no motion, the stage's end at once */
    draw(g, time, calm, focus) {
      if (!now) return;
      const u = calm ? 1e9 : time - began, grow = ease(clamp(u / GROW)), n = now.list.length, hold = until(n, now.last), judge = ease(clamp((u - hold) / JUDGE)), fall = calm ? 0 : ease(clamp((u - hold - JUDGE) / FALL)), fly = calm || !now.last ? 0 : ease(clamp((u - hold - JUDGE - REST) / FLY));
      ground(Math.max(...this.tiles.map(t => t.to.w)));
      const look = this.tiles.map(t => {
        const gone = !t.stays, a = t.from3, b = t.to; t.x = a.x + (b.x - a.x) * grow; t.y = a.y + (b.y - a.y) * grow; t.w = a.w + (b.w - a.w) * grow;
        if (fly && t.pick && t.land >= 0) { const l = table.lands[t.land]; t.x += (l.x - t.x) * fly; t.y += (l.y - t.y) * fly - Math.sin(fly * Math.PI) * 18; t.w *= 1 - .86 * fly; }
        t.h = t.w * ratio; t.r = t.h / 2;
        // a choice comes to life a little after its board: first the world as it is, then what would be
        const then = t.shown || calm ? 1 : ease(clamp((u - GROW - 70 - EACH * t.slot) / 260));
        return { t, gone, then, y: t.y + (gone ? fall * 40 : 0), a: Math.min(1, grow * 1.6) * (gone ? (1 - .5 * judge) * (1 - fall) : t.pick || !fly ? 1 : 1 - fly) * (fly && t.pick ? clamp((1 - fly) * 5) : 1) * (focus && focus !== t ? .4 : 1) };
      });
      // from the land it is about to its board
      g.globalCompositeOperation = 'lighter';
      for (const { t, gone, a } of look) {
        if (t.land < 0 || fly) continue;
        const l = table.lands[t.land], p = curve(l, { x: t.x, y: t.y + t.h / 2 + (narrow ? 8 : 24) }, .62), c = !gone && judge > .5 ? WARM : IVORY;
        g.strokeStyle = rgba(c, (.1 + (gone ? 0 : .25 * judge) + (focus === t ? .4 : 0)) * a); g.lineWidth = 1 + (gone ? 0 : judge); g.beginPath(); trace(g, p); g.stroke();
        if (!calm && !gone) { const q = (u / 1100 + t.slot * .13) % 1, [x, y] = spot(p, q), r = narrow ? 5 : 8; g.globalAlpha = .55 * a * Math.min(1, q * 6, (1 - q) * 6); g.drawImage(glow(c), x - r, y - r, 2 * r, 2 * r); g.globalAlpha = 1; }
      }
      g.globalCompositeOperation = 'source-over';
      for (const { t, gone, then, y, a } of look) {
        if (a <= .01) continue;
        const w = t.w, h = t.h, x0 = t.x - w / 2, y0 = y - h / 2, k = w / flat.W, win = now.last && t.pick ? judge : 0, shine = now.last && t.best ? judge : 0;
        g.globalAlpha = a;
        if (shine) { g.shadowColor = rgba(WARM, .9 * shine); g.shadowBlur = 24; } else if (win) { g.shadowColor = rgba(IVORY, .7 * win); g.shadowBlur = 16; }
        g.fillStyle = '#12222e'; g.fillRect(x0 - 2, y0 - 2, w + 4, h + 4); g.shadowBlur = 0; g.shadowColor = 'transparent';
        g.drawImage(plain, x0, y0, w, h);
        if (t.land >= 0 && then > 0) {
          const l = flat.at[t.land], f = t.from >= 0 && flat.at[t.from];
          g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip(); g.translate(x0, y0); g.scale(k, k); g.globalAlpha = a * then;
          g.fillStyle = t.n ? '#ffe2b0' : colorOf(now.me, now.me); g.fill(flat.lands[t.land]); if (!t.n) { g.globalAlpha = a * (then < 1 ? .9 * (1 - then) + .28 : .28); g.fillStyle = '#fff3d6'; g.fill(flat.lands[t.land]); }
          g.globalAlpha = a * then; if (f && Math.abs(f[0] - l[0]) < flat.W / 2) { g.strokeStyle = '#fff3d6'; g.lineWidth = 2.2 / k * Math.min(1, w / 130); g.lineCap = 'round'; g.beginPath(); g.moveTo(...f); g.lineTo(f[0] + (l[0] - f[0]) * then, f[1] + (l[1] - f[1]) * then); g.stroke(); }
          g.restore(); g.globalAlpha = a;
          if (t.n && w > 60) { const px = clamp(w * .085, 10, 17), x = x0 + l[0] * k, yy = clamp(y0 + l[1] * k - px, y0 + px * .7, y0 + h); g.font = '700 ' + px + 'px Barlow, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = 'rgba(10,16,22,' + .9 * then + ')'; g.strokeText('+' + t.n, x, yy); g.fillStyle = rgba(IVORY, then); g.fillText('+' + t.n, x, yy); }
        }
        const good = t.stays && judge > .5;
        g.lineWidth = win || shine ? 2 : 1; g.strokeStyle = rgba(win && !shine ? IVORY : good ? WARM : BRASS, gone ? .75 - .3 * judge : .75 + .25 * judge); g.strokeRect(x0 - 1.5, y0 - 1.5, w + 3, h + 3);
        if (fly && t.pick) { g.globalAlpha = 1; continue; }
        // how the net values it
        const by = y + h / 2 + (narrow ? 4 : 6), high = narrow ? 2 : 3; g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(x0, by, w, high); g.fillStyle = rgba(gone && judge > .5 ? BRASS : WARM, 1); g.fillRect(x0, by, w * t.bar * (t.shown ? 1 : then), high);
        const px = narrow ? 10.5 : w > 190 ? 14 : 12.5; g.fillStyle = '#e9dcc0'; g.font = px + 'px Barlow, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top'; let s = t.long && g.measureText(t.long).width <= w ? t.long : t.name; while (s.length > 4 && g.measureText(s).width > w) s = s.slice(0, -2).trimEnd() + '…'; g.fillText(s, t.x, by + high + 3);
        g.globalAlpha = 1;
      }
    },
  };
}
