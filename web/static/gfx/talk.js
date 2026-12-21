// A word with a soldier: he turns round, asks in his own tongue whether one will play, and one answers as in the old adventures: lines to click, or 1 and 2.
//
//   open(hit) ─▶ ask (words.js) ─▶ "Ja, gern." ─▶ host.play(him): he fetches the table (gfx/table.js)
//                               └▶ "Nein, danke." ─▶ a dry word, he goes back to his place
//   say(body, line) ─▶ the bubble over his head: what he says, below it what it means ─▶ Voice: the recording, from where he stands, if there is one
//   scold(body): whoever was thrown and has got up says something about it
//
// === voice ===  === talk ===
import * as THREE from '../vendor/three.module.min.js';
import { $t } from '../lang/t.js';
import { clamp } from './geo.js?v=15';
import { CODE, RTL, line, tongue } from './words.js';

// === voice ===
/** the recordings (gfx/voice): asked for only down here, played from his side, the farther off the quieter; loud(): how loud it is just now, 0 .. 1 */
class Voice {
  constructor() { this.made = new Map(); this.index = null; this.level = 0; }
  async _index() { return this.index ||= fetch(new URL('./voice/index.json', import.meta.url)).then(r => (r.ok ? r.json() : {})).catch(() => ({})); }
  /** the sound's own settings (sfx/sfx.js): off there is off here */
  get volume() { const s = globalThis.bollwerkSfx?.status?.(); if (s) return s.muted || s.sound === false ? 0 : s.volumes?.master ?? 0.65; try { const l = JSON.parse(localStorage.getItem('bollwerk.sfx') || '{}'); return l.mute || l.soundOn === false ? 0 : l.master ?? 0.65; } catch { return 0.65; } }
  async _load(t, id) { const key = t + '/' + id; if (!this.made.has(key)) this.made.set(key, this._index().then(async ix => { const v = ix[t]?.[id]; if (!v) return null; const r = await fetch(new URL(`./voice/${key}.mp3?v=${v}`, import.meta.url)); return r.ok ? this.ctx.decodeAudioData(await r.arrayBuffer()) : null; }).catch(() => null)); return this.made.get(key); }
  /** -> seconds it lasts; 0: nothing to be heard. place(): [side -1 .. 1, how near 0 .. 1], asked again while it plays */
  async play(t, id, place) {
    const volume = this.volume, C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!volume || !C) return 0; try { this.ctx ||= new C(); if (this.ctx.state === 'suspended') await this.ctx.resume(); } catch { return 0; }
    const sound = await this._load(t, id); if (!sound) return 0; this.hush(); const { ctx } = this, src = ctx.createBufferSource(), gain = ctx.createGain(), pan = ctx.createStereoPanner(), ear = ctx.createAnalyser(); ear.fftSize = 512; src.buffer = sound; src.connect(ear).connect(gain).connect(pan).connect(ctx.destination); const set = () => { const [side, near] = place(); pan.pan.value = clamp(side, -1, 1) * 0.8; gain.gain.value = volume * near; }; set(); src.start();
    dispatchEvent(new CustomEvent('bollwerk:narration', { detail: { state: 'start' } })); this.now = { src, ear, set, data: new Uint8Array(512) }; const mine = this.now; src.onended = () => { if (this.now === mine) this.hush(); }; return sound.duration;
  }
  hush() { if (!this.now) return; const n = this.now; this.now = null; this.level = 0; try { n.src.stop(); } catch { /* it has ended */ } dispatchEvent(new CustomEvent('bollwerk:narration', { detail: { state: 'end' } })); }
  tick() { const n = this.now; if (!n) return null; n.set(); n.ear.getByteTimeDomainData(n.data); let s = 0; for (const v of n.data) s += (v - 128) ** 2; this.level += (clamp(Math.sqrt(s / n.data.length) / 26, 0, 1) - this.level) * 0.5; return this.level; }
}

