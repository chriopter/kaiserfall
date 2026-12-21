# Check A: Die Odyssee (`odyssee`), unabhängige Prüfung

Stand 2026-12-16. Geprüft wurden `content/scenarios/odyssee/film/film.json`, `content/scenarios/odyssee/film/story.json`,
`content/scenarios/odyssee/spec.json`, `content/scenarios/odyssee/dossier.md` und `content/scenarios/odyssee/journey.json`.
Zuerst habe ich jede Behauptung selbst gesucht, erst danach die angegebenen Quellen (`dossier.md` Quellenliste,
`sources.json`) geöffnet. Geändert habe ich nur diese Datei.

## Methode und Grenzen (bitte zuerst lesen)

- Für diesen Lauf gab es keine Shell und keinen Browser, nur eine Websuche. Sie liefert Zusammenfassungen mit
  wörtlichen Zitaten aus den Seiten, verlinkt aber nur über Weiterleitungen, bei denen allein die Domain zu sehen
  ist (z. B. `uchicago.edu`, `theoi.com`, `topostext.org`, `britishmuseum`). Seiten selbst laden konnte ich nicht.
- Darum gilt für jede unten genannte URL: Sie ist die Adresse der Ausgabe, aus der die Suche zitierte (Domain
  im Suchtreffer sichtbar, Wortlaut im Treffer wiedergegeben). Mit **✓** markierte Adressen hat die Suche
  ausdrücklich als genaue Adresse bestätigt. Bei den übrigen ist der Inhalt bestätigt, die genaue Adresse folgt dem
  bekannten Schema der Ausgabe (Perseus-Kurzzitat `doc=Hom.+Od.+…`, MIT Internet Classics Archive,
  LacusCurtius). Wo selbst das unsicher blieb, steht „Adresse nicht ermittelt“.
- Zitate und Zahlen unten stammen aus den Suchtreffern, nicht aus dem Gedächtnis. Was ich nicht über die Suche
  bestätigen konnte, ist als „nicht geprüft“ markiert oder weggelassen.
- Eine frühere, abgebrochene Fassung dieser Datei gab es nicht.

Kurzformen der Textausgaben (werden unten wiederholt verwendet):

- Homer, *Odyssee*, griechisch, Perseus: `http://www.perseus.tufts.edu/hopper/text?doc=Hom.+Od.+<Buch>.<Vers>`
- Homer, *Odyssee*, engl. Butler, MIT: `http://classics.mit.edu/Homer/odyssey.<n>.<röm>.html` (z. B. `odyssey.9.ix.html`)
- Strabon, engl. Jones, LacusCurtius: `https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Strabo/<Buch><Kapitelbuchstabe>*.html`
  (Schema ✓ per Suche: 5C = Buch 5 Kap. 3, 6A = 6,1, 17C = 17,3; also 1B = 1,2, 5D = 5,4, 6B = 6,2, 7C = 7,3, 10B = 10,2)

---

## 1. Fehler (mit deutschem Ersatztext ähnlicher Länge)

### F1 Sturm und Rast nach Ismaros: Tage falsch gezählt
- **Stellen:** `film.json` scenes[1].sentences[0]; `journey.json` stations[3] (`arrived`, `left`, `happened`); `dossier.md` Etappe 2, „Kap Sunion“.
- **Steht:** „Nach zwei Sturmtagen ruhen die Ruderer …“; „Am dritten Tag nach Ismaros rudern die erschöpften Besatzungen an Land und liegen zwei volle Tage und Nächte am Ufer“; Dossier: „Nach zwei Sturmtagen rudern die Besatzungen am dritten Tag an Land und ruhen zwei Tage aus“.
- **Befund:** Homer (9,67–78): Der Nordsturm zerreißt die Segel, sie rudern an Land, „There for two nights and two days continuously we lay … But when … Dawn brought to its birth the third day, we set up the masts“. Die zwei Tage sind die Rast an Land, nicht Sturmtage; am dritten Tag fahren sie weiter, sie landen nicht.
- **Belege:** http://www.perseus.tufts.edu/hopper/text?doc=Hom.+Od.+9.67 · http://classics.mit.edu/Homer/odyssey.9.ix.html (Wortlaut im Suchtreffer über theoi.com, Murray-Übersetzung)
- **Ersatz film:** „Nach dem Sturm rudern sie an eine unbenannte Küste und ruhen zwei Tage; die Karte setzt sie vermutungsweise ans Kap Sunion.“
- **Ersatz journey `happened`:** „Der Nordsturm zwingt die Besatzungen, an eine Küste zu rudern; dort liegen sie zwei Tage und Nächte und segeln am dritten Morgen weiter. Homer nennt den Ort nicht; die Karte setzt ihn als Vermutung an den Seeweg bei Kap Sunion.“ `arrived`: „Jahr 1, kurz nach der Flucht aus Ismaros (Tag ungenannt)“; `left`: „Jahr 1, am dritten Tag nach der Landung“.
- **Ersatz Dossier:** „Der Sturm zwingt die Besatzungen an Land, wo sie zwei Tage und Nächte ruhen; am dritten Tag segeln sie weiter Richtung Malea (9,67–78).“

### F2 Thukydides verortete die Kyklopen nicht am Ätna
- **Stellen:** `film.json` scenes[2].sentences[0]; `journey.json` stations[6]; `spec.json` regions.aetna.note; `dossier.md` Etappe 4 „Ätna“ („Thukydides (6,2,1) … verorteten die Kyklopen am Ätna“).
- **Befund:** Thukydides 6,2,1 sagt nur, Kyklopen und Laistrygonen seien die ältesten Bewohner „in any part of the country“ (Sizilien), und überlässt alles Weitere den Dichtern. Den Ätna nennen Euripides (*Kyklops* 18–26: „the rock of Aetna, where in lonely caverns dwell the one-eyed … Cyclopes“) und Strabon 1,2,9 („about Aetna and Leontine“).
- **Belege:** http://www.perseus.tufts.edu/hopper/text?doc=Thuc.+6.2.1 · http://classics.mit.edu/Thucydides/pelopwar.6.sixth.html · http://classics.mit.edu/Euripides/cyclops.html · https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Strabo/1B*.html
- **Ersatz film:** „Im Epos segelt Odysseus zu den einäugigen Kyklopen; Thukydides nannte sie Urbewohner Siziliens, Euripides und Strabon setzten sie an den Ätna.“
- **Ersatz spec-Note:** „Am Ätna in Ostsizilien verorteten Euripides und Strabon die Höhle des Kyklopen Polyphem; Thukydides nennt die Kyklopen nur frühe Bewohner Siziliens.“
- **Ersatz journey (erster Halbsatz):** „Im Land der Kyklopen, das Euripides und Strabon am Ätna suchten (Thukydides nennt nur Sizilien), dringt Odysseus …“

