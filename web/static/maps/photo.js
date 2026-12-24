// photo.js -- a map as it looks in the game, without armies (tools/map_pictures.sh takes the photographs and writes BILD and LAND here)
//
//   aim(img, id, {left, right, top, bottom}) ─▶ the photograph in that place, always with ALL lands of the map to be seen, whatever the shape of
//                                               the place; the four are the shares of it that words lie on: the lands keep clear of them
//   Each photograph has far more sea and country round the lands than is needed; LAND says where the lands lie in it: [x, y, width, height], as
//   shares of the picture, and the picture's own shape. The <img> itself stays empty, the photograph is its background, so it can be cut freely.
// A world drawn by chance (maps/index.js isWorld) has no photograph: atlas.js paints it, once a page.
import { isWorld, loadMap } from './index.js?v=10';

const BILD = 'f0398dee';
const LAND = {"mesopotamien": [0.1746, 0.3176, 0.6508, 0.3647, 1.324], "mittelmeer": [0.1777, 0.3165, 0.6445, 0.3671, 1.34], "nordamerika": [0.3202, 0.1712, 0.3596, 0.6577, 2.3873], "welt": [0.0812, 0.358, 0.8376, 0.284, 1.0308], "weltkrieg": [0.2656, 0.2502, 0.4687, 0.4996, 1.8426], "polo": [0.174, 0.3176, 0.652, 0.3649, 1.3246], "odyssee": [0.269, 0.2437, 0.4621, 0.5125, 1.8605], "kosovo": [0.2821, 0.2293, 0.4359, 0.5414, 1.9815], "bauernkrieg": [0.3175, 0.1788, 0.365, 0.6424, 2.366], "zhenghe": [0.1313, 0.3387, 0.7375, 0.3226, 1.171], "vietnam": [0.4051, 0.0455, 0.1897, 0.9091, 3.2999], "ibnbattuta": [0.1863, 0.3104, 0.6273, 0.3792, 1.3767], "europa1939": [0.2826, 0.2294, 0.4348, 0.5413, 1.9864], "dreissig": [0.3094, 0.189, 0.3813, 0.6221, 2.2652], "weltraum": [0.2926, 0.2141, 0.4148, 0.5719, 2.0759], "unterwelt": [0.28, 0.2298, 0.44, 0.5404, 1.9617], "piraten": [0.2803, 0.2306, 0.4393, 0.5389, 1.9561], "drachenwinter": [0.3043, 0.1962, 0.3914, 0.6075, 2.2053], "burg": [0.3138, 0.1816, 0.3724, 0.6369, 2.3118], "napoleon": [0.2792, 0.2327, 0.4415, 0.5347, 1.9561], "xuanzang": [0.3254, 0.1681, 0.3492, 0.6638, 2.4096], "sezession": [0.2714, 0.2403, 0.4573, 0.5194, 1.8887], "imjin": [0.2588, 0.2541, 0.4825, 0.4919, 1.7855], "peloponnes": [0.1635, 0.3279, 0.6729, 0.3442, 1.2834], "mongolen": [0.1732, 0.318, 0.6535, 0.364, 1.3213], "zufall": [0.2346, 0.2763, 0.5307, 0.4473, 1.6239], "emukrieg": [0.2694, 0.2459, 0.4612, 0.5082, 1.8725], "sturmfels": [0.2883, 0.22, 0.4235, 0.5599, 2.0325], "sechsburgen": [0.2824, 0.2275, 0.4353, 0.5451, 1.9786], "moor": [0.2849, 0.2237, 0.4303, 0.5526, 2.0072], "kaiserstadt": [0.3297, 0.1534, 0.3407, 0.6932, 2.5165], "haefen": [0.2368, 0.2743, 0.5264, 0.4513, 1.6384], "sternenzitadelle": [0.2761, 0.2353, 0.4477, 0.5294, 1.929], "erben": [0.2437, 0.2688, 0.5125, 0.4625, 1.6851], "hammurabi": [0.1874, 0.3097, 0.6251, 0.3806, 1.3815], "kreuzzug": [0.2957, 0.2109, 0.4086, 0.5782, 2.099], "kadesch": [0.3559, 0.0888, 0.2883, 0.8223, 2.9851], "alexander": [0.138, 0.3436, 0.7239, 0.3129, 1.193], "streitende": [0.2924, 0.2167, 0.4151, 0.5667, 2.0804], "reichskrise": [0.2518, 0.2609, 0.4965, 0.4781, 1.7395], "maurya": [0.3499, 0.1057, 0.3002, 0.7887, 2.8629], "heraclius": [0.2644, 0.2476, 0.4713, 0.5047, 1.8321]};
const NOTHING = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==', WIDE = 1200;
const painted = new Map();      // a world's id -> the address of its painting, once it is dry
export const photo = (id, small) => painted.get(id) || `/maps/bild/${id}${small ? '-klein' : ''}.webp?v=${BILD}`;

