# Rapier 3D

`@dimforge/rapier3d` **0.19.3** (npm), Apache License 2.0 (`LICENSE`), https://rapier.rs. Used by `lobby/ruin-worker.js` only.

- `rapier3d.wasm`: `rapier_wasm3d_bg.wasm` of the package, unchanged (sha256 `6a1c4773be3dc8b5addbf2837a9e178c6b6c79b660e04bb30e48d40b32ec2ce1`).
- `rapier3d.js`: the package's JavaScript, bundled with esbuild 0.28.2 (`--bundle --format=esm --minify --target=es2021`).
  Changed: `rapier_wasm3d.js` holds only `export * from "./rapier_wasm3d_bg.js"`, and the entry is

```js
import * as bg from './r/rapier_wasm3d_bg.js';
export { World, RigidBodyDesc, ColliderDesc, EventQueue, ActiveEvents, ActiveHooks, SolverFlags } from './r/exports.js';
/** bytes: what rapier3d.wasm holds */
export async function init(bytes) {
  const { instance } = await WebAssembly.instantiate(bytes, { './rapier_wasm3d_bg.js': bg });
  bg.__wbg_set_wasm(instance.exports);
}
```

A page under the site's Content-Security-Policy may not compile WebAssembly; a worker may, its script carries no policy.
