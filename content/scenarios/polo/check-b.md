# Unabhängige Gegenprüfung und Schlichtung (Check B): `polo` — Die Reise des Marco Polo (1271–1295)

Geprüft und geschlichtet am 2026-12-16. Zuerst wurden unabhängig – vor der Lektüre von `content/scenarios/polo/check-a.md` (`check.md` liegt nicht vor) – die zwanzig wichtigsten historischen Behauptungen des Szenarios anhand von Primärquellen in wissenschaftlichen Ausgaben, Museums- und Archivbeständen sowie Fachliteratur geprüft. Anschließend wurde `check-a.md` Punkt für Punkt gegengeprüft und jede Abweichung an den Quellen sowie an der technischen Spezifikation des Spiels entschieden.

---

## Teil I: Eigene Vorabprüfung der zwanzig wichtigsten Behauptungen (vor Lektüre von `check-a.md`)

1. **Lebensdaten, Aufbruch 1271 und Rückkehr 1295 (`c01`) — Bestätigt.** Geburt Marco Polos um 1254, Aufbruch 1271 mit Vater Niccolò und Onkel Maffeo (Matteo) aus Venedig, Rückkehr 1295 nach 24 Jahren.
   - Belege: https://www.gutenberg.org/files/10636/10636-h/10636-h.htm (*Prologue*, Kap. X, XIX) · https://www.treccani.it/enciclopedia/marco-polo_(Dizionario-Biografico)/ · https://www.iranicaonline.org/articles/polo-marco
2. **Erste Reise von Niccolò und Maffeo Polo 1260–1269 (`c02`) — Im Kern aus dem Prolog überliefert, Rahmenbedingungen unabhängig bestätigt.** Handelsstützpunkte der Familie in Konstantinopel und Soldaia (Krim) sowie die Sedisvakanz nach dem Tod Papst Clemens' IV. (November 1268 bis September 1271) sind urkundlich gesichert; die Audienz bei Kublai Khan und dessen Bitte um Lampenöl vom Heiligen Grab sowie hundert christliche Gelehrte stammen allein aus Polos Prolog (in `sources.json` ausdrücklich vermerkt).
   - Belege: https://www.gutenberg.org/files/10636/10636-h/10636-h.htm (*Prologue*, Kap. I–IX) · https://www.treccani.it/enciclopedia/matteo-polo_(Dizionario-Biografico)/ · https://afe.easia.columbia.edu/mongols/pop/polo/polo.htm
3. **Akko 1271, Lampenöl aus Jerusalem und Wahl Tedaldo Viscontis zu Papst Gregor X. (`c03`) — Bestätigt.** Tedaldo Viscontis Aufenthalt als Legat in Akko bei seiner Papstwahl am 1. September 1271 in Viterbo sowie die Existenz des in Akko tätigen Dominikaners Wilhelm von Tripolis (*Guglielmo da Tripoli*) sind unabhängig belegt.
   - Belege: https://www.treccani.it/enciclopedia/gregorio-x-papa_(Dizionario-Biografico) · https://www.treccani.it/enciclopedia/marco-polo_(Dizionario-Biografico)/ · https://www.gutenberg.org/files/10636/10636-h/10636-h.htm (*Prologue*, Kap. X–XII)
4. **Lajazzo (Ayas), Angriffe Sultan Baibars' und Umkehr der beiden Dominikaner (`c04`) — Rahmen bestätigt, Umkehr der Mönche Einzelbeleg bei Polo.** Lajazzo als Haupthafen Kleinarmeniens und die Feldzüge des Mamlukensultans Baibars I. gegen Kreuzfahrerstaaten und Kilikien sind unabhängig gesichert; dass die beiden Dominikaner dort umkehrten, berichtet allein Polos Prolog.
   - Belege: https://www.gutenberg.org/files/10636/10636-h/10636-h.htm (*Prologue*, Kap. XIII; Buch I, Kap. I) · https://www.britannica.com/biography/Baybars-I
5. **Bagdad und Eroberung von 1258 (`c05`) — Zu Recht als umstritten (`disputed`) geführt.** Hülegüs Einnahme Bagdads 1258 ist historisch gesichert, ein eigener Abstecher der Polos an den Tigris statt der Nordroute Lajazzo–Erzurum–Täbris dagegen mehrheitlich bezweifelt.
   - Belege: https://www.gutenberg.org/files/10636/10636-h/10636-h.htm (Buch I, Kap. VI) · https://www.britannica.com/biography/Marco-Polo
