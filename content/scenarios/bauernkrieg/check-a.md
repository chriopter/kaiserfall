# Check A: Der Bauernkrieg (`bauernkrieg`)

Unabhängige Prüfung vom 2026-12-16. Geprüft wurden `content/scenarios/bauernkrieg/film/film.json`,
`content/scenarios/bauernkrieg/film/story.json`, `content/scenarios/bauernkrieg/spec.json` und
`content/scenarios/bauernkrieg/dossier.md`. Eine Datei `content/scenarios/bauernkrieg/journey.*` gibt es in
dieser Kopie nicht (gesucht: `.md`, `.json`, `.txt`, `.yaml`). Geändert wurde nur diese Datei.

## Vorgehen und Grenzen

- Ich habe jede Aussage zuerst selbst per Websuche geprüft und erst danach `sources.json` und die
  Quellenliste im Dossier gelesen.
- **Grenze, offen benannt:** Ich hatte keine Shell und kein Werkzeug, um Seiten direkt abzurufen. Die
  Websuche liefert Textauszüge und nur Weiterleitungslinks (`vertexaisearch.cloud.google.com/grounding-api-redirect/…`),
  die nicht dauerhaft gelten. Die Ziel-Domain ist darin bestätigt, der Seitenpfad nicht. Damit ich keine
  URL erfinde, nenne ich bei jedem Beleg **Domain und Seitenthema, wie es die Suche anzeigt**. Die Vorgabe,
  „mindestens zwei URLs, die ich geöffnet habe“, konnte ich so **nicht vollständig erfüllen**. Jeder Befund
  stützt sich auf mindestens zwei voneinander unabhängige Domains. Wikipedia diente nur dazu, andere
  Quellen zu finden, und gilt nirgends als Beleg.
- Wo die Suchauszüge sich widersprechen oder nur eine Quelle tragen, steht der Befund unter
  „Zweifelhaft“.
- **Ersatztexte:** Jeder Fehler bekommt einen deutschen Ersatztext ähnlicher Länge. Ich habe ihn nicht
  eingesetzt.

---

## 1. Fehler (mit Ersatztext)

**F1: Pfeddersheim „links und rechts des Rheins“**. Stelle: `film.json` Szene 6, Satz 3.
Die Haufen, die bei Pfeddersheim am 23./24. Juni 1525 geschlagen wurden, waren die linksrheinischen
Pfälzer Haufen (u. a. der Bockenheimer Haufen). Die rechtsrheinischen Haufen (Bruhrain, Odenwald, Franken)
waren schon vorher gefallen. Belege: schloss-heidelberg.de (Bauernkrieg/Pfeddersheim),
regionalgeschichte.net (Pfeddersheim 1525), pfalzgeschichte.de (Bauernkrieg in der Pfalz).
Ersatz: *„Ende Juni schlagen Kurpfalz und Kurtrier bei Pfeddersheim nahe Worms die großen Pfälzer Haufen
links des Rheins.“*

**F2: „Dietrich Hurlewangen“ als Führer des Seehaufens**. Stellen: `story.json` Seite
`christliche_vereinigung` (`leader`), `spec.json` Seite `christliche_vereinigung` (`leader`), `dossier.md`
„Die Seiten“ und Phase 2.
Der Name lautet **Hurlewagen**. Der Lindauer Junker Dietrich Hurlewagen war Hauptmann des Rappertsweiler
Haufens, eines Teils des Seehaufens. Als „Obrist“ des ganzen Seehaufens nennen die Quellen Hans Jakob
Humpis von Senftenau. Als Verhandlungsführer vor Weingarten tritt Eitelhans Ziegelmüller hervor. Belege:
oberschwaben-portal.de (Hurlewagen; Seehaufen), demokratie-geschichte.de (Rappertsweiler Artikel).
Ersatz `leader`: *„Ulrich Schmid, Dietrich Hurlewagen und Hans Müller von Bulgenbach; Erasmus Gerber im
Elsass“*.
Ersatz Dossier: *„des Seehaufens (Obrist Hans Jakob Humpis, Hauptleute u. a. Dietrich Hurlewagen)“*.

