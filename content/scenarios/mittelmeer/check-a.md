# Prüfung A: Hannibals Krieg (`mittelmeer`)

Unabhängige Faktenprüfung vom 16. Dezember 2026. Geprüft wurden `content/scenarios/mittelmeer/film/film.json`,
`content/scenarios/mittelmeer/film/story.json`, `content/scenarios/mittelmeer/spec.json` und `content/scenarios/mittelmeer/dossier.md`.
Eine Datei `journey.*` gibt es in diesem Ordner nicht (gesucht: `.json`, `.md`, `.yaml`, `.txt`); laut
`content/scenarios/README.md` hat jede Karte nur `spec.json` und `dossier.md`. Zum Vergleich gelesen, nicht geprüft:
`web/static/story/quellen.md`. Geändert wurden nur diese Datei und `sources.json`.

## Vorgehen und Grenzen

- Für jede Aussage wurde zuerst selbst gesucht, erst danach die angegebene Quelle aufgerufen.
- **Einschränkung:** In dieser Umgebung gab es weder eine Shell noch einen Browser, nur eine Websuche. Sie liefert
  Zusammenfassungen mit Fundstellen, aber keinen vollständigen Seitentext. „Geöffnet“ heißt hier: Die Seite erschien
  als Fundstelle, und ihr Inhalt wurde in der Zusammenfassung wiedergegeben. Jede Aussage wurde deshalb mit
  mindestens zwei unabhängigen Suchen geprüft. Zweimal hat die Suche Inhalte erfunden, und beide Funde wurden
  verworfen: ein angeblicher lateinischer Text zu Livius 26,16 und eine falsche Inhaltsangabe zu Polybios 3,17.
  Die unten genannten Stellen wurden mit einer zweiten, unabhängigen Suche bestätigt.
- URLs stehen nur dort, wo die Adresse wörtlich in einem Suchergebnis oder in den Dateien des Repos vorkam und die
  Suche Domain und Inhalt bestätigt hat. Wo nur die Domain zu sehen war, ist das vermerkt (in `sources.json` dann `"url": null`).
- Polybios und Livius gelten nicht als ganz unabhängig: Livius hat Polybios benutzt. Wo nur diese beiden
  belegen, steht das im Hinweis.

Kurzzeichen für oft genutzte Seiten:

| Kürzel | Werk | URL |
|---|---|---|
| Pol. 3 | Polybios, *Historien* 3, Übers. Paton, LacusCurtius (Univ. Chicago) | https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Polybius/3*.html |
| Pol. 7 / 10 / 15 | dieselbe Ausgabe, Bücher 7, 10, 15 | https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Polybius/7*.html · …/10*.html · …/15*.html |
| Liv. 21 … 39 | Livius, Übers. Roberts, Wikisource | https://en.wikisource.org/wiki/From_the_Founding_of_the_City/Book_21 (entsprechend Book_22 … Book_39) |
| Lendering | J. Lendering, „Hannibal Barca“, Livius.org | https://www.livius.org/articles/person/hannibal-3-barca/ |
| Syphax | J. Lendering, „Syphax“, Livius.org | https://www.livius.org/articles/person/syphax/ |
| WHE | M. Cartwright, „Second Punic War“, World History Encyclopedia, 29.5.2016 | https://www.worldhistory.org/Second_Punic_War/ |
| EB 1911 | M. O. B. Caspari, „Punic Wars“, Encyclopædia Britannica 1911, Wikisource | https://en.wikisource.org/wiki/1911_Encyclop%C3%A6dia_Britannica/Punic_Wars |

## 1. Fehler

