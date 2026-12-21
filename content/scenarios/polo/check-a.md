# Unabhängige historische Prüfung (Check A): `polo` — Die Reise des Marco Polo (1271–1295)

Geprüft am 2026-12-16 anhand unabhängiger Webrecherchen vorab sowie anschließender Gegenprüfung der in `content/scenarios/polo/sources.json` und `content/scenarios/polo/dossier.md` genannten Belege auf Basis von `content/scenarios/polo/film/film.json`, `content/scenarios/polo/film/story.json`, `content/scenarios/polo/spec.json`, `content/scenarios/polo/dossier.md` und `content/scenarios/polo/journey.json`.

> **Methodischer Hinweis zur Tool-Umgebung:** In dieser Umgebung stand ausschließlich `search_web` zur Verfügung (kein Shell-Abruf und kein Direkt-Fetch roher HTML-Volltexte). Alle genannten URLs wurden über gezielte `site:`- und Pfadsuchen in `search_web` verifiziert; wo der vollständige Wortlaut einer Druckseite (z. B. ob Giuseppe Gullinos *DBI*-Artikel den genauen Betrag von 4 000 Hyperpyra isoliert nennt) in Suchauszügen nicht vollständig einsehbar war, ist dies ausdrücklich vermerkt.

---

## 1. Fehler (mit deutschen Ersatzformulierungen ähnlicher Länge)

### F1: Ilchan Gaichatu (Gaykhatu) unzutreffend als „Regent“ bezeichnet
- **Fundstellen:**
  - `content/scenarios/polo/film/film.json`, Szene 8, Satz 4 (Z. 97): „Neun Monate bleiben sie danach am Hof des Ilchanats im Raum Täbris und erhalten vom Regenten Gaichatu vier goldene Vollmachtstafeln für die Heimreise.“
  - `content/scenarios/polo/journey.json`, Station `n=40` (Z. 490): „… geleiteten die Polos Prinzessin Kökötschin auf Weisung des Regenten Gaichatu weiter zu Arghuns Sohn Ghazan.“
  - `content/scenarios/polo/dossier.md`, Abschnitt *Verlauf in Phasen*, Phase 5 (Z. 27): „… geleiteten die Polos Kökötschin auf Anordnung des Regenten Gaichatu über das innerpersische Hochland zu Arghuns Sohn Ghazan …“
- **Befund:** Nach dem Tod Ilchan Arghuns (März 1291) war dessen Bruder Gaichatu (Gaykhatu) nicht bloß Regent für Ghazan, sondern von 1291 bis 1295 der fünfte regierende **Ilchan** des persischen Ilchanats. Auch die Yule-Cordier-Ausgabe (*Prologue*, Kap. XVIII) formuliert: „The sovereignty when they arrived was held by KIACATU“ (nicht „regent“).
- **Belege:**
  - https://www.iranicaonline.org/articles/polo-marco
  - https://www.gutenberg.org/files/10636/10636-h/10636-h.htm
  - https://doi.org/10.1163/2330-4804_EIRO_COM_1950 (*Encyclopædia Iranica*, „GAYḴĀTŪ KHAN“)
- **Ersatzformulierungen:**
  - `film.json` (Szene 8, Satz 4): „Neun Monate bleiben sie danach am Hof des Ilchanats im Raum Täbris und erhalten von Ilchan Gaichatu vier goldene Vollmachtstafeln für die Heimreise.“
  - `journey.json` (`n=40`): „… geleiteten die Polos Prinzessin Kökötschin auf Weisung des Ilchans Gaichatu weiter zu Arghuns Sohn Ghazan.“
  - `dossier.md` (Phase 5): „… geleiteten die Polos Kökötschin auf Anordnung des Ilchans Gaichatu über das innerpersische Hochland zu Arghuns Sohn Ghazan …“

### F2: Abweichender Gebiets-Schlüssel `mylapore` statt `maabar` in `film.json`
- **Fundstelle:** `content/scenarios/polo/film/film.json`, `names` (Z. 154): `"mylapore": "Mylapore"`.
- **Befund:** In `content/scenarios/polo/spec.json` (Z. 64: `"id": "maabar", "name": "Mylapore"`) und `content/scenarios/polo/journey.json` (`n=35`, Z. 423: `"region": "maabar"`) lautet der Gebietsbezeichner `maabar` (für die Koromandelküste, wo Mylapore liegt), nicht `mylapore`.
- **Belege:**
  - https://www.gutenberg.org/files/12410/12410-h/12410-h.htm (Buch III, Kap. XVI–XVIII: Provinz *Maabar* und Schrein in Mylapore)
  - https://www.britannica.com/biography/Marco-Polo
