# Check B und Abgleich: «Der Untergang Assyriens» (`mesopotamien`)

Unabhängige Zweitprüfung und Abgleich mit `content/scenarios/mesopotamien/check-a.md` sowie Aufbau von `content/scenarios/mesopotamien/sources.json`, Stand 2026-12-16.

Methodischer Hinweis: Wie bei Check A stand in dieser Umgebung keine Shell und kein direkter Browser-Abruf zur Verfügung, sondern nur gezielte Websuche (einschließlich Domain- und Zitatsuchen) sowie die vorhandenen Dateien im Repository (`content/scenarios/mesopotamien/film/film.json`, `content/scenarios/mesopotamien/film/story.json`, `content/scenarios/mesopotamien/spec.json`, `content/scenarios/mesopotamien/dossier.md`, `web/static/story/pictures.json`, `web/static/story/quellen.md`). Die zwanzig wichtigsten Behauptungen wurden zuerst unabhängig ohne Einsicht in `check-a.md` geprüft; danach wurden alle Unterschiede und Befunde gegen die Quellen abgeglichen. Keine der Dateien `film.json`, `story.json` oder `spec.json` wurde verändert.

---

## Nötige Berichtigungen an `film.json`, `story.json` und `spec.json`

Alle notwendigen Textänderungen (exakter alter und neuer deutscher Text; Längenlimits aus `tests/story_check.mjs` eingehalten: maximal 180 Zeichen je Filmsatz, maximal 50 Zeichen je Seitenzeile in `briefing.sides`):

| Datei und Stelle | Alter deutscher Text | Neuer deutscher Text |
|---|---|---|
| `content/scenarios/mesopotamien/film/film.json`, `pictures.palaeste` | `Die Paläste am Tigris, wie der Ausgräber Layard sie sich 1853 vorstellte` | `Die Paläste von Nimrud am Tigris, wie James Fergusson sie 1853 für Layard zeichnete` |
| `content/scenarios/mesopotamien/film/film.json`, `scenes[4].sentences[1]` («Die Meder») | `Sie ziehen an Ninive vorbei den Tigris hinab und erobern Assur, die alte heilige Stadt des Reiches.` | `Sie rücken gegen Ninive vor, nehmen Tarbisu und erobern dann Assur, die alte heilige Stadt des Reiches.` |
| `content/scenarios/mesopotamien/film/film.json`, `scenes[6].sentences[3]` («Der letzte König») | `Bei Megiddo stellt sich König Joschija von Juda den Ägyptern entgegen und kommt ums Leben.` | `Bei Megiddo zieht König Joschija von Juda dem Pharao entgegen und kommt ums Leben.` |
| `content/scenarios/mesopotamien/film/story.json`, `briefing.sides[0].line` (`babylonien`) | `König Nabopolassar hat den Süden befreit` | `König Nabopolassar beherrscht nun den Süden` |
| `content/scenarios/mesopotamien/film/story.json`, `facts[0]` | `Den Verlauf des Krieges kennen wir Jahr für Jahr aus einer babylonischen Tontafel. Sie ist nur 13 mal 7 Zentimeter groß und liegt im Britischen Museum.` | `Die Jahre 616 bis 609 v. Chr. kennen wir Jahr für Jahr aus einer babylonischen Tontafel. Sie ist nur knapp 14 mal 7 Zentimeter groß und liegt im Britischen Museum.` |
| `content/scenarios/mesopotamien/film/story.json`, `facts[1]` | `Wie der letzte König von Ninive starb, weiß niemand. Die Chronik sagt nur, dass er starb. Die Sage vom König, der sich mit seinem Hof verbrennt, ist griechische Dichtung.` | `Wie der letzte König von Ninive starb, weiß niemand. Die Chronik sagt nur, dass er starb. Die Sage vom König, der sich mit seinem Hof verbrennt, stammt vom Griechen Ktesias und ist Legende.` |
| `content/scenarios/mesopotamien/spec.json`, `editions.3.borders_added[0].note` | `östlich des Tigris; Sieg Nabopolassars bei Arrapcha 616 v. Chr.` | `östlich des Tigris; Sieg Nabopolassars bei Arrapcha Anfang 615 v. Chr.` |
| `content/scenarios/mesopotamien/spec.json`, `editions.3.borders_removed[0].note` | `615 v. Chr. scheiterte der Angriff auf Assur; der Tigrisweg trug keinen direkten Vormarsch` | `615 v. Chr. scheiterte der Angriff auf Assur über den Tigrisweg; aus Spielgründen gestrichen` |
| `content/scenarios/mesopotamien/spec.json`, `regions[nasibina].note` | `Das spätere Nisibis; Straße von Ninive nach Harran, 612 v. Chr. von den Babyloniern geplündert.` | `Das spätere Nisibis; Straße von Ninive nach Harran, 612 v. Chr. von babylonischen Truppen durchzogen.` |
| `content/scenarios/mesopotamien/spec.json`, `regions[medien].note` | `Hochland um Ekbatana; von hier führte Kyaxares seine Heere nach Westen.` | `Hochland um Ekbatana, das später als medischer Königssitz bezeugt ist.` |
| `content/scenarios/mesopotamien/spec.json`, `regions[samaria].note` | `Frühere assyrische Provinzen; bei Megiddo fiel 609 v. Chr. König Joschija gegen Necho II.` | `Frühere assyrische Provinzen; bei Megiddo kam 609 v. Chr. König Joschija beim Zug gegen Necho II. ums Leben.` |
| `content/scenarios/mesopotamien/spec.json`, `regions[anschan].note` | `Kleines persisches Königreich der Vorfahren Kyros' des Großen; im Krieg unbeteiligt.` | `Kleines persisches Königreich der Vorfahren Kyros' des Großen; über eine Beteiligung am Krieg ist nichts bekannt.` |