**F3: Luther-Zitat falsch wiedergegeben**. Stelle: `dossier.md` „Entscheidende Momente“.
Im Dossier steht «zu zerschmeißen, würgen, stechen, heimlich und öffentlich». Im Druck von 1525 steht:
„Drum sol hie zuschmeyssen, wurgen und stechen heymlich odder offentlich, wer da kann“. Belege:
luthermuseen.de (Luther und der Bauernkrieg), bavarikon.de (Druck *Wider die mörderischen und
räuberischen Rotten*), literaturportal-bayern.de.
Ersatz: *„die Obrigkeiten auf, es solle «zuschmeißen, würgen und stechen, heimlich oder öffentlich, wer da
kann»“*.

**F4: Lorenz Fries als „Würzburger Kanzler“**. Stelle: `dossier.md` Streitfrage 3.
Fries war 1525 fürstbischöflicher Sekretär. Später wurde er Rat, Leiter der Kanzlei und Archivar, aber nie
Kanzler. Belege: deutsche-biographie.de (Fries, Lorenz), uni-wuerzburg.de (Fries-Projekt), wuerzburgwiki.de.
Ersatz: *„Zeitgenössische Quellen wie der fürstbischöfliche Sekretär Lorenz Fries zeigen Geyer
nüchterner …“*.

**F5: Kurfürst Friedrich als Anführer der Fürstenseite**. Stelle: `story.json` Seite `sachsen_hessen`
(`leader`); abgeschwächt auch in `spec.json`.
Friedrich der Weise war schwer krank. Am 14. April 1525 riet er seinem Bruder Johann zur Zurückhaltung:
„vielleicht hat man den armen Leuten zu solchem Aufruhr Ursache gegeben“. Am 5. Mai 1525 starb er, zehn
Tage vor Frankenhausen. An dem Feldzug war er nicht beteiligt. Belege: saw-leipzig.de (Edition der
Korrespondenz Friedrichs), uni-jena.de, luthermuseen.de (Tod am 5. Mai 1525).
Ersatz `leader`: *„Landgraf Philipp I. von Hessen; Herzog Georg von Sachsen; ab Mai Kurfürst Johann“*.

**F6: „der Bund ist isoliert“**. Stelle: `film.json` Szene 5, Satz 4. Der Satz ist irreführend.
In derselben Szene steht „Bund“ sonst für den Schwäbischen Bund. Der aber war Ende Mai 1525 Sieger und
nicht isoliert. Gemeint sind offenbar die Haufen am Oberrhein zwischen Lothringen und dem Bundesheer.
Belege für die Lage: freiburgs-geschichte.de / kirchzarten.de (Freiburg am 24. Mai 1525),
gerda-henkel-stiftung.de / blb-karlsruhe.de (Lothringens Zug im Elsass).
Ersatz: *„Rechts des Rheins zwingt Hans Müller noch Ende Mai das habsburgische Freiburg zur Übergabe,
doch zwischen den siegreichen Heeren stehen die Haufen allein.“*

---

## 2. Erfundene, unbelegte oder nicht auffindbare Quellen

- **`sources.json` c01–c54: Alle `url` stehen auf `null`.** Die Titel klingen wie konkrete Seiten,
  z. B. „Stadtarchiv Memmingen: Sebastian Lotzer, Christoph Schappeler und die Zwölf Artikel“,
  „Bundesarchiv: Der Bauernkrieg 1524/25“ oder „Thüringer Staatskanzlei: 500 Jahre Bauernkrieg in
  Thüringen“. Zusammen mit dem jeweiligen `says` sind sie nicht nachprüfbar. Laut eigenem `method`-Feld hat
  die frühere Bearbeitung keine Seite geöffnet. Die `says`-Texte sind also Zusammenfassungen von Seiten, die
  niemand gesehen hat. Bewertung: **unbelegt**, nicht „confirmed“.
- **In meinen Suchen nie als Treffer aufgetaucht** (deshalb nicht bestätigt; „tot“ kann ich ohne Abruf
  nicht feststellen): bundesarchiv.de (c01), alsace.eu (c17, c19), hvoberachern.de (c20),
  stadt-weingarten.de (c13), freunde-mainfranken.de (c34), isgv.de und kulturforum.info (c46),
  frankenbund.de (c32, c33), uni-mainz.de (c26), uni-freiburg.de (c18), worms.de (c38), archiv-bruneck.it
  (c47), thueringen.de (c42), recensio.net (c54), cambridge.org und bayern.de (c45), dhm.de/LeMO (c01, c02,
  c27, c37, c52), britannica.com (c02, c24).
