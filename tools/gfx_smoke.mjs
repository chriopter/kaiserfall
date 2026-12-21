// The graphics smoke test (no browser, no WebGL): builds the land, the armies, a battle with a strike, the effects, and
// checks counts and that no number is broken. Run by tools/deploy_view.sh inside the limited Node container, beside a copy
// of web/static (game.js there is game-legacy.js: the rules without the worker).
import * as THREE from 'three';
import assert from 'node:assert/strict';
import { placeLabels } from './gfx/labels.js';
import * as G from './game.js';
import { buildTerrain } from './gfx/terrain.js?v=11';
import { Army, figures, modelGeometries, KINDS } from './gfx/units.js?v=11';
import { makeWater } from './gfx/water.js?v=11';
import { FX } from './gfx/fx.js?v=11';
import { Ambient } from './gfx/ambient.js?v=11';
import { Battles } from './gfx/battle.js?v=11';
import { daylight } from './gfx/daylight.js?v=11';
import { Crowd, MEN, PER, STEPS } from './gfx/crowd.js?v=11';
const state = await G.newGame({ ai: 3 });
const W = G.SQ3 * G.COLS, D = 1.5 * G.ROWS;
let t0 = Date.now();
const feats = { rivers: [{ points: [{ x: 60, z: 20 }, { x: 64, z: 24 }] }], mountains: [{ points: [{ x: 80, z: 20 }, { x: 90, z: 22 }] }], cities: [{ name: 'Test', x: 62, z: 22 }] };
const land = await buildTerrain(G, state, feats);
const hs = []; for (const t of state.terr) hs.push(land.groundAt(t.x, t.z).y);
console.log('terrain ms', Date.now() - t0, JSON.stringify(land.ms), 'S', land.S.toFixed(2), 'ground tris', land.tris, 'plants', land.plants, 'plant tris', land.plantTris, 'fort heights', Math.min(...hs).toFixed(2), Math.max(...hs).toFixed(2));
// every territory's own label point must belong to it; picking straight down must find it
let wrong = 0, pickWrong = 0, maxH = 0;
for (const t of state.terr) { if (land.tidAt(t.x, t.z) !== t.id) wrong++; const r = new THREE.Ray(new THREE.Vector3(t.x, 60, t.z + 20), new THREE.Vector3(0, -60, -20).normalize()); if (land.pick(r) !== t.id) pickWrong++; }
for (let x = 0; x < W; x += 1) for (let z = 0; z < D; z += 1) maxH = Math.max(maxH, land.groundAt(x, z).y);
console.log('label not in own territory', wrong, 'pick misses', pickWrong, 'highest ground', maxH.toFixed(2), 'sea pick', land.pick(new THREE.Ray(new THREE.Vector3(-8, 30, -8), new THREE.Vector3(0, -1, 0))));
const spots = state.terr.map(t => land.spots(t));
// A late-game counter can be almost twice as wide as a normal one. Its
// clickable rectangle must not overlap a neighbour or slip behind either bar.
const labels = { S: land.S, terr: spots.map((s, i) => ({ y: s.banner.y, label: new THREE.Sprite(), labelAspect: i % 2 ? 1.8 : 1 })) };
for (const [w, h, top, bottom] of [[390, 844, 55, 210], [844, 390, 40, 170], [1360, 850, 65, 185]]) {
  const camera = new THREE.PerspectiveCamera(42, w / h, .5, 2000);
  camera.setViewOffset(w, h, 0, (bottom - top) / 2, w, h);
  for (const distance of [45, 110, 200]) {
    const focus = state.terr[3];
    camera.position.set(focus.x, distance, focus.z + distance / 2);
    camera.lookAt(focus.x, 0, focus.z);
    placeLabels(labels, state, camera, 3, null, new Set(), w, h, top, bottom);
    assert(labels.terr[3].label.visible, 'selected territory lost its label');
    const visible = labels.terr.filter(t => t.label.visible).map(t => t.rect);
    for (const [i, a] of visible.entries()) {
      assert(a.y - a.h / 2 >= top && a.y + a.h / 2 <= h - bottom, 'counter behind HUD');
      for (const b of visible.slice(i + 1)) {
        assert(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2, 'overlapping counters');
      }
    }
  }
}
console.log('figs min', Math.min(...spots.map(s => s.figs.length)));
const colors = state.players.map(p => new THREE.Color(p.color));
const army = new Army(state.terr.length, spots, land.S);
state.terr[3].armies = 57; state.terr[4].armies = 23; state.terr[5].armies = 7;
army.update(state, colors);
const geo = modelGeometries();
console.log('models', KINDS.filter(k => geo[k]).map(k => k + ' hi ' + (geo[k].hi.team.attributes.position.count + (geo[k].hi.rest ? geo[k].hi.rest.attributes.position.count : 0)) / 3 + ' lo ' + (geo[k].lo.team.attributes.position.count + (geo[k].lo.rest ? geo[k].lo.rest.attributes.position.count : 0)) / 3).join(' | '));
let bad = 0; for (const k of KINDS.filter(k => geo[k])) for (const d of ['hi', 'lo']) for (const g of [geo[k][d].team, geo[k][d].rest]) if (g) for (const v of g.attributes.position.array) if (!Number.isFinite(v)) bad++;
console.log('nan in models', bad, 'figures(57)', figures(57).join(','), 'figures(7)', figures(7).join(','));
const scene = new THREE.Scene(); const water = makeWater(W, D, '#000'); water.setField(land.field);
const fx = new FX(scene); fx.setLand(land.groundAt, land.S);
const amb = new Ambient(scene, W, D, fx); amb.setBoard(land, state.map.links, land.S, feats, state.terr);
const bt = new Battles(scene, fx); bt.setBoard(land, army, land.S);
const a = state.terr[3], dId = a.adj[0];
bt.start({ from: 3, to: dId, lossA: 2, lossD: 3, conquered: true, rounds: 5, colorA: colors[0], colorD: colors[1] });
bt.start({ from: 4, to: state.terr[4].adj[0], lossA: 1, lossD: 0, conquered: false, rounds: 1, colorA: colors[0], colorD: colors[1] });
let peakActors = 0, peakP = 0, fallen = 0;
for (let i = 0; i < 700; i++) { army.tick(0.016); bt.tick(0.016); fx.tick(0.016); amb.tick(0.016, i * 0.016); peakActors = Math.max(peakActors, bt.actors.length); peakP = Math.max(peakP, fx.live); fallen = Math.max(fallen, bt.actors.filter(x => x.state === 'fallen').length); }
console.log('battle: peak actors', peakActors, 'peak fallen', fallen, 'actors after 11 s', bt.actors.length, 'peak sprites', peakP, 'battles left', bt.battles.length);
for (let i = 0; i < 2600; i++) { bt.tick(0.016); fx.tick(0.016); }
console.log('actors after 53 s', bt.actors.length, 'free soldiers', bt.free.soldier.length + bt.free.soldier2.length, 'sprites', fx.live);
land.setOwner(3, colors[0]); land.setState(3, new THREE.Color(0.2, 0.1, 0), 0.6); land.flush(); land.setBand(0.5); land.setLevel(1); land.setLevel(2);
for (let k = 0; k < 9; k++) bt.start({ from: 3, to: dId, lossA: 5, lossD: 9, force: [3, 10, 30, 60, 120][k % 5], garrison: 20, conquered: k % 2 === 0, rounds: 9, colorA: colors[0], colorD: colors[1] });
for (let i = 0; i < 300; i++) { bt.tick(0.016); fx.tick(0.016); }
console.log('9 battles at once: battles', bt.battles.length, 'actors', bt.actors.length, 'sprites', fx.live, 'daylight ok', daylight(0.5).sun.length);
// v12: the circling bombers, a bombing run, the strike
state.terr[3].armies = 120; state.terr[4].armies = 60; army.update(state, colors);
console.log('orbits', army.orbits.length, 'rings', army.rings.count, 'bombers', army.sets[0].bomber.n, 'orbitOf', !!army.orbitOf(3));
bt.clear(); bt.lastNuke = -1e9;
bt.start({ from: 3, to: dId, lossA: 3, lossD: 5, conquered: false, rounds: 8, force: 119, garrison: 30, nuke: 1, colorA: colors[0], colorD: colors[1] });
let pk = 0, fly = 0; for (let i = 0; i < 900; i++) { army.tick(0.016); bt.tick(0.016); fx.tick(0.016); pk = Math.max(pk, fx.live); fly = Math.max(fly, bt.actors.filter(a => a.state === 'fly').length); }
console.log('strike battle: peak sprites', pk, 'of', fx.N, 'bombers in the air (peak)', fly, 'scorch marks', fx.scorch.filter(o => o.life > 0).length, 'nan', [...fx.pos].filter(v => !Number.isFinite(v)).length);
// v13: the crowd (gfx/crowd.js): the figures per step, every one on its own territory, finite numbers, the budget
globalThis.innerHeight = 900;                            // a screen: how tall a man stands on it decides his model
const crowd = new Crowd(land, spots, land.S);
crowd.pieces = tid => army.figs.filter(f => f.tid === tid).map(f => ({ kind: f.kind, x: f.o.x, y: f.o.y, z: f.o.z }));
state.terr[5].armies = 3; army.update(state, colors); crowd.setLevel(2); crowd.update(state, colors);
const perMan = MEN[state.mapId] ?? 1000;
for (const step of STEPS.keys()) {
  crowd._step(step);
  for (const tid of [3, 4, 5]) {
    const t0c = Date.now(), L = crowd.layoutNow(tid), men = state.terr[tid].armies * perMan;
    let bad = 0, off = 0, n = 0;
    for (const k of Object.values(L.kinds)) for (let i = 0; i < k.a.length; i++, n++) {
      for (let j = 0; j < 12; j++) if (!Number.isFinite(k.data[i * 12 + j])) bad++;
      if (k.data[i * 12 + 8] <= 0 || (i && k.a[i] < k.a[i - 1])) bad++;
      if (land.tidAt(spots[tid].banner.x + k.data[i * 12], spots[tid].banner.z + k.data[i * 12 + 2]) !== tid) off++;      // their places are kept from the fort
    }
    console.log('crowd', tid, 'armies', state.terr[tid].armies, 'men', men, 'budget', STEPS[step], 'drawn', L.drawn, 'instances', n, 'per step', L.levels.join('/'), 'spacing', L.u.toFixed(3), 'ms', Date.now() - t0c);
    assert(L.drawn > 0 && L.drawn <= Math.min(men, STEPS[step]), 'crowd: drawn outside the budget');
    assert.deepEqual(L.levels, L.expect, `crowd: figures per step (${PER.join('/')} a piece)`);
    assert(!bad, 'crowd: broken numbers'); assert(!off, 'crowd: figures off their territory');
  }
}
// a camera close over territory 3: built in slices of 2 ms, shown within the budget and the triangles; far away: nothing
const cam = new THREE.PerspectiveCamera(42, 1.6, 0.1, 2000), c3 = spots[3].banner, cnt = () => crowd.meshes.reduce((a, m) => a + m.count, 0);
let slices = 0;
crowd.cache.clear();                                    // built anew, a slice per frame
for (; slices < 800 && !crowd.figures; slices++) { cam.position.set(c3.x + (slices % 2) * 1e-3, c3.y + 1.5, c3.z + 1.2); cam.lookAt(c3.x, c3.y, c3.z); crowd.tick(0.016, cam, 2); }
const tris = crowd.meshes.reduce((a, m) => a + m.count * m.geometry.attributes.position.count / 3, 0);
console.log('crowd in view: slices', slices, 'figures', cnt(), 'triangles', tris, 'territory 3 shows', JSON.stringify(crowd.stats(3)));
assert(cnt() > 0 && cnt() <= STEPS.at(-1) && tris <= 600000, 'crowd: nothing shown or over the budget');
// before the men themselves: the nearest are the detailed models
{ const [mx, mz] = crowd.cache.get(3).at; cam.position.set(mx, c3.y + 1.2, mz + 1.5); cam.lookAt(mx, c3.y, mz); crowd.tick(0.016, cam, 2); }
assert(crowd.fineNow > 0 && crowd.fine.every(f => !f || f.mesh.count * f.mesh.geometry.attributes.position.count / 3 <= 1300000), 'crowd: nobody near in detail, or too many');
cam.position.set(c3.x, 140, c3.z + 70); cam.lookAt(c3.x, 0, c3.z); crowd.tick(0.016, cam, 150);
assert.equal(cnt(), 0, 'crowd: drawn while far away');
// every epoch fights at every size, by land and by sea, with its own pieces: a table without one of them breaks here, not in a game
for (const map of ['welt', 'mittelmeer', 'mesopotamien', 'nordamerika', 'bauernkrieg', 'imjin', 'weltraum', 'xuanzang', 'peloponnes', 'mongolen', 'emukrieg']) {
  bt.clear(); const home = state.mapId; state.mapId = map; army.update(state, colors);
  let most = 0;
  for (const force of [3, 9, 24, 60, 130]) for (const [from, to] of [[3, dId], [4, 5]]) {
    bt.start({ from, to, lossA: 2, lossD: 3, conquered: force % 2 === 0, rounds: 4, force, garrison: force, colorA: colors[0], colorD: colors[1] });
    for (let i = 0; i < 500; i++) { army.tick(0.016); bt.tick(0.016); fx.tick(0.016); most = Math.max(most, bt.actors.length); }
  }
  console.log('epoch', army.epoch, 'fights, most actors', most); assert(most > 4, map + ': nobody fights'); state.mapId = home;
}

