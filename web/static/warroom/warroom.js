// warroom.js -- the war room: a command bunker whose curved wall shows the games the arena just played.
//
//   /api/arena/recent  every 2 s ─▶ {t, build, map, rate, games_total, games: [[seed, players, winner seat, turns, trades, hash], …]}
//        a new tick ─▶ its games are dealt onto the wall's result tiles over the next 2 s (eight batches): the tile's
//                      cell of the atlas is drawn anew, it flashes in the winner's colour; the ticker band takes ten
//        some of them ─▶ the worker (replay-worker.js) plays the game again from its seed with the rules core and
//                      checks winner, turns, trades and hash against the arena ─▶ a verified battle
//                      ─▶ a LIVE screen plays it: the world map, territories changing owner turn by turn
//                      ─▶ its conquests warm the holo table's map (where battles are being won right now)
//        t older than 10 s, or no answer ─▶ the wall dims, nothing new starts, the panel says the arena is silent
//   /api/arena/unusual every 20 s ─▶ the latest window's most unusual games ─▶ the trophy screens under the vault: each is
//                      played again (verified like every battle) in a loop, labelled with why it is unusual
//   /api/arena         every 5 s ─▶ the board over the table: games per second, today, win share by seat, average turns
//   pointer over a screen ─▶ its facts;  click ─▶ the camera flies there and the game is played again large on its own
//        sharp screen (a game that does not reproduce shows its facts only and says so);  Esc ─▶ back
//
//   Only real games: a tile is a result of the arena, a battle is that game played again and verified. Nothing is made up.
//   Draw calls: one per kind (instanced tiles, live screens, their reflections, ribs, desks, operators, cables, cones …).
//
// === setup ===  === textures ===  === wall ===  === bunker ===  === table ===  === battles ===  === data ===
// === pointer ===  === loop ===
import * as THREE from '/vendor/three.module.min.js';
import { mapOnce } from '/site/map2d.js';

// === setup ===
const $ = id => document.getElementById(id);
const q = new URLSearchParams(location.search);
const PHONE = matchMedia('(max-width: 720px)').matches;
const COLS = PHONE ? 15 : 50, ROWS = PHONE ? 16 : 20, N = COLS * ROWS;         // the wall: 1000 result tiles, 240 on a phone
const R = 30, ARC = (PHONE ? 80 : 270) * Math.PI / 180, CW = R * ARC / COLS, CH = CW / 2, Y0 = 3, TOP = Y0 + ROWS * CH;
const css = getComputedStyle(document.documentElement);
const SEAT = [1, 2, 3, 4, 5, 6].map(i => css.getPropertyValue('--bw-p' + i).trim() || '#888888');
const BRONZE = css.getPropertyValue('--bw-lip').trim() || '#b88a4a', GOLD = css.getPropertyValue('--gold').trim() || '#e2b56c';
const nf = new Intl.NumberFormat('de-DE'), nf1 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
let calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
try { const s = localStorage.getItem('bollwerk.warroom.ruhig'); if (s !== null) calm = s === '1'; } catch { /* the default */ }

const canvas = $('room');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !PHONE, powerPreference: 'high-performance' });
let pixelCap = PHONE ? 1.5 : 2;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#04070b'); scene.fog = new THREE.Fog('#04070b', 60, 150);
const camera = new THREE.PerspectiveCamera(PHONE ? 70 : 58, 1, 0.5, 220);
const U = { uTime: { value: 0 }, uLive: { value: 0.35 }, uFlash: { value: 1 }, uSweep: { value: 0 }, uSweepOn: { value: 1 }, uFocus: { value: -1 }, uAlarm: { value: 0 }, uScroll: { value: 0 } };
scene.add(new THREE.HemisphereLight('#9fc4e8', '#06080c', 1.5));
const key = new THREE.DirectionalLight('#bcd8f0', 1.2); key.position.set(0, 40, 10); scene.add(key);
const basic = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });
const lit = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
const glow = (color, opacity) => basic(color, { transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
const M4 = new THREE.Matrix4(), P3 = new THREE.Vector3(), Q4 = new THREE.Quaternion(), S3 = new THREE.Vector3(1, 1, 1), E3 = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0);
/** n copies of a geometry around the room: place(i) -> [x, y, z, yaw, tilt?, scale?] */
function ring(geo, mat, n, place) {
  const im = new THREE.InstancedMesh(geo, mat, n);
  for (let i = 0; i < n; i++) { const [x, y, z, yaw, tilt = 0, s = 1] = place(i); im.setMatrixAt(i, M4.compose(P3.set(x, y, z), Q4.setFromEuler(E3.set(tilt, yaw, 0, 'YXZ')), S3.set(s, s, s))); }
  S3.set(1, 1, 1); im.frustumCulled = false; scene.add(im); return im;
}
const onWall = (a, r, y) => [r * Math.sin(a), y, -r * Math.cos(a)];

// === textures ===
// the result tiles' atlas: 32 x 32 cells of 64 x 32 px; tile i shows cell i (the seats as pips, the winner's lit,
// the turns as the big number, the trades small)
const AT = 32, PW = 64, PH = 32;
const atlas = document.createElement('canvas'); atlas.width = AT * PW; atlas.height = AT * PH;
const ax = atlas.getContext('2d');
const tex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; return t; };
const atlasTex = tex(atlas);
const winnerOf = g => (g[2] === null || g[2] === undefined || g[2] < 0 ? -1 : g[2]);      // seats count from 0 in the feed; "Platz" is seat + 1
function drawCell(i, g) {
  const x = (i % AT) * PW, y = Math.floor(i / AT) * PH;
  ax.fillStyle = '#0a121c'; ax.fillRect(x, y, PW, PH);
  if (!g) return;
  const players = g[1], win = winnerOf(g);
  ax.fillStyle = win >= 0 ? SEAT[win % 6] : '#3d4a5c'; ax.globalAlpha = 0.22; ax.fillRect(x, y, PW, PH); ax.globalAlpha = 1;
  ax.fillRect(x, y + PH - 4, PW, 4);
  for (let s = 0; s < players; s++) {
    ax.fillStyle = SEAT[s % 6]; ax.globalAlpha = s === win ? 1 : 0.45;
    ax.fillRect(x + 4 + s * 6, y + (s === win ? 4 : 6), 5, s === win ? 9 : 5);
  }
  ax.globalAlpha = 1; ax.fillStyle = '#f2f4f8'; ax.textBaseline = 'alphabetic';
  ax.font = '700 17px Barlow, Arial, sans-serif'; ax.textAlign = 'right'; ax.fillText(String(g[3]), x + PW - 4, y + 24);
  ax.font = '600 9px Barlow, Arial, sans-serif'; ax.textAlign = 'left'; ax.fillStyle = '#bcc6d3'; ax.fillText('⇄ ' + g[4], x + 4, y + 24);
}
// the live screens' atlas: 8 columns of 128 x 64 px, one cell per live screen (a small world map and a line under it)
const LIVE_COLS = PHONE ? 2 : 12, LIVE_ROWS = 3, L = LIVE_COLS * LIVE_ROWS, LW = 128, LH = 64, LAC = 8, LAR = Math.ceil(L / LAC);
const liveCv = document.createElement('canvas'); liveCv.width = LAC * LW; liveCv.height = LAR * LH;
const lx = liveCv.getContext('2d'); lx.fillStyle = '#06101a'; lx.fillRect(0, 0, liveCv.width, liveCv.height);
const liveTex = tex(liveCv);
// the trophy screens' atlas: 4 columns of 256 x 128 px (the map, and two lines: why the game is unusual, where it stands)
const TN = PHONE ? 4 : 12, TW = 256, TH = 128, TAC = 4, TAR = Math.ceil(TN / TAC);
const tropCv = document.createElement('canvas'); tropCv.width = TAC * TW; tropCv.height = TAR * TH;
const px3 = tropCv.getContext('2d'); px3.fillStyle = '#06101a'; px3.fillRect(0, 0, tropCv.width, tropCv.height);
const tropTex = tex(tropCv);
// the chosen battle's own screen: 1024 x 512, sharp
const focusCv = document.createElement('canvas'); focusCv.width = 1024; focusCv.height = 512;
const fx2 = focusCv.getContext('2d'), focusTex = tex(focusCv);
// the ticker band: the latest results as one line
const tickCv = document.createElement('canvas'); tickCv.width = 2048; tickCv.height = 64;
const tx = tickCv.getContext('2d'), tickTex = tex(tickCv); tickTex.wrapS = THREE.RepeatWrapping;
// the holo table's map: the land, lit by the conquests of the battles that run
const holoCv = document.createElement('canvas'); holoCv.width = 512; holoCv.height = 256;
const hx = holoCv.getContext('2d'), holoTex = new THREE.CanvasTexture(holoCv);

// === wall ===
const TILE_VS = `attribute float aCell; attribute vec4 aFlash; uniform float uGrid; varying vec2 vUv; varying vec2 vAt; varying vec4 vFlash; varying float vAng; varying float vCell;
  void main() { vUv = uv; vCell = aCell; float c = mod(aCell, uGrid), r = floor(aCell / uGrid);
    vAt = vec2((c + uv.x) / uGrid, 1.0 - (r + 1.0 - uv.y) / uRows); vFlash = aFlash;
    vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vAng = atan(w.x, -w.z);
    gl_Position = projectionMatrix * viewMatrix * w; }`.replace('uniform float uGrid;', 'uniform float uGrid; uniform float uRows;');
