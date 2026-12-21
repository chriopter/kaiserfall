# Check A: «Der Untergang Assyriens» (`mesopotamien`)

Unabhängige Faktenprüfung, Stand 2026-12-16. Geprüft wurden
`content/scenarios/mesopotamien/film/film.json`, `content/scenarios/mesopotamien/film/story.json`,
`content/scenarios/mesopotamien/spec.json` und `content/scenarios/mesopotamien/dossier.md`.
Eine Datei `journey.*` gibt es in dieser Kopie nicht (gesucht: `.md`, `.json`, `.jsonl`, `.txt`, `.yaml`),
ebenso wenig `sources.json` oder eine frühere `check-a.md`. Diese Prüfung beginnt also von vorn.
Außer dieser Datei wurde nichts geändert; `sources.json` wurde nicht angelegt, weil der Auftrag
für Check A Änderungen an anderen Dateien ausschließt. Die Belegliste unten lässt sich dorthin übertragen.

## Methode und Grenzen

> [!IMPORTANT]
> In dieser Umgebung gab es weder Shell noch Browser, nur eine Websuche. Sie liefert zu jeder Anfrage
> eine Zusammenfassung der gefundenen Seiten und Weiterleitungslinks mit dem Domainnamen. Seiten
> «öffnen» hieß hier: die Seite gezielt über ihre Domain und ihren Titel suchen und den Inhalt lesen,
> den die Suche zurückgibt. Die genannten URLs sind (a) Adressen aus dem Dossier, deren Seite die
> Suche auf dieser Domain mit passendem Inhalt gefunden hat, oder (b) Adressen, die das Suchwerkzeug
> ausdrücklich nannte; diese sind mit «(Adresse laut Suche)» markiert. Wörtliche Zitate wurden nur
> übernommen, wenn die Suche sie wörtlich wiedergab. Wo nur eine Adresse gesichert ist, steht das dabei.

Jede Behauptung wurde zuerst ohne die angegebenen Quellen gesucht (Chroniktext, Museen, Fachliteratur),
danach wurden die Quellen des Dossiers einzeln geprüft.

Kurzzeichen für häufig genutzte Quellen:

- **ABC 2**: Chronik der frühen Jahre Nabopolassars (BM 25127), Livius.org nach Grayson/Glassner:
  https://www.livius.org/sources/content/mesopotamian-chronicles-content/abc-2-early-years-of-nabopolassar/
- **ABC 3**: Chronik vom Fall Ninives (BM 21901), Livius.org:
  https://www.livius.org/sources/content/mesopotamian-chronicles-content/abc-3-fall-of-nineveh-chronicle/
- **ABC 5**: Jerusalem-Chronik, Livius.org:
  https://www.livius.org/sources/content/mesopotamian-chronicles-content/abc-5-jerusalem-chronicle/
- **BM**: British Museum, Objekt 1896,0409.6 (Adresse laut Suche):
  https://www.britishmuseum.org/collection/object/W_1896-0409-6
- **IrM**: Encyclopædia Iranica, «Media»: https://www.iranicaonline.org/articles/media/
- **IrMa**: Encyclopædia Iranica, «Mannea» (Adresse laut Suche): https://www.iranicaonline.org/articles/mannea
- **RINAP5**: Novotny/Jeffers, RINAP 5/1 (2018): https://build-oracc.museum.upenn.edu/rinap/downloads/Novotny_Jeffers_RINAP_5_1.pdf
  und Spiegel der LMU München (Adresse laut Suche): https://epub.ub.uni-muenchen.de/59090/1/Novotny_Jeffers_RINAP_5_1.pdf

Die ABC-Seiten bei Livius sind eine Sekundärwiedergabe der wissenschaftlichen Ausgaben (Grayson 1975,
Glassner 2004). Wo nur Livius und davon abgeleitete Seiten vorliegen, ist das keine zweite unabhängige
Quelle; das ist jeweils vermerkt.

---

## 1. Fehler (mit Ersatztext)

### F1 Bildunterschrift «palaeste» schreibt das Bild dem falschen Mann zu
- **Stelle:** `film.json`, `pictures.palaeste`
- **Steht da:** «Die Paläste am Tigris, wie der Ausgräber Layard sie sich 1853 vorstellte»
- **Befund:** Das bekannte Blatt «The Palaces at Nimroud Restored» (Tafel 1 in Layards
  *A Second Series of the Monuments of Nineveh*, London 1853) hat der Architekt **James Fergusson** entworfen,
  nicht Layard. Es zeigt Nimrud (Kalach), nicht Ninive. Falls ein anderes Bild verwendet wird, gilt der
  Befund nicht; eine Bildliste mit Herkunft gibt es in dieser Kopie nicht.