**F1. `story.json`, `briefing.situation`: Syrakus „wartet ab“.**
Text: „Kelten, Makedonien, Syrakus und die Numider warten ab, wem das Glück sich zuneigt.“
Befund: Hieron II. von Syrakus stand schon 218 v. Chr. aktiv auf Roms Seite. Er warnte den Konsul vor der
karthagischen Flotte und sagte Getreide und Kleidung zu (Livius 21,49–51); nach dem Trasimenischen See schickte er
Getreide und Hilfstruppen nach Ostia (Livius 22,37). Auch die Kelten der Poebene „warteten“ nicht: Ihre Gesandten
hatten Hannibal schon vor seinem Aufbruch Unterstützung zugesagt (Polybios 3,34), und die Boier erhoben sich noch 218
gegen die neuen Kolonien Placentia und Cremona (Polybios 3,40). Der Text widerspricht außerdem dem Dossier
(„Hieron II. blieb bis zu seinem Tod 215 v. Chr. Roms Verbündeter“).
Belege: Liv. 21 (Kap. 49–51), Liv. 22 (Kap. 37), Pol. 3 (Kap. 34, 40).
Ersatz (ähnliche Länge):
> „Frühjahr 218 v. Chr.: Hannibal steht mit seinem Heer in Neukarthago, Rom hat den Krieg erklärt. Rom beherrscht Italien und die Inseln, Syrakus hält zu ihm. Die Kelten haben Hannibal Hilfe zugesagt; Makedonien und die Numider warten ab.“

**F2. `dossier.md`, „Was unter Historikern umstritten ist“, Punkt 2: Lendering nenne 38 000 und 8 000 für die Ankunft.**
Text: „Moderne Darstellungen geben für die Ankunft teils höhere Zahlen (so Lendering: 38 000 und 8 000 [10]).“
Befund: 38 000 Fußsoldaten und „mehr als 8 000“ Reiter nennt Polybios 3,60 für den Aufbruch **von der Rhône**. Im
selben Satz sagt er, Hannibal habe in den Alpen etwa die Hälfte verloren. Die Zahl ist also keine moderne Schätzung
für die Ankunft, sondern eine antike Angabe für einen früheren Zeitpunkt. Nach der Suchzusammenfassung setzt
Lendering sie mit der Ankunft am Po gleich. Dann übernimmt er die Rhône-Zahl, und das Dossier gibt diesen Fehler
als Forschungsmeinung weiter.
Belege: Pol. 3 (Kap. 60, wörtlich: „started from the passage of the Rhone with thirty-eight thousand foot and more than
eight thousand horse, he lost in crossing the passes … about half“); Lendering (Abschnitt Alpen).
Ersatz:
> „38 000 Fußsoldaten und über 8 000 Reiter nennt Polybios für den Aufbruch von der Rhône; in den Alpen verlor Hannibal etwa die Hälfte [1]. Das Dossier folgt Polybios.“

**F3. `story.json`, `closing`: „Es verlor Hispanien und die Inseln“.**
Befund: Sizilien hatte Karthago 241 v. Chr. verloren, Sardinien und Korsika 238/237. Das sagt auch der Film in
Szene 1. Die Friedensbedingungen von 201 bei Polybios 15,18 nennen Schiffe, Elefanten, das Kriegsverbot, 10 000
Talente in fünfzig Jahren und hundert Geiseln, aber keine Inseln. Nur Scipios Vorbedingungen von 203 verlangten den
Abzug von „allen Inseln zwischen Italien und Afrika“ (Livius 30,16). Der Satz erweckt den falschen Eindruck,
Karthago habe 201 noch die großen Inseln besessen.
Belege: Pol. 15 (Kap. 18); Liv. 30 (Kap. 16); Pol. 1 (Kap. 88, Sardinien), https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Polybius/1*.html (aus `quellen.md`).
Ersatz:
> „… Im Jahr darauf nahm Karthago den Frieden an: Es musste Hispanien endgültig aufgeben, behielt nur zehn Kriegsschiffe, zahlte fünfzig Jahre lang Silber …“

## 2. Erfundene oder tote Quellen

Keine erfundene Quelle gefunden. Im Einzelnen:

