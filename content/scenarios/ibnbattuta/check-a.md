# CHECK A — Unabhängige Prüfung: Die Reisen des Ibn Battuta (`ibnbattuta`)

Geprüft wurden alle Sachaussagen, Daten, Koordinaten, Routen und Quellenangaben in:
- `content/scenarios/ibnbattuta/film/film.json`
- `content/scenarios/ibnbattuta/film/story.json`
- `content/scenarios/ibnbattuta/film/direction.json` (Karten-, Etappen- und Routenprüfung)
- `content/scenarios/ibnbattuta/spec.json`
- `content/scenarios/ibnbattuta/dossier.md`
- `content/scenarios/ibnbattuta/journey.json`
- `content/scenarios/ibnbattuta/sources.json` (Abgleich der Belegstellen und URLs)

Die Sachprüfung erfolgte unabhängig über eigene Web- und Primärtextrecherchen (Gibb-Ausgaben, UC Berkeley ORIAS, Encyclopædia Britannica, Encyclopædia Iranica, BnF Gallica, Library of Congress, Met Museum, UNESCO, Fachliteratur), bevor die angegebenen Quellenlinks kontrolliert wurden.

---

## 1. Fehler (`errors`)

### E1. Vater und Sohn starben nicht am Schwarzen Tod von 1348 (`dossier.md`)
- **Fundstelle:** `content/scenarios/ibnbattuta/dossier.md`, Zeile 46 (*Der Schwarze Tod (1348–1350)*):
  > „Der Seuche fielen unter anderem sein Vater, ein Sohn und wenige Monate vor seiner Heimkehr nach Tanger auch seine Mutter zum Opfer; Marrakesch fand er 1350 weitgehend verödet vor [1][27][28].“
- **Befund:** Sachlich falsch. Nach Ibn Battutas eigenem Bericht in der *Rihla* erfuhr er 1348 in Damaskus von einem Gelehrten aus Tanger, dass sein Vater bereits **fünfzehn Jahre zuvor** (um 1333/1334) gestorben war, und ein weiterer Reisender berichtete ihm, dass ein in Damaskus zurückgelassener Sohn (geb. 1326) im Alter von zehn bzw. zwölf Jahren (um 1336–1338) verstorben sei. Weder sein Vater noch dieser Sohn fielen der Pest von 1348 zum Opfer; allein seine Mutter starb wenige Monate vor seiner Rückkehr nach Tanger (1349) an der Pest. (In `film.json`, Szene 8 Satz 3, und `journey.json`, `n=56`, stehen die Todesfälle korrekt ohne explizite Pestzuschreibung, sind aber durch den Kontext missverständlich platziert.)
- **Belege:**
  - https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/return-home-1346-1349
  - https://archive.org/details/pli.kerala.rare.27987
- **Deutscher Ersatzvorschlag (ähnliche Länge):**
  > „In Damaskus erfuhr er 1348 zudem, dass sein Vater schon fünfzehn Jahre zuvor und ein dort geborener Sohn im Kindesalter gestorben waren; der Seuche fiel wenige Monate vor seiner Heimkehr nach Tanger auch seine Mutter zum Opfer, und Marrakesch fand er 1350 weitgehend verödet vor [1][27][28].“

### E2. Unterbringung in Mogadischu im „Palast“ statt im Studentenhaus (`journey.json`, `film.json`)
- **Fundstelle:**
  - `content/scenarios/ibnbattuta/journey.json`, `n=12` (Zeile 147): „Als Rechtsgelehrter wurde er im Palast des Sultans untergebracht und feierlich bewirtet.“
  - `content/scenarios/ibnbattuta/film/film.json`, Szene 3 Satz 1 (Zeile 34): „Über Zeila am Horn von Afrika erreicht er die Hafenstadt Mogadischu, die feine Gewebe ausführt und ihn als Rechtsgelehrten im Palast bewirtet.“
- **Befund:** Ungenau bzw. fehlerhaft in `journey.json`. In Mogadischu wurde Ibn Battuta als Rechtsgelehrter zunächst dem Sultan (Scheich Abu Bakr) im Palast vorgestellt; der Herrscher wies ihm als Quartier jedoch ausdrücklich das **Studentenhaus** (*dar al-talaba*, ein Gästehaus für Religionsschüler in Palastnähe) zu und ließ ihm die Speisen aus der Palastküche dorthin senden. Er wohnte also nicht im Palast selbst.
- **Belege:**
  - https://sourcebooks.fordham.edu/source/1354-ibnbattuta.asp
  - https://archive.org/details/pli.kerala.rare.27987
  - https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/red-sea-east-africa-and-arabian-sea-1328-1330