const TILE_FS = `uniform sampler2D uAtlas; uniform float uTime, uLive, uFlash, uSweep, uSweepOn, uFocus, uGain, uFrame; varying vec2 vUv; varying vec2 vAt; varying vec4 vFlash; varying float vAng; varying float vCell;
  void main() { vec3 c = texture2D(uAtlas, vAt).rgb;
    float scan = 0.84 + 0.16 * sin(vUv.y * 44.0 + uTime * 5.0);
    vec2 e = abs(vUv - 0.5) * 2.0; float m = max(e.x, e.y), edge = 1.0 - smoothstep(0.82, 1.0, m) * 0.55;
    float age = uTime - vFlash.a, f = age >= 0.0 ? exp(-age * 2.2) : 0.0;
    float d = abs(atan(sin(vAng - uSweep), cos(vAng - uSweep))), sweep = uSweepOn * 0.22 * smoothstep(0.22, 0.0, d);
    vec3 col = c * scan * edge * (uLive + sweep) * 1.7 + vFlash.rgb * f * uFlash * 1.5;
    col = mix(col, vec3(0.72, 0.54, 0.29) * (0.5 + uLive), uFrame * smoothstep(0.93, 0.96, m));                 // a live screen's bronze frame
    if (abs(vCell - uFocus) < 0.5) col = mix(col * 1.5, vec3(0.89, 0.71, 0.42), smoothstep(0.9, 0.94, m));
    gl_FragColor = vec4(col * uGain, 1.0); }`;
const tileMat = (atlasT, grid, rows, gain, frame, focus) => new THREE.ShaderMaterial({
  uniforms: { ...U, uFocus: focus ? U.uFocus : { value: -1 }, uAtlas: { value: atlasT }, uGrid: { value: grid }, uRows: { value: rows }, uGain: { value: gain }, uFrame: { value: frame } },
  vertexShader: TILE_VS, fragmentShader: TILE_FS, fog: false });
const quad = new THREE.PlaneGeometry(CW * 0.9, CH * 0.86);
const flashAttr = new THREE.InstancedBufferAttribute(new Float32Array(N * 4).fill(-100), 4);
quad.setAttribute('aCell', new THREE.InstancedBufferAttribute(Float32Array.from({ length: N }, (_, i) => i), 1)); quad.setAttribute('aFlash', flashAttr);
const wall = new THREE.InstancedMesh(quad, tileMat(atlasTex, AT, AT, 1, 0, true), N), wallMirror = new THREE.InstancedMesh(quad, tileMat(atlasTex, AT, AT, 0.3, 0, false), N); wallMirror.material.side = THREE.DoubleSide;
const pos = new Float32Array(N * 3), nrm = new Float32Array(N * 3);             // each tile's centre and the way it faces (for the camera)
for (let i = 0; i < N; i++) {
  const c = i % COLS, r = Math.floor(i / COLS), a = -ARC / 2 + (c + 0.5) / COLS * ARC, y = Y0 + (ROWS - 1 - r + 0.5) * CH;
  P3.set(R * Math.sin(a), y, -R * Math.cos(a));
  wall.setMatrixAt(i, M4.compose(P3, Q4.setFromAxisAngle(UP, -a), S3));
  pos.set([P3.x, P3.y, P3.z], i * 3); nrm.set([-Math.sin(a), 0, Math.cos(a)], i * 3);
  wallMirror.setMatrixAt(i, M4.compose(P3.setY(-y), Q4, S3.set(1, -1, 1))); S3.set(1, 1, 1);
}
// the live screens: blocks of 2 x 2 tiles, a little in front of the wall
const liveQuad = new THREE.PlaneGeometry(CW * 1.94, CH * 1.9), liveFlash = new THREE.InstancedBufferAttribute(new Float32Array(L * 4).fill(-100), 4);
liveQuad.setAttribute('aCell', new THREE.InstancedBufferAttribute(Float32Array.from({ length: L }, (_, i) => i), 1)); liveQuad.setAttribute('aFlash', liveFlash);
const liveWall = new THREE.InstancedMesh(liveQuad, tileMat(liveTex, LAC, LAR, 1.15, 1, false), L), liveMirror = new THREE.InstancedMesh(liveQuad, tileMat(liveTex, LAC, LAR, 0.3, 0, false), L); liveMirror.material.side = THREE.DoubleSide;
liveWall.material.uniforms.uLive = { value: 0.62 };                       // a battle that runs is shown at full light, whatever the tiles do
const covered = new Int16Array(N).fill(-1), livePos = new Float32Array(L * 3), liveNrm = new Float32Array(L * 3);
for (let j = 0; j < L; j++) {
  const c = PHONE ? 3 + 7 * (j % LIVE_COLS) : 2 + 4 * (j % LIVE_COLS), r = (PHONE ? 2 : 3) + (PHONE ? 5 : 6) * Math.floor(j / LIVE_COLS);
  const a = -ARC / 2 + (c + 1) / COLS * ARC, y = Y0 + (ROWS - 1 - r) * CH, rr = R - 0.14;
  P3.set(rr * Math.sin(a), y, -rr * Math.cos(a));
  liveWall.setMatrixAt(j, M4.compose(P3, Q4.setFromAxisAngle(UP, -a), S3));
  livePos.set([P3.x, P3.y, P3.z], j * 3); liveNrm.set([-Math.sin(a), 0, Math.cos(a)], j * 3);
  liveMirror.setMatrixAt(j, M4.compose(P3.setY(-y), Q4, S3.set(1, -1, 1))); S3.set(1, 1, 1);
  for (const dc of [0, 1]) for (const dr of [0, 1]) covered[(r + dr) * COLS + c + dc] = j;
}
const TROP_W = 4.6, TROP_R = R - 10, TROP_Y = TOP + 1.2, TROP_TILT = 0.3, TROP_COLS = PHONE ? 2 : 6;       // two rows over the middle of the wall, in the overview's sight
const tropQuad = new THREE.PlaneGeometry(TROP_W, TROP_W / 2), tropFlash = new THREE.InstancedBufferAttribute(new Float32Array(TN * 4).fill(-100), 4);
tropQuad.setAttribute('aCell', new THREE.InstancedBufferAttribute(Float32Array.from({ length: TN }, (_, i) => i), 1)); tropQuad.setAttribute('aFlash', tropFlash);
const tropWall = new THREE.InstancedMesh(tropQuad, tileMat(tropTex, TAC, TAR, 1.15, 1, false), TN);
tropWall.material.uniforms.uLive = { value: 0.62 };
const tropPos = new Float32Array(TN * 3), tropNrm = new Float32Array(TN * 3), tropRight = new Float32Array(TN * 3);
for (let k = 0; k < TN; k++) {
  const a = (-0.5 + (k % TROP_COLS + 0.5) / TROP_COLS) * (PHONE ? 0.62 : 1.92), x = TROP_R * Math.sin(a), z = -TROP_R * Math.cos(a), y = TROP_Y + Math.floor(k / TROP_COLS) * 2.65;
  tropWall.setMatrixAt(k, M4.compose(P3.set(x, y, z), Q4.setFromEuler(E3.set(TROP_TILT, -a, 0, 'YXZ')), S3));
  tropPos.set([x, y, z], k * 3); tropNrm.set([-Math.sin(a) * Math.cos(TROP_TILT), -Math.sin(TROP_TILT), Math.cos(a) * Math.cos(TROP_TILT)], k * 3); tropRight.set([Math.cos(a), 0, Math.sin(a)], k * 3);
}
ring(new THREE.BoxGeometry(0.07, 7, 0.07), lit('#0c0f14'), TN * 2, i => { const k = Math.floor(i / 2), sgn = i % 2 ? 1 : -1; return [tropPos[k * 3] + tropRight[k * 3] * sgn * TROP_W * 0.46, tropPos[k * 3 + 1] + 4.4, tropPos[k * 3 + 2] + tropRight[k * 3 + 2] * sgn * TROP_W * 0.46, 0]; });      // their hangers
for (const m of [wall, wallMirror, liveWall, liveMirror, tropWall]) { m.frustumCulled = false; scene.add(m); }
liveWall.renderOrder = 1;
// the chosen battle's screen, in front of its tile
const focusMesh = new THREE.Mesh(new THREE.PlaneGeometry(CW * 4.4, CW * 2.2), basic('#ffffff', { map: focusTex, fog: false }));
focusMesh.visible = false; focusMesh.renderOrder = 3; scene.add(focusMesh);
const focusFrame = new THREE.Mesh(new THREE.PlaneGeometry(CW * 4.56, CW * 2.36), basic(BRONZE, { fog: false })); focusFrame.visible = false; focusFrame.renderOrder = 2; scene.add(focusFrame);
// the ticker band along the wall's top
const ticker = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.1, R - 0.1, 1.15, 96, 1, true, Math.PI - ARC / 2, ARC), new THREE.ShaderMaterial({
  uniforms: { ...U, uMap: { value: tickTex } }, side: THREE.BackSide, fog: false,
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D uMap; uniform float uScroll, uLive; varying vec2 vUv;
    void main() { vec3 t = texture2D(uMap, vec2(fract((1.0 - vUv.x) * ${PHONE ? '1.2' : '4.0'} + uScroll), vUv.y)).rgb;
      gl_FragColor = vec4(vec3(0.03, 0.05, 0.08) + t * (0.6 + uLive), 1.0); }` }));
ticker.position.y = TOP + 0.95; scene.add(ticker);

// === bunker ===
// the shell behind the screens, the vault of ribbed concrete, the ring beams
scene.add(new THREE.Mesh(new THREE.CylinderGeometry(R + 0.4, R + 0.4, TOP + 6, 64, 1, true), lit('#141a22', { side: THREE.BackSide })).translateY((TOP + 6) / 2 - 1));
const VY = TOP + 5, VH = 12, VR = 8;
scene.add(new THREE.Mesh(new THREE.CylinderGeometry(VR, R + 0.4, VH, 64, 1, true), lit('#1b222c', { side: THREE.BackSide })).translateY(VY + VH / 2));
scene.add(new THREE.Mesh(new THREE.CircleGeometry(VR, 40).rotateX(Math.PI / 2), lit('#10151c')).translateY(VY + VH));
scene.add(new THREE.Mesh(new THREE.TorusGeometry(VR - 0.6, 0.22, 6, 48).rotateX(Math.PI / 2), basic('#bfe6ff', { fog: false })).translateY(VY + VH - 0.3));     // the lamp ring in the crown
{
  const slope = Math.hypot(R - VR, VH), th = Math.atan2(VH, R - VR), mid = (R + VR) / 2 - 0.5;
  ring(new THREE.BoxGeometry(0.9, 1.0, slope), lit('#2a323d'), PHONE ? 16 : 28, i => { const a = i / (PHONE ? 16 : 28) * 6.2832; return [...onWall(a, mid, VY + VH / 2 - 0.4), -a, -th]; });
  for (const [r, y] of [[R - 0.2, VY - 0.2], [(R + VR) / 2, VY + VH / 2 - 0.9], [VR + 0.4, VY + VH - 0.7]]) scene.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.42, 6, 72).rotateX(Math.PI / 2), lit('#313a46')).translateY(y));
}
for (const y of [Y0 - 0.25, TOP + 0.25, TOP + 1.65]) scene.add(new THREE.Mesh(new THREE.CylinderGeometry(R - 0.05, R - 0.05, 0.16, 96, 1, true, Math.PI - ARC / 2, ARC), basic(BRONZE, { side: THREE.BackSide })).translateY(y));
// the gantry over the wall: a steel walk with a railing, and two trusses across the room that carry the lamps
const GY = TOP + 2.6, STEEL = lit('#39434f', { side: THREE.DoubleSide });
scene.add(new THREE.Mesh(new THREE.RingGeometry(R - 3.6, R - 0.6, 96, 1, Math.PI / 2 - ARC / 2, ARC).rotateX(-Math.PI / 2), STEEL).translateY(GY));
for (const dy of [0.55, 1.1]) scene.add(new THREE.Mesh(new THREE.TorusGeometry(R - 3.6, 0.05, 4, 120, ARC).rotateX(Math.PI / 2).rotateY(ARC / 2 + Math.PI / 2), STEEL).translateY(GY + dy));
ring(new THREE.BoxGeometry(0.09, 1.1, 0.09), STEEL, PHONE ? 16 : 56, i => { const a = -ARC / 2 + i / ((PHONE ? 16 : 56) - 1) * ARC; return [...onWall(a, R - 3.6, GY + 0.55), -a]; });
ring(new THREE.BoxGeometry(0.5, 0.8, 2 * R - 1), STEEL, 2, i => [0, GY + 2.2, 0, i ? 0.62 : -0.62]);
ring(new THREE.BoxGeometry(0.16, 0.16, 2 * R - 1), STEEL, 4, i => [0, GY + (i < 2 ? 3.3 : 1.4), 0, i % 2 ? 0.62 : -0.62]);
// the lamps on the trusses and their cones of light: additive, bright at the lamp, gone at the floor
const LAMPS = (PHONE ? [[-0.62, 9], [0.62, 9]] : [[-0.62, -15], [-0.62, 12], [0.62, -15], [0.62, 12], [-0.62, -2], [0.62, -2]]).map(([yaw, d]) => [Math.sin(yaw) * d, GY + 1.7, Math.cos(yaw) * d]);
ring(new THREE.CylinderGeometry(0.5, 0.75, 0.6, 10), lit('#4a5562'), LAMPS.length, i => [...LAMPS[i], 0]);
const coneMat = new THREE.ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main() { vUv = uv; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform float uLive; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
    void main() { float rim = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);                    // the cone's middle is thick with light, its edge thin
      gl_FragColor = vec4(vec3(0.55, 0.78, 1.0) * rim * pow(vUv.y, 1.7) * (0.20 + 0.22 * uLive), 1.0); }` });