- **Falsche Quellenart:** Gemeinde-Websites (stadt-weingarten.de, boeblingen.de, schladming.at,
  lauda-koenigshofen.de) und Länderportale (steiermark.at, tirol.gv.at) stehen als `archive`. Sie sind
  Websites von Kommunen und Ländern, keine Archive. Ebenso steht das Oberschwaben-Portal als `scholarly`.
- **Quellen, die nicht unabhängig voneinander sind:** Mehrere Einträge stützen sich doppelt auf dasselbe
  Werk. Horst Carls *Schwäbischer Bund* steht in c10, c15 und c36 jeweils als „zweite“ Quelle, die NDB in
  c19 und c60 als beide Belege. Das erfüllt die Vorgabe „zwei voneinander unabhängige Quellen“ nicht.
- **c55–c61 haben URLs.** Ich konnte sie nicht öffnen. Bei c56 (`gnd118585533`, Müntzer) und c60
  (`gnd136429289`, Gerber) ist die GND-Nummer ungeprüft.
- `dossier.md` Quellen 1–44: Es fehlen Seitenpfade. Die Quellen sind wie in `sources.json` nur auf
  Domain-Ebene angegeben.

---

## 3. Zweifelhaft (prüfen oder vorsichtiger formulieren)

**Z1: Fulda „fällt“ schon am 16. April**. Stellen: `story.json` `situation`, `spec.json`
Region `fulda`, `dossier.md` Phase 2.
Die Quellen setzen den Aufstand in Fulda in die **Osterwoche**. Den Koadjutor Johann von Henneberg setzte
man erst um den 18. April unter Druck. Belege: vhghessen.de, hessen.de (LAGIS), st-martin-fulda.de.
Vorschlag: *„… in der Osterwoche erheben sich auch Fulda und Hersfeld“*.

**Z2: Philipp von Hessen sammelt sein Aufgebot „am 16. April“**. Stelle: `spec.json` Region
`hessen`. vhghessen.de sagt nur: „nach den Osterfeiertagen“; widdershausen.de nennt kein Datum. Der Tag
ist nicht gesichert.

**Z3: Erfurt „am 28. April“**. Stellen: `spec.json` Region `westthueringen`, `dossier.md`.
Die Suchauszüge widersprechen sich (Ende April; teils „23./24. April“). Belege:
politische-bildung-thueringen.de, 500-jahre-bauernkrieg.de. Vorschlag: *„Ende April“*.

**Z4: Joachimsthal „rund 3 000 Knappen“**. Stellen: `story.json` facts[7], `spec.json` Region
`boehmen`, `dossier.md`.
Für den 20. Mai 1525 nennen Quellen zum Teil über 10 000 Versammelte; 3 000 ist nur eine Schätzung unter
mehreren. Eine Bergordnung kam erst im Juli 1525. Belege: geo-leo.de, geschichtsverein-lichtenstein.de,
palfi.cz. Ersatz: *„Im böhmischen Sankt Joachimsthal erhoben sich im Mai 1525 Tausende Silberbergknappen
und erreichten weitgehend unblutig einen Vergleich.“*

**Z5: Schladming „der größte Feldsieg der Aufständischen“**. Stellen: `story.json` facts[8],
`dossier.md` Phase 4.
Die Belege sagen „einer der wenigen größeren militärischen Erfolge“. Belege: steiermark.at, ennstalwiki.at,
schladming.at. Ersatz: *„Bei Schladming im Ennstal gelang Knappen und Bauern am 3. Juli 1525 einer der
wenigen Feldsiege: Sie nahmen den steirischen Landeshauptmann gefangen.“*

**Z6: Nach Schladming „rund dreißig“ Gefangene hingerichtet**. Stelle: `dossier.md` „Gewalt“.
Die Quellen bestätigen Hinrichtungen nach einem Bauerngericht. Die Zahl schwankt; ennstalwiki.at betont
sogar eine eher maßvolle Behandlung der adligen Gefangenen. Belege: steiermark.at, ennstalwiki.at.
Vorschlag: *„… ließen Aufständische gefangene Söldner hinrichten; die Zahl ist nicht gesichert.“*