- **Deutscher Ersatzvorschlag (ähnliche Länge):**
  - Für `journey.json` (`n=12`):
    > „Über Zeila am Horn von Afrika segelte Ibn Battuta nach Mogadischu, einer blühenden Hafenstadt mit reger Tuchweberei. Nach seiner Vorstellung beim Sultan wurde er als Rechtsgelehrter im benachbarten Studentenhaus untergebracht und aus dem Palast feierlich bewirtet.“
  - Für `film.json` (Szene 3, Satz 1):
    > „Über Zeila am Horn von Afrika erreicht er die Hafenstadt Mogadischu, die feine Gewebe ausführt und ihn als Rechtsgelehrten auf Geheiß des Sultans fürstlich bewirtet.“

### E3. Widerspruch zu Gibraltar 1350: tatsächlicher Verteidigungszug vs. Reise nach Ende der Belagerung (`dossier.md`, `spec.json`)
- **Fundstelle:**
  - `content/scenarios/ibnbattuta/dossier.md`, Zeile 37: „1350 setzte er zur Verteidigung Gibraltars nach Al-Andalus über und bereiste Ronda, Málaga und das nasridische Granada [1][28].“
  - `content/scenarios/ibnbattuta/spec.json`, Zeile 318 (`granada`): „Nach einem Zug zur Verteidigung Gibraltars besuchte Ibn Battuta 1350 das nasridische Granada…“
- **Befund:** Widerspruch innerhalb des Szenarios und Verwechslung von Absicht und Ereignis. `film.json` (Szene 8 Satz 4) und `journey.json` (`n=63`) stellen korrekt dar, dass Ibn Battuta erst **nach dem Pesttod König Alfons’ XI. von Kastilien** (26. März 1350) übersetzte, als die Belagerung bereits aufgehoben und Gibraltar außer Gefahr war. Er hatte sich in Marokko zwar einer Freiwilligentruppe zur Verteidigung Gibraltars anschließen wollen, erkrankte aber zunächst bzw. traf erst nach dem Abzug des kastilischen Heeres ein; zu einer militärischen Verteidigung kam es für ihn nicht.
- **Belege:**
  - https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/al-andalus-and-morocco-1349-1350
  - https://archive.org/details/pli.kerala.rare.27987
- **Deutscher Ersatzvorschlag (ähnliche Länge):**
  - Für `dossier.md` (Zeile 37):
    > „1350 wollte er sich der Verteidigung Gibraltars anschließen, traf aber erst nach dem Pesttod König Alfons’ XI. ein und bereiste Ronda, Málaga und das nasridische Granada [1][28].“
  - Für `spec.json` (`granada`, Zeile 318):
    > „Nachdem der Pesttod König Alfons’ XI. die Belagerung Gibraltars beendet hatte, besuchte Ibn Battuta 1350 das nasridische Granada und begegnete dort dem jungen Gelehrten Ibn Dschuzaiy, der später seine Rihla niederschrieb.“

### E4. Verbleib der Schiffe und Versklavten beim Sturm vor Calicut (`film.json`)
- **Fundstelle:** `content/scenarios/ibnbattuta/film/film.json`, Szene 6 Satz 1 (Zeile 70):
  > „Im Pfefferhafen Calicut zerschellen die Dschunken der Gesandtschaft im Sturm; Gefährten, Geschenke und die versklavten Menschen an Bord ertrinken.“
- **Befund:** Zu pauschal verkürzt. Nach Ibn Battutas Bericht wurden in Calicut zwei Schiffe beladen: Eine große Dschunke (mit den kaiserlichen Geschenken, den Gesandten und den vom Sultan entsandten Versklavten) zerschellte vor dem Hafen im Sturm; ein kleineres Begleitschiff (*Kakam*), das Ibn Battutas eigene Habe, seine Gefährten und versklavten Dienerinnen trug, ging im Hafen nicht unter, sondern wurde auf das offene Meer abgetrieben (und ging ihm später in Südostasien verloren). Es zerschellten also nicht pauschal „die Dschunken“ samt allen an Bord im Hafen.
- **Belege:**
  - https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/escape-delhi-maldive-islands-and-sri-lanka-1341-1344
  - https://archive.org/details/pli.kerala.rare.27987