- **Belege:** NYPL Digital Collections (Adresse laut Suche):
  https://digitalcollections.nypl.org/items/510d47e2-9063-a3d9-e040-e00a18064a99 ·
  Wikimedia Commons (Adresse laut Suche): https://commons.wikimedia.org/wiki/File:The_Palaces_at_Nimrud_Restored.jpeg
  (weitere Treffer: Bibliothek der NYU)
- **Ersatz:** «Die Paläste von Nimrud, wie James Fergusson sie 1853 für Layard zeichnete»

### F2 «Den Verlauf des Krieges … aus einer Tontafel», «13 mal 7 Zentimeter»
- **Stelle:** `story.json`, `facts[0]`
- **Befund:** BM 21901 (ABC 3) umfasst nur die Jahre 616–609 v. Chr. (10. bis 17. Jahr Nabopolassars).
  Für 626–623 v. Chr. gibt es eine andere Tafel (ABC 2), für 622–617 gar keine Chronik. Das Museum
  gibt rund 13,6 × 7,1 cm an; «13 mal 7» rundet die Länge falsch ab.
- **Belege:** ABC 3 · ABC 2 · BM (Maße laut Suche nach der Museumsangabe)
- **Ersatz:** «Die Jahre 616 bis 609 v. Chr. kennen wir Jahr für Jahr aus einer babylonischen Tontafel. Sie ist nur knapp 14 mal 7 Zentimeter groß und liegt im Britischen Museum.»

### F3 «hat den Süden befreit»: die Sprache der Propaganda einer Seite
- **Stelle:** `story.json`, `briefing.sides[babylonien].line`
- **Befund:** «Befreiung» ist die Deutung von Nabopolassars eigenen Inschriften. Dort schüttelt er mit
  göttlicher Hilfe das «Joch» der Assyrer («Subaräer») ab und macht ihr Land zu «Schutthaufen und Ruinen».
  Der Text soll keine Propaganda einer Seite übernehmen. Die Zeilen der anderen Seiten bleiben dagegen nüchtern.
- **Belege:** RIBo, Inschriften Nabopolassars (Adresse laut Suche): http://oracc.org/ribo/babylon7/pager ·
  ABC 2 (der Aufstand als Kampf um Babylon, Nippur und Uruk). Weitere Treffer: uni-muenchen.de, cambridge.org.
- **Ersatz:** «König Nabopolassar beherrscht nun den Süden»

### F4 Ägyptens Unabhängigkeit falsch datiert
- **Stelle:** `dossier.md`, Vorgeschichte: «machte sich während des assyrischen Bürgerkriegs von 651–648 v. Chr. selbständig»
- **Befund:** Der Krieg Assurbanipals gegen seinen Bruder Schamasch-schum-ukin dauerte **652–648** v. Chr.
  Psammetich I. hatte Ägypten schon 656 v. Chr. geeint (Adoption seiner Tochter Nitokris in Theben) und
  löste sich nach gängiger Darstellung in den 650er Jahren, also vor und während dieses Kriegs.
- **Belege:** Livius, «Psammetichus I»: https://www.livius.org/articles/person/psammetichus-i/ ·
  Britannica, «Psamtik I» (Adresse laut Suche): https://www.britannica.com/biography/Psamtik-I
- **Ersatz:** «… und löste sich in den 650er Jahren, vor und während des assyrischen Bruderkriegs (652–648 v. Chr.), von Assyrien.»

### F5 «Ägypten wurde in den 660er Jahren unterworfen»
- **Stelle:** `dossier.md`, Vorgeschichte
- **Befund:** Asarhaddon nahm Memphis schon **671** v. Chr. ein. Assurbanipal stellte die Herrschaft
  667 wieder her und plünderte 664/663 Theben. Necho I. von Sais war ein von Assyrien eingesetzter Vasall.
- **Belege:** Livius, «Psammetichus I» (wie F4) · Livius, «Necho II»: https://www.livius.org/articles/person/necho-ii/
  (zweite unabhängige Adresse nicht gesichert; weitere Treffer: britannica.com, wikipedia.org)
- **Ersatz:** «Ägypten wurde ab 671 v. Chr. unterworfen (Memphis 671, Theben 664/663 v. Chr.)»

