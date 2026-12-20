// The houses of a village and a town, in metres, their fronts to +z: a cottage, a farmhouse, a barn, a town house of three floors; and what stands
// between them: a fence, the church (or a temple, in the wars from before there were churches). One mesh each, worn by the board's surfaces.
//
// === parts ===  === houses ===
import * as THREE from '../vendor/three.module.min.js';
import { part, merge, TILE } from './geo.js?v=15';

// === parts ===
const I = [0, 0, 0], ONE = [1, 1, 1], box = (w, h, d, c, at, tile = TILE.plate, rot = I) => part(new THREE.BoxGeometry(w, h, d), c, at, rot, ONE, false, tile);
const GLASS = '#39434b', WOOD = '#6b4f35', STONE = '#a39a8a', TILES = '#a85a41';
/** a roof with two slopes and its gables: w along x (the ridge), d deep, h high, o: how far it hangs over */
function gable(w, h, d, y, roof, wall, o = 0.45) {
  const a = w / 2, b = d / 2, A = a + o, k = h / b, B = b + o, low = -o * k, t = 0.16, tri = (P, u) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); return g; };
  const slope = (s, up) => { const q = [[-A, low + up, s * B], [A, low + up, s * B], [A, h + up, 0], [-A, h + up, 0]], o6 = s > 0 === up > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2], uv = [[0, 0], [1, 0], [1, 1], [0, 1]]; return tri(o6.flatMap(i => q[i]), o6.flatMap(i => uv[i])); };
  return [...[-1, 1].flatMap(s => [part(slope(s, t), roof, [0, y, 0], I, ONE, false, TILE.roof), part(slope(s, -0.02), '#4a3a2c', [0, y, 0], I, ONE, false, TILE.planks)]),
    part(tri([a, 0, b, a, 0, -b, a, h, 0, -a, 0, -b, -a, 0, b, -a, h, 0], [0, 0, 1, 0, 0.5, 1, 0, 0, 1, 0, 0.5, 1]), wall, [0, y, 0], I, ONE, false, TILE.plate)];
}
/** windows in rows on the front and the back (xs, ys), small ones on the sides */
const panes = (xs, ys, d, w = 0.9, h = 1.15, shut = null) => [-1, 1].flatMap(s => ys.flatMap(y => xs.flatMap(x => [box(w, h, 0.06, GLASS, [x, y, s * (d / 2 + 0.01)]), box(w + 0.24, 0.12, 0.16, '#cfc6b3', [x, y - h / 2 - 0.06, s * (d / 2 + 0.03)]), ...(shut ? [-1, 1].map(q => box(0.42, h, 0.07, shut, [x + q * (w / 2 + 0.22), y, s * (d / 2 + 0.03)], TILE.planks)) : [])])));
const sides = (zs, ys, w) => [-1, 1].flatMap(s => ys.flatMap(y => zs.map(z => box(0.06, 1, 0.75, GLASS, [s * (w / 2 + 0.01), y, z])))), door = (x, d, w = 1.1, h = 2.05) => [box(w, h, 0.1, WOOD, [x, h / 2 + 0.1, d / 2 + 0.02], TILE.planks), box(w + 0.7, 0.2, 0.8, STONE, [x, 0.02, d / 2 + 0.4])], flue = (x, y, z) => [box(0.6, 1.7, 0.6, '#94705c', [x, y, z], TILE.masonry), box(0.76, 0.14, 0.76, '#7c6253', [x, y + 0.85, z])];

