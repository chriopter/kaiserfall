# Prüfung B und Schlichtung: Der Erste Weltkrieg (`weltkrieg`)

Stand 16. Dezember 2026 · unabhängige Gegenprüfung der 20 wichtigsten Aussagen vor Einsicht in `check-a.md`, anschließend Schlichtung aller Abweichungen und offenen Punkte an den Quellen. Geprüft wurden `content/scenarios/weltkrieg/film/film.json`, `content/scenarios/weltkrieg/film/story.json`, `content/scenarios/weltkrieg/spec.json`, `content/scenarios/weltkrieg/dossier.md`, `web/static/story/quellen.md`, `content/scenarios/weltkrieg/check-a.md` und `content/scenarios/weltkrieg/sources.json`. Eine Datei `content/scenarios/weltkrieg/check.md` gibt es nicht.

> **Hinweis zur Quellenöffnung (Ehrlichkeitspflicht):** Für diese Prüfung stand keine Shell und kein Browser-/Fetch-Werkzeug zur Verfügung; recherchiert wurde ausschließlich über die Websuche. Diese liefert Zusammenfassungen und Weiterleitungslinks (`vertexaisearch.cloud.google.com/grounding-api-redirect/…`), die nur die Domain erkennen lassen, nicht die vollständige Seitenadresse. Vollständige Pfade wurden nicht erfunden. Adressen aus `quellen.md` und `dossier.md` bleiben als „Pfad nicht direkt geöffnet“ markiert; fehlerhafte oder unbestätigte Pfade sind unten benannt.

---

## 1. Benötigte Textkorrekturen (ohne Änderung an `film.json`, `story.json`, `spec.json`)

### 1a. Fällige Korrekturen in `film.json`, `story.json` und `spec.json`

