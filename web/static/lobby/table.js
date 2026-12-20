// A small, independent title scene using the same renderer as the board.
import * as T from '/vendor/three.module.min.js';
import { falling } from './fall.js?v=3';
import { Pace, storedLevel, storeLevel, fpsMeter } from '/gfx/pace.js?v=1';
/** out of sight, or the tutorial plays in a window over the page: picture and music rest */
const asleep = () => document.hidden || document.documentElement.classList.contains('tutored');

/** the name cut in stone: the outline of the drawn logo (its first path), raised with a bevel and lit by the table's own lights.
 *  -> a mesh whose (0,0) is the top left of the drawing's viewBox, x to the right, y up; one unit is one of the drawing's */
function carve(text) {
  const box = text.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number), d = text.match(/<path[^>]*\sd="([^"]+)"/)[1];
  const rings = d.split(/(?=M)/).map(part => { let x = 0, y = 0; const pts = []; for (const [, c, a] of part.matchAll(/([Mlz])([^Mlz]*)/g)) { const n = (a.match(/-?\d*\.?\d+/g) || []).map(Number); if (c === 'M') { x = n.shift(); y = n.shift(); pts.push(new T.Vector2(x - box[0], box[1] - y)); } for (let i = 0; c === 'l' && i < n.length; i += 2) { x += n[i]; y += n[i+1]; pts.push(new T.Vector2(x - box[0], box[1] - y)); } } return pts; }).filter(p => p.length > 2);
  const area = p => T.ShapeUtils.area(p), big = Math.sign(area(rings.reduce((a, b) => Math.abs(area(a)) > Math.abs(area(b)) ? a : b)));
  const inside = (q, p) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i].y > q.y) !== (p[j].y > q.y) && q.x < (p[j].x - p[i].x) * (q.y - p[i].y) / (p[j].y - p[i].y) + p[i].x) k = !k; return k; };
  const shapes = rings.filter(p => Math.sign(area(p)) === big).map(p => new T.Shape(p));
  for (const h of rings.filter(p => Math.sign(area(p)) !== big)) shapes.filter(s => inside(h[0], s.getPoints())).sort((a, b) => Math.abs(area(a.getPoints())) - Math.abs(area(b.getPoints())))[0]?.holes.push(new T.Path(h));
  const geometry = new T.ExtrudeGeometry(shapes, { depth: 40, bevelEnabled: true, bevelThickness: 34, bevelSize: 20, bevelSegments: 2, curveSegments: 1 });
  const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({ color: 0xf3e3c2, roughness: .46, metalness: .1, emissive: 0x1c140b, transparent: true, fog: false }));
  mesh.renderOrder = 9; mesh.userData.width = box[2];
  // the shadow it throws on what lies behind, soft, as the drawing had (its drop-shadow)
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'), f = g.createRadialGradient(128,32,0,128,32,128);
  f.addColorStop(0,'rgba(9,14,20,.88)'); f.addColorStop(.6,'rgba(9,14,20,.6)'); f.addColorStop(1,'rgba(9,14,20,0)'); g.setTransform(1,0,0,.25,0,24); g.fillStyle = f; g.fillRect(0,-96,256,256);
  const shade = new T.Mesh(new T.PlaneGeometry(box[2]*1.2,box[3]*2.2),new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  shade.position.set(box[2]/2,-box[3]/2-box[3]*.08,-60); shade.renderOrder = 8; mesh.add(shade);
  return mesh;
}

