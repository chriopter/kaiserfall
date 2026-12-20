// ruin.js -- the title page's table as a world of stone: what falls meets what stands (Rapier 3D, vendor/rapier)
//
//   spec = { ground: [shape], bodies: [{ at:[x,y,z], shapes:[shape], pawn }] }       made by table.js: what one sees is one body each
//   shape = ['cyl',x,y,z,r,h] | ['box',x,y,z,w,h,d,turn] | ['hull',[x,y,z, x,y,z, ...]]   all in the table's own measure
//
//   new Ruin(R,spec)   the castle stands fixed and costs nothing; the pawns sleep
//     .strike(body,point,way)   what is struck comes loose, and so does all that loses its hold
//     .step(), .write(out,at)   1/60 s on; the poses as they are: 7 numbers a body (.speeds: 6)
//     .resume(poses,moved,speeds)   back to a moment that was seen, or to rest: a new blow goes on from there
//     .calm, .heard             seconds without movement; what there was to hear since the last look
//
// No page, no three.js in here: it runs in ruin-worker.js and, for the tests, in Node.
export const STEP = 1/60;
const G = -6.5, HIT = .16, HOLD = 1.5, TOP = 2.6;
const DYNAMIC = 0, FIXED = 1;
const clamp = (v,a,b) => Math.max(a,Math.min(b,v)), len = v => Math.hypot(v.x,v.y,v.z);