- **Deutscher Ersatzvorschlag (ähnliche Länge):**
  > „Im Pfefferhafen Calicut zerschellt die Hauptdschunke im Sturm, Geschenke und Versklavte ertrinken; das Schiff mit seiner Habe wird auf See abgetrieben.“

### E5. Fehlbehauptung über Inhalt von `dossier.md` (`sources.json`)
- **Fundstelle:** `content/scenarios/ibnbattuta/sources.json`, Anspruch `c15_delhi_qadi_muhammad_bin_tughluq_1334_1341`, Feld `note` (Zeile 444):
  > „Note that the Rihla manuscript gives 743 AH (1342) while Dunn/ORIAS adjust departure from Delhi to summer 1341; both are explained in dossier.md.“
- **Befund:** Falschangabe. `dossier.md` erklärt den Datierungsunterschied zwischen dem überlieferten Hijri-Datum (Safar 743 d. H. / Juli 1342) und der korrigierten Chronologie (Sommer 1341) an keiner Stelle, sondern nennt in Zeile 31 schlicht „1341“ (während die Überschrift von Etappe 5 „1333–1342“ und die von Etappe 6 „1342–1345“ angibt).
- **Belege:**
  - https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/delhi-capital-muslim-india-1334-1341
  - https://www.britannica.com/biography/Ibn-Battuta
- **Deutscher Ersatzvorschlag (falls `sources.json` korrigiert wird; Anmerkung bleibt intern auf Englisch üblich):**
  > „Note: The Rihla text dates the departure from Delhi to Safar 743 AH (July 1342), whereas Dunn/ORIAS adjust it to summer 1341; dossier.md currently mentions only 1341 without explaining this discrepancy.“

---

## 2. Erfundene oder tote Quellen (`invented or dead sources`)

Bei der Überprüfung aller in `sources.json` und `dossier.md` genannten URLs zeigten sich folgende fehlerhafte, tote oder inhaltlich abweichende Nachweise:

1. **Tote / thematisch falsche URL zum Metropolitan Museum of Art (`sources.json` `c25`, `dossier.md` Nr. 30):**
   - Angegeben: `https://www.metmuseum.org/toah/ht/08/wa/ht08wa.htm` mit Titel *„Western and Central Sudan, 1000–1400 A.D.“*.
   - Befund: Die alten statischen `.htm`-Pfade der *Heilbrunn Timeline of Art History* wurden vom Met Museum umgestellt; zudem kodierte `08/wa` im alten Schema *West Asia, 1400–1600*, nicht West- und Zentralsudan 1000–1400. Die tatsächlich gültige URL dieses Artikels lautet `https://www.metmuseum.org/toah/ht/?period=07&region=afu`.
   - Belege:
     - https://www.metmuseum.org/toah/ht/?period=07&region=afu
     - https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/journey-mali-1350-1351

2. **Nicht-kanonische URL und falscher Quellentyp bei der Library of Congress (`sources.json` `c34`):**
   - Angegeben: `https://www.loc.gov/item/wdl07470/` (im Anspruch `c34` für Ibn Dschuzaiys Lebensdaten `1321–1357` herangezogen).
   - Befund: Der kanonische Library-of-Congress-Eintrag für die ehemalige World-Digital-Library-Nummer `wdl.7470` lautet `https://www.loc.gov/item/2021666192/` bzw. der persistente Handle `https://hdl.loc.gov/loc.wdl/wdl.7470`. Zudem handelt es sich dabei um einen Kairoer Druck von 1904 (Al-Ihsan-Druckerei, Vorlage Bibliotheca Alexandrina), nicht um eine mittelalterliche Handschrift.
   - Belege:
     - https://www.loc.gov/item/2021666192/
     - https://hdl.loc.gov/loc.wdl/wdl.7470