| Quelle (Dossier-Nr.) | Ergebnis |
|---|---|
| [1]–[3] LacusCurtius, Polybios 3, 7, 15 | erreichbar; die Suche bestätigt Buch 3 als eine durchgehende Seite. Die genannten Kapitel (33, 42, 56, 117; 7,9; 15,18) sagen, was das Dossier angibt. |
| [4]–[9] Wikisource, Livius 21, 22, 25, 26, 27, 30 | Buch 21 mit dieser Adresse bestätigt; für 25, 26 und 30 gab es Treffer auf wikisource.org. Inhalte stimmen (siehe 4). |
| [10] Lendering, Hannibal Barca | erreichbar. **Aber:** Auf diese Quelle stützt sich F2 (Rhône-Zahl als Ankunftszahl), und auch die „rund 14 000“ Kelten (siehe Z3) stehen nur hier. |
| [11] Cartwright, WHE, 29. Mai 2016 | erreichbar, Datum bestätigt. |
| [12] Caspari, EB 1911 | erreichbar, Verfasser (M. O. B. C.) bestätigt. |
| [13], [14] Wikipedia | erreichbar. Nach den Regeln dieser Prüfung darf Wikipedia nur zum Finden besserer Quellen dienen. Für die Passfrage sollte die Studie selbst genannt werden (W. C. Mahaney u. a., *Archaeometry* 2016), dazu eine fachliche Gegenstimme. Für Zama und Phoinike sollte Livius 30,29 bzw. 29,12 stehen. |
| [15] Lendering, „Massinissa“ | Livius.org hat einen Artikel zu Massinissa. Die genaue Schreibweise der Adresse (`massinissa`) ließ sich mit der Suche nicht prüfen. |
| [16] Lendering, „Syphax“ | erreichbar, Adresse bestätigt. |

## 3. Zweifelhaft

**Z1. `film.json` Szene 2: „den 26-jährigen Hannibal“.**
Hannibal war nach Polybios 15,19 bei seiner Rückkehr 202 „über 45“. Daraus folgt ein Geburtsjahr um 247, und 221 war
er 25 oder 26 Jahre alt. Cornelius Nepos (Hannibal 3) schreibt „jünger als 25“. Ein genaues Alter ist nicht belegt.
Belege: Pol. 15 (Kap. 19); Nepos, *Hannibal* 3, gefunden bei attalus.org und thelatinlibrary.com (dort nur die Domain sichtbar).
Ersatz: „221 v. Chr. ruft das Heer in Hispanien den etwa 25-jährigen Hannibal zum Feldherrn aus.“

**Z2. `dossier.md`, Numider: „Nach Galas Tod 206 v. Chr. tauschten beide die Seite“.**
Gala starb nach WHE 207. Massinissa ging 206 zu Rom über, Syphax erst um 205/204 zu Karthago (Heirat mit Sophonisba).
Die Wechsel geschahen also nicht gleichzeitig.
Belege: worldhistory.org (Domain, Galas Tod 207); Syphax.
Ersatz: „Nach Galas Tod (um 207) ging Massinissa 206 zu Rom über; Syphax wechselte um 205/204 zu Karthago [15][16].“

**Z3. `dossier.md`, Kelten: „rund 14 000 schlossen sich nach dem ersten Reitergefecht Hannibal an [10]“.**
Diese Zahl steht nur bei Lendering. Eine antike Stelle dafür wurde nicht gefunden. Polybios 3,67 nennt 2 000 Fußsoldaten
und 200 Reiter, die nach dem Ticinus aus dem römischen Lager zu Hannibal überliefen.
Belege: Lendering; Pol. 3 (Kap. 67).
Ersatz: „Nach dem Reitergefecht am Ticinus liefen 2 000 keltische Fußsoldaten und 200 Reiter aus dem römischen Lager zu ihm über; weitere folgten [1].“

**Z4. `spec.json`, Region `westsizilien`: „Römische Provinz seit 241 v. Chr.“**
241 kam das Gebiet an Rom. Als Provinz mit einem jährlichen Prätor wurde es erst 227 eingerichtet.
Belege: Britannica und Wikipedia, „Sicilia (Roman province)“, sowie corvinus.nl, alle über die Suche (nur Domains sichtbar).
Ersatz: „Seit 241 v. Chr. römisch, ab 227 von einem Prätor verwaltet; Flottenstützpunkt Lilybaeum gegenüber von Karthago.“