const CONE_H = GY + 1.4;
const cones = ring(new THREE.CylinderGeometry(0.45, 6.5, CONE_H, 24, 1, true), coneMat, LAMPS.length, i => [LAMPS[i][0], CONE_H / 2, LAMPS[i][2], 0]);
// the cable runs: sagging lines from the crown to the gantry
{
  const pts = Array.from({ length: 9 }, (_, k) => { const t = k / 8, r = VR - 0.5 + (R - 4 - VR) * t, y = VY + VH - 0.8 + (GY + 1.2 - (VY + VH - 0.8)) * t - Math.sin(t * Math.PI) * 3.2; return new THREE.Vector3(0, y, -r); });
  ring(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.07, 4), lit('#0c0f14'), PHONE ? 8 : 18, i => [0, 0, 0, i / (PHONE ? 8 : 18) * 6.2832 + 0.1]);
}
// the wet floor: dark, with rings, half see-through to the wall's reflection under it
const floor = new THREE.Mesh(new THREE.CircleGeometry(R + 0.4, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
  uniforms: U, transparent: true, fog: false,
  vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float uLive, uTime, uAlarm; varying vec2 vP;
    void main() { float r = length(vP), ring = smoothstep(0.06, 0.0, abs(fract(r / 4.0) - 0.5) - 0.44), a = atan(vP.x, -vP.y);
      float spoke = smoothstep(0.012, 0.0, abs(fract(a / 6.2832 * 24.0) - 0.5) - 0.488);
      vec3 c = vec3(0.022, 0.032, 0.048) + vec3(0.10, 0.16, 0.24) * (ring + spoke) * 0.35 + vec3(0.10, 0.22, 0.30) * smoothstep(13.0, 6.0, r) * 0.5;
      c += vec3(0.5, 0.04, 0.02) * uAlarm * (0.5 + 0.5 * sin(a * 2.0 - uTime * 6.0)) * 0.35;
      float puddle = 0.5 + 0.5 * sin(vP.x * 0.9 + sin(vP.y * 0.7) * 2.0) * sin(vP.y * 1.1);
      gl_FragColor = vec4(c, 0.74 + 0.16 * puddle); }` }));
floor.renderOrder = 2; scene.add(floor);
// the operators' rows: desks with a lit top, a figure at each, dark against the wall
{
  const rows = PHONE ? [[11.5, 5]] : [[12.5, 12], [18.5, 20]], n = rows.reduce((s, r) => s + r[1], 0), at = [];
  for (const [r, k] of rows) for (let i = 0; i < k; i++) at.push([-ARC * 0.42 + (i + 0.5) / k * ARC * 0.84, r]);
  if (PHONE) at.forEach(p => { p[0] *= 2.4; });
  ring(new THREE.BoxGeometry(2.5, 1.25, 1.0), lit('#222b36'), n, i => [...onWall(at[i][0], at[i][1], 0.62), -at[i][0]]);
  ring(new THREE.PlaneGeometry(2.1, 0.75), glow('#58c8f0', 0.6), n, i => [...onWall(at[i][0], at[i][1], 1.36), -at[i][0], -Math.PI / 2 + 0.5]);
  const body = new THREE.LatheGeometry([[0.40, 0], [0.46, 0.85], [0.5, 1.22], [0.2, 1.36], [0.17, 1.48], [0.25, 1.6], [0.25, 1.8], [0.13, 1.94], [0, 1.96]].map(p => new THREE.Vector2(p[0], p[1])), 10);
  ring(body, basic('#05080c'), n, i => [...onWall(at[i][0], at[i][1] - 1.25, 0), -at[i][0], 0, 0.9 + 0.2 * ((i * 7) % 5) / 5]);
}
// the alarm beacons on the gantry: red, they turn when a six-player battle ends
const BEACONS = [-0.42, -0.16, 0.16, 0.42].map(k => k * ARC);
ring(new THREE.CylinderGeometry(0.28, 0.34, 0.5, 10), basic('#5a0f0a'), BEACONS.length, i => [...onWall(BEACONS[i], R - 3.9, GY + 1.4), 0]);
const beamGeo = new THREE.ConeGeometry(1.5, 9, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0, -4.5);
const beams = new THREE.InstancedMesh(beamGeo, glow('#ff3b28', 0), BEACONS.length * 2); beams.frustumCulled = false; beams.visible = false; scene.add(beams);
// the sweeping light on the wall, and the dust
const fan = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, GY + 2, 0, -2.4, Y0, -R + 0.6, 2.4, Y0, -R + 0.6, 0, GY + 2, 0, -2.4, TOP, -R + 0.6, 2.4, TOP, -R + 0.6], 3)), glow('#9fdcff', 0.05));
fan.geometry.setIndex([0, 1, 2, 3, 4, 5]); scene.add(fan);
const dustN = PHONE ? 200 : 700, dp = new Float32Array(dustN * 3);
for (let i = 0; i < dustN; i++) { const a = Math.random() * 6.283, r = 2 + Math.random() * (R - 4); dp.set([r * Math.sin(a), 1 + Math.random() * (GY + 2), r * Math.cos(a)], i * 3); }
const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dp, 3)), new THREE.PointsMaterial({ color: '#9fc8e8', size: 0.12, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
scene.add(dust);

// === table ===
// a drum with a bronze rim; over it the world as a hologram (twice, the upper one fainter), a column of light, the board
const table = new THREE.Group(); scene.add(table);
table.add(new THREE.Mesh(new THREE.CylinderGeometry(7.6, 8.4, 1.7, 48), lit('#19212c')).translateY(0.85));
table.add(new THREE.Mesh(new THREE.TorusGeometry(7.6, 0.1, 6, 64).rotateX(Math.PI / 2), basic(BRONZE)).translateY(1.72));
table.add(new THREE.Mesh(new THREE.CircleGeometry(7.5, 48).rotateX(-Math.PI / 2), basic('#081520')).translateY(1.71));
table.add(new THREE.Mesh(new THREE.CylinderGeometry(8.8, 7.4, 8, 40, 1, true), glow('#3fb6e6', 0.045)).translateY(5.7));
const holoMat = k => new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime, uMap: { value: holoTex }, uLift: { value: k } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D uMap; uniform float uTime, uLift; varying vec2 vUv;
    void main() { vec4 m = texture2D(uMap, vUv); float scan = 0.75 + 0.25 * sin(vUv.y * 160.0 - uTime * 3.0);
      float pulse = smoothstep(0.03, 0.0, abs(fract(vUv.x - uTime * 0.07) - 0.5) - 0.47);
      vec3 land = vec3(0.20, 0.72, 1.0) * m.b * scan + vec3(0.6, 0.9, 1.0) * m.b * pulse * 0.4;
      vec3 hot = vec3(1.0, 0.62, 0.22) * m.r * (0.75 + 0.25 * sin(uTime * 7.0));                       // where battles are being won
      gl_FragColor = vec4((land * (1.0 - m.r * 0.6) + hot * 1.6) * (1.0 - uLift * 0.6), 1.0); }` });
