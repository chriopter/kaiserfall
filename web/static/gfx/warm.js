// warm.js -- the shaders and the pictures of a scene reach the graphics card before its first frame, beside the running page. Asked for in the
// middle of a frame, the page would stand still until the driver is done: a hitch in the game at the first shot, the first close look, the film.
//
//   quiet(renderer)                    no log is read from the driver after every shader (reading it waits for it); ?perf=1 still does
//   await warm(renderer, scene, camera)      everything in the scene, also what is hidden so far
const breath = () => new Promise(done => setTimeout(done, 0));
export const quiet = renderer => { renderer.debug.checkShaderErrors = /[?&]perf=1/.test(location.search); };

/** at most `ms`: a slow driver does not hold the game up, what is missing then comes with the first frame, as ever */
export async function warm(renderer, scene, camera, ms = 4000) {
  const end = performance.now() + ms;
  // a driver that cannot do it beside the page does it now, while the page loads: better than at the first shot
  await Promise.race([renderer.compileAsync(scene, camera), new Promise(done => setTimeout(done, ms))]);
  for (const p of renderer.info.programs) { if (performance.now() > end) return; p.getUniforms(); await breath(); }      // three.js asks for them at the first use, and a driver may only then finish its work
  const seen = new Set();
  scene.traverse(o => { for (const m of [o.material].flat()) if (m) for (const t of [m.map, ...Object.values(m.uniforms || {}).map(u => u.value)]) if (t?.isTexture && t.image && t.image.complete !== false) seen.add(t); });
  for (const t of seen) { if (performance.now() > end) return; renderer.initTexture(t); await breath(); }
}
/** the shaders that throw the shadows of everything in `group`: three.js only makes them when the first shadow falls, in the middle of a picture. The materials are
 *  set up as its shadow pass does it, for the surface it draws on */
export async function warmShadows(renderer, group, camera, scene) {
  let map = null; scene.traverse(o => { if (o.isLight && o.castShadow) map ||= o.shadow.map; }); if (!map) return;
  const list = [], old = renderer.getRenderTarget(); group.traverse(o => { if (o.isMesh && o.castShadow && o.customDepthMaterial) list.push([o, o.material]); });
  for (const [o, m] of list) { const d = o.customDepthMaterial; Object.assign(d, { side: m.shadowSide ?? [1, 0, 2][m.side], alphaMap: m.alphaMap, alphaTest: m.alphaToCoverage ? 0.5 : m.alphaTest, map: m.map }); o.material = d; }
  let done; const { fog } = scene; scene.fog = null; renderer.setRenderTarget(map); try { done = renderer.compileAsync(group, camera, scene); } finally { scene.fog = fog; renderer.setRenderTarget(old); for (const [o, m] of list) o.material = m; }
  await done; await settle(renderer);
}
/** a driver may only finish a shader when it is asked about it: asked one a breath */
export async function settle(renderer) { for (const p of [...renderer.info.programs]) { p.getUniforms(); await breath(); } }

/** other shaders for the same scene (its light with or without shadows): `turn` changes the scene and, called again, back; they are made while the old ones are drawn on */
export async function rewarm(renderer, scene, camera, turn, ms = 3000) {
  turn(); renderer.compile(scene, camera); turn();
  const end = performance.now() + ms; while (performance.now() < end && renderer.info.programs.some(p => !p.isReady())) await breath();
  for (const p of renderer.info.programs) { p.getUniforms(); await breath(); }
}

/** the steps of a generator, done while the page has nothing else to do; `go`() false: no longer wanted */
export function idly(steps, go = () => true) {
  const ask = globalThis.requestIdleCallback || (f => setTimeout(() => f({ timeRemaining: () => 5 }), 60));
  const some = idle => { do { if (!go() || steps.next().done) return; } while (idle.timeRemaining() > 6); ask(some); };
  ask(some);
}
