// What a land is like once one comes down to it: one table for all maps. gfx/earth.js paints and shapes by it, gfx/near.js plants by it, the view takes
// its sky from it. To change how a desert or a moon looks, change it here.
//
//   CLIMATE   a ground kind of the board (gfx/ground.js KIND) ─▶ how much wood, how dry, how cold, how stony; everything between two kinds is mixed
//   TONE      the colours all lands are painted with (linear)
//   REALMS    a map ─▶ what is different there; realm(id) fills in the rest from EARTH
//
// === kinds ===  === colours ===  === realms ===

// === kinds ===
/** 0 .. 255 each: wood, dry, cold, stony. Dry over 190: dunes, no village, no field; cold over 180: snow lies; villages and fields need a mild land */
export const CLIMATE = {
  grass: [85, 0, 0, 10], wood: [150, 0, 0, 20], jungle: [225, 0, 0, 10], steppe: [45, 120, 0, 25], desert: [0, 255, 0, 40],
  rock: [60, 30, 60, 200], snow: [70, 0, 255, 60], beach: [40, 90, 0, 10], basalt: [0, 0, 0, 255], paving: [10, 40, 0, 120],
};

// === colours ===
export const TONE = {
  meadow: [[0.070, 0.140, 0.034], [0.168, 0.182, 0.066]],            // lush, dry
  jungle: [[0.020, 0.062, 0.016], [0.066, 0.130, 0.026]],            // crowns in the shade and in the light where it never is dry
  wood: [[0.024, 0.052, 0.018], [0.062, 0.100, 0.032]],              // the same in a wood of the north
  sand: [[0.420, 0.300, 0.160], [0.560, 0.430, 0.250]], gravel: [0.300, 0.235, 0.165], varnish: [0.170, 0.115, 0.080],      // dunes, the stony plain, rock burnt by the sun
  snow: [0.56, 0.61, 0.68], ice: [0.38, 0.50, 0.60],
  // wheat, plough, young corn, stubble, lucerne, meadow, fallow
  crop: [[0.390, 0.300, 0.120], [0.165, 0.112, 0.066], [0.120, 0.198, 0.048], [0.320, 0.272, 0.130], [0.080, 0.152, 0.040], [0.100, 0.178, 0.044], [0.180, 0.172, 0.080]],
};

// === realms ===
/** metres: how long a unit of the board is (null: the map's own latitudes say it); top: the height that fills its picture of heights (tools/build_ground.py);
 *  bare: nothing grows, nobody has a field or a village; craters: how deep the pits are (0: none); sea: water, lava or the void; clouds, stars: in the sky, 0 .. 1;
 *  soil: how much of the board's own ground colour a bare land keeps; floor: so near one may come, metres */
const EARTH = { metres: null, top: 2600, bare: false, craters: 0, sea: 'water', clouds: 1, stars: 0, soil: 0, floor: 8 };
const REALMS = {
  welt: { top: 4600 }, heraclius: { top: 4600 }, maurya: { top: 4600 }, mesopotamien: { top: 3000 }, streitende: { top: 3000 }, alexander: { top: 4600 }, kreuzzug: { top: 2600 }, hammurabi: { top: 3000 }, nordamerika: { top: 1200 }, vietnam: { top: 2000 }, odyssee: { top: 2200 }, polo: { top: 4600 }, zhenghe: { top: 3000 }, bauernkrieg: { top: 2200 },
  dreissig: { top: 2200 }, ibnbattuta: { top: 3600 }, xuanzang: { top: 5200 }, imjin: { top: 2200 }, emukrieg: { top: 700 },
  burg: { metres: 2000, top: 900 }, piraten: { metres: 2000, top: 900 }, drachenwinter: { metres: 5000, top: 2600 },
  kaiserstadt: { metres: 1800, top: 900 }, erben: { metres: 3500, top: 1200 }, haefen: { metres: 3500, top: 1600 }, moor: { metres: 2500, top: 1000 }, sturmfels: { metres: 1800, top: 1500 },
  sternenzitadelle: { metres: 9000, top: 3000, bare: true, sea: 'void', clouds: 0, stars: 1, soil: 0.7 },
  unterwelt: { metres: 2000, top: 1500, bare: true, sea: 'lava', clouds: 0, soil: 0.75 },
  weltraum: { metres: 20000, top: 5000, bare: true, craters: 1, sea: 'void', clouds: 0, stars: 1, soil: 0.7 },
};
const SEAS = { space: 'void', lava: 'lava' };
/** id: the map's; data: its MAP object: a map with a theme of its own and no line here is told by that */
export function realm(id, data) {
  const t = data?.theme, r = { ...EARTH, ...(t && !REALMS[id] ? { bare: !!t.bare, sea: SEAS[t.sea] || 'water', clouds: t.sea ? 0 : 1, stars: t.sea === 'space' ? 1 : 0, soil: t.bare ? 0.7 : 0 } : {}), ...REALMS[id] };
  r.metres ??= data?.latStep && !t ? Math.abs(data.latStep) * 111200 / 1.5 : 20000; return r;
}