| # | Datei & Stelle | Alter deutscher Text | Neuer deutscher Text | Grund |
|---|---|---|---|---|
| F2 | `content/scenarios/weltkrieg/film/film.json`, Szene 3, Satz 4 | `Im Westen graben sich die Heere ein. Bald reicht die Front vom Ärmelkanal bis an die Schweizer Grenze.` | `Im Westen graben sich die Heere ein. Bald reicht die Front von der Nordsee bis an die Schweizer Grenze.` | Die Front endete im Norden bei Nieuwpoort an der Nordsee, nicht am Ärmelkanal. |
| Z1 | `content/scenarios/weltkrieg/film/film.json`, Szene 4, Satz 5 | `Schätzungen nennen rund 100 000 tote Träger. Wie viele Einheimische am Hunger starben, weiß niemand genau.` | `Schätzungen reichen von 100 000 bis 300 000 toten Trägern. Wie viele Einheimische am Hunger starben, weiß niemand genau.` | Rund 95 000–100 000 Tote betreffen die britische Seite bzw. sind die Untergrenze; die Forschung nennt für beide Seiten 100 000 bis 300 000. |
| Z8 | `content/scenarios/weltkrieg/film/film.json`, Szene 7, Satz 1 | `Die britische Flotte schneidet Deutschland vom Welthandel ab.` | `Die britische Flotte schneidet Deutschland weitgehend vom Welthandel ab.` | Über neutrale Nachbarn (u. a. Niederlande, Skandinavien) lief bis zum US-Embargo 1917 noch erheblicher Handel. |
| F3 | `content/scenarios/weltkrieg/film/film.json`, Szene 7, Satz 4 | `Ab Februar 1917 versenken sie Schiffe ohne Warnung. Am 6. April erklären die USA Deutschland den Krieg.` | `Ab Februar 1917 versenken sie wieder Schiffe ohne Warnung. Am 6. April erklären die USA Deutschland den Krieg.` | Deutschland hatte schon von Februar bis September 1915 ohne Warnung versenkt; im Februar 1917 wurde dies wieder aufgenommen. |
| F4 | `content/scenarios/weltkrieg/film/film.json`, Szene 8, Satz 4 | `Im März 1918 diktiert Deutschland ihnen in Brest-Litowsk die Bedingungen. Russland verliert die Ukraine, Polen, Finnland und das Baltikum.` | `Im März 1918 diktiert Deutschland ihnen in Brest-Litowsk die Bedingungen. Russland muss Polen, Litauen und Kurland abgeben sowie die Ukraine, Finnland, Estland und Livland räumen.` | Korrektur auch an Prüfung A, die **Livland** im Ersatzsatz versehentlich weggelassen hatte: Art. III tritt Polen, Litauen und Kurland ab; Art. VI verlangt die Räumung von Ukraine, Finnland, Estland und Livland (Finnlands Unabhängigkeit war bereits am 31.12.1917 / 4.1.1918 anerkannt). |
| Z2 | `content/scenarios/weltkrieg/film/film.json`, Szene 10, Satz 3 | `Der Vertrag von Versailles gibt Deutschland und seinen Verbündeten die Verantwortung für den Krieg. Es verliert Gebiete und alle Kolonien.` | `Der Vertrag von Versailles macht Deutschland und seine Verbündeten für alle Kriegsschäden verantwortlich. Es verliert Gebiete und alle Kolonien.` | Art. 231 regelt rechtlich-finanziell die Haftung für Verluste und Schäden („for causing all the loss and damage“), auch wenn er den Krieg einem Angriff Deutschlands und seiner Verbündeten zuschreibt. |
| Z3 | `content/scenarios/weltkrieg/film/film.json`, `pictures.lusitania` | `William Lionel Wyllie: Die Spur der Lusitania, 1915` | `William Lionel Wyllie: Die Spur der Lusitania, 1915–1919` | Royal Museums Greenwich (PAF1553) datiert das Aquarell auf 1915–1919; gedruckt wurde es 1919. |
| Z1b | `content/scenarios/weltkrieg/film/story.json`, `facts[8]` | `In Ostafrika pressten beide Seiten Afrikaner als Träger in ihren Dienst. Schätzungen nennen rund 100 000 tote Träger.` | `In Ostafrika pressten beide Seiten Afrikaner als Träger in ihren Dienst. Schätzungen reichen von 100 000 bis 300 000 toten Trägern.` | Einheitlich mit `film.json` Szene 4, Satz 5. |
| F1 | `content/scenarios/weltkrieg/spec.json`, Region `petersburg`, `note` | `Ab September 1914 Petrograd.` | `Ab 31. August 1914 Petrograd.` | Zar Nikolaus II. unterzeichnete den Erlass am 18. August jul. / 31. August 1914 greg. (veröffentlicht am 1. September greg.). |
| Z6 | `content/scenarios/weltkrieg/spec.json`, Region `belgien`, `note` | `Neutral, am 4. August 1914 von Deutschland überfallen. Mit Luxemburg.` | `Neutral, am 4. August 1914 von Deutschland überfallen; Luxemburg schon am 2. August.` | Das neutrale Luxemburg wurde bereits am 2. August 1914 besetzt. |
| Z5 | `content/scenarios/weltkrieg/spec.json`, Region `norditalien`, `note` | `Italien war 1914 mit Deutschland und Österreich-Ungarn verbündet und blieb neutral; ab 1915 Gegner.` | `Italien war 1914 mit Deutschland und Österreich-Ungarn verbündet und blieb neutral; ab Mai 1915 Gegner Österreich-Ungarns, ab August 1916 auch Deutschlands.` | Kriegserklärung an Österreich-Ungarn am 23. Mai 1915, an Deutschland erst am 28. August 1916. |
| Z7 | `content/scenarios/weltkrieg/spec.json`, Region `bosnien`, `note` | `Mit Kroatien und Dalmatien; 1908 annektiert. Sarajevo.` | `Bosnien-Herzegowina, 1908 annektiert; mit Kroatien und Dalmatien. Sarajevo.` | Nur Bosnien-Herzegowina wurde im Oktober 1908 annektiert; Kroatien und Dalmatien gehörten schon vorher zu Österreich-Ungarn. |

### 1b. Weitere fällige Hinweise für `dossier.md`, `quellen.md` und `spec.json`-Umrisse