Hinweis zu `content/scenarios/mesopotamien/dossier.md` (zusätzlich, außerhalb der drei gesperrten Spieldateien):
- `Vorgeschichte`: `Ägypten wurde in den 660er Jahren unterworfen` -> `Ägypten wurde ab 671 v. Chr. unterworfen (Memphis 671, Theben 664/663 v. Chr.)`
- `Vorgeschichte`: `machte sich während des assyrischen Bürgerkriegs von 651–648 v. Chr. selbständig` -> `löste sich in den 650er Jahren, vor und während des assyrischen Bruderkriegs (652–648 v. Chr.), von Assyrien`
- `Verlauf in Phasen`, Phase 2 und `Fassung 3`: `bei Arrapcha` `616` -> `Anfang 615 v. Chr.` (Monat Addaru des 10. Regierungsjahres Nabopolassars)
- `Folgen`: `Die Meder beherrschten das Hochland vom Zagros bis nach Anatolien, wo ihr Krieg mit Lydien am Halys endete` -> `Nach Herodot reichte die Macht der Meder bis zum Halys in Anatolien; wie fest ihre Herrschaft war, ist umstritten`

Optionaler sprachlicher Feinschliff (kein sachlicher Fehler, aber genauer):
- `content/scenarios/mesopotamien/spec.json`, `regions[ninive].note`: `Hauptstadt des Reiches mit Kalach; fiel im Sommer 612 v. Chr. nach rund drei Monaten Belagerung.` -> präziser wäre `Hauptstadt des Reiches (nahe der früheren Residenz Kalach); fiel im Sommer 612 v. Chr. nach rund drei Monaten Belagerung.`

---

## 1. Abgleich der Fehler aus Check A (F1–F6)

### F1: Bildunterschrift `palaeste` (`film.json`)
- **Wer hat recht:** **Check A hatte im Kern recht; Check B ergänzt die fehlende Bildliste (`pictures.json`).**
- **Warum:** Check A merkte an, es gebe keine Bildliste mit Herkunft in dieser Kopie. Tatsächlich existiert im Repository `web/static/story/pictures.json`, und dort steht unter `palaeste` bereits `"by": "Austen Henry Layard (1817–1894) nach James Fergusson (1808–1886)"`. Der Stich stammt als Tafel 1 aus Layards *A Second Series of the Monuments of Nineveh* (1853), zeigt die von Architekt **James Fergusson** rekonstruierten Paläste von **Nimrud (Kalach)** (*The Palaces at Nimroud Restored*). Nimrud liegt am Tigris, nicht aber Ninive, und der Entwurf stammt von Fergusson. Check As Korrekturvorschlag (ergänzt um «am Tigris») trifft zu.
- **URLs:**
  - https://digitalcollections.nypl.org/items/510d47e2-9063-a3d9-e040-e00a18064a99
  - https://commons.wikimedia.org/wiki/File:Artist%E2%80%99s_impression_of_Assyrian_palaces_from_The_Monuments_of_Nineveh_by_Sir_Austen_Henry_Layard,_1853.jpg

### F2: Umfang und Maße von BM 21901 (`story.json`, `facts[0]`)
- **Wer hat recht:** **Check A hat recht** (mit einer Differenzierung bei den Maßangaben der beiden Standardreferenzen).
- **Warum:**
  1. Zum Zeitraum: ABC 3 (BM 21901) deckt nur Nabopolassars 10. bis 17./18. Jahr (616–609/608 v. Chr.) ab, nicht den gesamten Krieg ab 626 v. Chr. (626–623 steht in ABC 2, für 622–617 fehlt jede Chronik). Die Formulierung «Den Verlauf des Krieges» ist daher zu weit.
  2. Zu den Maßen: Der Katalog des British Museum (`1896,0409.6` / BM 21901) gibt ~13,65 × 7,14 cm an, während Livius.org (nach Grayson) 132 × 69 mm nennt (worauf `quellen.md` beruht). «13 mal 7» trifft also nur Graysons Abrundung, unterschreitet aber das Maß des Britischen Museums (~13,6 cm, gerundet knapp 14 cm). Die Korrektur auf «Die Jahre 616 bis 609 v. Chr.» und «knapp 14 mal 7 Zentimeter» stimmt.
