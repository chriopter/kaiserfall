# Prüfung B und Abgleich: Hannibals Krieg (`mittelmeer`)

Zweitprüfung und Quellenabgleich vom 16. Dezember 2026. Geprüft wurden `content/scenarios/mittelmeer/film/film.json`, `content/scenarios/mittelmeer/film/story.json`, `content/scenarios/mittelmeer/spec.json` und `content/scenarios/mittelmeer/dossier.md`, anschließend abgeglichen mit `content/scenarios/mittelmeer/check-a.md` und `content/scenarios/mittelmeer/sources.json` (`check.md` existiert nicht). Geändert wurden ausschließlich diese Datei und `content/scenarios/mittelmeer/sources.json`.

---

## Benötigte Korrekturen

`film.json`, `story.json`, `spec.json` und `dossier.md` wurden gemäß Aufgabenstellung **nicht** verändert. Alle erforderlichen Änderungen im Wortlaut:

### 1. `content/scenarios/mittelmeer/film/story.json`

- **`briefing.situation` (Fehler F1 — Syrakus und Kelten 218 v. Chr.):**
  - **Alt:** `"Frühjahr 218 v. Chr.: Hannibal steht mit seinem Heer in Neukarthago, Rom hat den Krieg erklärt. Rom beherrscht Italien und die Inseln; Kelten, Makedonien, Syrakus und die Numider warten ab, wem das Glück sich zuneigt."`
  - **Neu:** `"Frühjahr 218 v. Chr.: Hannibal steht mit seinem Heer in Neukarthago, Rom hat den Krieg erklärt. Rom beherrscht Italien und die Inseln, Syrakus hält zu ihm. Die Kelten haben Hannibal Hilfe zugesagt; Makedonien und die Numider warten ab."`
- **`briefing.sides` (`rom`, Feld `line`) (Z5 — übertriebene „unerschöpfliche Reserven“; Beachtung der 50-Zeichen-Grenze in `tests/story_check.mjs`):**
  - **Alt:** `"Republik mit unerschöpflichen Reserven"`
  - **Neu:** `"Republik mit großen Reserven an Wehrfähigen"` (43 Zeichen; Prüfung A schlug 58 Zeichen vor, was `line.length <= 50` in `tests/story_check.mjs` verletzen würde.)
- **`closing` (Fehler F3 — „Hispanien und die Inseln“ im Frieden von 201 v. Chr.):**
  - **Alt:** `"202 v. Chr. siegte Scipio bei Zama, vor allem dank der römischen und numidischen Reiterei. Im Jahr darauf nahm Karthago den Frieden an: Es verlor Hispanien und die Inseln, behielt nur zehn Kriegsschiffe, zahlte fünfzig Jahre lang Silber und durfte ohne Roms Zustimmung keinen Krieg mehr führen. Hannibal starb im Exil. 146 v. Chr. zerstörte Rom Karthago."`
  - **Neu:** `"202 v. Chr. siegte Scipio bei Zama, vor allem dank der römischen und numidischen Reiterei. Im Jahr darauf nahm Karthago den Frieden an: Es gab Hispanien endgültig auf, behielt nur zehn Kriegsschiffe, zahlte fünfzig Jahre lang Silber und durfte ohne Roms Zustimmung keinen Krieg mehr führen. Hannibal starb im Exil. 146 v. Chr. zerstörte Rom Karthago und versklavte die Überlebenden."`

### 2. `content/scenarios/mittelmeer/film/film.json`

*(Hinweis: Änderungen an `film.json` erfordern anschließend `python3 tools/build_story.py` und eine Neuaufnahme der geänderten Szenen via `tools/narrate.sh`.)*

- **Szene 2, Satz 1 (Z1 — Alter Hannibals 221 v. Chr.):**
  - **Alt:** `"221 v. Chr. ruft das Heer in Hispanien den 26-jährigen Hannibal zum Feldherrn aus."`
  - **Neu:** `"221 v. Chr. ruft das Heer in Hispanien den etwa 25-jährigen Hannibal zum Feldherrn aus."`
- **Szene 4, Satz 3 (Z6 — römischer Kalender „August“ 216 v. Chr.):**
  - **Alt:** `"Im August 216 v. Chr. umfasst er bei Cannae ein viel größeres Heer und vernichtet es."`
  - **Neu:** `"Im Sommer 216 v. Chr. umfasst er bei Cannae ein viel größeres Heer und vernichtet es."`
- **Szene 6, Satz 3 (Abschnitt 6, Punkt 1 — Auslassung von Scipios Massaker in Neukarthago 209 v. Chr., Polybios 10,15 und 10,17):**
  - **Alt:** `"209 v. Chr. erobert der junge Publius Cornelius Scipio Neukarthago, den wichtigsten Stützpunkt Karthagos in Hispanien."`
  - **Neu:** `"209 v. Chr. erstürmt der junge Publius Cornelius Scipio Neukarthago und lässt zur Abschreckung Bewohner töten; zweitausend Handwerker werden Staatssklaven."` (154 Zeichen, unter dem Limit von 180 Zeichen)