- **Ersatzformulierung:**
  - `film.json` (`names`, Z. 154): `"maabar": "Mylapore"`

### F3: Seeetappen Maabar → Kollam und Cambay → Ketsch-Makran fälschlich als `land`, Gebirgsetappe Tschengdu → Siangjang fälschlich als `river` markiert
- **Fundstellen:**
  - `content/scenarios/polo/journey.json`, `n=35` (`maabar`, Z. 431): `"next": "land"`; `n=37` (`cambay`, Z. 455): `"next": "land"`; `n=26` (`tschengdu`, Z. 323): `"next": "river"`.
  - `content/scenarios/polo/spec.json`, `borders` (Z. 106 `maabar–kollam`, Z. 108 `cambay–makran` jeweils ohne `"sea": true`).
- **Befund:** Der Geleitzug von vierzehn Dschunken für Kökötschin fuhr 1291–1293 durchgehend über See von Quantschou bis Hormus; `film.json` (Szene 7, Satz 4) schreibt selbst korrekt: „Um die Südspitze Indiens läuft der Geleitzug Kollam an der Malabarküste an“. Die Mannschaft setzte also weder über die Westghats (Maabar → Kollam) noch durch Sindh/Belutschistan (Cambay → Ketsch-Makran) auf dem Landweg über. Umgekehrt trennen das Daba- und Qinling-Gebirge das Sichuan-Becken (Tschengdu am Min/Jangtse-Oberlauf) vom Han-Fluss bei Siangjang; eine durchgehende Flussfahrt existiert direkt nicht (nur Landpässe oder ein weiter Flussumweg über den Jangtse bis Wuhan und flussaufwärts den Han).
- **Belege:**
  - https://www.gutenberg.org/files/12410/12410-h/12410-h.htm (Buch III, Kap. XXII–XXX: Seeroute entlang der indischen Küsten)
  - https://www.britannica.com/biography/Marco-Polo
- **Ersatzformulierungen:**
  - `journey.json`: `n=35` `"next": "sea"`; `n=37` `"next": "sea"`; `n=26` `"next": "land"` (oder im Text den Umweg über Jangtse und Han-Fluss benennen).
  - `spec.json` Z. 106: `{"a": "maabar", "b": "kollam", "sea": true, "note": "Seeweg um Kap Komorin von der Koromandel- zur Malabarküste 1292/93"}`
  - `spec.json` Z. 108: `{"a": "cambay", "b": "makran", "sea": true, "note": "Küstenfahrt über das Arabische Meer nach Ketsch-Makran 1293"}`

### F4: Moderner Verlauf des Gelben Flusses (nach 1855) statt des historischen Laufs (1194–1855) in `spec.json`
- **Fundstelle:** `content/scenarios/polo/spec.json`, `features` (Z. 170): `{"type": "river", "name": "Gelber Fluss (Huang He)", "points": [[100.5, 35.8], [106.2, 38.5], [109.5, 40.5], [111.2, 37.5], [111.0, 34.8], [115.0, 35.2], [118.5, 37.5]]}`.
- **Befund:** Die Punkte `[115.0, 35.2], [118.5, 37.5]` zeichnen die erst nach dem Dammbruch von 1855 entstandene Nordmündung durch Shandong ins Bohai-Meer. Von 1194 bis 1855 – also während der gesamten Yuan-Zeit 1271–1295 – floss der Gelbe Fluss südlich von Shandong über das Bett des Huai-Flusses in das Gelbe Meer (etwa bei 34° N).
- **Belege:**
  - https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFv5bKor9EmBBHHF3UY4iFToSHP1RlANc0Fo31--ds3CxgKU0GpPxdxCT_FR9ktpRLjKTTQG6PXKv37a9jI0f8w7v-7-JnUMG2hE8yG_-40gaqFGFX8wg7QnPv_b_GaW3Yxi00FtwoEpVEuIGlz (*Encyclopædia Britannica* zum Gelben Fluss: Verlagerung 1194 südlich von Shandong in den Huai bis in die 1850er Jahre)
  - https://www.gutenberg.org/files/12410/12410-h/12410-h.htm (Yuan-zeitliche Hydrographie und Kaiserkanal-Verbindung zwischen Huai/Gelbem Fluss und Jangtse)
