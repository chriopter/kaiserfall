// The director: what the game tells becomes sounds at the right time and place.
//
//   fx(detail)   a visual moment of the picture ('bollwerk:fx': shot, volley, cannon, tankshot, impact, explosion,
//                march, flag, rout, parachute, place, dice, bomber, bombs, nuke_launch, nuke_flash, nuke_blast)
//                ─▶ its sound at that place, at once, as big as its size. This is how a battle sounds while the
//                picture shows it.
//   handle(actions of one tick) ─ groupActions ─▶ battles: the dice (a knock per roll, 90 ms apart as the dice feed
//                shows them, then the outcome), the tension for the music, the bed under a blitz (weight from the
//                armies committed: steps at 5, 15, 40, 100); and, only while the effects are "aus" (the picture
//                shows and sends nothing), the battle's own cues from planBattle
//                ─▶ the other actions: cards, the turn, a fall, a continent, the end
//
//   The fight on the screen. The picture plays its fights fast (one's own in about 3.2 s, a computer's in about 1.1 s), so
//   its cues come faster than an ear can part them. begin() sets the stage: music and ambience a step back, and with the first
//   blow the fray as a bed (muskets or blades) as long as the fight. hear() lets a cue through when its kind has had room to ring (GAP), keeps the second side's answer
//   smaller, lets only so many blows through in half a second (several fights at once) and lets the weight grow towards the
//   decision. Then the advance, the rout, the flag. skip(): all of it dies
//   away in a third of a second, what the picture still sends is ignored, and a conquest keeps a short stroke of its flag.
//     'bollwerk:battle' {state: 'start', ms, mine, force, conquered} | {state: 'skip', conquered} | {state: 'end'}  ─▶ battleEvent()
//     without those events a fight begins with its first 'march' and is let go when the game says it is over (settle)
//
//   The player's own decisions (takes.blow 'A'; 'B' is the older way, the listening page offers it). The sound answers the player, not
//   the show, which goes on beside the game for three seconds after the result stands on the board:
//     'bollwerk:battle' {state: 'strike', x, z, force} at the click ─▶ strike(): the gun at once, two of them from the third one
//     on the same land on     the result ─▶ outcome(): hit | setback | taken (brief when one follows the other) | realm
//     (a continent) ─ then triumph     around them music, ambience and the fight step back for a moment (stab()); what the show
//     still does is only its background, its own flag and the low bed behind it stay away
//
//   With the effects off, the human's battles play in full from planBattle; a computer turn's battles are short, 0.12 s
//   apart, at most four, the rest one far rumble. Off the screen a loud sound becomes the distant battle.
//   The cue's `v` names the weapon (VARIANT); host.ancient(): a war without powder, host.modern(): rifles.
//   host: {locate(tid), locateXZ(x, z), human(), fxLevel(), armies(tid), bump({mine, attacked, intensity}), gained()
//   (continents the human took since the last call), reduced}. offline: cues are scheduled in audio time (renders).
//
// === director ===
import { groupActions, planBattle, battleIntensity, battleLength, rng, clamp } from './core.js?v=28';

const FX_SOUND = { shot: 'shot', volley: 'volley', cannon: 'cannon', tankshot: 'tankshot', impact: 'impact', explosion: 'explosion',
  march: 'march', flag: 'flag', rout: 'rout', parachute: 'parachute', place: 'place', shell: 'shell', collapse: 'collapse',
  dice: 'die', bomber: 'bomber', bombs: 'bombs', nuke_launch: 'nuke_launch', nuke_flash: 'nuke_flash', nuke_blast: 'nuke_blast' };
const WEIGHTY = new Set(['explosion', 'ram', 'sink', 'broadside', 'flag', 'elephant', 'bomber']);
const GUN = new Set(['strike']);
const LOUD = new Set(['shot', 'volley', 'cannon', 'tankshot', 'impact', 'explosion']);
// what the view says a moment was exactly (the cue's `v`) -> its own sound; what is not here sounds as its kind does
const VARIANT = { arrows: 'arrows', javelin: 'javelin', melee: 'melee', catapult: 'catapult', stone: 'stone', ram: 'ram', hooves: 'hooves', elephant: 'elephant', mortar: 'mortar', broadside: 'broadside', naval: 'naval', torpedo: 'torpedo',
  dive: 'surface', strafe: 'strafe', oars: 'oars', engine: 'engine', splash: 'splash', landing: 'landing', embark: 'embark', sink: 'sink', propeller: 'propeller' };
