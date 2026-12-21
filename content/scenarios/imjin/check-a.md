# Check A: Unabhängige Fakten-, Quellen- und Kartenprüfung (`imjin`)

Geprüfte Dateien: `content/scenarios/imjin/film/film.json`, `content/scenarios/imjin/film/story.json`, `content/scenarios/imjin/spec.json`, `content/scenarios/imjin/dossier.md` (eine Datei `content/scenarios/imjin/journey.*` existiert in diesem Checkout nicht). Abgleich gegen `content/scenarios/imjin/sources.json` nach vorheriger unabhängiger Web- und Literaturrecherche (Stand 2026-12-16).

---

## 1. Errors (Fehler)

### 1.1 Falsches Mondkalender-Datum der Kampaku-Übergabe an Toyotomi Hidetsugu
- **Fundstelle:** `content/scenarios/imjin/dossier.md` (Vorgeschichte, Z. 15); `content/scenarios/imjin/sources.json` (`imjin-03`).
- **Originaltext (`dossier.md`, Z. 15):**
  > Im Februar 1592 (1. Mondmonat Tenshō 20) übergab er das Hofamt des *Kampaku* (Kaiserregenten) seinem adoptierten Neffen Toyotomi Hidetsugu und führte fortan den Titel *Taikō*, behielt jedoch die oberste politische und militärische Gewalt [3][21].
- **Befund:** Die förmliche Ernennung Toyotomi Hidetsugus zum *Kampaku* erfolgte am **28. Tag des 12. Mondmonats Tenshō 19** (天正19年12月28日), was dem **10. Februar 1592** gregorianisch entspricht – nicht dem «1. Mondmonat Tenshō 20».
- **Deutscher Ersatz (ähnliche Länge):**
  > Am 10. Februar 1592 (28. Tag des 12. Mondmonats Tenshō 19) übergab er das Hofamt des *Kampaku* (Kaiserregenten) seinem adoptierten Neffen Toyotomi Hidetsugu und führte fortan den Titel *Taikō*, behielt jedoch die oberste politische und militärische Gewalt [3][21].
- **Geprüfte Quellen:**
  - https://www.hup.harvard.edu/books/9780674390263
  - https://www.britannica.com/biography/Toyotomi-Hideyoshi
  - https://doi.org/10.1017/CHOL9780521223553.007

### 1.2 Kalendermissverständnis bei der Beisetzung der Nasen im *Hanazuka* / *Mimizuka*
- **Fundstelle:** `content/scenarios/imjin/dossier.md` (Gewalt gegen die Bevölkerung, Z. 56).
- **Originaltext (`dossier.md`, Z. 56):**
  > Zehntausende eingesalzene Nasen wurden im September 1597 in Kyōto nahe dem Tempel Hōkō-ji im Hügel *Hanazuka* («Nasenhügel») beigesetzt, den Gelehrte der Edo-Zeit beschönigend in *Mimizuka* («Ohrenhügel») umbenannten [1][20].
- **Befund:** `September 1597` setzt fälschlich den 9. japanischen Mondmonat (28. Tag des 9. Monats Keichō 2, 慶長2年9月28日) mit September gleich – derselbe Umrechnungsfehler, vor dem `dossier.md` in Streitfrage 5 selbst warnt. Gregorianisch fand die Weihe unter Abt Seishō Jōtai am **7. November 1597** statt (wie `film.json` Szene 8 und `sources.json` `imjin-32` korrekt mit November 1597 bzw. 7. November 1597 angeben). Zudem wurden dort neben koreanischen auch zehntausende Ming-chinesische Opfer bestattet.
- **Deutscher Ersatz (ähnliche Länge):**
  > Zehntausende eingesalzene Nasen koreanischer und chinesischer Opfer wurden am 7. November 1597 in Kyōto nahe dem Tempel Hōkō-ji im Hügel *Hanazuka* («Nasenhügel») beigesetzt, den Gelehrte der Edo-Zeit beschönigend in *Mimizuka* («Ohrenhügel») umbenannten [1][20].