6. **Alt-Hormus auf dem Festland bei Minab und eisenlos vernähte Schiffe (`c08`) — Bestätigt.** Alt-Hormus lag bis um 1300 auf dem Festland nahe Minab (erst dann Umzug auf die Insel Dscharun); mit Kokosfaserschnüren ohne Eisennägel vernähte Plankenboote des Persischen Golfs sind unabhängig archäologisch, arabisch-literarisch und bildlich (al-Wasiti 1237) belegt.
   - Belege: https://www.iranicaonline.org/articles/hormuz-ii · https://gallica.bnf.fr/ark:/12148/btv1b8422965p · https://www.gutenberg.org/files/10636/10636-h/10636-h.htm (Buch I, Kap. XIX)
7. **Badachschan (Spinell-/Lapislazulimonopol, Krankheitsjahr) und Pamir-Übergang nach Kaschgar (`c10`) — Eigenfund Check B (Präzisierung nötig).** Badachschans Edelsteingruben sind unabhängig bestätigt (`https://www.iranicaonline.org/articles/badakhshan/`). Das einjährige Krankenlager stammt allein aus Buch I. Zudem verkürzten `dossier.md` und `journey.json` Buch I, Kap. XXXII: Dort folgen auf den zwölftägigen Ritt über die Hochfläche *Pamier* noch vierzig Tage Gebirgswildnis (*Bolor*) vor dem Abstieg nach Kaschgar.
   - Belege: https://www.gutenberg.org/files/10636/10636-h/10636-h.htm (Buch I, Kap. XXIX, XXXII–XXXIII) · https://www.iranicaonline.org/articles/badakhshan/
8. **Kaschmir (`c11`) und Karakorum (`c13`) als Berichte aus zweiter Hand — Zu Recht als `disputed` geführt.**
   - Belege: https://www.gutenberg.org/files/10636/10636-h/10636-h.htm (Buch I, Kap. XXXI, XLV–XLVI) · https://www.iranicaonline.org/articles/polo-marco · http://hdl.handle.net/1885/41883
9. **Südliches Tarimbecken, Wüste Lop, Schatschou und Gantschou (`c12`) — Route bestätigt, Einjahresaufenthalt in Gantschou Einzelbeleg bei Polo.**
   - Belege: https://www.gutenberg.org/files/10636/10636-h/10636-h.htm (Buch I, Kap. XXXVII–XLIV) · https://www.unesco.org/en/articles/about-silk-roads · https://www.britannica.com/biography/Marco-Polo
10. **Tenduc unter „König Georg“ im Frühjahr 1275 (`c14`) — Eigenfund Check B: Chronologischer Fehler!** `spec.json`, `journey.json` (`n=18`) und `film.json` (Szene 4, Satz 2) stellten dar, als habe der christliche Öngüt-Fürst **König Georg** (*Körgüz* / *Kuolijisi*, gest. 1298/99) bereits bei der Durchreise der Polos **1275** in Tenduc regiert. Sowohl die syrische Chronik des *Mar Yahballaha III. und Rabban Bar Sauma* (die um 1275 in Koshang/Tenduc empfangen wurden) als auch die im *Yuan shi* überlieferte Genealogie zeigen jedoch, dass Mitte der 1270er Jahre noch die Brüder **Kunbuqa und Aibuqa** über die Öngüt herrschten; Aibuqas Sohn Körgüz („König Georg“, 1294 Prinz von Gaotang) trat die Herrschaft erst später während Marcos Aufenthalt in China an und wurde von Polo 1298 rückprojiziert.
    - Belege: https://www.aina.org/books/mokk/mokk.htm (*The Monks of Kublai Khan*, Kap. IV: Empfang bei Kunbuqa und Aibuqa in Koshang) · https://www.gutenberg.org/files/10636/10636-h/10636-h.htm (Buch I, Kap. LIX) · https://whc.unesco.org/en/list/1389/
11. **Khanbaliq, Papiergeld (*Chao*), Steinkohle und Kurierpost (`c15`, `c30`) — Bestätigt, mit Eigenfund Check B zur europäischen Erstbeschreibung.** Vogels Vergleich mit Yuan-Geldakten und erhaltene *Zhiyuan*-Scheine von 1287 bestätigen Polos Angaben. In `story.json` (`facts`) war jedoch „für Europa erstmals ausführlich“ missverständlich, da bereits der Franziskaner **Wilhelm von Rubruk** (*Itinerarium*, 1253–1255) chinesisches Papiergeld in Europa kurz erwähnt hatte, während Marco Polo die erste eingehende Darstellung der Maulbeerbaum-Noten lieferte.
    - Belege: https://brill.com/display/title/21884 · https://www.metmuseum.org/art/collection/search/39624 · https://www.gutenberg.org/files/12410/12410-h/12410-h.htm (Buch II, Kap. XXIV, XXVI, XXX)