### 3. `content/scenarios/mittelmeer/spec.json`

- **Region `westsizilien`, `note` (Z4 — Provinzstatus erst 227 v. Chr.):**
  - **Alt:** `"Römische Provinz seit 241 v. Chr. mit dem Flottenstützpunkt Lilybaeum gegenüber von Karthago."`
  - **Neu:** `"Seit 241 v. Chr. römisch, ab 227 von einem Prätor verwaltet; Flottenstützpunkt Lilybaeum gegenüber von Karthago."`
- **Region `lusitanien`, `note` (Z7 — keine Belege für „beide Seiten“):**
  - **Alt:** `"Unabhängige Stämme am Atlantik; stellten Söldner für beide Seiten."`
  - **Neu:** `"Unabhängige Stämme im Westen der Iberischen Halbinsel; Krieger dienten als Söldner auf karthagischer Seite."`
- **Region `balearen`, `note` (K2 — nur Ebusus war punisch):**
  - **Alt:** `"Karthagischer Stützpunkt Ebusus und Heimat der berühmten Schleuderer."`
  - **Neu:** `"Ebusus (Ibiza) war punisch, Mallorca und Menorca nicht; von dort kamen die berühmten Schleuderer."`
- **Grenze `syrakus`–`bruttium`, `note` (K1 — Messana war römisch verbündet):**
  - **Alt:** `"Straße von Messina"`
  - **Neu:** `"Straße von Messina (Messana selbst war mit Rom verbündet, nicht Teil des Reiches von Syrakus)"` *(Hinweis: Die Kante bleibt nur zur Wahrung der Spieltopologie; historisch führt die Straße zwischen `westsizilien` und `bruttium`.)*
- **Region `massylier`, `note` (K3 — Cirta 203 v. Chr. Residenz des Syphax):**
  - **Alt:** `"Ostnumidien unter König Gala; sein Sohn Massinissa kämpfte erst für Karthago, dann für Rom."`
  - **Neu:** `"Ostnumidien unter König Gala; sein Sohn Massinissa kämpfte erst für Karthago, dann für Rom. Cirta war 203 v. Chr. Königsstadt des Syphax, danach Massinissas."`
- **Region `massalia`, `note` (K4 — Lage östlich der Rhônemündung):**
  - **Alt:** `"Griechische Handelsstadt und treuer Verbündeter Roms; Flottenstützpunkt an der Rhônemündung."`
  - **Neu:** `"Griechische Handelsstadt östlich der Rhônemündung und treuer Verbündeter Roms; Flottenstützpunkt."`
- **Region `byzacium`, `note` und Region `karthago`, `note` (K5 — Zama lag nicht in Byzacium):**
  - **Alt (`byzacium`):** `"Kornland mit Hadrumetum; im Hinterland lag das Schlachtfeld von Zama, 202 v. Chr."`
  - **Neu (`byzacium`):** `"Kornland mit der Hafenstadt Hadrumetum."`
  - **Alt (`karthago`):** `"Die Hauptstadt mit ihrem Hafen und dem fruchtbaren Hinterland bis Utica."`
  - **Neu (`karthago`):** `"Die Hauptstadt mit ihrem Hafen und dem fruchtbaren Hinterland bis Utica; fünf Tagesmärsche westlich lag Zama (202 v. Chr.)."`

### 4. `content/scenarios/mittelmeer/dossier.md`

- **Abschnitt „Vorgeschichte“, Absatz 2 (Z1):**
  - **Alt:** `"das Heer rief den 26-jährigen Hannibal zum Befehlshaber aus"`
  - **Neu:** `"das Heer rief den etwa 25-jährigen Hannibal zum Befehlshaber aus"`
- **Abschnitt „Vorgeschichte“, Absatz 2 (Quellenverweis Sagunt):**
  - **Alt:** `"Sie fiel nach etwa acht Monaten [10]."`
  - **Neu:** `"Sie fiel nach etwa acht Monaten [1][4]."`
- **Abschnitt „Die Seiten und ihre Ziele“, Numider (Z2):**
  - **Alt:** `"Nach Galas Tod 206 v. Chr. tauschten beide die Seite: Galas Sohn Massinissa ging zu Rom über, Syphax zu Karthago [15][16]."`
  - **Neu:** `"Nach Galas Tod (um 207 v. Chr.) ging Massinissa 206 zu Rom über; Syphax wechselte um 205/204 v. Chr. zu Karthago [15][16]."`
- **Abschnitt „Die Seiten und ihre Ziele“, Kelten (Z3):**
  - **Alt:** `"rund 14 000 schlossen sich nach dem ersten Reitergefecht Hannibal an [10]."`
  - **Neu:** `"nach dem Reitergefecht am Ticinus liefen 2 000 keltische Fußsoldaten und 200 Reiter aus dem römischen Lager zu ihm über; weitere folgten [1][4]."`
