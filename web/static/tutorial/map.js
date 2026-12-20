// The tutorial's own little map: six lands, two continents of three. Drawn by hand, a digit a hexagon; no generator,
// not in maps/list.js (nobody can choose it): game-core.js takes it for ?map=tutorial alone. The sea in the north is the
// place of the tutorial's box.
const ART = `
....................
....................
....................
....................
.....00.......444...
...00000.....44444..
..000000....4444444.
..0000000...4444444.
.00000000...444444..
.0000000...33444444.
.000002222.33344444.
..000222223333445...
..112222223333555...
.11112222233335555..
.1111122222.3355555.
.11111122...5555555.
..111111....5555555.
..1111111...555555..
...111111....55555..
....1111.....5555...
.....11.......55....
....................`.trim().split('\n');
const terr = ['Nordwald', 'Südhafen', 'Westtor', 'Osttor', 'Adlerberg', 'Goldküste'].map((name, id) => {
  const cells = [];
  ART.forEach((row, r) => [...row].forEach((x, c) => { if (x === String(id)) cells.push(c, r); }));
  return { name, cont: id < 3 ? 0 : 1, cells };
});
const SQ3 = Math.sqrt(3), at = (c, r) => [SQ3 * (c + .5 * (r & 1)), 1.5 * r];
export const MAP = {
  id: 'tutorial', title: 'Tutorial', cols: 20, rows: ART.length, lon0: -38, latTop: 50, lonStep: .58, latStep: .41,
  continents: ['Westland', 'Ostland'], bonus: [2, 2], colors: ['#c9a227', '#9a5fb5'],
  terr, adj: [[0, 1], [0, 2], [1, 2], [2, 3], [3, 4], [3, 5], [4, 5]],
  // what stands before the opening; tutorial.js GAME names the seed, its opening leaves the lesson's first picture
  sides: [{ name: 'Du', color: '#3d8bf0' }, { name: 'Gegner', color: '#e04848' }], player: 0,
  start: [[0, 1, 1], [1, 1, 2], [2, 0, 1], [3, 1, 4], [4, 0, 1], [5, 0, 2]],
  features: { rivers: [], mountains: [{ points: [at(3, 6), at(6, 5)] }, { points: [at(14, 5), at(17, 7)] }], cities: [] },
};
