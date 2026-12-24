// stories.js -- "Szenarien": every map with its war, one below the other
//
//   /maps/list.js ─▶ a poster per map: picture, title, years, one line, how many play
//   Spielen ─▶ play(id): the new room, where its film runs (tisch.js)
//   The world map is a fictional war: no sides, its countries are dealt; its film says so in its first words.
import { $t } from '/lang/t.js';
import { el, icon, versus } from '/site/site.js?v=15';
import { LIST } from '/maps/list.js';
import { aim, breadth, photo } from '/maps/photo.js?v=9';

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
  kreuzzug: { picture: 'saladin', focus: '45% 40%', years: '1189 – 1192', line: $t`Drei Herrscher, ein Ziel und kein gemeinsamer Plan.`,
    alt: $t`Bildnis Sultan Saladins mit hohem weißem Turban und langem Bart`, credit: $t`Cristofano dell’Altissimo, vor 1568`,
    lage: $t`Vor Akkon belagern die Kreuzfahrer die Stadt, und Saladin belagert die Kreuzfahrer. Barbarossa steht mit seinem Heer erst in Thrakien. Zwölf Städte bringen jede Runde Truppen, Konstantinopel am meisten, und über das Meer sind sie schnell erreicht.` },
  streitende: { picture: 'kaiser', focus: '50% 20%', years: $t`260 – 221 v. Chr.`, line: $t`Sieben Könige, und jeder hält sich für den einzigen.`,
    alt: $t`Bildnis des Ersten Kaisers mit strengem Blick, dunklem Bart und bestickter Robe`, credit: $t`Chinesisches Album, 18. Jahrhundert`,
    lage: $t`Qin und Zhao liegen sich bei Changping gegenüber, die anderen Reiche warten ab. Jede Stadt bringt jede Runde Truppen, Xianyang und Linzi am meisten. Straßen und Kanäle verbinden ferne Städte: Von Dingtao ist es nur ein Zug bis Wu.` },
  alexander: { picture: 'alexander', focus: '50% 25%', years: $t`334 – 323 v. Chr.`, line: $t`Er wollte nur kurz nach Persien.`,
    alt: $t`Kopf Alexanders mit wildem Haar und großen Augen, Ausschnitt eines antiken Mosaiks`, credit: $t`Alexandermosaik, um 100 v. Chr.`,
    lage: $t`Alexander steht mit seinem Heer in Sardes. Vor ihm liegt das Perserreich in vier Teilen, hinter dem Indus wartet Poros. Jede Stadt bringt jede Runde Truppen, Babylon und Baktra am meisten. Auf der Königsstraße ist es von Sardes nur ein Zug bis Susa.` },
  hammurabi: { picture: 'gesetz', focus: '12% 30%', years: $t`1764 – 1761 v. Chr.`, line: $t`Sechs Könige, ein Gesetz und sehr viele Briefe.`,
    alt: $t`Relief: König Hammurabi steht mit erhobener Hand vor dem thronenden Gott Schamasch`, credit: $t`Gesetzesstele, Babylon, 18. Jahrhundert v. Chr.`,
    lage: $t`Elams Heer steht vor Babylon, Mari und Aleppo helfen Hammurabi, Qatna hält zu Elam, und Larsa wartet ab. Jede Stadt bringt jede Runde Truppen, Babylon und Susa am meisten. Handelswege führen quer durchs Land: Von Susa ist es nur ein Zug bis Mari.` },
  ibnbattuta: { picture: 'mali', focus: '52% 40%', line: $t`Fast dreißig Jahre unterwegs, von Tanger bis Indien und Mali.`,
    alt: $t`Ein König von Mali mit Goldkugel auf einer alten Weltkarte`, credit: $t`Katalanischer Weltatlas, 1375` },
  kadesch: { picture: 'ramses', focus: '70% 30%', years: $t`1274 v. Chr.`, line: $t`Beide Seiten haben gewonnen. Sagen beide.`,
    alt: $t`Kopf Pharao Ramses' II. aus rotem Granit`, credit: $t`Kopf einer Kolossalstatue, 13. Jh. v. Chr., Foto: Clément Bardot`,
    lage: $t`Ägypten und Hatti stoßen in Syrien zusammen, Amurru hat gerade die Seite gewechselt. Runde Städte bringen jede Runde Truppen, Theben und Hattuscha am meisten. Handelswege führen von Byblos ins Delta, von Babylon nach Karkemisch und von Kerma durch die Wüste.` },
  reichskrise: { picture: 'zenobia', focus: '22% 30%', years: $t`271 n. Chr.`, line: $t`Drei Kaiser. Auf den Münzen lächeln alle.`,
    alt: $t`Zenobia im blauen Umhang, eine goldene Kette am Arm, blickt über Palmyra`, credit: 'Herbert Gustave Schmalz, 1888',
    lage: $t`Aurelian hält Rom, Karthago und die Donau, Tetricus den Westen, Zenobia Ägypten und Syrien. Runde Städte bringen jede Runde Truppen, Rom und Alexandria am meisten. Die Getreideflotte fährt von Alexandria direkt nach Ostia, die Karawane von Palmyra nach Ktesiphon.` },
  maurya: { picture: 'poros', focus: '30% 30%', years: $t`305 v. Chr.`, line: $t`Provinzen gegen Elefanten: 500 Stück, frei Haus.`,
    alt: $t`Ein Kriegselefant hebt den Rüssel über makedonische Krieger mit runden Schilden`, credit: 'André Castaigne, 1899',
    lage: $t`Chandragupta hält Punjab und Ganges, Seleukos kommt von Baktrien her, im Süden warten Kalinga, Andhra und die Tamilen. Runde Städte bringen jede Runde Truppen, Pataliputra und Taxila am meisten. Die Königsstraße verbindet beide direkt, Schiffe fahren von Tamralipti nach Taprobane.` },
  heraclius: { picture: 'elsheimer', focus: '72% 30%', years: $t`622 n. Chr.`, line: $t`Zwei Weltreiche ringen, bis keines mehr stehen kann.`,
    alt: $t`Kaiser Heraclius reitet im goldenen Mantel mit dem Kreuz auf einem Schimmel`, credit: 'Adam Elsheimer, 1603–1605',
    lage: $t`Heraclius hält Konstantinopel und den Rest Kleinasiens, Persien Syrien, Ägypten und Iran; Awaren, Türken und Araber lauern am Rand. Runde Städte bringen jede Runde Truppen, Konstantinopel und Ktesiphon am meisten. Die Getreideflotte verbindet Konstantinopel mit Alexandria, ein Weg über den Kaukasus Trapezunt mit den Türken.` },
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
  kaiserstadt: { picture: 'tor', focus: '42% 45%', fiction: true, years: $t`Fiktiv`, line: $t`Wer den Markt hat, bezahlt das Heer.`,
    alt: $t`Handwerker mit roten Fahnen stürmen ein Tor der Altstadt, dahinter ragen die Türme der Pfalz auf`, credit: 'Kaiserfall',
    lage: $t`Die Viertel der Kaiserstadt sind verlost. Mauern trennen, nur Tore verbinden. Orte mit einer goldenen Zahl bringen jede Runde Truppen, die Pfalz am meisten.` },
  erben: { picture: 'bruecke', focus: '36% 45%', fiction: true, years: $t`Fiktiv`, line: $t`Sechs Erben, vier Brücken, eine leere Krone.`,
    alt: $t`Zwei Heere treffen auf einer Brücke aufeinander, dahinter eine Burg`, credit: 'Kaiserfall',
    lage: $t`Burgen und Dörfer sind verlost. Wer eine ganze Burg hält, bekommt jede Runde Truppen. Über die Flüsse führen nur vier Brücken, und jede kostet Zoll.` },
  sternenzitadelle: { focus: '50% 50%', fiction: true, years: $t`Fiktiv`, line: $t`Sechs Tore führen hinein, und an jedem steht schon jemand.`,
    alt: $t`Sechs Raumstationen rings um eine Zitadelle im All`, credit: 'Kaiserfall',
    lage: $t`Stationen und Wälle sind verlost. Zur Zitadelle führen nur sechs Tore. Jedes Tor bringt jede Runde Truppen, die Zitadelle am meisten.` },
  haefen: { picture: 'zoll', focus: '86% 45%', fiction: true, years: $t`Fiktiv`, line: $t`Das Geld liegt am Wasser, der Ärger auch.`,
    alt: $t`Der hohe Turm der Zollinsel im Abendlicht, daneben ein Schiff mit blauen Segeln`, credit: 'Kaiserfall',
    lage: $t`Städte und Hinterland sind verlost. Jeder Hafen bringt jede Runde Truppen. Übers Meer führen nur die gestrichelten Wege, und die meisten laufen über den Freihafen.` },
  moor: { focus: '50% 48%', fiction: true, years: $t`Fiktiv`, line: $t`Der Turm bringt neun, das Moor nimmt sie wieder.`,
    alt: $t`Ein dunkler Turm im Moor, ringsum Dörfer`, credit: 'Kaiserfall',
    lage: $t`Dörfer und Sümpfe sind verlost. Dörfer bringen Truppen, Sümpfe kosten welche. Der Hexenturm in der Mitte bringt am meisten.` },
  sturmfels: { focus: '50% 48%', fiction: true, years: $t`Fiktiv`, line: $t`Die Schleuder kommt hinein, aber nicht zurück.`,
    alt: $t`Eine Felsenburg über einer Schlucht, davor die Lager der Belagerer`, credit: 'Kaiserfall',
    lage: $t`Burg und Lager sind verlost. Pfeile zeigen Wege in nur eine Richtung: zwei Schleudern über die Mauer, ein Geheimgang aus dem Keller.` },
  zufall: { picture: 'aufbruch', focus: '50% 45%', fiction: true, years: $t`Fiktiv`, line: $t`Jede Partie eine Welt, die es noch nie gab.`,
    alt: $t`Ein Heer blickt von einer Anhöhe auf ein unbekanntes Land im ersten Licht`, credit: 'Kaiserfall' },
};
/** a war's painting; one whose film is still to come shows its map */
export const painting = id => SCENE[id].picture ? `/story/${id}/img/${SCENE[id].picture}.webp` : photo(id);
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
    picture.alt = scene.alt; picture.title = scene.credit; picture.style.objectPosition = scene.focus; picture.src = painting(map.id);
    // the whole poster is the button: one press and its film plays, with the way to the table under it
    const start = el('button','story-play'); start.type = 'button'; start.setAttribute('aria-label',scene.picture ? $t`${title} ansehen` : title); start.onclick = () => play(map.id);
    // how many can play: the war's powers; the world, dealt by chance, takes up to six
    const n = map.sides || 6, many = el('span','poster-many',null,[icon('person'),String(n)]);
    many.title = $t`${n} Spieler`; many.setAttribute('role','img'); many.setAttribute('aria-label',many.title);
    const facts = el('div','poster-facts',null,[many]);
    if (map.allies) { const allies = el('span',null,versus(map.allies)); allies.title = $t`mit den Bündnissen der Zeit spielbar`; facts.append(allies); }
    const go = el('span','poster-go',null,[el('i',null,null,[icon('play')]),scene.picture ? $t`Film ansehen` : $t`Spielen`]); go.setAttribute('aria-hidden','true');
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