- **URLs:**
  - https://www.britishmuseum.org/collection/object/W_1896-0409-6
  - https://www.livius.org/sources/content/mesopotamian-chronicles-content/abc-3-fall-of-nineveh-chronicle/
  - https://www.livius.org/sources/content/mesopotamian-chronicles-content/abc-2-early-years-of-nabopolassar/

### F3: «hat den Süden befreit» (`story.json`, `briefing.sides[0].line`)
- **Wer hat recht:** **Check A hat recht.**
- **Warum:** In Nabopolassars eigenen Königsinschriften (ORACC `ribo/babylon7`) wird die Herrschaft über Babylonien als Abschütteln des «assyrisch-subaräischen Jochs» mit göttlicher Hilfe stilisiert; zeitgenössisch war es jedoch ein jahrelanger Machtkampf um Städte wie Babylon, Nippur und Uruk (ABC 2). Den Begriff «befreit» zu übernehmen widerspricht der Regel nüchterner Darstellung ohne Seitenpropaganda.
- **URLs:**
  - https://oracc.museum.upenn.edu/ribo/babylon7/
  - https://www.livius.org/sources/content/mesopotamian-chronicles-content/abc-2-early-years-of-nabopolassar/

### F4 & F5: Ägyptens Unterwerfung und Unabhängigkeit (`dossier.md`, Vorgeschichte)
- **Wer hat recht:** **Check A hat recht.**
- **Warum:** Asarhaddon eroberte Memphis 671 v. Chr., Assurbanipal stellte 667 v. Chr. die assyrische Herrschaft wieder her und plünderte 664/663 v. Chr. Theben (nicht erst «in den 660er Jahren»). Psammetich I. wurde um 664/663 v. Chr. eingesetzt, einte Ägypten um 656 v. Chr. und löste sich in den 650er Jahren von Assyrien; der Bruderkrieg Assurbanipals gegen Schamasch-schum-ukin dauerte **652–648 v. Chr.** (nicht 651–648).
- **URLs:**
  - https://www.britannica.com/biography/Psamtik-I
  - https://www.livius.org/articles/person/psammetichus-i/
  - https://www.livius.org/articles/person/necho-ii/

### F6: Zugweg der Meder 614 v. Chr. (`film.json`, Szene 5 «Die Meder», Satz 2)
- **Wer hat recht:** **Check A hat recht.**
- **Warum:** Im 12. Jahr von ABC 3 (Monat Abu 614 v. Chr.) heißt es in Graysons Übersetzung ausdrücklich: *"the Medes, after they had marched against Nineveh [lacuna], hastened and they captured Tarbisu, a city in the district of Nineveh. They went along the Tigris and encamped against Aššur."* Sie zogen also zunächst **gegen Ninive** und eroberten Tarbisu im Bezirk von Ninive, bevor sie tigrisabwärts nach Assur zogen – nicht einfach «an Ninive vorbei».
- **URLs:**
  - https://www.livius.org/sources/content/mesopotamian-chronicles-content/abc-3-fall-of-nineveh-chronicle/
  - https://www.livius.org/articles/person/cyaxares/

---

## 2. Abgleich der Quellenprüfung und Bilder (Check A Abschnitte 2 und 7)

Hier weichen **Check A und Check B mehrfach ab; Check B klärt drei Punkte am Original auf:**