for (const k of [0, 1]) table.add(new THREE.Mesh(new THREE.PlaneGeometry(13.4, 6.7).rotateX(-Math.PI / 2), holoMat(k)).translateY(2.6 + k * 0.55));
const board = document.createElement('canvas'); board.width = 1024; board.height = 500;
const bx = board.getContext('2d'), boardTex = tex(board);
const boardMesh = new THREE.Mesh(new THREE.PlaneGeometry(PHONE ? 7 : 12, (PHONE ? 7 : 12) * 500 / 1024), basic('#ffffff', { map: boardTex, side: THREE.DoubleSide, fog: false }));
boardMesh.position.set(0, 7, 0); table.add(boardMesh);
const BUDGET = 0.5;                            // cores the simulation may take (owner)
const num2 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** the CPU of the simulation: {sim, show} in cores (null: no report) -> {sum, words, state} */
function cpuLine(c) {
  const part = v => (typeof v === 'number' && Number.isFinite(v) ? num2.format(v) : 'keine Meldung'), both = typeof c.sim === 'number' && typeof c.show === 'number';
  const sum = both ? c.sim + c.show : null;
  return { sum, state: sum === null ? 'warn' : sum <= BUDGET ? 'ok' : sum <= BUDGET * 1.5 ? 'warn' : 'bad',
    words: `CPU: ${sum === null ? 'keine vollständige Meldung' : num2.format(sum) + ' von ' + nf1.format(BUDGET) + ' Kernen'} · Simulation ${part(c.sim)} · Schauräume ${part(c.show)}` };
}
const cpu = { sim: null, show: null };
let fair = [];                                 // /api/arena fairness: the seats' shares of the wins and their verdict
const VERDICT = { fair: ['unauffällig', '#7ee078'], auffaellig: ['auffällig', '#f7bd4a'], krass: ['krass', '#ff9a8c'], offen: ['noch offen', '#bcc6d3'] };
function drawBoard(a) {
  bx.fillStyle = '#0d1826'; bx.fillRect(0, 0, 1024, 500); bx.strokeStyle = BRONZE; bx.lineWidth = 3; bx.strokeRect(1.5, 1.5, 1021, 497);
  {                                              // the gauge: the load against the budget, the scale runs to 1.5 x the budget
    const c = cpuLine(cpu), x0 = 36, w = 952, y = 440, full = BUDGET * 1.5, colr = c.state === 'ok' ? '#7ee078' : c.state === 'bad' ? '#ff9a8c' : '#f7bd4a';
    bx.textBaseline = 'alphabetic'; bx.textAlign = 'left'; bx.fillStyle = '#f2f4f8'; bx.font = '600 22px Barlow, Arial, sans-serif'; bx.fillText(c.words, x0, y - 12, w);
    bx.fillStyle = '#1c2836'; bx.fillRect(x0, y, w, 26);
    if (c.sum !== null) { bx.fillStyle = colr; bx.fillRect(x0, y, w * Math.min(1, c.sum / full), 26); }
    bx.fillStyle = '#f2f4f8'; bx.fillRect(x0 + w * BUDGET / full - 2, y - 6, 4, 38);
    bx.font = '600 15px Barlow, Arial, sans-serif'; bx.fillStyle = '#bcc6d3'; bx.fillText('Grenze 0,5 Kerne', x0 + w * BUDGET / full + 8, y + 44);
  }
  bx.textBaseline = 'alphabetic'; bx.textAlign = 'left';
  if (!a) { bx.fillStyle = '#bcc6d3'; bx.font = '600 34px Barlow, Arial, sans-serif'; bx.fillText('Die Arena meldet keine Zahlen.', 40, 210); boardTex.needsUpdate = true; return; }
  bx.fillStyle = GOLD; bx.font = '400 30px Marcellus, Georgia, serif'; bx.fillText('ARENA', 36, 54);
  bx.fillStyle = '#f2f4f8'; bx.font = '700 64px Barlow, Arial, sans-serif'; bx.fillText(nf.format(Math.round(a.rate)), 36, 128);
  bx.fillStyle = '#bcc6d3'; bx.font = '600 24px Barlow, Arial, sans-serif'; bx.fillText('Partien je Sekunde', 36, 162);
  bx.fillStyle = '#f2f4f8'; bx.font = '700 40px Barlow, Arial, sans-serif'; bx.fillText(nf.format(a.today), 36, 232);
  bx.fillStyle = '#bcc6d3'; bx.font = '600 24px Barlow, Arial, sans-serif'; bx.fillText('heute', 36, 264);
  bx.font = '600 18px Barlow, Arial, sans-serif'; bx.fillStyle = '#ecc27c'; bx.fillText('Karte: wo in den nachgespielten', 36, 318); bx.fillText('Partien gerade erobert wird', 36, 342);
  (a.by_players || []).slice(0, 3).forEach((b, k) => {            // per table size: the win share of each seat, the average turns
    const x0 = 400, y = 62 + k * 112, w = 580, all = b.wins.reduce((s, v) => s + v, 0) || 1;
    bx.fillStyle = GOLD; bx.font = '400 22px Marcellus, Georgia, serif'; bx.fillText(b.players + ' SPIELER', x0, y);
    bx.fillStyle = '#bcc6d3'; bx.font = '600 20px Barlow, Arial, sans-serif'; bx.textAlign = 'right'; bx.fillText('Ø ' + nf1.format(b.avg_turns) + ' Züge', x0 + w, y); bx.textAlign = 'left';
    let x = x0;
    b.wins.forEach((v, s) => {
      const ww = w * v / all; bx.fillStyle = SEAT[s % 6]; bx.fillRect(x, y + 10, ww - 2, 34);
      bx.fillStyle = '#0a0d12'; bx.font = '700 18px Barlow, Arial, sans-serif'; if (ww > 46) bx.fillText(Math.round(100 * v / all) + ' %', x + 6, y + 34);
      x += ww;
    });
    const f = fair.find(v => v.players === b.players && (!v.map || v.map === 'welt')), word = f && VERDICT[f.verdict];
    bx.fillStyle = '#bcc6d3'; bx.font = '600 16px Barlow, Arial, sans-serif'; bx.fillText('Siege nach Platz · Auffälligkeiten nach Platz:', x0, y + 64);
    bx.fillStyle = word ? word[1] : '#bcc6d3'; bx.font = '700 16px Barlow, Arial, sans-serif'; bx.fillText(word ? word[0] + (f.verdict === 'fair' || f.verdict === 'offen' ? '' : ` (${nf1.format(f.deviation)} Punkte vom Gleichstand)`) : 'keine Meldung', x0 + 318, y + 64);
  });
  boardTex.needsUpdate = true;
}
drawBoard(null);