### F3 Teiresias’ Weissagung verkürzt und dadurch falsch
- **Stelle:** `journey.json` stations[9].happened („der ihm die Heimkehr nur für den Fall verheißt, dass niemand die Rinder des Sonnengottes antastet“).
- **Befund:** 11,100–117: Bleiben die Rinder unversehrt, kommen sie heim; werden sie verletzt, gehen Schiff und Gefährten unter, Odysseus selbst kommt „late … in evil plight, after losing all your men, in another man's ship“ heim. Die Heimkehr ist also nicht an die Bedingung geknüpft.
- **Belege:** http://www.perseus.tufts.edu/hopper/text?doc=Hom.+Od.+11.100 · http://classics.mit.edu/Homer/odyssey.11.xi.html
- **Ersatz:** „… ruft er den blinden Seher Teiresias, der ihm Heimkehr mit allen Gefährten verheißt, wenn niemand die Rinder des Sonnengottes antastet, sonst späte Heimkehr allein auf fremdem Schiff, …“

### F4 Herodots Lotophagen liegen nicht „weiter östlich am Kinyps“
- **Stellen:** `film.json` scenes[1].sentences[4]; `spec.json` regions.kinyps.note; `dossier.md` Etappe 3 „Kinyps …“.
- **Befund:** Herodot geht die Küste von Osten nach Westen ab: Makai mit dem Fluss Kinyps (4,175), dann die Gindanen, aus deren Land eine Landzunge ins Meer ragt, auf der die Lotophagen wohnen (4,177), dann westlich die Machlyer bis zum Fluss Triton und See Tritonis (4,178). Die Lotophagen liegen also westlich des Kinyps, Richtung Kleine Syrte, nicht am Kinyps. Herodot nennt weder Meninx noch „die Syrten“ als Ort der Lotophagen.
- **Belege:** https://www.perseus.tufts.edu/hopper/text?doc=Perseus:text:1999.01.0126:book=4:chapter=177 · http://www.perseus.tufts.edu/hopper/text?doc=Hdt.+4.178
- **Ersatz film:** „Polybios und Strabon setzten dieses Land später mit Meninx, dem heutigen Djerba, gleich; Herodot nannte eine Landzunge westlich der Gindanen.“
- **Ersatz spec-Note:** „Westlich des Kinyps, auf einer Landzunge vor dem Land der Gindanen, setzte Herodot die Lotophagen an; die Karte zeigt hier nur den Fluss Kinyps.“

### F5 Dodona und Ephyra: keine Reisen „um Rat für die Heimkehr“
- **Stellen:** `spec.json` regions.dodona.note; `dossier.md` Etappe 7 „Dodona …“.
- **Befund:** Den Gang nach Dodona gibt es nur in Trugreden des verkleideten Odysseus (14,321–335 an Eumaios, ähnlich 19,296 an Penelope): Ein Thesproterkönig Pheidon habe erzählt, Odysseus sei zum Orakel gegangen. Nach Ephyra (1,259–264) fuhr Odysseus laut Athene-Mentes vor dem Krieg, um Pfeilgift zu holen; Ilos verweigerte es.
- **Belege:** http://www.perseus.tufts.edu/hopper/text?doc=Hom.+Od.+14.321 · http://www.perseus.tufts.edu/hopper/text?doc=Hom.+Od.+1.259 · http://classics.mit.edu/Homer/odyssey.14.xiv.html
- **Ersatz spec-Note:** „Vom Zeusorakel in Dodona erzählt der verkleidete Odysseus in einer Trugrede; ins nahe Ephyra fuhr er laut Athene einst, um Pfeilgift zu holen.“

### F6 Kyrene ist kein homerischer Ort
- **Stellen:** `spec.json` regions.kyrene.note („Das herdenreiche griechische Libyen um Kyrene wird im Epos … genannt“); `dossier.md` Etappe 3 („Das herdenreiche griechische Libyen um Kyrene nennt Homer selbst“).
- **Befund:** Homer nennt „Libyen“ (4,85–89; 14,295), nicht Kyrene. Kyrene wurde um 631 v. Chr. von Thera aus gegründet, also nach der Entstehung des Epos; ein „griechisches Libyen um Kyrene“ gab es zu Homers Zeit nicht.
- **Belege:** https://whc.unesco.org/en/list/190/ · https://www.britannica.com/place/Cyrene-ancient-city-Libya (Inhalt über britannica.com bestätigt, genaue Adresse nicht ermittelt) · http://www.perseus.tufts.edu/hopper/text?doc=Hom.+Od.+4.85
- **Ersatz spec-Note:** „Das herdenreiche Libyen nennt das Epos als Ziel von Seefahrten ab Kreta und von Menelaos’ Irrfahrt; Kyrene entstand erst um 631 v. Chr.“

### F7 „Die auch im Epos genannte Insel Ortygia vor Syrakus“
- **Stelle:** `dossier.md` Etappe 6 „Ortygia“ („mit der auch im Epos genannten Insel Ortygia vor Syrakus im Südosten (Strabon 6,2,4)“).
- **Befund:** Homers Ortygia (5,123; 15,404 „Syrie oberhalb Ortygias“) wurde schon in der Antike mit Delos (und Syrie mit Syros) gleichgesetzt, nicht mit Syrakus. Eine antike Gleichsetzung von Thrinakia mit Ortygia/Syrakus habe ich nicht gefunden; die antike Lokaltradition der Sonnenrinder liegt im Nordosten: Mylai/Artemision (Appian, *Bürgerkriege* 5,116) und Messana/Mylai (Plinius 2,220: „the Oxen of the Sun are stalled“).
- **Belege:** http://www.perseus.tufts.edu/hopper/text?doc=Hom.+Od.+15.403 · https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Appian/Civil_Wars/5*.html · http://www.perseus.tufts.edu/hopper/text?doc=Plin.+Nat.+2.220 · https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Strabo/6B*.html
- **Ersatz Dossier (Satzende):** „… mit Sizilien gleich (Thukydides 6,2,2; Strabon 6,2,1); eine Lokaltradition zeigte die Sonnenrinder bei Mylai und Messana (Appian 5,116; Plinius 2,220). Homers Ortygia meint nicht Syrakus.“ (Zur Karte siehe K1.)