1. **Met Museum `55.121.4a, b` (`324434`), `32.143.5` (`322612`) und `86.11.370a, c–e` (`321623`):**
   - **Check B korrigiert Check A:** Check A bezweifelte, dass `55.121.4a, b` zur Met-Seite `324434` (*Battle scene of Assyrians storming a citadel*) gehöre, und konnte `322612` und `321623` nicht eindeutig zuordnen. Eine gezielte Suche auf `metmuseum.org` bestätigt **alle drei Zuordnungen exakt**:
     - `55.121.4a, b` = Objekt `324434`: *Battle scene of Assyrians storming a citadel*, Südwestpalast Sanheribs in Ninive, ca. 704–681 v. Chr. (https://www.metmuseum.org/art/collection/search/324434)
     - `32.143.5` = Objekt `322612`: *Relief fragment: Assyrian soldier conducting captives across the water*, Ninive, Zeit Assurbanipals, ca. 668–627 v. Chr. (https://www.metmuseum.org/art/collection/search/322612)
     - `86.11.370a, c–e` = Objekt `321623`: *Cuneiform tablet: letter of Sin-sharra-ishkun to Nabopolassar*, seleukidische Abschrift (https://www.metmuseum.org/art/collection/search/321623)
2. **Fehlende Bildnachweise `pluenderung` und `babylon` (Check A Abschnitt 7):**
   - **Check B klärt anhand von `web/static/story/pictures.json`:** Check A vermisste eine Bildliste. Sie liegt in `web/static/story/pictures.json` vor und verweist für `pluenderung` auf Layards *A Second Series of the Monuments of Nineveh* (1853), Tafel 40 (*Siege and Plunder of a City (Kouyunjik)* / *possibly Sidon*), und für `babylon` auf Philips Galle nach Maarten van Heemskerck, *Babylonis Muri* (1572, National Gallery of Art). Beide Bildunterschriften in `film.json` sind sachlich richtig.
   - **URLs:**
     - https://commons.wikimedia.org/wiki/File:A_Second_Series_of_the_Monuments_of_Nineveh,_plate_40_-_plunder_of_a_city,_possibly_Sidon.jpg
     - https://commons.wikimedia.org/wiki/File:Philip_Galle,_after_Maerten_van_Heemskerck,_Babylonis_Muri_(The_Walls_of_Babylon),_1572,_NGA_156113.jpg
3. **Taylor u. a. 2010 (*Radiocarbon* 52):**
   - Check A stellte richtig fest, dass die alte Arizona-URL (`journals.uair.arizona.edu`) umgezogen ist. Check B bestätigt den aktuellen Cambridge-Core-DOI: https://doi.org/10.1017/S0033822200045422 (*Radiocarbon* 52/2, 2010, S. 372–382).
4. **Matney 2011 (`ideaexchange.uakron.edu/anthro_ideas/295/`) vs. Ziyaret Tepe:**
   - **Beide einig:** Der Akron-Link bleibt in der Suche nicht auffindbar und sollte nicht verwendet werden. Als belastbare zweite Quelle neben Popular Archaeology (https://popular-archaeology.com/article/archaeologists-unearth-record-of-ancient-assyrias-demise-2/) bestätigt Check B die Projektseite der Universität Cambridge: https://www.arch.cam.ac.uk/research/projects/ziyaret-tepe-archaeological-project.
5. **Jursa 2007 (*RA* 101):**
   - **Beide einig:** Der Aufsatz existiert (M. Jursa, *RA* 101, 2007, S. 125–136), darf aber nicht über Wikipedia belegt werden. In `sources.json` stützt sich der Punkt auf Nabopolassars eigene Inschrift in ORACC RIBo (https://oracc.museum.upenn.edu/ribo/babylon7/Q005366/) und die Fachübersicht bei Livius (https://www.livius.org/articles/person/nabopolassar/).
6. **Sinha u. a. 2019 (Dürre-Hypothese):**
   - **Beide einig:** Neben Yale News (https://news.yale.edu/2019/11/13/what-felled-great-assyrian-empire-yale-professor-weighs) steht die Originalstudie in *Science Advances* 5 (2019): https://doi.org/10.1126/sciadv.aax6656.
7. **ABC 2, 3, 5 über Livius.org:**
   - **Beide einig:** Livius.org gibt Grayson (1975) und Glassner (2004) wieder. Zwei verschiedene Livius-Seiten (`abc-3` und `nabopolassar`), die beide nur aus derselben Chronik zitieren, sind **keine** zwei unabhängigen Quellen. In `sources.json` wird dies konsequent getrennt.

---

## 3. Abgleich der zweifelhaften Punkte aus Check A (Z1–Z8)

### Z1: Joschija bei Megiddo (`film.json` Szene 7, Satz 4 und zusätzlich `spec.json` `samaria`)
- **Wer hat recht:** **Check A hat recht; Check B erweitert den Befund auf `spec.json` `samaria`.**
- **Warum:** 2 Könige 23,29 berichtet lediglich, Joschija sei Pharao Necho entgegengezogen und dieser habe ihn in Megiddo getötet, «da er ihn gesehen hatte» – ohne eine Schlacht zu schildern. Erst 2 Chronik 35,20–24 macht daraus ein Gefecht. `story.json` (`facts[6]`) hält das ausdrücklich offen. Sowohl `film.json` («stellt sich … entgegen») als auch `spec.json` `samaria` («fiel … gegen Necho II.») legen sich jedoch auf einen Kampf fest. Beides sollte offener formuliert werden.
- **URLs:**
  - https://www.bibel-online.net/buch/luther_1912/2_koenige/23/
  - https://www.britannica.com/biography/Josiah
  - https://www.livius.org/articles/person/necho-ii/

### Z2: Sardanapal als «griechische Dichtung» (`story.json`, `facts[1]`)
- **Wer hat recht:** **Check A hat recht.**
- **Warum:** Die Erzählung vom letzten assyrischen König Sardanapal, der sich mit seinem Hof verbrennt, stammt aus der griechischen Geschichtsschreibung/Prosa des **Ktesias von Knidos** (*Persika*, überliefert bei Diodor, *Bibliotheca historica* Buch 2), nicht aus Dichtung/Poesie. Als literarische Legende vermengt sie vermutlich Erinnerungen an Assurbanipal, Schamasch-schum-ukin (648 v. Chr.) und Sin-schar-ischkun (612 v. Chr.).
- **URLs:**
  - https://www.britannica.com/biography/Sardanapalus
  - https://www.livius.org/sources/content/mesopotamian-chronicles-content/abc-3-fall-of-nineveh-chronicle/

### Z3: Datierung des Sieges bei Arrapcha (`spec.json`, `editions.3.borders_added` und `dossier.md`)
- **Wer hat recht:** **Beide unabhängig zum selben Ergebnis gelangt.**
- **Warum:** Die Schlacht bei Madanu (Vorort von Arrapcha/Kirkuk) fand laut ABC 3 im Monat **Addaru** des 10. Regierungsjahres Nabopolassars statt. Da sein 10. Jahr im Frühjahr 616 v. Chr. begann, entspricht Addaru Februar/März **615 v. Chr.**, nicht 616 v. Chr.
- **URLs:**
  - https://www.livius.org/sources/content/mesopotamian-chronicles-content/abc-3-fall-of-nineveh-chronicle/
  - https://www.livius.org/articles/person/nabopolassar/

### Z4: Nasibina 612 v. Chr. (`spec.json`, Region `nasibina`)
- **Wer hat recht:** **Check A hat recht.**
- **Warum:** Nach dem Fall Ninives erwähnt die beschädigte Passage in ABC 3 (Jahr 14) `... Nasibina. Plunder and exiles [lacuna] and they brought the people of Rusapu to the king of Akkad at Nineveh`. Eine Plünderung Nasibinas selbst ist wegen der Textlücke nicht eindeutig überliefert.
- **URLs:**
  - https://www.livius.org/sources/content/mesopotamian-chronicles-content/abc-3-fall-of-nineveh-chronicle/

### Z5: Medische Reichsausdehnung bis Anatolien (`dossier.md`, Folgen)
- **Wer hat recht:** **Check A hat recht.**
- **Warum:** Die Ausdehnung bis zum Halys beruht allein auf Herodot (Krieg gegen Lydien, 585 v. Chr.); die heutige Forschung diskutiert kontrovers, ob Medien überhaupt ein fest gefügter Staat war oder eher ein loser Stammesbund (Sancisi-Weerdenburg, Liverani, Lanfranchi, Rollinger). Der Vorbehalt gehört auch in den Abschnitt «Folgen» von `dossier.md`.
- **URLs:**
  - https://www.iranicaonline.org/articles/media/
  - https://bmcr.brynmawr.edu/2004/2004.11.11/

### Z6: Ekbatana als Ausgangspunkt des Kyaxares (`spec.json`, Region `medien`)
- **Wer hat recht:** **Check A hat recht.**
- **Warum:** Ekbatana (Hamadan) als medischer Königssitz ist in Keilschriftquellen erst durch die Nabonid-Chronik (ABC 7) für 550/549 v. Chr. (Kyros besiegt Astyages und erobert Ekbatana) sowie später bei Herodot bezeugt. Für 615–612 v. Chr. nennt keine Quelle den Ausgangspunkt der medischen Züge.
- **URLs:**
  - https://www.iranicaonline.org/articles/ecbatana
  - https://www.iranicaonline.org/articles/media/
  - https://www.livius.org/sources/content/mesopotamian-chronicles-content/abc-7-nabonidus-chronicle/

### Z7: Bildunterschrift `erstuermung` und Inventarnummer `55.121.4a, b`
- **Wer hat recht:** **Check B klärt die offene Frage aus Check A.**
- **Warum:** `metmuseum.org` ordnet `55.121.4a, b` eindeutig der Objektnummer `324434` (*Battle scene of Assyrians storming a citadel*, Südwestpalast Sanheribs in Ninive, ca. 704–681 v. Chr.) zu, und `web/static/story/pictures.json` belegt genau dieses Bild für `erstuermung`. Damit ist der Text in `film.json` vollständig bestätigt.
- **URLs:**
  - https://www.metmuseum.org/art/collection/search/324434

### Z8: «Die Sieger tun den Bewohnern an, was assyrische Heere anderen angetan haben.» (`film.json`, Szene 6)
- **Wer hat recht:** **Beide einig (tragbar als nüchterne Einordnung).**
- **Warum:** Die assyrischen Zwangsumsiedlungen und Zerstörungen sind durch Palastreliefs und Inschriften, die Zerstörung Assurs (614) und Ninives (612) sowie die Tötung der Einwohnerschaft von Rugguliti (611) durch ABC 3 und die Funde am Halzi-Tor archäologisch belegt. Der Satz verklärt keine Seite und nennt Gewalt beim Namen.
- **URLs:**
  - https://www.livius.org/sources/content/mesopotamian-chronicles-content/abc-3-fall-of-nineveh-chronicle/
  - https://www.researchgate.net/publication/305826371_Excavations_at_Nineveh_The_Halzi_Gate

---

## 4. Unabhängige Prüfung der zwanzig wichtigsten Behauptungen und Abgleich mit Check A Abschnitt 4

Alle zwanzig Leitbehauptungen wurden zunächst unabhängig überprüft und mit Check A abgeglichen:

1. **Ninive als Hauptstadt und eine der größten Städte der Welt (~750 ha):** Bestätigt durch ORACC Nineveh (https://oracc.museum.upenn.edu/saao/knpp/Essentials/Nineveh/index.html) und Britannica (https://www.britannica.com/place/Nineveh). Zwei unabhängige Belege.
2. **Bibliothek Assurbanipals (Tausende Keilschrifttafeln, über 30 000 Tafeln/Fragmente im BM):** Bestätigt durch ORACC Ashurbanipal Library / Nineveh (https://oracc.museum.upenn.edu/saao/knpp/Essentials/Nineveh/index.html) und Britannica (https://www.britannica.com/biography/Ashurbanipal). Zwei unabhängige Belege.
3. **Assyrische Herrschaftsmittel (Tribut, stehendes Heer, Hinrichtungen, Verschleppungen auf Palastreliefs):** Bestätigt durch Met Museum `324434` (`55.121.4a,b`) und `322612` (`32.143.5`) sowie RINAP 5/1 (https://build-oracc.museum.upenn.edu/rinap/downloads/Novotny_Jeffers_RINAP_5_1.pdf). Zwei unabhängige Belege.
4. **Thronkämpfe nach Assurbanipals Tod (631 oder 627 v. Chr.; Assur-etel-ilani, Sin-schumu-lischir, Sin-schar-ischkun):** Bestätigt durch RINAP 5/1 (https://build-oracc.museum.upenn.edu/rinap/downloads/Novotny_Jeffers_RINAP_5_1.pdf) und Britannica (https://www.britannica.com/biography/Ashurbanipal). Zwei unabhängige Belege.
5. **Vertreibung der assyrischen Garnison aus Babylon und Thronbesteigung Nabopolassars am 26. Arahsamna / 23. November 626 v. Chr.:** ABC 2 (https://www.livius.org/sources/content/mesopotamian-chronicles-content/abc-2-early-years-of-nabopolassar/) und Britannica (https://www.britannica.com/biography/Nabopolassar). Hinweis: Das tagesgenaue Datum 23. Nov. 626 stammt primär allein aus ABC 2.
6. **Nabopolassar «Sohn eines Niemand» und umstrittene Herkunft (Süden/Meerland vs. Uruk-Elite nach Jursa 2007):** Primärtext ORACC RIBo `babylon7` (https://oracc.museum.upenn.edu/ribo/babylon7/Q005366/) und Fachübersicht Livius (https://www.livius.org/articles/person/nabopolassar/). Forschungsfrage, daher als `disputed` geführt.
7. **Kämpfe um Uruk und Nippur, Rückgabe der Götterbilder von Susa (Addaru 625 v. Chr. nach Verwüstung Elams um 646 v. Chr.), Chroniklücke 622–617 v. Chr.:** ABC 2 belegt Rückgabe der Götterbilder «durch die Assyrer» und die Kämpfe um Uruk/Nippur; Oppenheim (*Iraq* 17, 1955, https://doi.org/10.1017/S0021088900010688) belegt die Belagerung Nippurs; RINAP 5/1 belegt Assurbanipals Elam-Feldzüge. Chroniklücke ergibt sich aus dem Ende von ABC 2 (Jahr 3) und Beginn von ABC 3 (Jahr 10).
8. **Der erhebt sich 623 v. Chr. (3. Jahr):** Nur in ABC 2 belegt (https://www.livius.org/sources/content/mesopotamian-chronicles-content/abc-2-early-years-of-nabopolassar/). Nur **eine** Primärquelle (`written` in `sources.json`).
9. **616 v. Chr.: Euphratzug, Unterwerfung Suhus und Hindanus, Sieg bei Gablini (Mannäer gefangen), Verfolgung durch ägyptisch-assyrisches Heer; 613 v. Chr. Abfall Suhus:** Für 616 v. Chr. ABC 3 und Encyclopædia Iranica «Mannea» (https://www.iranicaonline.org/articles/mannea) sowie Britannica «Nabopolassar» (https://www.britannica.com/biography/Nabopolassar). Für Suhus Abfall 613 v. Chr. nur ABC 3 (`written`).
10. **Anfang 615 v. Chr. Schlacht bei Madanu/Arrapcha; Mai 615 scheiternder Angriff auf Assur und Rückzug nach Takrit; Herbst 615 Meder in Arrapcha:** ABC 3, Britannica «Nabopolassar» und Iranica «Media» (https://www.iranicaonline.org/articles/media/). Datierung Arrapcha in `spec.json` (`editions.3`) und `dossier.md` muss von «616» auf «Anfang 615 v. Chr.» berichtigt werden.
11. **614 v. Chr.: Meder unter Kyaxares (babyl. Umakischtar) rücken gegen Ninive vor, nehmen Tarbisu, erobern und plündern Assur («schreckliche Niederlage über ein großes Volk»); Bündnis mit Nabopolassar vor Assur:** ABC 3, Iranica «Media» (https://www.iranicaonline.org/articles/media/), Britannica «Cyaxares» (https://www.britannica.com/biography/Cyaxares). `film.json` muss «an Ninive vorbei» berichtigen (siehe F6).
12. **612 v. Chr.: Dreimonatige Belagerung Ninives (Simanu–Abu), Fall, Plünderung, Ruinenhügel; Tod Sin-schar-ischkuns (ohne Angabe des Wie):** ABC 3 und Britannica «Nineveh» (https://www.britannica.com/place/Nineveh) / Yale News (https://news.yale.edu/2019/11/13/what-felled-great-assyrian-empire-yale-professor-weighs). Ktesias/Sardanapal-Legende in `story.json` `facts[1]` zu berichtigen (siehe Z2).
13. **Halzi-Tor von Ninive: mindestens zwölf Tote (12–13 Individuen, darunter Kinder) in auf ca. 2 m verengtem Lehmziegeldurchgang:** Pickworth (*Iraq* 67, 2005, https://www.researchgate.net/publication/305826371_Excavations_at_Nineveh_The_Halzi_Gate) und Taylor u. a. (*Radiocarbon* 52/2, 2010, https://doi.org/10.1017/S0033822200045422) sowie Stronach (2017, https://www.sidestone.com/openaccess/9789088904967.pdf). Mehrere unabhängige Fachpublikationen (`confirmed`).
14. **612–609 v. Chr.: Assur-uballit II. in Harran, Räumung 610 v. Chr., vergebliche Belagerung durch Ägypter und Assyrer Sommer 609 v. Chr., danach kein assyrischer König mehr:** ABC 3, Britannica «Nineveh» und «Nabopolassar».
15. **Ägyptens Rolle (Sais/26. Dynastie nach assyrischer Unterwerfung 671–663; Psammetich I. bis 610, danach Necho II.; Hauptquartier in Ribla nach 609):** Britannica «Psamtik I» (https://www.britannica.com/biography/Psamtik-I) und «Necho II» (https://www.britannica.com/biography/Necho-II), ergänzt durch Livius und 2 Könige 23,33.
16. **609 v. Chr.: Joschijas Tod bei Megiddo gegen/vor Necho II.:** 2 Könige 23,29 (https://www.bibel-online.net/buch/luther_1912/2_koenige/23/) und Britannica «Josiah» (https://www.britannica.com/biography/Josiah). Ob eine Schlacht stattfand, bleibt in den Quellen uneinheitlich (`film.json` und `spec.json` `samaria` zu berichtigen).
17. **605 v. Chr. Sieg Nebukadnezars bei Karkemisch und 597 v. Chr. Einnahme Jerusalems mit Verschleppung:** ABC 5 (https://www.livius.org/sources/content/mesopotamian-chronicles-content/abc-5-jerusalem-chronicle/) und Britannica «Nebuchadnezzar II» (https://www.britannica.com/biography/Nebuchadnezzar-II).
18. **Züge gegen Urartu ab 609/608 v. Chr. (`spec.json` `urartu`) und Brief aus Tuschhan/Ziyaret Tepe (614–611 v. Chr.):** Urartu-Züge nur in ABC 3 (`written`); Tuschhan-Brief des Mannu-ki-libbali unabhängig durch Cambridge (https://www.arch.cam.ac.uk/research/projects/ziyaret-tepe-archaeological-project) und Popular Archaeology belegt (`confirmed`).
19. **Medisches Herrschaftsgebilde umstritten (Reich vs. Stammesbund) und Perserreich (Anschan; Einzug Kyros' II. in Babylon 539 v. Chr.):** Iranica «Media» (https://www.iranicaonline.org/articles/media/), BMCR 2004.11.11 (https://bmcr.brynmawr.edu/2004/2004.11.11/), ABC 7 (https://www.livius.org/sources/content/mesopotamian-chronicles-content/abc-7-nabonidus-chronicle/), Britannica «Cyrus the Great» (https://www.britannica.com/biography/Cyrus-the-Great) und British Museum Cyrus-Zylinder (https://www.britishmuseum.org/collection/object/W_1880-0617-1941).
20. **Arbela/Erbil bis heute bewohnt und Dürre-Studie von 2019 als Hypothese:** Erbil durch UNESCO (https://whc.unesco.org/en/list/1437/) und Britannica «Erbil» (https://www.britannica.com/place/Erbil); Dürre-Studie durch *Science Advances* (https://doi.org/10.1126/sciadv.aax6656) und Yale News (https://news.yale.edu/2019/11/13/what-felled-great-assyrian-empire-yale-professor-weighs).

---

## 5. Kartenfragen (`spec.json`)

- **Assur–Babylon in `editions.3` gestrichen:** Historisch zog Nabopolassar 615 v. Chr. gerade den Tigris hinauf vor Assur (ABC 3). Die Streichung ist eine reine Spielbalance-Maßnahme; die Notiz sollte das ehrlich als Spielvereinfachung benennen statt «der Tigrisweg trug keinen direkten Vormarsch».
- **Arrapcha–Babylon `616`:** Muss «Anfang 615 v. Chr.» heißen (siehe Z3).
- **Samaria/Megiddo `fiel ... gegen Necho II.`:** Zu berichtigen, da unklar ist, ob es bei Megiddo eine Schlacht gab (siehe Z1).
- **Nasibina `612 v. Chr. ... geplündert`:** Zu berichtigen wegen Textlücke in ABC 3 (siehe Z4).
- **Medien `von hier führte Kyaxares seine Heere nach Westen`:** Für 615–612 v. Chr. unbelegt (siehe Z6).
- **Anschan `im Krieg unbeteiligt`:** Richtiger ist «über eine Beteiligung am Krieg ist nichts bekannt» (Argumentum e silentio vermeiden).
- **Phönizien unter Ägypten (`holder: "aegypten"`):** Für 616 v. Chr. nicht sicher belegt; in den `design_notes` selbst als Spielsetzung begründet.
- **Takrit:** Im Film (`names.takrit`) und `direction.json` (`[43.68, 34.6]`) korrekt am Tigris verortet; dass `spec.json` den Ort nicht unter `features` führt, ist kein Kartenfehler.
- **Unbelegte geographische Kurznotizen:** Chaburland als «Kornkammer», Ostmedien mit «Pferdezucht», Arpad als «Durchzugsgebiet der ägyptischen Hilfsheere» und Zamua als «Einfallstor der Meder» sind plausible Folgerungen, im Einzelnachweis aber unbelegt. Kedar-Stämme mit der Oase Duma/Adummatu und Karawanenhandel sind in den neuassyrischen Inschriften (RINAP) belegt, in `sources.json` jedoch ohne zweite geprüfte URL belassen.

---

## 6. Fehlende Perspektiven und Regelprüfung

Check A benennt in Abschnitt 6 acht fehlende Perspektiven, die Check B sämtlich bestätigt:
1. Hunger in Nippur während des Aufstands (Oppenheim, *Iraq* 17, 1955, https://doi.org/10.1017/S0021088900010688).
2. Babylonische Massaker in Rugguliti 611 v. Chr. (ABC 3, fehlt im Film).
3. Zerstörung des Sin-Tempels Ehulhul in Harran 610 v. Chr. aus Sicht der Adad-guppi-Stele (ORACC / RINAP).
4. Die Stimme der assyrischen Verwaltung aus Tuschhan (Brief des Mannu-ki-libbali, Cambridge / Popular Archaeology).
5. Fehlende eigene Schriftquellen der Meder (Iranica «Media», BMCR 2004.11.11).
6. Nabopolassars eigene Königspropaganda (ORACC RIBo `babylon7`).
7. Fehlende ägyptische Gegenberichte (Herodot 2,159 erwähnt «Magdolos» und «Kadytis»).
8. Größenordnung der assyrischen und neubabylonischen Deportationen (Oded; im Film nur qualitativ genannt).

**Regelprüfung:** Keine lebenden Personen (außer in Quellennachweisen zu Forschungsarbeiten), keine Symbole, Fahnen, Parolen oder Farben nationalsozialistischer oder anderer verbrecherischer Organisationen (`#1f5fa8` Lasurblau, `#8c1c13` Dunkelrot, `#3d7a3a` Grün, `#d4a017` Gold, `#8e7cc3` Weiß-Violett, `#8a5a2b` Braun). Gewalt, Hinrichtungen, Belagerung und Verschleppung werden klar benannt; mit Umsetzung der Korrektur F3 verschwindet auch der letzte Anklang an Siegerpropaganda.