12. **Südwest-Mission über Tschang'an (Prinz Mangalai, gest. 1280), Tschengdu und Yunnan (`c16`) — Bestätigt.** Mangalais Residenz als Prinz von Anxi in Jingzhaofu/Xi'an (1272–1280) sowie Kauriwährung und Sole-Salzsteuern in Yunnan stimmen präzise mit Yuan-Akten überein.
    - Belege: https://brill.com/display/title/21884 · https://www.iranicaonline.org/articles/polo-marco · https://www.gutenberg.org/files/12410/12410-h/12410-h.htm (Buch II, Kap. XLI–L)
13. **Pagan / Mien (`c17`) — Zu Recht als `disputed` geführt.** Elefantenschlacht von 1277 (Ngasaunggyan unter Nasr al-Din) und Einnahme Pagans 1287 sind historisch belegt, Marcos persönlicher Vorstoß bis Pagan bleibt strittig.
    - Belege: https://www.gutenberg.org/files/12410/12410-h/12410-h.htm (Buch II, Kap. LI–LIV) · https://afe.easia.columbia.edu/mongols/pop/polo/polo_wood.htm
14. **Widerlegte Prahlerei zur Belagerung von Siangjang (`c18`) — Bestätigt.** Siangjang kapitulierte im März 1273 (zwei Jahre vor Ankunft der Polos) durch Gegengewichts-Bliden der muslimischen Ingenieure Ismail und Ala al-Din (*Yuan shi* und Raschid ad-Din).
    - Belege: https://www.gutenberg.org/files/12410/12410-h/12410-h.htm (Buch II, Kap. LXX mit Kommentar) · https://afe.easia.columbia.edu/mongols/pop/polo/polo_wood.htm
15. **Dreijährige Statthalterschaft in Yangtschou (`c19`) — Zu Recht als `disputed` geführt.** Kein Nachweis in chinesischen Lokalchroniken; plausibel ist ein untergeordnetes Amt in der Salzverwaltung (bzw. Lesart *seigneurie* vs. *séjourna*).
    - Belege: http://hdl.handle.net/1885/41883 · https://brill.com/display/title/21884 · https://www.gutenberg.org/files/12410/12410-h/12410-h.htm (Buch II, Kap. LXVIII)
16. **Hangtschou (*Quinsay*): Kapitulation 1276, Garnisonen, Zünfte und Salzsteuern (`c20`) — Bestätigt.**
    - Belege: https://brill.com/display/title/21884 · https://www.gutenberg.org/files/12410/12410-h/12410-h.htm (Buch II, Kap. LXXVI–LXXVII)
17. **Auslaufen aus Quantschou Anfang 1291 mit Prinzessin Kökötschin und drei Gesandten (`c21`) — Gesandtschaft bestätigt, Präzisierung nötig.** Die *Yongle-Dadian*-Postakte von September/Oktober 1290 nennt genau die drei Gesandten (*Wuludai, Abishihe, Huozhe*) auf dem Seeweg über *Ma'bar* zu Arghun; Raschid ad-Din bestätigt Kökötschins Ankunft für Ghazan. Weder die chinesische Akte noch Raschid ad-Din nennen jedoch Marco Polo namentlich oder die Zahl von 14 viermastigen Dschunken (Einzelangabe Polos).
    - Belege: https://www.jstor.org/stable/2718743 · https://whc.unesco.org/en/list/1561/ · https://www.gutenberg.org/files/10636/10636-h/10636-h.htm (*Prologue*, Kap. XVII–XVIII)
