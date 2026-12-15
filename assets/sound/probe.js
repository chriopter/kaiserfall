// A sound sample for operator decisions: one call plays one sound of the game, with the same
// Engine and Director as the game, started by the click that asks for it.
//
//   probe('dice:B') ─▶ the sound `dice`, take B        probe('explosion') ─▶ that sound, middle size
//   probe('demo:Gefecht') ─▶ a whole scene (Gefecht, Blitz, Atomschlag: scenes.js DEMOS)
//   probe('music') ─▶ the music on, again: off          -> '' when it plays, else why not (German, for the page)
import { Engine } from './engine.js?v=24';
import { Director } from './director.js?v=24';
import { Music } from './music.js?v=23';
import { DEMOS, playDemo, makeHost, VOL } from './scenes.js?v=23';

let ctx = null, eng = null, dir = null, music = null;
const host = makeHost(() => ({ pan: 0.5, zoom: 0.3, off: false, bump: (o) => music && music.bump(o) }));
function boot() {
  if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }
  ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  eng = new Engine(ctx, { seed: (Math.random() * 1e9) | 0 }); eng.prepare();
  for (const k of Object.keys(VOL)) eng.volume(k, VOL[k]);
  dir = new Director(eng, host, { seed: (Math.random() * 1e9) | 0 });
  music = new Music(eng, { seed: (Math.random() * 1e9) | 0 });
  setInterval(() => { eng.sweep(); music.tick(); }, 250);
}
export function probe(spec) {
  const [name, arg] = String(spec).split(':');
  try {
    boot();
    if (name === 'music') { if (music.on) music.stop(); else music.start(); return ''; }
    if (name === 'demo') {
      if (!DEMOS.includes(arg)) return 'Diese Szene gibt es nicht.';
      dir.cancel(); eng.hush();
      playDemo(dir, host, arg, (sec, fn) => setTimeout(() => { try { fn(undefined); } catch { /* a sound less */ } }, sec * 1000));
      return '';
    }
    eng.takes = {}; eng.last = {};
    eng.play(name, { size: 0.5, ...(name === 'dice' ? { result: 'win' } : {}), ...(arg ? { take: arg } : {}) });
    return eng.stats.errors ? 'Der Klang ließ sich nicht abspielen.' : '';
  } catch (e) { return 'Kein Ton verfügbar: ' + (e && e.message || e); }
}
/** the music plays (for a toggle's label) */
export const musicOn = () => !!(music && music.on);