| # | Datei & Stelle | Alter deutscher Text / Befund | Vorgeschlagene Korrektur | Grund |
|---|---|---|---|---|
| Z4 | `content/scenarios/weltkrieg/dossier.md`, Belege zu `story.json` | `Indische Armee: über eine Million im Ausland, davon 657 000 in Mesopotamien [5].` | `Indische Armee: über eine Million im Ausland, davon 675 391 in Mesopotamien (amtliche Statistik 1922).` | Die britische Kriegsamt-Statistik von 1922 nennt 675 391 Mann (Kampftruppen und Hilfsdienste); „657 000“ in Sekundärtexten ist wahrscheinlich ein Zahlendreher oder eine Teilzahl. |
| Z9 | `content/scenarios/weltkrieg/dossier.md`, Abschnitt „Ausschnitt“ | `Vierzehn Staaten waren im Sommer 1914 keine Großmacht und stehen für sich.` | Präzisieren (z. B. Zahl der Staaten prüfen; Italien nicht zu den Nicht-Großmächten zählen). | Die 15 unabhängigen Felder von `spec.json` umfassen 16 unabhängige Staaten (mit Luxemburg) bzw. 14 nur ohne Italien und Luxemburg; Italien galt 1914 im europäischen Staatensystem als Großmacht. |
| K1–K2 | `content/scenarios/weltkrieg/spec.json`, `outlines` (`rs`) & `dossier.md` | `Serbien mit Mazedonien und dem Kosovo` (`outlines`: `SRB`, `MKD`, `KOS`) | In `dossier.md` (wie Trient/Memel/Gaza) als Rastervereinfachung nennen oder Umriss anpassen. | 1914 gehörte West-Kosovo (Peć, Gjakova) zu Montenegro und das Gebiet um Strumica zu Bulgarien. |
| K3 | `content/scenarios/weltkrieg/dossier.md` & `spec.json`, `outlines` (`fern`) | `Der Hedschas liegt außerhalb.` (`outlines` `fern` schließt `SAU` aus) | In `dossier.md`: `Hedschas und Jemen waren 1914 osmanische Provinzen, liegen aber (bis auf den Nordrand um Akaba) außerhalb des Kartenausschnitts.` | Hedschas (bis 1916) und Jemen waren 1914 osmanische Provinzen, keine Gebiete außerhalb des Reiches. |
| Q1 | `web/static/story/quellen.md` & `dossier.md` | 13 Wikipedia-Links, nicht bestätigte `iwm.org.uk`-Pfade, defekter `cwgc.org`-Archivlink (`http:/www.cwgc.org/…`) | Wikipedia durch Primär-/Fachbelege (u. a. Horne/Kramer 2001, `1914-1918-online.net`, `nzhistory.govt.nz`, `dva.gov.au`, `navy.gov.au`) ersetzen; tote/ungeprüfte URLs bereinigen. | Verstößt gegen die Quellenregel (Wikipedia nur zur Suche) bzw. Adressen nicht bestätigt. |

### 1c. Optionale inhaltliche Ergänzung (fehlende Perspektive, kein Tatsachenfehler)

| Ort | Bisheriger Text | Vorschlag | Grund |
|---|---|---|---|
| `content/scenarios/weltkrieg/film/film.json`, Szene 10, nach Satz 5 | `In Ägypten, Indien, Korea und China gehen 1919 Hunderttausende für Selbstbestimmung auf die Straße.` | `In Ägypten, Indien, Korea und China gehen 1919 Hunderttausende für Selbstbestimmung auf die Straße; britische und japanische Truppen schlagen Proteste blutig nieder.` | Macht die gewaltsame Niederschlagung (u. a. Amritsar mit 379 amtlich gezählten bis über 1 000 Toten; Korea rund 7 500 Tote und 46 000 Verhaftete; Tote in Ägypten) sichtbar. |

---

## 2. Schlichtung aller Abweichungen und offenen Punkte (gegenüber `check-a.md`)

1. **F4 (`film.json` 8.4 — Brest-Litowsk): Prüfung B berichtigt Prüfung A.**
   - **Sachverhalt:** Prüfung A erkannte zu Recht, dass „Russland verliert die Ukraine, Polen, Finnland und das Baltikum“ ungenau ist. Im eigenen deutschen Ersatzsatz schrieb Prüfung A jedoch: *„Russland muss Polen, Litauen und Kurland abgeben und die Ukraine, Finnland und Estland räumen.“* Damit fehlte **Livland**.
   - **Quellenbefund:** Der Vertragstext von Brest-Litowsk (3. März 1918, Avalon Project / Yale) regelt in **Art. III** den Hoheitsverzicht auf Polen, Litauen und Kurland, in **Art. VI** ausdrücklich die Räumung von **Estland und Livland** („Esthonia and Livonia“), die Besetzung durch eine deutsche Polizeimacht sowie den Abzug aus Finnland und der Ukraine (einschließlich Anerkennung des ukrainischen Friedensvertrags; zudem Art. IV für Kars, Ardahan und Batum). Lenins Rat der Volkskommissare hatte Finnlands Unabhängigkeit schon am 31. Dezember 1917 (ratifiziert am 4. Januar 1918 durch das Allrussische Zentralexekutivkomitee) anerkannt.
   - **Urteil:** Korrektur erforderlich; **Livland** muss im neuen Text stehen.
   - **Belege:** `avalon.law.yale.edu/20th_century/bl34.asp` (Pfad aus `quellen.md`, nicht direkt geöffnet; per Suche auf `yale.edu` bestätigt); `dhm.de` (LeMO); `1000dokumente.de`; `msu.edu`; `histdoc.net`.