function bounds(shapes) {
  const b = [Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
  const grow = (x,y,z) => [x,y,z].forEach((v,k) => { b[k] = Math.min(b[k],v); b[k+3] = Math.max(b[k+3],v); });
  for (const [kind,...s] of shapes) {
    if (kind === 'hull') { for (let i=0;i<s[0].length;i+=3) grow(s[0][i],s[0][i+1],s[0][i+2]); continue; }
    const [x,y,z,p,h,d,turn=0] = s, c = Math.abs(Math.cos(turn)), n = Math.abs(Math.sin(turn));
    const w = kind === 'cyl' ? p : (p*c+d*n)/2, t = kind === 'cyl' ? p : (p*n+d*c)/2;
    grow(x-w,y-h/2,z-t); grow(x+w,y+h/2,z+t);
  }
  return b;
}
const over = (a,b) => Math.max(0,Math.min(a[3],b[3])-Math.max(a[0],b[0])) * Math.max(0,Math.min(a[5],b[5])-Math.max(a[2],b[2]));

export class Ruin {
  constructor(R, spec) {
    this.R = R; this.time = 0; this.calm = 0; this.heard = []; this.last = {}; this.later = []; this.fallen = false;
    const world = this.world = new R.World({ x: 0, y: G, z: 0 });
    world.timestep = STEP; world.lengthUnit = .15;         // a stone's size: how softly what overlaps is parted hangs on it
    world.integrationParameters.normalizedPredictionDistance = .05;   // farther than a step's fall, or what lies still keeps hopping
    this.events = new R.EventQueue(true);
    const earth = world.createRigidBody(R.RigidBodyDesc.fixed());
    world.createCollider(R.ColliderDesc.cuboid(30,1,30).setTranslation(0,-1,0).setFriction(.8).setRestitution(.1),earth);
    for (const shape of spec.ground) for (const s of this.lids(shape,6)) world.createCollider(this.shape(s,[0,0,0]),earth);
    this.owner = new Map();                                // collider -> body
    this.bodies = spec.bodies.map((b,i) => {
      const kind = b.pawn ? R.RigidBodyDesc.dynamic() : R.RigidBodyDesc.fixed();
      const body = world.createRigidBody(kind.setTranslation(...b.at).setLinearDamping(.12).setAngularDamping(b.pawn ? .9 : .7));
      const box = bounds(b.shapes), me = { i, body, box, at: b.at, pawn: !!b.pawn, wall: b.shapes[0][0] === 'box', thin: Math.min(box[3]-box[0],box[4]-box[1],box[5]-box[2])/2, age: 0, tired: false, loose: false, under: [], over: [], down: false, v: { x: 0, y: 0, z: 0 } };
      me.colliders = (b.pawn ? b.shapes : b.shapes.flatMap(s => this.lids(s,2))).map(s => {
        const c = world.createCollider(this.shape(s,b.at).setDensity(b.pawn ? (s[0] === 'cyl' ? .2 : .42) : s.light ? 0 : 1),body);
        c.setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS); c.setContactForceEventThreshold(.02);
        this.owner.set(c.handle,me); return c;
      });
      me.mass = 0; for (const c of me.colliders) me.mass += c.mass();
            return me;
    });
    // who carries whom, and who is built into whom: such two do not touch until they have once been apart
    this.mates = new Map(); const stones = this.bodies.filter(b => !b.pawn), key = this.key = (a,b) => a < b ? a*4096+b : b*4096+a;
    for (const b of stones) {
      b.held = b.box[1] < .27;
      for (const a of stones) if (a !== b && Math.abs(a.box[4]-b.box[1]) < .035) { const area = over(a.box,b.box); if (area > 1e-5) { b.under.push([a,area]); a.over.push(b); } }
      for (const a of stones) if (a.i < b.i && a.box.every((v,k) => k < 3 ? v < b.box[k+3] : v > b.box[k-3]) && this.deep(a,b)) this.mates.set(key(a.i,b.i),{ a, b, since: 0 });
    }
    for (const {a,b} of this.mates.values()) for (const c of [...a.colliders,...b.colliders]) c.setActiveHooks(R.ActiveHooks.FILTER_CONTACT_PAIRS);
    this.hooks = {
      filterContactPair: (one,two) => { const a = this.owner.get(one), b = this.owner.get(two); return a && b && this.mates.has(key(a.i,b.i)) ? null : R.SolverFlags.COMPUTE_IMPULSE; },
      filterIntersectionPair: () => false
    };
    this.built = [...this.mates];
    for (const b of this.bodies) if (b.pawn) b.body.sleep();
  }
  /** Rapier touches a lid in four corners at most: small stones at its rim sink in and tremble. So a thick drum also holds
      square slabs, turned against each other, whose corners reach the rim */
  lids(shape, count) {
    const [kind,x,y,z,r,h] = shape; if (kind !== 'cyl' || r < .1) return [shape];
    return [shape,...Array.from({ length: count },(_,i) => Object.assign(['box',x,y,z,r*1.4,h,r*1.4,i*Math.PI/2/count],{ light: true }))];
  }
  shape([kind,...s], [ox,oy,oz]) {
    const D = this.R.ColliderDesc; let c;
    if (kind === 'hull') c = D.convexHull(new Float32Array(s[0].map((v,i) => v - [ox,oy,oz][i%3])));
    else {
      const [x,y,z,p,h,d,turn=0] = s;
      c = (kind === 'cyl' ? D.cylinder(h/2,p) : D.cuboid(p/2,h/2,d/2)).setTranslation(x-ox,y-oy,z-oz);
      if (turn) c.setRotation({ x: 0, y: Math.sin(turn/2), z: 0, w: Math.cos(turn/2) });
    }
    return c.setFriction(.65).setRestitution(.12);
  }
  deep(a, b) { return a.colliders.some(c => b.colliders.some(d => (c.contactCollider(d,.001)?.distance ?? 1) < -.003)); }

  /** comes loose; what it carried follows as soon as more than half of its hold is gone */
  release(b) {
    if (b.loose) return 0;
    b.loose = true; let count = 1;
    if (!b.pawn) b.body.setBodyType(DYNAMIC,true);
    return count+this.drop(b);
  }
  drop(b) {
    let count = 0;
    for (const up of b.over) {
      if (up.loose || up.held) continue;
      let all = 0, left = 0; for (const [a,area] of up.under) { all += area; if (!a.loose) left += area; }
      if (left < all*.5) count += this.release(up);
    }
    return count;
  }
  push(b, way, speed, up, turn) {                          // a speed along the way, and a turn over it
    const v = b.body.linvel(), w = b.body.angvel();
    b.body.setLinvel({ x: v.x+way.x*speed, y: v.y+up, z: v.z+way.z*speed },true);
    b.body.setAngvel({ x: w.x+way.z*turn, y: w.y, z: w.z-way.x*turn },true);
  }
  tip(b, way, speed = 3.8, slide = .5) {                  // over the rim of its foot
    b.loose = true;
    const h = b.body.worldCom().y, r = b.box[4]/2.06, up = b.down ? .6 : speed*r;
    this.push(b,way,b.down ? slide+1.2 : speed*h+slide,up,speed*(b.down ? .5 : 1));
    if (!b.down) { b.told = true; b.hit = this.time; this.say('tip',1); }
  }
  strike(i, point, way) {
    const hit = this.bodies[i]; this.calm = 0;
    if (!hit) return;
    if (hit.pawn) return this.tip(hit,way,3.8,1.9);
    let fresh = 0; const before = new Set(this.bodies.filter(b => b.loose));
    const gap = b => { const c = b.loose ? b.body.translation() : null; return c ? Math.max(0,Math.hypot(c.x-point.x,c.y-point.y,c.z-point.z)-.15)
      : Math.hypot(...[point.x,point.y,point.z].map((v,k) => Math.max(b.box[k]-v,0,v-b.box[k+3]))); };
    const near = this.bodies.filter(b => !b.pawn && (b === hit || gap(b) < HIT)).map(b => [b,b === hit ? 1 : 1-gap(b)/HIT]);
    // a wall's stone with something close behind it cannot go in: it bursts out towards the hand
    const [,,,x1,,z1] = hit.box, shut = !hit.loose && hit.wall && this.bodies.some(b => {
      if (b.pawn || b.wall || b.box[4] < hit.box[1]+.1 || b.box[1] > hit.box[4]-.1) return false;
      const gone = [hit.box[0]+way.x*.2,0,hit.box[2]+way.z*.2,x1+way.x*.2,0,z1+way.z*.2]; return over(b.box,gone) > over(b.box,hit.box)+.004;
    });
    if (shut) way = { x: -way.x, y: 0, z: -way.z };
    for (const [b] of near) fresh += this.release(b);
    for (const [b,force] of near) {
      const light = clamp(.23/Math.cbrt(b.mass),.6,1.35), side = Math.random()-.5, c = b.body.translation();
      const out = { x: way.x*.8+(c.x-point.x)*1.6-way.z*side*.5, z: way.z*.8+(c.z-point.z)*1.6+way.x*side*.5 };
      this.push(b,out,(.7+2*force+(b === hit ? 1.2 : 0))*light,(.25+.9*force*Math.random())*light,(1+3*force)*light);
    }
    // what stood on it leans over, the more the higher it is
    for (const b of this.bodies) if (b.loose && !b.pawn && !before.has(b) && !near.some(([n]) => n === b)) {
      const lift = Math.max(0,b.at[1]-point.y); this.push(b,way,.5+1.4*lift,.1*lift,1.3);
    }
    this.say('break',Math.min(1,.35+fresh/30)); this.rule();
  }
  /** the emperor falls: when most of his castle is down, nobody on the table keeps standing */
  rule() {
    const stones = this.bodies.filter(b => !b.pawn);
    if (this.fallen || stones.filter(b => b.loose).length < stones.length*.8) return;
    this.fallen = true;
    for (const b of this.bodies) if (b.pawn && !b.down) { const d = Math.hypot(b.at[0],b.at[2]); this.later.push([this.time+.15+d*.14,b,{ x: b.at[0]/d, z: b.at[2]/d }]); }
  }
  say(what, gain) {
    if (this.time - (this.last[what] ?? -1) < (what === 'break' ? 0 : what === 'stone' ? .16 : .1)) return;
    this.last[what] = this.time; this.heard.push([what,gain]);
  }
  step() {
    const {world} = this;
    for (const b of this.bodies) if (b.loose) b.v = b.body.linvel();
    world.step(this.events,this.hooks); this.time += STEP;
    this.events.drainContactForceEvents(e => {
      const a = this.owner.get(e.collider1()), b = this.owner.get(e.collider2()), push = e.totalForceMagnitude()*STEP;
      for (const [me,other] of [[a,b],[b,a]]) {
        if (!me) continue;
        const kick = push/me.mass;
        if (me.pawn && !me.down && !(this.time < me.hit+.5) && other?.loose && kick > .12 && Math.hypot(other.v.x,other.v.z) > .25) {   // run into: it goes over
          const s = Math.hypot(other.v.x,other.v.z); this.tip(me,{ x: other.v.x/s, z: other.v.z/s }); continue;
        }
        if (me.loose || me.pawn) { if (kick > .5 && len(me.v) > .6) this.say(me.pawn ? 'pawn' : 'stone',clamp(kick/3,.12,1)*clamp(Math.cbrt(me.mass)*2.4,.3,1)); continue; }
        if (!other?.loose || kick < HOLD) continue;          // a blow the wall does not bear
        const v = other.v, s = Math.hypot(v.x,v.z) || 1;
        this.release(me); this.push(me,{ x: v.x/s, z: v.z/s },Math.min(.9,kick*.3)*Math.min(1,s),0,0); this.rule();
      }
    });
    for (const [id,m] of this.mates) {
      if (!m.a.loose && !m.b.loose) continue;
      m.since += STEP;                                     // both lie loose in each other: after a while they part, gently
      if (!this.deep(m.a,m.b) || (m.a.loose && m.b.loose && m.since > .7)) this.mates.delete(id);
    }
    this.later = this.later.filter(([at,b,way]) => at > this.time || (b.down || this.tip(b,way),false));
    let speed = 0;
    for (const b of this.bodies) {
      if (!b.loose && !b.pawn) continue;
      const q = b.body.rotation();
      if (b.pawn && !b.loose && !b.body.isSleeping() && Math.abs(q.x)+Math.abs(q.z) > .01) b.loose = true;
      if (b.pawn && !b.down && 1-2*(q.x*q.x+q.z*q.z) < .8) { b.down = true; if (!b.told) this.say('tip',1); }
      if (!b.loose || b.body.isSleeping()) continue;
      const v = b.body.linvel(), w = b.body.angvel(); speed = Math.max(speed,len(v),len(w)*b.thin);
      // a drum that rolls on gets tired, or the table never comes to rest
      const tired = (b.age += STEP) > 2.4 && len(v) < .8;
      if (tired !== b.tired) { b.tired = tired; b.body.setAngularDamping(tired ? 3.2 : .7); b.body.setLinearDamping(tired ? .8 : .12); }
      if (len(v) > TOP*2.2) b.body.setLinvel({ x: v.x*.8, y: v.y*.8, z: v.z*.8 },true);
    }
    this.calm = speed < .12 && !this.later.length ? this.calm+STEP : 0;
  }
  write(out, at) {
    for (const b of this.bodies) {
      const t = b.body.translation(), q = b.body.rotation();
      out[at++] = t.x; out[at++] = t.y; out[at++] = t.z; out[at++] = q.x; out[at++] = q.y; out[at++] = q.z; out[at++] = q.w;
    }
  }
  speeds(out, at) {
    for (const b of this.bodies) {
      const v = b.body.linvel(), w = b.body.angvel();
      out[at++] = v.x; out[at++] = v.y; out[at++] = v.z; out[at++] = w.x; out[at++] = w.y; out[at++] = w.z;
    }
  }
  /** moved: 1 for every body away from its place; all others stand there again. speeds: from `at` on, null: all is still */
  resume(poses, moved, speeds = null, at = 0) {
    this.calm = 0; this.later.length = this.heard.length = 0; this.fallen = false;
    this.mates = new Map(this.built); for (const m of this.mates.values()) m.since = 0;
    for (const b of this.bodies) {
      const {body,i} = b, p = i*7, s = at+i*6, away = !!moved?.[i], v = { x: 0, y: 0, z: 0 }, w = { x: 0, y: 0, z: 0 };
      if (!away && !b.loose && !b.pawn) continue;
      if (away && speeds) { v.x = speeds[s]; v.y = speeds[s+1]; v.z = speeds[s+2]; w.x = speeds[s+3]; w.y = speeds[s+4]; w.z = speeds[s+5]; }
      if (!b.pawn) body.setBodyType(away ? DYNAMIC : FIXED,away);
      body.setTranslation(away ? { x: poses[p], y: poses[p+1], z: poses[p+2] } : { x: b.at[0], y: b.at[1], z: b.at[2] },away);
      body.setRotation(away ? { x: poses[p+3], y: poses[p+4], z: poses[p+5], w: poses[p+6] } : { x: 0, y: 0, z: 0, w: 1 },away);
      body.setLinvel(v,away); body.setAngvel(w,away);
      b.loose = away; b.v = v; b.hit = undefined;
      if (!away) { b.age = 0; if (b.tired) { b.tired = false; body.setAngularDamping(.7); body.setLinearDamping(.12); } if (b.pawn) body.sleep(); }
      if (b.pawn) b.down = b.told = away && 1-2*(poses[p+3]**2+poses[p+5]**2) < .8;
    }
    if (moved) for (const b of this.bodies) if (b.loose) this.drop(b);
  }
  free() { this.events.free(); this.world.free(); }
}