**Z7: Michael Gruber „Bergwerksverweser“**. ennstalwiki.at schreibt „vermutlich“ und
„Bergwerksverweser/Gewerke“. Die Herkunft aus Bramberg ist ebenfalls nur vermutet. Vorschlag: „vermutlich“
ergänzen.

**Z8: Kitzingen „am 9. Juni“**. Den Juni 1525 und 58 bis 62 Geblendete bestätigen
archiv-elkb.de, visit-kitzingen.de und hdbg.eu. Für den genauen Tag habe ich keinen Beleg gefunden.

**Z9: Mitglieder des Schwäbischen Bundes**. Stellen: `dossier.md`, `spec.json`.
Dass die Kurpfalz und Pfalz-Neuburg in der 5. Einungsperiode beitraten, ist belegt (vr-elibrary.de).
„Seit 1523“ fand ich nicht unabhängig bestätigt. Salzburgs Beitritt „Ende 1525“ trägt nur eine einzige
Quelle. **Hessen als Mitglied 1525** konnte ich nicht bestätigen; die Suchauszüge widersprechen sich. Das
trägt aber das Bündnis `ally: 2` und die Aussage in „Bündnisse als Teams“ („Ferdinand und Philipp gehörten
1525 zugleich dem Bund an“). Diese Aussage braucht einen Beleg aus Horst Carl (2000), sonst sollte sie
weichen.

**Z10: Baden „erst nach Ostern“**. Stellen: `spec.json` Region `baden_speyer`, `dossier.md`.
Für den Bruhrain stimmt das: Bruchsal fiel Ende April. Laut blb-karlsruhe.de zog aber ein badischer Haufen
(Durlach) schon vor Ostern vor den Markgrafen und löste sich nach Ostern auf. Vorschlag: *„… im Bruhrain
erst Ende April, in Baden nach einem kurzen Aufzug um Ostern“*.

**Z11: „In Wittenberg hat Martin Luther erst zur Mäßigung gemahnt“**. Stelle: `film.json`
Szene 4, Satz 1.
Die *Ermahnung zum Frieden* entstand im April 1525 zum Teil während Luthers Reise nach Eisleben. Die
Kampfschrift folgte nach seiner Reise durch Thüringen. Belege: bavarikon.de, digitale-sammlungen.de,
luthermuseen.de. Ersatz: *„Martin Luther hat im April erst zur Mäßigung gemahnt; nach Weinsberg ruft er
die Fürsten auf, die Aufständischen ohne Erbarmen niederzuschlagen.“*

**Z12: Wer die Zwölf Artikel schrieb**. Stelle: `film.json` Szene 2, Satz 1.
Lotzer als Redaktor ist breit belegt, Schappelers Anteil heißt in den Quellen „mögliche Mitwirkung“.
Belege: memmingen.de, bavarikon.de. Vorschlag: *„… wohl unter Mitwirkung des Predigers Christoph
Schappeler“*.

**Z13: Leipheim „über tausend“ Tote**. Die Quellen nennen 1 000 bis 4 000. Als Untergrenze ist die
Angabe vertretbar, die Zahl bleibt aber unsicher. Belege: bavarikon.de, leipheim.de.

**Z14: „die Fürstenheere verloren nur wenige Hundert Mann“**. Stelle: `film.json` Szene 8,
Satz 0. Dafür habe ich keinen Beleg gefunden. Für einzelne Schlachten belegt sind etwa 40 Tote bei
Böblingen und wenige bei Frankenhausen. Vorschlag: *„… die Fürstenheere verloren nur einen Bruchteil
davon.“*

**Z15: Gesamtzahl der Toten**. Stellen: `story.json` facts[10], `dossier.md` Streitfrage 2.
Die Zahl von 70 000 bis 75 000 geht auf Günther Franz (1933) zurück. Er rechnete aus Chroniken, Schlacht-
und Strafberichten hoch. „Grobe Chronikschätzungen“ verkürzt das. Belege: badw.de, sehepunkte.de
(Schwerhoff-Rezension). Ersatz: *„Amtliche Verlustlisten gab es 1525 nicht. Die oft genannte Zahl von
70 000 bis 100 000 Toten beruht auf Hochrechnungen aus Chroniken.“* Franz war NSDAP-, SA- und SS-Mitglied
und arbeitete für den SD (uni-saarland.de). Eine zweite Quelle außer Wikipedia fand ich dafür nicht.