2. **F1 (`spec.json` `petersburg` — Umbenennung in Petrograd): Differenz präzisiert.**
   - **Sachverhalt:** `spec.json` schreibt „Ab September 1914 Petrograd“, Prüfung A korrigierte auf „31. August 1914“.
   - **Quellenbefund:** Laut der Präsidentenbibliothek (`prlib.ru`) und `tsarnicholas.org` unterzeichnete Nikolaus II. den kaiserlichen Erlass am **18. August 1914 julianisch = 31. August 1914 gregorianisch**. Am **19. August jul. = 1. September 1914 greg.** wurde der Befehl an den Regierenden Senat veröffentlicht und trat öffentlich in Kraft (u. a. Tagebuchnotiz N. N. Wrangel).
   - **Urteil:** Prüfung A hat für das Erlassdatum (31. August) recht; der alte Text spiegelt immerhin das Veröffentlichungsdatum (1. September) wider, ist aber ohne Hinweis missverständlich. „Ab 31. August 1914 Petrograd.“ ist am genauesten.
   - **Belege:** `prlib.ru`; `tsarnicholas.org`; `britannica.com`.

3. **`c28` (Gesamtzahl der Toten im Ersten Weltkrieg): Lücke in `sources.json` geschlossen.**
   - **Sachverhalt:** Prüfung A hatte `c28` in `sources.json` als `confirmed` eingetragen, obwohl dort **nur eine einzige Quelle** (`dhm.de`) stand — ein Verstoß gegen die Zwei-Quellen-Regel.
   - **Quellenbefund:** Drei unabhängige Fach- bzw. Überblickswerke bestätigen den Bereich:
     - `dhm.de` (LeMO, *Erster Weltkrieg*): rund 9 Millionen Soldaten, mehr als 6 Millionen Zivilisten.
     - `1914-1918-online.net` (Antoine Prost, *War Losses*): militärische Verluste je nach Abgrenzung (einschließlich Verwundungs- und Gefangenschaftsfolgen sowie Kolonialtruppen) bis etwa 10 Millionen; zivile Verluste stärker schätzungsabhängig, in der Literatur häufig ab 6 Millionen aufwärts.
     - `britannica.com` (*World War I*): rund 8,5 Millionen gefallene/verstorbene Soldaten und schätzungsweise 13 Millionen zivile Tote (inkl. Hunger, Entbehrung, Seuchen, Massaker).
   - **Urteil:** Die vorsichtige Formulierung in `film.json` („Rund neun Millionen Soldaten … dazu mehrere Millionen Zivilisten. Genaue Zahlen gibt es nicht.“) ist jetzt mit drei unabhängigen Quellen sicher bestätigt.

4. **F2 / `c07` (Westfront: Ärmelkanal vs. Nordsee): Einig, schwach belegte Zweitquelle ersetzt.**
   - **Sachverhalt:** `film.json` nennt „Ärmelkanal“, Prüfung A „Nordsee“, führte in `sources.json` aber nur `diksmuide.be` plus das vage Sammelzitat `"various (search summaries)"` auf.
   - **Quellenbefund:** Die Westfront erreichte im Oktober 1914 („Wettlauf zum Meer“ / Schlacht an der Yser) bei **Nieuwpoort** an der belgischen **Nordseeküste** das Meer und verlief von dort bis zur Schweizer Grenze (bei Pfetterhouse im Elsass).
   - **Urteil:** Prüfung A hat recht (`Nordsee` statt `Ärmelkanal`). Als saubere unabhängige Belege stehen nun `britannica.com`, `diksmuide.be` und `thebignote.com`.

5. **F3 (`film.json` 7.4 — Uneingeschränkter U-Boot-Krieg 1915 vs. 1917): Einig, durch Fachlexikon gestärkt.**
   - **Quellenbefund:** Sowohl `1914-1918-online.net` als auch `gwpda.org` und `history.state.gov` belegen, dass Deutschland schon am 4. Februar 1915 (wirksam ab 18. Februar) die Gewässer um die Britischen Inseln zum Kriegsgebiet erklärte und bis zur Einstellung nach den USA-Protesten (u. a. *Lusitania*, *Arabic*, *Sussex*-Versprechen) ohne Warnung angriff. Am 1. Februar 1917 wurde der uneingeschränkte U-Boot-Krieg **wieder** aufgenommen.
   - **Urteil:** Prüfung A hat recht („wieder“ einfügen).

6. **Z1 (`film.json` 4.5 & `story.json` `facts[8]` — Tote Träger in Ostafrika): Einig.**
   - **Quellenbefund:** `nam.ac.uk` nennt ~95 000 bis über 100 000 tote Träger allein auf britischer Seite (in einem anderen NAM-Text ungenau „around 100,000 on both sides“). Die Fachliteratur (Michael Pesek / *Making Sense of the War (Africa)* auf `1914-1918-online.net`; Geoffrey Hodges, *The Carrier Corps* über `africabib.org`) nennt **100 000 bis 300 000** tote Träger über alle Seiten hinweg.
   - **Urteil:** Prüfung A hat recht; die Spanne „100 000 bis 300 000“ ersetzt die Untergrenze.