### F6 Die Meder ziehen nicht «an Ninive vorbei»
- **Stelle:** `film.json`, Szene «Die Meder», Satz 2
- **Befund:** Nach Graysons Übersetzung von ABC 3 (Jahr 12, Monat Abu) zogen die Meder zuerst **gegen
  Ninive**, eilten dann weiter, nahmen Tarbisu «im Bezirk von Ninive» und zogen danach den Tigris
  hinab nach Assur. «Vorbei» widerspricht dem, auch wenn die Zeile beschädigt ist.
- **Belege:** ABC 3 · Livius, «Cyaxares»: https://www.livius.org/articles/person/cyaxares/
  (beide nach Grayson, also nicht unabhängig voneinander)
- **Ersatz:** «Sie rücken gegen Ninive vor, nehmen Tarbisu und erobern dann Assur, die alte heilige Stadt des Reiches.»

---

## 2. Erfundene, tote oder schwache Quellen im Dossier

Erfunden ist keine Quelle: Alle 17 Titel gibt es. Probleme:

| Nr. | Quelle | Befund | Belege |
|---|---|---|---|
| 10 | Jursa 2007, «nach der Zusammenfassung in Wikipedia» | Der Aufsatz existiert: *RA* 101 (2007), S. 125–136 (Seitenzahlen laut Suche). Belegt wird aber nur mit Wikipedia, die nach den Regeln nur zum Auffinden dient. Den Aufsatz selbst zitieren. | https://en.wikipedia.org/wiki/Nabopolassar · https://www.livius.org/articles/person/nabopolassar/ |
| 11b | Taylor u. a., *Radiocarbon* 52 (2010), alte Adresse `journals.uair.arizona.edu/…/3674/pdf` | Den Aufsatz gibt es (S. 372–382, drei Skelette vom Halzi-Tor, neun Messungen). Die Suche fand ihn nur bei Cambridge Core (*Radiocarbon* ist dorthin umgezogen), nicht unter der angegebenen Adresse. **Wahrscheinlich tot.** | angegebene Adresse: https://journals.uair.arizona.edu/index.php/radiocarbon/article/viewFile/3674/pdf · RINAP5 (Hintergrund 612) |
| 14b | Matney, «The Woe of Mannu-ki-libbali», `ideaexchange.uakron.edu/anthro_ideas/295/` | Mit Domainsuche **nicht auffindbar**; Titel und Inhalt nur in Presseberichten belegt. Als nicht prüfbar behandeln. | https://ideaexchange.uakron.edu/anthro_ideas/295/ · https://popular-archaeology.com/article/archaeologists-unearth-record-of-ancient-assyrias-demise-2/ |
| 16 | Met 55.121.4a, b als «Erstürmung einer Festung» | Die Seite 324434 heißt «Battle scene of Assyrians storming a citadel» (Sennacherib, Südwestpalast). Unter der Inventarnummer 55.121.4 fand die Suche dagegen ein Relief mit Männern, die Material für eine Belagerungsrampe tragen. Nummer und Seite passen wohl nicht zusammen; die Zuordnung der Seiten 322612 und 321623 zu ihren Nummern ließ sich nicht prüfen. | https://www.metmuseum.org/art/collection/search/324434 · https://www.metmuseum.org/art/collection/search/322612 |
| 17 | Adalı 2011, Eisenbrauns-Seite und Wikipedia | Buch bestätigt (SAAS 20, Neo-Assyrian Text Corpus Project, Helsinki 2011, ISBN 978-952-10-1335-5). Wikipedia ist hier wieder nur Findhilfe. | https://www.eisenbrauns.org/books/titles/978-952-10-1335-5.html · https://en.wikipedia.org/wiki/Umman_Manda |
| 1–3 | ABC 2, 3, 5 nur über Livius | Inhalt stimmt (siehe unten), es ist aber eine Sekundärwiedergabe. Die Ausgabe Grayson 1975 bzw. Glassner 2004 mit Seitenzahl nennen. | ABC 3 · BM |
| 12 | Yale News 2019 | Bestätigt. Besser die Studie selbst zitieren: Sinha u. a., *Science Advances* 5 (2019), eaax6656. | https://news.yale.edu/2019/11/13/what-felled-great-assyrian-empire-yale-professor-weighs · https://doi.org/10.1126/sciadv.aax6656 |

Bestätigt, dass es sie gibt und dass sie das Behauptete tragen: 4 (IrM), 5–8 (Livius-Artikel),
9 (RINAP 5/1, unter der angegebenen Adresse gefunden), 11a (Pickworth, *Iraq* 67, 2005, S. 295–316),
13 (BMCR 2004.11.11, Rezensent J. Muhly), 14a (Popular Archaeology), 15 (Luther 1912, 2 Kön 23,29).