**Z16: „Im Frühjahr 1525 erhebt sich das halbe Reich“**. Stelle: `story.json`
`briefing.facts[0]`. Das ist zugespitzt: Norddeutschland, Bayern und die Oberpfalz blieben weitgehend
ruhig. Ersatz: *„Juni 1524: Bauern bei Stühlingen verweigern Frondienste. Im Frühjahr 1525 erheben sich
weite Teile Süd- und Mitteldeutschlands.“*

**Z17: „Ewiger Rat mit Pfeiffer und Müntzer“**. Stelle: `spec.json` Region `muehlhausen`.
Müntzer und Pfeiffer gehörten dem Ewigen Rat nicht an. Der alte Rat wurde am 16. März abgesetzt, der Ewige
Rat am 17. März gewählt. Belege: bauernkriege.de, mhl-museen.de. Ersatz: *„… seit dem 17. März 1525 unter
dem «Ewigen Rat», geprägt von den Predigern Pfeiffer und Müntzer …“*.

**Z18: Der „Schwarze Haufen“ als reiner Mythos**. Stellen: `story.json` facts[6], `dossier.md`
Streitfrage 3.
Belegt sind die Verklärung durch Zimmermann (1841), Hauptmann (1896) und das Lied um 1920 sowie dessen
Vereinnahmung im NS-Staat und in der DDR (sonntagsblatt.de, boeckler.de, literaturportal-bayern.de). Ob es
1525 einen Verband dieses Namens gab, beurteilen die Quellen unterschiedlich. Mythisch ist sicher die
Vorstellung einer schwarz gekleideten Elitetruppe. Vorschlag: *„Das Bild einer schwarz gekleideten
Elitetruppe um Florian Geyer entstand erst im 19. und 20. Jahrhundert.“*

**Z19: Erasmus Gerber als Anführer am Stichtag**. Gerber trat am 13. April in Dorlisheim auf, gewählt
wurde er erst am **18. April**. Belege: deutsche-biographie.de, wikisource.org (ADB). Als Führer am
16. April ist er also leicht vorgezogen.

**Z20: Nicht selbst geprüft** (weder bestätigt noch widerlegt; Belege nachreichen):
- das Gefecht bei Wurzach am 14. April;
- die Kredite Fuggers an den Bund;
- der Reichsreformentwurf von Hipler und Weigandt;
- der Machtverlust des Neunstädtebunds;
- die Kapitulationen der Hegauer am Hohentwiel; den Hilzinger Vertrag vom 25. Juli 1525 nennt
  baarverein.de, nur diese eine Quelle;
- dass Hans Sippel am 11. Mai 1525 in Eisenach hingerichtet wurde (nur Wikipedia gefunden);
- der „Verrechtlichung“-Satz zum Reichskammergericht (Blickles These);
- die Politik Bayerns und der Oberpfalz 1525.

---

## 4. Bestätigt (je mindestens zwei unabhängige Domains)