// === battles ===
// the map for the small pictures: per territory the pixels of its cells, for a picture w wide
let MAPDATA = null, NT = 0;
const heat = new Float32Array(64);
function layout(w, h) {
  const m = MAPDATA, SQ3 = Math.sqrt(3), k = Math.min(w / (m.W + 1), h / (m.H + 1)), ox = (w - (m.W + 1) * k) / 2, oy = (h - (m.H + 1) * k) / 2;
  return { k, cw: Math.max(1, Math.ceil(SQ3 * k)), ch: Math.max(1, Math.ceil(1.5 * k)),
    terr: m.terr.map(t => Int16Array.from(t.cells.flatMap(([c, r]) => [Math.round(ox + (SQ3 * (c + 0.5 * (r & 1)) + 0.5) * k - SQ3 * k / 2), Math.round(oy + (1.5 * r + 0.7) * k - 0.75 * k)]))) };
}
function fillTerr(ctx, lay, x0, y0, t, color) {
  ctx.fillStyle = color; const p = lay.terr[t];
  for (let i = 0; i < p.length; i += 2) ctx.fillRect(x0 + p[i], y0 + p[i + 1], lay.cw, lay.ch);
}
let layLive = null, layFocus = null, layHolo = null, layTrop = null;
const LIGHT = SEAT.map(c => '#' + new THREE.Color(c).lerp(new THREE.Color('#ffffff'), 0.6).getHexString());
/** a battle on a canvas: frame by frame, only the territories that changed are painted */
class Battle {
  constructor(rep, ctx, lay, x0, y0, w, h, big, label = '') { Object.assign(this, { rep, ctx, lay, x0, y0, w, h, big, label, f: -1, at: 0, done: false, hot: [] }); this.hitAt = new Map(); for (let i = 0; i < rep.hits.length; i += 2) { const l = this.hitAt.get(rep.hits[i]) || []; l.push(rep.hits[i + 1]); this.hitAt.set(rep.hits[i], l); } this.show(0); }
  owner(f, t) { return this.rep.frames[f * NT + t]; }
  show(f) {
    const { ctx, lay, x0, y0, rep } = this, first = this.f < 0;
    if (first) { ctx.fillStyle = '#071523'; ctx.fillRect(x0, y0, this.w, this.h); }
    for (const t of this.hot) fillTerr(ctx, lay, x0, y0, t, SEAT[this.owner(f, t) % 6]);            // last frame's flashes back to their colour
    this.hot = [];
    for (let t = 0; t < NT; t++) if (first || this.owner(f, t) !== this.owner(this.f, t)) fillTerr(ctx, lay, x0, y0, t, SEAT[this.owner(f, t) % 6]);
    for (let g = Math.max(1, this.f + 1); g <= f; g++) for (const t of this.hitAt.get(g) || []) { if (g === f && !calm) { fillTerr(ctx, lay, x0, y0, t, LIGHT[this.owner(f, t) % 6]); this.hot.push(t); } heat[t] += 1; }
    this.f = f; this.caption();
  }
  caption() {
    const { ctx, x0, y0, w, h, rep, big } = this, bh = big ? 62 : 13, end = this.f >= rep.turns, win = rep.winner;
    if (this.label && !big) {                    // a trophy: why it is unusual, and where the battle stands
      ctx.fillStyle = '#0d1826'; ctx.fillRect(x0, y0 + h - 30, w, 30); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      ctx.fillStyle = GOLD; ctx.font = '700 12px Barlow, Arial, sans-serif'; ctx.fillText(this.label, x0 + 5, y0 + h - 21, w - 10);
      ctx.fillStyle = end ? SEAT[win % 6] : '#f2f4f8'; ctx.font = '600 10px Barlow, Arial, sans-serif';
      ctx.fillText(end ? `Sieger: Platz ${win + 1} · ${rep.row[1]} Spieler · geprüft` : `Zug ${this.f} von ${rep.turns} · ${rep.row[1]} Spieler`, x0 + 5, y0 + h - 8, w - 10);
      ctx.fillStyle = GOLD; ctx.fillRect(x0, y0 + h - 30, w * this.f / rep.turns, 2);
      return;
    }
    ctx.fillStyle = end ? SEAT[win % 6] : '#0d1826'; ctx.fillRect(x0, y0 + h - bh, w, bh);
    ctx.fillStyle = end ? '#0a0d12' : '#f2f4f8'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.font = big ? '700 30px Barlow, Arial, sans-serif' : '700 10px Barlow, Arial, sans-serif';
    ctx.fillText(end ? `Sieger: Platz ${win + 1}` : `Zug ${this.f}`, x0 + (big ? 22 : 4), y0 + h - bh / 2 + 1);
    ctx.textAlign = 'right'; ctx.fillText(big ? `Partie ${rep.row[0]} · ${rep.row[1]} Spieler · ${rep.turns} Züge · geprüft` : `${rep.turns} Z`, x0 + w - (big ? 22 : 4), y0 + h - bh / 2 + 1);
    if (!end) { ctx.fillStyle = GOLD; ctx.fillRect(x0, y0 + h - bh, w * this.f / rep.turns, big ? 4 : 2); }
  }
  /** -> true when the picture changed */
  step(dt, speed) {
    if (this.done) return false;
    this.at += dt * speed; const f = Math.max(0, Math.min(this.rep.turns, Math.floor(this.at)));
    if (f === this.f) return false;
    this.show(f); if (f >= this.rep.turns) this.done = true;
    return true;
  }
}
// the worker and the replays it returns
const replay = { ready: [], pending: 0, played: 0, differing: 0, on: null, why: '', asked: new Set(), want: new Map(), id: 0 };
let worker = null;
try {
  worker = new Worker('/warroom/replay-worker.js?v=1', { type: 'module' });
  worker.onmessage = (e) => {
    const d = e.data;
    if ('ready' in d) { replay.on = d.ready; replay.why = d.why || ''; paint(); return; }
    const w = replay.want.get(d.id); replay.want.delete(d.id); if (!w) return;
    if (!w.focus && w.trophy === undefined) replay.pending--;
    replay.played++; if (!d.ok) replay.differing++;
    const rep = { ...d, row: w.row };
    if (w.trophy !== undefined) { const s = trophies[w.trophy]; if (s.row === w.row) { s.rep = d.ok ? rep : null; s.state = d.ok ? 'ok' : 'differs'; s.b = null; s.hold = 0; if (!d.ok) trophyNote(s); if (focus && focus.g === w.row) startFocus(rep); } }
    else if (w.focus) { if (focus && focus.g === w.row) startFocus(rep); } else if (d.ok && replay.ready.length < 24) replay.ready.push(rep);
  };
  worker.onerror = (e) => { replay.on = false; replay.why = e.message || 'der Nachspieler startet nicht'; paint(); };
} catch (e) { replay.on = false; replay.why = String(e.message || e); }
function ask(row, isFocus, trophy) { if (!worker || replay.on === false) return; const id = ++replay.id; replay.want.set(id, { row, focus: isFocus, trophy }); if (!isFocus && trophy === undefined) replay.pending++; worker.postMessage({ id, row }); }
const lives = Array.from({ length: L }, (_, j) => ({ j, b: null, hold: 0 }));
// the trophies: the latest window's most unusual games, each played again in a loop under its label
const trophies = Array.from({ length: TN }, (_, k) => ({ k, u: null, row: null, rep: null, b: null, state: '', hold: 0 }));
let unusual = null, unusualT = -1;
const WHY = { kurz: 'extrem kurz', lang: 'extrem lang', viele_tausche: 'viele Kartentausche', wenige_tausche: 'wenige Kartentausche' };
/** score = -log10 of the share of games this far out: 2 -> "eine von 100" */
const oneIn = sc => { const n = Math.pow(10, sc), m = Math.pow(10, Math.max(0, Math.floor(Math.log10(n)) - 1)); return 'eine von ' + nf.format(Math.max(1, Math.round(n / m) * m)); };
const whyLine = u => `${WHY[u.why] || u.why}: ${/tausche/.test(u.why) ? u.trades + ' Tausche in ' + u.turns + ' Zügen' : u.turns + ' Züge'} · ${oneIn(u.score)}${u.least_seat ? ' · seltenster Platz siegt' : ''}`;
function trophyNote(s) {                        // a trophy without a battle: its label and why nothing plays
  const x = (s.k % TAC) * TW, y = Math.floor(s.k / TAC) * TH;
  px3.fillStyle = '#071523'; px3.fillRect(x, y, TW, TH); if (!s.u) { tropTex.needsUpdate = true; return; }
  px3.textAlign = 'center'; px3.textBaseline = 'middle'; px3.fillStyle = GOLD; px3.font = '700 13px Barlow, Arial, sans-serif'; px3.fillText(whyLine(s.u), x + TW / 2, y + 44, TW - 12);
  px3.fillStyle = '#f2f4f8'; px3.font = '600 11px Barlow, Arial, sans-serif'; px3.fillText(facts(s.row).slice(0, 3).join(' · '), x + TW / 2, y + 66, TW - 12);
  px3.fillStyle = '#bcc6d3'; px3.fillText(s.state === 'differs' ? 'nicht nachspielbar: nur die Eckdaten' : s.state === 'off' ? 'nur die Eckdaten' : 'wird nachgespielt …', x + TW / 2, y + 86, TW - 12);
  tropTex.needsUpdate = true;
}
function tickTrophies(dt) {                    // -> true when their atlas changed
  if (!layTrop) return false;
  let dirty = false;
  for (const s of trophies) {
    if (!s.rep) continue;
    if (s.b && !s.b.done) { if (s.b.step(dt, calm ? 5 : 11)) { dirty = true; if (s.b.done) { col.set(SEAT[s.rep.winner % 6]); tropFlash.setXYZW(s.k, col.r, col.g, col.b, U.uTime.value); tropFlash.needsUpdate = true; s.hold = 4; } } continue; }
    s.hold -= dt;
    if (s.hold <= 0) { s.b = new Battle(s.rep, px3, layTrop, (s.k % TAC) * TW, Math.floor(s.k / TAC) * TH, TW, TH, false, whyLine(s.u)); s.b.at = -1; dirty = true; }
  }
  return dirty;
}
async function pollUnusual() {
  if (document.hidden) return;
  try {
    const r = await fetch(`/api/arena/unusual?limit=${TN}&windows=1`, { cache: 'no-store' }), d = r.ok ? await r.json() : null;
    unusual = d && Array.isArray(d.games) ? d : null;
    const t = unusual && unusual.windows && unusual.windows[0] ? unusual.windows[0].t : -1;
    if (unusual && t !== unusualT) {             // a new window: its most unusual games take the screens
      unusualT = t;
      trophies.forEach((s, k) => {
        const u = unusual.games[k] || null;
        Object.assign(s, { u, row: u ? [u.seed, u.players, u.winner, u.turns, u.trades, u.hash] : null, rep: null, b: null, hold: 0, state: !u ? '' : replay.on === false ? 'off' : 'wait' });
        trophyNote(s); if (u && replay.on !== false) ask(s.row, false, k);
      });
    }
  } catch { unusual = null; }
  paint();
}
let alarmAt = -100;
function tickLives(dt) {                       // -> true when the live atlas changed
  if (!layLive) return false;
  let dirty = false; const speed = calm ? 4 : 9;
  for (const s of lives) {
    if (s.b && !s.b.done) { if (s.b.step(dt, speed)) { dirty = true; if (s.b.done) ended(s); } continue; }
    s.hold -= dt;
    if (s.hold <= 0 && replay.ready.length && live()) {
      const rep = replay.ready.shift();
      s.b = new Battle(rep, lx, layLive, (s.j % LAC) * LW, Math.floor(s.j / LAC) * LH, LW, LH, false); s.b.at = -Math.random() * 3; s.hold = 1.8 + Math.random(); dirty = true;
    }
  }
  return dirty;
}
const col = new THREE.Color();
function ended(s) {
  const g = s.b.rep.row; col.set(SEAT[s.b.rep.winner % 6]);
  liveFlash.setXYZW(s.j, col.r, col.g, col.b, U.uTime.value); liveFlash.needsUpdate = true;
  if (g[1] === 6 && U.uTime.value - alarmAt > 7 && !calm && live()) alarmAt = U.uTime.value;              // a six-player battle ends: the beacons turn
}
let focusBattle = null;
function startFocus(rep) {
  if (!rep.ok || !layFocus) { focusNote(rep.ok ? 'Die Karte lädt noch.' : 'Diese Partie ließ sich hier nicht nachspielen: zu sehen sind nur ihre Eckdaten.'); if (focus) { focus.state = rep.ok ? 'wait' : 'differs'; showDetail(); } return; }
  focusBattle = new Battle(rep, fx2, layFocus, 0, 0, 1024, 512, true); focusBattle.at = -0.6; focus.state = 'ok'; focus.rep = rep; focusTex.needsUpdate = true; showDetail();
}
function focusNote(text) {
  fx2.fillStyle = '#071523'; fx2.fillRect(0, 0, 1024, 512); fx2.fillStyle = '#f2f4f8'; fx2.font = '600 30px Barlow, Arial, sans-serif'; fx2.textAlign = 'center'; fx2.textBaseline = 'middle';
  fx2.fillText(text, 512, 256, 960); focusTex.needsUpdate = true;
}
function drawHolo() {                           // blue: the land; red: the territories' heat (conquests in the battles that run)
  if (!layHolo) return;
  hx.fillStyle = '#000'; hx.fillRect(0, 0, 512, 256);
  let top = 1e-6;                                // only the hottest few glow
  for (let t = 0; t < NT; t++) top = Math.max(top, heat[t]);
  for (let t = 0; t < NT; t++) { const h = Math.pow(heat[t] / top, 3); fillTerr(hx, layHolo, 0, 0, t, `rgb(${Math.round(255 * h)},0,${150 + (t * 37) % 100})`); heat[t] *= 0.72; }
  holoTex.needsUpdate = true;
}
mapOnce('welt').then(map => {
  MAPDATA = map; NT = map.terr.length;
  layLive = layout(LW, LH - 13); layFocus = layout(1024, 450); layHolo = layout(512, 256); layTrop = layout(TW, TH - 30); drawHolo();
}).catch(() => { replay.on = false; replay.why = 'die Karte fehlt'; });