// === talk ===
const CSS = `.cry.said{max-width:min(360px,80vw);padding:9px 15px 10px;white-space:normal;text-align:center;font:600 19px/1.3 var(--sans,sans-serif);border-radius:16px;box-shadow:0 3px 12px #0007}.cry.said small{display:block;margin-top:3px;font:400 14px/1.3 var(--sans,sans-serif);color:#5c5341}
#talk-choose{position:fixed;left:50%;bottom:max(7%,calc(var(--talk-foot,0px) + 18px));z-index:5;transform:translateX(-50%);display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-width:min(340px,86vw);padding:8px;background:#101c27e6;border:1px solid var(--bw-pop-edge,#b38a53);border-radius:11px;box-shadow:0 8px 26px #020912aa}
#talk-choose[hidden]{display:none}#talk-choose button{display:flex;gap:12px;align-items:baseline;width:100%;padding:10px 14px;border:0;border-radius:6px;background:none;color:#f6ecd6;font:400 18px/1.3 var(--sans,sans-serif);text-align:left;cursor:pointer}#talk-choose button:is(:hover,:focus-visible){background:#ffffff14;color:#ffda95;outline:0}#talk-choose kbd{font:600 13px/1 var(--sans,sans-serif);color:#edc786;min-width:10px}`;
export class Talk {
  /** host: play (gfx/play.js), foot() (gfx/walk.js), state(), accept(body): he fetches the table, stir() */
  constructor(host) {
    Object.assign(this, { host, him: null, voice: new Voice(), answers: null, left: 0 }); const css = document.createElement('style'); css.textContent = CSS; document.head.append(css); const box = this.box = document.createElement('div'); box.id = 'talk-choose'; box.hidden = true; box.setAttribute('role', 'group'); document.body.append(box);
    addEventListener('keydown', e => { if (!host.foot()?.on && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '') && this.key(e.code, true)) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  }
  /** a key while one is asked; -> was it ours */
  key(code, down) { if (!this.answers) return false; const n = /^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1]; if (n && this.answers[n - 1]) { if (down) this._answer(n - 1); return true; } return false; }
  _tongue(b) { const { play } = this.host, M = play.near.M; return b.tongue ||= tongue(this.host.state(), Math.max(0, play.near.land.tidAt((b.p.x + play.o.x) / M, (b.p.z + play.o.z) / M) ?? 0)); }
  /** he says one of the lines; -> how long, in seconds */
  say(b, id, secs = 0) {
    const t = this._tongue(b), [said, means] = line(t, id), { play } = this.host, last = secs || clamp(1.4 + said.length * 0.07, 1.8, 4.5); b.sign?.(); const off = play.cry(b, said, last), el = play.signs.at(-1).el; el.classList.add('said'); el.lang = CODE[t] || t; if (RTL.has(t)) el.dir = 'rtl'; if (means) { const s = document.createElement('small'); s.textContent = means; s.lang = ''; s.dir = 'ltr'; el.append(s); } b.sign = off; b.says = { t: 0, long: clamp(said.length * 0.065, 0.6, 2.6) }; this.heard = b;
    this.voice.play(t, id, () => { const p = play.screen(b.p.x, b.p.y, b.p.z), d = play.eye ? play.eye.distanceTo(b.p) : 5; return [p ? p[0] / innerWidth * 2 - 1 : 0, clamp(1.15 / (1 + d / 14), 0.12, 1)]; }).then(s => { if (s && b.says) b.says.long = s; }); return last;
  }
  /** a man was clicked: he turns round and asks */
  open(hit) {
    const { play } = this.host; if (hit.body && ['talk', 'post', 'fly', 'lie', 'rise'].includes(hit.body.state)) return true; this.close(); const b = hit.body || play.take(hit); if (!b) return true; b.yaw ??= hit.yaw; b.state = 'talk'; b.t = 0; this.him = b; this.begun = play.time;
    setTimeout(() => { if (this.him !== b || b.state !== 'talk') return; this.say(b, Math.random() < 0.5 ? 'ask1' : 'ask2', 30); this._ask([[$t`Ja, gern.`, () => { this.him = null; this.host.accept(b); }], [$t`Nein, danke.`, () => { this.him = null; const s = this.say(b, 'no'); setTimeout(() => { if (b.state === 'talk') { b.state = 'run'; b.t = 0; } }, s * 800); }]]); }, 380); return true;
  }
  _ask(list) { this.answers = list; this.box.replaceChildren(...list.map(([text], i) => { const b = document.createElement('button'), k = document.createElement('kbd'); b.type = 'button'; k.textContent = i + 1; b.append(k, text); b.onclick = () => this._answer(i); return b; })); this.box.hidden = false; this.host.foot()?.on && this.host.foot().free(true); this.host.stir(); }
  _answer(i) { const a = this.answers?.[i]; this._shut(); a?.[1](); this.host.stir(); }
  _shut() { if (!this.answers) return; this.answers = null; this.box.hidden = true; const f = this.host.foot(); if (f?.on && f.asked) f.free(false); }
  close() { this._shut(); const b = this.him; this.him = null; if (b?.state === 'talk') { b.sign?.(); b.state = 'run'; b.t = 0; } }
  /** thrown, and up again: he has something to say about it; one at a time */
  scold(b, calm) { if (this.him || this.voice.now || this.quiet > this.host.play.time) return null; this.quiet = this.host.play.time + 4; this.say(b, calm ? 'ouch2' : 'ouch1', 1.8); return b.sign; }
  tick(dt) {
    const loud = this.voice.tick(), b = this.heard; if (b?.says) { const s = b.says; s.t += dt; b.mouth = loud ?? (s.t < s.long ? 0.35 + 0.35 * Math.sin(s.t * 21) * Math.sin(s.t * 7.3) : 0); if (s.t > s.long + 0.3 && loud === null) { b.says = null; b.mouth = 0; } }
    const him = this.him; if (!him) return; if (!him.lives || him.state !== 'talk') { this._shut(); this.him = null; return; } const far = this.host.play.eye?.distanceTo(him.p) ?? 0; if (this.host.play.time - this.begun > 40 || far > (this.host.foot()?.on ? 12 : 130)) this.close();
  }
}