7. **Z2 (`film.json` 10.3 — Versailler Vertrag Art. 231): Einig mit Nuance.**
   - **Quellenbefund:** Der Wortlaut von Art. 231 (`1914-1918-online.net`, `dhm.de`, `state.gov`) begründet die Haftung Deutschlands und seiner Verbündeten *„for causing all the loss and damage … as a consequence of the war imposed upon them by the aggression of Germany and her allies“*. Rechtlich war dies die Reparationsgrundlage (Entwurf u. a. John Foster Dulles), zugleich schob der Nebensatz Deutschland und seinen Verbündeten die Auslösung durch Angriff zu, weshalb der Artikel politisch als „Kriegsschuldartikel“ wirkte.
   - **Urteil:** Prüfung A hat recht, dass „für alle Kriegsschäden verantwortlich“ den eigentlichen Vertragskern nüchterner und präziser trifft als „Verantwortung für den Krieg“.

8. **Z3 (`film.json` `pictures.lusitania` — Wyllies Datierung): Einig, Quellenstatus geklärt.**
   - **Quellenbefund:** Royal Museums Greenwich (`rmg.co.uk`, Objekt `PAF1553`) führt *The Track of the „Lusitania“* mit „Date Made: 1915–1919“ und vermerkt die Farbtafel-Veröffentlichung 1919 in Wyllie/Owen, *More Sea Fights of the Great War* (S. 48; auch bibliographisch über `abebooks.co.uk` bestätigt).
   - **Urteil:** Die Angabe „1915–1919“ ist richtig; für die Entstehungsspanne ab 1915 gibt es weiterhin nur eine Quelle (das besitzende Museum), sodass `c43` in `sources.json` entsprechend vermerkt bleibt.

9. **Z4 (`dossier.md` — Indische Armee in Mesopotamien `657 000` vs. `675 391`): Einig.**
   - **Quellenbefund:** Die amtliche Statistik *Statistics of the Military Effort of the British Empire during the Great War 1914–1920* (1922) weist für Mesopotamien **675 391** Mann der indischen Armee (Kombattanten und nicht-kombattante „followers“) aus (`memorialgates.com`, `exeter.ac.uk`, `cambridge.org`, `1914-1918-online.net`). Die Zahl „657 000“ in einzelnen Sekundärdarstellungen (und in `dossier.md`) weicht davon ab (wahrscheinlich Zahlendreher oder gerundete Teilzahl). Der Satz in `story.json` („die meisten in Mesopotamien“) stimmt.

10. **Z5, Z6, Z7 (`spec.json` `norditalien`, `belgien`, `bosnien`): Alle bestätigt.**
    - **Z5:** Italien erklärte Österreich-Ungarn am 23. Mai 1915 den Krieg, Deutschland erst am 28. August 1916 (`britannica.com`, `1914-1918-online.net`).
    - **Z6:** Luxemburg wurde am 2. August 1914 besetzt (`public.lu`), Belgien am 4. August 1914 überfallen (`britannica.com`, `dhm.de`).
    - **Z7:** Bosnien-Herzegowina wurde am 5.–7. Oktober 1908 annektiert (`britannica.com`); Kroatien und Dalmatien gehörten bereits vorher zu Österreich-Ungarn.

11. **Z8 (`film.json` 7.1 — Seeblockade „vom Welthandel“): Einig.**
    - **Quellenbefund:** `dhm.de` und `1914-1918-online.net` zeigen, dass neutrale Nachbarn (besonders die Niederlande und skandinavische Staaten) bis Mitte 1917 erhebliche Mengen nach Deutschland lieferten bzw. weiterleiteten; erst das US-Embargo ab Juli 1917 schnitt diese Zufuhr weitgehend ab. „weitgehend“ ist genauer.

12. **Z9 (`dossier.md` — „Vierzehn Staaten … keine Großmacht“): Prüfpunkt von Prüfung A konkretisiert.**
    - **Befund:** In `spec.json` stehen 15 Felder als `Unabhängige`. Darunter ist ein Kolonialgebiet (Libyen, seit 1911/12 italienisch besetzt) sowie zwei Regionen für Italien (`norditalien`, `sueditalien`) und zwei Doppelfelder (`spanien` = Spanien + Portugal; `albanien` = Montenegro + Albanien; dazu `belgien` inkl. Luxemburg). Zählt man die unabhängigen Staaten dieser Felder, sind es 16 Staaten (mit Luxemburg) bzw. 15 (ohne Luxemburg) bzw. 14 (ohne Italien und Luxemburg). Zudem wurde Italien 1914 diplomatisch zu den europäischen Großmächten (Dreibund) gerechnet. Der Satz in `dossier.md` sollte bei der nächsten Überarbeitung präzisiert werden.