### F8 „Das älteste berühmte Vasenbild“ der Sirenenszene
- **Stelle:** `story.json` facts[8].
- **Befund:** Der British-Museum-Stamnos E440 (1843,1103.31, Sirenenmaler, attisch, um 480–470 v. Chr., gefunden in Vulci) ist berühmt, aber nicht das älteste Bild: Ein korinthischer Aryballos im Museum of Fine Arts Boston (01.8100), um 575 v. Chr., zeigt Odysseus am Mast vor vogelgestaltigen Sirenen.
- **Belege:** https://www.britishmuseum.org/collection/object/G_1843-1103-31 · https://collections.mfa.org/search/objects/*/01.8100 (Inhalt über Suchtreffer uga.edu/mfa bestätigt; Adresse nicht ermittelt, Suchadresse nach MFA-Schema)
- **Ersatz:** „Das berühmte Vasenbild von Odysseus am Mast vor den vogelgestaltigen Sirenen entstand um 480 v. Chr. in Athen; ältere Bilder kennt man schon um 575 v. Chr.“

### F9 „Alle 108 unbewaffneten Freier“
- **Stelle:** `dossier.md` „Gewalt, Raub und Sklaverei“, Massaker.
- **Befund:** Die Freier sind zu Beginn waffenlos, doch Melanthios holt ihnen aus der Kammer zwölf Schilde, zwölf Speere und zwölf Helme (22,139–146).
- **Belege:** http://www.perseus.tufts.edu/hopper/text?doc=Hom.+Od.+22.139 · http://classics.mit.edu/Homer/odyssey.22.xxii.html
- **Ersatz:** „… tötet Odysseus mit Telemachos und zwei Hirten alle 108 Freier im Saal, die anfangs waffenlos sind und dann von Melanthios Waffen erhalten (…)“