- **Geprüfte Quellen:**
  - https://refubium.fu-berlin.de/
  - https://doi.org/10.4324/9781315767208

### 1.3 Falsche Verortung der Flottenstützpunkte Kuki Yoshitakas (`regions.osaka`)
- **Fundstelle:** `content/scenarios/imjin/spec.json` (`regions.osaka`, Z. 463).
- **Originaltext (`spec.json`, Z. 463):**
  > Residenzfestung Burg Ōsaka, Handelsstadt Sakai und die Küstenstützpunkte des Flottenführers Kuki Yoshitaka.
- **Befund:** Kuki Yoshitakas Herrschaftssitz und Hauptmarinestützpunkt lag 1592 nicht in Settsu oder Kii (`regions.osaka`), sondern auf **Burg Toba in der Provinz Shima** (heute Präfektur Mie, zwischen Ise und Kii). Zwar stammte die Familie historisch aus dem Kumano-Raum (Kii) und kämpfte 1576/1578 an der Kizu-Mündung in Settsu, doch 1592 war Toba (Shima) Yoshitakas Basis.
- **Deutscher Ersatz (ähnliche Länge):**
  > Residenzfestung Burg Ōsaka, Handelsstadt Sakai sowie Häfen und Küstenkontingente der Bucht von Ōsaka und der Halbinsel Kii.
- **Geprüfte Quellen:**
  - https://www.city.toba.mie.jp/soshiki/kikakuseisaku/gyomu/4/1/2/2767.html
  - https://www.jref.com/articles/toba-castle.675/

### 1.4 Verwechslung von *Bungo* und *Buzen* (`regions.chikuzen`)
- **Fundstelle:** `content/scenarios/imjin/spec.json` (`regions.chikuzen`, Z. 407 und Z. 413).
- **Originaltext (`spec.json`, Z. 407 & Z. 413):**
  > `name`: `"Chikuzen und Bungo (Hakata)"` · `note`: `"Nachschubhafen Hakata sowie Buzen unter Kuroda Nagamasa, dem Befehlshaber der Dritten Division."`
- **Befund:** Der Regionsname nennt `Chikuzen und Bungo`, die zugehörige Notiz hingegen `Buzen` (Kuroda Nagamasa). Historisch lagen zwischen Hakata (Chikuzen, Kobayakawa Takakage) und Bungo (Ōtomo Yoshimune, der gemeinsam mit Kuroda die Dritte Division führte) die beiden getrennten Provinzen **Buzen** (Kuroda Nagamasa) und **Bungo** (Ōtomo Yoshimune).
- **Deutscher Ersatz (ähnliche Länge):**
  > `name`: `"Chikuzen, Buzen und Bungo (Hakata)"` · `note`: `"Nachschubhafen Hakata (Chikuzen) sowie Buzen unter Kuroda Nagamasa und Bungo unter Ōtomo Yoshimune in der Dritten Division."`
- **Geprüfte Quellen:**
  - https://doi.org/10.1017/CHOL9780521223553.007
  - https://www.hup.harvard.edu/books/9780674390263

### 1.5 Irreführende Darstellung von Hoeryeong und Tumen-Vorstoß in `film.json`
- **Fundstelle:** `content/scenarios/imjin/film/film.json` (Szene 2, Satz 5, Z. 26).
- **Originaltext (`film.json`, Z. 26):**
  > Im Nordosten zieht Katō Kiyomasa bis Hoeryeong, fängt zwei Prinzen und bekämpft kurz Orangai-Jurchen.
- **Befund:** Katō Kiyomasa fing die Prinzen Imhae und Sunhwa nicht selbst im Kampf; vielmehr nahm ein lokaler Aufstand unter **Kuk Gyeong-in** in Hoeryeong die Prinzen fest und lieferte sie am 23. Juli 1592 an Katō aus (wie `dossier.md` Z. 31 zutreffend schildert). Zudem verschweigt «bekämpft kurz Orangai-Jurchen», dass die berittenen Orangai Katō nach erstem Vorstoß zum Rückzug über den Tumen zwangen.
- **Deutscher Ersatz (ähnliche Länge):**
  > In Hoeryeong liefern Aufständische Katō Kiyomasa zwei Prinzen aus; jenseits des Tumen schlagen Orangai-Jurchen ihn zurück.