const OLD = new Set(['arrows', 'javelin', 'melee', 'catapult', 'ram', 'elephant']);      // a fight that has these has no muskets behind it
const FIGHT = new Set(['shot', 'volley', 'cannon', 'tankshot', 'impact', 'explosion', 'shell', 'rumble', 'distant', 'march', 'rout', 'flag', 'bomber', 'bombs', ...Object.values(VARIANT)]);
// seconds a kind is given to ring before the next of it: one's own fight, a computer's
const GAP = { volley: [0.36, 0.5], shot: [0.17, 0.3], cannon: [0.5, 0.7], tankshot: [0.5, 0.7], impact: [0.2, 0.4], explosion: [0.34, 0.5], rout: [0.8, 0.8], march: [0.5, 0.6], flag: [0.3, 0.4], bomber: [1, 1], bombs: [0.4, 0.6], distant: [0.9, 0.8],
  arrows: [0.36, 0.5], javelin: [0.36, 0.5], melee: [0.34, 0.5], catapult: [0.45, 0.6], stone: [0.3, 0.45], splash: [0.3, 0.45], mortar: [0.5, 0.7], broadside: [0.8, 0.9], naval: [0.5, 0.7], strafe: [0.6, 0.8], hooves: [1, 1], elephant: [2, 2], oars: [1.2, 1.2], engine: [1.5, 1.5] };
const STING = { victory: 4, triumph: 3.6, defeat: 4.4, continent: 2, realm: 1.3, newgame: 1.6 };
const BED = new Set(['rumble']), CLOSE = { gain: 1, cutoff: 18000, send: 0.2, delay: 0 };      // what answers the player is near, wherever the camera stands
/** how heavy a battle is from the armies committed: the picture's ladder (5, 15, 40, 100) */
export const weight = (armies) => armies >= 100 ? 1 : armies >= 40 ? 0.8 : armies >= 15 ? 0.6 : armies >= 5 ? 0.4 : 0.2;

export class Director {
  constructor(eng, host, { seed = 11, offline = false } = {}) {
    this.eng = eng; this.host = host; this.r = rng(seed); this.offline = offline;
    this.timers = new Map(); this.id = 0; this.t0 = 0; this.lastDefeat = -100; this.lastBattleAt = null;
    this.fight = null; this.heard = {}; this.near = {}; this.crowd = []; this.deafUntil = -1; this.lastDie = -10; this.told = false;
    this.blow = { t: -99, at: '', step: 0 }; this.wonAt = -99; this.result = -99;
  }

  now() { return this.eng.ctx.currentTime; }

  /** run fn after `sec` (live: a timer that can be dropped; offline: at once, with the audio time to play at) */
  later(sec, kind, fn) {
    if (this.offline) return fn(this.t0 + sec);
    if (sec < 0.012) return fn(undefined);
    if (this.timers.size > 220) return;
    const id = ++this.id;
    this.timers.set(id, { kind, h: setTimeout(() => { this.timers.delete(id); try { fn(undefined); } catch { /* a sound less */ } }, sec * 1000) });
  }

  /** drop what is pending (all, or the cues of one kind) */
  cancel(kind) {
    for (const [id, t] of this.timers) if (kind === undefined || t.kind === kind) { clearTimeout(t.h); this.timers.delete(id); }
  }

  /** does the picture make this kind of sound itself? Yes whenever the effects are on (or a demo plays its part). */
  fxLive(kind) { return !!kind && (this.fxAll || (!this.offline && this.host.fxLevel() > 0)); }

  ui(name, o = {}, when) {
    const end = this.eng.play(name, o, when);
    if (end && STING[name] && !this.offline) {
      this.eng.duck('music', 0.3, 0.1);
      clearTimeout(this.unduck);
      this.unduck = setTimeout(() => this.eng.duck('music', 1, 0.8), STING[name] * 1000);
    }
    return end;
  }

  /** a sound at a territory (or anywhere: tid null) */
  at(name, tid, o = {}, when) {
    const space = tid === null || tid === undefined ? undefined : this.host.locate(tid);
    return this.eng.play(name, { ...o, space }, when);
  }