| Aussage (Stelle) | Belege |
|---|---|
| Stühlingen im Juni 1524; Hans Müller früher Landsknecht; Bund mit Waldshut und Hubmaier im Herbst 1524 (film 1, spec, dossier) | deutsche-biographie.de; hansmuellerbulgenbach.de; zlv.lu |
| Joß Fritz 1502/1513/1517; Armer Konrad und Tübinger Vertrag 1514 ohne die Bauern (dossier) | landesarchiv-bw.de; blb-karlsruhe.de |
| Herzog Ulrich scheitert im März 1525 vor Stuttgart, nachdem seine Schweizer abberufen werden (dossier) | wlb-stuttgart.de; 500-jahre-bauernkrieg.de |
| Christliche Vereinigung am 7. März 1525 in der Kramerzunftstube, über 50 Abgesandte dreier Haufen (film 2, dossier) | memmingen.de; hv-memmingen.de; orte-der-demokratie.bayern |
| Erstdruck bei Ramminger in Augsburg, ab 19. März von Ulm vertrieben; 25 Drucke in zwei Monaten, etwa 25 000 Stück (story facts[0], film 2) | historisches-lexikon-bayerns.de; bavarikon.de; deutsche-digitale-bibliothek.de |
| Tauberhaufen: Rothenburger Landwehr erhebt sich am 23. März 1525 (film 2, spec) | mgh-bibliothek.de; museumsverein-erfatal.de |
| Mühlhausen: Rat am 16. März abgesetzt, Ewiger Rat am 17. März; weiße Regenbogenfahne mit „Verbum domini maneat in aeternum“ (film 2, dossier) | mhl-museen.de; uni-paderborn.de; bauernkriege.de |
| Leipheim am 4. April 1525; Wehe am 5. April hingerichtet; 1994 Massengrab mit 26 Skeletten, bisher das einzige (film 3, story facts[2]) | bauernkriegsmuseen.de; leipheim.de; welt.de (Presse) |
| Bamberg erhebt sich am 11. April 1525 (spec, dossier) | geschichte-bamberg.de; fraenkischertag.de; historisches-lexikon-bayerns.de |
| Weinsberg am 16. April 1525, Helfenstein durch die Spieße getrieben, 16 Adlige namentlich belegt (film 3, dossier) | weinsberg.de; wlb-stuttgart.de; blb-karlsruhe.de |
| Weingartener Vertrag am 17. April geschlossen, am 22. April besiegelt (film 3, spec, dossier) | oberschwaben-portal.de; bavarikon.de |
| Feuerbacher auf dem Wunnenstein am 16./17. April gewählt; Stuttgart am 25. April; vor Böblingen abgesetzt; Flucht in die Schweiz (film 5, spec, dossier) | deutsche-biographie.de; swp.de |
| Werrahaufen: Sippel am 19. April 1525 gewählt (story, spec) | museum-badsalzungen.de; widdershausen.de |
| Frankenhausen erhebt sich am 29. April (dossier) | politische-bildung-thueringen.de; bad-frankenhausen.de |
| Sundgauer Haufen unter Heinrich Wetzel ab Ende April; Ensisheim als vorderösterreichischer Regierungssitz (spec, dossier) | alsace-histoire.org; deutsche-revolution.de |
| Gerber: Dorlisheim am 13. April, am 17. Mai in Zabern gehängt; Lupstein am 16., Zabern am 17., Scherwiller am 20. Mai; Chroniken nennen 16 000–18 000 Tote (film 5, dossier) | deutsche-biographie.de; gerda-henkel-stiftung.de; blb-karlsruhe.de |
| Hersfeld/Fulda unterworfen, Frauenberg am 3. Mai 1525 (film 4, dossier) | vhghessen.de; hessen.de; fuldaradweg.net |
| Ostheim am 7. Mai; Deininger Haufen löst sich am 12. April auf (spec) | donau-ries-aktuell.de; deutsche-biographie.de |
| Böblingen am 12. Mai, mindestens 3 000 tote Bauern, etwa 40 Tote beim Bund (film 5, dossier) | boeblingen.de; zeitsprung-gaertringen.de; welt.de |
| Müntzer erreicht mit rund 300 Mann am 11. Mai Frankenhausen (film 4) | gerechtigkeyt1525.de; muehlhausen.de |
| Frankenhausen am 15. Mai, 5 000–6 000 Tote, Lichterscheinung (Halo) als Zeichen gedeutet; Müntzer am 27. Mai vor Mühlhausen hingerichtet (film 4, story facts[3]) | regionalmuseum-bfh.de; uni-paderborn.de; schlossmuseum-sondershausen.de |
| Rohrbach am 21. Mai bei Neckargartach lebendig verbrannt (dossier) | staatsanzeiger.de; kloster-maulbronn.de; akhkn.de |
| Freiburg kapituliert am 24. Mai 1525 (film 5, spec) | freiburgs-geschichte.de; kirchzarten.de; deutsche-biographie.de |
| Renchener Vertrag vom 25. Mai 1525, Straßburg vermittelt (spec, dossier) | renchen.de; blb-karlsruhe.de |
| Götz als Hauptmann ab etwa 24. April, befristet auf vier Wochen; Amorbacher Erklärung am 4. Mai (dossier) | bavarikon.de; lautseit1525.de; heilbronn.de |
| Königshofen an der Tauber am 2. Juni; Ingolstadt/Sulzdorf am 4. Juni; Würzburg am 8. Juni; Pfalz und Trier im Bundesheer (film 6, dossier) | lauda-koenigshofen.de; wuerzburgwiki.de; bavarikon.de |
| Geyer in der Nacht zum 10. Juni im Gramschatzer Wald getötet (dossier) | deutsche-biographie.de; wuerzburgwiki.de |
| Riemenschneider auf dem Marienberg gefoltert; die gebrochenen Hände sind eine Legende des 19. Jahrhunderts (film 6, story facts[5]) | literaturportal-bayern.de; wuerzburgerleben.de |
| Kitzingen: 58 bis 62 Bürger im Juni 1525 geblendet (film 6) | archiv-elkb.de; visit-kitzingen.de; hdbg.eu |
| Memmingen am 9. Juni vom Bund besetzt; Lotzer und Schappeler fliehen nach St. Gallen (spec, dossier) | memmingen.de; orte-der-demokratie.bayern |
| Allgäu im Juli 1525 unterworfen (Leubas/Kohlenberg); „Knopf von Leubas“ 1526 bei Bregenz hingerichtet (spec, dossier) | deutsche-biographie.de; kempten-museum.de; bauernhaus-museum.de |
| Pfeddersheim am 23./24. Juni 1525 (film 6, ohne „rechts des Rheins“) | schloss-heidelberg.de; regionalgeschichte.net; pfalzgeschichte.de |
| Brixen: Paßler am 9. Mai befreit, Gaismair am 13. Mai gewählt (film 7, spec) | deutsche-biographie.de; salto.bz; storiaeregione.eu |
| Innsbrucker Landtag Juni/Juli 1525; Gaismair im August verhaftet, Flucht am 7. Oktober; Landesordnung Anfang 1526; Radstadt bis 2. Juli 1526, dann nach Venedig; 1532 in Padua ermordet (film 7, dossier) | evang-museum.at; deutsche-biographie.de; tirol.gv.at |
| Salzburg: Gastein am 24. Mai, Hohensalzburg eingeschlossen, Vertrag vom 31. August 1525 (film 7, dossier) | historisches-lexikon-bayerns.de; gastein-im-bild.info; drehpunktkultur.at |
| Schladming am 3. Juli 1525, Gruber, Dietrichstein gefangen; Salm zerstört die Stadt Ende September/Oktober, Stadtrecht erst 1925 zurück (film 7, dossier) | steiermark.at; ennstalwiki.at; kleinezeitung.at; schladming.at |
| Luthers zwei Schriften (April/Mai 1525) (film 4, spec) | luthermuseen.de; bavarikon.de; digitale-sammlungen.de |
| Friedrich der Weise stirbt am 5. Mai 1525; Erbverbrüderung 1373, erneuert 1520 (dossier) | luthermuseen.de; qucosa.de; vr-elibrary.de |
| Nürnberger Religionsgespräch im März 1525 (spec) | evangelisch.de; bavarikon.de |
| Dürers Bauernsäule in der *Underweysung der messung*, 1525 (story facts[9]) | staatsgalerie.de; germanhistorydocs.org |