13. **`c04` (Horne/Kramer), `c09` (Pazifik/Tsingtau), `c10` (Togo/SWA/Kamerun), `c18` (Indische & afrikanische Truppen an der Westfront):**
    - Für `c04` hingen in `sources.json` zwei Rezensionen desselben Buches (`hsozkult.de`, `h-net.org`); ergänzt um `1914-1918-online.net` und `researchgate.net` (mit Hinweis auf Horne/Kramer 2001 als Ausgangswerk).
    - Für `c09` (Tsingtau + Nordpazifik-Inseln im Oktober 1914) durch `britannica.com`, `1914-1918-online.net`, `nam.ac.uk` und `gwpda.org` beide Teile bestätigt.
    - Für `c10` (Togo Aug 1914, SWA Juli 1915, Kamerun Feb/März 1916) alle drei Kolonien bei `nam.ac.uk`, `britannica.com` und `dhm.de` / `awayfromthewesternfront.org` bestätigt.
    - Für `c18` belegte `sources.json` bisher je einen Teil pro Quelle; `1914-1918-online.net` und `westernfrontassociation.com` / `indianembassybrussels.gov.in` bestätigen nun sowohl den Einsatz des Indian Corps (~90 000 Kampftruppen, insgesamt ~138 000 Inder in Frankreich) als auch nord- und westafrikanischer *Tirailleurs* an der Westfront.

14. **Von Prüfung A als „stimmig, nicht eigens belegt“ vermerkte Punkte (`spec.json`, Machthaber, K1–K3, Abschnitt 6):**
    - **Machthaber 1914 (`story.json` / `spec.json`):** Alle elf Personen und ihre Ämter im Sommer 1914 (Poincaré Präsident, Joffre Oberbefehlshaber, Georg V. König, Asquith Premierminister, Mehmed V. Sultan, Enver Pascha Kriegsminister, Wilhelm II. Kaiser, Bethmann Hollweg Reichskanzler, Franz Joseph I. Kaiser/König, Conrad von Hötzendorf Generalstabschef, Nikolaus II. Zar) durch Quellenüberblicke bestätigt.
    - **Kriegseintritte & historische Randnotizen in `spec.json`:** Bulgarien (Okt 1915, Mittelmächte), Portugal (März 1916, Entente nach deutscher Kriegserklärung), Rumänien (Aug 1916, Entente), Griechenland (Juni 1917, Entente), Kars (1878–1918 russisch, Berliner Kongress bis Brest-Litowsk), Marokko (frz. Protektorat 1912, Vertrag von Fès; Norden spanisch), Libyen (ital.-türk. Krieg 1911/12, Senussi-Widerstand im Inneren), Albanien (Unabhängigkeit Nov 1912), Nordschleswig (Volksabstimmung 1920), Irland (Freistaat 1922 ohne Nordirland — Note in `spec.json` „Bis 1922 Teil des Vereinigten Königreichs; Nordirland eingeschlossen“ bezieht sich auf die Kartenregion, ist aber sprachlich leicht missverständlich).
    - **K1–K3 (Kartenfehler):** Über `britannica.com` (Vertrag von Bukarest 1913) und `1914-1918-online.net` / `historyatlas.com` bestätigt: West-Kosovo (Peć, Gjakova) gehörte 1914 zu Montenegro, Strumica zu Bulgarien, Hedschas und Jemen waren osmanische Provinzen.
    - **Abschnitt 6 (Fehlende Perspektiven in `check-a.md`):** Die von Prüfung A genannten Größenordnungen wurden gegengeprüft und bestätigt:
      - Amritsar (13. April 1919): 379 amtlich gezählte Tote (Hunter-Kommission), über 1 000 nach indischen Schätzungen (`britannica.com`);
      - Korea (1.-März-Bewegung 1919): rund 7 500 Getötete und ~46 000 Verhaftete (`britannica.com`);
      - Libanon-Hungersnot 1915–1918: rund 150 000–200 000 Tote (bis zu einem Drittel/der Hälfte der Bevölkerung von Mount Lebanon); Sayfo (Genozid an assyrischen/aramäischen Christen): Schätzungen ~250 000–300 000 Tote;
      - Russische Armee 1915: Vertreibung von ~500 000–600 000 Juden aus dem Frontgebiet (`1914-1918-online.net`, `quest-cdecjournal.it`);
      - Deutsche Besatzung in Belgien ab Oktober 1916: rund 120 000 Belgier zur Zwangsarbeit deportiert (`americanheritage.com`, `1914-1918-online.net`, `the-low-countries.com` — damit jetzt **mehrere** unabhängige Belege statt nur einem!);
      - Österreichisch-ungarische Verbrechen in Serbien 1914 (Mačva, Šabac) und serbische Gesamtverluste (~1 bis 1,3 Mio. Tote, ein Viertel bis ein Drittel der Bevölkerung: `habsburger.net`, `bg.ac.rs`, `historicum.net`);
      - Egyptian Labour Corps / Camel Transport Corps: rund eine halbe Million rekrutierter bzw. ab 1917 zwangsverpflichteter Ägypter (`1914-1918-online.net`, `cambridge.org`).

