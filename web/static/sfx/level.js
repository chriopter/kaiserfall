// level.js -- a sign that shows how loud it is and is turned by the wheel: the game's two (sfx.js) and the title page's one (lobby/audio.js)
//
//   waves(v, paths)          one arc after the other lights up from 0 to 1, what is still dark stays faintly there
//   wheel(el, read, write)   a notch over `el`: a twentieth louder or quieter ─▶ write(0 to 1); the per cent stand below it for a moment (level.css)
export const waves = (v, paths) => paths.map((d, i) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity="${(0.2 + 0.8 * Math.min(1, Math.max(0, v * paths.length - i))).toFixed(2)}"/>`).join('');
let sign = null, gone = 0;
/** the per cent under the sign, over everything: the bar it stands in cuts off what hangs out of it */
function tell(el, v) {
  if (!sign) { sign = document.createElement('div'); sign.className = 'loudness'; sign.setAttribute('role', 'status'); const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = new URL('./level.css?v=1', import.meta.url).href; document.head.append(css); }
  const r = el.getBoundingClientRect(); sign.textContent = Math.round(v * 100) + ' %'; Object.assign(sign.style, { left: r.left + r.width / 2 + 'px', top: r.bottom + 5 + 'px' });
  document.body.append(sign); clearTimeout(gone); gone = setTimeout(() => sign.remove(), 1100);
}
export function wheel(el, read, write) {
  let sum = 0;
  el.addEventListener('wheel', e => {
    if (e.ctrlKey) return;
    e.preventDefault(); e.stopPropagation();
    // a mouse sends whole notches, a touchpad many small steps: these are gathered
    const d = e.deltaMode ? e.deltaY * 40 : e.deltaY; if (d * sum < 0) sum = 0;
    sum += d; if (Math.abs(sum) < 40) return;
    const v = Math.min(1, Math.max(0, Math.round(read() * 20 - Math.sign(sum)) / 20)); sum = 0;
    write(v); tell(el, v);
  }, { passive: false });
}