3. **Teilweise unverifizierte oder nicht nachgewiesene Einzelbehauptungen in `sources.json` (`c30`, `c31`) und nicht direkt prüfbare KBR-URL (`c32`):**
   - In `c30` erwähnt die Behauptung explizit al-Wasitis Makamen-Handschrift von 1237 (`BnF Arabe 5847`), doch keine der beiden in `c30` aufgeführten URLs (Met-Astrolabium 91.1.535 und ORIAS Ostafrika) belegt die Signatur `BnF Arabe 5847` oder das Jahr 1237 für al-Wasiti direkt.
   - In `c31` nennt die Behauptung das Präge-/Druckjahr „1287 onward“ für *baochao*-Banknoten auf Bronzeplatten; die drei angegebenen Quellen (Met-Porzellanteller 1991.253.35, UNESCO Quanzhou, Gibb 1929) enthalten diese spezifische Datierung der Bronzedruckplatten von 1287 nicht explizit.
   - Für `https://uurl.kbr.be/bib/10729630` (`c32`) ließ sich über die Websuche kein direkter Treffer auf den exakten KBR-Katalog-Permalink verifizieren (die KBR-Signatur `MS 13076-77` für Gilles li Muisis und Pierart dou Tielts Pestminiatur fol. 24v ist über KIK-IRPA/BALaT und Sekundärliteratur bestätigt, die konkrete URL `uurl.kbr.be/bib/10729630` bleibt jedoch ungeprüft).
   - Belege:
     - https://balat.kikirpa.be/photo.php?path=X004175&objnr=20049662
     - https://www.metmuseum.org/art/collection/search/42495
     - https://www.metmuseum.org/art/collection/search/444408

4. **Übrige URLs in `sources.json` und `dossier.md`:**
   - Die übrigen Referenzen (Fordham Sourcebook, Archive.org `pli.kerala.rare.27987`, Encyclopædia Iranica, Britannica, BnF Gallica `btv1b52521475z` und `btv1b52509636n`, ORIAS-Module unter `resources-teachers` und `resources-educators`, Cambridge Core Elad 1987 & Janicsek 1929, Qantara.de, Medieval Slavery Project, UNESCO 144/1561/119, Cairn.info Fauvelle/Hirsch 2003, Palethnologie DOI `10.4000/palethnologie.6320`, Met Museum Objekte `447002`, `449537`, `444408`, `42495`, KIK-IRPA `20049662`, Web-Archive-Kopie von Hrbek 1962) sind real existierende Veröffentlichungen, deren Inhalte mit den zitierten Grundaussagen übereinstimmen.

---

## 3. Zweifelhaftes und wissenschaftlich Umstrittenes (`doubtful`)

1. **Bezeichnung „Neu-Sarai“ für den Aufenthalt 1332–1333 (`film.json`, `spec.json`, `journey.json`, `dossier.md`, `story.json`):**
   - Das Szenario nennt die Wolga-Metropole durchgängig **Neu-Sarai** (*Sarai al-Jadid*). Ibn Battuta selbst spricht 1332/1333 von *al-Sara* bzw. *Sarai Baraka*, und Münzfunde mit der Bezeichnung *Saray al-Jadid* setzen erst um 1342 unter Dschānī Beg ein. In der Forschung ist umstritten, ob Ibn Battuta **Alt-Sarai** (Selitrennoje) oder die im Ausbau begriffene Residenz **Neu-Sarai** (Zarew) beschrieb.
   - Belege:
     - https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/lands-golden-horde-chagatai-1332-1333
     - https://www.britannica.com/biography/Ibn-Battuta

2. **„Kein Tagebuch“ / Erinnerung ohne Notizen (`story.json` Zeile 24, `film.json` Szene 9 Satz 4):**
   - `story.json` behauptet kategorisch: *„Ibn Battuta führte unterwegs kein Tagebuch. Fast dreißig Jahre Erinnerungen diktierte er erst ab 1354 in Fès aus dem Gedächtnis.“* Zwar ist belegt, dass er kein fortlaufendes Feldbuch nach Fès heimbrachte, doch vermerkt die Forschung (und die *Rihla* selbst bei den Überfällen/Schiffbrüchen in Indien), dass unterwegs entstandene Notizen oder Aufzeichnungen bei Raub und Schiffbruch verlorengingen – ein völliges Fehlen jeglicher Notizen unterwegs ist daher zu absolut formuliert.
   - Belege:
     - https://www.iranicaonline.org/articles/ebn-batouta
     - https://www.loc.gov/item/2021666192/

