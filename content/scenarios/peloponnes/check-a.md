# Check A (Unabhängige Prüfung): Peloponnesischer Krieg (`peloponnes`)

Geprüfte Dateien:
- `content/scenarios/peloponnes/film/film.json`
- `content/scenarios/peloponnes/film/story.json`
- `content/scenarios/peloponnes/spec.json`
- `content/scenarios/peloponnes/dossier.md`
- Abgleich mit den angegebenen Belegen in `content/scenarios/peloponnes/dossier.md` (Quellenverzeichnis) und `content/scenarios/peloponnes/sources.json`

Hinweis zur Methodik: Alle Sachaussagen und Kartenangaben wurden zunächst unabhängig über Primärquellen, Inschriftenportale, Fachlexika und wissenschaftliche Literatur per Websuche (`search_web`) geprüft; anschließend wurden die in `dossier.md` und `sources.json` genannten URLs und Quellenangaben einzeln gegengeprüft. Alle im Folgenden angegebenen Beleg-URLs wurden über die Suche direkt bestätigt (kein Direktabruf-Tool bzw. keine Shell verfügbar).

---

## 1. Fehler (mit deutschen Ersatztexten ähnlicher Länge)

### F1. „Drei Verträge in Milet“ (412/411 v. Chr.)
- **Fundstellen:**
  - `dossier.md`, Abschnitt *Die Seiten und ihre Ziele* (Perserreich): „schloss 412/411 v. Chr. in Milet drei Verträge mit Sparta“
  - `dossier.md`, Abschnitt *Verlauf in Phasen*, Phase 4: „während Sparta und der Satrap Tissaphernes in Milet drei Bündnisverträge schlossen“
  - `spec.json`, Region `ionien` (`note`): „in Milet schlossen Sparta und Persien 412/411 drei Verträge“
  - `sources.json`, `c43`: „concluded three treaties at Miletos“ / „Preserves the verbatim texts of the three Miletos treaties“
- **Befund:** Nach Thukydides (8,18; 8,37; 8,58) entstanden 412/411 v. Chr. drei aufeinanderfolgende Entwürfe bzw. Verträge zwischen Sparta und Tissaphernes, aber nicht alle drei wurden in Milet geschlossen. Der erste Vertrag (8,18, Chalkideus) entstand im Raum Milet, der zweite (8,37, Therimenes) wurde nach Operationen um Milet/Kaunos verhandelt und später in Knidos beanstandet (8,43), und der dritte (8,58, Frühjahr 411 v. Chr.) nennt in seinem Wortlaut ausdrücklich die **Mäanderebene** (*en to Maiandrou pedio*, 8,58,1) als Abschlussort.
- **Belege:**
  - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_8
  - https://www.iranicaonline.org/articles/ciothrafarnah/
  - https://www.iranicaonline.org/articles/greece-i/
- **Deutscher Ersatztext:**
  - Für `dossier.md` (Perserreich): „schloss 412/411 v. Chr. drei Verträge mit Sparta“
  - Für `dossier.md` (Phase 4): „während Sparta und der Satrap Tissaphernes in drei Verträgen (u. a. bei Milet und in der Mäanderebene) dem Großkönig die kleinasiatischen Griechenstädte überließen“
  - Für `spec.json` (`ionien`): „in der Region schlossen Sparta und Persien 412/411 drei Verträge“

### F2. Zuordnung der Pestsummen „allein beim zweiten Ausbruch 427/426 v. Chr.“
- **Fundstelle:**
  - `dossier.md`, Abschnitt *Verlauf in Phasen*, Phase 1: „allein beim zweiten Ausbruch 427/426 v. Chr. verzeichnet Thukydides mindestens 4 400 tote Hopliten der Stammrolle, 300 Reiter und eine unbestimmbare Menge der übrigen Bevölkerung [2][3].“
- **Befund:** In Thukydides 3,87,1–3 werden zunächst die zwei Jahre des ersten Ausbruchs (ab 430 v. Chr.) und der rund einjährige zweite Ausbruch (Winter 427/426 v. Chr.) genannt; die anschließenden Zahlen von mindestens 4 400 Hopliten aus den Listen und 300 Reitern beziehen sich im griechischen Text und in der althistorischen wie epidemiologischen Forschung auf die **Gesamtverluste durch die Seuche** (bzw. lassen keine Eingrenzung *allein* auf die zweite Welle unter Ausschluss von 430–428 v. Chr. zu). „Allein beim zweiten Ausbruch“ überinterpretiert den Wortlaut.
- **Belege:**
  - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_3
  - https://www.britannica.com/event/Peloponnesian-War