// === data ===
const shown = new Array(N).fill(null);        // the game on each tile
let lastT = 0, recent = null, recentOk = null, status = null, queue = [];
function deal(batch) {                         // put the next games on their tiles: draw the cells, start the flashes
  const now = U.uTime.value; let n = 0;
  while (queue.length && n < batch) {
    const [i, g] = queue.pop(); n++;
    if (covered[i] >= 0 || (focus && i === focus.i && focus.j < 0)) continue;         // under a live screen, or the tile he is looking at
    shown[i] = g; drawCell(i, g);
    const w = winnerOf(g); col.set(w >= 0 ? SEAT[w % 6] : '#5a6a80');
    flashAttr.setXYZW(i, col.r, col.g, col.b, now + Math.random() * 0.12);
  }
  if (n) { atlasTex.needsUpdate = true; flashAttr.needsUpdate = true; }
}
const facts = g => { const w = winnerOf(g); return [`Partie ${g[0]}`, `${g[1]} Spieler`, w >= 0 ? `Sieger Platz ${w + 1}` : 'kein Sieger', `${g[3]} Züge`, `${g[4]} ${g[4] === 1 ? 'Tausch' : 'Tausche'}`]; };
function drawTicker(games) {
  tx.fillStyle = '#000'; tx.fillRect(0, 0, 2048, 64); tx.textBaseline = 'middle'; tx.textAlign = 'left'; tx.font = '600 34px Barlow, Arial, sans-serif';
  let x = 16;
  for (const g of games) {
    const w = winnerOf(g); tx.fillStyle = w >= 0 ? SEAT[w % 6] : '#888'; tx.fillRect(x, 16, 14, 32); x += 26;
    const s = facts(g).join(' · '); tx.fillStyle = '#e8eef6'; tx.fillText(s, x, 34); x += tx.measureText(s).width + 46;
    if (x > 1900) break;
  }
  tickTex.needsUpdate = true;
}
const live = () => recentOk === true && recent && Date.now() / 1000 - recent.t <= 10;
async function pollRecent() {
  if (document.hidden) return;
  try {
    const r = await fetch('/api/arena/recent', { cache: 'no-store' });
    if (!r.ok) { recentOk = false; return paint(); }
    const d = await r.json();
    if (!d || !Array.isArray(d.games)) { recentOk = false; return paint(); }
    recentOk = true; recent = d;
    if (d.t !== lastT && Date.now() / 1000 - d.t <= 10 && d.games.length) {
      lastT = d.t;
      const order = Array.from({ length: N }, (_, i) => i);                 // which tiles take the new games: a shuffle
      for (let i = N - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      const step = Math.max(1, d.games.length / N);                         // fewer tiles than games: an even sample of the tick, every table size
      queue = Array.from({ length: Math.min(N, d.games.length) }, (_, k) => [order[k], d.games[Math.floor(k * step)]]);
      drawTicker(Array.from({ length: 12 }, () => d.games[Math.floor(Math.random() * d.games.length)]));
    }
  } catch { recentOk = false; }
  paint();
}
async function pollStatus() {
  if (document.hidden) return;
  try { const r = await fetch('/api/arena', { cache: 'no-store' }); const d = r.ok ? await r.json() : null; status = d && d.arena || null; fair = d && Array.isArray(d.fairness) ? d.fairness : []; } catch { status = null; fair = []; }
  cpu.sim = status && typeof status.cpu_share === 'number' ? status.cpu_share : null;
  try { const r = await fetch('/api/status', { cache: 'no-store' }), d = r.ok ? await r.json() : null; cpu.show = d && d.arena && typeof d.arena.cpu_share === 'number' ? d.arena.cpu_share : null; } catch { cpu.show = null; }
  drawBoard(status); paint();
}
/** the panel: the state in words, the figures */
function paint() {
  const st = $('state'), dot = st.firstElementChild, txt = st.lastElementChild, ok = live();
  let words;
  if (recentOk === null) words = 'verbindet …';
  else if (!recentOk) words = 'Die Arena meldet keine Einzelpartien: die Wand bleibt dunkel.';
  else if (!ok) words = `Die Arena schweigt seit ${nf.format(Math.round(Date.now() / 1000 - recent.t))} s: die Wand zeigt den letzten Stand.`;
  else words = 'Die Arena läuft: jede Partie auf der Wand ist eben gespielt worden.';
  txt.textContent = words; st.className = 'bw-state ' + (ok ? 'ok' : recentOk === null ? '' : 'warn'); dot.className = 'bw-dot ' + (ok ? 'ok' : recentOk === null ? '' : 'warn');
  if (!ok) queue = [];
  const battles = replay.on === false ? 'nicht möglich' + (replay.why ? ' (' + replay.why + ')' : '') : replay.on === null ? 'startet …'
    : `${nf.format(replay.played)}${replay.differing ? ', davon ' + nf.format(replay.differing) + ' abweichend' : ', alle geprüft'}`;
  const rows = [['Partien je Sekunde', recent && ok ? nf.format(Math.round(recent.rate)) : status ? nf.format(Math.round(status.rate)) : '–'],
    ['gespielt', recent && recentOk ? nf.format(recent.games_total) : status ? nf.format(status.games) : '–'],
    ['Ergebnisse auf der Wand', nf.format(shown.reduce((n, g) => n + (g ? 1 : 0), 0))], ['Schlachten laufen', nf.format(lives.reduce((n, s) => n + (s.b ? 1 : 0), 0)) + ' von ' + L],
    ['nachgespielt', battles], ['Karte', recent && recent.map === 'welt' ? 'Schlacht um die Kontinente' : recent && recent.map ? recent.map : '–']];
  $('figures').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  $('unusual').textContent = unusual && unusual.windows && unusual.windows[0] ? `Ungewöhnliche Partien: ${nf.format(unusual.windows[0].games)} im letzten Fenster gespeichert` : 'Ungewöhnliche Partien: keine Meldung';
  if (unusual && unusual.criteria && !$('criteria').dataset.done) { $('criteria').dataset.done = '1'; $('criteria').hidden = false; $('criteria-list').textContent = `Gespeichert wird das ungewöhnlichste Prozent jedes Fensters von ${Math.round((unusual.window_s || 300) / 60)} Minuten: ` + Object.values(unusual.criteria).join('; ') + '. Die ungewöhnlichsten hängen als Schirme unter dem Gewölbe.'; }
  const c = cpuLine(cpu), el = $('cpu'); el.textContent = c.words; el.className = 'bw-state ' + c.state;
}

// === pointer ===
const tip = $('tip'), detail = $('detail');
let hover = null, focus = null, yaw = 0, pitch = 0, yawTo = 0, pitchTo = 0, drag = null;      // focus: {i, j, g, state, rep}
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
/** the tile under a point of the window: the ray against the wall's cylinder, no mesh is tested */
function pick(x, y) {
  ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  const o = ray.ray.origin, d = ray.ray.direction, a = d.x * d.x + d.z * d.z, b = 2 * (o.x * d.x + o.z * d.z), c = o.x * o.x + o.z * o.z - R * R, disc = b * b - 4 * a * c;
  if (a < 1e-9 || disc < 0) return null;
  const t = (-b + Math.sqrt(disc)) / (2 * a); if (t <= 0) return null;
  const px = o.x + d.x * t, py = o.y + d.y * t, pz = o.z + d.z * t, ang = Math.atan2(px, -pz);
  const cc = Math.floor((ang + ARC / 2) / ARC * COLS), rr = ROWS - 1 - Math.floor((py - Y0) / CH);
  return cc < 0 || cc >= COLS || rr < 0 || rr >= ROWS ? null : rr * COLS + cc;
}
/** the trophy screen under a point of the window, or null: the ray against each screen's plane */
function pickTrophy(x, y) {
  ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  const o = ray.ray.origin, d = ray.ray.direction; let best = null, bt = 1e9;
  for (let k = 0; k < TN; k++) {
    const i = k * 3, den = d.x * tropNrm[i] + d.y * tropNrm[i + 1] + d.z * tropNrm[i + 2];
    if (den > -1e-4) continue;
    const t = ((tropPos[i] - o.x) * tropNrm[i] + (tropPos[i + 1] - o.y) * tropNrm[i + 1] + (tropPos[i + 2] - o.z) * tropNrm[i + 2]) / den;
    if (t <= 0 || t > bt) continue;
    const hx = o.x + d.x * t - tropPos[i], hy = o.y + d.y * t - tropPos[i + 1], hz = o.z + d.z * t - tropPos[i + 2], u = hx * tropRight[i] + hz * tropRight[i + 2], v2 = hx * hx + hy * hy + hz * hz - u * u;
    if (Math.abs(u) <= TROP_W / 2 && v2 <= TROP_W * TROP_W / 16) { best = k; bt = t; }
  }
  return best;
}
/** what a click at a point of the window means: {key, g (the game's row), p, n (where it hangs), i, j | trophy} or null */
function target(x, y) {
  const k = pickTrophy(x, y);
  if (k !== null) return trophies[k].row ? { key: 't' + k, trophy: k, g: trophies[k].row, p: [tropPos[k * 3], tropPos[k * 3 + 1], tropPos[k * 3 + 2]], n: [tropNrm[k * 3], tropNrm[k * 3 + 1], tropNrm[k * 3 + 2]] } : null;
  const i = pick(x, y), g = gameAt(i);
  if (!g) return null;
  const j = covered[i], src = j >= 0 ? livePos : pos, n3 = j >= 0 ? liveNrm : nrm, q3 = (j >= 0 ? j : i) * 3;
  return { key: j >= 0 ? 'l' + j : 'i' + i, i, j, g, p: [src[q3], src[q3 + 1], src[q3 + 2]], n: [n3[q3], 0, n3[q3 + 2]] };
}
/** the game a tile stands for: its own result, or the battle of the live screen over it */
const gameAt = i => (i === null ? null : covered[i] >= 0 ? (lives[covered[i]].b ? lives[covered[i]].b.rep.row : null) : shown[i]);
function showTip(tg, x, y) {
  if (!tg || focus) { tip.hidden = true; return; }
  const f = facts(tg.g), more = tg.trophy !== undefined ? ' · ' + whyLine(trophies[tg.trophy].u) : tg.j >= 0 ? ' · wird nachgespielt (geprüft)' : '';
  tip.innerHTML = `<b></b> · <span></span>`; tip.firstChild.textContent = f[0]; tip.lastChild.textContent = f.slice(1).join(' · ') + more;
  tip.hidden = false; tip.style.transform = `translate(${Math.min(x + 14, innerWidth - tip.offsetWidth - 8)}px, ${Math.max(50, y - 34)}px)`;
}
function showDetail() {
  if (!focus) { detail.hidden = true; return; }
  const g = focus.g, w = winnerOf(g), f = facts(g);
  const note = focus.state === 'ok' ? `Nachgespielt aus dem Startwert und geprüft: Sieger, Züge und Tausche${focus.rep.hashed ? ' und die Prüfsumme des Endstands' : ''} stimmen mit der Arena überein.`
    : focus.state === 'differs' ? 'Diese Partie ließ sich hier nicht nachspielen (das Ergebnis weicht ab): zu sehen sind nur die Eckdaten der Arena.'
      : focus.state === 'off' ? 'Das Nachspielen ist in diesem Browser nicht möglich: zu sehen sind die Eckdaten der Arena.' : 'Die Partie wird aus ihrem Startwert nachgespielt …';
  detail.innerHTML = `<h2></h2><div class="seats">${Array.from({ length: g[1] }, (_, s) => `<span style="background:${SEAT[s % 6]}" class="${s === w ? 'won' : ''}" title="Platz ${s + 1}${s === w ? ': Sieger' : ''}">${s + 1}</span>`).join('')}</div>
    <dl><dt>Spieler</dt><dd>${g[1]} Computer</dd><dt>Sieger</dt><dd>${w >= 0 ? 'Platz ' + (w + 1) : 'keiner'}</dd><dt>Züge</dt><dd>${nf.format(g[3])}</dd><dt>Kartentausche</dt><dd>${nf.format(g[4])}</dd><dt>Startwert</dt><dd>${g[0]}</dd></dl>
    <p class="why"></p><p></p><div class="row">${focus.state === 'ok' ? '<button class="bw-btn" type="button" id="again">noch einmal abspielen</button>' : ''}<button class="bw-btn" type="button" id="back">zur Übersicht</button></div>`;
  const u = focus.trophy !== undefined ? trophies[focus.trophy].u : null, why = detail.querySelector('.why');
  why.hidden = !u;
  if (u) why.textContent = `Ungewöhnlich: ${unusual && unusual.criteria && unusual.criteria[u.why] || WHY[u.why] || u.why} (${oneIn(u.score)}, Wert ${num2.format(u.score)})${u.least_seat && unusual && unusual.criteria ? '; ' + unusual.criteria.platz : ''}.`;
  detail.firstChild.textContent = f[0]; detail.querySelector('p:not(.why)').textContent = note; detail.hidden = false;
  $('back').onclick = () => setFocus(null);
  const again = $('again'); if (again) again.onclick = () => startFocus(focus.rep);
}
function setFocus(tg) {
  focusBattle = null; document.body.classList.toggle('focus', !!tg);
  if (!tg) { focus = null; U.uFocus.value = -1; focusMesh.visible = focusFrame.visible = false; $('home').hidden = true; detail.hidden = true; tip.hidden = true; return; }
  focus = { ...tg, state: replay.on === false ? 'off' : 'wait', rep: null };
  U.uFocus.value = tg.i !== undefined && tg.j < 0 ? tg.i : -1; tip.hidden = true; $('home').hidden = false;
  const y = Math.max(CW * 1.3, tg.p[1]);
  for (const [m, d] of [[focusFrame, 0.5], [focusMesh, 0.56]]) { m.position.set(tg.p[0] + tg.n[0] * d, y + tg.n[1] * d, tg.p[2] + tg.n[2] * d); m.lookAt(m.position.x + tg.n[0], m.position.y + tg.n[1], m.position.z + tg.n[2]); m.visible = true; }
  focusNote(replay.on === false ? 'Nur die Eckdaten: das Nachspielen ist hier nicht möglich.' : 'Die Partie wird nachgespielt …');
  showDetail();
  const have = tg.trophy !== undefined ? trophies[tg.trophy] : null;
  if (have && have.rep) startFocus(have.rep); else if (have && have.state === 'differs') startFocus({ ok: false }); else if (replay.on !== false) ask(tg.g, true);
}
canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw: yawTo, pitch: pitchTo, moved: false }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => {
  if (drag) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 6) drag.moved = true;
    if (drag.moved && !focus) { yawTo = Math.max(-ARC / 2 + 0.3, Math.min(ARC / 2 - 0.3, drag.yaw - dx * 0.004)); pitchTo = Math.max(-0.4, Math.min(0.45, drag.pitch + dy * 0.003)); tip.hidden = true; }
    return;
  }
  hover = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointerup', e => { const d = drag; drag = null; if (d && !d.moved) { const tg = target(e.clientX, e.clientY); setFocus(focus && (!tg || tg.key === focus.key) ? null : tg); } });