- **Abschnitt „Gewalt gegen die Bevölkerung“ (Abschnitt 6 — Scipio in Neukarthago ergänzen):**
  - **Alt:** `"In Sagunt ließ Hannibal nach Livius alle erwachsenen Männer töten; die Gefangenen wurden den Soldaten überlassen, die Beute verkauft [4]. In Syrakus gab Marcellus Stadtteile zur Plünderung frei [7]."`
  - **Neu:** `"In Sagunt ließ Hannibal nach Livius alle erwachsenen Männer töten; die Gefangenen wurden den Soldaten überlassen, die Beute verkauft [1][4]. In Syrakus gab Marcellus Stadtteile zur Plünderung frei [7]. Bei der Erstürmung Neukarthagos (209 v. Chr.) befahl Scipio nach Polybios, alle Angetroffenen zur Abschreckung zu töten; rund 2 000 Handwerker wurden zu römischen Staatssklaven gemacht."` *(Polybios 10,15 und 10,17 im Quellenverzeichnis ergänzen; ebenso Optionalhinweis zu Lokroi 205 v. Chr., Livius 29,8–9 und Diodor 27,4, sowie Menschenopfern auf dem Forum Boarium 216 v. Chr., Livius 22,57.)*
- **Abschnitt „Wie er endete“ (F3):**
  - **Alt:** `"Hispanien und die Inseln blieben römisch [12]."`
  - **Neu:** `"Hispanien wurde endgültig abgetreten; Sizilien (241) sowie Sardinien und Korsika (238/237) gehörten bereits zu Rom [3][12]."`
- **Abschnitt „Was unter Historikern umstritten ist“, Punkt 2 (F2 — Rhône-Zahl vs. Ankunft):**
  - **Alt:** `"Moderne Darstellungen geben für die Ankunft teils höhere Zahlen (so Lendering: 38 000 und 8 000 [10]); das Dossier folgt Polybios."`
  - **Neu:** `"38 000 Fußsoldaten und über 8 000 Reiter nennt Polybios für den Aufbruch von der Rhône; in den Alpen verlor Hannibal etwa die Hälfte [1]. Das Dossier folgt Polybios’ Ankunftszahl."`
- **Abschnitt „Was unter Historikern umstritten ist“, Punkt 7 (Quellenlage — Silenos und Sosylos):**
  - **Alt:** `"Karthagische Berichte sind verloren. Alles, was wir wissen, stammt von Polybios (einem Griechen im Umkreis der Scipionen) und von Livius (einem römischen Autor zweihundert Jahre später)."`
  - **Neu:** `"Karthagische Berichte sind verloren, ebenso die Schriften der griechischen Historiker Silenos und Sosylos, die Hannibal im Feld begleiteten (bezeugt bei Nepos, Hannibal 13). Alles Erhaltene stammt von Polybios (einem Griechen im Umkreis der Scipionen), Livius (einem römischen Autor zweihundert Jahre später) und späteren Autoren."`
- **Abschnitt „Quellen“ (Wikipedia `[13]`, `[14]` ersetzen, Z8 absichern):**
  - **Alt:** `[13] Wikipedia (Hannibal's crossing of the Alps)` und `[14] Wikipedia (Battle of Zama, Treaty of Phoenice)`
  - **Neu:** Ersetzen durch W. C. Mahaney u. a., *Archaeometry* 58 (2016) sowie M. und S. Kuhle, *Archaeometry* (Kritik); für Zama und Phoinike Livius 30,29 (`Book_30`) und Livius 29,12 (`Book_29`); für die Verluste bei Cannae (Punkt 3) J. F. Lazenby, *Hannibal’s War* (1978), bzw. A. Goldsworthy, *Cannae* (2001).

---

## Vorgehen und Grenzen

1. **Unabhängige Erstprüfung (Check B):** Vor dem Öffnen von `content/scenarios/mittelmeer/check-a.md` und des Hauptteils von `sources.json` wurden die zwanzig historisch und spieltechnisch tragenden Aussagen aus `film.json`, `story.json`, `spec.json` und `dossier.md` selbständig im Web gegen Primärquellen und Fachliteratur geprüft.
2. **Quellenabgleich:** Danach wurden `check-a.md` und `sources.json` vollständig gelesen, jeder Befund (`F1–F3`, `Z1–Z9`, `K1–K5`, Abschnitte 2, 4, 6, 7) sowie alle Einträge `c01–c58` (plus ergänzte Aussagen `c59–c63`) an den Quellen überprüft und Widersprüche oder schwache Belege aufgelöst.
3. **Werkzeuggrenzen und URL-Regel:** Es stand keine Shell und kein Browser zur Verfügung, sondern nur eine Websuche und Dateizugriff. Wo eine Suchanfrage nur eine Weiterleitungs-URL lieferte, ist eine exakte Seiten-URL nur dann übernommen worden, wenn sie bereits wörtlich in den geprüften Projektdateien (`web/static/story/quellen.md`, `web/static/story/pictures.json`, `dossier.md`, `check-a.md`) vorlag und die Suche Domain und Inhalt der betreffenden Stelle bestätigte; andernfalls steht die bestätigte Domain und in `sources.json` `"url": null`. Keine URL, Zahl oder Stelle wurde aus dem Gedächtnis ergänzt.
4. **Wikipedia-Bereinigung:** Alle in `sources.json` von Prüfung A verbliebenen Wikipedia-Einträge (`c29`, `c36`, `c42`, `c44`, `c47`, `c48`, `c53`, `c57`) wurden durch überprüfte Primär-, Fach-, Enzyklopädie- oder Museumsquellen ersetzt.

