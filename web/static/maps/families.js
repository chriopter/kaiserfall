// families.js -- one look says who belongs to whom: a team's colours are of one family, the first team warm, the second cool, the third
// green. The powers of a war have them in their map (maps/<id>.js sides[].color, one alliance warm, the other cool); with dealt lands
// the table gives them out (lobby/tisch.js). The team's arms are of its family (lobby/tisch.js, view.js).
export const FAMILIES = [['#b92d25', '#dd7a2a', '#e3b82e', '#dd8f8a', '#7d2430'], ['#2b62b8', '#73b7e2', '#7a4fb0', '#1f9a94', '#253f86'], ['#2f8f4e', '#a3bf45', '#1d5f45', '#86c9a0', '#6b7430']];
/** the family (0, 1, 2) most of these colours are of; undefined: of none, as in a game from before */
export function familyOf(colors) {
  const n = FAMILIES.map(f => colors.filter(c => f.includes(c)).length), most = Math.max(...n); return most ? n.indexOf(most) : undefined;
}
/** everybody at a table [{color, team}] in a colour of his team's family, his own where it is of it; who stands alone keeps his, or gets one of a family no team has */
export function dress(list) {
  const teams = new Set(list.map(x => x.team).filter(t => t !== undefined)); if (!teams.size) return list;
  const worn = new Set(), free = [...FAMILIES.filter((_, t) => !teams.has(t)).flat(), '#e4ddcb', '#4a5058', '#8d6a4a', ...FAMILIES.flat()];
  for (const x of [...list].sort((a, b) => (a.team ?? 9) - (b.team ?? 9))) {
    const own = x.team === undefined ? free : FAMILIES[x.team], first = c => !worn.has(c);
    x.color = own.includes(x.color) && first(x.color) ? x.color : own.find(first) || free.find(first); worn.add(x.color);
  }
  return list;
}