function pieces(scene, paper) {
  const ivory = 0xead8af, brass = 0xc49953, slate = 0x233440, wine = 0xa92b26;
  const grain = paper.clone();
  grain.colorSpace = T.NoColorSpace;
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.repeat.set(.17,.17);
  const stone = new T.MeshStandardMaterial({ roughness: .61, bumpMap: grain, bumpScale: .024 });
  const contact = new T.PlaneGeometry(1,1);
  const shade = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 v; void main(){ v=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 v; void main(){ gl_FragColor=vec4(.04,.018,.01,.84*(1.-smoothstep(.24,.5,length(v)))); }`
  });
  const metal = new T.MeshStandardMaterial({ roughness: .32, metalness: .48 });
  const box = new T.BoxGeometry(), round = new T.CylinderGeometry(1, 1, 1, 48);
  const cone = new T.CylinderGeometry(.035, 1, 1, 48), ball = new T.SphereGeometry(1, 40, 28);
  // a pawn's body, turned on a lathe: wide at the foot, drawn in to the neck under its collar
  const body = new T.LatheGeometry(Array.from({ length: 19 },(_,i) => new T.Vector2(.34+.66*(1-i/18)**2.3,i/18-.5)),64);
  const batches = new Map(), transform = new T.Object3D();
  const tokens = [], meshes = [];
  // What holds together when it falls is one chunk (fall.js, ruin.js): its shapes are what others bump into. null: it stays.
  let chunk = null;
  function solid(shapes) {
    chunk = { shapes, parts: [] };
    tokens.at(-1).chunks.push(chunk);
  }
  function part(geometry, color, x, y, z, w, h, d = w, angle = 0) {
    const material = color === brass ? metal : stone;
    const key = geometry.id + '/' + material.id;
    if (!batches.has(key)) batches.set(key, { geometry, material, parts: [] });
    transform.position.set(x, y, z);
    transform.scale.set(w, h, d);
    transform.rotation.y = angle;
    transform.updateMatrix();
    batches.get(key).parts.push([transform.matrix.clone(), new T.Color(color), tokens.length - 1, chunk]);
  }
  /** the corners of rings [height, radius] round an upright axis */
  const rings = (x,z,list) => list.flatMap(([y,r]) => Array.from({ length: 12 },(_,i) => [x+Math.sin(i*Math.PI/6)*r,y,z+Math.cos(i*Math.PI/6)*r]).flat());
  function base(x, z, r, color) {
    tokens.push({ x, z, r, parts: [], chunks: [] }); chunk = null;
    if (r < 1) solid([['cyl',x,.124*r,z,r,.248*r],['hull',rings(x,z,[[.2*r,.62*r],[1.5*r,.12*r]])],['hull',rings(x,z,[[1.2*r,.2*r],[1.4*r,.38*r],[1.62*r,.44*r],[1.84*r,.38*r],[2.06*r,.1*r]])]]);
    const shadow = new T.Mesh(contact,shade);
    shadow.rotation.x = -Math.PI/2;
    shadow.position.set(x,.004,z);
    shadow.scale.setScalar(r*3.1);
    scene.add(shadow); tokens.at(-1).shadow = shadow;
    for (const [radius, y, h, c] of [[1,.05,.1,color],[.98,.11,.025,brass],[.92,.16,.08,color],[.87,.21,.03,brass],[.84,.235,.025,color]]) {
      part(round, c, x, y*r, z, radius*r, h*r);
    }
  }
  function tower(x, z, r, height, roof) {
    const top = .25 + height, low = top-.505, crown = top-.215;
    // The shaft is built of drums; a joint lies under a dark ring, so nobody sees it before it breaks.
    const joints = [.55+.135*Math.floor((low-.55)/.135+.001)];
    while (joints[0] > .9) joints.unshift(joints[0]-.27);
    if (joints[0] > .6) joints.unshift(.55);
    const cuts = [.25,...joints,crown];
    for (let k=0; k<cuts.length-1; k++) {
      const from = cuts[k], to = cuts[k+1];
      solid([['cyl',x,(from+to)/2,z,r*(k ? 1 : 1.06),to-from]]);
      part(round, ivory, x, (from+to)/2, z, r, to-from);
      if (!k) {
        part(round, ivory, x, .345, z, r*1.14, .19);
        part(round, brass, x, .45, z, r*1.12, .028);
      }
      for (let y=.55; y<top-.24; y+=.135) if (y > from-.01 && y < to-.01) part(round, 0xbc9d74, x,y,z,r*1.004,.006);
      if (k === cuts.length-2) for (let i=0; i<10; i+=2) {
        const a = i * Math.PI / 5;
        part(box, slate, x+Math.sin(a)*r, top-.38, z+Math.cos(a)*r, .046,.19,.014,a);
        part(box, ivory, x+Math.sin(a)*r, top-.49, z+Math.cos(a)*r, .079,.02,.036,a);
      }
    }
    solid([['cyl',x,top-.14,z,r,.15],['cyl',x,top-.004,z,r*1.2,.123]]);
    part(round, ivory, x, (crown+top)/2, z, r, top-crown);
    for (const [offset, scale, h, color] of [[-.19,1.07,.05,brass],[-.12,1.12,.09,ivory],[-.03,1.22,.11,ivory],[.04,1.24,.035,brass]]) {
      part(round, color, x, top+offset, z, r*scale, h);
    }
    for (let i=0; i<10; i++) {
      const a = i * Math.PI / 5, mx = x+Math.sin(a)*r, mz = z+Math.cos(a)*r;
      solid([['box',mx,top+.109,mz,r*.34,.102,r*.39,a]]);
      part(box, ivory, mx, top+.095, mz, r*.34,.13,r*.39,a);
    }
    if (!roof) return;
    solid([['hull',rings(x,z,[[top+.0575,r*.78],[top+.17,r*.86],[top+roof,.01]])]]);
    part(cone, slate, x, top+roof/2, z, r*1.14, roof);
    for (let i=1;i<6;i++) part(round,brass,x,top+roof*i/6,z,r*1.14*(1-i/6+.04),.012);
    part(ball, brass, x, top+roof, z, .045,.065);
  }
  /** a wall's stone between two corners; trim: how much of its ends a tower hides */
  function block(x0, x1, y0, y1, z0, z1, trim = [0,0,0,0]) {
    const x = (x0+x1)/2, y = (y0+y1)/2, z = (z0+z1)/2;
    solid([['box',(x0+trim[0]+x1-trim[1])/2,y,(z0+trim[2]+z1-trim[3])/2,x1-x0-trim[0]-trim[1],y1-y0,z1-z0-trim[2]-trim[3]]]);
    part(box, ivory, x,y,z,x1-x0,y1-y0,z1-z0);
  }
  base(0,0,1,slate);
  tower(-.17,-.16,.33,1.64,.77);
  tower(.34,-.26,.19,1.29,.62);
  for (const x of [-.49,.49]) {
    tower(x,.37,.185,.88,0);
    // side walls: two courses, the joints of the upper one between those of the lower
    for (const [y0,y1,at] of [[.248,.58,[-.39,-.13,.1,.39]],[.58,.91,[-.39,-.24,0,.39]]])
      for (let i=0;i<3;i++) block(x-.12,x+.12,y0,y1,at[i],at[i+1],[0,0,0,i === 2 ? .14 : 0]);
  }
  // the front: the gate is one stone with its arch
  block(-.145,.145,.248,.76,.25,.53);
  part(box, slate, 0,.44,.535,.24,.39,.018);
  part(ball, slate, 0,.63,.535,.12,.12,.015);
  for (let i=-2; i<=2; i++) part(box, brass, i*.041,.44,.548,.009,.38,.01);
  for (const side of [-1,1]) for (const [y0,y1] of [[.248,.5],[.5,.76]]) {
    const inner = side*.145, outer = side*.49;
    block(Math.min(inner,outer),Math.max(inner,outer),y0,y1,.25,.53,side < 0 ? [.1,0,0,0] : [0,.1,0,0]);
  }
  for (const [x0,x1] of [[-.49,-.22],[-.22,.22],[.22,.49]]) block(x0,x1,.76,.89,.25,.53,[x0 < -.4 ? .1 : 0,x1 > .4 ? .1 : 0,0,0]);
  for (let i=-2; i<=2; i++) block(i*.145-.044,i*.145+.044,.89,1.005,.255,.525);
  solid([['cyl',-.17,3.04,-.16,.02,.75]]);
  part(round, brass, -.17,2.95,-.16,.014,.82);
  part(ball, brass, -.17,3.37,-.16,.038,.058);
  for (const [x,z,r,c] of [[-2.25,.84,.42,wine],[2.25,-.64,.48,slate],[-1.95,-2.62,.35,wine],
    [1.73,2.41,.4,slate],[-3.4,2.7,.45,wine],[3.6,1.1,.38,slate],[.95,-3.6,.33,ivory]]) {
    base(x,z,r,c);
    part(body,c,x,.83*r,z,.67*r,1.42*r);
    part(round,brass,x,1.22*r,z,.39*r,.115*r);
    part(ball,c,x,1.62*r,z,.44*r,.44*r);
  }
  for (const {geometry, material, parts} of batches.values()) {
    const mesh = new T.InstancedMesh(geometry,material,parts.length);
    mesh.userData.tokens = parts.map(([matrix,color,id,chunk],i) => {
      mesh.setMatrixAt(i,matrix); mesh.setColorAt(i,color);
      const piece = { mesh, i, matrix, chunk };
      tokens[id].parts.push(piece); chunk?.parts.push(piece);
      return id;
    });
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.boundingSphere = new T.Sphere(new T.Vector3(),12);  // the whole table: nobody reckons it anew while stones fly
    meshes.push(mesh);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }
  const cloth = new T.PlaneGeometry(1,.38,32,8);
  const flag = new T.Mesh(cloth,new T.MeshStandardMaterial({ color: wine, side: T.DoubleSide }));
  flag.position.set(-.17,3.09,-.16);
  flag.castShadow = true;
  scene.add(flag);
  const p = cloth.attributes.position;
  function wave(time) {
    for (let i=0; i<p.count; i++) {
      const u = cloth.attributes.uv.getX(i), v = cloth.attributes.uv.getY(i) - .5;
      const wave = u * 8 - time*1.7;
      p.setXYZ(i, u - Math.pow(u,6)*(.5-Math.abs(v))*.41, v*.38 - .09*u + Math.sin(wave)*.04*u, Math.cos(wave)*.16*u);
    }
    p.needsUpdate = true;
    cloth.computeVertexNormals();
  }
  return { wave, tokens, meshes, flag };
}

/** far behind the castle a small ship sails round with its lantern. Struck, it blows up and goes down; after a while another comes */
function vessel() {
  const ship = new T.Group(), wood = new T.MeshStandardMaterial({ color: 0x6b4326, roughness: .7 }), cloth = new T.MeshStandardMaterial({ color: 0xf0e2c0, roughness: .9, side: T.DoubleSide, emissive: 0xf0d9a6, emissiveIntensity: .16 });
  const side = new T.Shape(); side.moveTo(-.34,.16); side.quadraticCurveTo(-.3,0,-.2,0); side.lineTo(.16,0); side.quadraticCurveTo(.32,.02,.4,.17); side.quadraticCurveTo(.1,.07,-.22,.12); side.lineTo(-.34,.16);
  const hull = new T.Mesh(new T.ExtrudeGeometry(side,{ depth: .1, bevelEnabled: true, bevelThickness: .035, bevelSize: .02, bevelSegments: 3, curveSegments: 10 }),wood); hull.position.z = -.05; ship.add(hull);
  const mast = new T.CylinderGeometry(.009,.013,1,8);
  for (const [x,h] of [[-.14,.46],[.1,.54]]) { const m = new T.Mesh(mast,wood); m.scale.y = h; m.position.set(x,.1+h/2,0); ship.add(m); }
  for (const [x,y,w,h] of [[-.12,.36,.24,.22],[.13,.3,.3,.2],[.13,.51,.22,.16]]) {      // three sails, full of wind
    const g = new T.PlaneGeometry(w,h,8,6), p = g.attributes.position; for (let i=0;i<p.count;i++) p.setZ(i,(1-(2*p.getX(i)/w)**2)*(1-(2*p.getY(i)/h)**2*.5)*.06); g.computeVertexNormals();
    const s = new T.Mesh(g,cloth); s.rotation.y = Math.PI/2; s.position.set(x,y,0); ship.add(s);
  }
  const lamp = new T.Mesh(new T.SphereGeometry(.022,12,10),new T.MeshBasicMaterial({ color: 0xffd58a, fog: false, toneMapped: false })), light = new T.PointLight(0xffb45c,1.5,1.8); lamp.position.set(-.33,.25,0); light.position.set(-.36,.3,.1); ship.add(lamp,light);
  const reach = new T.Mesh(new T.SphereGeometry(.46,10,8),new T.MeshBasicMaterial({ visible: false })); reach.position.y = .25; ship.add(reach);      // what a hand may strike: more than the little thing itself
  const at = t => [1.1+3.7*Math.sin(t*.05+.75), -3.7+.6*Math.cos(t*.1+.9)];
  function sail(t) { const [x,z] = at(t), [nx,nz] = at(t+.4); ship.position.set(x,.015+Math.sin(t*1.1)*.012,z); ship.rotation.set(Math.sin(t*.9)*.05,Math.atan2(-(nz-z),nx-x),Math.sin(t*.7)*.035); light.intensity = 1.5+Math.sin(t*5)*.18+Math.sin(t*8.3)*.12; }
  // what flies when it is struck: its own spars and sails, splinters, and fire that soon dies
  const splint = new T.BoxGeometry(.09,.014,.02), spark = new T.SphereGeometry(.035,8,6), bits = [], fly = [];
  for (let i=0;i<26;i++) { const fire = i > 13, m = new T.Mesh(fire ? spark : splint,fire ? new T.MeshBasicMaterial({ color: i%2 ? 0xffb648 : 0xff6a2a, transparent: true, fog: false, toneMapped: false, blending: T.AdditiveBlending, depthWrite: false }) : wood); m.visible = false; ship.add(m); bits.push(m); }
  const rigging = ship.children.filter(c => c.isMesh && ![hull,lamp,reach,...bits].includes(c)).map(m => ({ m, at: m.position.clone(), turn: m.rotation.clone() }));
  let hit = -1;                                          // the moment it was struck, in seconds; -1: it sails
  const WAY = 5, GONE = 16;                              // seconds until it has gone down, until the next one comes
  function strike(t) {
    if (hit >= 0) return false;
    hit = t; fly.length = 0; const r = (a,b) => a+Math.random()*(b-a);
    for (const m of [...bits,...rigging.map(x => x.m)]) { const own = !bits.includes(m); if (!own) { m.visible = true; m.position.set(r(-.2,.2),.14,0); m.scale.setScalar(r(.6,1.5)); } fly.push({ m, own, from: m.position.clone(), v: new T.Vector3(r(-1,1)*(own ? .5 : 1.1),r(.7,own ? 1.3 : 2.1),r(-1,1)*(own ? .4 : .9)), spin: new T.Vector3(r(-5,5),r(-5,5),r(-5,5)) }); }
    return true;
  }
  /** -> is it going down just now? */
  function steer(t) {
    if (hit < 0) { sail(t); return false; }
    const s = t-hit;
    if (s > GONE) { hit = -1; for (const { m, at, turn } of rigging) { m.position.copy(at); m.rotation.copy(turn); m.visible = true; } for (const m of bits) m.visible = false; hull.visible = lamp.visible = true; ship.rotation.set(0,0,0); sail(t); return false; }
    light.intensity = s < .12 ? 26 : Math.max(0,11*Math.exp(-s*1.5)+Math.sin(t*31)*Math.exp(-s)*.9); light.distance = s < WAY ? 5 : 1.8; lamp.visible = false;
    ship.position.y = .015-Math.max(0,s-.5)**1.6*.05; ship.rotation.z = -Math.min(1,s*.26)*.95; ship.rotation.x = Math.sin(s*1.7)*.12; hull.visible = s < WAY;
    for (const { m, own, from, v, spin } of fly) { const y = from.y+v.y*s-1.7*s*s; m.position.set(from.x+v.x*s,y,from.z+v.z*s); m.rotation.set(spin.x*s,spin.y*s,spin.z*s); m.visible = y > -.12 && s < 2.6; if (!own && m.material.transparent) m.material.opacity = Math.max(0,1-s*1.15); }
    return s < WAY;
  }
  ship.scale.setScalar(.95); sail(0);
  return { ship, steer, strike, reach };
}

/** name: the drawn logo (an img of an SVG): from now on it is cut in the scene, where the drawing stands, and the drawing makes room */
export async function mount(canvas, name = null) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' });
  if (!context) return;
  const paper = await new T.TextureLoader().loadAsync('/lobby/chart.webp?v=1');
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(29,1,.1,65);
  scene.background = new T.Color(0x090e14);
  scene.fog = new T.Fog(0x090e14,10.5,17);
  paper.colorSpace = T.SRGBColorSpace;
  paper.anisotropy = 4;
  const chart = new T.Mesh(new T.PlaneGeometry(28,28),new T.MeshStandardMaterial({ map: paper, roughness: .88 }));
  // Soften the far edge and foreground like a close-focus miniature lens.
  chart.material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      float blur = smoothstep(0.65, 4.5, abs(vViewPosition.z - 11.6));
      diffuseColor *= texture2D(map, vMapUv, blur * 3.8);
    `);
  };
  chart.rotation.x = -Math.PI/2;
  chart.rotation.z = -.37;
  chart.receiveShadow = true;
  scene.add(chart, new T.HemisphereLight(0xbad7ff,0xd1895a,.65));
  const sun = new T.SpotLight(0xffdb9c,345,19,.61,.89);
  sun.position.set(4.4,6,-2.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.normalBias = .008;
  scene.add(sun);
  const rim = new T.DirectionalLight(0xffedd6,.76);
  rim.position.set(4,4,3);
  scene.add(rim);
  const {wave,tokens,meshes,flag} = pieces(scene,paper);
  const ruin = falling(tokens,flag,(what,gain) => dispatchEvent(new CustomEvent('bollwerk:fall',{detail:{what,gain}})));
  // The world in which stones meet is fetched when the page has come to rest, or when a hand nears the table.
  const soon = () => { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) ruin.ready(); };
  if (!navigator.connection?.saveData) setTimeout(() => (window.requestIdleCallback || setTimeout)(soon),3500);
  canvas.addEventListener('pointerdown',soon,{ passive: true });
  const { ship, steer, strike, reach } = vessel(); scene.add(ship);
  // the logo has a stage of its own over the table, lit as the castle is: the sun from the upper right, the sky above, the rim
  let logo = null; const stage = new T.Scene(), key = new T.DirectionalLight(0xffdb9c,3.1), side = new T.Vector3(), up = new T.Vector3();
  stage.add(new T.HemisphereLight(0xbad7ff,0xd1895a,.55), key, key.target);
  if (name) fetch(name.currentSrc || name.src).then(r => r.text()).then(text => { logo = carve(text); stage.add(logo); name.classList.add('carved'); invalidate(); }).catch(() => {});
  const fore = new T.Vector3(), ray0 = new T.Vector3(), NEAR = 4;
  /** the logo where the drawing stands, NEAR in front of the eye, facing it; as clear as the drawing's heading is (it fades with the views) */
  function engrave() {
    if (!logo) return false;
    const r = name.getBoundingClientRect(), c = canvas.getBoundingClientRect(), o = +getComputedStyle(name.parentElement).opacity;
    logo.visible = r.width > 0 && o > .01; logo.material.opacity = o; logo.children[0].material.opacity = o;
    if (!logo.visible) return false;
    const hole = `${Math.round(r.width*.62)}px ${Math.round(r.height*.95)}px at ${Math.round(r.left+r.width/2-c.left)}px ${Math.round(r.top+r.height/2-c.top)}px`;      // the dark veil over the table (lobby.css) leaves the name alone
    if (hole !== engrave.hole) canvas.parentElement.style.setProperty('--name',engrave.hole = hole);
    camera.updateMatrixWorld(); camera.getWorldDirection(fore);
    const at = (px,py,out) => { ray0.set((px-c.left)/c.width*2-1,1-(py-c.top)/c.height*2,.5).unproject(camera).sub(camera.position).normalize(); return out.copy(camera.position).addScaledVector(ray0,NEAR/ray0.dot(fore)); };
    const left = at(r.left,r.top,new T.Vector3()), right = at(r.right,r.top,new T.Vector3());
    logo.position.copy(left); logo.quaternion.copy(camera.quaternion); logo.scale.setScalar(left.distanceTo(right)/logo.userData.width);
    side.setFromMatrixColumn(camera.matrixWorld,0); up.setFromMatrixColumn(camera.matrixWorld,1);
    key.target.position.copy(left).lerp(right,.5); key.position.copy(key.target.position).addScaledVector(side,.9).addScaledVector(up,1).addScaledVector(fore,-1.2);
    return o > .01 && o < .99;                       // still fading: another picture
  }
  new MutationObserver(() => invalidate()).observe(document.documentElement,{ attributes: true, attributeFilter: ['class'] });
  const glow = new T.PointLight(0xffbb61,0,4);
  const halo = new T.Mesh(new T.RingGeometry(1,1.035,64),new T.MeshBasicMaterial({
    color: 0xffd48a, transparent: true, depthWrite: false, toneMapped: false
  }));
  halo.rotation.x = -Math.PI/2;
  halo.visible = false;
  scene.add(glow,halo);
  const motes = new T.BufferGeometry();
  const coords = [];
  for (let i=1;i<=86;i++) coords.push(Math.sin(i*37)*4, (i*.618%1)*3.9, Math.cos(i*13)*2);
  motes.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  const dust = new T.Points(motes,new T.PointsMaterial({
    size: .026, color: 0xffdca2, transparent: true, opacity: .31, depthWrite: false,
    blending: T.AdditiveBlending
  }));
  scene.add(dust);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const debug = context.getExtension('WEBGL_debug_renderer_info');
  const software = debug && /swiftshader|llvmpipe|software/i.test(context.getParameter(debug.UNMASKED_RENDERER_WEBGL));
  // The ladder of gfx/pace.js: the resolution first; the last step also drops the shadows and the dust.
  const LADDER = [1.5,1.25,1,.85,.7,.55,.5].filter((px,i,all) => !i || Math.min(devicePixelRatio,px) < Math.min(devicePixelRatio,all[i-1]));
  const meter = fpsMeter(canvas.parentElement);
  let pendingLevel = false, running = false;
  const pace = new Pace({ levels: LADDER.length, level: storedLevel('bollwerk.pace.menu') ?? 0,
    onLevel: level => { pendingLevel = true; storeLevel('bollwerk.pace.menu',level); } });
  function applyLevel() {
    pendingLevel = false;
    const plain = pace.level > 0 && pace.level === LADDER.length-1;
    sun.castShadow = !plain; dust.visible = !plain;
    if (!plain) renderer.shadowMap.needsUpdate = true;
    resize();
  }
  let visible = false, frame = 0, previous = 0, x = 0, y = 0, tx = 0, ty = 0;
  let selected = null, pressed = -Infinity, movingUntil = 0, ping = false, falls = false, shade = false;
  const aim = new T.Vector3(), target = new T.Vector3(), matrix = new T.Matrix4();
  function lift(token, amount) {
    if (ruin.busy(token)) return;
    for (const part of token.parts) {
      matrix.copy(part.matrix);
      matrix.elements[13] += amount;
      part.mesh.setMatrixAt(part.i,matrix);
      part.mesh.instanceMatrix.needsUpdate = true;
    }
  }
  function focus(id, activate = false) {
    ping = false;
    if (selected) lift(selected,0);
    selected = tokens[id] || null;
    const now = performance.now();
    pressed = activate ? now : -Infinity;
    movingUntil = now + (activate ? 760 : 550);
    halo.visible = !!selected;
    if (selected) {
      const {x,z,r} = selected;
      glow.position.set(x,r*1.35,z+.45);
      halo.position.set(x,.012,z);
      target.set(x*.27,0,z*.2);
    } else target.set(0,0,0);
    invalidate();
  }
  let after = null;
  const ray = new T.Raycaster();
  function pick(e) {
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},camera);
    const hit = ray.intersectObjects(meshes,false)[0], far = ray.intersectObject(reach,false)[0];
    if (far && !(hit?.distance < far.distance)) return { ship: true };
    return hit ? { id: hit.object.userData.tokens[hit.instanceId], point: hit.point } : null;
  }
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' && !falls) { const over = pick(e) !== null; canvas.style.cursor = over ? 'pointer' : ''; if (over) soon(); }
  });
  canvas.addEventListener('click', e => {
    const got = pick(e);
    focus(null);
    if (got?.ship) {
      if (reduced.matches || !strike(performance.now()*.001)) return;
      for (const [what,gain] of [['break',.8],['stone',1]]) dispatchEvent(new CustomEvent('bollwerk:fall',{detail:{what,gain}}));
      movingUntil = performance.now() + 18000; invalidate(); return;
    }
    if (got && !reduced.matches) {                        // what is struck falls, away from who strikes
      const way = got.point.clone().sub(camera.position).setY(0).normalize();
      way.applyAxisAngle(new T.Vector3(0,1,0),(Math.random()-.5)*.9);
      ruin.strike(tokens[got.id],got.point,way);
      movingUntil = performance.now() + 6000; invalidate();
      return;
    }
    if (got) return focus(got.id,true);
    dispatchEvent(new CustomEvent('bollwerk:fall',{detail:{what:'table',gain:1}}));
    // Drop a short-lived signal exactly where the player tapped the parchment.
    const hit = ray.intersectObject(chart,false)[0];
    if (!hit) return;
    ping = halo.visible = true;
    pressed = performance.now();
    glow.position.copy(hit.point).y = .48;
    halo.position.copy(hit.point).y = .012;
  });
  function invalidate() {
    if (visible && !frame && !asleep() && !context.isContextLost()) frame = requestAnimationFrame(draw);
  }
  function draw(now) {
    frame = 0;
    if (asleep() || !visible) return;
    const animate = !reduced.matches && (falls || now < movingUntil || !software) && !document.querySelector('dialog[open]');
    // 60 pictures a second are enough here: a faster display draws every second or third frame.
    if (animate && now - previous < 10) return invalidate();
    if (!animate || !running || falls) pace.pause(now);    // a fall is no time to measure, or to change the resolution
    else pace.sample(now);
    running = animate;
    meter.el.hidden = !animate;
    if (animate) meter.drawn(now);
    if (pendingLevel && !falls) applyLevel();
    const dt = Math.min(80,now-previous);
    previous = now;
    const pulse = reduced.matches ? 0 : Math.sin(Math.PI * T.MathUtils.clamp((now-pressed)/480,0,1));
    aim.lerp(target,1-Math.exp(-dt*.011));
    glow.intensity = selected ? 1.65 + pulse*5 : 0;
    if (ping) {
      const progress = T.MathUtils.clamp((now-pressed)/500,0,1);
      halo.visible = progress < 1;
      halo.scale.setScalar(reduced.matches ? .4 : .12+progress*.95);
      halo.material.opacity = 1-progress;
      glow.intensity = 2*(1-progress);
    }
    if (selected) {
      halo.scale.setScalar(selected.r*(1.12+pulse*.65));
      halo.material.opacity = .68+pulse*.3;
      lift(selected,pulse*(selected.r === 1 ? .07 : .24));
    }
    const ease = 1-Math.exp(-dt*.00195);
    x += (tx-x)*ease; y += (ty-y)*ease;
    const t = reduced.matches ? 0 : now*.001;
    const pan = reduced.matches ? 0 : aim.x;
    camera.position.set(-2.8 + x + Math.sin(t*.27)*.18 - pan, 5.7+y, 10-(ping ? 0 : pulse*.65));
    camera.lookAt(pan,1.28,reduced.matches ? 0 : aim.z);
    dust.rotation.y = t*.023;
    dust.position.y = Math.sin(t*.25)*.21;
    wave(t); steer(t);
    const fell = falls; falls = !reduced.matches && ruin.step(dt);            // however slow the pictures come: it is played to its end
    if (falls) movingUntil = Math.max(movingUntil,now+200);
    // the shadows follow in every second picture: they are drawn from the whole scene once more
    if ((falls ? shade = !shade : fell) && sun.castShadow) renderer.shadowMap.needsUpdate = true;
    const fading = engrave();
    renderer.render(scene,camera);
    if (logo?.visible) { renderer.autoClear = false; renderer.clearDepth(); renderer.render(stage,camera); renderer.autoClear = true; }
    after?.();
    if (animate || fading || (ping && halo.visible)) invalidate();
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const narrow = innerWidth <= 720;
    renderer.setPixelRatio(Math.min(devicePixelRatio,LADDER[pace.level],1600/w,1024/h));
    renderer.setSize(w,h,false);
    camera.fov = narrow ? 42 : Math.max(27, 38*h/w);
    camera.setViewOffset(w,h,-w*(narrow ? .13 : .21), h*(narrow ? .16 : -.035),w,h);
    invalidate();
  }
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; invalidate(); }).observe(canvas);
  window.addEventListener('pointermove', e => {
    if (!reduced.matches && e.pointerType === 'mouse') {
      tx = (e.clientX/innerWidth-.5)*1.6;
      ty = (e.clientY/innerHeight-.5)*.8;
      if (software && performance.now()-previous > 150) invalidate();
    }
  }, { passive: true });
  document.addEventListener('visibilitychange',invalidate);
  document.addEventListener('close',() => focus(null),true);
  reduced.addEventListener('change',invalidate);
  canvas.addEventListener('webglcontextrestored',() => { renderer.shadowMap.needsUpdate = true; invalidate(); });
  applyLevel();
  // === whose castle it is === his colours and arms on the flag, or nobody's
  const plain = flag.material.color.clone();
  /** arms: {light, deep, field, shield, letter} (site/crest.js livery()), or null: nobody's, the red flag */
  function house(arms) {
    flag.material.map?.dispose(); flag.material.map = flag.material.emissiveMap = null; flag.material.emissive.set(0); flag.material.color.copy(plain);
    if (arms) {
      const c = document.createElement('canvas'), W = c.width = 768, H = c.height = 292, g = c.getContext('2d');
      g.fillStyle = arms.light; g.fillRect(0,0,W,H);
      g.fillStyle = arms.deep; g.fillRect(0,0,34,H); g.fillRect(0,0,W,20); g.fillRect(0,H-20,W,20); g.fillStyle = '#e5bd77'; g.fillRect(34,20,W-34,6); g.fillRect(34,H-26,W-34,6); g.fillRect(34,20,6,H-40);
      g.save(); g.translate(228,36); g.scale(1.48,1.48);
      const shield = new Path2D(arms.shield); g.save(); g.clip(shield); g.fillStyle = arms.light; g.fillRect(0,0,120,150); g.fillStyle = arms.deep; g.fill(new Path2D(arms.field)); g.restore();
      g.lineWidth = 9; g.strokeStyle = '#1a0f07'; g.stroke(shield); g.lineWidth = 6; g.strokeStyle = '#edc98a'; g.stroke(shield);
      g.font = '68px Marcellus, Georgia, serif'; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = '#160c06'; g.strokeText(arms.letter,60,94); g.fillStyle = '#fbeecf'; g.fillText(arms.letter,60,94); g.restore();
      const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
      flag.material.map = flag.material.emissiveMap = map; flag.material.color.set(0xffffff); flag.material.emissive.set(0xffffff); flag.material.emissiveIntensity = .42;
    }
    flag.material.needsUpdate = true; invalidate();
  }
  return { focus, ruin, house };
}