3. **Berufsbezeichnung „Rechtsgelehrter“ beim Aufbruch mit 21 Jahren (`film.json` Szene 1 Satz 0, `journey.json` `n=1`):**
   - Beim Aufbruch aus Tanger im Juni 1325 war Ibn Battuta ein einundzwanzigjähriger (nach Mondjahren zweiundzwanzigjähriger) Rechtsstudent aus einer Qadi-Familie, der seine eigentliche juristische Ausbildung erst unterwegs in Tunis, Kairo, Damaskus und Mekka vertiefte, ehe er als Qadi amtierte.
   - Belege:
     - https://www.iranicaonline.org/articles/ebn-batouta
     - https://sourcebooks.fordham.edu/source/1354-ibnbattuta.asp

4. **Konstantinopel-Reise und Prinzessin Bayalun (`film.json`, `journey.json`, `spec.json`, `dossier.md`):**
   - In `journey.json` (`n=26`) korrekt als `traditional` und in `dossier.md` als diskutiert markiert, in `film.json` (Szene 4 Satz 4) jedoch als schlichtes Faktum erzählt: Weder die Identität „Bayaluns“ als uneheliche Tochter Andronikos’ III. noch der stark komprimierte Zeitplan der Reise von der Wolga an den Bosporus im Herbst/Winter 1332 lassen sich aus byzantinischen Quellen bestätigen.
   - Belege:
     - https://web.archive.org/web/20221007120338/https://kramerius.lib.cas.cz/search/i.jsp?pid=uuid:65a4a519-3e45-11e1-bdd3-005056a60003
     - https://www.britannica.com/biography/Ibn-Battuta

5. **Ostafrika-Chronologie (1328–1330 vs. 1330–1332), Sanaa, Khorasan-Reihenfolge und „120 000 km“:**
   - Die Datierung von Etappe 3 (`1328–1330` nach Dunn/ORIAS gegenüber `1330–1332` nach dem Wortlaut der *Rihla*), der Abstecher nach Sanaa sowie die verworrene Reihenfolge der Städte in Chorasan (1333) sind umstritten; die Angabe „rund 120 000 Kilometer“ (`dossier.md`) summiert die behaupteten – einschließlich der angezweifelten – Etappen.
   - Belege:
     - https://www.iranicaonline.org/articles/ebn-batouta
     - https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/red-sea-east-africa-and-arabian-sea-1328-1330
     - https://web.archive.org/web/20221007120338/https://kramerius.lib.cas.cz/search/i.jsp?pid=uuid:65a4a519-3e45-11e1-bdd3-005056a60003

6. **China-Inlandsreise, Qaqula/Tawalisi, Bulghar und Niani:**
   - Alle vier großen Streitpunkte (Quanzhou als `traditional` vs. Ablehnung von Khanbaliq und Bedenken bei Guangzhou/Hangzhou; Unmöglichkeit des Bulghar-Abstechers; Unbestimmbarkeit von *Tawalisi* und Lage von *Qaqula*; Ablehnung der Gleichsetzung von Malis Hauptstadt mit Niani in Guinea) sind im Szenario überwiegend sauber als umstritten bzw. widerlegt ausgewiesen (`disputed`). Lediglich in `film.json` Szene 7 Satz 2 („nach eigenem Bericht“) und Satz 3 („will … erreicht haben“) bleibt für Hörer offen, dass selbst die Ankunft in Südchina von Radikalskeptikern wie Ralf Elger angezweifelt wird.
   - Belege:
     - https://de.qantara.de/inhalt/der-arabische-forschungsreisende-ibn-battuta-zeitzeuge-oder-plagiator
     - https://doi.org/10.4000/palethnologie.6320
     - https://www.cambridge.org/core/journals/journal-of-the-royal-asiatic-society/article/ibn-batutas-journey-to-bulghar-is-it-a-fabrication/9D1E8F6CEB6FA5FEFEA719D3EC58253E

7. **Abfassung und Todesjahr (`dossier.md`, `film.json`, `story.json`):**
   - Vollendung des Diktats im Dezember 1355 (3. Dhu l-Hiddscha 756 d. H.) und älteste erhaltene Teilhandschrift BnF `Arabe 2291` (Safar 757 d. H. / Februar 1356, Teilautograph Ibn Dschuzaiys) sind gut belegt; das Todesjahr Ibn Battutas (1368/1369 vs. 1377 in anderen arabischen Notizen) ist in `dossier.md` ehrlich als Alternative erwähnt, in `film.json` nur mit „um 1368“.
   - Belege:
     - https://gallica.bnf.fr/ark:/12148/btv1b52521475z
     - https://www.iranicaonline.org/articles/ebn-batouta