- **Geprüfte Quellen:**
  - https://doi.org/10.1017/CHOL9780521223553.007
  - http://sillok.history.go.kr/

---

## 2. Invented or dead sources (Erfundene, vertauschte oder tote Quellen)

### 2.1 Falsche / ungültige DOI für Kenneth M. Swope (Ningxia-Meuterei 1592)
- **Fundstelle:** `content/scenarios/imjin/dossier.md` (Quelle 8, Z. 116); `content/scenarios/imjin/sources.json` (`imjin-09`).
- **Gegebene Angabe:** `https://doi.org/10.1353/lit.2002.0005` (ohne Jahresangabe in `dossier.md`).
- **Befund:** Diese DOI existiert für Swopes Aufsatz nicht. Der tatsächliche Beitrag «All Men Are Not Brothers: Ethnic Identity and Dynastic Loyalty in the Ningxia Troop Mutiny» erschien in *Late Imperial China*, Bd. 24, Nr. 1 (Juni 2003), S. 79–129, unter **`https://doi.org/10.1353/late.2003.0010`**.
- **Geprüfte Quellen:**
  - https://doi.org/10.1353/late.2003.0010
  - https://oupress.com/9780806140568/a-dragons-head-and-a-serpents-tail/

### 2.2 Falsche DOI für Brett L. Walker (*The Conquest of Ainu Lands*)
- **Fundstelle:** `content/scenarios/imjin/dossier.md` (Quelle 18, Z. 126); `content/scenarios/imjin/sources.json` (`imjin-14`).
- **Gegebene Angabe:** `https://doi.org/10.1525/9780520928930`.
- **Befund:** Diese DOI verweist tatsächlich auf ein völlig anderes Buch (Mounira M. Charrad, *States and Women's Rights: The Making of Postcolonial Tunisia, Algeria, and Morocco*), nicht auf Brett L. Walkers *The Conquest of Ainu Lands: Ecology and Culture in Japanese Expansion, 1590–1800* (UC Press 2001, ISBN 978-0-520-22736-1).
- **Geprüfte Quellen:**
  - https://www.ucpress.edu/books/the-conquest-of-ainu-lands/paper
  - https://doi.org/10.1525/jjs.2003.29.1.207

### 2.3 Unbelegte Bestandsangaben (`folger.edu`, `loc.gov`) für Ortelius' Karte von 1595
- **Fundstelle:** `content/scenarios/imjin/sources.json` (`imjin-55`, bezogen auf `pictures.md` 4.2).
- **Befund:** Die beiden mit `url: null` genannten Institutionen (`folger.edu` und `loc.gov`) ließen sich per gezielter Domain-Suche für *Iaponiae Insulae Descriptio* (Ortelius/Teixeira 1595) nicht nachweisen; das Kartenblatt selbst ist authentisch und u. a. in der David Rumsey Historical Map Collection sowie im Nichibunken-Archiv digital zugänglich.
- **Geprüfte Quellen:**
  - https://www.davidrumsey.com/luna/servlet/detail/RUMSEY~8~1~264101~90039308:Iaponiae-Insulae-Descriptio--Ludoic
  - https://www.britannica.com/place/Korea/Foreign-invasions

### 2.4 Nicht vorhandene Referenzdatei `quellen.md`, pauschale Startseiten-URLs und fehlende Britannica-Slugs
- **Fundstelle:** `content/scenarios/imjin/sources.json` (`imjin-47` bis `imjin-56`, `used_in` verweist auf `quellen.md`); `content/scenarios/imjin/dossier.md` (Quellen 13, 20, 21, 23).
- **Befund:** Eine Datei `quellen.md` existiert weder unter `content/scenarios/imjin/` noch unter `content/scenarios/imjin/film/`. In `sources.json` tragen 22 Einträge `url: null`, während `http://sillok.history.go.kr/`, `https://refubium.fu-berlin.de/` und `https://jinju.museum.go.kr/` nur auf Startseiten verweisen. Quelle 21 (`dossier.md`, Z. 129) nennt auf `britannica.com` die angeblichen Artikel «Japanese invasions of Korea» und «Siege of Busanjin» als eigenständige Artikel neben «Toyotomi Hideyoshi» und «Yi Sun-shin»; tatsächlich sind die Themen dort in die Biographien und den Abschnitt `Foreign-invasions` des Korea-Artikels eingebettet, ohne eigene Artikel-Slugs dieses Namens.
- **Geprüfte Quellen:**
  - https://www.britannica.com/biography/Toyotomi-Hideyoshi
  - https://www.britannica.com/place/Korea/Foreign-invasions
  - https://www.britannica.com/biography/Yi-Sun-Shin
  - https://refubium.fu-berlin.de/

---

## 3. Doubtful (Zweifelhaft, überspitzt oder mehrdeutig)

### 3.1 «tausende Kriegspferde» von Jeju im Imjin-Krieg (`story.json`, Fakt 9)
- **Fundstelle:** `content/scenarios/imjin/film/story.json` (Z. 73); `content/scenarios/imjin/sources.json` (`imjin-41`).
- **Originaltext:** `Die Insel Jeju blieb den ganzen Krieg über unbesetzt und lieferte aus ihren Gestüten tausende Kriegspferde an das koreanische Heer.`
- **Befund:** Dass Jeju unbesetzt blieb und Kriegspferde lieferte, ist gesichert; der Großzüchter Kim Man-il stiftete 1594 zunächst rund 500 Pferde. Die Angabe «tausende» dürfte jedoch häufig spätere Gesamtsummen über Kim Man-ils Lebenszeit (über 1 300 Pferde bis in die Regierungszeit König Injos) bzw. über Generationen seiner Familie (ca. 20 000) auf die Jahre 1592–1598 projizieren; eine gesicherte Gesamtzahl speziell für 1592–1598 aus Staats- und Privatgestüten ist nicht belegt.
- **Geprüfte Quellen:**
  - https://www.koreaherald.com/article/1085025
  - https://www.visitjeju.net/en/detail/view?contentsid=CNTS_200000000012075

### 3.2 Zeitliche Zusammenziehung von Namwon (September) und Chiksan (Oktober 1597)
- **Fundstelle:** `content/scenarios/imjin/film/film.json` (Szene 6, Satz 4, Z. 71).
- **Originaltext:** `Im September erstürmen die Angreifer Namwon, dringen durch Jeolla vor und werden erst bei Chiksan gestoppt.`
- **Befund:** Namwon fiel am 26. September 1597 (gregorianisch), die Schlacht bei Chiksan (Jiksan) fand jedoch erst am **16. Oktober 1597** (gregorianisch) statt. Obwohl das Datumsfeld der Szene «Sommer bis Oktober 1597» angibt, suggeriert der Satzbau, auch Chiksan habe im September gelegen.
- **Geprüfte Quellen:**
  - https://doi.org/10.1017/CHOL9780521223553.007
  - http://sillok.history.go.kr/

### 3.3 Rückgang des steuerbaren Ackerlandes auf pauschal «ein Drittel»
- **Fundstelle:** `content/scenarios/imjin/film/film.json` (Szene 9, Satz 3, Z. 104); `content/scenarios/imjin/dossier.md` (Z. 66); `content/scenarios/imjin/sources.json` (`imjin-36`).
- **Originaltext:** `das steuerbare Ackerland ist auf ein Drittel geschrumpft` / `auf rund ein Drittel des Vorkriegsstandes`.
- **Befund:** Vor 1592 umfasste das registrierte Steuerland rund 1,5–1,7 Mio. *Gyeol*; unmittelbar nach Kriegsende sank es auf ca. 300 000 *Gyeol* (eher ein Fünftel) und erholte sich bei späteren Zählungen (etwa 1611 in den drei Südprovinzen *Samnam*) auf rund 540 000 *Gyeol* (etwa ein Drittel). Die Spannweite «etwa ein Fünftel bis ein Drittel» wäre genauer.
- **Geprüfte Quellen:**
  - https://doi.org/10.4324/9781315767208
  - https://doi.org/10.1353/jks.1988.0009

### 3.4 «Nach zweihundert Jahren weitgehenden Friedens im Landesinneren»
- **Fundstelle:** `content/scenarios/imjin/dossier.md` (Die Seiten und ihre Ziele, Z. 23).
- **Befund:** Im Kern zutreffend für das Binnenland zwischen 1392 und 1592; allerdings erschütterte 1555 der große *Eulmyo*-Überfall japanischer Piraten (~70 Schiffe) die Südküste (Jeolla/Gyeongsang) und führte zur dauerhaften Einrichtung des Grenzverteidigungsrats (*Bibyeonsa*), neben den Kämpfen gegen Jurchen im Norden (z. B. Nitanggae-Aufstand 1583).
- **Geprüfte Quellen:**
  - https://www.ucpress.edu/books/the-book-of-corrections/paper
  - https://doi.org/10.4324/9781315767208

### 3.5 Chronologie der Herbstoffensive 1598 auf Ulsan, Sacheon und Suncheon
- **Fundstelle:** `content/scenarios/imjin/dossier.md` (Verlauf in Phasen 5, Z. 41); `content/scenarios/imjin/sources.json` (`imjin-30`).
- **Befund:** Die koordinierte Offensive fand ab Ende September/Oktober 1598 statt (das Gefecht von Sacheon wird in westlichen Darstellungen je nach Kalenderumrechnung auf den 28.–29. September oder Ende Oktober/Anfang November 1598 datiert), während Hideyoshi bereits am 18. September gestorben war und der Rückzugsbefehl erst anlief. Das Grundnarrativ stimmt, einzelne gregorianische Daten variieren in der Literatur.
- **Geprüfte Quellen:**
  - https://doi.org/10.1353/jmh.2005.0059
  - https://doi.org/10.1353/jks.1988.0009

---

## 4. Confirmed (Bestätigt)

Alle übrigen zentralen Tatsachenbehauptungen in `film.json`, `story.json`, `spec.json` und `dossier.md` wurden durch unabhängige Forschung und Quelleneinsicht bestätigt:

- **Kriegsnamen und Historiographie** (*Imjin Waeran*, *Jeongyu Jaeran*, *Bunroku-Keichō no Eki*, *Wanli Chaoxian zhi yi*, Vergleich mit 1636/37): `dossier.md` Z. 5–11, `story.json` Z. 65.
  - https://doi.org/10.4324/9781315767208
  - https://doi.org/10.1017/CHOL9780521223553.007
- **Vorgeschichte in Japan, Ryūkyū, Joseon, Ming und Mandschurei** (Einigung 1590 bei Odawara; Hizen-Nagoya und rund 158 800 Mann in neun Divisionen; Forderung an König Shō Nei von Ryūkyū; Durchmarschverweigerung Joseons; Yi Sun-sins Ernennung in Yeosu 1591; Bo Bais Meuterei in Ningxia 1592; Nurhacis Aufstieg in Fe Ala bis 1591 und sein 1592 von Ming und Joseon abgelehntes Hilfsangebot): `film.json` Z. 10–15, `story.json` Z. 16, 68, 72, `dossier.md` Z. 15–27, `spec.json` (`regions.hizen`, `regions.satsuma`, `regions.peking`, `regions.jianzhou`).
  - https://www.hup.harvard.edu/books/9780674390263
  - https://saga-museum.jp/nagoya/
  - https://doi.org/10.1353/late.2003.0010
  - https://doi.org/10.1017/CHOL9780521243346.003
- **Hideyoshis 25-Punkte-Plan vom 27. Juni 1592** (18. Tag des 5. Mondmonats: Tennō Go-Yōzei nach Peking, Hidetsugu als Kampaku Chinas, Hideyoshi in Ningbo): `story.json` Z. 66, `dossier.md` Z. 24.
  - https://doi.org/10.1017/CHOL9780521223553.007
  - https://www.hup.harvard.edu/books/9780674390263
- **Feldzug 1592 und gregorianische Daten** (23. Mai Landung bei Busan, Fall von Busanjin und Dongnae unter Massakern; 7. Juni Niederlage Sin Rips bei Chungju durch Arkebusen/Spieße; 9. Juni Flucht König Seonjos nach Uiju, Verbrennung der Sklavenregister im *Jangnyewon* und der Paläste inklusive Gyeongbokgung; 12. Juni Einmarsch in Hanseong; Juli Fall Pjöngjangs; 14. August Sieg Yi Sun-sins bei Hansando mit *Panokseon* und *Geobukseon*, Umstrittenheit der Eisenplattenpanzerung; Abwehr bei Ungchi, Ichi, Yeonan, Jinju im November 1592 und Jeong Mun-bu in Hamgyeong): `film.json` Z. 22–38, `story.json` Z. 67, `dossier.md` Z. 31–33, 55, 73.
  - https://www.unesco.org/en/memory-world/nanjung-ilgi-war-diary-admiral-yi-sun-sin
  - https://doi.org/10.1353/jmh.2005.0059
  - https://jinju.museum.go.kr/
  - https://www.royalpalace.go.kr
- **Ming-Eingreifen, Patt, Waffenruhe und Gure 1593–1596** (Zu Chengxuns gescheiterter Vorstoß; Song Yingchang und Li Rusong mit ca. 40 000 Mann, Südtruppen unter Wu Weizhong und schwerer Artillerie; 6.–8. Februar 1593 Rückeroberung Pjöngjangs; 27. Februar Byeokjegwan; 14. März Haengju mit *Hwacha*; Mai Räumung Hanseongs und Rückzug in *Wajō*-Küstenfestungen; 20.–27. Juli zweiter Angriff auf Jinju mit Massaker; Herbst 1593 Nurhacis Sieg am Berg Gure gegen die Neun-Stämme-Koalition; Dezember 1593 Gregorio de Céspedes in Ungcheon; Täuschung durch Shen Weijing und Konishi Yukinaga sowie Scheitern der Gesandtschaft 1596): `film.json` Z. 45–60, `story.json` Z. 69, `dossier.md` Z. 35–37.
  - https://doi.org/10.1179/072924703791201989
  - https://doi.org/10.1080/07075332.2002.9640980
  - https://doi.org/10.1017/CHOL9780521243346.003
- **Zweiter Feldzug und Kriegsende 1597–1598** (ca. 140 000 Mann; Absetzung Yi Sun-sins; 28. August 1597 Katastrophe Won Gyuns bei Chilcheollyang; 26. Oktober 1597 Sieg bei Myeongnyang mit 13 gegen über 130 Schiffe; Januar/Februar 1598 Belagerung von Ulsan im Winterregen durch Yang Hao/Ma Gui; Herbst 1598 Abwehrerfolg Shimazu Yoshihiros bei Sacheon; 18. September 1598 Tod Hideyoshis auf Burg Fushimi und geheimer Abzugsbefehl des *Go-Tairō*; 16. Dezember 1598 Schlacht von Noryang unter Chen Lin und Yi Sun-sin und Tod Yi Sun-sins): `film.json` Z. 68–83, 102–103, `story.json` Z. 62, `dossier.md` Z. 39–41.
  - https://doi.org/10.1353/jks.1988.0009
  - https://www.worldhistory.org/article/1395/the-japanese-invasion-of-korea-1592-8-ce/
  - https://www.britannica.com/biography/Yi-Sun-Shin
- **Kriegsverbrechen, Sklaverei, Überläufer und Nachkriegsordnung** (Nasentrophäen und *Hanauke-jō*-Quittungen; Keinen über Menschenhändler; 50 000–60 000 bis über 100 000 Verschleppte, u. a. Kang Hang, Verkauf über Nagasaki auch an Portugiesen; Ansiedlung von Töpfern für Satsuma, Karatsu/Arita, Hagi; mehrere tausend *Hangwae*-Überläufer bis ca. 10 000; Hungersnöte, Seuchen und Ming-Übergriffe; Sekigahara 1600, *Tongsinsa* ab 1607, Kiyu-Vertrag 1609 und Rückkehr mehrerer tausend – ca. 7 500 – Gefangener; Aufstieg der Mandschu 1616/1637/1644): `film.json` Z. 90–106, `story.json` Z. 62, 70–71, 75, `dossier.md` Z. 55–68.
  - https://doi.org/10.2307/25066332
  - https://doi.org/10.7312/columbia/9780231163705.001.0001
  - https://doi.org/10.36960/9780824884512
  - https://www.unesco.org/en/memory-world/documents-joseon-tongsinsachosen-tsushinshi-history-peace-building-and-cultural-exchanges-between-korea
  - https://www.metmuseum.org/art/collection/search/50350
  - https://www.metmuseum.org/art/collection/search/63116

---

## 5. Map mistakes (Karten- und Geographiefehler in `spec.json`)

1. **`regions.osaka` (Z. 463):** Kuki Yoshitakas Flottenstützpunkt lag 1592 in Toba (Provinz Shima), nicht in Settsu/Kii (siehe Fehler 1.3 mit Ersatztext).
   - https://www.city.toba.mie.jp/soshiki/kikakuseisaku/gyomu/4/1/2/2767.html
   - https://www.jref.com/articles/toba-castle.675/
2. **`regions.chikuzen` (Z. 407 & Z. 413):** Überschrift nennt `Chikuzen und Bungo`, Notiz hingegen `Buzen` (siehe Fehler 1.4 mit Ersatztext).
   - https://doi.org/10.1017/CHOL9780521223553.007
   - https://www.hup.harvard.edu/books/9780674390263
3. **`features` `Fe Ala (Hetu Ala)` und `Gure 1593` (Z. 654 & Z. 659):**
   - **Original (`spec.json`, Z. 654 & Z. 659):** `{"type": "fort", "name": "Fe Ala (Hetu Ala)", "lon": 124.50, "lat": 41.73}` und `{"type": "battle", "name": "Gure 1593", "lon": 124.70, "lat": 41.80}`.
   - **Fehler:** Hetu Ala / Fe Ala im Kreis Xinbin (Yongling am Suzi-Fluss) liegt tatsächlich bei ca. **41.70° N, 124.86° O** (Fe Ala unmittelbar südwestlich davon); der Berg Gure (古勒山, nahe Shangjiahe/Gulou) liegt östlich bzw. nordöstlich im selben Talraum bei ca. **41.7–41.8° N, 124.8–125.1° O**. Die Marker stehen rund 25–30 km zu weit westlich.
   - **Deutscher Ersatz:** `{"type": "fort", "name": "Fe Ala (Hetu Ala)", "lon": 124.86, "lat": 41.70}` und `{"type": "battle", "name": "Gure 1593", "lon": 124.95, "lat": 41.78}`.
   - **Geprüfte Quellen:**
     - https://whc.unesco.org/en/list/1004/maps/
     - https://doi.org/10.1017/CHOL9780521243346.003
4. **`borders` `hizen`–`satsuma` (Z. 594):**
   - **Original (`spec.json`, Z. 594):** `{"a": "hizen", "b": "satsuma"}` (als reine Landgrenze modelliert).
   - **Fehler:** Hizen und Higo (`Satsuma und Higo`) besitzen keine direkte Landgrenze; zwischen ihnen liegen die Provinz Chikugo bzw. die Ariake-/Shimabara-Bucht (Seeweg von der Halbinsel Shimabara nach Higo).
   - **Deutscher Ersatz:** `{"a": "hizen", "b": "satsuma", "sea": true, "note": "Ariake- und Shimabara-Bucht nach Higo"}`.
   - **Geprüfte Quellen:**
     - https://www.hup.harvard.edu/books/9780674390263
     - https://saga-museum.jp/nagoya/
5. **Bestätigte Kartenteile:** Historischer Südverlauf des Gelben Flusses 1494–1855 über Xuzhou und Huai'an ins Gelbe Meer (`story.json` Z. 74, `spec.json` Z. 701); Ausgangsbesitz Frühjahr 1592 vor dem 23. Mai (alle 13 koreanischen Regionen inkl. Busan und Jeju bei Joseon; Haixi, Orangai, Chahar, Khorchin und Ezochi unabhängig); Bergbarrieren Baekdu/Rangrim sowie Koordinaten von Chungju, Hansando, Haengju, Myeongnyang, Ulsan und Noryang.
   - https://www.jstor.org/stable/j.ctv1vbd1d8
   - https://www.chinaknowledge.de/History/Terms/huanghe.html
   - https://www.ucpress.edu/books/the-conquest-of-ainu-lands/paper

---

## 6. Missing perspectives (Fehlende oder unterbelichtete Perspektiven)

1. **Frauen als Opfer, Verschleppte und Überlebende:** Weder `film.json`, `story.json` noch `dossier.md` gehen auf geschlechtsspezifische Gewalt, Versklavung und Verschleppung koreanischer Frauen nach Japan (z. B. das Schicksal der als Kind verschleppten Ota Julia) sowie die konfuzianische Stigmatisierung heimgekehrter Frauen in Joseon ein.
   - https://brill.com/display/book/edcoll/9789004392946/BP000005.xml
   - https://doi.org/10.4324/9781315767208
2. **Stimmen und Belastungen der Ming-Soldaten, der chinesischen Bevölkerung und chinesischer Opfer im *Mimizuka*:** In `film.json` und `story.json` fehlen Chinas eigene Sicherheitsmotive («Lippen und Zähne»), die fiskalischen und menschlichen Kosten für Chinas Steuerzahler und Truppen während Kaiser Wanlis «Drei Großer Feldzüge» sowie das Schicksal übergelaufener bzw. in Korea gebliebener Ming-Soldaten; `dossier.md` Z. 56 erwähnt am *Hanazuka*/*Mimizuka* zudem nicht ausdrücklich die dort ebenfalls bestatteten zehntausenden Ming-chinesischen Gefallenen.
   - https://oupress.com/9780806140568/a-dragons-head-and-a-serpents-tail/
   - https://doi.org/10.36960/9780824884512
   - https://refubium.fu-berlin.de/
3. **Alltag einfacher japanischer Zwangsausgehobener und Seeleute in `film.json` und `story.json`:** Während `dossier.md` Hunger, Kälte und Überläufer (*Hangwae*) in den *Wajō*-Lagern anspricht, fokussiert `film.json` stark auf Daimyō und Feldherren und streift das Leiden einfacher japanischer *Hyakushō* (Bauern), Ruderer und Fußsoldaten nur knapp.
   - https://doi.org/10.1017/CHOL9780521223553.007
   - https://doi.org/10.4324/9781315767208
4. **Eigenständige Akteure an den Rändern (Orangai, Ainu, Ryūkyū und innere Spannungen in Nordkorea):** In `film.json` fehlen der erfolgreiche Widerstand der Orangai-Jurchen gegen Katō Kiyomasa jenseits des Tumen, die Hintergründe des lokalen Aufstands in Hoeryeong gegen den Joseon-Hof sowie jede Erwähnung von Ainu und Ryūkyū (die nur in `dossier.md` und `spec.json` vorkommen).
   - https://www.ucpress.edu/books/the-conquest-of-ainu-lands/paper
   - https://doi.org/10.1017/CHOL9780521223553.007