- **Ersatzformulierung:**
  - `spec.json` Z. 170: `{"type": "river", "name": "Gelber Fluss (Huang He)", "points": [[100.5, 35.8], [106.2, 38.5], [109.5, 40.5], [111.2, 37.5], [111.0, 34.8], [115.5, 34.5], [120.2, 34.1]]}`

### F5: Verengung und Gewissheitsgrad von „Locac“ als Hafen „Ligor“ auf der Malaiischen Halbinsel
- **Fundstellen:**
  - `content/scenarios/polo/film/film.json`, Szene 7, Satz 1 (Z. 82): „… sie führt an Champa vorbei um Ligor in die Straße von Malakka.“
  - `content/scenarios/polo/spec.json`, `regions` (Z. 61): `ligor` („Am Hafen Ligor im Küstenreich Locac auf der Malaiischen Halbinsel umrundete die Flotte 1291 den Golf von Siam …“).
  - `content/scenarios/polo/journey.json`, `n=32` (Z. 388–394): `"place": "Locac (Ligor)"`, `"certain": "likely"`, Koordinaten `99.96, 8.43`.
  - `content/scenarios/polo/dossier.md`, Phase 5 (Z. 27): „… über Champa (Mittelvietnam) und die Malaiische Halbinsel (*Locac*) in die Straße von Malakka …“
- **Befund:** Die jüngere sinologische Forschung (v. a. Paul Pelliot, aufbauend auf kantonesisch *Lo-huk* / 羅斛) identifiziert Polos *Locac* mehrheitlich mit **Lavo / Lopburi** in Zentralthailand (beziehungsweise einem Teil des Khmer-Raums), während „Ligor“ (Nakhon Si Thammarat) eine ältere Hypothese bleibt. Zudem liegt Ligor an der Ostküste der Malaiischen Halbinsel im Golf von Thailand – eine Flotte segelt daher nicht „um Ligor“ in die Straße von Malakka, sondern um die Südspitze der Halbinsel bei *Pentan* (Bintan).
- **Belege:**
  - https://www.gutenberg.org/files/12410/12410-h/12410-h.htm (Buch III, Kap. VII–VIII: *Locac* und *Pentan* mit Yule-Cordier-Kommentar)
  - https://www.iranicaonline.org/articles/polo-marco (überblickt die südostasiatischen Identifikationen der Seeroute)
  - https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFUKbK4iYNSZWG_I6q3-dxfzCJP5Kk6tmiV7VUvfYbXbffUuuAInZJ9gn4cwIZHpsKPXg0vLozZn0JIrROZ9WXrWoi4OUD464UBhPl7t4FlEHgRkq0HSsG9eBInlf_1n4QH2WXgsxBQ7zsqN2VwzsYSJhON2zYv2QgqTdkV9XrHZ3ZO6akoRKYJZHqXFd-UjUhC9pFrowjVL9BUBvsEZqrJgKo= (The Siam Society zu Paul Pelliot / *Locac* = *Lo-huk* / Lopburi)
- **Ersatzformulierungen:**
  - `film.json` (Szene 7, Satz 1): „Eine chinesische Akte und der Chronist Raschid ad-Din bestätigen diese Fahrt; sie führt an Champa und der Malaiischen Halbinsel vorbei in die Straße von Malakka.“
  - `journey.json` (`n=32`): `"place": "Locac (Lavo / Raum Ligor)"`, `"certain": "disputed"`, `"happened": "Über den Golf von Siam steuerte die Flotte entlang der Halbinsel und der in der Forschung meist mit Lavo (Lopburi) oder dem Raum Ligor gleichgesetzten Küste Locac um Bintan in die Straße von Malakka."`

---

## 2. Erfundene, tote oder ungenaue Quellen