// v14: below the board (gfx/near.js): the land's measure, the same man whoever draws him, squads on their owner's land, the budget, and the shaders as text
const { Near, curves, DOWN } = await import('./gfx/near.js'), { realm } = await import('./gfx/realm.js'), { K0 } = await import('./gfx/crowd.js');
for (const M of [2000, 8000, 43700, 210000]) {
  let last = null;
  for (let d = DOWN; d * M > 8; d /= 1.15) { const c = curves(d, M); for (const k of ['camp', 'symbol', 'flat', 'line']) if (last) assert(c[k] <= last[k] + 1e-9, k + ' grows on the way down'); if (last) assert(c.hue >= last.hue && c.man(2.3) <= last.man(2.3) + 1e-12, 'the way down turns back'); assert(d * M > 1300 || Math.abs(c.man(2.3) * M - 1.8) < 1e-6, 'a man is not his true size near the ground'); last = c; }
}
const nearLand = new Near(land, state.mapId, { latStep: 1.5 }, [{ x: 62, z: 22 }], []), nearArmy = new Army(state.terr.length, spots, land.S, land); nearArmy.crowd.setLevel(2); nearArmy.update(state, colors); nearLand.garrison(nearArmy, spots, i => colors[state.terr[i].owner]); nearLand._build();
const flat = src => src.replace(/#include <(\w+)>/g, (_, n) => flat(THREE.ShaderChunk[n] || '')), problems = [];
function inspect(name, text, uniforms) {
  const t = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''), say = m => problems.push(name + ': ' + m); if (/undefined|NaN|\[object/.test(t)) say('a hole in the text: ' + t.match(/.{0,50}(undefined|NaN|\[object).{0,30}/)[0]);
  for (const [a, b] of ['()', '{}', '[]']) if (t.split(a).length !== t.split(b).length) say(`${a}${b} do not match`);
  for (const m of t.matchAll(/smoothstep\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,/g)) if (+m[1] >= +m[2]) say('turned round: ' + m[0]);
  const told = new Set(); for (const m of t.matchAll(/(?:^|[;}\n])\s*(?:float|int|bool|void|uint|[iu]?vec[234])\s+(\w+)\([^()]*\)\s*\{/g)) { if (told.has(m[1])) continue; told.add(m[1]); const first = t.search(new RegExp('\\b' + m[1] + '\\s*\\(')); if (first < m.index) say('called before it is told: ' + m[1]); }
  const seen = new Set(); for (const m of t.matchAll(/^\s*(?:#if.*)?(?:[^;{}\n]*;\s*)*?/gm)); for (const m of t.matchAll(/uniform\s+(?:highp |lowp |mediump )?(\w+)\s+([^;]+);/g)) for (const n of m[2].split(',').map(v => v.replace(/\[[^\]]*\]/g, '').trim())) { if (!/^u[A-Z]/.test(n)) continue; if (seen.has(n)) say('told twice: ' + n); seen.add(n); if (!uniforms[n]) say('nobody gives: ' + n); }
  for (const n of new Set(t.match(/\bu[A-Z]\w*/g) || [])) if (!seen.has(n)) say('not told: ' + n);
}
const lib = { MeshLambertMaterial: 'lambert', MeshDepthMaterial: 'depth', MeshBasicMaterial: 'basic' }, done = new Set(), look = (name, m) => { if (!m || done.has(m)) return; done.add(m); if (m.isRawShaderMaterial || m.isShaderMaterial) { for (const s of ['vertexShader', 'fragmentShader']) inspect(name + ' ' + s, m[s], m.uniforms); return; } const L = THREE.ShaderLib[lib[m.type]], sh = { uniforms: { ...L.uniforms }, vertexShader: L.vertexShader, fragmentShader: L.fragmentShader }; m.onBeforeCompile(sh, null); for (const s of ['vertexShader', 'fragmentShader']) inspect(name + ' ' + s, flat(sh[s]), sh.uniforms); };
nearLand._castle(3, 1); nearLand.group.traverse(o => { look('near', o.material); look('near depth', o.customDepthMaterial); }); look('corners', nearLand.ground.maker.material); nearArmy.group.traverse(o => { look('army', o.material); look('army depth', o.customDepthMaterial); }); for (const o of [...land.near.flora, land.near.blobs]) look('board', o.material);
console.log('shaders read', done.size, 'problems', problems.length); for (const p of [...new Set(problems)].slice(0, 20)) console.log('  ', p); assert.equal(problems.length, 0, 'a shader below the board is not sound');
// the squads: each on land of its owner's territory or at sea, never a broken number; their men within the buffers; far away nothing at all
{ const eyeCam = new THREE.PerspectiveCamera(42, 1.5, 0.001, 900), T = state.terr[4], goal = new THREE.Vector3(T.x + 3, 0, T.z + 2); let most = 0; nearLand.ready = true; nearLand.slice = 1e4;
  for (const d of [3, 0.3, 0.02, 0.0005]) { eyeCam.position.set(goal.x, d * 0.75, goal.z + d * 0.66); eyeCam.lookAt(goal); for (let k = 0; k < 4; k++) nearLand.tick(0.016, eyeCam, goal, d, null); const s = nearLand.stats(); most = Math.max(most, s.tris);
    for (const q of nearLand.patrols.list) { assert([q.x, q.z, q.yaw].every(Number.isFinite), 'a squad nowhere'); if (q.sort !== 'fleet') assert.equal(land.tidAt(q.x / s.M, q.z / s.M), q.tid, 'a squad off its land'); }
    for (const [k, [m]] of Object.entries(nearLand.patrols.meshes)) { assert(m.n <= m.cap, k + ': too many'); for (let i = 0; i < m.n * 12; i++) assert(Number.isFinite(m.buf.array[i]), k + ': broken number'); }
    console.log('below the board', d, 'squads', nearLand.patrols.list.length, 'men', s.men, 'triangles', s.tris, 'things', s.things.join('/')); }
  assert(most < 1000000, 'below the board: over the budget'); eyeCam.position.set(goal.x, 60, goal.z + 40); nearLand.tick(0.016, eyeCam, goal, 72, null); assert(!nearLand.group.visible && land.ground.visible, 'from far up the board alone is drawn'); }
for (const id of ['welt', 'burg', 'unterwelt', 'weltraum', 'piraten', 'drachenwinter', 'europa1939']) { const r = realm(id, { latStep: 0.5 }); assert(r.metres > 100 && r.floor > 1, id + ': no measure'); }
