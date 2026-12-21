# Check A: Unabhängige Quellen- und Faktenprüfung (`zhenghe`)

Geprüfte Dateien: `content/scenarios/zhenghe/film/film.json`, `content/scenarios/zhenghe/film/story.json`, `content/scenarios/zhenghe/spec.json`, `content/scenarios/zhenghe/dossier.md`, `content/scenarios/zhenghe/journey.json` sowie die Belege in `content/scenarios/zhenghe/sources.json`.

---

## 1. Fehler (Errors) — mit deutschen Ersatztexten ähnlicher Länge

### 1.1 `Ming Shi`: „44 Zhang 4 Chi“ statt „44 Zhang“ (`dossier.md`)
- **Befund:** `dossier.md` (Z. 22) schreibt der offiziellen *Geschichte der Ming* (*Ming Shi*, 1739) die Angabe **„44 *Zhang* 4 *Chi*“** Länge zu. Tatsächlich nennt das *Ming Shi* (Kap. 304, Biografie Zheng Hes) **44 *Zhang*** Länge und 18 *Zhang* Breite; die exakte Zahl **44 *Zhang* 4 *Chi*** stammt aus Luo Maodengs fantastischem Roman *Sanbao Taijian Xiyang Ji* (1597) und wurde erst in moderner Literatur damit vermengt.
- **Belege:**
  - Sally K. Church, „Zheng He: An Investigation into the Plausibility of 450-ft Treasure Ships“, *Monumenta Serica* 53 (2005): https://doi.org/10.1179/mon.2005.53.1.001
  - World History Encyclopedia, „The Seven Voyages of Zheng He“: https://www.worldhistory.org/article/1334/the-seven-voyages-of-zheng-he/
- **Ersatztext (`dossier.md`, Z. 22):**
  > Die erst 1739 abgeschlossene offizielle *Geschichte der Ming* (*Ming Shi*) gibt für die größten *Baochuan* eine Länge von **44 *Zhang*** und eine Breite von **18 *Zhang*** an — je nach Umrechnung des Ming-Maßes rund **135 bis 148 Meter Länge** und **55 bis 60 Meter Breite** [5]. Die genauere Angabe **44 *Zhang* 4 *Chi*** begegnet bereits im fantastischen Abenteuerroman *Sanbao Taijian Xiyang Ji* von Luo Maodeng aus dem Jahr 1597 [5].

### 1.2 *Cuilanyu* als „Andamanen“ bei 12,15° N fehlverortet (`spec.json`, `journey.json`, `film.json`)
- **Befund:** `spec.json` (`regions.andamanen`) nennt die Region „Andamanen“ und setzt sie auf `92.78° O, 12.15° N` (Mittel-/Südandaman). `film.json` (Szene 4, Satz 0) spricht vom Tausch „vor den Andamanen“, und `journey.json` (Station 17) verlegt den dreitägigen Sturmankerplatz von November 1432 dorthin. In der Fachliteratur (Mills, Ptak) wird *Cuilanyu* (翠藍嶼) jedoch mit den **Nikobaren** (~7°–9° N) identifiziert, nicht mit den rund 350–550 km nördlicher gelegenen Andamanen.
- **Belege:**
  - Roderich Ptak, „Selected Problems Concerning the ‘Zheng He Map’: Questions without Answers“, *Journal of Asian History* 53/2 (2019): https://doi.org/10.13173/jasiahist.53.2.0179
  - Ma Huan, *Ying-yai Sheng-lan* (ed. J. V. G. Mills, Cambridge University Press / Hakluyt Society 1970, Rezension in *JRAS*): https://doi.org/10.1017/S0035869X00130795
- **Ersatztext (`film.json`, Szene 4, Satz 0):**
  > Am Golf von Bengalen verzeichnet die Seekarte Martaban mit seinen großen Wasserkrügen; vor den Nikobaren tauschen Inselbewohner in Einbäumen Kokosnüsse gegen Eisen.
- **Ersatztext (`spec.json`, `regions.andamanen` -> `name` / `note`):**
  > `"name": "Nikobaren"`, `"lon": 93.75, "lat": 7.05` (bzw. Car Nicobar `92.78, 9.15`), `"note": "An der Inselkette Cuilanyu (Nikobaren) ankerten Schiffe der siebten Fahrt im November 1432 drei Tage lang bei widrigem Wind und tauschten Kokosnüsse gegen Eisenwaren."`

