// fall.js -- what stands on the title page's table can fall: a pawn tips over, the castle breaks where it is struck
//
//   strike(token, point, way) ─▶ a pawn: one stiff body over the rim of its foot, it bounces and lies
//                                the castle: every part near the blow and all that stood on it goes its own way
//   step(ms)                  ─▶ true while something moves. Nothing is struck for a while: it all goes back to its place
//
// Two ways to fall, chosen when the first blow of a round lands:
//   ruin.js (Rapier, in a worker)   stones and pawns meet each other; ready() fetches it, once the page is at rest
//   the plain one in here           until that is there, and wherever it cannot run: a part knows the ground, not the others
// Either way a part's place is `motion * its own matrix`, and the way home is drawn here.
import * as T from '/vendor/three.module.min.js';

const G = 6.5, LIE = 2600, DEAD = 4000, TICK = 1000/60, STEPS = 11*60+1, BACK = 900, REST = 110 * Math.PI / 180;       // the angle at which a pawn lies on its rim and its head
const UP = new T.Vector3(0,1,0), v = new T.Vector3(), w = new T.Vector3(), q = new T.Quaternion(), m = new T.Matrix4(), n = new T.Matrix4(), out = new T.Matrix4();
const rnd = (a,b) => a + Math.random() * (b-a), smooth = u => u*u*(3-2*u);