---

## 5. Kartenfehler (`spec.json`)

Alle Koordinaten von Städten, Festungen und Schlachten liegen richtig (stichprobenweise gegen bekannte
Ortslagen geprüft, z. B. Leipheim 10,22/48,45, Königshofen an der Tauber 9,73/49,55, Scherwiller
7,42/48,29). Fehler stecken in der Zuordnung:

1. **Schladming liegt in der Steiermark, nicht im Erzstift Salzburg.** Die Schlacht „Schladming 1525“
   fällt in die Region `salzburg` („Erzstift Salzburg und Ennstal“, `neutral`). Das obersteirische Ennstal
   gehörte aber zum habsburgischen Herzogtum Steiermark; Dietrichstein war *steirischer* Landeshauptmann
   (steiermark.at, ennstalwiki.at). Vorschlag: Notiz anpassen (*„Erzstift Salzburg und angrenzendes
   steirisches Ennstal“*) und klarstellen, dass das Ennstal habsburgisch war.
2. **Oberpfalz `neutral`, Kurpfalz `schwaebischer_bund`.** Die Oberpfalz war Nebenland der Kurpfalz unter
   einem pfalzgräflichen Statthalter. Wenn Ludwig V. als Bundesstand führt, ist „neutral“ widersprüchlich.
   Die Notiz zählt außerdem Pfalz-Neuburg mit, das laut vr-elibrary.de selbst Bundesmitglied war.