  // === the player's own decisions ===
  get bold() { return this.eng.takes.blow !== 'B'; }
  get old() { return !!(this.host.ancient && this.host.ancient()); }
  /** everything else steps back at once and comes again after `sec` */
  stab(v, sec, fight = 1) {
    const now = this.now(), calm = this.fight && this.fight.mine && this.result < this.fight.t0 ? 0.62 : 1;
    for (const b of ['music', 'amb']) { this.eng.dip(b, v, 0.008); this.eng.dip(b, calm, 0.18, now + sec); }
    if (fight < 1) { this.eng.dip('sfx', fight, 0.015); this.eng.dip('sfx', 1, 0.25, now + sec); }
  }
  /** the click on a land to attack */
  strike({ x, z, force = 1 }) {
    if (!this.bold) return;
    const now = this.now(), at = Math.round(x * 10) + '/' + Math.round(z * 10), again = at === this.blow.at && now - this.blow.t < 9;
    this.blow = { t: now, at, step: again ? Math.min(6, this.blow.step + 1) : 0, pan: this.host.locateXZ(x, z).pan * 0.6 };
    this.stab(0.4, 0.5); this.eng.fade(GUN, 0.35);                // the shot before makes room
    this.eng.play('strike', { size: weight(force), step: this.blow.step, old: this.old, space: { ...CLOSE, pan: this.blow.pan } });
  }
  /** how it went, as soon as it is known; a moment after the blow, so that they are two */
  outcome(b, { gained = 0, last = false } = {}) {
    const now = this.now(), { step, pan = 0 } = this.blow, space = { ...CLOSE, pan }, old = this.old, wait = clamp(0.11 - (now - this.blow.t), 0, 0.11);
    this.result = now + wait;
    if (b.conquered) {
      const brief = last || now - this.wonAt < 4;
      this.wonAt = now; this.blow.step = 0; this.blow.at = '';
      this.later(wait, null, (w) => { this.eng.fade(BED, 0.3); if (gained && !last) { this.ui('realm', { old }, w); this.stab(0.3, 1.3, 0.4); } else { this.ui('taken', { old, brief }, w); this.stab(0.3, brief ? 0.35 : 0.6, 0.5); } });
    } else if (b.lossD > b.lossA) this.later(wait, null, (w) => this.eng.play('hit', { step, old, space }, w));
    else if (b.lossA > b.lossD) this.later(wait, null, (w) => this.eng.play('setback', { old, space }, w));
    else this.later(wait, null, (w) => this.eng.play('hit', { step, old, space, gain: 0.6 }, w));
  }