18. **Südchinesisches Meer, *Locac* („Ligor“) und Monsunlager in Samudra (`c22`) — Eigenfund Check B (übereinstimmend mit Check A): Gleichsetzung *Locac* = Ligor ist umstritten.** Die sinologische Forschung (Paul Pelliot, Hans Ulrich Vogel) leitet *Locac*/*Lochac* mehrheitlich von kantonesisch *Lo-huk* (羅斛 = **Lavo / Lopburi** in Siam) ab, während ältere Kommentare Ligor auf der Malaiischen Halbinsel vorschlugen.
    - Belege: https://brill.com/display/title/21884 · https://www.gutenberg.org/files/12410/12410-h/12410-h.htm (Buch III, Kap. VII–X) · https://www.iranicaonline.org/articles/polo-marco
19. **Ankunft in Alt-Hormus 1293, Ilchan Gaichatu und Konfiskation in Trapezunt (`c25`, `c26`) — Eigenfund Check B (übereinstimmend mit Check A): Gaichatu war regierender Ilchan, nicht „Regent“!** Gaichatu herrschte 1291–1295 als fünfter Ilchan Persiens (`https://www.iranicaonline.org/articles/gaykatu-khan`). Die Beschlagnahme von Waren im Wert von rund 4 000 Hyperpyra in Trapezunt unter Kaiser Johannes II. Komnenos ist urkundlich durch das Testament des Onkels Matteo (Maffeo) Polo vom 6. Februar 1310 gesichert.
    - Belege: https://www.iranicaonline.org/articles/gaykatu-khan · https://archive.org/details/descriptionofwor01polo · https://www.treccani.it/enciclopedia/matteo-polo_(Dizionario-Biografico)/
20. **Gefangenschaft in Genua 1298 (`c27`), Forschungsstreit um Frances Wood (`c29`) und Testament vom 9. Januar 1324 mit Freilassung des versklavten Tataren Peter (`c28`) — Bestätigt.**
    - Belege: https://medievalslavery.org/europe/marco-polos-will/ · https://www.treccani.it/enciclopedia/marco-polo_(Dizionario-Biografico)/ · https://gallica.bnf.fr/ark:/12148/btv1b52518523g · http://hdl.handle.net/1885/41883

---

## Teil II: Schlichtung aller Punkte aus `check-a.md` (Punkt für Punkt an den Quellen)

### 1. Zu Abschnitt 1 von `check-a.md` („Fehler“)

- **Punkt F1 (Gaichatu fälschlich als „Regent“ bezeichnet):**
  - **Wer hatte recht:** **Check A** (unabhängig ebenso in Check B festgestellt).
  - **Warum:** Gaichatu (*Gayḵātū*, reg. Juli 1291 – März 1295), Sohn Abaqas und Bruder Arghuns, war nicht Regent für Ghazan, sondern der fünfte regierende **Ilchan** Persiens; Ghazan stürzte erst im Herbst 1295 Gaichatus Nachfolger Baidu. Auch Yule-Cordier (*Prologue*, Kap. XVIII) spricht von „sovereignty … held by Kiacatu“. Korrigiert in `film.json` (Szene 8, Satz 4), `story-polo.json`, `journey.json` (`n=40`), `dossier.md` (Phase 5), `quellen.md` (Szene 8) und `sources.json` (`c25`).
  - **URLs:** https://www.iranicaonline.org/articles/gaykatu-khan · https://www.iranicaonline.org/articles/polo-marco · https://www.gutenberg.org/files/10636/10636-h/10636-h.htm

- **Punkt F2 (Schlüssel `"mylapore"` statt `"maabar"` in `film.json` `names`):**
  - **Wer hatte recht:** **Der bestehende Datenbestand (`film.json`); Check A lag technisch falsch.**
  - **Warum:** `film.json` `names` verzeichnet nicht die Gebiets-IDs aus `spec.json`, sondern die Beschriftungsschlüssel der Regiedatei `content/scenarios/polo/film/direction.json`. Dort steht in Szene 7 `[3, "city", "mylapore", [80.27, 13.03]]`, während das Brettgebiet `maabar` separat über seinen numerischen Index `32` in `areas` angesteuert wird (`[3, "seeweg", [31, 32], [80.27, 13.03]]`). `tests/story_check.mjs` (Z. 58, 69) prüft zwingend `film.names["mylapore"]` sowie die vollständige Deckungsgleichheit mit `direction.json`. Eine Umbenennung in `"maabar"` würde den Test brechen.
  - **URLs (Quellen zu Provinz Maabar und Hafen/Schrein Mylapore):** https://www.gutenberg.org/files/12410/12410-h/12410-h.htm (Buch III, Kap. XVI–XVIII) · https://www.britannica.com/biography/Marco-Polo

- **Punkt F3 (Transportarten `next` in `journey.json` vs. `"sea": true` in `spec.json` `borders`):**
  - **Wer hatte recht:** **Geteiltes Urteil — Check A hatte recht bei `journey.json`, der bestehende Entwurf hatte recht bei den `sea`-Flags in `spec.json` (mit präzisierten Grenznotizen).**
  - **Warum:**
    1. In `journey.json` beschreibt `next` das tatsächliche historische Fortbewegungsmittel der Reisegruppe: Von Mylapore (`n=35`) um Kap Komorin nach Kollam und von Cambay (`n=37`) nach Ketsch-Makran segelte die Dschunkenflotte über See (`"next": "sea"` statt `"land"`). Umgekehrt trennen Qinling- und Daba-Gebirge das Sichuan-Becken (`n=26`, Tschengdu) vom Han-Fluss bei Siangjang, sodass kein direkter Flussweg besteht (`"next": "land"` statt `"river"`). In `journey.json` berichtigt.
    2. In `spec.json` steuert `"sea": true` dagegen im Kartengenerator (`tools/build_map.py`, Z. 505–592) gestrichelte Seeübergangslinien über Wasserfelder. `maabar` und `kollam` in Südindien sowie `cambay` und `makran` über Sindh berühren einander auf dem Hex-Brett als benachbarte Festlandsgebiete; ein zusätzliches `"sea": true` um Kap Komorin würde die Seelinien `seilan–maabar` und `seilan–kollam` kreuzen (und das kompilierte Brett `maps/polo.js` darf nicht verändert werden). Deshalb bleiben die Hex-Landgrenzen in `spec.json` unverändert, während ihre `note`-Texte Küsten- und Landweg sauber benennen.
  - **URLs:** https://www.gutenberg.org/files/12410/12410-h/12410-h.htm (Buch II, Kap. XLIV–LXX; Buch III, Kap. XXII–XXX) · https://www.britannica.com/biography/Marco-Polo

- **Punkt F4 (Moderner Nordlauf des Gelben Flusses nach 1855 statt des Laufs von 1194–1855 in `spec.json`):**
  - **Wer hatte recht:** **Check A.**
  - **Warum:** Nach den Deichbrüchen von 1194 floss der Gelbe Fluss (*Huang He*, bei Marco Polo *Caramoran*) während der gesamten Yuan-Zeit südlich der Halbinsel Shandong durch das Bett des Huai-Flusses bei Huai'an (*Coiganju*) ins Gelbe Meer (um 34° N) und verlagerte sich erst 1855 wieder nach Norden ins Bohai-Meer. Marco Polo selbst beschreibt in Buch II, Kap. LXIV die Überquerung des *Caramoran* unmittelbar bei *Coiganju* (Huai'an) nördlich von Yangtschou. In `spec.json` (`features`) auf den historischen Südlauf korrigiert und als `c40` mit zwei unabhängigen Fachbelegen in `sources.json` aufgenommen (ohne den in `check-a.md` versehentlich stehengebliebenen Redirect-Link).
  - **URLs:** https://www.britannica.com/place/Yellow-River · https://yalebooks.yale.edu/book/9780300238334/the-yellow-river/ · https://www.gutenberg.org/files/12410/12410-h/12410-h.htm (Buch II, Kap. LXIV)

- **Punkt F5 (Gleichsetzung und Gewissheitsgrad von *Locac* als Hafen „Ligor“):**
  - **Wer hatte recht:** **Check A** (unabhängig ebenso in Check B festgestellt; die Brettkoordinaten des Gebiets `ligor` bleiben wegen `direction.json` und `maps/polo.js` erhalten).
  - **Warum:** Die sinologische Forschung seit Paul Pelliot (und Hans Ulrich Vogel 2012) deutet *Locac*/*Lochac* sprachlich überwiegend als kantonesisch *Lo-huk* (羅斛 = **Lavo / Lopburi** in Siam/Zentralthailand), während die Verortung bei **Ligor** (Nakhon Si Thammarat) oder Langkasuka auf der Malaiischen Halbinsel eine ältere geografische Rekonstruktion nach Polos Segeldistanzen nach *Pentan* (Bintan) darstellt. Zudem segelte die Flotte nicht „um Ligor“ in die Straße von Malakka, sondern an der Malaiischen Halbinsel vorbei um deren Südspitze bei Bintan. Korrigiert in `film.json` (Szene 7, Satz 1), `story-polo.json`, `spec.json` (`regions.ligor.note`), `journey.json` (`n=32` auf `"certain": "disputed"` gesetzt), `dossier.md`, `quellen.md` und `sources.json` (`c22`).
  - **URLs:** https://brill.com/display/title/21884 · https://www.gutenberg.org/files/12410/12410-h/12410-h.htm (Buch III, Kap. VII–VIII) · https://www.iranicaonline.org/articles/polo-marco