export function falling(tokens, flag, heard) {
  const castle = tokens[0], loose = new Set(), tipped = new Set(), ONE = new T.Matrix4();
  flag.updateMatrix(); flag.matrixAutoUpdate = false;
  const flagHome = flag.matrix.clone();
  for (const part of castle.parts) {
    part.mesh.geometry.computeBoundingBox();
    const half = part.mesh.geometry.boundingBox.getSize(new T.Vector3()).multiplyScalar(.5), s = new T.Vector3().setFromMatrixScale(part.matrix);
    part.home = new T.Vector3().setFromMatrixPosition(part.matrix); part.turn = new T.Quaternion().setFromRotationMatrix(n.extractRotation(part.matrix)); part.half = half.multiply(s);
    part.fixed = part.home.y < .25;                        // the foot of the castle stays
  }
  const pole = castle.parts.filter(p => !p.fixed).reduce((a,b) => (b.home.y > 2.9 && b.half.y > .3 ? b : a));
  let quiet = 0;
  function put(part, motion) {
    part.mesh.setMatrixAt(part.i,out.multiplyMatrices(motion,part.matrix)); part.mesh.instanceMatrix.needsUpdate = true;
    if (part === pole) flag.matrix.multiplyMatrices(motion,flagHome);
  }

  // --- the castle ---
  function breakAt(point, way) {
    let fresh = 0;
    for (const part of castle.parts) {
      if (part.fixed) continue;
      const at = part.pos || part.home, d = at.distanceTo(point), above = Math.hypot(at.x-point.x,at.z-point.z) < .42 && at.y > point.y - .1;
      if (d > .62 && !above) continue;
      if (!part.pos) { part.pos = part.home.clone(); part.rot = new T.Quaternion(); part.vel = new T.Vector3(); part.spin = new T.Vector3(); loose.add(part); fresh++; }
      const force = d < .62 ? 1 - d/.62 : 0, light = Math.max(.42,Math.min(1.5,.35/Math.cbrt(part.half.x*part.half.y*part.half.z*8+.004)/2));
      v.subVectors(at,point); v.y = Math.abs(v.y)*.6; v.normalize();
      part.vel.addScaledVector(v,(.5+2.4*force)*light).addScaledVector(way,(.35+1.3*force)*light); part.vel.y += rnd(.1,1.7)*(.3+force)*light;
      part.spin.set(rnd(-1,1),rnd(-.6,.6),rnd(-1,1)).multiplyScalar((1.2+5*force)*Math.min(1.3,light)); part.back = null;
      // a trunk or a wall goes over like a tree
      if (part.half.y > .3 && part.half.x > .1) { part.vel.y = rnd(1.5,2); part.spin.crossVectors(UP,way).multiplyScalar(rnd(2.6,3.4)); }
    }
    return fresh;
  }
  function fly(part, s) {
    part.vel.y -= G*s; part.pos.addScaledVector(part.vel,s);
    const speed = part.spin.length(); if (speed > .01) part.rot.premultiply(q.setFromAxisAngle(v.copy(part.spin).divideScalar(speed),speed*s));
    const turn = q.copy(part.rot).multiply(part.turn), e = m.makeRotationFromQuaternion(turn).elements, h = part.half;
    const floor = Math.hypot(part.pos.x,part.pos.z) < 1 ? .25 : 0, low = floor + Math.abs(e[1])*h.x + Math.abs(e[5])*h.y + Math.abs(e[9])*h.z;
    if (part.pos.y > low) return true;
    const hard = -part.vel.y; part.pos.y = low; part.vel.y = hard > .5 ? hard*.32 : 0; part.vel.x *= .8; part.vel.z *= .8; part.spin.multiplyScalar(.72);
    // nothing rests on an edge: the side that looks most to the ground turns to it
    const ys = [e[1],e[5],e[9]], k = ys.map(Math.abs).indexOf(Math.max(...ys.map(Math.abs)));
    v.set(e[4*k],e[4*k+1],e[4*k+2]).normalize(); w.copy(UP).multiplyScalar(Math.sign(ys[k]) || 1);
    const off = v.angleTo(w); if (off > .01) part.rot.premultiply(q.setFromUnitVectors(v,w).slerp(new T.Quaternion(),1-Math.min(1,s*9)));
    return hard > .12 || off > .02 || part.vel.length() > .04;
  }
  const motionOf = part => m.makeRotationFromQuaternion(part.rot).setPosition(w.copy(part.home).applyQuaternion(part.rot).negate().add(part.pos));

  // --- a pawn ---
  function tip(token, way) {
    const t = token.tip;
    if (t && !t.back) { t.slide += .9; t.speed += 2.2; return false; }
    token.tip = { way: way.clone(), axis: new T.Vector3().crossVectors(UP,way).normalize(), angle: .02, speed: 2.3, slide: .55, gone: 0, roll: 0, spin: rnd(-1,1)*1.6, back: null };
    tipped.add(token); return true;
  }
  function sway(token, s) {
    const t = token.tip;
    t.speed += 7*Math.sin(Math.min(1.5,t.angle+.15))*s; t.angle += t.speed*s; let hit = false;
    if (t.angle > REST) { t.angle = REST; hit = t.speed > 1.2; t.speed = hit ? -t.speed*.34 : 0; if (hit) heard('pawn',Math.min(1,Math.abs(t.speed))); }
    t.gone += t.slide*s; t.slide *= Math.exp(-2.6*s); if (t.angle > 1.2) t.roll += t.spin*s; t.spin *= Math.exp(-1.5*s);
    return t.speed !== 0 || t.slide > .02 || Math.abs(t.spin) > .03;
  }
  /** over the rim of its foot by the angle, slid along, and rolled round the point where its axis meets the table */
  function stiff(token, angle, gone, roll) {
    const t = token.tip, {x,z,r} = token, px = x + t.way.x*r, pz = z + t.way.z*r;
    m.makeTranslation(px + t.way.x*gone,0,pz + t.way.z*gone).multiply(n.makeRotationY(roll)).multiply(n.makeRotationAxis(t.axis,angle)).multiply(n.makeTranslation(-px,0,-pz));
    for (const part of token.parts) put(part,m);
    const lean = Math.min(1,angle/REST)*1.2*r + gone; token.shadow.position.x = x + t.way.x*lean; token.shadow.position.z = z + t.way.z*lean;
  }

  // --- the world of stone (ruin.js) ---
  const bodies = [], castleBodies = castle.chunks.length;
  for (const token of tokens) for (const chunk of token.chunks) {
    const box = new T.Box3(), pawn = token !== castle;
    for (const [kind,...a] of chunk.shapes) if (kind === 'hull') for (let i=0;i<a[0].length;i+=3) box.expandByPoint(v.fromArray(a[0],i)); else box.expandByPoint(v.set(a[0],a[1]-a[4]/2,a[2])).expandByPoint(v.setY(a[1]+a[4]/2));
    bodies.push({ token, chunk, pawn, at: box.getCenter(new T.Vector3()), flag: chunk.parts.includes(pole) });
  }
  const homes = new Float32Array(bodies.flatMap(b => [...b.at,0,0,0,1])), shown = homes.slice(), drawn = homes.slice();
  // The worker sends the whole fall ahead of time, step by step; the page only plays it, between two steps at any moment.
  // So the beat of the messages never shows, and a picture that comes late shows what belongs to its time.
  const N = homes.length, film = new Float32Array(N*STEPS), start = homes.slice(), moved = new Uint8Array(bodies.length), lie = new T.Quaternion(), from = homes.slice();
  let state = 'none', worker = null, cost = 0, count = 0;
  let round = null;                                        // { id, time, have, end, wait, heard, next, back, gaps }
  function broken(why) {
    if (state === 'broken') return;
    state = 'broken'; worker?.terminate(); worker = null; console.warn('table: the plain fall only',why?.message || why || '');
    if (round && round.back < 0) homeward();
  }
  function ready() {
    if (state !== 'none') return;
    state = 'loading';
    try {
      worker = new Worker('/lobby/ruin-worker.js?v=2',{ type: 'module' });
      worker.onerror = broken; worker.onmessageerror = broken;
      worker.onmessage = ({data}) => {
        if (data.failed) return broken(data.failed);
        if (data.ready) { state = 'ready'; return; }
        if (!round || data.round !== round.id || round.back >= 0) return;
        if (data.from === 1) {                             // the new fall begins where the old one was when the blow fell
          film.set(start,0); round.time = round.fresh ? 0 : round.wait; round.wait = -1; round.fresh = false; round.next = 0; round.heard.length = 0;
        }
        film.set(data.count*N < data.out.length ? data.out.subarray(0,data.count*N) : data.out,data.from*N);
        round.have = data.from+data.count; round.end = data.end; cost = data.cost;
        for (const h of data.heard) round.heard.push(h);
      };
      worker.postMessage({ spec: { ground: [['cyl',0,.12375,0,1,.2475]], bodies: bodies.map(b => ({ at: b.at.toArray(), shapes: b.chunk.shapes, pawn: b.pawn })) } });
    } catch (e) { broken(e); }
  }
  function draw(i) {
    const b = bodies[i], k = i*7;
    let j = 0; while (j < 7 && Math.abs(shown[k+j]-drawn[k+j]) <= 1e-5) j++;
    if (j === 7) return;
    moved[i] = 1;
    for (j=0;j<7;j++) drawn[k+j] = shown[k+j];
    m.makeRotationFromQuaternion(q.fromArray(shown,k+3)); m.setPosition(v.copy(b.at).applyQuaternion(q).negate().add(w.fromArray(shown,k)));
    for (const part of b.chunk.parts) { part.mesh.setMatrixAt(part.i,out.multiplyMatrices(m,part.matrix)); part.mesh.instanceMatrix.needsUpdate = true; }
    if (b.flag) flag.matrix.multiplyMatrices(m,flagHome);
    if (b.pawn) { b.token.shadow.position.x = shown[k]; b.token.shadow.position.z = shown[k+2]; }
  }
  function homeward() { from.set(shown); round.back = 0; }
  function blow(token, point, way) {
    let near = bodies.findIndex(b => b.token === token);
    if (token === castle) {                                // the stone under the finger, where it is now
      let best = Infinity;
      for (let i=0;i<castleBodies;i++) for (const part of bodies[i].chunk.parts) {
        part.mesh.getMatrixAt(part.i,m); const size = part.mesh.geometry.boundingBox.distanceToPoint(v.copy(point).applyMatrix4(n.copy(m).invert())) * Math.min(part.half.x,part.half.y,part.half.z)
          + v.setFromMatrixPosition(m).distanceTo(point)*.01;
        if (size < best) { best = size; near = i; }
      }
    }
    const still = !round || round.back >= 0; if (!round) moved.fill(0);
    start.set(shown);
    const at = still ? -1 : Math.max(0,Math.min(round.have-1,Math.floor(round.time/TICK)));
    // until the new fall arrives (a few ms) the old one plays on; wait: how long that has been
    if (still) round = { id: 0, time: 0, have: 0, end: false, wait: 0, fresh: true, heard: [], next: 0, back: -1, gaps: 0 };
    round.id = ++count; round.wait = 0;
    worker.postMessage({ round: count, strike: [near,{ x: point.x, y: point.y, z: point.z },{ x: way.x, y: 0, z: way.z }], poses: start, moved, at });
  }
  const away = token => { for (let i=0;i<bodies.length;i++) if (moved[i] && bodies[i].token === token) return true; return false; };
  function play(ms) {
    if (round.back < 0) {
      if (round.wait >= 0 && (round.wait += ms) > DEAD) return broken('no answer');
      if (!round.have) return;
      const last = round.have-1; round.time += ms;
      if (round.time > last*TICK) { if (!round.end) round.gaps++; round.time = last*TICK; }
      const a = Math.min(last,Math.floor(round.time/TICK)), b = Math.min(last,a+1), u = round.time/TICK-a, A = a*N, B = b*N;
      for (let i=0,k=0;i<bodies.length;i++,k+=7) {
        const sign = film[A+k+3]*film[B+k+3]+film[A+k+4]*film[B+k+4]+film[A+k+5]*film[B+k+5]+film[A+k+6]*film[B+k+6] < 0 ? -1 : 1; let n = 0;
        for (let j=0;j<7;j++) { const x = film[A+k+j]*(1-u)+film[B+k+j]*u*(j > 2 ? sign : 1); shown[k+j] = x; if (j > 2) n += x*x; }
        n = 1/Math.sqrt(n); for (let j=3;j<7;j++) shown[k+j] *= n;
        draw(i);
      }
      while (round.next < round.heard.length && round.heard[round.next][0] <= round.time/TICK+1) { const h = round.heard[round.next++]; heard(h[1],h[2]); }
      if (round.end && round.wait < 0 && round.time >= last*TICK && quiet > LIE) homeward();
      return;
    }
    round.back += ms; let all = true;
    for (let i=0,k=0;i<bodies.length;i++,k+=7) {
      if (!moved[i]) continue;
      const b = bodies[i], u = smooth(Math.min(1,Math.max(0,(round.back-(b.pawn ? 0 : b.at.y*260))/BACK)));
      if (u < 1) all = false;
      v.fromArray(from,k).lerp(b.at,u); v.y += Math.sin(Math.PI*u)*(b.pawn ? .12 : .35); v.toArray(shown,k);
      lie.fromArray(from,k+3).slerp(q.identity(),u).toArray(shown,k+3); draw(i);
    }
    if (!all) return;
    for (let i=0;i<bodies.length;i++) if (moved[i]) {      // to the bit where it stood
      const b = bodies[i]; for (const part of b.chunk.parts) put(part,ONE);
      if (b.pawn) { b.token.shadow.position.x = b.token.x; b.token.shadow.position.z = b.token.z; }
    }
    shown.set(homes); drawn.set(homes); moved.fill(0); round = null; worker?.postMessage({ rest: true });
  }

  return {
    ready,
    /** for the tests: which way it falls, and what a frame costs the worker in ms */
    get state() { return { way: state, cost, moved: round ? moved.reduce((a,b) => a+b,0) : 0, back: round?.back >= 0, time: round?.time ?? 0, ahead: round ? round.have-1-round.time/TICK : 0, gaps: round?.gaps ?? 0, round: count }; },
    busy: token => (round && away(token)) || tipped.has(token) || (token === castle && loose.size > 0),
    strike(token, point, way) {
      quiet = 0; ready();
      if (state === 'ready' && !loose.size && !tipped.size) return blow(token,point,way);
      if (token !== castle) { if (tip(token,way)) heard('tip',1); return; }
      const fresh = breakAt(point,way); heard('break',Math.min(1,.35+fresh/60));
      // the emperor falls: when most of his castle is down, nobody on the table keeps standing
      if (loose.size > castle.parts.length*.62) for (const other of tokens) if (other !== castle && !other.tip) tip(other,v.set(other.x,0,other.z).normalize());
    },
    step(ms) {
      quiet += ms;
      if (round) { play(ms); return true; }
      if (!loose.size && !tipped.size) return false;
      const s = Math.min(.034,ms/1000);
      const home = quiet > LIE;
      for (const part of loose) {
        if (!home) { fly(part,s); put(part,motionOf(part)); continue; }
        part.back ||= { at: 0, pos: part.pos.clone(), rot: part.rot.clone(), wait: part.home.y*260 };
        part.back.at += ms; const u = smooth(Math.min(1,Math.max(0,(part.back.at-part.back.wait)/BACK)));
        part.pos.lerpVectors(part.back.pos,part.home,u); part.pos.y += Math.sin(Math.PI*u)*.35; part.rot.slerpQuaternions(part.back.rot,q.identity(),u);
        if (u < 1) { put(part,motionOf(part)); continue; }
        put(part,ONE); part.pos = part.rot = part.back = null; loose.delete(part);
      }
      for (const token of tipped) {
        const t = token.tip;
        if (!home) { sway(token,s); stiff(token,t.angle,t.gone,t.roll); continue; }
        t.back ||= { at: 0, angle: t.angle, gone: t.gone, roll: t.roll }; t.back.at += ms;
        const u = 1 - smooth(Math.min(1,t.back.at/BACK)); stiff(token,t.back.angle*u,t.back.gone*u,t.back.roll*u);
        if (u <= 0) { for (const part of token.parts) put(part,ONE); token.tip = null; tipped.delete(token); }
      }
      return true;
    }
  };
}