### 1.3 Bengalen 1414/1415/1432: Zeitliche Vermengung von Hou Xian, Giraffe und Ma Huan (`film.json`, `dossier.md`)
- **Befund:** `film.json` (Szene 4, Satz 1) legt nahe, Hou Xian und Ma Huan seien gemeinsam mit Teilflotten nach Chittagong und Pandua gesegelt. Tatsächlich fuhr Hou Xian 1415 und 1420 nach Bengalen, während Ma Huan auf der siebten Fahrt (1432) nach Bengalen gelangte. Zudem stellt `dossier.md` (Z. 32) es so dar, als habe eine Teilflotte unter Hou Xian auf der vierten Fahrt die Giraffe von 1414 nach China gebracht; tatsächlich überbrachten bengalische Gesandte das Tier im September 1414 an den Ming-Hof, woraufhin Hou Xian erst später zur Gegenmission aufbrach.
- **Belege:**
  - Sally K. Church, „The Giraffe of Bengal: A Medieval Encounter in Ming China“, *The Medieval History Journal* 7/1 (2004): https://doi.org/10.1177/097194580400700101
  - Tansen Sen, „The Impact of Zheng He's Expeditions on Indian Ocean Interactions“, *BSOAS* 79/3 (2016): https://doi.org/10.1017/S0041977X16001038
- **Ersatztext (`film.json`, Szene 4, Satz 1):**
  > Teilflotten unter dem Eunuchen Hou Xian und später auch mit dem Dolmetscher Ma Huan ankern in Chittagong und fahren auf Flussbooten an den Hof von Pandua.
- **Ersatztext (`dossier.md`, Z. 32, Teilsatz):**
  > Aus Bengalen traf im September 1414 eine eigene Gesandtschaft mit einer ostafrikanischen Giraffe ein, die als *Qilin* gefeiert wurde; 1415 segelte Hou Xian nach Chittagong und Pandua [9][10].

### 1.4 Kelantan auf „1412“ datiert (`journey.json`, Station 13)
- **Befund:** `journey.json` (Station 13) gibt für Kelantan `arrived: "1412"`, `left: "1412"` an und ordnet dies im Text der **vierten Expedition** zu. Kaiser Yongle befahl die vierte Fahrt jedoch erst im Dezember 1412, und die Flotte lief erst Ende 1413 / Anfang 1414 aus China aus (1413–1415). Ein Anlaufen Kelantans während der vierten Fahrt kann frühestens 1414 stattgefunden haben.
- **Belege:**
  - J. J. L. Duyvendak, „The True Dates of the Chinese Maritime Expeditions in the Early Fifteenth Century“, *T'oung Pao* 34/5 (1939): https://www.jstor.org/stable/4527170
  - Geoff Wade, *Southeast Asia in the Ming Shi-lu* (NUS): http://www.epress.nus.edu.sg/msl/
- **Ersatztext (`journey.json`, Station 13):**
  > `"arrived": "1414", "left": "1414"`