  // === the fight on the screen ===
  /** a fight begins that will be shown for `sec` seconds; w: its weight, mine: the human is in it */
  begin({ sec = 3.2, mine = true, w = 0.4, space } = {}) {
    const now = this.now();
    this.fight = { t0: now, sec, mine, w, side: 0, space, bed: false }; this.heard = {}; this.deafUntil = -1;
    const from = Math.max(now, this.blow.t + 0.2);                // the click's own moment first
    this.eng.dip('music', mine ? 0.62 : 0.8, 0.18, from); this.eng.dip('amb', mine ? 0.6 : 0.8, 0.18, from);
    this.eng.dip('music', 1, 0.7, now + sec); this.eng.dip('amb', 1, 0.7, now + sec);
    this.host.bump({ mine, intensity: 0.4 * w });
  }
  /** the fray behind the fight: it rises with the first blow, muskets or blades, as long as the fight still lasts */
  bed(old) {
    const F = this.fight, left = F.sec - (this.now() - F.t0);
    F.bed = true;
    if (F.mine && this.bold && this.result > F.t0) return;        // it is decided: no thunder behind it any more
    if (left > 0.3) this.eng.play('rumble', { size: F.w, old, gain: (F.mine ? this.bold ? 0.45 : 0.75 : 0.5) * (0.7 + 0.5 * F.w), dur: clamp(left + 0.3, 0.8, 8), space: F.space });
  }
  /** 'bollwerk:battle' from the view */
  battleEvent(d) {
    if (!d) return;
    this.told = true;
    if (d.state === 'strike') this.strike(d);
    else if (d.state === 'start') this.begin({ sec: clamp((d.ms || 3000) / 1000, 0.4, 10), mine: d.mine !== false, w: weight(d.force || 0) });
    else if (d.state === 'skip') this.skip(!!d.conquered);
    else if (d.state === 'end') { if (this.fight) this.lift(); this.fight = null; }
  }
  lift() { for (const b of ['music', 'amb']) this.eng.dip(b, 1, 0.5); }
  /** the fight was skipped: what sounds dies away, what still comes is not heard */
  skip(conquered = false) {
    const now = this.now();
    this.cancel('fight'); this.eng.fade(FIGHT, 0.32); this.eng.still(); this.lift();
    this.fight = null; this.deafUntil = now + 2.6;
    if (conquered && !(this.bold && now - this.wonAt < 9)) this.eng.play('flag', { size: 0.5, gain: 0.8, short: true });
  }
  /** the game goes on (a fight ended or was skipped, the view did not say which): nothing is cut that has just been won */
  settle() {
    if (this.told || !this.fight) return;
    const now = this.now(), early = now < this.fight.t0 + this.fight.sec * 0.6 && !(now - (this.heard.flag ?? -9) < 0.8);
    if (early) this.skip(); else { this.fight = null; this.lift(); }
  }
  /** may this cue of the picture sound? -> its gain, or 0 */
  hear(kind, size, v = null, loud = 0.85) {
    if (kind === 'flag' && this.bold && this.fight?.mine && this.now() - this.wonAt < 9) return 0;                 // it has been told long ago
    const now = this.now(), name = v || kind, gap = GAP[name] || (v ? [0.3, 0.5] : null);
    if (FIGHT.has(name) && now < this.deafUntil && !(kind === 'march' && size < 0.6)) return 0;      // a march that small is a new order, not the skipped fight's advance
    const F = this.fight && now < this.fight.t0 + this.fight.sec + 2 ? this.fight : null, mine = !F || F.mine;
    // within its gap a kind is only heard again when it is much nearer than the last one was
    const since = now - (this.heard[name] ?? -9);
    if (gap && since < gap[mine ? 0 : 1] && !(since > 0.12 && loud > 1.7 * (this.near[name] || 1))) return 0;
    // the burst already says that something struck; a single shot says nothing inside a volley
    if (name === 'impact' && now - Math.max(this.heard.explosion ?? -9, this.heard.impact ?? -9) < (size > 0.5 ? 0.3 : 0.2)) return 0;
    if (kind === 'shot' && now - (this.heard.volley ?? -9) < 0.2) return 0;
    if (kind === 'volley' && now - Math.max(this.heard.cannon ?? -9, this.heard.tankshot ?? -9) < 0.07) return 0;
    // many fights at once: so many blows a half second and no more; what decides (a burst, a ram, a broadside) still comes through
    this.crowd = this.crowd.filter(t => now - t < 0.5 && t <= now);
    if (this.crowd.length >= (F && !F.mine ? 5 : 7) + (WEIGHTY.has(name) ? 2 : 0)) return 0;
    this.crowd.push(now); this.heard[name] = now; this.near[name] = loud;
    const back = !this.bold || !mine ? 1 : now - this.blow.t < 0.35 ? 0.16 : F && this.result > F.t0 ? 0.85 : 1;       // behind the blow, and after the result
    if (!F) return back;
    if (!F.bed && kind !== 'march' && kind !== 'flag') this.bed(OLD.has(name) || !!(this.host.ancient && this.host.ancient()));
    const u = clamp((now - F.t0) / F.sec, 0, 1.2), answer = kind === 'volley' ? (F.side ^= 1) ? 1 : 0.72 : 1;
    return back * answer * (0.82 + 0.3 * u) * (F.mine ? 1 : 0.85);
  }