Verwendete Haupt-URLs (durch Suche und Projektdateien bestätigt):
- Polybios (Übers. Paton, LacusCurtius / Univ. Chicago): `https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Polybius/1*.html`, `.../3*.html`, `.../7*.html`, `.../10*.html`, `.../15*.html` (Bücher 2, 8, 9, 11, 18 bestätigt auf Domain `uchicago.edu` und `topostext.org`).
- Livius (Übers. Roberts, Wikisource): `https://en.wikisource.org/wiki/From_the_Founding_of_the_City/Book_21` bis `Book_30` und `Book_39`.
- Jona Lendering, Livius.org: `https://www.livius.org/articles/person/hannibal-3-barca/`, `https://www.livius.org/articles/person/hannibal-3-barca/hannibal-in-the-alps/`, `https://www.livius.org/articles/person/syphax/`.
- Mark Cartwright, World History Encyclopedia: `https://www.worldhistory.org/Second_Punic_War/`.
- Tate: `https://www.tate.org.uk/art/work/N00490`; Bildrechte-Nachweise: `web/static/story/pictures.json`.

---

## Unabhängige Prüfung der zwanzig wichtigsten Aussagen (vor Lektüre von `check-a.md`)

Check B wählte vor der Einsicht in `check-a.md` die zwanzig zentralen Aussagen über Kriegsausbruch, Ausgangslage, Feldzüge, Verluste, Kartenfakten und Nachgeschichte aus und fand dabei eigenständig:

1. **Ausgangslage Frühjahr 218 v. Chr. (`story.json`, `briefing.situation`):** Falsch für Syrakus und die Kelten. Hieron II. war 218 v. Chr. aktiver Verbündeter Roms (Livius 21,49–51; Polybios 1,16), die Boier und Insubrer hatten Hannibal bereits Hilfe zugesagt und erhoben sich 218 gegen Placentia und Cremona (Polybios 3,34 und 3,40; Livius 21,25).
2. **Hannibals Alter 221 v. Chr. (`film.json` 2,1; `dossier.md`):** Unbelegt als „26-jährig“. Polybios 15,19 führt auf 25 oder 26 Jahre, Cornelius Nepos (*Hannibal* 3,2) nennt *minor quinque et viginti annis natus*.
3. **„Unerschöpfliche Reserven“ Roms (`story.json` Seite `rom`):** Übertrieben. Nach Cannae herrschte ein akuter Mangel an Freigeborenen (*penuria ingenuorum*), sodass Rom 8 000 Sklaven (*volones*) kaufte und bewaffnete (Livius 22,57).
4. **Frieden 201 v. Chr.: „Hispanien und die Inseln“ (`story.json` `closing`; `dossier.md`):** Irreführend. Sizilien ging 241 v. Chr., Sardinien/Korsika 238/237 v. Chr. verloren (Polybios 1,88). Polybios 15,18 nennt 201 v. Chr. Hispanien, nicht „die Inseln“ (nur die Vorbedingungen 203 in Livius 30,16 forderten den Abzug von Inseln zwischen Italien und Afrika).
5. **Straße von Messina als Grenze `syrakus`–`bruttium` (`spec.json`):** Kartenfehler. Messana war seit 264 v. Chr. mit Rom verbündet (Polybios 1,10–11); Hierons Reich lag im Südosten Siziliens.
6. **Balearen (`spec.json`, Halter `karthago`):** Vereinfachung. Ebusus war punisch, Mallorca und Menorca waren unabhängige talayotische Inseln, deren Bewohner als Söldner kämpften (Livius 28,37; 28,46).
7. **Westsizilien „Provinz seit 241 v. Chr.“ (`spec.json`):** Unpräzise. 241 gewonnen, aber erst 227 v. Chr. durch Verdopplung der Prätorenzahl (Livius *Periochae* 20) als regelmäßige Provinz organisiert.
8. **Cirta in `massylier` (`spec.json`):** 203 v. Chr. war Cirta Hauptstadt des Syphax (Masaesylier), wie Livius 30,12 belegt; erst danach fiel es an Massinissa.
9. **Lusitanier „für beide Seiten“ (`spec.json`):** Nicht belegt. Polybios 3 und Livius 21+ bezeugen Lusitanier im karthagischen Dienst; für einen Dienst auf römischer Seite im Zweiten Punischen Krieg fehlt ein Beleg.
10. **Scipios Massaker in Neukarthago 209 v. Chr. (`film.json` 6,3; `dossier.md`):** Ausgelassen. Polybios 10,15 bezeugt den Befehl zur Tötung aller Angetroffenen als römische Abschreckungspraxis.
11. **Numidischer Seitenwechsel (`dossier.md`):** Nicht gleichzeitig 206 v. Chr.; Gala starb um 207, Massinissa wechselte 206, Syphax erst 205/204 zu Karthago.
12. **Bestätigte Hauptpunkte:** Verlust von Sizilien (241) und Sardinien/Korsika (238/237), Ebrovertrag (um 226) und Ermordung Hasdrubals (221), achtmonatige Belagerung Sagunts, 37 Elefanten auf Flößen über die Rhône, fünfzehn Tage Alpen / fünf Monate Marsch / ungeklärte Passfrage, Ankunftszahlen der Bronzetafel (12 000 + 8 000 + höchstens 6 000) und Livius’ Spanne (26 000 bis 120 000), Trebia (Dez. 218), Trasimenischer See (217, Flaminius), Cannae (216, rund 80 000 gegen rund 50 000; 48 200 vs. 70 000 Gefallene), Bündnis mit Philipp V. (215, setzt fortbestehendes Rom voraus), Fall von Syrakus (212, Archimedes), Capua (211), Tarent (213/212 verraten, 209 zurückerobert), Niederlage der älteren Scipionen (211), Metaurus (207, Hasdrubals Tod), Ilipa (206), Zama (202, Reiterei entscheidet, Ort unsicher), Frieden 201 (10 Trieren, 10 000 Talente in 50 Jahren, Kriegsverbot), Hannibals Sufetenamt (196), Tod im Exil (~183), Zerstörung Karthagos (146, Versklavung der Überlebenden), Illyrien (seit 229) und Aitolischer Bund (212/211).

