// What one hears with one's own ears on foot (gfx/walk.js): steps, what whistles past, a blow, the bolt of one's own gun. Short sounds, worked out when they are
// needed; everything farther off belongs to the big sound (sfx/).
//
//   ear(name, {pan, gain, wait}) ─▶ LAYERS[name] ─▶ noise through a filter, or a falling tone
import { clamp } from './geo.js?v=15';

/** the sound's own settings (sfx/sfx.js): off there is off here */
export function volume() { const s = globalThis.bollwerkSfx?.status?.(); if (s) return s.muted || s.sound === false ? 0 : (s.volumes?.master ?? 0.65) * (s.volumes?.sound ?? 1); try { const l = JSON.parse(localStorage.getItem('bollwerk.sfx') || '{}'); return l.mute || l.soundOn === false ? 0 : (l.master ?? 0.65) * (l.sound ?? 1); } catch { return 0.65; } }

// a layer: [the filter, or a wave's name, from Hz, to Hz, how narrow, seconds to swell, seconds to fade, how loud, seconds later]
const LAYERS = {
  grass: [['bandpass', 1100, 520, 0.7, 0.012, 0.10, 0.16], ['lowpass', 190, 90, 0.5, 0.004, 0.07, 0.40]], stone: [['bandpass', 2300, 1500, 1.2, 0.002, 0.045, 0.22], ['lowpass', 260, 110, 0.6, 0.002, 0.06, 0.45]], water: [['bandpass', 900, 2600, 0.9, 0.03, 0.20, 0.24], ['lowpass', 300, 160, 0.5, 0.01, 0.12, 0.25]],
  land: [['lowpass', 320, 70, 0.6, 0.003, 0.16, 0.8], ['bandpass', 900, 400, 0.6, 0.005, 0.12, 0.2]],
  ball: [['highpass', 3200, 2400, 0.5, 0.001, 0.022, 0.55], ['bandpass', 4200, 900, 2.6, 0.012, 0.19, 0.7]], arrow: [['bandpass', 2300, 800, 3.2, 0.05, 0.17, 0.75]], light: [['sawtooth', 1500, 260, 0, 0.02, 0.15, 0.10]],
  struck: [['sine', 135, 42, 0, 0.002, 0.24, 0.95], ['lowpass', 900, 240, 0.6, 0.001, 0.10, 0.8]], ringing: [['sine', 3150, 3090, 0, 0.05, 2.2, 0.045]], heart: [['sine', 64, 40, 0, 0.008, 0.13, 0.55], ['sine', 58, 36, 0, 0.008, 0.15, 0.42, 0.23]],
  mark: [['sine', 1750, 1500, 0, 0.001, 0.05, 0.16], ['highpass', 5200, 5200, 0.5, 0.001, 0.014, 0.16]], head: [['sine', 2500, 2350, 0, 0.001, 0.11, 0.17], ['sine', 3750, 3600, 0, 0.001, 0.07, 0.08]],
  bang: [['highpass', 2600, 1800, 0.5, 0.001, 0.03, 0.40], ['lowpass', 3600, 240, 0.5, 0.001, 0.26, 0.55], ['sine', 120, 38, 0, 0.001, 0.20, 0.70]], string: [['triangle', 210, 128, 0, 0.001, 0.15, 0.30], ['bandpass', 1500, 700, 1.1, 0.002, 0.07, 0.25]], ray: [['sawtooth', 1500, 190, 0, 0.001, 0.15, 0.13], ['sine', 300, 70, 0, 0.001, 0.14, 0.35]],
  click: [['bandpass', 3300, 2700, 4, 0.001, 0.022, 0.50], ['sine', 950, 700, 0, 0.001, 0.02, 0.05]], ram: [['bandpass', 1500, 2100, 2.5, 0.05, 0.10, 0.20]],
};
/** what one hears of one's own weapon: at the shot, and [sound, seconds after it] while it is loaded */
export const OWN = { rifle: ['bang', ['click', 0.26], ['click', 0.40], ['click', 0.58], ['click', 0.68]], musket: ['bang', ['click', 0.5], ['ram', 1.05], ['ram', 1.4], ['ram', 1.75], ['click', 2.35]], crossbow: ['string', ['click', 0.7], ['click', 0.95], ['click', 1.2], ['click', 1.6]], bow: ['string'], spear: ['arrow'], blaster: ['ray'] };

let ctx = null, noise = null;
export function ear(name, { pan = 0, gain = 1, wait = 0 } = {}) {
  const loud = volume() * gain, C = globalThis.AudioContext || globalThis.webkitAudioContext; if (loud < 0.004 || !C || !LAYERS[name]) return;
  try { ctx ||= new C(); if (ctx.state === 'suspended') ctx.resume().catch(() => {}); } catch { return; }
  if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const side = ctx.createStereoPanner(); side.pan.value = clamp(pan, -1, 1) * 0.85; side.connect(ctx.destination); let left = LAYERS[name].length;
  for (const [sort, from, to, narrow, swell, fade, level, later = 0] of LAYERS[name]) {
    const t = ctx.currentTime + wait + later, end = t + swell + fade, bend = 0.94 + Math.random() * 0.12, tone = !sort.endsWith('pass'), src = tone ? ctx.createOscillator() : ctx.createBufferSource(), g = ctx.createGain(); let f = src.frequency;
    if (tone) { src.type = sort; src.connect(g); } else { const p = ctx.createBiquadFilter(); p.type = sort; p.Q.value = narrow; f = p.frequency; src.buffer = noise; src.loop = true; src.connect(p).connect(g); }
    f.setValueAtTime(from * bend, t); f.exponentialRampToValueAtTime(to * bend, end); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, level * loud), t + swell); g.gain.exponentialRampToValueAtTime(0.0001, end);
    g.connect(side); if (tone) src.start(t); else src.start(t, Math.random() * 0.9); src.stop(end + 0.02); src.onended = () => { g.disconnect(); if (!--left) side.disconnect(); };
  }
}