  /** a battle. delay: seconds from now; thin: one of a computer turn's many; w: its weight 0..1 */
  battle(b, { delay = 0, mine = true, thin = false, w = 0.4 } = {}) {
    if (this.fxLive('volley')) return delay;                      // the picture shows it and has its own bed (begin)
    const g = (this.host.reduced ? 0.8 : 1) * 0.7;               // many cues overlap: measured 3 dB over the picture-driven battle without this
    for (const c of planBattle(b, this.r, { mine, thin })) {
      if (this.fxLive(c.kind)) continue;                          // the picture plays it
      if (this.bold && b.p === this.host.human() && (c.name === 'flag' || c.name === 'rumble')) continue;      // outcome() has said it
      this.later(delay + c.at, c.kind, (when) => {
        const tid = c.where === 'from' ? b.from : b.to, space = this.host.locate(tid);
        let name = c.name;
        if (space && space.far && !mine && LOUD.has(name)) name = 'distant';
        const heavy = name === 'rumble' ? Math.max(c.size, w) : clamp(c.size * (0.7 + 0.6 * w), 0, 1);
        this.eng.play(name, { size: heavy, gain: c.gain * g * (name === 'rumble' ? 0.6 + 0.6 * w : 1), space, dur: c.dur }, when);
      });
    }
    return delay + battleLength(b) * (thin ? 0.45 : 1) + (b.conquered ? 1.6 : 0.4);
  }

  /** the dice of a battle of the human: one knock per roll in the rhythm of the dice feed, then how it ended */
  dice(b) {
    const result = b.conquered || b.lossD > b.lossA ? 'win' : b.lossA > b.lossD ? 'loss' : 'mixed';
    // the picture throws its dice one by one and each is heard: nothing is left to add
    if (this.fxLive('dice') && this.now() - this.lastDie < 2.5) return;
    if (b.rounds <= 1) return this.ui('dice', { rounds: 1, result });
    const n = Math.min(b.rounds, 14);
    for (let i = 0; i < n; i++) this.later(i * 0.09, 'dice', (w) => { if (!this.fxLive('dice')) this.ui('die', { size: 0.4 + 0.6 * this.r() }, w); });
    this.later(n * 0.09 + 0.06, null, (w) => { if (!this.fxLive('dice') || this.now() - this.lastDie > 2.5) this.ui('dice', { rattle: 0, result }, w); });
  }

  /** the actions of one tick (the details of 'bollwerk:action' events, in order) */
  handle(list) {
    const items = groupActions(list), human = this.host.human();
    const fresh = items.some(i => i.type === 'action' && i.d.t === 'newgame');
    if (fresh) { this.cancel(); this.fight = null; this.deafUntil = -1; this.eng.hush(); this.ui('newgame'); }
    const others = items.filter(i => i.type === 'battle' && i.p !== human && i.foe !== human).length;
    const gained = this.host.gained ? this.host.gained() : 0, won = items.some(i => i.type === 'action' && i.d.t === 'over' && (i.d.winner === human || this.host.won?.(i.d.winner))); let told = false;
    let lead = 0, shown = 0, skipped = 0, placed = 0, lastTo = this.lastBattleAt;
    for (const it of items) {
      if (it.type === 'battle') {
        const mine = it.p === human, attacked = it.foe === human;
        const w = weight((this.host.armies ? this.host.armies(it.from) : 0) + it.lossA + (it.moved || 0));
        lastTo = it.to;
        this.host.bump({ mine, attacked, intensity: Math.max(battleIntensity(it), w) });
        if (mine) { this.dice(it); if (this.bold) { this.outcome(it, { gained, last: won }); told ||= it.conquered; } this.battle(it, { delay: 0, mine: true, w }); }
        else if (attacked) { this.battle(it, { delay: lead, mine: true, w }); lead += 0.3; }
        else if (shown >= 4) skipped++;
        else { this.battle(it, { delay: lead, mine: false, thin: others > 1, w }); lead += others > 1 ? 0.12 : 0.3; shown++; }
        continue;
      }
      const d = it.d, me = d.p === human;
      switch (d.t) {
        case 'place':
          if (me) this.later(0, 'place', (w) => { if (!this.fxLive('place')) this.at('place', d.terr, { size: clamp((d.n || 1) / 8, 0.1, 1) }, w); });
          else if (placed++ < 2) this.later(lead, 'place', (w) => { if (!this.fxLive('place')) this.at('place', d.terr, { size: 0.2, gain: 0.45 }, w); });
          break;
        case 'fortify': this.later(me ? 0 : lead, 'march', (w) => { if (!this.fxLive('march')) this.at('march', d.to, { run: false, size: clamp((d.n || 1) / 8, 0.2, 1), gain: me ? 0.9 : 0.5 }, w); }); break;
        case 'card': if (me) this.later(0.25, null, (w) => this.ui('card', {}, w)); break;
        case 'trade': if (me) this.ui('trade'); break;
        case 'turn': if (me && !fresh) { this.ui('turn'); this.host.report?.(); } break;
        case 'phase': if (me) this.ui('phase'); break;
        case 'eliminated':
          this.later(lead + 0.3, null, () => this.host.fall?.());
          this.later(lead + 0.5, 'collapse', (w) => { if (!this.fxLive('collapse')) this.at('collapse', lastTo, {}, w); });
          if (me && this.now() - this.lastDefeat > 8) { this.lastDefeat = this.now(); this.later(lead + 1.6, null, (w) => this.ui('defeat', {}, w)); }
          break;
        case 'over':
          if (d.winner === human || this.host.won?.(d.winner)) this.later(this.bold ? 0.75 : lead + 1.2, null, (w) => this.bold ? this.ui('triumph', { old: this.old }, w) : this.ui('victory', {}, w));
          else if (this.now() - this.lastDefeat > 8) { this.lastDefeat = this.now(); this.later(lead + 1.2, null, (w) => this.ui('defeat', {}, w)); }
          break;
      }
    }
    this.lastBattleAt = lastTo;
    if (skipped) this.later(lead, null, (w) => this.eng.play('distant', { size: clamp(skipped / 5, 0.3, 1), gain: 0.7 }, w));
    if (gained && !fresh && !told) this.later(lead + (this.bold ? 0.3 : 1.1), null, (w) => this.bold ? this.ui('realm', { old: this.old }, w) : this.ui('continent', {}, w));
  }