### F10 „Nur Orte Homers und antike Überlieferungen“ auf der Karte
- **Stellen:** `film.json` scenes[7].sentences[4]; `spec.json` design_notes[1]; `dossier.md` Abschnitt 3 der Einleitung („Alle Sagenstationen der Karte folgen ausschließlich belegten antiken Gleichsetzungen“).
- **Befund:** Die Rolle von Lemnos (Station 3) und Kap Sunion (Station 4) als Stationen dieser Fahrt steht weder bei Homer noch bei einem antiken Autor (siehe F11, K2); Ortygia als Thrinakia ist nicht antik belegt (F7); Euesperides als Lotophagenküste ist nicht belegt (Z8); Kyrene ist nicht homerisch (F6). Das sind Entscheidungen der Karte.
- **Belege:** wie F1, F7, F11, Z8, F6 (u. a. http://www.perseus.tufts.edu/hopper/text?doc=Hom.+Od.+9.67 · https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Appian/Civil_Wars/5*.html)
- **Ersatz film:** „Auf dieser Karte stehen Orte Homers, antike Deutungen und wenige markierte Vermutungen. Im Spiel gehören die dreiunddreißig Stationen keiner Macht, sondern werden ausgelost.“
- **Ersatz design_note:** „Getrennt gehalten werden Homers Erzählung, antike Gleichsetzungen und neuzeitliche Vermutungen; wo die Karte selbst eine Station setzt (Lemnos, Kap Sunion, Ortygia), ist das als Vermutung gekennzeichnet.“

### F11 Lemnos als Erzählung Homers
- **Stelle:** `film.json` scenes[0].sentences[4] („… und ein Nordsturm jagt die Flotte an Lemnos vorbei nach Süden.“).
- **Befund:** In 9,67–81 nennt Homer zwischen Ismaros und Malea keinen Ort. Lemnos kommt in der *Odyssee* nur im Lied des Demodokos vor (8,283–301, Hephaistos und die Sintier). Der Satz stellt eine Kartenentscheidung als Handlung des Epos dar.
- **Belege:** http://www.perseus.tufts.edu/hopper/text?doc=Hom.+Od.+9.67 · http://classics.mit.edu/Homer/odyssey.9.ix.html · http://classics.mit.edu/Homer/odyssey.8.viii.html
- **Ersatz:** „Doch Kikonen aus dem Binnenland schlagen zurück, töten sechs Mann je Schiff, und ein Nordsturm treibt die Flotte südwärts; Lemnos nennt Homer dabei nicht.“

### F12 Kleinere Sachfehler im Dossier
- **„einer schwimmenden Bronzeinsel des Windherrn Äolos“** (Einleitung, Punkt 1): Homer 10,1–4: „a floating island, and all around it is a wall of unbreakable bronze“. Die Mauer ist aus Bronze, nicht die Insel. Belege: http://www.perseus.tufts.edu/hopper/text?doc=Hom.+Od.+10.1 · http://classics.mit.edu/Homer/odyssey.10.x.html. **Ersatz:** „einer schwimmenden, von Bronzemauern umgebenen Insel des Windherrn Äolos“.
- **„Im Hellenismus und in der frühen Kaiserzeit ordneten Kallimachos, Ephoros, …“** (Einleitung, Punkt 2): Ephoros von Kyme lebte etwa 405/400–330 v. Chr., vor dem Hellenismus. Belege: https://www.britannica.com/biography/Ephorus (Inhalt über britannica.com bestätigt) · https://www.livius.org/ (Livius-Artikel zu Ephoros im Suchtreffer, Adresse nicht ermittelt). **Ersatz:** „Seit dem 4. Jahrhundert v. Chr. und bis in die frühe Kaiserzeit ordneten Ephoros, Kallimachos, …“

---

## 2. Erfundene, tote oder falsch beschriebene Quellen

### Q1 LacusCurtius-Strabon: falsches Adressschema (vermutlich tote Links)
- **Stellen:** `dossier.md` Quellen 12–18; `sources.json` mehrfach (`…/Strabo/5/3*.html`, `5/4*`, `6/1*`, `6/2*`, `7/3*`, `10/2*`, `17/3*`).
- **Befund:** LacusCurtius benennt Kapitel mit Buchstaben: Buch 5 Kap. 3 = `Strabo/5C*.html`, Buch 6 Kap. 1 = `6A*.html`, Buch 17 Kap. 3 = `17C*.html` (Schema per Suche ✓). Nur `1B*.html` in Quelle 11 folgt dem Schema. Die Inhalte (Strabon 5,3,6; 5,4,5; 5,4,8; 6,1,1; 6,1,5; 6,2,1; 7,3,6; 10,2,10–12; 17,3,17) sind bestätigt, nur die Adressen stimmen nicht.
- **Belege:** https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Strabo/5C*.html ✓ · https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Strabo/home.html
- **Ersatz:** `5/3*`→`5C*`, `5/4*`→`5D*`, `6/1*`→`6A*`, `6/2*`→`6B*`, `7/3*`→`7C*`, `10/2*`→`10B*`, `17/3*`→`17C*`.

### Q2 Perseus-Thukydides `1999.01.0248`: Kennung nicht bestätigt
- **Stellen:** `dossier.md` Quellen 2–5; `sources.json` (Thukydides 1,25; 3,88; 4,24; 6,2).
- **Befund:** Zwei Suchen ordneten `1999.01.0248` nicht Thukydides, sondern einem anderen Text (Hippokrates) zu; bestätigen konnte ich die Kennung nicht. Sicherer ist das Perseus-Kurzzitat oder das MIT-Archiv.
- **Belege:** http://www.perseus.tufts.edu/hopper/text?doc=Thuc.+4.24.5 · http://classics.mit.edu/Thucydides/pelopwar.4.fourth.html

### Q3 Bryn Mawr Classical Review: eine falsche, eine falsch beschriebene Rezension
- **Stelle:** `dossier.md` Quelle 32 („Rezensionen zur homerischen Rezeptions- und Topographieforschung (2006.04.16; 2025.11.07)“), genutzt als Beleg für die Bittlestone-These.
- **Befund:** BMCR 2006.04.16 ist eine Rezension von Peter Greens *The Poems of Catullus* und hat mit Homer nichts zu tun. BMCR 2025.11.07 ist Ruth Scodels Rezension von Emily Hauser, *Penelope’s Bones* (2025), keine Topographieforschung. Als Beleg für Bittlestone/Paliki taugt keine von beiden.
- **Belege:** https://bmcr.brynmawr.edu/2006/2006.04.16/ ✓ · https://bmcr.brynmawr.edu/2025/2025.11.07/
- **Ersatz:** Quelle 32 streichen; Bittlestone nur mit dem Buch selbst (Quelle 31) belegen und als Einzelquelle kennzeichnen.

### Q4 Benton, BSA 39 als Beleg für Dreifüße und Weihinschrift
- **Stelle:** `sources.json` claim `ithaka-polis-cave-odysseus-cult`.
- **Befund:** Der Aufsatz existiert (Benton, „Excavations in Ithaca, III: The Cave at Polis, II“, BSA 39, 1938/39, S. 1–51, DOI 10.1017/S0068245400012144), behandelt laut Suche aber vor allem die bronzezeitliche Keramik. Die Funde von Dreifüßen und der Maske sind über mehrere Berichte (BSA 35 und 39) verteilt; dass genau BSA 39 beides veröffentlicht, ist nicht bestätigt. Inhaltlich gestützt wird der Fund durch die BMCR-Rezension 2009.11.22 (Kelder zu Deoudi).
- **Belege:** https://doi.org/10.1017/S0068245400012144 ✓ · https://bmcr.brynmawr.edu/2009/2009.11.22/

### Q5 Nicht bestätigte Adressen und Kennungen
- Cambridge-Adresse für *Odysseus Unbound* (`…/3B6EED16D08BEA01FD15F1C694E4A25C`): Das Buch existiert (CUP 2005; Suchtreffer abdn.ac.uk, nypl.org), die Kennung in der Adresse konnte ich nicht bestätigen. Eine unabhängige Fachrezension habe ich nicht gefunden; die These ist also nur durch das Buch selbst belegt.
- Pleiades-Kennungen (Quelle 33, `sources.json`): einzeln nicht prüfbar, Seiten nicht ladbar. Die Ortslagen stimmen mit den Texten überein; die Kennungen bleiben ungeprüft.
- Livius „Odyssey“ (`/articles/myth/odyssey/`): Artikel existiert laut Suche, genaue Adresse nicht bestätigt. Britannica „chronology/Greek-history“: Inhalt (Eratosthenes, 1184/83) auf britannica.com bestätigt, genaue Adresse nicht. Livius „troy-excavation“ und Wikisource „Enquiry_into_Plants/Volume_2“: nicht geprüft.
- **Bestätigt** sind: Gutenberg 49324 = Butler, *The Authoress of the Odyssey* ✓ (https://www.gutenberg.org/ebooks/49324); Gallica `bpt6k5724558d` = Bérard, *Les Phéniciens et l’Odyssée*, Bd. 1, 1902 ✓ (https://gallica.bnf.fr/ark:/12148/bpt6k5724558d); BMCR 2009.11.22 = Kelder zu Deoudi ✓; Clemens, *Stromata* 1,21 mit den 407 Jahren (https://www.newadvent.org/fathers/02101.htm).

### Q6 Strukturelle Mängel in `sources.json`
- **Unabhängigkeit:** Bei den meisten Claims steht neben Homer nur Pleiades oder UNESCO. Diese belegen die Lage eines Ortes, nicht die erzählte Handlung. Für Handlungsdetails ist Homer faktisch die einzige Quelle; die Notizen sagen das nicht.
- **aetna-cyclopes-polyphemus:** Note „Four independent classical witnesses … at Mount Etna“ ist falsch, Thukydides nennt den Ätna nicht (F2).
- **thrinakia-sicily-ortygia-mylae** und **gaudos-ogygia**: Ortygia als Thrinakia und Gaudos = Gozo werden als gesichert geführt (siehe F7, Z4).
- **used_in** verweist auf Dateien außerhalb des Auftrags (`web/static/story/quellen.md`, `direction.json`, `pictures.md`).
- **ancient-odyssey-iconography** stützt Museumsobjekte über Wikimedia-Commons-Dateien statt über die Museumsseiten.

---

## 3. Zweifelhaft (mit Vorschlag)

- **Z1 Ephoros und Strabon am Averner See** (`journey.json` st.10 „das Ephoros und Strabon … gleichsetzten“; `spec.json` avernus): Strabon 5,4,5 berichtet, dass „the people prior to my time“ die Nekyia an den Avernus legten und dort ein Totenorakel annahmen; Ephoros verband den Ort mit den Kimmeriern. Strabon referiert, er setzt nicht selbst gleich. Belege: https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Strabo/5D*.html · http://www.perseus.tufts.edu/hopper/text?doc=Strab.+5.4.5. **Ersatz:** „das ältere Autoren wie Ephoros nach Strabon an den Kratersee Avernus bei Cumae legten“.
- **Z2 Pausanias „verlegte“ das Totenorakel an den Acheron** (`film.json` scenes[3].sentences[4]): Pausanias 1,17,5 meint nur, Homer habe die thesprotischen Flüsse gesehen und ihre Namen den Unterweltsflüssen gegeben. Belege: https://www.perseus.tufts.edu/hopper/text?doc=Perseus:text:1999.01.0160:book=1:chapter=17:section=5 · http://www.perseus.tufts.edu/hopper/text?doc=Paus.+1.17.5. **Ersatz:** „Ephoros legte das Totenorakel an den Averner See, Pausanias leitete Homers Unterweltsflüsse vom Acheron ab; Odysseus kehrt zu Kirke zurück.“
- **Z3 Kirke „behält sie ein Jahr“** (`film.json` scenes[3].sentences[2]; `journey.json` st.9): 10,467–474: „day after day for a full year we sat, feasting“; dann mahnen die Gefährten zur Heimkehr. Von Festhalten steht dort nichts. Belege: http://www.perseus.tufts.edu/hopper/text?doc=Hom.+Od.+10.467 · http://classics.mit.edu/Homer/odyssey.10.x.html. **Ersatz:** „… gibt den in Schweine verwandelten Männern ihre Gestalt zurück, und sie bleiben ein Jahr bei ihr.“
- **Z4 Gaudos = Gozo** (`film.json` scenes[5].sentences[2]; `journey.json` st.15 `place`; `spec.json` gaudos; `dossier.md`; `film.json` names.gaudos): Dass Kallimachos Ogygia mit „Gaudos“ gleichsetzte, ist bestätigt (Strabon 1,2,37; 7,3,6). Welche Insel gemeint war, ist strittig: Gaudos heißt auch die Insel südlich von Kreta (Gavdos); Gozo hieß antik meist Gaulos. Belege: https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Strabo/7C*.html · https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Strabo/1B*.html (dazu Suchtreffer der University of Malta, um.edu.mt, Adresse nicht ermittelt). **Ersatz film:** „Kallimachos setzte Ogygia mit der Insel Gaudos gleich, wohl Gozo oder Gavdos; Apollodor hielt dagegen, Homer habe die Irrfahrt in den äußeren Ozean verlegt.“
- **Z5 Thukydides und der Felsen Skyllaion** (`film.json` scenes[4].sentences[2]; `journey.json` st.13; `dossier.md` Skyllaion): Thukydides 4,24,5 nennt die Meerenge zwischen Rhegion und Messana „the Charybdis through which the story makes Odysseus sail“; den Felsen Skyllaion nennt erst Strabon (6,1,5). Belege: http://classics.mit.edu/Thucydides/pelopwar.4.fourth.html · https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Strabo/6A*.html. **Ersatz film:** „In der Meerenge, die schon Thukydides mit der Charybdis gleichsetzte, meidet Odysseus den Strudel der Charybdis.“
- **Z6 Knossos und Amnisos** (`spec.json` knossos; `dossier.md` Etappe 2): 19,185–189 steht in der Trugrede an Penelope; dort wird Odysseus auf der Hinfahrt nach Troja an Malea vorbei nach Amnisos verschlagen. Belege: http://www.perseus.tufts.edu/hopper/text?doc=Hom.+Od.+19.185 · http://classics.mit.edu/Homer/odyssey.19.xix.html. **Ersatz spec:** „Knossos und seinen Hafen Amnisos mit der Grotte der Eileithyia nennt der verkleidete Odysseus in einer Trugrede; dorthin habe ihn der Sturm vor Malea verschlagen.“
- **Z7 Temesa** (`film.json` scenes[7].sentences[1]; `spec.json` temesa; `dossier.md`): Strabon 6,1,5 kennt den Streit, ob Homers Temesa die bruttische Stadt oder Tamassos auf Zypern meint, und spricht sich für Bruttium aus. Bei Strabon heißt der getötete Gefährte Polites, von Steinigung sagt er nichts; bei Pausanias 6,6,7–11 bleibt der gesteinigte Seemann namenlos, auf einem Gemälde heißt der Dämon Lykas. „Polites gesteinigt“ verbindet zwei Fassungen. Belege: https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Strabo/6A*.html · https://www.perseus.tufts.edu/hopper/text?doc=Perseus:text:1999.01.0160:book=6:chapter=6:section=7. **Ersatz spec:** „Homers Kupferort Temesa suchte Strabon in Bruttium (andere auf Zypern); dort zeigte man ein Heroon des Polites, nach Pausanias eines gesteinigten Odysseus-Gefährten.“ **Ersatz film:** „Im Westen kennt es Sikanien und Temesa, das Strabon in Bruttium suchte; dort erinnerte ein Heiligtum an einen getöteten Gefährten des Odysseus.“
- **Z8 Euesperides als Lotophagenküste** (`spec.json` euesperides; `dossier.md`): Plinius 5,28 setzt die Küste der Lotophagen „in intimo sinu“ der Großen Syrte „ad Philaenorum aras“, also an den Grund der Großen Syrte, nicht nach Euesperides. Eine Strabon-Stelle für Euesperides habe ich nicht gefunden. Belege: http://www.perseus.tufts.edu/hopper/text?doc=Plin.+Nat.+5.28 · https://www.thelatinlibrary.com/pliny.nh5.html. **Ersatz spec:** „Am Grund der Großen Syrte bis zu den Altären der Philainer setzte Plinius eine Küste der Lotophagen an; Euesperides selbst nennt keine Quelle.“
- **Z9 Theophrast und die „Wurzelgräber“** (`story.json` facts[6]): Theophrast 9,15,7 berichtet mit „man sagt“ von einer Pflanze bei Pheneos und am Kyllene mit zwiebelartiger Wurzel und Meerzwiebelblatt, die dem homerischen Moly ähnle, aber leicht auszugraben sei. „Wurzelgräber“ steht nicht in den gefundenen Zitaten. Belege: https://en.wikisource.org/wiki/Enquiry_into_Plants/Volume_2 (nicht geprüft) · Loeb-Ausgabe über loebclassics.com (Adresse nicht ermittelt). **Ersatz:** „Das Zauberkraut Moly mit schwarzer Wurzel und milchweißer Blüte verglich man nach Theophrast mit einer realen Zwiebelpflanze Arkadiens.“
- **Z10 „Vasenbilder zeigen die Szene schon um 480 v. Chr.“** (`film.json` scenes[4].sentences[1]): Das „schon“ legt nahe, es sei das früheste Bild (siehe F8). **Ersatz:** „…; Vasenbilder zeigen die Szene schon um 575 v. Chr., berühmt ist ein Bild aus Athen um 480.“
- **Z11 Jahreszählung** (`journey.json` arrived/left; `film.json` dates): Homer gibt nur ein Jahr bei Kirke (10,467–470), sieben Jahre bei Kalypso (7,259) und die Heimkehr im zwanzigsten Jahr seit dem Aufbruch (16,206); „Jahr 1/2/3/10 der Heimfahrt“ ist eine Rekonstruktion und sollte so heißen. Belege: http://www.perseus.tufts.edu/hopper/text?doc=Hom.+Od.+7.259 · http://classics.mit.edu/Homer/odyssey.7.vii.html.
- **Z12 Lemnos als „likely“** (`journey.json` st.3 `certain`): siehe F11; „disputed“ oder eine eigene Stufe „Vermutung der Karte“ wäre ehrlich.
- **Z13 Maskenscherbe und Kult** (`story.json` facts[2]; `film.json` scenes[7].sentences[2]): Fund bestätigt (Maske mit „ΕΥΧΗΝ ΟΔΥΣΣΕΙ“, späthellenistisch; geometrische Bronzedreifüße). Neuere Auswertung (Deoudi 2008, rezensiert BMCR 2009.11.22): Die Höhle war vor allem ein Nymphenheiligtum, der Odysseuskult ist erst spät bezeugt. Belege: https://bmcr.brynmawr.edu/2009/2009.11.22/ ✓ · https://doi.org/10.1017/S0068245400012144 ✓. **Ersatz film:** „…, und in einer Höhle der Insel, vor allem den Nymphen geweiht, bezeugt eine späte Weihinschrift einen Kult des Odysseus.“

---

## 4. Bestätigt

Je Punkt mindestens zwei Belege; Wortlaut aus den Suchtreffern.

- **Entstehung des Epos** spätes 8./frühes 7. Jh. v. Chr. aus mündlicher Tradition („um 700“ vertretbar): https://www.britannica.com/topic/Odyssey-epic-by-Homer (Inhalt über britannica.com bestätigt) · https://www.livius.org/ (Livius-Artikel „Odyssey“, Adresse nicht ermittelt).
- **Ismaros** (9,39–61; 9,196–201): Stadt geplündert, Männer getötet, Frauen und Güter verteilt, Kikonen aus dem Binnenland töten sechs Mann je Schiff; Apollonpriester Maron mit Frau und Kind verschont, sein Wein dient später gegen Polyphem. Lage beim historischen Maroneia mit dem „ismarischen See“ (Herodot 7,109). Belege: http://www.perseus.tufts.edu/hopper/text?doc=Hom.+Od.+9.39 · http://classics.mit.edu/Homer/odyssey.9.ix.html · https://www.perseus.tufts.edu/hopper/text?doc=Perseus:text:1999.01.0126:book=7:chapter=109
- **Malea und Kythera, neun Tage, am zehnten die Lotophagen** (9,80–84); **zwei Männer und ein Herold**, weinend unter die Ruderbänke gebunden: Perseus `Hom.+Od.+9.80` · MIT `odyssey.9.ix.html`.
- **Polyphem**: zwölf Gefährten, sechs gefressen, glühender Ölbaumpfahl, Flucht unter den Widdern: Perseus `Hom.+Od.+9.193` · MIT `odyssey.9.ix.html`.
- **Euripides, *Kyklops* 18–26**: Kyklopen am Ätna: http://classics.mit.edu/Euripides/cyclops.html · http://www.perseus.tufts.edu/hopper/text?doc=Eur.+Cyc.+18
- **Äolos**: ein Monat, Sack aus Rindshaut, neun Tage, am zehnten Ithaka mit Hirtenfeuern in Sicht; **Laistrygonen**: sechs Tage Fahrt, Telepylos, elf Schiffe vernichtet: Perseus `Hom.+Od.+10.1` · MIT `odyssey.10.x.html`.
- **Thukydides 3,88**: „Inseln des Äolos“, von Lipara aus bewirtschaftet: http://www.perseus.tufts.edu/hopper/text?doc=Thuc.+3.88 · http://classics.mit.edu/Thucydides/pelopwar.3.third.html
- **Laistrygonen bei Formiae** (Plinius 3,59 „antiqua Laestrygonum sedes“) und **in Ostsizilien** (Strabon 1,2,9): http://www.perseus.tufts.edu/hopper/text?doc=Plin.+Nat.+3.59 · https://www.thelatinlibrary.com/pliny.nh3.html · https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Strabo/1B*.html
- **Circeii**: Theophrast, *HP* 5,8,3: Kirkes Wohnsitz, Grab des Elpenor, einst Insel. Strabon 5,3,6: Tempel der Kirke, Altar der Athene, „a sort of bowl which, they say, belonged to Odysseus“ (bestätigt `story.json` facts[3]): https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Strabo/5C*.html ✓ (Schema) · Loeb Theophrast über loebclassics.com (Adresse nicht ermittelt).
- **Moly** schwarzwurzelig, milchweiß (10,302–306): Perseus `Hom.+Od.+10.302` · MIT `odyssey.10.x.html`.
- **Sirenen** (12,165–200: Wachs, aufrecht an den Mast gebunden); **Strabon** 5,4,8 (Sirenussen am Athenaion bei Surrentum) und 6,1,1 (Leukosia, nach einer Sirene benannt): https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Strabo/6A*.html · https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Strabo/5D*.html · MIT `odyssey.12.xii.html`.
- **British Museum E440**: attischer rotfiguriger Stamnos, Sirenenmaler, um 480–470 v. Chr., aus Vulci; Odysseus am Mast, vogelgestaltige Sirenen: https://www.britishmuseum.org/collection/object/G_1843-1103-31 · Suchtreffer theoi.com und kerameikos.org (Adressen nicht ermittelt).
- **Skylla** reißt sechs Männer (12,245 ff.); **Thukydides 4,24,5** Charybdis = Meerenge Rhegion–Messana (bestätigt `story.json` facts[5]): http://classics.mit.edu/Thucydides/pelopwar.4.fourth.html · http://www.perseus.tufts.edu/hopper/text?doc=Thuc.+4.24.5
- **Thrinakia**: ein Monat Südwind, Rinder geschlachtet, Schiffbruch, alle Gefährten tot, Odysseus allein an Charybdis vorbei; Sizilien „triangular … first called Trinacria … later Thrinacis“ (Strabon 6,2,1), „before called Trinacria“ (Thukydides 6,2,2): https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Strabo/6B*.html · http://classics.mit.edu/Thucydides/pelopwar.6.sixth.html
- **Ogygia und Scheria**: neun Tage Treiben, sieben Jahre, Floß am vierten Tag, Abfahrt am fünften, siebzehn Tage Fahrt, am achtzehnten die Berge der Phaiaken, „am zwanzigsten Tag“ (6,170): Perseus `Hom.+Od.+5.262` · MIT `odyssey.5.v.html` · MIT `odyssey.6.vi.html`.
- **Kallimachos: Gaudos = Ogygia, Kerkyra = Scheria; Kritik Apollodors** (Strabon 1,2,37; 7,3,6): LacusCurtius `7C*.html` · `1B*.html`.
- **Plinius 3,96**: Kalypso-Insel vor dem Lakinion, „quam Ogygiam appellasse Homerus existimatur“: http://www.perseus.tufts.edu/hopper/text?doc=Plin.+Nat.+3.96 · https://www.thelatinlibrary.com/pliny.nh3.html
- **Thukydides 1,25,4**: Seeruhm der Kerkyräer „from the days of its old inhabitants, the Phaeacians“: http://classics.mit.edu/Thucydides/pelopwar.1.first.html · http://www.perseus.tufts.edu/hopper/text?doc=Thuc.+1.25.4
- **Meninx** mit Odysseus-Altar und Lotosfrucht (Strabon 17,3,17, bestätigt `story.json` facts[4]); **Polybios** zur Fahrt Malea–Lotophagen (Strabon 1,2,17): https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Strabo/17C*.html ✓ (Schema) · https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Strabo/1B*.html
- **Eratosthenes’ Schusterwort** (Strabon 1,2,15; `story.json` facts[0], `film.json` scenes[2].sentences[4]): LacusCurtius `1B*.html` · http://www.perseus.tufts.edu/hopper/text?doc=Strab.+1.2.15
- **Fall Trojas 1184/83 v. Chr.** nach Eratosthenes (80 + 60 + 159 + 108 = 407 Jahre vor der 1. Olympiade; `story.json` facts[1]): https://www.newadvent.org/fathers/02101.htm · Britannica „chronology“ (Inhalt bestätigt, Adresse nicht).
- **Alybas = Metapontion** in Scholien (Stephanos von Byzanz kennt auch die thrakische Deutung); Strabon 6,1,15 Metapontion mit Pyliern Nestors: LacusCurtius `6A*.html` · Suchtreffer ox.ac.uk/topostext (Adressen nicht ermittelt). Vorbehalt: einzige Deutung aus Scholien, als solche kennzeichnen.
- **Ithaka**: Phorkys-Hafen (13,96); 108 Freier: 52 Dulichion, 24 Same, 20 Zakynthos, 12 Ithaka (16,245–253, `story.json` facts[9]); zwölf Sklavinnen von Telemachos mit Schiffstau erhängt, obwohl Odysseus das Schwert befohlen hatte (22,437–473); Melanthios verstümmelt (22,474–477); Athene stiftet Frieden (Buch 24); Eumaios als Kind von einer phönizischen Amme an phönizische Händler verraten und an Laertes verkauft; Eurykleia für zwanzig Rinder gekauft (1,430; `story.json` facts[10]): Perseus `Hom.+Od.+22.437` · MIT `odyssey.22.xxii.html` · MIT `odyssey.15.xv.html` · MIT `odyssey.1.i.html`.
- **Strabon 10,2,10–12** zu Homers widersprüchlicher Lage Ithakas: https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Strabo/10B*.html · Suchtreffer topostext.org (Adresse nicht ermittelt).
- **Telemachos**: Rückfahrt an Pheai und Elis vorbei (15,295–300), Hinterhalt der Freier bei Asteris (4,844–847): Perseus `Hom.+Od.+15.295` · MIT `odyssey.15.xv.html`.
- **Neuzeitliche Thesen**: Butler 1897 (Verfasserin aus Trapani, Scheria und Ithaka nach Trapani; `story.json` facts[11]): https://www.gutenberg.org/ebooks/49324 ✓. Bérard (Ogygia = Perejil bei Gibraltar; Laistrygonen bei Bonifacio, Porto Pozzo): https://gallica.bnf.fr/ark:/12148/bpt6k5724558d ✓ · Suchtreffer openedition.org (Adresse nicht ermittelt). Bittlestone/Diggle/Underhill 2005, Paliki: nur Buch selbst (Q5). Severin 1987: Route in griechischen Gewässern, Laistrygonen bei Mezapos (Mani); die Dossier-Formulierung „sämtliche Märchenstationen an die Küsten Kretas und Griechenlands“ ist grob, aber nicht falsch.

---

## 5. Kartenfehler

- **K1 Station 14 „Ortygia (Thrinakia)“ in Südostsizilien.** Keine antike Quelle setzt Thrinakia nach Ortygia/Syrakus (F7). Antik belegt sind ganz Sizilien (Strabon, Thukydides) und die Lokaltradition bei Mylai/Messana im Nordosten (Appian 5,116; Plinius 2,220). Zudem liegt der Kernpunkt `lon 15.05` gut 0,2° westlich der eigenen Stadtmarke „Syrakus“ (`lon 15.29`) im Landesinneren. **Vorschlag:** Region umbenennen in „Thrinakia (Sizilien)“ und in Note, `journey.json` und `names` klarstellen, dass der Ort eine Kartenentscheidung ist; die belegte Mylai-Tradition nennen. Belege: https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Appian/Civil_Wars/5*.html · http://www.perseus.tufts.edu/hopper/text?doc=Plin.+Nat.+2.220
- **K2 Lemnos (Station 3) und Kap Sunion (Station 4).** Homer nennt zwischen Ismaros und Malea keinen Ort (9,67–81); beide Stationen sind Konstruktionen der Karte. Sunion ist korrekt `disputed`, Lemnos falsch `likely`. Der Weg Ismaros–Lemnos–Sunion–Malea ähnelt Nestors Heimweg (3,169–178: Lesbos, Chios, Euboia, Geraistos), ist aber nicht der des Odysseus. **Vorschlag:** beide als „Vermutung der Karte“ kennzeichnen. Belege: http://www.perseus.tufts.edu/hopper/text?doc=Hom.+Od.+9.67 · http://www.perseus.tufts.edu/hopper/text?doc=Hom.+Od.+3.169
- **K3 Kinyps als Herodots Lotophagenort.** Herodots Lotophagen wohnen westlich der Gindanen, also westlich des Kinyps Richtung Kleine Syrte (F4). Die Region kann bleiben (Herodot nennt den Kinyps), nur Note und Dossier sind falsch.
- **K4 Euesperides** ist als Lotophagenküste nicht belegt (Z8); Plinius nennt den Grund der Großen Syrte.
- **K5 Kyrene** ist nicht homerisch (F6); als Gebiet „Libyen“ möglich, die Note ist anachronistisch.
- **K6 Gaudos auf Gozo** ist eine Deutung; die Alternative Gavdos südlich von Kreta liegt ebenfalls im Kartenfenster (Z4). Mindestens in Note und `names` „Gaudos (wohl Gozo)“.
- **K7 Dodona und Acheron:** Die Note schreibt Odysseus Reisen zu, die das Epos nur in Trugreden bzw. vor dem Krieg erzählt (F5).
- **K8 Koordinaten:** Die Stationen liegen an den richtigen Orten (Abgleich mit den Ortsangaben der Texte und mit den eigenen `features` der Karte); einzelne Pleiades-Werte konnte ich nicht laden (Q5). Auffällig ist nur K1.

---

## 6. Fehlende Perspektiven

- **P1 Die Opfer von Ismaros.** Die Kikonen sind in der *Ilias* Verbündete Trojas (2,846); der Überfall ist ein Raubzug, dessen Opfer im Text keine Stimme haben. Homer selbst gibt den Opfern eine: Als Odysseus beim Lied vom Fall Trojas weint, vergleicht ihn das Epos mit einer Frau, die über ihrem gefallenen Mann zusammenbricht und von den Siegern mit Speerschäften in die Sklaverei getrieben wird (8,521–531). Ein Satz dazu würde den Film entheroisieren. Belege: http://www.perseus.tufts.edu/hopper/text?doc=Hom.+Od.+8.521 · http://classics.mit.edu/Homer/odyssey.8.viii.html · http://www.perseus.tufts.edu/hopper/text?doc=Hom.+Il.+2.846
- **P2 Die versklavten Frauen im Palast.** Das griechische Wort *dmōai* bezeichnet Sklavinnen; ältere Übersetzungen machten daraus „Mägde“ und fügten Schimpfwörter ein, die im Text nicht stehen (Emily Wilson, Übersetzung 2017). Die Forschung betont, dass versklavte Frauen den Freiern nicht verweigern konnten. Das fehlt bei der Hinrichtung der Zwölf; in `film.json` scenes[6].sentences[3] heißt Eurykleia nur „Dienerin“. **Ersatz:** „Im Palast erkennt ihn die versklavte Amme Eurykleia an einer Jagdnarbe vom Parnassos; dann spannt Odysseus seinen Bogen und tötet mit Telemachos alle 108 Freier.“ Belege: Suchtreffer eidolon.pub und liverpool.ac.uk (Adressen nicht ermittelt) · https://bmcr.brynmawr.edu/2025/2025.11.07/ (Hauser, *Penelope’s Bones*, zu den Frauen in Homers Welt).
- **P3 Die Mädchen von Temesa.** Nach Pausanias musste Temesa dem Dämon jährlich das schönste Mädchen als „Braut“ überlassen. `story.json` facts[7] spricht nur von „verehrte“. **Ersatz:** „Im Hafen Temesa in Kalabrien musste man nach Pausanias dem Geist eines gesteinigten Odysseus-Gefährten jährlich ein Mädchen überlassen.“ Belege: https://www.perseus.tufts.edu/hopper/text?doc=Perseus:text:1999.01.0160:book=6:chapter=6:section=7 · http://www.perseus.tufts.edu/hopper/text?doc=Paus.+6.6.8
- **P4 Kolonisation und Einheimische.** Die Verlegung der Sagenorte nach Westen ist auch eine Geschichte griechischer Kolonisation: Strabon (1,2,9) deutet Kyklopen und Laistrygonen als „inhospitable peoples“, also Einheimische als Ungeheuer; Irad Malkin (*The Returns of Odysseus: Colonization and Ethnicity*, 1998) beschreibt, wie Nostoi-Mythen Begegnungen von Griechen und Nichtgriechen deuteten. Belege: https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Strabo/1B*.html · Malkin: Verlagsseite ucpress.edu und BMCR-Rezension laut Suche vorhanden (Adressen nicht ermittelt).
- **P5 Homers eigene Geographie widerspricht dem Westen.** Aiaia liegt bei Homer dort, wo „the dwelling of early Dawn and her dancing-lawns, and the risings of the sun“ sind (12,3–4), also im Osten. Das ist der stärkste Einwand gegen jede Westlokalisierung und fehlt. Belege: http://www.perseus.tufts.edu/hopper/text?doc=Hom.+Od.+12.3 · http://classics.mit.edu/Homer/odyssey.12.xii.html
- **P6 Eratosthenes ist widersprüchlicher als dargestellt.** Nach Plinius 5,41 nannte Eratosthenes Meninx „Lotophagitis“, obwohl er sonst jede Lokalisierung verspottete. Belege: http://www.perseus.tufts.edu/hopper/text?doc=Plin.+Nat.+5.41 · https://www.thelatinlibrary.com/pliny.nh5.html
- **P7 Ithaka-Höhle:** Die Weihinschrift ist spät, der Hauptkult galt den Nymphen (Z13).

---

## 7. Zusammenfassung

Schwerwiegend: F1 (Tage nach Ismaros), F2 (Thukydides/Ätna, an vier Stellen), F3 (Teiresias), F4 (Herodots Lotophagen), F5 (Dodona/Ephyra), F7 + K1 (Ortygia als Thrinakia), F10 + F11 (Kartenentscheidungen als Homer oder antike Überlieferung ausgegeben), Q1 (sieben tote Strabon-Adressen), Q3 (sachfremde BMCR-Rezension als Beleg). Der Rest sind Präzisierungen. Die Gewaltdarstellung (Ismaros, Freier, Sklavinnen, Melanthios) ist sachlich und nicht verklärend; es fehlen die Stimmen der Opfer (P1–P3).