---

## Abgleich und Klärung jedes Punktes (`check-a.md` und `sources.json`)

### 1. Fehler in `check-a.md` (`F1–F3`)

| Punkt | Wer hatte recht? | Begründung und Quellenabgleich |
|---|---|---|
| **F1** (`story.json` `briefing.situation`: Syrakus und Kelten warten ab) | **Beide einig (Check A und Check B)** | Hieron II. stand 218 v. Chr. fest zu Rom, traf Sempronius in Lilybaeum mit seiner Flotte und versprach Getreide und Kleidung (Livius 21,49–51, `Book_21`; Bündnis seit 263 in Polybios 1,16, `1*.html`). Die Kelten sagten Hannibal vorab Hilfe zu und die Boier erhoben sich 218 gegen Placentia und Cremona (Polybios 3,34 und 3,40, `3*.html`; Livius 21,25, `Book_21`). Ersatztext von Check A ist sachlich zutreffend. |
| **F2** (`dossier.md`: Lendering nenne 38 000 und 8 000 für Ankunft) | **Check A bestätigt (und im Detail überprüft)** | Eine gezielte Abfrage auf `livius.org` (`hannibal-3-barca`) bestätigt: Lendering schreibt tatsächlich, 38 000 Fußsoldaten und 8 000 Reiter hätten nach den Alpen den Po bei Turin erreicht. Polybios 3,60 (`3*.html`) gibt diese Zahlen jedoch ausdrücklich für den **Aufbruch von der Rhône** an und bemerkt, Hannibal habe in den Alpen etwa die Hälfte verloren. Das Dossier hat diesen Fehler Lenderings fälschlich als „moderne Schätzung für die Ankunft“ übernommen. |
| **F3** (`story.json` `closing`, `dossier.md`: „Hispanien und die Inseln“) | **Beide einig (Check A und Check B)** | Sizilien fiel 241 v. Chr., Sardinien/Korsika 238/237 v. Chr. an Rom (Polybios 1,88, `1*.html`; Livius *Periochae* 20). Der Frieden von 201 v. Chr. (Polybios 15,18, `15*.html`; Livius 30,37, `Book_30`) betraf den Verzicht auf Hispanien (nur die Vorbedingungen 203 in Livius 30,16 nannten den Abzug von Inseln zwischen Italien und Afrika). |

### 2. Quellenprüfung (`check-a.md` Abschnitt 2)

