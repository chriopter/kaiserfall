// alliances.js -- what the two alliances of a war are called: at the table (lobby/tisch.js) and in the game (game-core.js, view.js).
// The first is `ally: 1` of the map's sides, the second `ally: 2`; who belongs to them and why: content/scenarios/<id>/dossier.md, "Bündnisse als Teams".
// A name says no more than history does: where no treaty bound them, it names the foe or the leading power.
import { $t } from '../lang/t.js';

export const ALLIANCES = {
  weltkrieg: [$t`Mittelmächte`, $t`Entente`],
  mittelmeer: [$t`Karthago und Verbündete`, $t`Rom und Verbündete`],
  mesopotamien: [$t`Gegner Assyriens`, $t`Assyrien und Verbündete`],
  hammurabi: [$t`Babylon, Mari und Aleppo`, $t`Elam und Qatna`],
  kreuzzug: [$t`Kreuzfahrer`, $t`Saladin und Byzanz`],
  nordamerika: [$t`Britische Seite`, $t`Französische Seite`],
  bauernkrieg: [$t`Aufständische Haufen`, $t`Bund und Fürsten`],
  dreissig: [$t`Habsburg und Liga`, $t`Gegner Habsburgs`],
  emukrieg: [$t`Armee und Siedler`, $t`Emus`],
  europa1939: [$t`Achsenmächte`, $t`Alliierte`],
  imjin: [$t`Japan`, $t`Joseon und Ming`],
  kosovo: [$t`Jugoslawien`, $t`NATO, UÇK und Albanien`],
  heraclius: [$t`Byzanz und Türken`, $t`Persien und Awaren`],
  napoleon: [$t`Frankreich und Spanien`, $t`Koalition`],
  peloponnes: [$t`Attischer Seebund`, $t`Sparta und Verbündete`],
  sezession: [$t`Union`, $t`Konföderation`],
  vietnam: [$t`Hanoi und Verbündete`, $t`Saigon und Verbündete`],
};
/** the name of a side made up of powers of these alliances (1, 2 or undefined): the one most of them belong to; '' when none does, or as many to the one as to the other */
export function allianceOf(map, allies) {
  const [a, b] = [1, 2].map(k => allies.filter(x => x === k).length); return a === b ? '' : ALLIANCES[map]?.[a > b ? 0 : 1] || '';
}