3. **Erfurt in „Weimar und Wartburg“ (`sachsen_hessen`).** Erfurt stand unter kurmainzischer Landesherrschaft
   und war keine ernestinische Stadt. Die Notiz sollte das sagen.
4. **„Mühlhausen und Eichsfeld“ am Stichtag bei den Aufständischen.** Das Eichsfeld gehörte zu Kurmainz
   und wurde erst Ende April erfasst. Am 16. April stand nur Mühlhausen. Nicht selbst belegt, zu prüfen.
5. **„Stift Fulda und Hersfeld“ am Stichtag bei den Aufständischen.** Siehe Z1: Der Aufstand begann in der
   Osterwoche, den Werrahaufen gab es erst ab 19. April. Am 16. April ist das grenzwertig.
6. **„Nordtirol und Vorarlberg“ mit Punkt bei Innsbruck (11,35 °O).** Vorarlberg liegt westlich des
   Allgäus am Alpenrhein. Die Grenznotiz `allgaeu`–`ostschweiz` („Alpenrhein und Vorarlberg“) ordnet es
   zugleich dem Allgäu-Übergang zu. Das ist in sich widersprüchlich.
7. **Fulda und Hersfeld bei den „Thüringer Haufen“.** Das ist eine Spielvereinfachung, die das Dossier
   nennen sollte. Die Fuldaer Aufständischen beriefen sich auf eigene Artikel und Forderungen, nicht auf
   Müntzer.
8. **Unterelsass am Stichtag mit Gerber als Führer**: siehe Z19. Den Besitz der Region selbst stützt der
   Aufbruch am 13. April.

---

## 6. Fehlende Perspektiven

- **Jüdische Gemeinden:** Im Elsass gerieten jüdische Familien 1525 in Gefahr. Josel von Rosheim verhandelte
  mit den Bauernführern und erreichte Schutzzusagen. Das fehlt völlig. Belege: hdbg.eu,
  deutsche-biographie.de (Josel von Rosheim), germanhistorydocs.org, bpb.de.
- **Vorgeschichte von Weinsberg:** Helfenstein hatte zuvor durchziehende Bauern verfolgen und töten lassen
  (weinsberg.de, olnhausen500.de). Das erklärt nichts weg, gehört aber zur nüchternen Darstellung der Tat.
- **Opfer in Klöstern:** Mönche, Nonnen und Konvente kommen nur pauschal vor („Hunderte Klöster“). Ein
  Beispiel: Die Propstei Neuenberg bei Fulda wurde so verwüstet, dass der Konvent erlosch
  (st-martin-fulda.de). Klöster und Konvente haben eigene Chroniken hinterlassen (Murers Chronik ist nur
  als Bild erwähnt).
- **Städte unter Zwang:** Freiburg musste 3 000 Gulden zahlen und der Vereinigung beitreten
  (informationsmittel-fuer-bibliotheken.de, freiburgs-geschichte.de). Rothenburg schloss sich im Mai unter
  Druck an (heli-r.de, mgh-bibliothek.de). Die Bevölkerung zwischen den Fronten fehlt.
- **Hinrichtungen auf Seiten der Aufständischen** werden genannt, die Hinrichtungen danach nur für
  Prominente. Weitere Fälle: Hans Müller von Bulgenbach (August 1525), Friedrich Wurm in Heidelberg (Juli
  1525), die Vertragsbrüche in Ensisheim (Juni 1525) (deutsche-biographie.de, blb-karlsruhe.de,
  alsace-histoire.org).
- **Unruhen auf eidgenössischem Gebiet** (Ittinger Sturm 1524, Bauernunruhen in Zürich und Bern 1525) stehen
  nur in der Quellenliste. Text und Karte zeigen die Eidgenossenschaft als ruhig.
- **Hessen nach dem Sieg:** Philipp machte Fulda und Hersfeld von sich abhängig (vhghessen.de, hessen.de).
  Diese Folge für die Machtverhältnisse fehlt.
- **Frauen:** Über Margarete Renner hinaus fehlen die Frauen im Lager, die Witwen nach den Strafgeldern und
  die Nonnen.