---

## 4. Bestätigtes (`confirmed`)

Folgende zentrale Tatsachen des Szenarios sind durch unabhängige wissenschaftliche Quellen und Editionen bestätigt:

- **Geburt, Aufbruch und Nordafrika-Route (1304, 1325–1326):** Geburt am 25. Februar 1304 (17. Radschab 703 d. H.) in Tanger, Aufbruch am 14. Juni 1325 (2. Radschab 725 d. H.), Reise über Tlemcen, Bidschaja und Tunis (Karawanen-Qadi), Tripolis, Barqa und Alexandria nach Kairo unter Sultan an-Nasir Muhammad sowie Abbruch in Aidhab infolge des Bedscha-Aufstands.
  - Belege: https://www.iranicaonline.org/articles/ebn-batouta · https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/across-north-africa-cairo-1325
- **Levante, Mekka, Ilchanat und Textübernahmen (1326–1327):** Reise über Gaza, Hebron, Jerusalem und Damaskus nach Medina und Mekka; Weiterreise in den Irak und nach Westpersien unter Ilchan Abu Sa’id (Bagdad, Täbris); umfangreiche Textübernahmen aus Ibn Dschubair und al-Abdari in den Beschreibungen von Palästina, Damaskus, Medina und Mekka.
  - Belege: https://www.cambridge.org/core/journals/journal-of-the-royal-asiatic-society/article/abs/description-of-the-travels-of-ibn-battuta-in-palestine-is-it-original/0677595FE0D2D7B24EA02CA7CA1BE1A0 · https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/iraq-and-persia-1326-1327
- **Swahili-Küste, Kilwa und Sklavenzüge:** Besuch in Zeila, Mogadischu, Mombasa und Kilwa Kisiwani (südlichster Punkt), Würdigung der Architektur/Großzügigkeit und ausdrückliche Dokumentation regelmäßiger Raub- und Sklavenzüge Sultan al-Hasans gegen die nichtmuslimische Festlandbevölkerung; Rückfahrt über Zafar, Neu-Hormus, Bahrain und Al-Ahsa.
  - Belege: https://medievalslavery.org/ibn-battuta-on-slaves-at-kilwa/ · https://whc.unesco.org/en/list/144
- **Anatolien, Akhi-Bruderschaften und Versklavtenkauf:** Durchquerung Anatoliens über Alanya, Konya bis Sinop, Gastfreundschaft der Akhi-Zünfte und wiederholter Kauf bzw. Besitz versklavter Menschen durch Ibn Battuta selbst.
  - Belege: https://medievalslavery.org/ibn-battuta-travels-rihlat/ · https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/anatolia-1330-1331
- **Zentralasien und Ankunft am Indus (12. September 1333):** Zug durch die Ustjurt-Wüste nach Urgentsch, Besuch bei Tarmaschirin, Überquerung des Hindukusch (inklusive Kälteüberquerung) und Ankunft am Indus am 1. Muharram 734 d. H. (12. September 1333).
  - Belege: https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/lands-golden-horde-chagatai-1332-1333 · https://web.archive.org/web/20221007120338/https://kramerius.lib.cas.cz/search/i.jsp?pid=uuid:65a4a519-3e45-11e1-bdd3-005056a60003
- **Delhi, Malediven, Sri Pada, Madurai und Bengalen (1334–1345):** Siebenjähriges Richteramt unter Sultan Muhammad bin Tughluq, Gesandtschaft mit 200 Versklavten als diplomatischem Geschenk, Überfall nahe Kol und Zug über Daulatabad nach Cambay, Sturmkatastrophe bei Calicut, Oberrichteramt auf Malé unter Sultanin Khadidscha, Pilgerfahrt auf den Sri Pada unter Arya Chakravarti, Zeuge von Pfählungen und Massakern in Madurai unter Ghiyath ad-Din, Besuch bei Schah Dschalal in Sylhet und Einschiffung in Sonargaon.
  - Belege: https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/delhi-capital-muslim-india-1334-1341 · https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/escape-delhi-maldive-islands-and-sri-lanka-1341-1344
