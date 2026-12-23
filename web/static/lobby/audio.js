// Share the game's instruments and mix, without starting its simulation or director.
import { $t } from '/lang/t.js';
import { Engine } from '/sfx/engine.js?v=28';
import { waves, wheel } from '/sfx/level.js?v=1';
import { Tracks } from '/sfx/tracks.js?v=28';
/** out of sight, or the tutorial plays in a window over the page: picture and music rest */
const asleep = () => document.hidden || document.documentElement.classList.contains('tutored');

export function menuAudio(hero) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio || window.top !== window) return;
  // one mix for the title page and the game (sfx/sfx.js keeps and reads the same): all of it, the music in it, silence
  const key = 'bollwerk.sfx', old = 'bollwerk.menuAudio';
  function read(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } }
  const set = { v: 4, mute: false, master: .65, ui: .45, music: .3, musicOn: true, soundOn: true, ...read(key) }, before = read(old);
  if (before.music === false && before.ui === false) set.mute = true;
  const keep = () => { try { localStorage.setItem(key, JSON.stringify(set)); localStorage.removeItem(old); } catch { /* this visit only */ } };
  const loud = () => !set.mute && set.master > .005 && (set.musicOn || set.soundOn), plays = () => loud() && set.musicOn && set.music > .005;
  let context, engine, music, timer;
  function power() {
    if (!context) return;
    clearTimeout(timer);
    if (asleep() || !loud()) {
      context.suspend().catch(() => {});
      return;
    }
    if (context.state !== 'running') { engine.resting = false; context.resume().catch(() => {}); }
    if (plays() && !music.on) music.start();
    if (!plays() && music.on) music.stop();
    (function tick() {
      engine.sweep(); music.tick(); engine.rest(!music.on);
      timer = setTimeout(tick, engine.quiet && !music.busy ? 1000 : 250);
    })();
  }
  function build() {
    try {
      const ctx = new Audio({ latencyHint: 0.025 });
      engine = new Engine(ctx);
      music = new Tracks(engine, {map: 'menu'});  // its own short piece (sfx/works.js)
      engine.prepare();
      context = ctx; volumes();
    } catch { controls.hidden = true; }
  }
  // Built while nobody waits for it (it takes some 50 ms): the first press on the table must not stand still for it, and
  // be heard. It stays silent until a press allows it.
  if (!navigator.connection?.saveData) setTimeout(() => (window.requestIdleCallback || setTimeout)(() => { if (!context && !asleep() && loud()) build(); }),1200);
  function unlock() {
    if (asleep() || !loud()) return;
    if (!context) build();
    if (!context) return;
    if (context.state !== 'running' && !engine.resting || !timer) power();
  }
  const controls = document.createElement('div');
  controls.className = 'menu-audio';
  function volumes() { if (context) for (const bus of ['master','music','ui']) engine.volume(bus,bus === 'ui' && !set.soundOn ? 0 : bus === 'ui' ? set.ui * (set.sound ?? 1) : set[bus]); }
  // one sign: a press silences all of it, the next brings it back; the wheel over it makes all of it louder and quieter
  const box = document.createElement('div'), mute = document.createElement('button');
  box.className = 'sound'; mute.type = 'button'; mute.title = $t`Ton aus und an`; mute.setAttribute('aria-label',$t`Ton`);
  function show() {
    mute.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9H7L12 5V19L7 15H3Z"/>${waves(loud() ? set.master : 0,['M15 9.500Q17 12 15 14.500','M17.500 7Q21.500 12 17.500 17','M20 4.500Q26 12 20 19.500'])}</svg>`;
    mute.setAttribute('aria-pressed',String(loud()));
    box.classList.toggle('silent',!loud());
  }
  function changed() { show(); keep(); unlock(); volumes(); power(); }
  mute.onclick = () => { if (loud()) set.mute = true; else { set.mute = false; if (set.master <= .005) set.master = .65; if (!set.musicOn && !set.soundOn) set.musicOn = set.soundOn = true; } changed(); };
  wheel(mute,() => (loud() ? set.master : 0),v => { if (v > 0) { set.mute = false; set.master = v; if (!set.musicOn && !set.soundOn) set.musicOn = set.soundOn = true; } else set.mute = true; changed(); });
  box.append(mute); controls.append(box); show();
  hero.append(controls);
  document.addEventListener('pointerdown', e => {
    if (!controls.contains(e.target)) unlock();
  }, {passive:true});
  document.addEventListener('keydown', e => {
    if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !controls.contains(e.target)) unlock();
  });
  document.addEventListener('click', e => {
    if (!loud() || !engine || asleep()) return;
    const item = e.target.closest('button,a,canvas,select,label');
    if (!item) return;
    if (item.matches('.campaign')) return;                 // the table says itself what happened there
    const sound = item.matches('.pick,.room-tile') ? 'card'
      : item.matches('.commands .primary,.nr-actions .primary') ? 'phase' : 'click';
    engine.play(sound,{gain:.85});
  },true);
  document.addEventListener('change', e => {
    if (loud() && engine && e.target.matches('select')) engine.play('click');
  });
  // what falls on the table (fall.js)
  window.addEventListener('bollwerk:fall',e => {
    if (!loud() || !engine) return;
    const {what,gain} = e.detail;
    if (what === 'break') { engine.play('stone',{gain: .7*gain}); engine.play('collapse',{gain: .9*gain}); }
    else if (what === 'stone') engine.play('stone',{gain: .4*gain}); else engine.play(what === 'tip' ? 'place' : 'die',{gain: .8*gain});
  });
  // A film speaks: the music steps back, as it does in the game.
  window.addEventListener('bollwerk:narration', e => engine?.duck('music',e.detail?.state === 'start' ? .25 : 1,.4));
  document.addEventListener('visibilitychange',power);
  window.addEventListener('pagehide',() => {
    clearTimeout(timer);
    context?.suspend().catch(() => {});
  });
  window.addEventListener('pageshow',power);
}