Die 33 überprüften URLs und Repository-Belege in `content/scenarios/polo/sources.json` und `content/scenarios/polo/dossier.md` verweisen sämtlich auf real existierende Ausgaben, Archive, Museen oder Enzyklopädien (Project Gutenberg #10636/#12410, Treccani *DBI*, *Encyclopædia Iranica*, ANU Open Research `1885/41883`, JSTOR `2718743`, Brill `21884`, Columbia *Asia for Educators*, UNESCO World Heritage `#1389` *Site of Xanadu* und `#1561` *Quanzhou*, Metropolitan Museum of Art `39624`, `450358`, `64101`, `40514`, `51709`, `39328`, BnF Gallica `btv1b52518523g`, `btv1b52000858n`, `btv1b55002481n`, `btv1b8427170s`, *Britannica*, *World History Encyclopedia*). **Erfindungen von URLs wurden nicht festgestellt**, jedoch fünf konkrete Beleg- und Verlinkungsmängel:

1. **Unzureichend belegte 4 000-Hyperpyra-Summe in `c26` (`sources.json`, Z. 628–649):**
   - `film.json` (Szene 9, Satz 0), `story.json` (`facts`), `dossier.md` (Z. 38) und `journey.json` (`n=43`) nennen exakt **4 000 Hyperpyra**, die Beamte Johannes' II. Komnenos den Polos Ende 1294 in Trapezunt abnahmen.
   - `c26` nennt als Quellen nur Yule-Cordier *Prologue*, Ch. XIX (wo der Vorfall im Haupttext Marco Polos nicht steht, sondern aus dem Kommentar bzw. Maffeo Polos Testament / venezianischen Akten stammt) und Gullinos *DBI*-Artikel. Laut Treccani-Suchauszug erwähnt Gullino zwar die Beschlagnahme von Gütern in Trapezunt, stellt aber die Zahl „4 000 Perperi/Hyperpyra“ dort nicht als isolierten Hauptbeleg heraus; hierfür fehlen in `c26` der direkte Nachweis auf Maffeo Polos Testament / venezianische Justizakten (und die Konfiskations- bzw. Repressalienakten von 1296).
   - **Belege:**
     - https://www.treccani.it/enciclopedia/marco-polo_(Dizionario-Biografico)/
     - https://www.gutenberg.org/files/10636/10636-h/10636-h.htm

2. **Fehlender Quellennachweis für al-Wasitis Bagdad-Handschrift (1237) in `c33` (`sources.json`, Z. 817–838):**
   - Die Behauptung `c33` umfasst sowohl Liu Guandaos Jagdrolle (1280) als auch Yahya ibn Mahmud al-Wasitis *Maqamat*-Miniatur von 1237 (BnF MS Arabe 5847, fol. 119v). Die beiden unter `c33` angegebenen Quellen (`afe.easia.columbia.edu/.../polo.htm` und `gutenberg.org/.../10636-h.htm`) belegen jedoch nur Liu Guandao und die genähten Schiffe im Text, nicht die Handschrift BnF Arabe 5847 oder al-Wasiti.
   - **Belege:**
     - https://afe.easia.columbia.edu/mongols/pop/polo/polo.htm
     - https://www.gutenberg.org/files/10636/10636-h/10636-h.htm

3. **Unspezifische Startseiten-URL für Marco Polos Testament (`sources.json` `c28`, Z. 682; `dossier.md` Nr. 12, Z. 79):**
   - `https://bibliotecamarciana.cultura.gov.it/` führt lediglich auf die Hauptseite der Biblioteca Nazionale Marciana, nicht auf einen Katalog- oder Digitalisat-Eintrag von `Cod. Lat. V, 58 (=2437), n. 33`. Die Existenz und Signatur der Urkunde selbst sind jedoch anderweitig bestätigt.
   - **Belege:**
     - https://bibliotecamarciana.cultura.gov.it/
     - https://www.treccani.it/enciclopedia/marco-polo_(Dizionario-Biografico)/

4. **Übergeordnete bzw. abweichende Artikel-Slugs auf `iranicaonline.org` (`sources.json` `c35`, `c36`):**
   - `https://www.iranicaonline.org/articles/kashan` ist der mehrteilige Hauptartikel; die Keramikproduktion wird spezifisch in `kashan-vii-kashan-ware` behandelt (`https://www.iranicaonline.org/articles/kashan-vii-kashan-ware`).
   - `https://www.iranicaonline.org/articles/jami-al-tawarikh` läuft im Index unter der Transkriptions-URL `https://www.iranicaonline.org/articles/jame%ca%bf-al-tawari%e1%b8%b5/` (und für die Buchmalerei `jame-al-tavarik-ii-illustrations`).
   - **Belege:**
     - https://www.iranicaonline.org/articles/kashan-vii-kashan-ware
     - https://www.iranicaonline.org/articles/jame%ca%bf-al-tawari%e1%b8%b5/

5. **Tote interne Datei-Referenz `quellen.md` und widersprüchlicher `status` in `sources.json`:**
   - Fast alle Einträge in `sources.json` verweisen unter `used_in` auf `quellen.md`, obwohl diese Datei im Checkout `content/scenarios/polo/` nicht existiert.
   - Zudem trägt `c24` (Qalhat) den Status `"confirmed"`, obwohl `journey.json` (`n=39`) und `film.json` (Szene 8, Satz 1) die Landung in Qalhat ausdrücklich als `"disputed"` / „strittig“ markieren; ebenso trägt `c25` trotz der ausdrücklich als unbelegt markierten Opferzahl (600 auf 18) den Status `"confirmed"`.
   - **Belege:**
     - https://www.gutenberg.org/files/12410/12410-h/12410-h.htm
     - https://www.jstor.org/stable/2718743

---

## 3. Zweifelhaft

1. **Verlustzahl „600 Mitreisende auf 18 Überlebende“ (`film.json` Sz. 8, `journey.json` `n=40`, `dossier.md` Z. 38 & 47):**
   - Die Zahl stammt allein aus Marco Polos Prolog und lässt sich weder über das *Yongle Dadian* noch über Raschid ad-Din überprüfen; zudem widersprechen sich Polo (nur *Coja* überlebt) und Raschid ad-Din (Abischqa/*Apusca* lebt noch) bei der Frage, welcher der drei persischen Gesandten die Fahrt überstand. `dossier.md` und `film.json` machen die Unprüfbarkeit bereits weitgehend kenntlich; in `dossier.md` sollte die Abweichung bei den Namen der überlebenden Gesandten ergänzt werden.
   - **Belege:**
     - https://www.gutenberg.org/files/10636/10636-h/10636-h.htm
     - https://www.jstor.org/stable/2718743

2. **Dauer der Krankheit in Badachschan („fast ein Jahr“) und des Aufenthalts in Gantschou („rund ein Jahr“):**
   - `film.json` (Sz. 3–4), `journey.json` (`n=10`, `n=16`) und `dossier.md` (Z. 23 & 47) übernehmen diese zwei Jahresangaben aus Buch I. Im Gesamtfenster von Ende 1271 (Abfahrt Akko/Lajazzo) bis Sommer 1275 (Ankunft in Schangdu) bleibt für die gesamte Strecke quer durch Persien, Chorasan, Pamir, Tarimbecken und Gobi neben zwei vollen Jahren Stillstand nur wenig Reisezeit; `dossier.md` merkt die knappe Chronologie bei Badachschan an, `film.json` formuliert sie unkommentiert als Tatsache („erholt sich dort laut Bericht lange“ / „bleiben danach rund ein Jahr“).
   - **Belege:**
     - https://www.gutenberg.org/files/10636/10636-h/10636-h.htm
     - https://www.iranicaonline.org/articles/polo-marco

3. **Selbst besuchte vs. nur berichtete Stationen (`bagdad`, `kaschmir`, `karakorum`, `pagan`, `qalhat`) sowie Statthalterschaft in Yangtschou:**
   - Bei diesen fünf Stationen und der dreijährigen Statthalterschaft in Yangtschou gehen *film.json*, *dossier.md* und *journey.json* transparent mit dem Forschungsdissens um (jeweils als strittig markiert; die Behauptung zu den Belagerungsmaschinen von Siangjang 1273 wird klar als falsch benannt). Bei **Bagdad** und **Karakorum** neigt die Fachforschung allerdings noch deutlicher als bei Pagan zur Annahme bloßer Einschübe aus Hörensagen bzw. Hofberichten.
   - **Belege:**
     - https://www.britannica.com/biography/Marco-Polo
     - http://hdl.handle.net/1885/41883

4. **Gefangennahme 1298 bei Curzola vs. 1296 vor Lajazzo (`dossier.md` Z. 31 vs. `film.json` Sz. 9 / `story.json`):**
   - `dossier.md` nennt beide Forschungspositionen (traditionell Curzola Sept. 1298 nach Ramusio vs. früheres Gefecht 1296 vor Lajazzo nach Jacopo da Acqui / neuerer Kritik), während `film.json` und `story.json` offen lassen, wann und wo die Gefangennahme geschah („Im Seekrieg gegen Genua gerät Marco in Gefangenschaft“ – diese vorsichtige Fassung ist sauber).
   - **Belege:**
     - https://www.treccani.it/enciclopedia/marco-polo_(Dizionario-Biografico)/
     - https://www.iranicaonline.org/articles/polo-marco

5. **Anzahl der Schiffe (14 viermastige Dschunken) und genaues Abfahrtsjahr (1290/1291 vs. 1292):**
   - Die chinesische Akte im *Yongle Dadian* bestätigt die Entsendung der drei Gesandten über Quantschou Ende 1290 (Abfahrt Anfang 1291) und Raschid ad-Din bestätigt Kökötschins Ankunft 1293, **ohne** jedoch Marco Polo namentlich oder die Schiffszahl 14 zu nennen. Dass alle vierzehn Schiffe vier Masten trugen, beruht allein auf Polo (einige Handschriften nennen zudem Beiboote und bis zu sechs Masten). `film.json` (Sz. 7, Satz 1) sollte klar trennen, dass Akte und Chronist die *Gesandtschaftsreise* bestätigen, nicht jedes Detail der Flottengröße.
   - **Belege:**
     - https://www.jstor.org/stable/2718743
     - https://www.gutenberg.org/files/10636/10636-h/10636-h.htm

---

## 4. Bestätigt

Folgende Kernfakten des Szenarios werden unabhängig durch Primärquellen und Fachliteratur gestützt:

1. **Vorgeschichte und Aufbruch 1271–1272:** Erste Reise von Niccolò und Maffeo Polo (ab ca. 1260 über Konstantinopel, Krim und Buchara an den Hof Kublai Khans, Rückkehr 1269); erneuter Aufbruch 1271 mit dem etwa siebzehnjährigen Marco von Venedig nach Akko; Einholung des Lampenöls aus Jerusalem; Wahl des Legaten Tedaldo Visconti am 1. September 1271 zu Papst Gregor X.; Umkehr der beiden Dominikaner Nicolò da Vicenza und Guglielmo da Tripoli in Lajazzo wegen der Angriffe Sultan Baibars'.
   - **Belege:** https://www.treccani.it/enciclopedia/marco-polo_(Dizionario-Biografico)/ · https://afe.easia.columbia.edu/mongols/pop/polo/polo.htm · https://www.gutenberg.org/files/10636/10636-h/10636-h.htm
2. **Persien und Alt-Hormus auf dem Festland (1272–1273):** Route über Täbris, Jesd und Kerman nach Alt-Hormus auf dem Festland nahe Minab (Verlegung auf die Insel Dscharun erst um 1300); Beobachtung der ohne Eisennägel mit Kokosfaserschnüren vernähten Schiffe; Abbruch des Seeplans und Rückweg durch die Wüste Lut nach Tun/Qaen in Chorasan.
   - **Belege:** https://www.iranicaonline.org/articles/hormuz-ii/ · https://www.iranicaonline.org/articles/polo-marco
3. **Baktrien, Pamir, Tarimbecken, Hexi-Korridor und Schangdu (1273–1275):** Ruinen von Balch (seit 1221); Spinell- und Lapislazuli-Monopol in Badachschan; Pamir-Querung nach Kaschgar; südliche Seidenstraße über Chotan, Lop und Wüste Lop nach Schatschou (Dunhuang) und Gantschou; Tenduc unter dem christlich-nestorianischen Öngüt-Herrscher König Georg; Ankunft in der Sommerresidenz Schangdu im Sommer 1275.
   - **Belege:** https://whc.unesco.org/en/list/1389/ · https://www.unesco.org/en/articles/about-silk-roads · https://www.britannica.com/biography/Marco-Polo
4. **Yuan-Verwaltung, Währungen, Steuern und Mauer-Erklärung (1275–1291):** Beschreibung von Khanbaliq (Dadu), Maulbeerbaum-Papiergeld (*Chao*), Steinkohle und Kurierpost (*Jam*); genaue Übereinstimmung von Kaurikursen und Sole-Salzsteuern in Yunnan (Jatschi/Dali) sowie den Handels- und Salzsteuern Hangtschous (Kapitulation 1276, Ende der Song 1279) mit Yuan-Akten; nachweisliche Falschheit von Polos Eigenanteil an den Bliden von Siangjang (bereits März 1273 durch Ismail und Ala al-Din erobert); Fehlen der Ming-zeitlichen Steinmauer im 13. Jahrhundert.
   - **Belege:** https://brill.com/display/title/21884 · http://hdl.handle.net/1885/41883 · https://afe.easia.columbia.edu/mongols/pop/polo/polo_wood.htm
5. **See-Rückfahrt von Quantschou nach Persien und Heimkehr 1295:** Auslaufen aus Quantschou (*Zayton*) Anfang 1291 zur Begleitung Prinzessin Kökötschins für Ilchan Arghun mit den Gesandten Oulatay, Apusca und Coja (bestätigt durch *Yongle Dadian* 1290 und Raschid ad-Din); Zwischenhalte in Champa, Sumatra (fünf Monate Monsunwartezeit in befestigtem Lager bei Samudra), Sri Lanka, Mylapore (Thomasgrab von Christen und Muslimen besucht), Kollam (Pfeffer, Indigo), Gujarat/Cambay, Makran und Alt-Hormus (1293); Tod Arghuns bereits 1291 und Übergabe Kökötschins an Ghazan unter Ilchan Gaichatu; Heimreise mit goldenen *Paiza*-Tafeln über Täbris, Trapezunt, Konstantinopel und Negroponte nach Venedig (1295).
   - **Belege:** https://www.jstor.org/stable/2718743 · https://whc.unesco.org/en/list/1561/ · https://www.metmuseum.org/art/collection/search/39624
6. **Kerker in Genua (1298), Handschriftenlage und Testament von 1324:** Entstehung von *Le Devisement du Monde* in franko-italienischer Sprache mit Rustichello da Pisa (kein Autograph erhalten, rund 140–150 Handschriften); Testament vom 9. Januar 1324 (*more veneto* 1323) in Venedig mit Freilassung seines versklavten tatarischen Dieners Peter (*Petrus Tartarus*) und Vermächtnis von 100 Lire.
   - **Belege:** https://gallica.bnf.fr/ark:/12148/btv1b52518523g · https://gallica.bnf.fr/ark:/12148/btv1b52000858n · https://www.treccani.it/enciclopedia/marco-polo_(Dizionario-Biografico)/

---

## 5. Kartenfehler (Technik, Geografie, Routennetz)

1. **`film.json` `names`-Schlüssel `"mylapore"` statt `"maabar"` (Z. 154):** Bricht die Zuordnung zum Brettgebiet `"maabar"` aus `spec.json` und `journey.json` (siehe F2).
2. **Fehlende `areas`- und `routes`-Felder in `film.json`:** Laut Szenariovorgabe soll in `film.json` zu jedem Satz das erreichte Gebiet aufleuchten (`areas`) und der Weg dorthin gezeichnet werden (`routes`). Derzeit fehlen beide Felder vollständig; zudem enthält `names` Überbegriffe bzw. nicht als Brettgebiet vorhandene Orte (`kleinarmenien`, `persien`, `golf`, `pamir`, `wueste_lop`, `yunnan`, `jangtse`, `jerusalem`).
3. **Gelber Fluss in `spec.json` (`features`, Z. 170):** Zeichnet die post-1855-Mündung ins Bohai-Meer (`[118.5, 37.5]`) statt des Yuan-zeitlichen Südlaufs (1194–1855) ins Gelbe Meer (siehe F4).
4. **Indus-Oberlauf in `spec.json` (`features`, Z. 168):** Beginnt bei `[75.5, 34.5]` (Raum Kaschmir/Srinagar) statt am tatsächlichen oberen Indusknick bei Skardu/Gilgit (ca. `[75.5, 35.4]`) über Attock (`[72.2, 33.9]`).
5. **Fehlerhafte Transporttypen (`next`) in `journey.json` und fehlendes `sea: true` in `spec.json`:** `n=35` (`maabar` → `kollam`) und `n=37` (`cambay` → `makran`) stehen auf `"land"` statt `"sea"`, `n=26` (`tschengdu` → `siangjang`) steht auf `"river"` trotz des Gebirgsriegels zwischen Sichuan und dem Han-Tal (siehe F3).
6. **Verortung von `ligor` (`Locac`) in `spec.json` und `journey.json`:** Sitzt als `likely` auf Nakhon Si Thammarat (`99.96° O, 8.43° N`), während die neuere Forschung *Locac* meist mit Lavo/Lopburi in Zentralthailand (ca. `100.62° O, 14.80° N`) identifiziert (siehe F5).
7. **Gruppenzugehörigkeit Südostasiens zu `mangi` (`spec.json`, Z. 27 & 60–62):** Historisch bezeichnet *Mangi* (*Manzi*) nur das ehemalige Süd-Song-Gebiet in Südchina, nicht Champa (Vietnam), die Malaiische Halbinsel oder Sumatra. Die deutsche Gruppenbezeichnung („Kaiserkanal, Südchina und Südmeer“) fängt dies zwar sprachlich auf, die interne Gruppen-ID `mangi` ist jedoch geografisch unscharf.
8. **Überlange Landverbindung `bagdad–qalhat` (`spec.json`, Z. 121):** Verbindet Bagdad und Qalhat (~1 800 km über den Persischen Golf bzw. die Arabische Halbinsel) ohne `sea: true`, obwohl der Handelsverkehr zwischen Basra/Mesopotamien und Oman überwiegend zur See durch den Persischen Golf lief.

- **Belege zu den geografisch-kartografischen Prüfpunkten:**
  - https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFv5bKor9EmBBHHF3UY4iFToSHP1RlANc0Fo31--ds3CxgKU0GpPxdxCT_FR9ktpRLjKTTQG6PXKv37a9jI0f8w7v-7-JnUMG2hE8yG_-40gaqFGFX8wg7QnPv_b_GaW3Yxi00FtwoEpVEuIGlz (*Encyclopædia Britannica* zum Gelben Fluss)
  - https://www.iranicaonline.org/articles/hormuz-ii/
  - https://gallica.bnf.fr/ark:/12148/btv1b55002481n

---

## 6. Fehlende Perspektiven

1. **Frauen und Prinzessin Kökötschin:** In `film.json`, `story.json` und `journey.json` erscheint die siebzehnjährige Kökötschin fast nur als stummes Begleitobjekt („um Prinzessin Kökötschin … nach Persien zu geleiten“). Ihre eigene Lage in der mongolischen Heiratsdiplomatie – aus ihrem Stamm und Hof weg über tausende Kilometer verschickt, nach dem Tod des designierten Bräutigams Arghun einem seiner Söhne (Ghazan) zugewiesen – sowie die politische Rolle mongolischer Fürstinnen (*Chatun*) am Yuan- und Ilchanhof bleiben ausgeblendet.
2. **Versklavte Menschen, Seeleute und Arbeitskräfte entlang der Route:** `dossier.md` (Z. 39) ordnet Marco Polos versklavten tatarischen Diener Peter (*Petrus Tartarus*) knapp in den Schwarzmeer-Sklavenhandel ein; in `film.json` und `story.json` erscheint die Freilassung erst im Schluss-Satz ohne Kontext, wie Menschen aus dem Schwarzmeerraum und Innerasien als Haus- und Arbeitssklaven nach Venedig und Genua verschleppt wurden. Ebenso fehlen die Lebens- und Arbeitsbedingungen der nicht namentlich bekannten chinesischen, malaiischen, indischen und arabischen Seeleute auf den 14 Dschunken sowie der Arbeiter in den Monopol-Bergwerken (Badachschan) und Salzsalinen (Yunnan, Yangtschou).
3. **Asiatische, muslimische und indische Handelsperspektiven:** Der gesamte Bogen wird nahezu ausschließlich aus dem Blickwinkel europäischer „Entdeckung“ für Venedig erzählt. Dass die Seidenstraße und insbesondere der Seehandel im Indischen Ozean längst vor 1271 von persischen, arabischen, tamilischen, malaiischen und chinesischen Kaufleuten und Gelehrten getragen wurden (was sich u. a. in Raschid ad-Dins Weltgeschichte und später bei Ibn Battuta spiegelt), wird in `film.json` und `story.json` kaum als eigenständiger Kontext sichtbar.
4. **Zivile Opfer der Yuan- und Ilchan-Eroberungen:** Während `dossier.md` (Z. 37) Zerstörungen und Feldzüge gegen Song-China, Birma, Champa, Vietnam und Japan sowie militärische Überwachung Hangtschous nennt, erscheinen dieselben Ereignisse in `film.json` teils verknappt oder als Kampfkulisse („Kampf mongolischer Bogenschützen gegen Birmas Kriegselefanten“); die Folgen für die unterworfene Stadt- und Landbevölkerung (etwa bei der Verwüstung Balchs 1221, der Eroberung Bagdads 1258 oder der Belagerung Siangjangs 1267–1273) bleiben randständig.

- **Belege:**
  - https://medievalslavery.org/ (Teaching Medieval Slavery and Captivity: Übersetzung von Marco Polos Testament von 1324 durch Hannah Barker und Einordnung von *Petrus Tartarus* in den Schwarzmeer-Sklavenhandel)
  - https://www.gutenberg.org/files/10636/10636-h/10636-h.htm (Testament von 1324 und Prolog)
  - https://www.iranicaonline.org/articles/jame%ca%bf-al-tawari%e1%b8%b5/ (persisch-mongolische Geschichtsschreibung aus Sicht des Ilchanats)
