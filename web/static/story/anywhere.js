// anywhere.js -- a film for a map nobody knows yet: all the worlds drawn by chance (server/wild.py) share one film (zufall/), directed on
// the world maps/zufall.js. On another world its places are where they are on that one's board: the boards are equally large.
//
//   onto(direction, map) ─▶ the same direction in the other map's degrees
//     camera ... the same part of the board
//     the battle at the land that is nearest there, from its neighbour nearest to where they came from (direction.fought: which two lands
//                those are on the first world); the camera of its scene goes along
//     areas .... by number, as they are: every world has at least 30 lands, numbered group after group
//   direction.frame: [west, south, east, north], the degrees of the board it was written for
const SQ3 = Math.sqrt(3);

export function onto(direction, map) {
  const [w, s, e, n] = direction.frame, W = map.lon0, N = map.latTop, E = W + map.cols * map.lonStep, S = N - map.rows * map.latStep;
  const place = ([x, y]) => [W + (x - w) / (e - w) * (E - W), S + (y - s) / (n - s) * (N - S)], box = ([a, b, c, d]) => [...place([a, b]), ...place([c, d])];
  const middle = t => [W + (t.seed[0] + 0.5 * (t.seed[1] & 1) + 0.5) * map.lonStep, N - (t.seed[1] + 0.5) * map.latStep];
  const apart = (p, q) => Math.hypot((p[0] - q[0]) / map.lonStep * SQ3, (p[1] - q[1]) / map.latStep * 1.5);
  const nearest = (p, ids) => ids.reduce((b, i) => (apart(middle(map.terr[i]), p) < apart(middle(map.terr[b]), p) ? i : b));
  const sea = new Set(map.sea.map(String)), beside = t => map.adj.filter(p => p.includes(t) && !sea.has(String(p))).map(([a, b]) => (a === t ? b : a));
  const inland = map.terr.map((_, i) => i).filter(i => beside(i).length);
  // the fight: its two lands, the same two colours, and the camera over them
  const fight = direction.scenes.find(z => z.battles)?.battles[0][1], aim = fight && place(fight.at), to = fight && nearest(aim, inland), from = fight && nearest(place(fight.from), beside(to)), [was, stood] = direction.fought || [];
  const A = fight && middle(map.terr[to]), B = fight && middle(map.terr[from]), land = i => (i === stood ? to : i === was ? from : i);
  const scene = z => {
    if (!z.battles) return { ...z, camera: z.camera.map(([k, b, ...more]) => [k, box(b), ...more]) };
    const shift = ([a, b, c, d]) => [a + A[0] - aim[0], b + A[1] - aim[1], c + A[0] - aim[0], d + A[1] - aim[1]];
    return { ...z, camera: z.camera.map(([k, b, ...more]) => [k, shift(box(b)), ...more]), battles: z.battles.map(([k, b]) => [k, { ...b, at: A, from: B }]), areas: (z.areas || []).map(([k, side, ids, p]) => [k, side, ids.map(land), p]) };
  };
  return { ...direction, last: box(direction.last), scenes: direction.scenes.map(scene) };
}
