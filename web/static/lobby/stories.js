// stories.js -- "Szenarien": every map with its war, one below the other
//
//   /maps/list.js ─▶ a poster per map: picture, title, years, one line, how many play
//   Spielen ─▶ play(id): the new room, where its film runs (tisch.js)
//   The world map is a fictional war: no sides, its countries are dealt; its film says so in its first words.
import { $t } from '/lang/t.js';
import { el, icon, versus } from '/site/site.js?v=15';
import { LIST } from '/maps/list.js';
import { aim, breadth } from '/maps/photo.js?v=8';

export const SCENE = {
  mittelmeer: { picture: 'rhone', focus: '61% 40%', line: $t`Mit Elefanten über die Alpen, gegen Rom.`,
    alt: $t`Hannibals Elefanten setzen auf Flößen über die Rhône`, credit: 'Henri-Paul Motte, 1878' },
  mesopotamien: { picture: 'palaeste', focus: '84% 50%', line: $t`Babylon und Meder stürzen ein Weltreich.`,
    alt: $t`Die assyrischen Paläste am Tigris`, credit: 'Austen Henry Layard, 1853' },
  nordamerika: { picture: 'grimross', focus: '22% 50%', line: $t`Zwei Kronen, viele Nationen, ein Kontinent.`,
    alt: $t`Rauch über dem Dorf Grimross`, credit: 'Thomas Davies, 1758' },
  weltkrieg: { picture: 'gas', focus: '43% 40%', line: $t`Ein Krieg, der alle Kontinente erfasst.`,
    alt: $t`Vom Gas geblendete Soldaten gehen hintereinander, jeder die Hand auf der Schulter des Vordermanns`, credit: 'John Singer Sargent, 1919' },
  bauernkrieg: { picture: 'weinsberg', focus: '62% 40%', line: $t`Bauern fordern ihre Freiheit, die Fürsten schlagen zurück.`,
    alt: $t`Eine Gräfin kniet vor bewaffneten Bauern`, credit: 'Matthäus Merian, 1629' },
  kosovo: { picture: 'kukes', focus: '45% 60%', line: $t`Aufstand, Vertreibung und Luftkrieg auf dem Balkan.`,
    alt: $t`Flüchtlingslager vor hohen Bergen`, credit: 'Albinfo, 1999' },
  emukrieg: { picture: 'rudel', focus: '50% 40%', line: $t`Zwei Maschinengewehre gegen zwanzigtausend Emus.`,
    alt: $t`Vier Emus im Busch, eines blickt in die Kamera`, credit: 'Jim Bendon, 2015' },
  odyssee: { picture: 'polyphem', focus: '42% 50%', years: $t`Sage`, line: $t`Zehn Jahre Irrfahrt, und nur ein Weg nach Hause.`,
    alt: $t`Das Schiff des Odysseus im Morgenlicht vor der Insel des Kyklopen`, credit: 'J. M. W. Turner, 1829' },
  polo: { picture: 'abfahrt', focus: '60% 45%', line: $t`Von Venedig zum Großkhan, und übers Meer zurück.`,
    alt: $t`Die Brüder Polo reiten aus dem Stadttor`, credit: 'Boucicaut-Meister, 1410' },
  zhenghe: { picture: 'calicut', focus: '55% 60%', line: $t`Chinas Schatzflotte segelt bis nach Afrika.`,
    alt: $t`Segelschiffe vor der Hafenstadt Calicut`, credit: 'Braun und Hogenberg, 1572' },
  europa1939: { picture: 'omaha', focus: '42% 45%', line: $t`Eroberung, Völkermord und Befreiung.`,
    alt: $t`Soldaten waten aus einem Landungsboot an den Strand der Normandie`, credit: 'Robert F. Sargent, 1944' },
  vietnam: { picture: 'okinawa', focus: '50% 40%', line: $t`Ein geteiltes Land, ein Krieg der Großmächte.`,
    alt: $t`Seeleute stoßen einen Hubschrauber über Bord`, credit: 'U.S. Marine Corps, 1975' },
  dreissig: { picture: 'magdeburg', focus: '10% 50%', line: $t`Glaube und Macht verwüsten das Herz Europas.`,
    alt: $t`Truppen vor der brennenden Stadt Magdeburg an der Elbe`, credit: $t`Werkstatt Merian, 1659` },
  napoleon: { picture: 'austerlitz', focus: '70% 45%', line: $t`Ein Kaiser gegen Europa, von Lissabon bis Moskau.`,
    alt: $t`Napoleon auf einem Schimmel nach der Schlacht bei Austerlitz`, credit: 'François Gérard, 1810' },
  xuanzang: { picture: 'xuanzang', focus: '50% 25%', line: $t`Ein Mönch, ein Verbot und sechzehn Jahre Weg nach Indien und zurück.`,
    alt: $t`Der Mönch Xuanzang wandert mit einem Traggestell voller Schriftrollen`, credit: $t`Unbekannter Maler, 14. Jahrhundert` },
  sezession: { picture: 'freiheitsritt', focus: '37% 50%', line: $t`Vier Jahre Krieg um Union und Sklaverei.`,
    alt: $t`Eine Familie flieht zu Pferd aus der Sklaverei`, credit: 'Eastman Johnson, 1862' },
  imjin: { picture: 'busan', focus: '88% 50%', line: $t`Japans Heer landet in Korea, und ganz Ostasien gerät in Krieg.`,
    alt: $t`Schiffe und Soldaten vor der Festung Busanjin`, credit: 'Byeon Bak, 1760' },
  peloponnes: { picture: 'athena', focus: '50% 30%', line: $t`Seemacht gegen Landmacht: Griechenland zerreißt sich selbst.`,
    alt: $t`Relief der Göttin Athena, die sich mit gesenktem Kopf auf ihre Lanze stützt`, credit: $t`Athen, um 460 v. Chr.` },
  mongolen: { picture: 'dschingis', focus: '50% 40%', line: $t`Aus der Steppe erobert ein Reiterheer halb Eurasien.`,
    alt: $t`Bildnis Dschingis Khans mit weißer Mütze und langem Bart`, credit: $t`Yuan-Hof, 14. Jahrhundert` },
  ibnbattuta: { picture: 'mali', focus: '52% 40%', line: $t`Fast dreißig Jahre unterwegs, von Tanger bis Indien und Mali.`,
    alt: $t`Ein König von Mali mit Goldkugel auf einer alten Weltkarte`, credit: $t`Katalanischer Weltatlas, 1375` },
  welt: { picture: 'erdkarte', focus: '50% 42%', fiction: true, years: $t`Fiktiv`, line: $t`Sechs Kontinente, zugelost. Wer holt sie sich?`,
    alt: $t`Alte Weltkarte mit zwei Erdhälften, von Himmel, Feuer, Wasser und Erde umgeben`, credit: 'Henricus Hondius, 1630' },
  burg: { picture: 'mauer', focus: '58% 45%', fiction: true, years: $t`Fiktiv`, line: $t`Wer die Tore hält, hält die Burg.`,
    alt: $t`Eine Burg mit drei Mauerringen an einem See, ein Heer zieht über die Brücke`, credit: 'Kaiserfall' },
  weltraum: { picture: 'landung', focus: '54% 50%', fiction: true, years: $t`Fiktiv`, line: $t`Fünf Welten, ein Gürtel aus Fels und kein Tropfen Wasser.`,
    alt: $t`Raumfahrer mit einem Rover auf einer gelben Welt, dahinter ihr Ring`, credit: 'Kaiserfall' },
  unterwelt: { picture: 'kristalle', focus: '72% 50%', fiction: true, years: $t`Fiktiv`, line: $t`Sechs Hallen, zehn Brücken, darunter Glut.`,
    alt: $t`Krieger zwischen leuchtenden Kristallen über einem See aus Glut`, credit: 'Kaiserfall' },
  piraten: { picture: 'insel', focus: '93% 50%', fiction: true, years: $t`Fiktiv`, line: $t`Viel Meer, wenig Gesetz und kein freier Liegeplatz.`,
    alt: $t`Segelschiffe vor einer Insel mit rauchendem Vulkan`, credit: 'Kaiserfall' },
  drachenwinter: { picture: 'pass', focus: '53% 45%', fiction: true, years: $t`Fiktiv`, line: $t`Der Thron ist leer, und der Schnee fällt.`,
    alt: $t`Reiter und Fußvolk ziehen durch einen verschneiten Pass`, credit: 'Kaiserfall' },
  zufall: { picture: 'aufbruch', focus: '50% 45%', fiction: true, years: $t`Fiktiv`, line: $t`Jede Partie eine Welt, die es noch nie gab.`,
    alt: $t`Ein Heer blickt von einer Anhöhe auf ein unbekanntes Land im ersten Licht`, credit: 'Kaiserfall' },
};
/** "218 v. Chr. – 201 v. Chr." -> "218 – 201 v. Chr." (the translations are short already) */
export const years = text => text.replace(/ v\. Chr\.(?= – .* v\. Chr\.)/,'');