/** how much wider than high the lands lie together */
export const breadth = id => { const [, , w, h, shape] = LAND[id] || [0, 0, 1, 1, 2.2222]; return shape * w / h; };

/** the world's painting is made and stands in LAND and `painted` like a photograph */
const easel = new Map();
function paint(id) {
  if (!easel.has(id)) easel.set(id, Promise.all([loadMap(id), import('./atlas.js?v=1')]).then(async ([map, { paintWorld }]) => {
    const { canvas, land } = await paintWorld(map), blob = await new Promise(done => canvas.toBlob(done, 'image/webp', 0.9));
    LAND[id] = land; painted.set(id, URL.createObjectURL(blob));
  }));
  return easel.get(id);
}

const places = new WeakMap(), watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(list => { for (const e of list) cut(e.target); });
/** -> a promise: the picture has come */
export function aim(img, id, free = {}) {
  if (img.getAttribute('src') !== NOTHING) img.src = NOTHING;
  places.set(img, { id, free: { left: 0, right: 0, top: 0, bottom: 0, ...free } }); watch?.observe(img);
  if (isWorld(id) && !painted.has(id)) return paint(id).then(() => (places.get(img)?.id === id ? cut(img) : undefined), e => console.warn('no picture of ' + id + ':', e.message));
  return cut(img);
}
function cut(img) {
  const p = places.get(img), w = img.clientWidth, h = img.clientHeight; if (!p || !w || !h || (isWorld(p.id) && !painted.has(p.id))) return Promise.resolve();
  const [lx, ly, lw, lh, shape] = LAND[p.id] || [0, 0, 1, 1, 2.2222], { left, right, top, bottom } = p.free, AIR = .93;
  const room = [w * (1 - left - right), h * (1 - top - bottom)];
  const wide = Math.max(Math.min(room[0] * AIR / lw, room[1] * AIR * shape / lh), w, h * shape), high = wide / shape;        // as large as the lands allow, but never smaller than the place
  const at = (mid, free0, span, size, full) => Math.min(0, Math.max(full - size, free0 + span / 2 - mid * size));
  const src = photo(p.id, wide * Math.min(2, devicePixelRatio || 1) <= WIDE);
  Object.assign(img.style, { backgroundRepeat: 'no-repeat', backgroundSize: `${wide}px ${high}px`, backgroundPosition: `${at(lx + lw / 2, w * left, room[0], wide, w)}px ${at(ly + lh / 2, h * top, room[1], high, h)}px` });
  if (p.src === src) return p.come;
  p.src = src; const load = new Image(); load.src = src;
  // the small one stands there until the large one has come
  if (!p.come) img.style.backgroundImage = `url("${src}")`;
  return p.come = load.decode().then(() => { if (p.src === src) img.style.backgroundImage = `url("${src}")`; }).catch(() => {});
}