- **Beide einig**, dass alle im Dossier genannten Adressen existieren, **aber** Check B musste in `sources.json` scharf eingreifen: Check A hatte trotz der eigenen Regel Wikipedia in **acht Einträgen** von `sources.json` als Quelle belassen (`c29`, `c36`, `c42`, `c44`, `c47`, `c48`, `c53`, `c57`) und zudem mehrere Aussagen als `"confirmed"` markiert, die nur auf **einem einzigen antiken Autor** oder zwei Ausgaben derselben Stelle beruhten (`c09`, `c11`, `c13`, `c16`, `c37`, `c46`, `c56`). Das wurde in `sources.json` vollständig bereinigt (siehe Tabelle unten).
- **Lendering-Artikel (`Massinissa`):** Nicht nur fehlte die geprüfte Adresse; wegen der nachgewiesenen Fehler bei Lendering (`38 000`, `14 000`) darf `livius.org` bei Streitfragen nicht ohne Abgleich mit Polybios/Livius genutzt werden.

### 3. Zweifelhafte Punkte (`check-a.md` Abschnitt 3, `Z1–Z9`)

| Punkt | Wer hatte recht? | Begründung und Quellenabgleich |
|---|---|---|
| **Z1** (`film.json` 2,1; `dossier.md`: „26-jährigen Hannibal“) | **Beide einig (Check A und Check B)** | Polybios 15,19 (`15*.html`) impliziert bei Rückkehr 202 („über 45“) und Abreise 237 (mit 9 Jahren) ein Alter von 25 oder 26 im Jahr 221; Cornelius Nepos (*Hannibal* 3,2, `gottwein.de`) schreibt wörtlich *minor quinque et viginti annis natus*. „Etwa 25-jährig“ ist korrekt. |
| **Z2** (`dossier.md`: Numider-Seitenwechsel 206 v. Chr.) | **Beide einig (Check A bestätigt)** | Nach `livius.org` (`syphax`) und `worldhistory.org` starb Gala um 207 v. Chr.; Massinissa wechselte 206 zu Rom, Syphax erst um 205/204 zu Karthago (Heirat mit Sophonisba). |
| **Z3** (`dossier.md`: „rund 14 000“ Kelten nach Ticinus) | **Beide einig (Check A präzisiert durch Livius 21,48)** | Die Zahl 14 000 stammt von `livius.org` (`hannibal-3-barca`). Sowohl Polybios 3,67 (`3*.html`) als auch Livius 21,48 (`Book_21`) geben übereinstimmend **2 000 Fußsoldaten und 200 Reiter** an, die nach dem Ticinus aus dem römischen Lager überliefen. Keine antike Quelle belegt 14 000. |
| **Z4** (`spec.json` `westsizilien`: Provinz seit 241) | **Beide einig (abgesichert durch Livius *Periochae* 20)** | 241 v. Chr. abgetreten, 227 v. Chr. Einrichtung der regelmäßigen Provinzverwaltung mit Erhöhung der Prätorenzahl von zwei auf vier (Livius *Periochae* 20, `livius.org`; `corvinus.nl`; `brill.com`). Wikipedia aus `c42` entfernt. |
| **Z5** (`story.json` `rom`: „unerschöpfliche Reserven“) | **Beide einig; Check B korrigiert Check A beim Ersatztext und bei Polybios 2,24** | Die Reserven waren riesig, aber nicht unerschöpflich: Polybios 2,24 (`uchicago.edu`, `cambridge.org`) beziffert das 225 v. Chr. gemeldete Potenzial Roms und seiner Bundesgenossen auf **über 700 000 Fußsoldaten und knapp 70 000 Reiter**; dennoch zwang der Mangel an Freigeborenen nach Cannae zum Ankauf von 8 000 Sklaven (*volones*, Livius 22,57, `Book_22`; `oapen.org`). **Wichtige Korrektur an Check A:** Check As Ersatzsatz `"Republik mit großen Reserven an Bürgern und Bundesgenossen"` hat 58 Zeichen und überschreitet das Limit von `line.length <= 50` in `tests/story_check.mjs`! Check B schlägt daher `"Republik mit großen Reserven an Wehrfähigen"` (43 Zeichen) vor. |
| **Z6** (`film.json` 4,3: „Im August 216 v. Chr.“) | **Beide einig** | Aulus Gellius (*Noctes Atticae* 5,17, `topostext.org`) überliefert den 2. August (nach vorjulianischem römischen Kalender). Da dieser Kalender damals gegenüber dem Sonnenjahr verschoben war (für den Trasimenischen See, römisch 21. Juni nach Ovid *Fasti* 6,765, wird oft April angenommen), ist „Im Sommer 216 v. Chr.“ in `film.json` sicherer. |
| **Z7** (`spec.json` `lusitanien`: „Söldner für beide Seiten“) | **Teilweise Korrektur an Check A** | Check A schrieb, außer Silius Italicus sei keine Stelle bei Polybios oder Livius gefunden worden, und schlug „am Krieg kaum beteiligt“ vor. Check B fand dagegen sehr wohl Belege bei Polybios (Buch 3) und Livius (Buch 21 ff.) für **lusitanische Krieger und Plänkler (*caetra*) im karthagischen Heer**, jedoch **keinen Beleg für einen Dienst auf römischer Seite** während 218–201 v. Chr. (nach 206 wurden sie vielmehr zu Gegnern Roms). Daher ist „für beide Seiten“ falsch; präziser Ersatz: „Unabhängige Stämme im Westen der Iberischen Halbinsel; Krieger dienten als Söldner auf karthagischer Seite.“ |
| **Z8** (`dossier.md` Cannae: „neuere Forschung neigt niedrigerer Zahl zu“) | **Check A bestätigt und abgesichert** | Polybios 3,117 (`3*.html`) gibt ~70 000 Tote, Livius 22,49 (`Book_22`) 45 500 Fußsoldaten und 2 700 Reiter (~48 200 Tote). In der neueren Forschung weist u. a. J. F. Lazenby (*Hannibal’s War*, 1978) auf Rechenlücken bei Polybios hin und interpretiert 70 000 als Gesamtverlust (Tote und Gefangene), während A. Goldsworthy (*Cannae*, 2001) die Größenordnung zwischen ~48 000 und >50 000 diskutiert. |
| **Z9** (`story.json` `facts` 2: Bronzetafel und Ankunftszahl) | **Check A bestätigt** | Polybios 3,33 beschreibt die Tafel für die Aufstellungen in Hispanien/Afrika; in 3,56 (`3*.html`) verweist er jedoch wörtlich auf dieselbe Inschrift am Kap Lakinion auch für die Ankunftszahlen in Italien (12 000 Libyer, 8 000 Iberer, höchstens 6 000 Reiter). Bestätigt mit dieser leichten Unschärfe. |