---

### 2. Zu Abschnitt 2 von `check-a.md` („Erfundene, tote oder ungenaue Quellen“)

- **Punkt 2.1 (4 000 Hyperpyra in Trapezunt in `c26`):**
  - **Wer hatte recht:** **Die Sachangabe (rund 4 000 Hyperpyra) im Text war richtig; Check A hatte recht, dass in `c26` der direkte archivalische Editionsnachweis fehlte.**
  - **Warum:** Die Beschlagnahme von Waren im Wert von rund 4 000 Hyperpyra (*iperperi*) in Trapezunt unter Kaiser Johannes II. Großkomnenos steht nicht im *Milione*, ist aber primärquellenmäßig im venezianischen **Testament des Onkels Matteo (Maffeo) Polo vom 6. Februar 1310** (Notar Pietro Pagano) überliefert, ediert und ausgewertet bei A. C. Moule und Paul Pelliot (*Marco Polo: The Description of the World*, Bd. 1, London 1938) sowie in Giuseppe Gullinos *DBI*-Artikel zu Matteo Polo (2015). Beide Belege wurden in `sources.json` (`c26`), `dossier.md` und `quellen.md` ergänzt.
  - **URLs:** https://archive.org/details/descriptionofwor01polo · https://www.treccani.it/enciclopedia/matteo-polo_(Dizionario-Biografico)/ · https://www.treccani.it/enciclopedia/marco-polo_(Dizionario-Biografico)/