  /** a visual moment: {t, x, z, size}; when: the audio time (offline renders) */
  fx(d, when) {
    if (!d || !FX_SOUND[d.t]) return;
    if (this.offline && when !== undefined) this.t0 = when;
    const size = d.size === undefined ? 0.5 : clamp(d.size, 0, 1), g = (this.host.reduced ? 0.8 : 1) * (0.7 + 0.4 * size);
    if (d.t === 'dice') { this.lastDie = this.now(); return this.eng.play('die', { size }, when); }
    const space = Number.isFinite(d.x) && Number.isFinite(d.z) ? this.host.locateXZ(d.x, d.z) : undefined;
    // a computer's fights are nobody's: the player whose turn it is says whose fight this is
    if (d.t === 'march' && size <= 0.45 && !this.offline && !this.told && !(this.fight && this.now() < this.fight.t0 + 0.5)) { const mine = !this.host.myTurn || this.host.myTurn(); this.begin({ mine, sec: mine ? 3.2 : 1.1, space }); }
    const v = d.t === 'bomber' ? null : VARIANT[d.v] || null, old = !!(this.host.ancient && this.host.ancient()), faint = !v && !!space && space.far && LOUD.has(FX_SOUND[d.t]);
    const heard = this.offline ? 1 : this.hear(d.t, size, faint ? 'distant' : v, space ? space.gain : 0.85);      // what is beyond the picture never takes the place of what is in it
    if (!heard) return;
    let name = v || FX_SOUND[d.t];
    if (faint) name = 'distant';
    else if (old && name === 'impact' && size > 0.7) name = 'stone';      // what breaks there is wood, not earth under a shell
    if (d.t === 'nuke_flash') this.hold(0.2, 2.6);                 // the world holds its breath before the blast
    if (d.t === 'nuke_blast') { this.hold(1, 0); this.host.bump({ attacked: true, intensity: 1 }); }
    this.eng.play(name, { size, run: d.v === 'charge' ? true : undefined, old, rifle: !d.v && !!this.host.modern && this.host.modern(), gain: d.t.startsWith('nuke') ? 1 : g * heard, space }, when);
    if (!v && (d.t === 'cannon' || d.t === 'tankshot') && !(this.fight && !this.fight.mine)) this.later(0.12, 'fight', (w) => this.eng.play('shell', { gain: 0.6 * g, space }, w));
  }

  /** duck music and ambience to v for a while (0: back to full now) */
  hold(v, seconds) {
    if (this.offline) return;
    clearTimeout(this.held);
    for (const b of ['music', 'amb']) this.eng.duck(b, v, v < 1 ? 0.15 : 1.2);
    if (seconds > 0) this.held = setTimeout(() => { for (const b of ['music', 'amb']) this.eng.duck(b, 1, 1.2); }, seconds * 1000);
  }
}