---

## 3. Unabhängige Prüfung der 20 wichtigsten Aussagen (vor Lesen von `check-a.md`)

1. **Sarajewo 28. Juni 1914 & Julikrise (`film.json` 2, `story.json`):** Gavrilo Princip, Ultimatum, 28. Juli Österreich-Ungarn gegen Serbien, Einmarsch in Belgien & brit. Kriegseintritt 4. August -> bestätigt (`britannica.com`, `museoliber.org`, `dhm.de`).
2. **Deutsche Kriegsverbrechen in Belgien/Frankreich 1914 (`film.json` 3.1):** Rund 6 500 getötete Zivilisten (Horne/Kramer 2001) -> bestätigt (`1914-1918-online.net`, `hsozkult.de`, `h-net.org`, `researchgate.net`). „über 6 000“ stimmt.
3. **Marneschlacht Sept 1914 & Frontverlauf (`film.json` 3.2, 3.4):** Marne bestätigt; Front verlief von **Nieuwpoort an der Nordsee** bis zur Schweizer Grenze (`britannica.com`, `thebignote.com`) -> **Fehler F2** („Ärmelkanal“ -> „Nordsee“).
4. **Tannenberg August 1914 (`film.json` 3.3, `spec.json`):** Russische 2. Armee eingekreist und geschlagen -> bestätigt (`britannica.com`, `dhm.de`).
5. **Kolonien Pazifik/Asien/Afrika 1914–1916 (`film.json` 4.1–4.3):** Samoa 29. Aug 1914 (`nzhistory.govt.nz`, `dva.gov.au`), Neuguinea Sept 1914, Tsingtau 7. Nov 1914 + Nordpazifik Okt 1914 (`nam.ac.uk`, `britannica.com`), Togo Aug 1914, SWA Juli 1915, Kamerun Feb/März 1916 (`nam.ac.uk`, `britannica.com`) -> bestätigt.
6. **Ostafrika & Träger (`film.json` 4.4–4.5, `story.json` `facts[7-8]`):** Kapitulation Abercorn 25. Nov 1918 (`cwgc.org`, `nam.ac.uk`, `historytoday.com`); tote Träger **100 000 bis 300 000** (`1914-1918-online.net`, `nam.ac.uk`) -> **Präzisierung Z1**.
7. **Osmanischer Kriegseintritt & Gallipoli (`film.json` 5.1–5.2):** Geheimbündnis 2. Aug 1914, Schwarzmeerangriff 29. Okt 1914; Gallipoli 25. April 1915 – 9. Jan 1916 (`nam.ac.uk`, `awm.gov.au`, `britannica.com`) -> bestätigt.
8. **Völkermord an den Armeniern (`film.json` 5.3–5.4):** Deportationen ab 1915, mindestens 664 000 bis 1,2 Millionen Tote -> bestätigt (`ushmm.org`, `armenian-genocide.org`).
9. **Verdun 1916 (`film.json` 6.1–6.2):** 21. Feb – 18. Dez 1916 (10 Monate), rund 700 000 Verluste gesamt -> bestätigt (`memorial-verdun.fr`, `britannica.com`).
10. **Somme 1. Juli 1916 & Kolonialtruppen (`film.json` 6.3–6.4):** 57 470 brit. Verluste, 19 240 Tote; indische und nord-/westafrikanische Soldaten an der Westfront (`1914-1918-online.net`, `indianembassybrussels.gov.in`) -> bestätigt.
11. **Brussilow-Offensive 1916 (`film.json` 6.5, `spec.json`):** Ab 4. Juni 1916, Durchbruch durch die österr.-ung. Front unter gewaltigen Verlusten (`britannica.com`, `wwitoday.com`) -> bestätigt.
12. **Britische Seeblockade & Hungertote (`film.json` 7.1–7.2):** Steckrübenwinter 1916/17, Schätzungen ziviler Hungertoter von ~300 000 (Winter) über 424 000 (Bumm/Carnegie) bis 763 000 (Reichsgesundheitsamt 1918) (`1914-1918-online.net`, `dhm.de`) -> Zahlen bestätigt; „weitgehend“ in Satz 1 (**Z8**).
13. **Lusitania & U-Boot-Krieg / US-Eintritt (`film.json` 7.3–7.4):** *Lusitania* 7. Mai 1915 (1 198 Tote); uneingeschränkter U-Boot-Krieg zuerst Feb–Sept 1915, **wieder** ab 1. Feb 1917; US-Kriegserklärung 6. April 1917 (`1914-1918-online.net`, `state.gov`) -> **Fehler F3** („wieder“).
14. **Russische Revolutionen & Brest-Litowsk (`film.json` 8, `spec.json` `petersburg`):** Petrograd 31. Aug / 1. Sept 1914 (`prlib.ru`) -> **F1**; Feb/Nov 1917 und Brest-Litowsk 3. März 1918 (`avalon.law.yale.edu`, `dhm.de`, `1000dokumente.de`) -> **Fehler F4** (inkl. Livland!).
15. **Frühjahrsoffensive, Gegenangriff & Waffenstillstände 1918 (`film.json` 9.1–9.4):** März–Juli 1918 Marne, Gegenangriff ab 18. Juli, Bulgarien 29. Sept, Osmanen 30. Okt, Österreich-Ungarn 3. Nov, 9. Nov Abdankung, 11. Nov 11 Uhr (`loc.gov`, `musee-armee.fr`, `1914-1918-online.net`) -> bestätigt.
16. **Grippepandemie 1918 (`film.json` 9.5):** Mindestens 50 Millionen Tote weltweit (`cdc.gov`, `nih.gov`) -> bestätigt.
17. **Gesamtverluste & Zerfall der vier Reiche (`film.json` 10.1–10.2, `story.json`):** ~9 Mio. Soldaten, mehrere Mio. Zivilisten (`dhm.de`, `1914-1918-online.net` Prost, `britannica.com`) -> bestätigt.
18. **Versailles Art. 231 & 119 & Proteste 1919 (`film.json` 10.3–10.5):** Art. 231 „loss and damage“ (`1914-1918-online.net`, `dhm.de`, `state.gov`) -> **Präzisierung Z2**; Art. 119 Kolonien (`yale.edu`); Proteste 1919 in Ägypten, Indien, Korea, China (`britannica.com`).
19. **Zusatzfakten (`story.json` & `dossier.md`):** *Emden* vs. *Sydney* 9. Nov 1914 (`navy.gov.au`, `dva.gov.au`); Indische Armee in Mesopotamien **675 391** vs. `657 000` (**Z4**); ~140 000 chinesische Arbeiter; Zimmermann-Telegramm Jan 1917 -> bestätigt bis auf Z4.
20. **Grenzen & Notizen 1914 (`spec.json` & `dossier.md`):** Italien Mai 1915 / Aug 1916 (**Z5**); Luxemburg 2. Aug / Belgien 4. Aug (**Z6**); Bosnien 1908 (**Z7**); West-Kosovo/Strumica (**K1/K2**); Hedschas/Jemen osmanisch (**K3**).