- **Punkt 2.2 (Fehlender Quellennachweis für al-Wasitis Bagdad-Handschrift von 1237 in `c33`):**
  - **Wer hatte recht:** **Check A.**
  - **Warum:** `c33` nannte bisher keinen Archivbeleg für die *Maqamat*-Handschrift des Yahya ibn Mahmud al-Wasiti von 1237 (BnF MS Arabe 5847, fol. 119v). Das Digitalisat der Bibliothèque nationale de France auf Gallica wurde in `c33` ergänzt.
  - **URLs:** https://gallica.bnf.fr/ark:/12148/btv1b8422965p · https://afe.easia.columbia.edu/mongols/pop/polo/polo.htm

- **Punkt 2.3 (Unspezifische Startseiten-URL für Marco Polos Testament von 1324 in `c28`):**
  - **Wer hatte recht:** **Check A.**
  - **Warum:** Die bloße Startseite `https://bibliotecamarciana.cultura.gov.it/` verweist nicht direkt auf den Urkundentext von `Cod. Lat. V, 58 (=2437), n. 33`. Ergänzt durch Hannah Barkers wissenschaftliche Edition, Übersetzung und Kommentierung des Testaments bei *Medieval Slavery and Captivity* neben Yule-Cordiers Vollabdruck und Gullinos *DBI*-Artikel.
  - **URLs:** https://medievalslavery.org/europe/marco-polos-will/ · https://www.gutenberg.org/files/10636/10636-h/10636-h.htm · https://www.treccani.it/enciclopedia/marco-polo_(Dizionario-Biografico)/

- **Punkt 2.4 (Genauere Artikel-URLs der *Encyclopædia Iranica* in `c35` und `c36`):**
  - **Wer hatte recht:** **Check A.**
  - **Warum:** Die spezifischen Fachartikel lauten `kashan-vii-kashan-ware` (für die Lüsterkeramik aus Kaschan) und `jame-al-tawarik` (für Raschid ad-Dins *Dschami at-tawarich*). Beide URLs wurden in `sources.json` (`c35`, `c36`) aktualisiert.
  - **URLs:** https://www.iranicaonline.org/articles/kashan-vii-kashan-ware · https://www.iranicaonline.org/articles/jame-al-tawarik

- **Punkt 2.5 (Vermeintlich fehlende Datei `quellen.md` sowie `status` von `c24` und `c25` in `sources.json`):**
  - **Wer hatte recht:** **Geteiltes Urteil — Check A irrte hinsichtlich der Existenz von `quellen.md`, hatte aber recht bei der Pfadklarstellung und den Statusfeldern von `c24` und `c25`.**
  - **Warum:** `quellen.md` existiert regulär am zentralen Ort `web/static/story/quellen.md` (Z. 71–84: Abschnitt `polo`), wie `tests/story_check.mjs` (Z. 34, 54) voraussetzt. Um Verwechslungen mit `content/scenarios/polo/` auszuschließen, nennt `used_in` in `sources.json` nun durchgängig die vollen Pfade (`content/scenarios/polo/film/film.json`, `content/scenarios/polo/film/story.json`, `web/static/story/quellen.md`). Ferner wurde `c24` (Qalhat, mit zusätzlichem UNESCO-Beleg `#1537`) wegen des strittigen Anlegens auf `"disputed"` und `c25` nach Korrektur des Ilchan-Titels und Präzisierung der Opferzahl auf `"corrected"` gesetzt.
  - **URLs:** https://whc.unesco.org/en/list/1537/ · https://www.iranicaonline.org/articles/hormuz-ii · https://www.jstor.org/stable/2718743

---

### 3. Zu Abschnitt 3 von `check-a.md` („Zweifelhaft“)

- **Punkt 3.1 (Opferzahl „600 Mitreisende auf 18 Überlebende“ und Widerspruch Coja vs. Abischqa):**
  - **Wer hatte recht:** **Check A.**
  - **Warum:** Die Verlustzahl steht allein in Polos Prolog und wird in `film.json` und `dossier.md` ausdrücklich als unbeprüfbar markiert; in `dossier.md` und `sources.json` (`c25`) wurde zusätzlich ergänzt, dass Polo *Coja* als einzigen überlebenden Gesandten nennt, während Raschid ad-Din die Übergabe Kökötschins mit *Abischqa* verbindet.
  - **URLs:** https://www.jstor.org/stable/2718743 · https://www.gutenberg.org/files/10636/10636-h/10636-h.htm