- **Sumatra und der Schwarze Tod (1345–1349):** Empfang in Samudra-Pasai unter Sultan al-Malik az-Zahir; Erleben der Pest 1348 in Damaskus (2 000–2 400 Tote täglich als *Rihla*-Angabe, gemeinsame Bittprozession von Muslimen, Christen und Juden), Kairo und Rückkehr über Sardinien nach Fès/Tanger 1349.
  - Belege: https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/through-strait-malacca-china-1345-1346 · https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/return-home-1346-1349
- **Granada, Sahara, Mali, Takedda und Heimkehr (1350–1354):** Begegnung mit Ibn Dschuzaiy in Granada 1350; Zug über Sidschilmasa und die Salzwüste von Taghaza (Häuser aus Steinsalz, Zwangsarbeit Versklavter) an den Hof Mansa Sulaymans (8 Monate), Timbuktu, Nigerfahrt nach Gao, Kupferminen von Takedda und Rückreise im September 1353 in einer Karawane mit rund 600 versklavten Frauen über Tuwat (Buda) nach Fès Anfang 1354.
  - Belege: https://medievalslavery.org/ibn-battuta-travels-rihlat/ · https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/journey-mali-1350-1351 · https://whc.unesco.org/en/list/119

---

## 5. Karten- und Routenfehler (`map mistakes`)

1. **Vertauschte Reihenfolge von Isfahan und Schiras auf der gezeichneten Route (`direction.json`):**
   - In `direction.json`, Szene 2 Satz 2 (Zeile 96), verläuft die Route von Basra (`[47.78, 30.51]`) zuerst nach **Schiras** (`[52.53, 29.61]`), danach nördlich nach **Isfahan** (`[51.67, 32.65]`) und erst dann nach Bagdad (`[44.40, 33.33]`). Historisch reiste Ibn Battuta laut *Rihla*, `dossier.md` (Zeile 25) und `journey.json` (`n=7`) umgekehrt von Basra über **Isfahan** nach **Schiras** und von dort zurück nach Bagdad.
   - Belege:
     - https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/iraq-and-persia-1326-1327
     - https://archive.org/details/pli.kerala.rare.27987

2. **Vorzeitige Einzeichnung von „Neu-Sarai“ vor Bulghar und Konstantinopel (`journey.json`, `direction.json`, `film.json`):**
   - `journey.json` (`n=22` und `n=24`), `film.json` (Szene 4 Satz 2) und `direction.json` (Szene 4 Satz 2, Zeile 175) lassen Ibn Battuta bereits **vor** dem (angeblichen) Bulghar-Abstecher und **vor** der Reise nach Konstantinopel nach „Neu-Sarai“ (`[45.73, 48.72]`) ziehen. Tatsächlich traf er Özbeg Khan zunächst im Sommerlager bei **Bisch Dagh** im Nordkaukasus, zog von dort nach **Astrachan** (Haddsch Tarchan) und begleitete Prinzessin Bayalun nach Konstantinopel; erst auf der Rückreise im Winter 1332/1333 besuchte er die Hauptstadt **Sarai** an der unteren Wolga. Zudem liegen die Koordinaten `[45.73, 48.72]` rund 27 km östlich von Zarew (traditionell Neu-Sarai, `~45.37° E, 48.67° N`), während Alt-Sarai (Selitrennoje, `~47.45° E, 47.17° N`) rund 215 km südöstlich liegt.
   - Belege:
     - https://archive.org/details/pli.kerala.rare.27987
     - https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/lands-golden-horde-chagatai-1332-1333

3. **Fehlende Seekennzeichnung auf der Swahili-Route (`spec.json`):**
   - In `spec.json` Zeile 379 trägt die Verbindung `{"a": "mogadischu", "b": "kilwa"}` **kein** `"sea": true`, obwohl die Reise von Mogadischu über Mombasa zur Inselstadt Kilwa Kisiwani eine Seefahrt per Dau war (wie in `journey.json` `n=12` mit `"next": "sea"` und in `direction.json` Szene 3 Satz 2 mit `"sea"` und `"boat"` korrekt dargestellt).
   - Belege:
     - https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/red-sea-east-africa-and-arabian-sea-1328-1330
     - https://whc.unesco.org/en/list/144