---

## 4. Aktualisierung von `content/scenarios/weltkrieg/sources.json`

- `c04`: Um `1914-1918-online.net` und `researchgate.net` ergänzt; Abhängigkeit der Rezensionen von Horne/Kramer 2001 vermerkt.
- `c07`: Vages `"various (search summaries)"` durch `Encyclopaedia Britannica` (`britannica.com`) und `thebignote.com` ersetzt; Status bleibt `disputed`, solange `film.json` noch „Ärmelkanal“ sagt.
- `c09`, `c10`, `c18`: Mit jeweils mindestens zwei bestätigten, alle Teilbehauptungen deckenden Quellen (`britannica.com`, `1914-1918-online.net`, `nam.ac.uk`, `indianembassybrussels.gov.in`) vervollständigt.
- `c22`, `c24`, `c29`, `c34`: Um die in Prüfung B geprüften Quellen (`1914-1918-online.net`, `dhm.de`, `1000dokumente.de`, `memorialgates.com`, `exeter.ac.uk`, `cambridge.org`) ergänzt; bei `c24` zusätzlich vermerkt, dass der Ersatztext Livland einschließen muss.
- `c28`: Von Einzelquelle (`dhm.de`) auf drei unabhängige Quellen (`dhm.de`, `1914-1918-online.net` [Prost], `britannica.com`) erweitert; damit erst rechtmäßig `confirmed`.
- `c36`: Erlassdatum (31. August 1914) und Veröffentlichungsdatum (1. September 1914) nach `prlib.ru` und `tsarnicholas.org` exakt vermerkt.
- `c43`: Weiterhin `disputed` (nur das besitzende Museum `rmg.co.uk` datiert das Blatt auf 1915–1919; die Buchausgabe 1919 bestätigt den Druck 1919).
- `c46`–`c51` neu aufgenommen: Bosnien-Herzegowina 1908 (`Z7`), Kars 1878–1918, Kriegseintritte Bulgariens/Portugals/Rumäniens/Griechenlands, Machthaber 1914, gewaltsame Niederschlagung der Proteste von 1919 sowie die 120 000 belgischen Zwangsarbeiter.