---

## 3. Zweifelhaft (Ersatzvorschlag, wo sinnvoll)

### Z1 Joschija «stellt sich den Ägyptern entgegen»
- **Stelle:** `film.json`, Szene «Der letzte König», Satz 4
- **Befund:** Das folgt der späteren Chronik-Fassung (2 Chr 35, mit Schlacht). Nach 2 Kön 23,29 zog
  Joschija Necho nur «entgegen» und starb in Megiddo, «da er ihn gesehen hatte». Ob Kampf oder
  Hinrichtung, ist offen. So sagt es `story.json` selbst (`facts[6]`); der Film widerspricht dem.
- **Belege:** https://www.bibel-online.net/buch/luther_1912/2_koenige/23/ · Livius, «Necho II» (wie F5);
  weitere Treffer: biblicalarchaeology.org (Debatte Schlacht oder Hinrichtung)
- **Ersatz:** «Bei Megiddo zieht König Joschija von Juda dem Pharao entgegen und kommt ums Leben.»

### Z2 Sardanapal als «griechische Dichtung»
- **Stelle:** `story.json`, `facts[1]`
- **Befund:** Die Erzählung stammt aus der Geschichtsschreibung des Ktesias (überliefert bei Diodor),
  nicht aus der Dichtung. Legende ist sie trotzdem. Vermutet wird, dass die Selbstverbrennung
  Schamasch-schum-ukins 648 v. Chr. darin nachwirkt.
- **Belege:** Britannica, «Sardanapalus» (Adresse laut Suche): https://www.britannica.com/biography/Sardanapalus ·
  ABC 3 (dort nur: «zu dieser Zeit starb Sin-schar-ischkun»)
- **Ersatz:** «Die Sage vom König, der sich mit seinem Hof verbrennt, stammt vom Griechen Ktesias und ist Legende.»

### Z3 Sieg «bei Arrapcha 616 v. Chr.»
- **Stelle:** `spec.json`, `editions.3.borders_added` und Dossier, Fassung 3
- **Befund:** Die Schlacht bei Madanu im Bezirk Arrapcha fiel in den Monat Addaru des 10. Jahres,
  also Februar/März **615** v. Chr. nach unserem Kalender. Das Dossier schreibt in Phase 2 richtig
  «später im Jahr» (dem babylonischen Jahr).
- **Belege:** ABC 3 · Livius, «Nabopolassar» (beide nach Grayson)
- **Ersatz (spec):** «östlich des Tigris; Sieg Nabopolassars bei Arrapcha Anfang 615 v. Chr.»

### Z4 Nasibina «612 v. Chr. von den Babyloniern geplündert»
- **Stelle:** `spec.json`, Region `nasibina`
- **Befund:** Nach dem Fall Ninives nennt die beschädigte Chronik Nasibina zusammen mit Beute und
  Gefangenen aus Rusapu, die zum König nach Ninive gebracht wurden. Eine Plünderung Nasibinas selbst
  steht so nicht sicher da.
- **Belege:** ABC 3 · Livius, «Nabopolassar»
- **Ersatz:** «Das spätere Nisibis; Straße von Ninive nach Harran, 612 v. Chr. von babylonischen Truppen durchzogen.»

### Z5 Medisches Herrschaftsgebiet «vom Zagros bis nach Anatolien»
- **Stelle:** `dossier.md`, Folgen
- **Befund:** Das beruht auf Herodot (Krieg mit Lydien, Halys, Sonnenfinsternis 585). Das Dossier
  bezweifelt selbst ein medisches «Reich» (Abschnitt «Umstritten», Punkt 4). An dieser Stelle
  fehlt der Vorbehalt.
- **Belege:** IrM · https://bmcr.brynmawr.edu/2004/2004.11.11/
- **Ersatz:** «Nach Herodot reichte die Macht der Meder bis zum Halys in Anatolien; wie fest sie war, ist umstritten [4][5][13].»

### Z6 Ekbatana als Ausgangspunkt des Kyaxares
- **Stelle:** `spec.json`, Region `medien`
- **Befund:** Ekbatana als medischer Königssitz ist erst für 550 v. Chr. belegt (Nabonid-Chronik:
  Kyros nimmt Ekbatana) sowie bei Herodot. Für 615–612 nennt keine Quelle den Ausgangspunkt der Meder.