### 4. Kartenfehler (`check-a.md` Abschnitt 5, `K1–K5`)

| Punkt | Wer hatte recht? | Begründung und Quellenabgleich |
|---|---|---|
| **K1** (`syrakus`–`bruttium`: Straße von Messina) | **Beide einig (Check A und Check B)** | Messana war seit 264 v. Chr. römisch verbündet (Polybios 1,10–11, `1*.html`); Hierons Königreich lag im Südosten Siziliens (Polybios 1,16). Korrekter Hinweis in der `note` von `spec.json` nötig, um die Spielregeln nicht zu ändern. |
| **K2** (`balearen`: Halter Karthago) | **Beide einig; Check B liefert besseren Primärbeleg** | Ebusus (Ibiza, Pityusen) war punisch, Mallorca und Menorca nicht. Zudem belegt **Livius 28,37** (`topostext.org`, `loebclassics.com`), dass 206 v. Chr. selbst Ebusus Mago die Tore verschloss und Mallorca ihn mit Schleudern abwehrte, bevor er um 2 000 Schleuderer rekrutierte und auf Menorca überwinterte (Livius 28,46, `Book_28`). |
| **K3** (`Cirta` im Gebiet `massylier`) | **Beide einig** | Nach Livius 30,12 (`Book_30`) war Cirta 203 v. Chr. Königsstadt des Syphax (Masaesylier); erst danach wurde sie Massinissas Hauptstadt. Hinweis im `spec.json` ergänzt die Vereinfachung sauber. |
| **K4** (`massalia`: „an der Rhônemündung“) | **Check A bestätigt** | Massalia liegt rund 40 km östlich der Rhônemündung (Strabon 4,1,7–8, `topostext.org`, trennt die Stadt durch die Crau von den Mündungen; auch in `spec.json` selbst liegt Massalia bei 5,37° O, die Rhône bei 4,8° O). Als `c59` in `sources.json` ergänzt. |
| **K5** (`byzacium`: „im Hinterland lag Zama“) | **Check A bestätigt** | Nach Polybios 15,5/15,14 (`15*.html`) und Livius 30,29 (`Book_30`) landete Hannibal bei Hadrumetum (in Byzacium) und marschierte dann **fünf Tagesmärsche westwärts ins Landesinnere** nach Zama bzw. Naraggara nahe Numidien. Zama liegt nicht im Hinterland von Byzacium. Als `c60` in `sources.json` ergänzt. |

### 5. Fehlende Perspektiven und offene Punkte (`check-a.md` Abschnitte 6 und 7)