- **Punkt 3.2 (Jeweils rund ein Jahr Aufenthalt in Badachschan und in Gantschou):**
  - **Wer hatte recht:** **Check A.**
  - **Warum:** Beide Jahresangaben beruhen ausschließlich auf Marco Polos Buch I und lassen innerhalb der dreieinhalbjährigen Gesamtreise (Ende 1271 bis Sommer 1275) einen engen Zeitplan. In `film.json` (Szene 4, Satz 0) und `story-polo.json` wird nun auch der einjährige Aufenthalt in Gantschou ausdrücklich als Angabe des Berichts („laut Bericht“) gekennzeichnet, passend zu `journey.json` und `dossier.md`.
  - **URLs:** https://www.gutenberg.org/files/10636/10636-h/10636-h.htm (Buch I, Kap. XXIX, XLIV) · https://www.iranicaonline.org/articles/polo-marco

- **Punkt 3.3 (Besuchte vs. berichtete Orte Bagdad, Kaschmir, Karakorum, Pagan, Qalhat; Yangtschou; Siangjang):**
  - **Wer hatte recht:** **Übereinstimmung zwischen Bestand, Check A und Check B.** Alle fünf strittigen Stationen sowie die unbelegte Statthalterschaft in Yangtschou bleiben durchgängig als umstritten bzw. als Berichte aus zweiter Hand ausgewiesen; die Behauptung zum Blidenbau vor Siangjang (gefallen März 1273) wird klar als falsch benannt.
  - **URLs:** http://hdl.handle.net/1885/41883 · https://brill.com/display/title/21884 · https://afe.easia.columbia.edu/mongols/pop/polo/polo_wood.htm