- **Belege:** IrM · Livius, «Cyaxares»
- **Ersatz:** «Hochland um Ekbatana, das später als medischer Königssitz bezeugt ist.»

### Z7 Bildunterschrift «erstuermung»: Inventarnummer
- Die Unterschrift («Relief aus Ninive, um 700 v. Chr.») passt zur Met-Seite 324434 (Sennacherib,
  704–681 v. Chr., Südwestpalast Ninive), nicht aber sicher zur im Dossier genannten Nummer 55.121.4
  (siehe Tabelle in Abschnitt 2). Welche Bilddatei tatsächlich gezeigt wird, ließ sich nicht prüfen.
- **Belege:** https://www.metmuseum.org/art/collection/search/324434 · Met-Objekt 55.121.4 (Treffer auf metmuseum.org und researchgate.net, Adresse nicht gesichert)

### Z8 «Die Sieger tun den Bewohnern an, was assyrische Heere anderen angetan haben.»
- **Stelle:** `film.json`, Szene «Der Fall Ninives»
- Wertender Satz, aber gedeckt: ABC 3 berichtet Plünderung, Verschleppung und Zerstörung von Assur
  und Ninive und für 611 v. Chr. die Tötung einer ganzen Stadtbevölkerung (siehe P2). Er bleibt
  stehen, ist aber Deutung.
- **Belege:** ABC 3 · Pickworth, *Iraq* 67: https://www.researchgate.net/publication/305826371_Excavations_at_Nineveh_The_Halzi_Gate

---

## 4. Bestätigt

Erst unabhängig gesucht, dann mit den Dossierquellen abgeglichen. «Nur Livius» heißt: Beide Adressen gehen auf dieselbe Chronikausgabe zurück.