### 1.5 Jemenitische Chronik zu Aden 1419: „Zebras“ statt „Wildesel/Oryx/Geparde“ (`film.json`, `journey.json`)
- **Befund:** `film.json` (Szene 7, Satz 1) und `journey.json` (Station 34) behaupten unter Berufung auf die zeitgenössische jemenitische Rasuliden-Chronik, Sultan al-Nasir Ahmad habe „Korallen, Löwen und Zebras“ (bzw. „Edelkorallen, Leoparden, Löwen und Zebras“) übergeben. Die anonyme Rasuliden-Chronik (*Tārīkh al-dawla al-Rasūliyya*) nennt jedoch Korallenbäume, Oryx-Antilopen, **Wildesel** (*ḥimār waḥsh*), Löwen und gezähmte **Geparde**; „Zebras“ stammen aus chinesischen Tributlisten (bzw. späterer Gleichsetzung mit gestreiften Equiden). Zudem reiste der jemenitische Qadi Wajih al-Din Abd al-Rahman ibn Jumay als Vermittler zwischen Aden und dem Hof (al-Mahatta / Ta'izz / al-Janad).
- **Belege:**
  - Tansen Sen, „The Impact of Zheng He's Expeditions on Indian Ocean Interactions“, *BSOAS* 79/3 (2016): https://doi.org/10.1017/S0041977X16001038
  - Hyunhee Park, *Mapping the Chinese and Islamic Worlds* (Cambridge University Press 2012): https://doi.org/10.1017/CBO9781139088329
- **Ersatztext (`film.json`, Szene 7, Satz 1):**
  > Im Januar 1419 ankern Ming-Schiffe vor Aden, belegt auch durch eine jemenitische Chronik: Sultan al-Nasir Ahmad tauscht Korallen, Löwen und Wildesel gegen Seide.
- **Ersatztext (`journey.json`, Station 34, letzter Satz):**
  > Die Gesandten überbrachten Porzellan, Moschus und golddurchwirkte Seide an den Hof Sultan al-Malik al-Nasir Ahmads und erhielten nach der Chronik Korallen, Oryx, Wildesel, Löwen und Geparde als Gegengaben.

### 1.6 Ma Huans eigene Mekka-Reise als gesicherte Tatsache dargestellt (`film.json`, `story.json`, `dossier.md`, `journey.json`)
- **Befund:** Alle vier Texte behaupten ohne Einschränkung, Hong Bao habe 1432 sieben chinesische Muslime **„mit Ma Huan“ / „darunter Ma Huan“** nach Dschidda und Mekka geschickt (und markieren lediglich Medina als strittig). Ma Huans *Yingyai Shenglan* selbst nennt jedoch nur **„sieben Männer, Dolmetscher und andere“**, ohne Ma Huan als Teilnehmer zu nennen; bereits J. J. L. Duyvendak (*Ma Huan re-examined*, 1933) wies zudem darauf hin, dass Ma Huan den Zamzam-Brunnen fälschlich bei Medina statt in Mekka verortete, und bezweifelte, dass Ma Huan selbst im Hedschas war (während J. V. G. Mills eine Teilnahme verteidigte).
- **Belege:**
  - J. J. L. Duyvendak, *Ma Huan re-examined* (Brill / Archive): https://www.jstor.org/stable/4527170 (sowie Rezension/Edition Mills 1970: https://doi.org/10.1017/S0035869X00130795)
  - Hyunhee Park, *Mapping the Chinese and Islamic Worlds* (Cambridge University Press 2012): https://doi.org/10.1017/CBO9781139088329
- **Ersatztext (`film.json`, Szene 7, Satz 2):**
  > Auf der siebten Fahrt schickt Hong Bao 1432 sieben Gesandte — ob Ma Huan selbst mitreiste, ist strittig — über Dschidda nach Mekka, von wo ein Bild der Kaaba heimkommt.
- **Ersatztext (`story.json`, Fact 8):**
  > Auf der siebten Fahrt entsandte Hong Bao 1432 sieben Männer nach Mekka und brachte eine Zeichnung der Kaaba heim; ob der Chronist Ma Huan selbst mitreiste, ist strittig.

### 1.7 Malindi/Mombasa: Archäologischer Belegwert von Ming-Porzellan überdehnt (`film.json`, `journey.json`)
- **Befund:** `film.json` (Szene 8, Satz 2) formuliert: „Malindi und Mombasa bilden das Südende der Seekarte, belegt durch ausgegrabenes Ming-Porzellan.“ Erstens zeigt die Forschung zur Mao-Kun-Karte (Mills, Ptak), dass *Malin* (*Malinti*) dort südlich von *Manbasa* (Mombasa) steht und die Verortung am Südende kartografisch verzerrt und umstritten ist (Mills erwog sogar Mosambik). Zweitens zeigt Bing Zhao (2015), dass Ming-Porzellanfunde an der Swahili-Küste aus einem jahrhundertelangen mehrseitigen Ozeanhandel stammen und für sich genommen **keinen** direkten Anlauf durch Zheng Hes Schiffe beweisen.
- **Belege:**
  - Bing Zhao, „Chinese-style ceramics in East Africa from the 9th to 16th century“, *Afriques* 6 (2015): https://doi.org/10.4000/afriques.1836
  - Roderich Ptak, „Selected Problems Concerning the ‘Zheng He Map’“, *Journal of Asian History* 53/2 (2019): https://doi.org/10.13173/jasiahist.53.2.0179
- **Ersatztext (`film.json`, Szene 8, Satz 2):**
  > Im Südabschnitt der Seekarte erscheinen Mombasa und Malindi; an der Swahili-Küste bezeugen frühe Ming-Porzellanfunde den weitverzweigten Ozeanhandel.

### 1.8 Vermischung von Longjiang-Werft und Schatzschiff-Werft (`spec.json`, `regions.nanjing`)
- **Befund:** `spec.json` (`regions.nanjing`) nennt ausschließlich die „Werften von Longjiang“ als Bauort der Schatzflotten. Sally Church (2010/2011) zeigt jedoch, dass in Nanjing zwei getrennte Anlagen bestanden: die ältere **Longjiang-Werft** (Hongwu-Zeit, Kriegs- und Küstenschiffe) und die eigens für Zheng Hes Hochseeflotte angelegte **Schatzschiff-Werft** (*Baochuanchang*).
- **Belege:**
  - Sally K. Church, „Two Ming Dynasty Shipyards in Nanjing and their Infrastructure“, *Shipwreck ASIA* (Flinders University 2010/2011): http://www.shipwreckasia.org/wp-content/uploads/Chapter3.pdf
  - Sally K. Church, „Zheng He: An Investigation into the Plausibility of 450-ft Treasure Ships“, *Monumenta Serica* 53 (2005): https://doi.org/10.1179/mon.2005.53.1.001
- **Ersatztext (`spec.json`, `regions.nanjing.note`):**
  > Auf der Schatzschiff-Werft und den Longjiang-Werften am Jangtsekiang entstanden die Hochseeflotten, die ab 1405 ausliefen und 1433 endgültig heimkehrten.

---

## 2. Erfundene, tote oder fehlerhaft zitierte Quellen (Invented, Dead, or Mis-cited Sources)

Keine der 33 Webadressen und DOIs in `sources.json` und `dossier.md` ist frei erfunden oder tot — alle ließen sich verifizieren. Es bestehen jedoch **vier gravierende Zitier- und Belegfehler**:

1. **Verwechslung von Buchrezension und Standardedition (`10.1017/S0035869X00130795`):**
   - `sources.json` (in 5 Einträgen) und `dossier.md` [4] geben für J. V. G. Mills' Standardübersetzung von Ma Huans *Yingyai Shenglan* (1970) die DOI `https://doi.org/10.1017/S0035869X00130795` an. Diese DOI gehört jedoch zu einer nur **dreiseitigen Buchbesprechung** von G. R. Tibbetts im *Journal of the Royal Asiatic Society*.
   - Außerdem nennt `dossier.md` [4] falsche Metadaten (**„Bd. 104, Nr. 1 (1972), S. 78–80“**); tatsächlich erschien Tibbetts' Rezension in **Vol. 105, Issue 1 (1973), pp. 94–96**. Eine dreiseitige Rezension enthält nicht die in `sources.json` daraus abgeleiteten Einzelheiten (etwa Zhu Yunmings Tagesdaten vom November 1432, Ma Huans einzelne Warenlisten oder alle ~500 Toponyme der Mao-Kun-Karte).
   - **Belege:** https://doi.org/10.1017/S0035869X00130795 und https://www.jstor.org/stable/4527170

2. **Falsche Datierung eines Museumsobjekts in `sources.json` (`philamuseum.org/collection/object/181783`):**
   - `sources.json` (`bengal_chittagong_pandua_giraffe_1414`) betitelt das Werk als *„Tribute Giraffe with Attendant (1414, attributed to Shen Du)“*. Das Philadelphia Museum of Art datiert die erhaltene Seidenrolle (Inv. `1977-42-1`) jedoch ins **16. Jahrhundert** (eine spätere Kopie nach dem verlorenen Werk der Yongle-Zeit; in `pictures.md` richtig vermerkt, in `sources.json` verkürzt).
   - **Belege:** https://philamuseum.org/collection/object/181783 und https://doi.org/10.1177/097194580400700101

3. **Widerspruch zwischen Quelle und Behauptung bei `Boni` (`repository.ubd.edu.bn/handle/123456789/4259`):**
   - `sources.json` (`boni_brunei_and_gelam_borneo`) führt Johannes L. Kurz (2014) als Beleg dafür an, dass Boni auf Nordborneo dem heutigen Brunei entspreche und die Station gesichert sei. Kurz argumentiert in diesem Aufsatz jedoch gerade **gegen** eine starre Gleichsetzung von *Boni* mit Brunei und zeigt, dass viele ältere Zuschreibungen unkritisch wiederholt wurden.
   - **Belege:** https://repository.ubd.edu.bn/handle/123456789/4259 und http://www.epress.nus.edu.sg/msl/

4. **Kleinere bibliografische Ungenauigkeiten (`dossier.md` und `sources.json`):**
   - `dossier.md` [9]: Sally Church (2004) umfasst **S. 1–35** (angegeben: `S. 1–37`).
   - `dossier.md` [16]: Roderich Ptak (2019) umfasst **S. 179–219** (angegeben: `S. 179–214`).
   - `dossier.md` [8] / `sources.json`: *Shipwreck ASIA* trägt je nach Ausgabe/Veröffentlichung das Jahr **2010 oder 2011**; `sources.json` lässt bei `10.1017/jch.2022.45` (2023) den Autorennamen (**Yiu Siu**) weg und nennt bei `siddham.network` nur `IN03151` (Persisch) und `IN03152` (Chinesisch), nicht aber `IN03150` (Tamil).
   - **Belege:** https://doi.org/10.1177/097194580400700101, https://doi.org/10.13173/jasiahist.53.2.0179, https://doi.org/10.1017/jch.2022.45, https://siddham.network/

---

## 3. Zweifelhaft (Doubtful)

### 3.1 Besuch von Zheng Hes Hauptflotte in Brunei (*Boni*) 1406 (`journey.json` Station 7, `spec.json`)
- Ming-Quellen belegen ab 1405 Tributgesandtschaften aus *Boni* und 1408 die Reise des Königs Maharaja Karna nach Nanjing, wo er im Oktober 1408 starb; ein Ming-Eunuch (Zhang Qian) geleitete den Thronfolger zurück. Ob aber Zheng Hes Hauptflotte 1406 selbst in Brunei ankerte, ist quellenmäßig nicht gesichert, und selbst die Gleichsetzung von *Boni* mit dem Raum Brunei bleibt in der Forschung umstritten.
- **Belege:** https://repository.ubd.edu.bn/handle/123456789/4259 und http://www.epress.nus.edu.sg/msl/

### 3.2 Ostafrikanische Durchquerung 1415 vs. ab 1417–1419 (`film.json` Szene 8, `journey.json` 41–43)
- `film.json` (Szene 8) datiert das Kapitel „An der Küste Ostafrikas“ auf „1415 bis 1422“. Gesichert erreichten Ming-Geschwader die somalische und kenianische Küste (Mogadischu, Barawa, Zhubu, Malindi) jedoch erst ab der **fünften Fahrt (1417–1419)**; 1415 sandte Malindi auf eigenem oder südasiatischem Weg eine Giraffe, sodass die fünfte Flotte die Gesandten 1417–1419 heimgeleitete.
- **Belege:** https://www.jstor.org/stable/4527170 und https://doi.org/10.1017/S0041977X16001038

### 3.3 Verortung von *Lasa* bei Al-Schihr (`spec.json`, `journey.json` 33, `film.json` 7.0)
- Zwischen Dhofar und Aden ist auf der Mao-Kun-Karte *Lasa* verzeichnet; die Gleichsetzung mit Al-Schihr/Mukalla im Hadramaut ist Mehrheitsmeinung, bleibt wegen abweichender Deutungen (Somalia, Ostarabien) in den Texten korrekt als umstritten markiert.
- **Belege:** https://doi.org/10.13173/jasiahist.53.2.0179 und https://doi.org/10.1017/CBO9781139088329

### 3.4 Persönlicher Besuch in Medina (*Modina*) und Todesort/-jahr Zheng Hes (`journey.json` 36 & 45, `dossier.md`)
- Sowohl der persönliche Weiterzug der sieben Abgesandten von Mekka nach Medina (1432/1433) als auch Zheng Hes Todesort (Calicut/auf See Frühjahr 1433 vs. Nanjing bis 1435) sind in den Quellen nicht eindeutig zu entscheiden und in `dossier.md` und `film.json` zutreffend als strittig gekennzeichnet.
- **Belege:** https://www.britannica.com/biography/Zheng-He und https://doi.org/10.1017/CBO9781139088329

### 3.5 Küstenstationen der Mao-Kun-Karte ohne direkte Belege für eigene Flottenankünfte (`spec.json`, `journey.json`)
- Für Stationen wie Guangzhou, Qiongzhou, Puri (*Wulishita*), Nagapattinam, Honavar, Cambay, Diul-Sind, Gwadar, Qalhat, Ras Hafun und Sokotra belegt die Mao-Kun-Seekarte zwar geografische Kenntnis und Routenführung; ob dort jeweils ein großes Ming-Geschwader ankerte, ist in den Quellen unterschiedlich oder gar nicht direkt dokumentiert (`certain: "likely"` in `journey.json` ist für einige noch zu optimistisch).
- **Belege:** https://www.loc.gov/item/2004633695/ und https://doi.org/10.13173/jasiahist.53.2.0179

---

## 4. Bestätigt (Confirmed)

1. **Herkunft, Gefangennahme und Kastration Ma Hes / Zheng Hes (um 1371, Yunnan 1381–1382, Zhu Di):** Geburt in einer muslimischen Hui-Familie in Kunyang, Gefangennahme und gewaltsame Kastration als Kind bei der Ming-Eroberung Yunnans, Dienst im Haushalt Prinz Zhu Dis und Auszeichnung im *Jingnan*-Bürgerkrieg sind gesichert.
   - **Belege:** http://www.gutenberg-e.org/yang/index.html und https://www.britannica.com/biography/Zheng-He
2. **Zeitrahmen der sieben Expeditionen (1405–1433) und Stelen von Liujiagang und Changle (1431):** Befehl vom 11. Juli 1405, sechs Fahrten unter Yongle, siebte unter Xuande, Bereitstellung in Liujiagang und Changle sowie die beiden Tianfei-Stelen von 1431 sind epigraphisch und annalistisch gesichert.
   - **Belege:** https://www.jstor.org/stable/4527170 und https://afe.easia.columbia.edu/special/china_1000ce_mingvoyages.htm
3. **Mannschaftsstärke (~27.000–28.000 Mann) und Streit um die Größe der Schatzschiffe:** Rund 27.550 Mann auf der siebten Fahrt (Zhu Yunming) und die Kontroverse zwischen späten 44-*Zhang*-Angaben und 2.000-*Liao*-Schiffen (~60–75 m) sind durch Fachstudien belegt.
   - **Belege:** https://doi.org/10.1179/mon.2005.53.1.001 und https://www.jstor.org/stable/41493656
4. **Militärische Gewalt und Eingriffe in Palembang (1407), Java (1407), Kotte/Ceylon (1411) und Samudera (1415):** Zerschlagung und Hinrichtung Chen Zuyis, Tod von 170 Ming-Angehörigen auf Java samt Goldbuße (60.000 auf 10.000 *Liang* reduziert), Erstürmung Kottes mit Verschleppung Alakeshvaras sowie Gefangennahme Sekandars sind durch *Ming Shilu* und die 1431-Stelen belegt.
   - **Belege:** https://www.jstor.org/stable/41493656 und http://www.epress.nus.edu.sg/msl/
5. **Dreisprachige Stele von Galle (Februar 1409):** Chinesische, tamilische und persische Stiftungen an buddhistische, hinduistische und islamische Heiligtümer sind durch das Original im Nationalmuseum Colombo und das Siddham-Korpus gesichert.
   - **Belege:** https://doi.org/10.1515/9780520972100-007 und https://siddham.network/
6. **Malakka als *Guanchang*-Depot und Schutzmacht gegen Siam/Ayutthaya sowie Bengalen-Giraffe (1414) und Jaunpur-Vermittlung (1420):** Alle diplomatischen und militärpolitischen Grundlinien zwischen Siam, Malakka, Bengalen und Jaunpur sind bestätigt.
   - **Belege:** https://doi.org/10.1163/156852006779048372 und https://doi.org/10.1017/S0041977X16001038
7. **Hormus (4. bis 7. Fahrt), Dhofar und jemenitisch-chinesischer Kontakt in Aden (Januar–März 1419):** Durch Ma Huan, *Ming Shilu*, Zhu Yunming und die anonyme Rasuliden-Chronik (Dhu al-Hiddscha 821 / Muharram 822 AH) bestätigt.
   - **Belege:** https://doi.org/10.3406/befeo.2001.3509 und https://doi.org/10.1017/S0041977X16001038
8. **Ende der Fahrten nach Juli 1433, Bao'en-Pagode (1424–1430er), Liu Daxia (um 1477) und Zurückweisung der 1421-These:** Ankunft in Taicang am 7. Juli und Nanjing am 22. Juli 1433 mit Gesandten aus elf Ländern (Empfang September 1433), fiskalisch-politische Einstellung der Flotten und Zurückweisung von Gavin Menzies' Thesen sind Stand der Forschung.
   - **Belege:** https://doi.org/10.1017/jch.2022.45 und https://doi.org/10.1353/jwh.2004.0018

---

## 5. Kartenfehler (Map Mistakes in `spec.json` und `journey.json`)

1. **Seewege als Landwege modelliert (`journey.json` und `spec.json`):**
   - `brunei -> gelam` (Station 7 -> 8), `palembang -> samudera` (Station 10 -> 11) und `malakka -> kelantan` (Station 12 -> 13) tragen in `journey.json` `"next": "land"` und in `spec.json` kein `"sea": true`. Zheng Hes Schiffe segelten jedoch um Borneo, durch die Bangka- und Malakkastraße und entlang der Ostküste der Malaiischen Halbinsel — nicht zu Land über Gebirge und Regenwald.
   - Darüber hinaus fehlt in `spec.json` bei zwölf ausdrücklich als `"next": "sea"` markierten Küstenetappen das Attribut `"sea": true`: `liujiagang–changle`, `changle–guangzhou`, `calicut–honavar`, `honavar–cambay`, `cambay–diul_sind`, `diul_sind–gwadar`, `gwadar–hormus` (Hormus ist eine Insel in der Straße von Hormus!), `qalhat–dhofar`, `dhofar–al_schihr`, `al_schihr–aden`, `mogadischu–juba` und `juba–malindi`.
   - **Belege:** https://www.loc.gov/item/2004633695/ und https://doi.org/10.13173/jasiahist.53.2.0179

2. **Umgekehrte Zickzack-Route am Horn von Afrika (`journey.json`, Stationen 38–41):**
   - `aden (45.03° O, 12.78° N) -> hafun (51.15° O, 10.43° N) -> sokotra (53.92° O, 12.49° N) -> mogadischu (45.34° O, 2.04° N)` springt vom Golf von Aden zuerst nach Ras Hafun an die somalische Küste, danach wieder nach Nordosten zurück nach Sokotra und dann erneut an Ras Hafun vorbei nach Mogadischu. Geografisch und nautisch liegt **Sokotra** östlich vor Kap Guardafui/Ras Hafun auf dem Weg zwischen Südarabien und dem Horn von Afrika (oder wird vor Ras Hafun angelaufen).
   - **Belege:** https://www.loc.gov/item/2004633695/ und https://doi.org/10.13173/jasiahist.53.2.0179

3. **Unbelegte Seelinie `aden -> medina` über Yanbu (`spec.json`, Z. 425):**
   - `spec.json` zieht eine direkte Seeverbindung `aden -> medina` mit der Notiz *„Schifffahrtsweg durch das Rote Meer zum Hafen Yanbu“*. Medina liegt im Binnenland (~160–200 km von Yanbu), und für eine Ming-Seefahrt nach Yanbu fehlt jeder Quellenbeleg; die Gesandtschaft von 1432 segelte auf einem einheimischen Schiff nach **Dschidda** (bei Mekka).
   - **Belege:** https://doi.org/10.1017/CBO9781139088329 und https://doi.org/10.1017/S0035869X00130795

4. **Falsche Koordinaten und Benennung für *Cuilanyu* (`spec.json`, `journey.json` 17):**
   - `andamanen` liegt bei `92.78° O, 12.15° N` (Mittel-/Südandaman) und heißt „Andamanen“, obwohl *Cuilanyu* (November 1432) die **Nikobaren** (~7°–9° N) bezeichnet.
   - **Belege:** https://doi.org/10.13173/jasiahist.53.2.0179 und https://doi.org/10.1017/S0035869X00130795

5. **Chronologische Rücksprünge in `journey.json` und unbenutzter Regionenschlüssel in `film.json`:**
   - Da `journey.json` alle sieben Fahrten in eine geografische Kette zusammenlegt, springen `arrived`/`left` wiederholt zeitlich rückwärts (z. B. 1409 Gelam → 1406 Surabaya → 1409 Malakka → 1414/1412 Kelantan → 1408 Angkor → 1413 Martaban → 1415 Pandua → 1420 Jaunpur → 1409 Galle → 1413 Malé → **1407 Calicut** → 1414 Honavar → 1418 Qalhat → 1432 Mekka → **1422 Aden** → 1418 Hafun → 1433 Calicut).
   - Zudem enthält `film.json` unter `names` den ungenutzten Schlüssel `"kotte": "Kotte"` (in `spec.json` gibt es nur die Region `galle` und das `feature`-Gefecht `Kotte 1411`), und die Gruppe `persischer_golf` („Straße von Hormus und Oman“) umfasst auch `diul_sind` (Indusmündung), `gwadar` (Makran) und `dhofar` (Südoman am Arabischen Meer).
   - **Belege:** https://www.jstor.org/stable/4527170 und https://www.worldhistory.org/article/1334/the-seven-voyages-of-zheng-he/

---

## 6. Fehlende Perspektiven (Missing Perspectives)

1. **Lokale Chroniken und die Sicht der angegriffenen/unterworfenen Gesellschaften:**
   - Fast alle Orts- und Szenentexte (`film.json`, `journey.json`, `spec.json`) folgen der Ming-Perspektive (*Ming Shilu*, Ma Huan, Fei Xin, Zheng Hes Stelen). Die sri-lankischen Chroniken (*Rajavaliya*, *Alakeshvara Yuddhaya*) zu Vira Alakeshvaras Konflikt und Sturz (1411) sowie dem anschließenden Aufstieg Parakramabahus VI. fehlen ebenso wie javanische Perspektiven auf den Paregreg-Bürgerkrieg (1407, *Pararaton*), malaiische Darstellungen in der *Sejarah Melayu* oder lokale Reaktionen in Palembang und Samudera auf Hinrichtungen und die Einsetzung Ming-treuer Herrscher.
   - **Belege:** https://www.jstor.org/stable/41493656 und https://doi.org/10.1017/S0041977X16001038

2. **Tödliche Realität der Kastration, erbliche Zwangsarbeit und Menschenverluste der Mannschaften:**
   - Während `dossier.md` die Zwangsrekrutierung von Handwerkern und Soldaten sowie die Kindeskastration erwähnt, bleiben in `film.json` (der Film spricht nur knapp vom gefangenen und kastrierten Ma He, verliert aber kein Wort über die Zwangsarbeit von Zehntausenden Holzfällern, Werftarbeitern und erblichen Militärhaushalten oder über Todesopfer durch Kastration, Skorbut und Schiffbruch) und `story.json` diese menschlichen Kosten unsichtbar.
   - **Belege:** http://www.gutenberg-e.org/yang/index.html und http://www.shipwreckasia.org/wp-content/uploads/Chapter3.pdf

3. **Rolle unfreier Diener, Versklavter und nicht-chinesischer Seeleute im Indischen Ozean:**
   - Die Texte betonen chinesische Soldaten, muslimische Dolmetscher und fürstliche Gesandtschaften, blenden jedoch arabische, persische, indische und ostafrikanische Lotsen, Ruderer sowie die Zirkulation von Versklavten und Kriegsgefangenen im damaligen Indischen-Ozean-System weitgehend aus (obwohl Zheng Hes Schiffe auf einheimische Lotsen und in den 1432er Rotmeer-Etappen ausdrücklich auf regionale Schiffe angewiesen waren).
   - **Belege:** https://doi.org/10.1017/CBO9781139088329 und https://doi.org/10.4000/afriques.1836