- **Deutscher Ersatztext:**
  - Für `dossier.md` (Phase 1): „für beide Seuchenzüge bis 427/426 v. Chr. verzeichnet Thukydides mindestens 4 400 tote Hopliten der Stammrolle, 300 Reiter und eine unbestimmbare Menge der übrigen Bevölkerung [2][3].“

### F3. Satrap von Daskyleion im Jahr 431 v. Chr. (Pharnabazos II. statt Pharnakes II.)
- **Fundstellen:**
  - `dossier.md`, Abschnitt *Die Seiten und ihre Ziele* (Perserreich): „In Westkleinasien regierten die Satrapen von Sardes (431 Pissuthnes, ab ca. 415 Tissaphernes) und Daskyleion (Pharnabazos) [2][3][8][14][15].“
  - `spec.json`, Seite `persien` (`leader`): „Satrapen Pissuthnes, Tissaphernes und Pharnabazos, Prinz Kyros“
- **Befund:** Zu Kriegsbeginn 431 v. Chr. war **Pharnakes II.** (Sohn Pharnabazos' I.) Satrap von Daskyleion / Hellespontischem Phrygien (belegt von vor 430 bis nach 422 v. Chr., vgl. Thuk. 2,67; 5,1). Sein Sohn **Pharnabazos II.** übernahm das Amt erst vor 413 v. Chr. (Thuk. 8,6). In `sources.json` (`c25`) wurde dies bereits englisch präzisiert („governed by the Pharnacid dynasty, later Pharnabazos II“), in `dossier.md` und `spec.json` blieb jedoch die ungenaue Angabe ohne Pharnakes II. stehen.
- **Belege:**
  - https://www.iranicaonline.org/articles/dascylium/
  - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_2
  - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_8
  - https://www.livius.org/articles/person/pissuthnes/
- **Deutscher Ersatztext:**
  - Für `dossier.md` (Perserreich): „In Westkleinasien regierten die Satrapen von Sardes (431 Pissuthnes, ab ca. 415 Tissaphernes) und Daskyleion (431 Pharnakes II., später Pharnabazos II.) [2][3][8][14][15].“
  - Für `spec.json` (`persien`): „Großkönig Artaxerxes I., ab 424/423 v. Chr. Dareios II.; Satrapen Pissuthnes, Tissaphernes, Pharnakes II. und Pharnabazos II., Prinz Kyros“

### F4. Verkürzung von Megarischem Psephisma und Kriegsbeschluss 432 v. Chr.
- **Fundstelle:**
  - `film.json`, Szene 1, Satz 4: „Als Perikles den Bürgern von Megara alle Häfen des Reiches sperrt, erklärt Sparta den Frieden für gebrochen.“
- **Befund:** Der Satz verkürzt zwei Sachverhalte fehlerhaft: (1) Das Megarische Psephisma war ein Beschluss der **athenischen Volksversammlung** (auch wenn Aristophanes und Plutarch ihn Perikles zuschreiben und Thukydides 1,140 dessen Verteidigung der Beibehaltung wiedergibt) und sperrte den Megarern neben den Häfen des Seereichs ausdrücklich auch den **attischen Markt (*agora*)** (Thuk. 1,67,4; 1,139,1). (2) Sparta erklärte den Dreißigjährigen Frieden 432 v. Chr. nicht allein wegen Megara für gebrochen, sondern nach den Klagen Korinths (Kerkyra, Potidaia), Megaras und Äginas – und laut Thukydides (1,88) vor allem aus Furcht vor Athens wachsender Macht.
- **Belege:**
  - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_1
  - https://www.britannica.com/event/Peloponnesian-War
  - https://www.livius.org/sources/about/peloponnesian-war/
- **Deutscher Ersatztext:**
  - Für `film.json` (Szene 1, Satz 4): „Als Athen den Bürgern von Megara Markt und Häfen des Reiches sperrt, erklärt Sparta nach Klagen der Verbündeten den Frieden für gebrochen.“

### F5. „Für zwanzig Jahre verbannt“ (Thukydides' Exil 424–404 v. Chr.)
- **Fundstelle:**
  - `dossier.md`, Abschnitt *Verlauf in Phasen*, Phase 1: „(weshalb der Stratege Thukydides für zwanzig Jahre verbannt wurde)“
- **Befund:** In Thukydides 5,26,5 berichtet der Historiker, es sei sein Los gewesen, nach dem Kommando vor Amphipolis **zwanzig Jahre im Exil zu sein** (424–404 v. Chr., bis zur Rückkehr nach Kriegsende). Es handelte sich nicht um eine befristete 20-jährige Strafe, sondern um eine unbefristete Verbannung (bzw. Exil unter drohender Verurteilung), die faktisch zwanzig Jahre dauerte. (`story.json` formuliert hier bereits genauer: „musste er zwanzig Jahre ins Exil“.)
- **Belege:**
  - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_5
  - https://www.britannica.com/event/Peloponnesian-War
  - https://www.livius.org/sources/about/peloponnesian-war/
- **Deutscher Ersatztext:**
  - Für `dossier.md` (Phase 1): „(weshalb der Stratege Thukydides zwanzig Jahre im Exil blieb)“

### F6. Falscher Verfassername beim Iranica-Artikel „Cyrus vi. Cyrus the Younger“
- **Fundstelle:**
  - `dossier.md`, Abschnitt *Quellen*, Nr. 14: „Muhammad A. Dandamayev, «Cyrus vi. Cyrus the Younger»“
- **Befund:** Der Artikel *«CYRUS vi. Cyrus the Younger»* in der *Encyclopædia Iranica* stammt von **Rüdiger Schmitt**, nicht von Muhammad A. Dandamayev.
- **Belege:**
  - https://www.iranicaonline.org/articles/cyrus-vi-younger/
  - https://www.iranicaonline.org/articles/ciothrafarnah/
- **Deutscher Ersatztext:**
  - Für `dossier.md` (Quellen, Nr. 14): „Rüdiger Schmitt, «Cyrus vi. Cyrus the Younger», https://www.iranicaonline.org/articles/cyrus-vi-younger/“

---

## 2. Erfundene, fehlerhafte oder tote Quellen

1. **Fehlerhafte/tote URL für Tissaphernes in `dossier.md` (Nr. 14) und `sources.json` (`c43`):**
   - Angegeben: `https://www.iranicaonline.org/articles/cirafarnah-elamite/`
   - Befund: Diese URL existiert auf `iranicaonline.org` so nicht („cirafarnah-elamite“ verweist auf eine Fehlkonstruktion aus Artikelstichwort und Elamisch-Vermerk). Der tatsächliche Artikel *«ČIΘRAFARNAH»* von Rüdiger Schmitt liegt unter:
     - https://www.iranicaonline.org/articles/ciothrafarnah/
     - Weitere Bestätigung zu Tissaphernes und den Perserverträgen: https://www.iranicaonline.org/articles/greece-i/

2. **Fehlerhafte/tote URL für Kyros den Jüngeren in `dossier.md` (Nr. 14) und `sources.json` (`c44`):**
   - Angegeben: `https://www.iranicaonline.org/articles/cyrus-younger`
   - Befund: Der korrekte Artikelpfad der *Encyclopædia Iranica* für *«CYRUS vi. Cyrus the Younger»* lautet:
     - https://www.iranicaonline.org/articles/cyrus-vi-younger/
     - Ergänzend zur Datierung unter Dareios II.: https://www.iranicaonline.org/articles/darius-iv/

3. **Fehlende Einzelseiten-URLs (`url: null` in `sources.json` und reine Domainangaben in `dossier.md`):**
   - In `sources.json` haben 16 Claims Quellen mit `"url": null` (`c01`, `c05`, `c09`, `c11`, `c14`, `c16`, `c18`, `c20`, `c22`, `c26`, `c28`, `c30`, `c36`, `c41`, `c46`, `c53`), und `dossier.md` Nr. 12, 13, 17, 18 nennt teilweise nur Domains (`atticinscriptions.com`, `topostext.org`, `brill.com`, `theoi.com`, `britannica.com`, `nih.gov`, `researchgate.net`, `oxfordreference.com`, `redalyc.org`).
   - Mehrere davon konnten über gezielte Suchen auf den entsprechenden Portalen als real bestätigt werden (etwa `IG I³ 71` unter https://www.atticinscriptions.com/inscription/AIO/959, *Hellenica Oxyrhynchia* und Pausanias auf `topostext.org` bzw. `theoi.com`, Papagrigorakis/Shapiro auf `nih.gov`, Paradiso 2004 auf `brill.com`). Für andere summarische Verweise ohne Einzelseiten-URL – etwa `c16` („Cephallenia in the Peloponnesian War“, `topostext.org`) oder `c14` (pauschales „IG I³“ für Lemnos/Imbros) – ließ sich mangels konkreter URL kein bestimmter Einzelartikel verifizieren; die sachlichen Aussagen selbst sind jedoch durch Thukydides belegt:
     - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_2
     - https://www.atticinscriptions.com/inscription/AIO/959

4. **Verweise in `sources.json` auf nicht vorhandene Dateien:**
   - Die Einträge `c49`, `c50` und `c53`–`c58` in `sources.json` nennen unter `used_in` Dateien wie `direction.json`, `pictures.md` und `quellen.md`, die im vorliegenden Verzeichnisbestand nicht enthalten sind und außerhalb der geprüften Dateien liegen.
   - Geprüfte reale Objekte/Inschriften aus `c53`–`c58` (etwa Nike des Paionios, Lavrion, *IG* I³ 127, *IG* II² 6217 / 5222, Met 251812) sind über die angegebenen URLs selbst real erreichbar:
     - https://www.atticinscriptions.com/inscription/AIO/796
     - https://www.theacropolismuseum.gr/en/content/from-5th-century-bc-end-antiquity
     - https://www.metmuseum.org/art/collection/search/251812

5. **Bestätigte aktive URLs:**
   - Alle übrigen explizit angegebenen URLs – Wikisource (Thukydides Buch 1–8, Xenophon Buch 1, 2, 5, Plutarch *Pericles*, *Nicias*, *Alcibiades*, *Lysander*), LacusCurtius (Diodorus Siculus), Attic Inscriptions Online (`IGi3/522`, `AIO/796`, `AIO/959`, `IGII2/6217`, `IGII2/5222`), `iranicaonline.org` (`darius-iv`, `artaxerxes-i`, `dascylium`, `greece-i`), `livius.org` (`peloponnesian-war`, `pissuthnes`), `worldhistory.org`, `britannica.com`, `theacropolismuseum.gr`, `metmuseum.org` (`251812`) und `commons.wikimedia.org` (`Nike_of_Paionios`, `Level_Washery_in_Soureza_Lavrion_Greece`) – entsprechen realen, aktiven Seiten und tragen die zugeordneten Angaben.
   - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_1
   - https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Diodorus_Siculus/home.html

---

## 3. Zweifelhaftes und Ungenauigkeiten

1. **Melos „ohne Kriegsgrund“ (`film.json`, Szene 5, Satz 3):**
   - Text: „416 v. Chr. greift eine Flotte ohne Kriegsgrund die neutrale Insel Melos an und fordert ihre Unterwerfung.“
   - Einordnung: Die Formulierung spiegelt den Melierdialog wider, in dem Athen auf moralische Vorwände verzichtet (Thuk. 5,89). Historisch bleibt jedoch verkürzt, dass Nikias Melos bereits **426 v. Chr.** angegriffen hatte (Thuk. 3,91; laut 5,84,2 ging Melos dadurch in offene Feindschaft über) und Athen die Insel 425 v. Chr. in der Tributveranlagung (*IG* I³ 71) mit 15 Talenten veranschlagt hatte, obwohl sie neutral blieb.
   - Belege:
     - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_5
     - https://www.atticinscriptions.com/inscription/AIO/959

2. **Pauschale Versklavung der Überlebenden von Syrakus (`film.json`, Szene 6, Satz 5):**
   - Text: „Mindestens 7 000 Gefangene kommen in die Steinbrüche; viele sterben dort, die Überlebenden werden versklavt.“
   - Einordnung: Thukydides 7,87,3–4 unterscheidet ausdrücklich: Nach rund 70 Tagen wurden die übrigen Verbündeten verkauft, während die Athener sowie Sizilier und Italioten acht Monate in den Steinbrüchen blieben; laut Plutarch (*Nikias* 29) wurden überlebende Athener später gebrandmarkt und verkauft, während einige durch Flucht oder Freilassung (u. a. durch Rezitation von Euripides-Versen) entkamen. Die pauschale Aussage ist daher grob vereinfacht.
   - Belege:
     - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_7
     - https://en.wikisource.org/wiki/Plutarch%27s_Lives_(Clough)/Nicias

3. **Zeitliche Staffelung von Chios, Rhodos und Euböa (`film.json`, Szene 7, Satz 4):**
   - Text: „412 v. Chr. sagt Sparta ... zu ... Chios, Rhodos und im Jahr darauf auch Euböa fallen von der geschwächten Seemacht ab.“
   - Einordnung: Chios fiel im Sommer 412 v. Chr. ab (Thuk. 8,14), Rhodos jedoch erst im **Winter 412/411 v. Chr.** (Anfang 411 v. Chr. moderner Zählung, Thuk. 8,44) und Euböa im Spätsommer 411 v. Chr. (Thuk. 8,95). Nur nach attisch-thukydideischen Kriegsjahren (412/411 vs. Sommer 411) liegt Euböa „im Jahr darauf“.
   - Belege:
     - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_8
     - https://www.britannica.com/event/Peloponnesian-War

4. **Datierung der Samier-Stele (`story.json`, Fakten, Satz 10):**
   - Text: „Noch nach der Niederlage von 405 v. Chr. verlieh Athen den Samiern dafür auf einer Marmorstele das eigene Bürgerrecht.“
   - Einordnung: Der erste Beschluss zugunsten der Samier fiel **405/404 v. Chr.** (unter Archon Alexias, nach Aigospotamoi); die erhaltene Marmorstele (*IG* I³ 127 / *IG* II² 1, Akropolismuseum Inv. 1333) wurde mit der Bekräftigung durch die restaurierte Demokratie erst **403/402 v. Chr.** (unter Archon Eukleides) aufgestellt. Im Kern zutreffend, zeitlich leicht zusammengezogen.
   - Belege:
     - https://www.atticinscriptions.com/inscription/AIO/796
     - https://www.theacropolismuseum.gr/en/content/from-5th-century-bc-end-antiquity

5. **Explizit als Forschungskontroversen markierte Punkte (`dossier.md`, Streitfragen 1–6):**
   - Kriegsschuld und Reichweite des Megarischen Psephismas (Ste. Croix 1972 vs. Kagan 1969), Historizität des Kalliasfriedens um 449 v. Chr. (Diodor 12,4 vs. Thukydides' Schweigen und Theopomps Kritik am ionischen Alphabet), Erreger der Athener Seuche (Papagrigorakis u. a. 2006 vs. Shapiro u. a. 2006), Glaubwürdigkeit der geheimen Tötung von 2 000 Heloten (Thuk. 4,80; Cartledge vs. Paradiso 2004), Opfer-/Fluchtzahlen für Mytilene (> 1 000) und Dekeleia (> 20 000) sowie die spartanerfreundliche Perspektive Xenophons nach dem Abbruch des Thukydides 411 v. Chr. – all diese Unsicherheiten sind in `dossier.md` korrekt als umstritten ausgewiesen.
   - Belege:
     - https://www.iranicaonline.org/articles/greece-i/
     - https://www.livius.org/sources/about/peloponnesian-war/
     - https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Diodorus_Siculus/home.html

---

## 4. Bestätigtes

1. **Vorgeschichte und Auslöser (478–432 v. Chr.):** Gründung des Delisch-Attischen Seebunds 478/477 v. Chr., Verlegung der Bundeskasse spätestens 454/453 v. Chr. nach Athen, Niederschlagung der Abfälle von Naxos, Thasos, Euböa (446) und Samos (440–439), Dreißigjähriger Frieden 446/445 v. Chr., Konflikte um Epidamnos/Kerkyra/Sybota (435–433), Potidaia (432, einschließlich *epidamiourgoi*, Perdikkas II. und Aristeus mit 1 600 Hopliten und 400 Leichtbewaffneten) sowie Kriegsbeschluss Spartas und des Peloponnesischen Bundes 432 v. Chr.
   - Belege: https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_1 · https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Diodorus_Siculus/home.html

2. **Kriegsbeginn Frühjahr 431 v. Chr. und Bündnislage (`spec.json`, `dossier.md`, `story.json`, `film.json`):** Nächtlicher Überfall von über 300 Thebanern unter den Böotarchen Pythangelos und Diemporos auf Plataiai, Hinrichtung von ca. 180 Gefangenen; Einfall König Archidamos' II. 80 Tage später; Perikles' Aufstellung athenischer Mittel (300 Trieren, 13 000 Feldhopliten, 16 000 Besatzungstruppen, 1 200 Reiter, 1 600 Bogenschützen, ca. 600 Talente jährliche Einkünfte, 6 000 von einst 9 700 Talenten Silberreserve); Ausgangslage von Argos (Dreißigjähriger Frieden 451 v. Chr.), Achaia (außer Pellene neutral), Melos/Thera, Kreta, Thessalien, Epirus, Akarnanien (außer Oiniadai), Zakynthos (Frühjahr 431) und Kephallenia (Sommer 431), Makedonien, Odrysenreich (Sitalkes), Syrakus/Sizilien und Bündnisse Athens mit Rhegion/Leontinoi 433/432 v. Chr.
   - Belege: https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_2 · https://www.britannica.com/event/Peloponnesian-War

3. **Archidamischer Krieg (431–421 v. Chr.):** Kapitulation Potidaias Winter 430/429 v. Chr., Phormions Seesiege bei Rhion/Naupaktos 429 v. Chr., Tod des Perikles Herbst 429 v. Chr., Hinrichtung abgefangener Gesandter um Aristeus 430 v. Chr., Aufstand Mytilenes 428/427 v. Chr. und Hinrichtung von über 1 000 Verantwortlichen (Thuk. 3,50; Diod. 12,55) samt Kleruchenverteilung, Fall Plataiais 427 v. Chr. (mindestens 200 Plataier und 25 Athener hingerichtet, Frauen versklavt), Bürgerkrieg auf Kerkyra 427–425 v. Chr., Demosthenes' Niederlage bei Aigition (426) und Siege bei Olpai/Idomene (426/425), Pylos/Sphakteria 425 v. Chr. (292 Gefangene, darunter 120 Spartiaten; Bronzeschild *IG* I³ 522 im Agora-Museum), Tributerhöhung des Thoudippos (*IG* I³ 71), Thyrea/Ägineten und Kythera 424 v. Chr., Schlacht bei Delion 424 v. Chr. (Pagondas), Fall von Amphipolis 424/423 v. Chr., Tod von Brasidas und Kleon 422 v. Chr., Nikiasfrieden Frühjahr 421 v. Chr. (abgelehnt von Korinth, Böotien, Megara, Elis) sowie die 11 Bezirke / 4 thebanischen Böotarchen des Böotischen Bundes.
   - Belege: https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_3 · https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_4 · https://www.atticinscriptions.com/inscription/IGi3/522 · https://www.atticinscriptions.com/inscription/AIO/959

4. **Brüchiger Frieden, Mantineia, Melos und Sizilien (420–413 v. Chr.):** Vierbund 420 v. Chr. (Athen, Argos, Mantineia, Elis), Sieg Agis' II. bei Mantineia 418 v. Chr., Tötung der Freien von Hysiai 417 v. Chr., Belagerung von Melos 416/415 v. Chr. (Hinrichtung der Männer, Versklavung der Frauen und Kinder, 500 Kolonisten), Hermenfrevel und Flucht des Alkibiades nach Sparta 415 v. Chr., Segestas Hilferuf gegen Selinus, Neutralität von Akragas und Rhegion, Abweisung vor Taras 415 v. Chr. und spätere Hilfe von Thurioi/Metapontion 413 v. Chr., Katane als Stützpunkt, Gylippos' Eingreifen 414 v. Chr., Vernichtung im Großen Hafen und am Assinaros 413 v. Chr. (Hinrichtung von Nikias und Demosthenes, mindestens 7 000 Gefangene in den Steinbrüchen).
   - Belege: https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_5 · https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_6 · https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_7

5. **Dekeleisch-Ionischer Krieg, Kapitulation und Folgen (413–386 v. Chr.):** Befestigung Dekeleias durch Agis II. Frühjahr 413 v. Chr., Flucht von über 20 000 Versklavten und Stillstand in Laureion, Überfall auf Mykalessos durch thrakische Söldner unter Diitrephes 413 v. Chr., Gefangennahme des Amorges in Iasos 412 v. Chr., Chios' große Sklavenbevölkerung und Abfall 412 v. Chr., Synoikismos von Rhodos 408/407 v. Chr., Umsturz der Vierhundert und demokratische Flotte vor Samos 411 v. Chr., Seesiege bei Kynossema (411) und Kyzikos (410), Abbruch des Thukydides 411 v. Chr., Prinz Kyros in Sardes und Finanzierung Lysanders ab 407 v. Chr., Notion und Arginusen 406 v. Chr. (Hinrichtung von sechs Feldherren, Weigerung des Sokrates), Aigospotamoi 405 v. Chr. (Flucht Konons mit acht Trieren und *Paralos*, Hinrichtung gefangener athenischer Bürger – nach Plutarch 3 000 – außer Adeimantos), Tyrannis des Dionysios I. in Syrakus 405 v. Chr., Kapitulation Athens Frühjahr 404 v. Chr. (Korinth und Theben fordern Zerstörung, Schleifung der Langen Mauern/Piräus-Befestigungen, Auslieferung bis auf zwölf Schiffe), Terror der Dreißig (ca. 1 500 Tote nach *Athenaion Politeia* 35,4), Sturz durch Thrasybulos und Amnestie 403 v. Chr., Korinthischer Krieg (395–387/386 v. Chr.) und Königsfrieden 387/386 v. Chr. sowie politische Rechtlosigkeit von Frauen, Metöken und Versklavten in Athen.
   - Belege: https://en.wikisource.org/wiki/Hellenica_(Dakyns)/Book_1 · https://en.wikisource.org/wiki/Hellenica_(Dakyns)/Book_2 · https://en.wikisource.org/wiki/Plutarch%27s_Lives_(Clough)/Lysander · https://www.iranicaonline.org/articles/greece-i/

---

## 5. Kartenfehler und kartographische Unstimmigkeiten (`spec.json`, `film.json`)

1. **Widerspruch bei der Zuordnung von Kyzikos (`spec.json` Z. 416/420 vs. Z. 621):**
   - Die Region `troas` (*Troas und Hellespont*) enthält den Stützpunkt `[27.60, 40.32]` (Ostrand bei Kyzikos) und nennt in ihrer `note` ausdrücklich *„mit Abydos, Lampsakos und Kyzikos“*; die Schlachtmarke `Kyzikos 410` liegt bei `27.88, 40.39`. Gleichzeitig beschreibt die Seegrenze `chersones`–`daskyleion` (Z. 621) die Verbindung als *„Propontis und Bosporus zwischen Byzantion, Kalchedon und Kyzikos“*. Kyzikos kann nicht zugleich zur Region `troas` gehören und in der Grenze `chersones`–`daskyleion` liegen (historisch gehörte Kyzikos geographisch zur Satrapie Hellespontisches Phrygien / Daskyleion, zahlte aber in Athens hellespontischem Tributbezirk).
   - Belege: https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_8 · https://en.wikisource.org/wiki/Hellenica_(Dakyns)/Book_1

2. **Übersprungene Seewege im Ionischen Meer (`spec.json` Z. 593–595):**
   - `syrakus` besitzt eine direkte Seegrenze nach `lakonien` (Z. 593, *„Ionisches Meer: Seeweg peloponnesischer Hilfsschiffe nach Sizilien“*), während `syrakus` keine Seegrenze nach `taras` (oder `messenien`) hat. Historisch fuhren spartanische und korinthische Verbände – etwa Gylippos 414 v. Chr. (Thuk. 6,104) – entlang der Küste über Leukas/Kerkyra nach Taras, Lokroi und weiter nach Sizilien; der direkte Sprung Syrakus–Lakonien unter Auslassung von Taras und Messenien ist kartographisch verzerrt.
   - Belege: https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_6 · https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_7

3. **Ausgeblendete Teilgebiete bei den Startbesetzungen 431 v. Chr. (`spec.json`):**
   - **Naupaktos und Westlokris (`aitolien`, Z. 217 & 557):** Naupaktos (Athens messenischer Flottenstützpunkt am Ausgang des Korinthischen Golfs) liegt geographisch am Küstensaum der als `neutral` geführten Region `aitolien`; die Grenze `phokis`–`aitolien` verläuft über das westliche Lokris (Amphissa), das laut Diodor 12,42,4 auf Spartas Seite stand.
   - **Ägina (`attika`–`argolis`, Z. 604):** Ägina wird nur im Grenzkommentar erwähnt, obwohl die Insel 431 v. Chr. tributpflichtiges Seebundmitglied war, dessen Autonomie Sparta einforderte und deren Bewohner Athen im Sommer 431 v. Chr. vertrieb (Thuk. 2,27).
   - **Chalkidike (`chalkidike`, Z. 305/307):** Die gesamte Halbinsel steht bei Spielbeginn unter Korinth (wegen Potidaia und Olynthos), obwohl Seebundstädte der Halbinsel wie Torone, Mende und Skione erst 424–423 v. Chr. zu Brasidas abfielen (in `design_notes` und `dossier.md` offen erläutert, kartographisch dennoch eine starke Vereinfachung).
   - **Koordinatenprüfung (`features`):** Alle geprüften Stadt-, Schlacht-, Fluss- und Gebirgskoordinaten in `spec.json` (u. a. Athen, Sparta, Korinth, Theben, Delphi, Larissa, Kerkyra, Ambrakia, Aigai, Potidaia, Amphipolis, Byzantion, Milet, Ephesos, Halikarnassos, Sardes, Daskyleion, Kelainai, Aspendos, Knossos, Lindos, Syrakus, Akragas, Rhegion, Taras, Plataiai, Sphakteria, Delion, Mantineia, Kyzikos, Arginusen, Aigospotamoi sowie die acht Flüsse) stimmen mit den historischen Lagen gut überein (bei `Aigospotamoi` mit `40.38° N, 26.55° E` gegenüber der Mündungsregion bei ~`40.35° N, 26.61° E` nur geringe Abweichung; das Regionallabel `daskyleion` bei `28.95, 40.20` liegt östlich der Stadt Daskyleion `28.05, 40.13`, um Bithynien abzudecken).
   - Belege: https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_2 · https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Diodorus_Siculus/home.html

---

## 6. Fehlende Perspektiven

1. **Helotie und innere Gewalt Spartas in `film.json` und `story.json`:**
   Während `dossier.md` und `spec.json` die Unterdrückung der Heloten in Lakonien und Messenien, die geheimen Tötungen von Thukydides 4,80 und die *Neodamodeis* klar benennen, kommen Heloten im Erzählfilm (`film.json`) und in `story.json` überhaupt nicht vor. Im Spiel selbst bleiben damit gerade die Versklavungssysteme auf Seiten Spartas für Spielerinnen und Spieler im Film unsichtbar.
   - Belege: https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_4 · https://www.britannica.com/event/Peloponnesian-War

2. **Perspektive der Seebund-Untertanen und kleinere Bündner in `film.json`:**
   `film.json` konzentriert sich auf die Großmächte sowie Mytilene, Melos, Chios, Rhodos und Euböa; die wirtschaftliche und rechtliche Unterordnung der kleineren Poleis (Tributerhöhung des Thoudippos 425/424 v. Chr. *IG* I³ 71, Landenteignung zugunsten athenischer Kleruchen auf Lesbos und Melos, Niederschlagung von Skione 421 v. Chr.) bleibt im Film weitgehend ausgeblendet.
   - Belege: https://www.atticinscriptions.com/inscription/AIO/959 · https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_5

3. **Frauen, Metöken und Versklavte als handelnde und betroffene Gruppen:**
   `story.json` (Fakt 9) und `dossier.md` weisen zwar zutreffend auf den politischen Ausschluss von Frauen, Metöken und Versklavten hin, und `dossier.md` dokumentiert Versklavungen sowie die Massenflucht aus Attika. Dennoch bleiben Frauen (etwa bei Belagerungen wie Plataiai, im wirtschaftlichen Überleben Athens und Spartas), Metöken (als unverzichtbare Hopliten, Ruderer und Handwerker in Perikles' Kriegsaufgebot) sowie die eigene Perspektive Versklavter – besonders in `film.json` – überwiegend auf Opferzahlen reduziert.
   - Belege: https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_2 · https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_7

4. **Persische Eigeninteressen und sizilisch-karthagischer Kontext in `film.json`:**
   Im Erzählfilm erscheint das Perserreich ab 412/407 v. Chr. fast nur als Geldgeber Spartas; die Sicht der Achämeniden (Wiederherstellung des Tributanspruchs auf die kleinasiatischen Küstenstädte unter Dareios II., der Aufstand des Pissuthnes und seines Sohnes Amorges, die Rolle des Pharnabazos am Hellespont) fehlt ebenso wie der karthagische Vorstoß auf Sizilien (409–405 v. Chr.), der Syrakus' Politik und den Aufstieg Dionysios' I. entscheidend prägte.
   - Belege: https://www.iranicaonline.org/articles/darius-iv/ · https://www.iranicaonline.org/articles/greece-i/ · https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Diodorus_Siculus/home.html

5. **Zivilopfer von Mykalessos und Bürgerkriegsgewalt (*stasis*) in `film.json`:**
   Während `dossier.md` das Massaker von Mykalessos (413 v. Chr., einschließlich der getöteten Schulkinder) und die *stasis* auf Kerkyra (427–425 v. Chr.) präzise darstellt, fehlen beide in `film.json`, wodurch im Film ein wesentlicher Teil der Gewalt gegen Unbewaffnete und der inneren Zerreißproben in den Poleis wegfällt.
   - Belege: https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_7 · https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_3
