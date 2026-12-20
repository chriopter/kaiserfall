// ruin-worker.js -- ruin.js in a thread of its own: the page never waits for a stone, and the page's policy (no WebAssembly) stays
//
//   { spec } once ─▶ { ready }
//   { round, strike: [body,point,way], poses, moved, at } ─▶ the whole fall, worked out ahead as fast as it goes, until all lies still:
//        { round, from, count, out, heard: [[step,what,gain]], end, cost } ...     a step is 1/60 s, step 0 is what the page sent
//        at: the step of the fall before that the page shows just now (its speeds are kept here); -1: all was at rest
//   { rest } ─▶ everything stands again
import { init, World, RigidBodyDesc, ColliderDesc, EventQueue, ActiveEvents, ActiveHooks, SolverFlags } from '/vendor/rapier/rapier3d.js?v=1';
import { Ruin, STEP } from './ruin.js?v=2';

const R = { World, RigidBodyDesc, ColliderDesc, EventQueue, ActiveEvents, ActiveHooks, SolverFlags };
const LONGEST = 11, CALM = .8, FIRST = 6, MORE = 15;       // seconds; steps in the first message and in the later ones
let ruin = null, size = 0, round = 0, speeds = null;
// between two messages the next blow gets its turn (a timer would be held back)
const door = new MessageChannel(); let go = null;
door.port1.onmessage = () => go();
const turn = () => new Promise(done => { go = done; door.port2.postMessage(0); });

async function fall(mine) {
  const most = Math.round(LONGEST/STEP); let at = 0;
  for (let end = false; !end;) {
    const t = performance.now(), count = Math.min(at ? MORE : FIRST,most-at), out = new Float32Array(count*size*7), heard = []; let k = 0;
    while (k < count && !end) {
      ruin.step(); ruin.write(out,k*size*7); k++; ruin.speeds(speeds,(at+k)*size*6);
      for (const [what,gain] of ruin.heard.splice(0)) heard.push([at+k,what,gain]);
      end = ruin.calm > CALM || at+k >= most;
    }
    postMessage({ round: mine, from: at+1, count: k, out, heard, end, cost: (performance.now()-t)/k },[out.buffer]);
    at += k; await turn();
    if (mine !== round) return;
  }
}
async function answer(data) {
  if (data.spec) {
    const file = await fetch('/vendor/rapier/rapier3d.wasm?v=1');
    if (!file.ok) throw new Error('rapier3d.wasm: ' + file.status);
    await init(await file.arrayBuffer());
    ruin = new Ruin(R,data.spec); size = data.spec.bodies.length; speeds = new Float32Array((Math.round(LONGEST/STEP)+1)*size*6);
    // falls nobody sees: the first real one finds the code compiled
    const out = new Float32Array(size*7);
    for (const body of [0,2,size-1]) { ruin.strike(body,{ x: 0, y: .5, z: 0 },{ x: 0, y: 0, z: 1 }); for (let i=0;i<120;i++) { ruin.step(); ruin.write(out,0); ruin.speeds(speeds,0); } ruin.resume(null,null); }
    postMessage({ ready: true });
  } else if (data.rest) { round = 0; ruin.resume(null,null); }
  else if (data.strike) {
    round = data.round; ruin.resume(data.poses,data.moved,data.at < 0 ? null : speeds,Math.max(0,data.at)*size*6);
    ruin.strike(...data.strike); await fall(round);
  }
}
// what fails in here the page would not hear of by itself: it goes back to the plain fall
onmessage = ({data}) => answer(data).catch(e => postMessage({ failed: String(e?.message || e) }));