/** pointed at (or reached by the keyboard), the poster turns into its map as it looks in the game: the lands whole, behind them the same map out of focus */
function turn(card,id) {
  const far = el('img'), near = el('img'), board = el('div','poster-map',null,[far,near]); board.setAttribute('aria-hidden','true'); far.alt = near.alt = '';
  near.style.aspectRatio = Math.max(1.3,Math.min(breadth(id),2.3));
  const come = () => { if (board.isConnected) return; card.querySelector('.poster-art').after(board); aim(far,id); aim(near,id); };
  card.addEventListener('pointerenter',e => { if (e.pointerType !== 'touch') come(); }); card.addEventListener('focusin',come);
}

/** between the wars that were and the invented ones: a line across, what follows named in its middle */
export const divide = () => el('h3','divide',null,[el('span',null,$t`Fiktive Szenarien`)]);
/** one war after the other: its painting, at its foot years, title and one line; pointed at, its map (turn) above it the film, below the way straight to the table: begin(id); in `tools` the choice of all, real or invented wars. -> mark(the played maps): the others get a ribbon */
export function renderStories(host,play,begin,tools) {
  const row = el('div'), cards = [];
  for (const map of LIST.filter(m => SCENE[m.id])) {
    const scene = SCENE[map.id], title = scene.title || $t(map.title), picture = el('img','poster-art');
    picture.loading = 'lazy'; picture.decoding = 'async';
    picture.alt = scene.alt; picture.title = scene.credit; picture.style.objectPosition = scene.focus; picture.src = `/story/${map.id}/img/${scene.picture}.webp`;
    // the whole poster is the button: one press and its film plays, with the way to the table under it
    const start = el('button','story-play'); start.type = 'button'; start.setAttribute('aria-label',$t`${title} ansehen`); start.onclick = () => play(map.id);
    // how many can play: the war's powers; the world, dealt by chance, takes up to six
    const n = map.sides || 6, many = el('span','poster-many',null,[icon('person'),String(n)]);
    many.title = $t`${n} Spieler`; many.setAttribute('role','img'); many.setAttribute('aria-label',many.title);
    const facts = el('div','poster-facts',null,[many]);
    if (map.allies) { const allies = el('span',null,versus(map.allies)); allies.title = $t`mit den Bündnissen der Zeit spielbar`; facts.append(allies); }
    const go = el('span','poster-go',null,[el('i',null,null,[icon('play')]),$t`Film ansehen`]); go.setAttribute('aria-hidden','true');
    const now = el('button','poster-now',$t`Dieses Szenario spielen`); now.type = 'button'; now.setAttribute('aria-label',$t`${title}: Dieses Szenario spielen`); now.onclick = () => begin(map.id);
    const card = el('article','story',null,[picture,el('div','poster-words',null,[el('span','poster-years',scene.years || years($t(map.dates))),el('h3',null,title),el('p',null,scene.line),facts]),go,start,now]);
    turn(card,map.id); card.dataset.theme = map.id; cards.push([card,!!scene.fiction]);
  }
  // what is not chosen is taken out, not hidden: the rest moves up
  const ways = [[$t`Szenarien`,() => true],[$t`Reale Szenarien`,fiction => !fiction],[$t`Fiktive Szenarien`,fiction => fiction]];
  // the heading itself is the switch: a click shows the next; pointed at, it glows and shows a turning sign
  const word = el('span'), choice = el('button','story-choice',null,[word]); choice.type = 'button'; choice.title = $t`Alle, reale oder fiktive zeigen`;
  choice.insertAdjacentHTML('beforeend','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500A8.500 8.500 0 0 1 19 7M19 3v4h-4M20 14.500A8.500 8.500 0 0 1 5 17M5 21v-4h4"/></svg>');
  let at = 0;
  const show = () => {
    word.textContent = ways[at][0];
    const [real,made] = [false,true].map(kind => ways[at][1](kind) && el('div','stories',null,cards.filter(c => c[1] === kind).map(([card]) => card)));
    row.replaceChildren(...[real,real && made && divide(),made].filter(Boolean));
  };
  choice.onclick = () => { at = (at + 1) % ways.length; show(); };
  show(); tools?.append(choice);
  host.append(el('div','head',null,[el('h2',null,$t`Szenarien`)]),row);
  host.hidden = !row.childElementCount;
  return played => { for (const [card] of cards) { card.querySelector('.poster-new')?.remove(); if (played.size && !played.has(card.dataset.theme)) card.append(el('span','poster-new',null,[el('i',null,$t`Neu`)])); } };
}