// === houses ===
export const homes = {
  cottage: () => merge([box(10, 0.7, 7.4, STONE, [0, 0, 0], TILE.masonry), box(9.8, 3, 7.2, '#ece4d2', [0, 1.6, 0]), ...gable(9.8, 3.6, 7.2, 3.1, TILES, '#e2d8c3'), ...panes([-3, 3], [1.9], 7.2, 0.9, 1.1, '#5d7a6a'), ...sides([-1.5, 1.5], [1.9], 9.8), ...sides([0], [4.3], 9.8), ...door(0.4, 7.2), ...flue(2.2, 6.6, 0.4)], { ao: 1.2 }),
  farm: () => merge([box(16.2, 0.8, 8.2, STONE, [0, 0, 0], TILE.masonry), box(16, 3.2, 8, '#e6dcc6', [0, 1.8, 0]), ...gable(16, 4.6, 8, 3.4, '#95513c', '#8a6a4c'), ...panes([-6, -3.4, 2.2], [2], 8, 0.9, 1.1, '#7b4a3a'), ...sides([-2, 2], [2], 16), ...door(-0.8, 8), box(2.9, 2.7, 0.12, '#5a4029', [5.4, 1.45, 4.03], TILE.planks), ...flue(-3.6, 8, 0.5), ...[-7.9, -2.1, 3.6, 7.9].map(x => box(0.18, 3.2, 0.1, '#6a4b32', [x, 1.8, 4.03], TILE.planks))], { ao: 1.2 }),
  barn: () => merge([box(13.2, 0.5, 8.6, STONE, [0, 0, 0], TILE.masonry), box(13, 3.8, 8.4, '#7a5a3c', [0, 2.05, 0], TILE.planks), ...gable(13, 4.4, 8.4, 3.95, '#7f5040', '#6d5036'), box(3.6, 3.3, 0.14, '#4e3724', [0, 1.75, 4.24], TILE.planks), box(3.9, 0.22, 0.2, '#3c2a1c', [0, 3.5, 4.26], TILE.planks), box(1.4, 1.2, 0.12, '#33261a', [-4.4, 2.6, 4.23], TILE.planks), box(1.4, 1.2, 0.12, '#33261a', [4.4, 2.6, 4.23], TILE.planks)], { ao: 1.2 }),
  town: () => merge([box(8.6, 0.8, 9, STONE, [0, 0, 0], TILE.masonry), box(8.4, 8.6, 8.8, '#e9dfca', [0, 4.5, 0]), ...gable(8.4, 4.4, 8.8, 8.8, '#a4573f', '#ddd2bb', 0.35), ...panes([-2.7, 0, 2.7], [4.9, 7.4], 8.8, 0.95, 1.4, '#6a7f86'), ...panes([-2.7, 2.7], [2.1], 8.8, 1.3, 1.5), ...sides([-2, 2], [4.9, 7.4], 8.4), ...door(0, 8.8, 1.3, 2.4), box(8.6, 0.18, 9, '#cdbf9f', [0, 3.5, 0]), box(8.6, 0.18, 9, '#cdbf9f', [0, 6.1, 0]), ...flue(-2.4, 12.4, -0.6)], { ao: 1.2 }),
  fence: () => merge([...[0.45, 0.85].map(y => box(3, 0.07, 0.04, '#8a7256', [0, y, 0], TILE.planks)), ...[-1.4, -0.7, 0, 0.7, 1.4].map(x => box(0.08, 1.1, 0.07, '#9a8262', [x, 0.5, 0.03], TILE.planks))]),
  church: () => merge([box(9.4, 0.8, 19.4, STONE, [0, 0, -3], TILE.masonry), box(9, 7.6, 19, '#e7dcc4', [0, 4, -3]), ...gable(19, 6, 9, 7.8, '#84493a', '#dccfb4').map(p => ({ ...p, m: new THREE.Matrix4().makeTranslation(0, 0, -3).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).multiply(p.m) })),
    box(6, 20, 6, '#e0d4ba', [0, 10, 9.2]), box(6.4, 0.4, 6.4, '#bfb296', [0, 13.4, 9.2]), box(6.6, 0.5, 6.6, '#bfb296', [0, 20, 9.2]), part(new THREE.ConeGeometry(4.5, 12, 4).rotateY(Math.PI / 4), '#56626c', [0, 26.2, 9.2], I, ONE, false, TILE.roof), box(0.14, 1.9, 0.14, '#c9a84a', [0, 33, 9.2]), box(1, 0.14, 0.14, '#c9a84a', [0, 33.3, 9.2]),
    box(2.2, 3.6, 0.16, WOOD, [0, 1.9, 12.24], TILE.planks), ...[-1, 1].flatMap(s => [box(0.1, 2.6, 1.3, '#2f3942', [s * 3.02, 16.6, 9.2]), box(1.3, 2.6, 0.1, '#2f3942', [0, 16.6, 9.2 + s * 3.02]), ...[-10, -6.4, -2.8, 0.8].map(z => box(0.1, 3.6, 1.1, '#39454e', [s * 4.52, 4.6, z])), ...[-8.2, -4.6, -1].map(z => box(0.9, 5, 0.8, '#cfc3a8', [s * 4.8, 2.5, z]))])], { ao: 1.6 }),
  temple: () => { const col = (x, z) => part(new THREE.CylinderGeometry(0.5, 0.64, 7, 10), '#e6dcc4', [x, 4.6, z], I, ONE, false, TILE.plate); return merge([box(14.6, 0.5, 25, '#cfc4ab', I), box(13.6, 0.5, 24, '#d6cbb2', [0, 0.45, 0]), box(12.8, 0.5, 23, '#ddd2ba', [0, 0.9, 0]), box(7, 7, 15, '#d8c8a6', [0, 4.6, 0]), box(12.6, 1.2, 22.6, '#ddd2ba', [0, 8.7, 0]), ...gable(22.6, 2.8, 12.6, 9.3, '#a85f42', '#dccfb2').map(p => ({ ...p, m: new THREE.Matrix4().makeRotationY(Math.PI / 2).multiply(p.m) })), box(2.4, 4.6, 0.2, '#4f3a26', [0, 3.4, 7.55], TILE.planks), ...[-5.4, 5.4].flatMap(x => Array.from({ length: 8 }, (_, i) => col(x, -10.4 + i * 2.97))), ...[-10.4, 10.4].flatMap(z => [-1.8, 1.8].map(x => col(x, z)))], { ao: 1.6 }); },
};