| Behauptung | Stelle | Belege |
|---|---|---|
| Nabopolassar bestieg den Thron am 26. Arahsamna = 23. Nov. 626 v. Chr. | story facts, briefing, film Sz. 3, dossier | ABC 2 · https://www.livius.org/articles/person/nabopolassar/ (nur Livius; ein Treffer auf etana.org stützt die Datierung) |
| Seine Truppen vertrieben die assyrische Besatzung aus Babylon, sie floh nach Assyrien | film Sz. 3, dossier | ABC 2 · Livius, «Nabopolassar» |
| Rückgabe der Götter von Susa, die die Assyrer nach Uruk gebracht hatten | story facts, spec `susa`, dossier | ABC 2 · Livius, «Nabopolassar». Dass Assurbanipal sie geraubt hat, sagt die Chronik nicht, sie sagt nur «die Assyrer». Das Dossier schreibt ihn in der Vorgeschichte zu. |
| Der fiel 623 v. Chr. (3. Jahr) von Assyrien ab | spec `der`, dossier | ABC 2 · Livius, «Nabopolassar» (nur Livius) |
| Lücke der Chronik 622–617 | film Sz. 3, dossier | ABC 2 (endet im 3. Jahr) · ABC 3 (beginnt im 10. Jahr) |
| «Sohn eines Niemand», Herkunft umstritten (Chaldäer oder Familie aus Uruk, Jursa 2007) | story facts, spec `uruk`, dossier | http://oracc.org/ribo/babylon7/pager (Adresse laut Suche) · https://en.wikipedia.org/wiki/Nabopolassar (Findhilfe für Jursa, *RA* 101) |
| 616: Suhu und Hindanu unterwerfen sich; Sieg bei Gablini im Abu; Mannäer gefangen; ägyptisch-assyrisches Heer verfolgt ihn bis Gablini, ohne ihn zu stellen | film Sz. 4, spec, dossier | ABC 3 · IrMa (Mannäer auf assyrischer Seite) |
| 615: Angriff auf Assur scheitert, Rückzug nach Takrit; im Arahsamna fallen die Meder in Arrapcha ein | film Sz. 4, spec, dossier | ABC 3 · Livius, «Cyaxares» |
| Mannai fiel nach Iranica 615 an die Meder | dossier | IrMa · IrM (Rekonstruktion der Iranica, nicht wörtlich in der Chronik) |
| 614: Meder erobern Assur, «schreckliche Niederlage über ein großes Volk», Plünderung; Nabopolassar kommt zu spät; Bündnis vor der Stadt | film Sz. 5, briefing, dossier | ABC 3 · IrM |
| Kyaxares = babylonisch Umakischtar | story sides, spec | IrM · Livius, «Cyaxares» |
| Heirat mit Amytis nur bei Berossos (über Josephus, Eusebius/Abydenos) | dossier | Livius, «Cyaxares» · IrM |
| 613: Suhu erhebt sich gegen Nabopolassar | spec `suhu`, dossier | ABC 3 · Livius, «Nabopolassar» (nur Livius) |
| 612: Belagerung Ninives von Simanu bis Abu, drei Monate; Fall; «zu dieser Zeit starb Sin-schar-ischkun»; Stadt und Tempel geplündert, Ruinenhügel | film Sz. 6, story, briefing, spec, dossier | ABC 3 · https://news.yale.edu/2019/11/13/what-felled-great-assyrian-empire-yale-professor-weighs (drei Monate) |
| Ninive zeitweise eine der größten Städte der Welt (rund 750 ha in der Mauer Sennacheribs) | film Sz. 6 | Treffer auf opencontext.org und wikipedia.org; keine Adresse gesichert, Aussage vorsichtig formuliert und so tragbar |
| Halzi-Tor: mindestens zwölf Tote, darunter Jugendliche, Kinder und ein Säugling; Durchgang zuvor mit Lehmziegeln von etwa 7 auf 2 m verengt | film Sz. 6, story facts, dossier | https://www.researchgate.net/publication/305826371_Excavations_at_Nineveh_The_Halzi_Gate · Taylor u. a. 2010 (Cambridge Core; siehe Abschnitt 2). Die Zahlen schwanken in den Berichten zwischen 12 und 13 Personen; «mindestens zwölf» ist richtig. |
| Assur-uballit lässt sich in Harran zum König ausrufen | film Sz. 7, spec, dossier | ABC 3 · Livius, «Necho II» |
| 610: Babylonier und Meder ziehen auf Harran; Assur-uballit und die Ägypter räumen die Stadt und gehen über den Euphrat | film Sz. 7, closing, dossier | ABC 3 · Livius, «Necho II» |
| 609: großes ägyptisches Heer; Belagerung Harrans von Tammuz bis Ululu ohne Erfolg; danach kein assyrischer König mehr | film Sz. 7, closing, dossier | ABC 3 · Livius, «Necho II» |
| Necho II. ab 610, Psammetich I. davor | story sides, spec | Livius, «Psammetichus I» · Livius, «Necho II» |
| Joschija starb 609 bei Megiddo; Kön knapp, Chr mit Schlacht; Luther 1912 «wider den König von Assyrien» | story facts, dossier | https://www.bibel-online.net/buch/luther_1912/2_koenige/23/ · ABC 3 (Ägypten kam Assyrien zu Hilfe) |
| Ribla am Orontes als ägyptisches Hauptquartier nach 609 | spec `hamath`, dossier | Livius, «Necho II» · Luther 1912 (2 Kön 23,33) |
| 605: Karkemisch und Hamath; Nabopolassar stirbt am 8. Abu = 15. Aug. 605 | film Sz. 8, closing, spec, dossier | ABC 5 · Livius, «Nabopolassar» |
| 597: Jerusalem am 2. Addaru eingenommen, König gefangen; Verschleppungen | film Sz. 8, dossier | ABC 5 (Einnahme; Verschleppung dort nicht ausdrücklich) · Luther 1912, 2 Kön 24 (Verschleppung; Adresse nicht gesondert gesichert) |
| 550 Kyros gegen Astyages, Ekbatana; 539 Einzug in Babylon (3. Arahsamna) | film Sz. 8, closing, dossier | Treffer auf livius.org (Nabonid-Chronik ABC 7) und wikipedia.org; Adresse nicht gesichert |
| Arbela = Erbil, bis heute bewohnt | film Sz. 8, story facts | UNESCO, Zitadelle von Erbil (Adresse laut Suche): https://whc.unesco.org/en/list/1437/ (zweite Adresse nicht gesichert; Treffer: mei.edu, harvard.edu) |
| Assurbanipals Bibliothek: Tausende Tafeln (heute über 30 000 Tafeln und Bruchstücke im BM) | film Sz. 1 | Treffer auf upenn.edu und dfg.de; Adresse nicht gesichert. «Tausende» ist vorsichtig und tragbar. |
| Tod Assurbanipals 631 oder 627 (Adad-guppi-Stele: 42 Jahre); danach Assur-etel-ilani, der Usurpator Sin-schumu-lischir, Sin-schar-ischkun | dossier, film Sz. 3 | RINAP5 (beide Adressen) |
| Umsiedlung, Hinrichtung, Verschleppung als Herrschaftsmittel, in Palastreliefs gezeigt (z. B. Lachisch, Südwestpalast Ninive) | film Sz. 2, dossier | https://www.metmuseum.org/art/collection/search/324434 · Met 32.143.5 (Soldat führt Gefangene über das Wasser; Treffer auf metmuseum.org). Oded schätzt etwa 4,4 Mio. Verschleppte (Treffer, nicht als Adresse gesichert) |
| Ziyaret Tepe (Tuschhan): Archiv der Jahre 614–611, Brief des Mannu-ki-libbali, niemand mehr da für die befohlenen Streitwagen | spec `schubria`, dossier | https://popular-archaeology.com/article/archaeologists-unearth-record-of-ancient-assyrias-demise-2/ (zweite Adresse nicht gesichert; Treffer: theguardian.com, cam.ac.uk) |
| Studie von 2019: Megadürre aus Tropfsteinen der Kuna-Ba-Höhle (Nordirak), Hypothese | story facts, dossier | https://news.yale.edu/2019/11/13/what-felled-great-assyrian-empire-yale-professor-weighs · https://doi.org/10.1126/sciadv.aax6656 |
| Umman-manda: früher Skythen, heute meist auf die Meder bezogen; literarischer Begriff | dossier | https://www.eisenbrauns.org/books/titles/978-952-10-1335-5.html · https://en.wikipedia.org/wiki/Umman_Manda |
| Herodots 28 Jahre Skythenherrschaft gelten als unhistorisch | dossier | Livius, «Cyaxares» · IrM |
| Ob es ein medisches «Reich» gab, ist umstritten (Liverani, Lanfranchi, Rollinger u. a.) | story facts, dossier | https://bmcr.brynmawr.edu/2004/2004.11.11/ · IrM |
| Brief Sin-schar-ischkuns an Nabopolassar, seleukidische Abschrift im Met | dossier [16] | Met 86.11.370 (Treffer auf metmuseum.org; Seite https://www.metmuseum.org/art/collection/search/321623 nicht eindeutig zugeordnet) · RINAP5 |
| Bildunterschrift «gefangene»: Soldat führt Gefangene, Relief aus Ninive | film pictures | Met 32.143.5: Nordpalast Assurbanipals; elamische Frauen im Boot (Treffer auf metmuseum.org; dass die Seite 322612 dieses Objekt ist, ist nicht gesichert) |

Keine lebenden Personen, keine Symbole oder Farben verbrecherischer Organisationen. Die Farbwahl
(Lasurblau des Ischtar-Tors usw.) ist unbedenklich.

---

## 5. Kartenfehler und Kartenfragen (`spec.json`)

1. **Assur–Babylon gestrichen (Fassung 3):** 615 v. Chr. zog Nabopolassar tatsächlich den Tigris hinauf
   nach Assur (ABC 3). Ohne diese Grenze fehlt der historische Weg. Das Dossier nennt das eine
   Vereinfachung; offengelegt, aber eine Abweichung von der Geschichte.
   Belege: ABC 3 · Livius, «Nabopolassar».
2. **Arrapcha–Babylon «616»:** richtig wäre Anfang 615 v. Chr. (siehe Z3).
3. **Phönizien unter Ägypten (holder `aegypten`):** Für 616 v. Chr. ist das nicht belegt; die
   `design_notes` nennen es eine Setzung. Philistäa unter ägyptischem Einfluss ist eher vertretbar
   (Herodot 2,157: Belagerung von Aschdod), wurde hier aber nicht eigens geprüft.
   Belege: Livius, «Psammetichus I» · Livius, «Necho II».
4. **Takrit:** Der Film nennt den Ort (`names.takrit`), `spec.json` hat aber kein Merkmal mit
   Koordinaten dafür. Ob die Filmkarte den Ort anders platziert, ließ sich hier nicht prüfen.
5. **Ekbatana in `medien`:** siehe Z6.
6. **Anschan «im Krieg unbeteiligt»:** Es gibt keinen Beleg für eine Beteiligung, aber auch keinen
   dagegen. Besser: «über eine Beteiligung ist nichts bekannt».
7. **Koordinaten der Städte:** Ninive, Assur, Kalach, Arbela, Harran, Karkemisch, Babylon, Nippur, Uruk,
   Susa, Ekbatana, Jerusalem, Megiddo, Tyros, Sais und Memphis wurden nur auf Plausibilität geprüft und
   nicht einzeln belegt. Dabei fiel nichts auf. Der Lauf von Tigris, Euphrat, Chabur, Nil und Orontes ist schematisch,
   aber nicht falsch.

---

## 6. Fehlende Perspektiven

1. **Hunger in Nippur während des Aufstands:** Urkunden aus dem belagerten Nippur (um 626–623 v. Chr.)
   zeigen Eltern, die ihre Kinder für Nahrung verkauften. Film und Dossier zeigen den Aufstand nur als
   Feldzug. Belege (Adressen laut Suche): https://www.cambridge.org/core/journals/iraq/article/siegedocuments-from-nippur/755CE187CAFA06ECF0FA8EA3D72DC279 ·
   https://doi.org/10.1017/S0021088900010688 (A. L. Oppenheim, «Siege-Documents» from Nippur, *Iraq* 17, 1955).
   Satzvorschlag: «Im belagerten Nippur verkaufen hungernde Eltern ihre Kinder, damit sie überleben.»
2. **Babylonische Massaker:** ABC 3 meldet für 611 v. Chr. (Monat Arahsamna), dass Nabopolassars Heer die
   Stadt Rugguliti einnahm und keinen Menschen am Leben ließ. Im Dossier steht es (ohne Ortsnamen),
   im Film nicht; dort erscheinen Gräuel nur auf assyrischer Seite und bei der Eroberung Ninives.
   Belege: ABC 3 · Livius, «Nabopolassar» (zweite unabhängige Ausgabe nicht als Adresse gesichert).
3. **Harran aus Sicht der Bewohner:** Die Inschriften Nabonids und seiner Mutter Adad-guppi berichten, dass
   die Umman-manda 610 v. Chr. den Tempel des Mondgottes Ehulhul zerstörten. Die Zeugin hat es selbst erlebt.
   Belege: RINAP5 (Einleitung zur Adad-guppi-Stele) · Treffer auf upenn.edu (Oracc) und encyclopedia.com;
   eine zweite Adresse ist nicht gesichert.
4. **Stimme der assyrischen Verwaltung:** Der Brief aus Tuschhan («Niemand wird entkommen») steht nur in
   einer Kartennotiz. Er wäre die einzige zeitgenössische assyrische Stimme aus dem Untergang.
   Belege: https://popular-archaeology.com/article/archaeologists-unearth-record-of-ancient-assyrias-demise-2/ · https://ideaexchange.uakron.edu/anthro_ideas/295/ (siehe Abschnitt 2: nicht auffindbar)
5. **Die Meder haben keine eigenen Quellen:** Alles über sie stammt von Assyrern, Babyloniern und Griechen.
   Das gehört in den Text, sonst wirkt das Bild «Reiterkrieger aus dem iranischen Hochland» wie eine
   Eigendarstellung. Belege: IrM · https://bmcr.brynmawr.edu/2004/2004.11.11/
6. **Die Propaganda Nabopolassars als solche benennen** (siehe F3). Belege: http://oracc.org/ribo/babylon7/pager · ABC 2.
7. **Ägypten:** Eigene ägyptische Quellen zum Feldzug fehlen. Herodot (2,159) kennt einen Sieg Nechos
   bei «Magdolos» und die Einnahme von «Kadytis»; das wird mit Megiddo und Joschija in Verbindung gebracht.
   Treffer auf lexundria.com und wikipedia.org; Adresse nicht gesichert, daher nur als Hinweis.
8. **Verschleppte:** Der Film nennt die assyrischen Umsiedlungen, aber keine Größenordnung. Oded schätzt etwa
   4,4 Mio. Menschen in rund 250 Jahren. Die Verschleppungen durch die Sieger (Assur 614, Ninive 612,
   Jerusalem 597) nennt er nur am Rand. Treffer auf wikipedia.org und uni-muenchen.de; Adresse nicht
   gesichert, deshalb hier nur als Hinweis.

---

## 7. Nicht prüfbar (offen lassen oder belegen)

- Bildunterschriften «pluenderung» (Zeichnung nach einem assyrischen Relief) und «babylon» (Babylon in der
  Vorstellung des 16. Jahrhunderts): In dieser Kopie gibt es keine Bildliste mit Herkunft; die Bilder ließen
  sich nicht zuordnen.
- `design_notes`/Regionsnotizen ohne Quellenbezug: Chaburland als «Kornkammer», Ostmedien mit «Pferdezucht»,
  Arpad als «Durchzugsgebiet der ägyptischen Hilfsheere», Zamua als «Einfallstor der Meder». Das sind
  plausible Folgerungen, aber nicht belegt.
- Die Spielstatistik im Dossier (Siegquoten) ist keine historische Aussage und wurde nicht geprüft.