canvas.addEventListener('pointerleave', () => { hover = null; tip.hidden = true; });
addEventListener('keydown', e => { if (e.key === 'Escape') setFocus(null); });
$('home').onclick = () => setFocus(null);
const calmBtn = $('calm');
function setCalm(v) {
  calm = v; calmBtn.classList.toggle('on', v); calmBtn.setAttribute('aria-pressed', String(v));
  try { localStorage.setItem('bollwerk.warroom.ruhig', v ? '1' : '0'); } catch { /* not remembered */ }
  govern(0);
}
calmBtn.onclick = () => setCalm(!calm);

// === loop ===
const perf = { ms: 16, tris: 0, calls: 0, step: 0, tiles: N, live: L };
/** the governor: when frames run long, effects go first, then the resolution (step 0 … 4); "ruhig" turns motion off */
function govern(up) {
  perf.step = Math.max(0, Math.min(4, perf.step + up));
  dust.visible = !calm && perf.step < 1; fan.visible = !calm && perf.step < 2; U.uSweepOn.value = fan.visible ? 1 : 0;
  cones.visible = perf.step < 2; wallMirror.visible = liveMirror.visible = perf.step < 3;
  pixelCap = perf.step >= 4 ? 0.75 : perf.step >= 3 ? 1 : PHONE ? 1.5 : 2;
  U.uFlash.value = calm ? 0.3 : 1;
  resize();
}
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, pixelCap)); renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
const HOME = new THREE.Vector3(0, PHONE ? 14 : 11, PHONE ? 22 : 27), eye = HOME.clone(), look = new THREE.Vector3(0, 11, -R), eyeTo = new THREE.Vector3(), lookTo = new THREE.Vector3();
let last = performance.now(), slow = 0, dealAt = 0, hudAt = 0, liveAt = 0, liveDirty = false, holoAt = 0, askAt = 0, tropAt = 0, tropDirty = false;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = now - last, dt = Math.min(0.05, raw / 1000); last = now;
  U.uTime.value += dt; const t = U.uTime.value;
  if (raw < 500) { perf.ms += (raw - perf.ms) * 0.05; if (perf.ms > 24) slow += Math.min(0.5, raw / 1000); else slow = Math.max(0, slow - dt); }
  if (slow > 2 && perf.step < 4 && q.get('gov') !== '0') { slow = 0; govern(1); }        // ?gov=0: a test looks at the full picture, however slow
  // the data's rhythm: eight batches of results per tick; the battles step with the frames, their atlas goes up a few times a second
  if (now - dealAt > (perf.step >= 4 ? 500 : 250)) { dealAt = now; if (queue.length) deal(Math.ceil(N / (perf.step >= 4 ? 4 : 8))); }
  if (tickLives(dt)) liveDirty = true;
  if (tickTrophies(dt)) tropDirty = true;
  if (tropDirty && now - tropAt > 140) { tropAt = now; tropDirty = false; tropTex.needsUpdate = true; }
  if (liveDirty && now - liveAt > (perf.step >= 3 ? 250 : 110)) { liveAt = now; liveDirty = false; liveTex.needsUpdate = true; }
  if (focusBattle && focusBattle.step(dt, calm ? 4 : 7)) focusTex.needsUpdate = true;
  if (now - holoAt > 600) { holoAt = now; drawHolo(); }
  if (now - askAt > 150) {                       // keep a few verified battles in store: games of the latest tick, any table size
    askAt = now;
    if (replay.on && live() && recent.games.length && replay.pending < 3 && replay.ready.length < Math.min(10, L)) ask(recent.games[Math.floor(Math.random() * recent.games.length)], false);
  }
  U.uLive.value += ((live() ? 0.62 : 0.2) - U.uLive.value) * Math.min(1, dt * 3);
  if (!calm) U.uScroll.value += dt * 0.012;
  // the alarm: the beacons' beams turn for a few seconds
  const al = Math.max(0, 1 - (t - alarmAt) / 3.5); U.uAlarm.value = al; beams.visible = al > 0;
  if (al > 0) {
    beams.material.opacity = 0.22 * al;
    BEACONS.forEach((a, i) => { const [x, y, z] = onWall(a, R - 3.9, GY + 1.6); for (const k of [0, 1]) beams.setMatrixAt(i * 2 + k, M4.compose(P3.set(x, y, z), Q4.setFromEuler(E3.set(0.25, t * 5 + i + k * Math.PI, 0, 'YXZ')), S3)); });
    beams.instanceMatrix.needsUpdate = true;
  }
  // the camera: the overview (a slow sway, the pointer turns it) or the flight to one screen
  yaw += (yawTo - yaw) * Math.min(1, dt * 6); pitch += (pitchTo - pitch) * Math.min(1, dt * 6);
  if (focus) {
    const d = (PHONE ? 19 : 12.5) * CW / 2.83, y = Math.max(CW * 1.3, focus.p[1]);                 // far enough that the screen stands between the two panels
    eyeTo.set(focus.p[0] + focus.n[0] * d, y + focus.n[1] * d, focus.p[2] + focus.n[2] * d); lookTo.set(focus.p[0], y - (PHONE ? 5.5 : 0), focus.p[2]);
  } else {
    const sway = calm ? 0 : Math.sin(t * 0.11) * 0.16, a = yaw + sway;
    eyeTo.copy(HOME); if (!calm) eyeTo.y += Math.sin(t * 0.17) * 0.4;
    lookTo.set(eyeTo.x + Math.sin(a) * 30, eyeTo.y + (PHONE ? -7 : 1.5) - pitch * 30, eyeTo.z - Math.cos(a) * 30);
  }
  const k = 1 - Math.exp(-dt * (calm ? 30 : 3.2));
  eye.lerp(eyeTo, k); look.lerp(lookTo, k); camera.position.copy(eye); camera.lookAt(look);
  if (!calm) { U.uSweep.value = Math.sin(t * 0.23) * ARC / 2; fan.rotation.y = -U.uSweep.value; dust.rotation.y = t * 0.012; }
  boardMesh.lookAt(camera.position.x, boardMesh.position.y, camera.position.z);
  if (hover && !drag) { showTip(target(hover.x, hover.y), hover.x, hover.y); hover = null; }
  renderer.render(scene, camera);
  perf.tris = renderer.info.render.triangles; perf.calls = renderer.info.render.calls;
  if (now - hudAt > 1000) {
    hudAt = now; paint();
    if (q.get('perf') === '1') { const p = $('perf'); p.hidden = false; p.textContent = `${nf1.format(perf.ms)} ms je Bild · ${nf.format(perf.tris)} Dreiecke · ${perf.calls} Aufrufe\nStufe ${perf.step} · Auflösung x${pixelCap} · ${N} Ergebnisse, ${L} Schlachten`; }
  }
}
for (let i = 0; i < N; i++) drawCell(i, null);
atlasTex.needsUpdate = true;
setCalm(calm); paint();
pollRecent(); pollStatus(); pollUnusual(); setInterval(pollRecent, 2000); setInterval(pollStatus, 5000); setInterval(pollUnusual, 20000);
if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('700 17px Barlow'), document.fonts.load('30px Marcellus')]).then(() => { for (let i = 0; i < N; i++) drawCell(i, shown[i]); atlasTex.needsUpdate = true; drawBoard(status); }).catch(() => {});
requestAnimationFrame(frame);
const project = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; };
window.warroom = { perf, shown, lives, trophies, replay, pick, pickTrophy, target, live, projectTrophy: k => project(tropPos[k * 3], tropPos[k * 3 + 1], tropPos[k * 3 + 2]), project: i => project(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), projectLive: j => project(livePos[j * 3], livePos[j * 3 + 1], livePos[j * 3 + 2]),
  get focus() { return focus && { key: focus.key, state: focus.state, seed: focus.g[0], frame: focusBattle ? focusBattle.f : -1 }; }, alarm() { alarmAt = U.uTime.value; } };