| Punkt | Ergebnis der Klärung in Check B |
|---|---|
| **Neukarthago 209 v. Chr. (Massaker Scipios)** | **Beide einig:** Polybios 10,15 (`10*.html`) bezeugt den Tötungsbefehl als römische Abschreckungspraxis; 10,17 die Versklavung von ca. 2 000 Handwerkern als Staatssklaven. Muss in `film.json` und `dossier.md` ergänzt werden. |
| **Menschenopfer Forum Boarium 216 v. Chr.** | **Bestätigt:** Livius 22,57 (`Book_22`); `philipharland.com`. Als `c54` (`written`) dokumentiert. |
| **Versklavte als Soldaten (*volones*)** | **Bestätigt:** Livius 22,57 (`Book_22`); 24,16 (`Book_24`); `oapen.org`. In `c41` verankert. |
| **Gefangene von Cannae (1 200 in Achaia 194 v. Chr.)** | **Bestätigt:** Livius 22,58–61 (`Book_22`) und 34,50 (`loebclassics.com`). Bleibt Einzelautor-Vermerk in `c56`. |
| **Lokroi 205 v. Chr. (Pleminius-Affäre)** | **Abgesichert:** Neben Livius 29,8–9 und 16–22 (`Book_29`) nun auch unabhängig belegt durch **Diodor 27,4** (`uchicago.edu`), **Appian, *Hannibalica* 55** (`topostext.org`) und **Valerius Maximus 1,1,21** (`topostext.org`). Wikipedia in `c57` entfernt. |
| **Silberminen bei Neukarthago** | **Bestätigt mit Zeitgrenze:** Strabon 3,2,10 nach Polybios (`uchicago.edu`) nennt 40 000 Arbeiter für ca. 150 v. Chr. (römische Zeit), nicht für die Barkiden. |
| **Aitolischer Vertrag 212/211 (Menschenbeute)** | **Bestätigt:** Inschrift von Thyrrheion IG IX 1² 2, 241 (`unive.it`, `columbia.edu`) und Livius 26,24 (`Book_26`). In `c43` dokumentiert; Wikipedia zum Frieden von Phoinike (205) durch **Livius 29,12** (`Book_29`, `loebclassics.com`) ersetzt. |
| **Kroton 203 v. Chr.** | **Bestätigt als zweifelhaft:** Livius 30,20 (`Book_30`) und Diodor 27,9 gegenüber Polybios’ Schweigen; bleibt `disputed` (`c58`). |
| **Silenos und Sosylos (Abschnitt 6.9 / 7)** | **Erstmals geprüft (`c61`):** Cornelius Nepos (*Hannibal* 13, `topostext.org`, `loebclassics.com`) bestätigt Silenos und den Lakedaimonier Sosylos (Hannibals Griechischlehrer) als Augenzeugen in Hannibals Lager; Diodor und Polybios 3 bezeugen Sosylos’ siebenbändige Hannibal-Geschichte (`attalus.org`, `oxfordreference.com`). |
| **Polybios 2,24 Manpower (Abschnitt 7)** | **Erstmals geprüft:** Über 700 000 Fußsoldaten und 70 000 Reiter im Jahr 225 v. Chr. (`uchicago.edu`, `yorku.ca`, `cambridge.org`), oben bei Z5 integriert. |
| **Tarent-Datum 213/212 v. Chr. (Abschnitt 7)** | **Erstmals geprüft:** Livius 25,8–11 (`Book_25`) vermerkt selbst die Unsicherheit in der Annalistik zwischen Ende 213 und Anfang 212 (Winter 213/212 v. Chr.); Polybios 8,24–34 (`uchicago.edu`) schildert den nächtlichen Verrat. Beide Schreibweisen („213/212“ im Dossier, „212“ im Spec) sind vertretbar. |

### 6. Bereinigungen in `sources.json` (Überblick)

- **Von unzureichenden Einzelautoren auf zwei unabhängige Quellen angehoben:** `c01` (+ Livius *Periochae* 20), `c09` (+ Polybios 3,41), `c11` (+ Livius 21,38), `c16` (+ Livius 21,25 und Plutarch *Marcellus*), `c18` (+ Livius 21,54–56), `c19` (+ Polybios 3,82–84), `c20` (+ Livius 22,44–49 und Gellius 5,17), `c21` (+ Lazenby/Goldsworthy), `c37` (+ Livius 30,37), `c46` (+ Polybios 3,33), `c57` (+ Diodor 27,4 und Valerius Maximus 1,1,21).
- **Alle Wikipedia-Verweise entfernt:** `c29` (+ Appian *Iberica* 16), `c36` (+ Livius 30,29 und Britannica), `c42` (+ Livius *Periochae* 20 und `brill.com`), `c44` (+ Polybios 2,11, Appian *Illyrica* 7, Polybios 18,11), `c47` (+ Polybios 3 / Livius 21+ gegen „beide Seiten“), `c48` (+ Livius 28,37), `c53` (+ `web/static/story/pictures.json`), `c57` (+ Diodor 27,4 / Valerius Maximus 1,1,21), `c43`-Notiz (+ Livius 29,12).
- **Neu aufgenommen:** `c59` (Massalia, K4), `c60` (Byzacium/Zama, K5), `c61` (Silenos/Sosylos), `c62` (Gnaeus Scipio in Emporion 218 v. Chr., Polybios 3,76 & Livius 21,60), `c63` (Fabius Maximus’ Hinhalte-Strategie, Polybios 3,89 & Livius 22,12).