**Z5. `story.json` Seite Rom: „Republik mit unerschöpflichen Reserven“.**
Das ist übertrieben und klingt nach römischer Siegerperspektive. Belegt ist ein großes Reservoir an Wehrfähigen aus
Bürgern und Bundesgenossen, und Rom kaufte nach Cannae sogar 8 000 Sklaven als Soldaten (Livius 22,57). Das zeigt,
dass die Reserven gerade nicht unerschöpflich waren.
Belege: Liv. 22 (Kap. 57); oapen.org (Domain, Open-Access-Buch zu den *volones*).
Ersatz: „Republik mit großen Reserven an Bürgern und Bundesgenossen“.

**Z6. `film.json` Szene 4: „Im August 216 v. Chr.“**
Der 2. August ist ein Datum des römischen Kalenders (Gellius, *Noctes Atticae* 5,17). Dieser Kalender lief damals nicht
mit dem Sonnenjahr gleich. Für den Trasimenischen See (römisch 21. Juni 217) nennen Darstellungen etwa April als
tatsächliche Jahreszeit. Kein Fehler, aber „August“ ist nur nach römischer Zählung sicher.
Belege: Wikipedia, „Battle of Cannae“ (nur zum Auffinden); umbriatourism.it zur Kalenderverschiebung am
Trasimenischen See (nur Domain sichtbar).
Vorschlag: „Im Sommer 216 v. Chr. umfasst er bei Cannae ein viel größeres Heer und vernichtet es.“

**Z7. `spec.json`, Region `lusitanien`: „stellten Söldner für beide Seiten“.**
Gefunden wurden nur das Epos des Silius Italicus und Überblicksseiten. Eine Stelle bei Polybios oder Livius für
Lusitaner im Heer des Zweiten Punischen Krieges wurde nicht gefunden. Nicht widerlegt, aber nicht belegt.
Ersatz: „Unabhängige Stämme am Atlantik, am Krieg kaum beteiligt.“ Oder den Satz streichen.

**Z8. `dossier.md`, Cannae: „die neuere Forschung neigt der niedrigeren Zahl zu“.**
Die Richtung stimmt: Goldsworthy hält die 70 000 des Polybios für zu hoch. Belegt ist das hier nur über
Sekundärzusammenfassungen (dickinson.edu, Cambridge-Treffer, nur Domains sichtbar). Zur Absicherung sollte ein Titel
genannt werden, z. B. A. Goldsworthy, *Cannae* (2001).

**Z9. `story.json`, „Wusstest du?“: „ließ er selbst in Süditalien auf eine Bronzetafel schreiben“.**
Polybios 3,33 und 3,56 bestätigen die Tafel am Kap Lakinion. Ob sie die Zahlen bei der Ankunft enthielt oder nur die
Aufstellung der Truppen in Afrika und Hispanien, ist nicht ganz klar. Polybios verweist in 3,56 für die Ankunftszahlen
auf die Inschrift. Bestätigt, mit dieser kleinen Unschärfe.

## 4. Bestätigt

Alle Punkte mit Fundstellen und Zusammenfassungen stehen in `sources.json`. Kurzfassung:

| Aussage | Wo | Belege (Kurzzeichen oben) |
|---|---|---|
| Sizilien 241, Sardinien/Korsika 238/237 verloren | Film 1, Spec, Dossier | Pol. 1 (88) und Pol. 3 (Domain uchicago.edu); topostext.org, corvinus.nl (Domains) |
| Hamilkar nimmt 237 den neunjährigen Hannibal mit; der Schwur ist nur aus Hannibals späterer Erzählung bekannt | Dossier | Pol. 3 (11); Pol. 15 (19) |
| Ebro-Abkommen mit Hasdrubal um 226/225; Hasdrubal 221 ermordet | Dossier | Pol. 3 (27); Pol. 2,13 (Domain uchicago.edu); Lendering |
| Sagunt nach acht Monaten erstürmt; Erwachsene getötet, Gefangene verteilt, Beute verkauft bzw. nach Karthago | Film 2, Dossier | Pol. 3 (17); Liv. 21 (14–15) |
| Sagunts Bindung an Rom und die Vertragsfrage schon antik strittig | Film 2, Dossier | Pol. 3 (29–30); Lendering |
| Rom verlangt Hannibals Auslieferung, Karthago lehnt ab, Kriegserklärung | Film 2 | Liv. 21 (18); Pol. 3 (33); camws.org (Domain) |
| Kriegsplan Roms: Scipio nach Hispanien, Sempronius über Sizilien nach Afrika | Film 3, Dossier | Liv. 21 (17); uvm.edu und archive.org (Domains) |
| 37 Elefanten, auf Flößen über die Rhône | Film 3, Story | Pol. 3 (42, 46); Appian, *Hann.* 4 (loebclassics.com, nur Domain) |
| fünfzehn Tage Alpen, fünf Monate Marsch, 12 000 Afrikaner, 8 000 Iberer, höchstens 6 000 Reiter, Bronzetafel am Kap Lakinion | Film 3, Story, Dossier | Pol. 3 (33, 56); Lendering |
| Livius: 20 000 + 6 000 bis 100 000 + 20 000, „hopelessly at variance“ (Roberts) | Story, Dossier | Liv. 21 (38) |
| Pass ungeklärt; Kandidaten; Traversette-Studie 2016 umstritten | Film 3, Story, Dossier | Lendering, „Hannibal in the Alps“, https://www.livius.org/articles/person/hannibal-3-barca/hannibal-in-the-alps/; Mahaney u. a. 2016 (sciencedaily.com, researchgate.net, nur Domains) |
| Boier gegen Placentia und Cremona 218; Insubrer 222 besiegt, Mediolanum genommen | Spec | Pol. 3 (40); Pol. 2,34 (Domains yorku.ca und uchicago.edu) |
| Trebia im Dezember 218 (um die Wintersonnenwende) | Film 4, Dossier | Pol. 3 (72); Britannica (Domain) |
| Trasimenischer See 217, Flaminius fällt | Film 4, Dossier | Liv. 22 (4–7, angegebene Quelle); Suche: Britannica und Wikipedia (Domains) |
| Cannae: Polybios etwa 70 000 Tote, Livius 45 500 + 2 700 (rund 48 000); rund 80 000 Römer gegen rund 50 000 | Film 4, Story, Dossier | Pol. 3 (113–114, 117); Liv. 22 (49) |
| Capua 216 abgefallen, 211 zurückerobert, Senatoren hingerichtet, Bürger verkauft | Film 6, Spec, Dossier | Liv. 26 (16); Lendering |
| Hannibal 211 vor Rom, kein Angriff | Spec, Dossier | Liv. 26 (7–11); Pol. 9,5–7 (Domain) |
| Bündnis mit Philipp V. 215, Text bei Polybios, setzt ein fortbestehendes Rom voraus | Film 5, Story, Dossier | Pol. 7 (9); historyofwar.org und Wikipedia (Domains) |
| Hieron II. stirbt 215, Hieronymos wechselt die Seite, 214 ermordet | Story, Dossier | Liv. 24; Oxford Reference und Britannica (Domains) |
| Aufstand auf Sardinien 215 gescheitert | Spec, Dossier | Liv. 23 (40–41); sardegnacultura.it (Domain) |
| Tarent 212 (oder 213) verraten, 209 zurückerobert, nach Livius 30 000 Versklavte | Film 6, Story, Dossier | Liv. 27 (16); Pol. 8,24–34 (Domain); Lendering |
| Archimedes verteidigt Syrakus; 212 von einem Soldaten getötet; Plünderung | Film 6, Story, Dossier | Liv. 25 (31); Pol. 8,5–7 (Domain) |
| die älteren Scipionen fallen 211, die Keltiberer hatten sie verlassen | Spec, Dossier | Liv. 25 (33); Wikipedia (Domain, nur Hinweis) |
| Neukarthago 209 (Livius' Zeitrechnung ergibt 210) | Film 6, Spec, Dossier | Pol. 10 (8–16); loebclassics.com und britannica.com (Domains) |
| Metaurus 207, zwei Konsuln, Hasdrubal fällt, sein Kopf vor Hannibals Posten geworfen | Film 7, Dossier | Liv. 27 (51); britannica.com und worldhistory.org (Domains) |
| Ilipa 206, Ende der karthagischen Herrschaft in Hispanien, Gades ergibt sich | Film 7, Spec | Liv. 28 (12–16); Polybios 11,20–24 (Domain uchicago.edu); Britannica (Domain) |
| Mago landet 205 in Ligurien (Genua), nach dem Winter auf Menorca | Spec | Liv. 28 (46); livius.org (Domain) |
| Syphax mit Rom 213, Gala und Massinissa mit Karthago; später umgekehrt | Film 8, Story, Spec, Dossier | Liv. 24 (48–49); Syphax |
| Scipio 204 nach Afrika, 203 Lagerbrand und Große Felder, Hannibal 203 zurückgerufen | Film 8, Dossier | Liv. 29, Liv. 30; britannica.com (Domain) |
| Zama 202, römische und numidische Reiterei im Rücken; Ort und Tagesdatum unsicher | Film 8, Story, Dossier | Pol. 15 (14); Wikipedia „Battle of Zama“ (nur Hinweis) |
| Frieden 201: zehn Trieren, Elefanten, Kriegsverbot, 10 000 Talente in fünfzig Jahren, hundert Geiseln | Film 9, Story, Dossier | Pol. 15 (18); gutenberg.org (Domain) |
| Hannibal 196 Sufet, 195 Flucht, Tod um 183 (oder 182/181) durch Gift, als Rom die Auslieferung verlangt | Film 9, Story, Dossier | Liv. 39 (51); Liv. 33 (46–49); britannica.com (Domain) |
| 146 Zerstörung Karthagos, Überlebende versklavt (rund 50 000) | Film 9, Story | britannica.com und livius.org (Domains) |
| Aitolischer Bund 212/211 mit Rom; Peloponnes geteilt; Phoinike 205 | Spec, Dossier | Liv. 26 (24); Inschrift von Thyrrheion (IG IX 1² 2, 241; unive.it, columbia.edu, nur Domains); Wikipedia „Treaty of Phoenice“ (nur Hinweis) |
| Illyrisches Schutzgebiet seit 229; Demetrias als makedonische Festung | Spec, Dossier | livius.org und Wikipedia (Domains) |
| Capua größte Stadt Kampaniens, nach Rom die bedeutendste Italiens | Spec | Liv. 23 (Abfall nach Cannae; Domain yorku.ca); Florus: „inter tres maximas“ (über Suche, Domain scribd.com; schwach) |
| Mauren lieferten Reiter (1 800 „Numidae Maurique“ bei Hasdrubal 218) | Spec | Liv. 21 (22); Pol. 3 (33) |
| Bilder: Turner, *Snow Storm* (1812, Tate N00490); Trumbull, *Death of Paulus Aemilius* (1773, Yale); Degeorge, *La mort d'Archimède* (1815, MARQ Clermont-Ferrand); Tiepolo, *Hannibal erkennt den Kopf Hasdrubals* (um 1728–30, KHM Wien); Cort, *Schlacht bei Zama* nach Giulio Romano (1567, Met) | Film, `pictures` | https://www.tate.org.uk/art/work/N00490 (Adresse aus Suchtreffer); khm.at, metmuseum.org, Wikipedia (nur Domains) |

## 5. Kartenfehler (`spec.json`)

**K1. Straße von Messina als Grenze `syrakus`–`bruttium`.** Messana gehörte nicht zum Königreich Hierons, sondern war
seit 264 mit Rom verbündet (später *civitas foederata*). Hierons Reich lag im Südosten der Insel. Der Übergang nach
Italien müsste in einem römischen Gebiet liegen. Vorschlag für die Notiz: „Straße von Messina; Messana war mit Rom
verbündet, nicht syrakusisch.“ Spielmechanisch genügt das als Hinweis; eine neue Grenze würde die Regeln ändern.
Belege: Britannica, „Messina“ bzw. „Hieron II“ (Domain); livius.org zu Messana und den Mamertinern (Domain).

**K2. Region `balearen`, Halter Karthago: „Karthagischer Stützpunkt Ebusus und Heimat der berühmten Schleuderer.“**
Ebusus (Ibiza) gehört zu den Pityusen und war punisch. Mallorca und Menorca standen nicht unter karthagischer
Herrschaft; ihre Bewohner dienten als Söldner. Mago überwinterte 206/205 auf Menorca. Notiz-Ersatz: „Ebusus (Ibiza)
war punisch, Mallorca und Menorca nicht; von dort kamen die Schleuderer.“
Belege: Liv. 28 (Kap. 46, Mago überwintert auf Menorca); Liv. 21 (Kap. 22, 500 Balearen); Überblick über die Suche
(Domains wikipedia.org, menorcadiscovery.com).

**K3. Stadt `Cirta` liegt ohne Hinweis im Gebiet der Massylier.** 203 war Cirta die Königsstadt des Syphax (Livius 30,12);
erst danach wurde sie Massinissas Hauptstadt. Für die Ausgangslage 218 ist die Zuordnung unsicher. Vorschlag: Hinweis
„Cirta: 203 Königsstadt des Syphax, dann Massinissas“.
Belege: Liv. 30 (Kap. 12); livius.org und topostext.org (Domains).

**K4. Region `massalia`: „Flottenstützpunkt an der Rhônemündung“.** Massalia liegt rund 40 Kilometer östlich der
Rhônemündung. Das zeigt das Spec selbst: Die Stadt steht bei 5,37° O, die Rhône endet bei 4,8° O. Notiz-Ersatz:
„Griechische Handelsstadt östlich der Rhônemündung und treuer Verbündeter Roms; Flottenstützpunkt.“
Belege: `spec.json` (`features`); eine zweite Webquelle wurde nicht eigens aufgerufen. Kleinigkeit.

**K5. Schlachtpunkt Zama (9,2° O, 36,0° N) und Notiz der Region `byzacium`.** Der Punkt ist richtig als unsicher markiert.
Zama Regia und die alternativen Orte (Naraggara) liegen aber westlich bzw. südwestlich von Karthago im Binnenland,
nicht in der Landschaft Byzacium um Hadrumetum. Die Notiz „im Hinterland lag das Schlachtfeld von Zama“ ist deshalb
ungenau. Vorschlag: den Satz aus `byzacium` streichen und Zama in der Notiz von `karthago` oder `massylier` erwähnen.
Belege: Wikipedia „Battle of Zama“ (nur Hinweis); Liv. 30 (Lager bei Naraggara; Kapitel nicht einzeln geprüft).

Geprüft und richtig: die Koordinaten von Rom, Karthago, Neukarthago, Sagunt, Gades, Capua, Tarent, Syrakus, Lilybaeum,
Pella, Trebia, Trasimenischer See, Cannae, Metaurus und Ilipa (bei Alcalá del Río); der Lauf von Ebro, Rhône, Po und
Baetis im Groben. Die Zusammenfassung aller Pässe zu einer Region „Alpenpässe“ entspricht dem Forschungsstand.

## 6. Fehlende Perspektiven

Der Film nennt Versklavung in Sagunt, Capua, Tarent und Karthago. Das ist gut. Es fehlen aber Gewalttaten, die das
Bild einseitig machen, weil sie Rom und Scipio betreffen oder weil Opfer ohne eigene Stimme sonst ganz verschwinden:

1. **Neukarthago 209.** Nach Polybios 10,15 befahl Scipio, nach dem Eindringen alle Menschen zu töten, auf die man
   traf, bevor die Plünderung begann. Polybios nennt das römische Praxis zur Abschreckung. Nach 10,17 wurden rund
   2 000 Handwerker zu Staatssklaven Roms gemacht. Szene 6 nennt nur die Eroberung. Belege: Pol. 10 (Kap. 15, 17);
   amherst.edu (Domain, Lehrmaterial zu Pol. 10,15).
2. **Menschenopfer in Rom 216.** Nach Cannae wurden auf dem Forum Boarium ein gallisches und ein griechisches Paar
   lebendig begraben (Livius 22,57: „a rite barely Roman“). Belege: Liv. 22 (Kap. 57); philipharland.com (Domain).
3. **Versklavte als Soldaten.** Rom kaufte nach Cannae 8 000 Sklaven und bewaffnete sie gegen das Versprechen der
   Freiheit (Livius 22,57; 24,16). Belege: Liv. 22; Liv. 24; oapen.org (Domain, Open-Access-Buch).
4. **Die Gefangenen von Cannae.** Der Senat lehnte den Loskauf ab, Hannibal verkaufte die Gefangenen. Noch 194 fanden
   sich allein in Achaia 1 200 versklavte Römer (Livius 22,58–61; 34,50). Belege: Liv. 22; Livius 34 (über die Suche,
   Domain loebclassics.com).
5. **Lokroi 205.** Scipios Legat Pleminius plünderte die Stadt und das Heiligtum der Persephone; Gesandte der Lokrer
   klagten vor dem Senat (Livius 29,8–9 und 16–22). Belege: Liv. 29; wikisource.org.
6. **Arbeit in den Silberminen.** Polybios (bei Strabon 3,2,10) beschreibt um 150 v. Chr. 40 000 Arbeiter in den Minen
   bei Neukarthago. Für die Barkidenzeit fehlen Zahlen. Wenn der Film das „Silber“ der Barkiden nennt, sollte er nicht
   so tun, als käme es ohne Menschen aus dem Boden. Beleg: Strabon bei LacusCurtius (Domain uchicago.edu); eine
   zweite unabhängige Quelle wurde nicht gefunden.
7. **Griechische Opfer des Bündnisses mit den Aitolern.** Der Vertrag von 212/211 sprach Rom die bewegliche Beute
   einschließlich der Menschen zu, den Aitolern das Land (Inschrift von Thyrrheion; Livius 26,24). Belege: Liv. 26;
   unive.it und columbia.edu (Domains).
8. **Kroton 203, umstritten.** Livius 30,20 berichtet, Hannibals italische Soldaten seien beim Abzug im Heiligtum der
   Hera Lakinia getötet worden. Polybios schweigt dazu, und die Forschung hält die Geschichte für übertrieben oder
   erfunden. Wenn sie genannt wird, dann nur so. Belege: Liv. 30; loebclassics.com (Domain).
9. **Karthagische Sicht.** Film und Story sagen richtig, dass kein karthagischer Bericht erhalten ist. Man könnte
   ergänzen, dass Hannibal griechische Historiker bei sich hatte (Silenos, Sosylos), deren Werke verloren sind.
   *In diesem Lauf nicht geprüft*, deshalb hier nur als Hinweis.

## 7. Nicht geprüft oder offen

- Die Manpower-Liste bei Polybios 2,24 wurde nicht aufgerufen; es steht deshalb keine Zahl in Z5.
- Silenos und Sosylos (Abschnitt 6, Punkt 9) wurden nicht geprüft.
- Die Lage des Tarent-Verrats (213 oder 212) wird uneinheitlich angegeben. Das Dossier schreibt „213/212“, das Spec
  „212“. Beides ist vertretbar.
- Bündnisse im Vorraum (`ally`) und die Siegquoten aus `tools/team_odds.mjs` sind Spielmechanik und wurden nicht geprüft.