- **Punkt 3.4 (Gefangennahme bei Curzola 1298 vs. Gefecht bei Lajazzo um 1296):**
  - **Wer hatte recht:** **Übereinstimmung zwischen Bestand, Check A und Check B.** `film.json` und `story.json` lassen das genaue Seegefecht bewusst offen; `dossier.md` nennt beide Forschungsansätze (Ramusios Curzola-Tradition vom September 1298 gegenüber Jacopo d'Acquis Hinweis auf ein früheres Gefecht um 1296 im Raum Lajazzo, wobei die große Seeschlacht von Lajazzo bereits 1294 vor der Heimkehr stattfand).
  - **URLs:** https://www.treccani.it/enciclopedia/marco-polo_(Dizionario-Biografico)/ · https://www.iranicaonline.org/articles/polo-marco

- **Punkt 3.5 (14 viermastige Dschunken und Reichweite der Bestätigung durch *Yongle Dadian* und Raschid ad-Din):**
  - **Wer hatte recht:** **Check A** (unabhängig ebenso in Check B festgestellt).
  - **Warum:** Weder die Yuan-Postakte von Ende 1290 im *Yongle Dadian* (die die drei Gesandten *Wuludai, Abishihe, Huozhe* nennt) noch Raschid ad-Din (der Kökötschins Ankunft für Ghazan verzeichnet) nennen Marco Polo namentlich oder die Flottenstärke von 14 viermastigen Dschunken. In `film.json` (Szene 7, Sätze 0–1), `story.json` (`facts`), `story-polo.json`, `journey.json` (`n=30`), `dossier.md` und `sources.json` (`c21`) ist nun klar getrennt, was aus Polos Bericht stammt und was Akte und Chronik unabhängig bestätigen.
  - **URLs:** https://www.jstor.org/stable/2718743 · https://www.gutenberg.org/files/10636/10636-h/10636-h.htm

---

### 4. Zu Abschnitt 4 von `check-a.md` („Bestätigt“)

Alle bestätigten Kernpunkte in Abschnitt 4 von `check-a.md` decken sich mit Check B – **mit einer wesentlichen Ausnahme in Punkt 4.3**, wo Check A einen chronologischen Fehler übersah:
- **Korrektur gegenüber Check A §4.3 (`Tenduc unter König Georg 1275`):** Wie in Teil I, Punkt 10 nachgewiesen, regierten um 1275 in Tenduc/Koshang noch die christlichen Öngüt-Fürsten **Kunbuqa und Aibuqa**, während Aibuqas Sohn **König Georg (Körgüz)** erst später während Marcos China-Jahren nachfolgte (`https://www.aina.org/books/mokk/mokk.htm`). In allen betroffenen Dateien berichtigt.

---

### 5. Zu Abschnitt 5 von `check-a.md` („Kartenfehler“)

- **5.1 (`"mylapore"` in `film.json`):** Siehe oben F2 — **Bestand richtig, Check A falsch** (zwingend für `direction.json` und `tests/story_check.mjs`).
- **5.2 (`areas` und `routes` in `film.json`):** **Bestand richtig, Check A falsch.** In der Spielarchitektur liegen `areas`, `routes`, `camera`, `places` und `names` ausschließlich in `content/scenarios/polo/film/direction.json` (vgl. `tests/story_check.mjs`, Z. 43–66, sowie `content/scenarios/mittelmeer/film/film.json`). Dort sind sämtliche 40 Gebiete und Routenabschnitte Satz für Satz hinterlegt.
- **5.3 & 5.4 (Gelber Fluss 1194–1855 und oberer Indusknick in `spec.json`):** **Check A richtig.** Beide Flussläufe wurden in `spec.json` (`features`) präzisiert (`Gelber Fluss` über das Huai-Bett ins Gelbe Meer; `Indus` mit dem oberen Bogen über Skardu und Attock).
- **5.5 (`next` in `journey.json` vs. `sea` in `spec.json`):** Siehe oben F3 — in `journey.json` auf `"sea"` (`n=35`, `n=37`) bzw. `"land"` (`n=26`) korrigiert; `spec.json` behält die kreuzungsfreie Hex-Nachbarschaft mit präzisierten Grenznotizen.
- **5.6 (`ligor` / *Locac*):** Siehe oben F5 — Forschungsstreit (Lavo/Lopburi vs. Ligor) überall offengelegt und `journey.json` `n=32` auf `"disputed"` gesetzt; Brettkoordinate bleibt für die Malaiische-Halbinsel-Etappe und `direction.json` bestehen.
- **5.7 (Gruppen-ID `mangi`):** **Bestand beibehalten.** Die interne ASCII-ID `mangi` darf gegenüber dem gebauten Spielbrett nicht umbenannt werden; der sichtbare Gruppenname „Kaiserkanal, Südchina und Südmeer“ benennt Südostasien bereits korrekt, und `dossier.md` erläutert die Begriffsreichweite von *Mangi*.
- **5.8 (Verbindung `bagdad–qalhat` ohne `"sea": true`):** **Bestand in `spec.json` beibehalten.** Auf dem Hex-Brett berühren sich die Wachstumsflächen von `bagdad` und `qalhat` auf der Arabischen Halbinsel; eine gestrichelte Seelinie `bagdad–qalhat` würde quer über `hormus` laufen und die Seelinie `qalhat–hormus` schneiden. Die `note` in `spec.json` benennt nun den kombinierten Wüsten- und Golfhandel über Basra nach Oman.

---

### 6. Zu Abschnitt 6 von `check-a.md` („Fehlende Perspektiven“)

**Check A hatte in allen vier Punkten recht.** Die Perspektiven wurden nüchtern und quellengestützt eingearbeitet:
1. **Prinzessin Kökötschin und mongolische Heiratsdiplomatie:** In `dossier.md` (Phase 5 sowie Abschnitt *Gewalt, Zwangsarbeit und Sklaverei*) wird ihre Stellung als siebzehnjährige Braut in der dynastischen Heiratspolitik zwischen Yuan-Hof und Ilchanat – über Tausende Kilometer verschickt und nach Arghuns Tod dessen Sohn Ghazan zugewiesen – ausdrücklich eingeordnet.
2. **Schwarzmeer-Sklavenhandel, Seeleute und Zwangs-/Monopolarbeit:** In `dossier.md` und `story.json` (`facts`, samt Übersetzungen in `story-polo.json`) wird die Versklavung von *Petrus Tartarus* in den spätmittelalterlichen Menschenhandel aus dem Schwarzmeerraum nach Venedig und Genua eingebettet (`https://medievalslavery.org/europe/marco-polos-will/`); zudem nennt `dossier.md` die namenlosen asiatischen Schiffsbesatzungen sowie die Arbeitskräfte der unter Strafandrohung stehenden Bergwerks- und Salzmonopole.
3. **Bereits bestehende asiatisch-muslimische Handelsnetze:** `dossier.md` und `story.json` (`facts`) stellen klar, dass Karawanenwege und Monsunschifffahrt im Indischen Ozean Jahrhunderte vor den Polos von arabischen, persischen, indischen, malaiischen und chinesischen Kaufleuten und Seeleuten getragen wurden.
4. **Zivile Opfer der Eroberungskriege:** `dossier.md` benennt deutlich die Folgen der Belagerungen und Verwüstungen (Balch 1221, Bagdad 1258, jahrelange Hungerblockade von Siangjang/Fancheng 1268–1273, Militärkontrolle über Hangtschou) für die Zivilbevölkerung.