4. **Leichte Ortsabweichung bei `buda` in Tuwat und `trail`-Darstellung zwischen Quanzhou und Guangzhou (`spec.json`, `direction.json`):**
   - Die Koordinaten von `buda` (`lon: -0.28, lat: 27.87` in `spec.json` und `journey.json`) entsprechen genau der heutigen Provinzhauptstadt **Adrar** in Algerien; die historische Oasensiedlung **Buda (Bouda)** liegt rund 25 km nordwestlich bei etwa `28.01° N, -0.50° W`.
   - In `direction.json` Szene 7 Satz 3 (Zeile 286) wird der Abschnitt Quanzhou–Guangzhou–Hangzhou–Khanbaliq als durchgehender `trail` (Land-/Binnenpfad) gezeichnet, obwohl die *Rihla* für Quanzhou–Guangzhou eine Küsten-/Seefahrt ansetzt (und `journey.json` `n=43` `"next": "river"` angibt).
   - Belege:
     - https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/journey-mali-1350-1351
     - https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/through-strait-malacca-china-1345-1346

---

## 6. Fehlende Perspektiven (`missing perspectives`)

1. **Stimmen und Lebenswelten der Versklavten und Unterworfenen:**
   - Zwar benennt das Szenario Versklavung, Sklavenjagden (Kilwa), Zwangsarbeit (Taghaza, Takedda) und Sklaventransporte (Delhi-Gesandtschaft, 600 Frauen aus Takedda) erfreulich offen; dennoch erscheinen diese Menschen nahezu ausschließlich als stumme Opfergruppen oder Zahlenangaben aus der Perspektive des versklavenden Rechtsgelehrten. Kontext zur Herkunft der Verschleppten (etwa der ostafrikanischen Binnenvölker, der *Zandsch*, der griechischen Kriegsgefangenen in Westanatolien oder der westafrikanischen Frauen im Transsahara-Handel) und zum Weiterleben dieser Menschen am Zielort fehlt.
   - Belege:
     - https://medievalslavery.org/ibn-battuta-on-slaves-at-kilwa/
     - https://medievalslavery.org/ibn-battuta-travels-rihlat/

2. **Eigenperspektive nichtmuslimischer und lokaler Gesellschaften (Byzanz, Indien, Ceylon, Yuan-China, Westafrika):**
   - Gesellschaften außerhalb des *Dar al-Islam* – sowie nichtarabische Traditionen innerhalb Westafrikas – erscheinen fast ausschließlich durch Ibn Battutas Befremden oder Moralurteil (etwa seine Ablehnung chinesischer Bräuche, seine Empörung über die Kleidung von Frauen auf den Malediven und in Mali oder der Konflikt in Madurai nur durch das Brennglas von Ghiyath ad-Dins Gräueltaten). Es fehlen eigenständige Einordnungen der jeweiligen politischen und religiösen Ordnungen (z. B. buddhistisch-hinduistische Pilgertradition am Sri Pada, spätbyzantinischer Bürgerkriegskontext unter Andronikos III., Krise der späten Yuan-Dynastie unter Toghon Temür, einheimische Mande-Überlieferungen und Archäologie zum Mali-Reich jenseits des Niani-Streits).
   - Belege:
     - https://www.cairn.info/revue-afrique-et-histoire-2003-1-page-75.htm
     - https://doi.org/10.4000/palethnologie.6320
     - https://afe.easia.columbia.edu/mongols/

3. **Literarische und politische Agenda der *Rihla*-Redaktion durch Ibn Dschuzaiy und den Merinidenhof:**
   - Über den Hinweis auf Textentlehnungen aus Ibn Dschubair und al-Abdari hinaus bleibt im Film und den Stationstexten unterbelichtet, dass die *Rihla* 1355 in Fès als höfisches Prestigewerk im Auftrag Sultan Abu Inans entstand: Die Darstellung von Ordnung, Gelehrtenprestige und idealer islamischer Herrschaft dient immer auch der merinidischen Repräsentation.
   - Belege:
     - https://de.qantara.de/inhalt/der-arabische-forschungsreisende-ibn-battuta-zeitzeuge-oder-plagiator
     - https://www.cairn.info/revue-afrique-et-histoire-2003-1-page-75.htm
