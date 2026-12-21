# Check A: Unabhängige Fakten- und Quellenprüfung (`sezession`)

Prüfung aller Tatsachenbehauptungen, Kartenangaben und Quellenbelege in `content/scenarios/sezession/film/film.json`, `content/scenarios/sezession/film/story.json`, `content/scenarios/sezession/spec.json`, `content/scenarios/sezession/dossier.md` und `content/scenarios/sezession/sources.json` (Hinweis: `journey.*` existiert in diesem Stand nicht). Jede Aussage wurde vor Sichtung der angegebenen Belege unabhängig recherchiert; anschließend wurden die angegebenen Quellen und URLs auf Existenz und tatsächlichen Inhalt geprüft.

---

## 1. Fehler und ungenaue Tatsachenbehauptungen (mit deutschem Ersatz)

### 1.1 Gründung der Konföderation in Montgomery (`film.json`, Szene 1, Satz 3 / `0.2`)
- **Befund:** `film.json` behauptet: *„Bis Februar 1861 gründen sieben Baumwollstaaten in Montgomery unter Jefferson Davis die Konföderation.“* Historisch trafen sich am 4. Februar 1861 zunächst Delegierte aus **sechs** Staaten (South Carolina, Mississippi, Florida, Alabama, Georgia, Louisiana) in Montgomery und verabschiedeten am 8. Februar die provisorische Verfassung. Texas ratifizierte seine Sezession erst per Volksabstimmung am 23. Februar 1861, seine Delegierten wurden am 2. März aufgenommen. Zudem leitete Jefferson Davis die Gründung nicht („unter Jefferson Davis“): Er war am 4. Februar nicht anwesend, wurde am 9. Februar gewählt und am 18. Februar 1861 vereidigt.
- **Belege:**
  - https://www.britannica.com/event/American-Civil-War
  - https://encyclopediaofalabama.org/article/civil-war-in-alabama/
- **Ersatz (ähnliche Länge):**
  `Im Februar 1861 gründen sechs Baumwollstaaten in Montgomery die Konföderation und vereidigen Jefferson Davis als Präsidenten; Texas folgt kurz darauf.`

### 1.2 Fort Fisher als „letzter Atlantikhafen“ (`film.json`, Szene 8, Satz 1 / `7.0`)
- **Befund:** `film.json` behauptet: *„Anfang 1865 fällt mit Fort Fisher der letzte Atlantikhafen, und in South Carolina brennt weithin Columbia.“* Fort Fisher war eine Küstenfestung am Cape Fear River, die den Zugang zum **Hafen Wilmington** (North Carolina) schützte, nicht selbst der Hafen. Zudem fiel Charleston (South Carolina) erst Mitte Februar 1865, auch wenn Wilmington der letzte große offene Atlantikhafen für Blockadebrecher war.
- **Belege:**
  - https://www.nc.gov/
  - https://www.britannica.com/event/American-Civil-War
- **Ersatz (ähnliche Länge):**
  `Anfang 1865 verliert der Süden mit dem Fall von Fort Fisher vor Wilmington seinen letzten offenen Atlantikhafen, und in South Carolina brennt Columbia.`

### 1.3 Aussetzung des Gefangenenaustauschs als alleinige Ursache der Lagersterblichkeit (`film.json`, Szene 7, Satz 1 / `6.0`)
- **Befund:** `film.json` behauptet: *„Weil der Süden Schwarze Gefangene vom Austausch ausschließt, sterben Zehntausende in Lagern, fast 13 000 in Andersonville.“* Richtig ist, dass Lincolns General Order 252 vom 30. Juli 1863 das Dix-Hill-Kartell wegen der Weigerung der Konföderation aussetzte, Schwarze Unionssoldaten als Kriegsgefangene anzuerkennen. Der Zusammenbruch des Systems hatte jedoch zusätzlich mit Streitigkeiten über die Ehrenwort-Entlassungen (*paroles*) von Vicksburg und Port Hudson zu tun, und im Verlauf des Krieges starben zehntausende Gefangene auf **beiden** Seiten (30 218 Unions- und 25 976 Konföderiertensoldaten), was in der knappen Formulierung einseitig wirkt.
- **Belege:**
  - https://www.nps.gov/ande/index.htm
  - https://www.nps.gov/civilwar/facts.htm
- **Ersatz (ähnliche Länge):**
  `Nach dem Zusammenbruch des Gefangenenaustauschs — auch wegen des Streits um Schwarze Soldaten — sterben Zehntausende in Lagern, fast 13 000 in Andersonville.`

### 1.4 Fehlzitierter Dokumenttitel der Sezessionserklärung Georgias (`dossier.md`, Quellen Nr. 3)
- **Befund:** `dossier.md` (Quelle 3) führt Georgias Dokument als *„Declaration of the Immediate Causes Which Induce and Justify the Secession of the State of Georgia from the Federal Union“* auf. Tatsächlich trägt Georgias Text beim Avalon Project den Titel *„A Declaration of the Causes which Impel the State of Georgia to Secede from the Federal Union“* (die Formel *„Declaration of the Immediate Causes…“* stammt von South Carolina und Mississippi).
- **Belege:**
  - https://avalon.law.yale.edu/19th_century/csa_geosec.asp
  - https://avalon.law.yale.edu/19th_century/csa_scarsec.asp
- **Ersatz (ähnliche Länge):**
  `3. Konvent von Georgia, *A Declaration of the Causes which Impel the State of Georgia to Secede from the Federal Union* (29. Januar 1861), The Avalon Project, Yale Law School. https://avalon.law.yale.edu/19th_century/csa_geosec.asp`

### 1.5 Grammatikfehler in `spec.json` (`regions.south_carolina`)
- **Befund:** `spec.json` schreibt in `regions.south_carolina.note`: *„im Februar 1865 brannte weite Teile von Columbia nieder“* (Subjekt-Verb-Kongruenz).
- **Belege:**
  - https://www.loc.gov/exhibits/civil-war-in-america/timeline/1865.html
  - https://www.britannica.com/event/American-Civil-War
- **Ersatz (ähnliche Länge):**
  `im Februar 1865 brannten weite Teile von Columbia nieder.`

---

## 2. Erfundene, falsche oder nicht verifizierbare Quellen (`sources.json` und `dossier.md`)

Bei der direkten Überprüfung der angegebenen URLs und Katalognummern zeigten sich gravierende Mängel:

1. **Falsche Library-of-Congress-ID in `sources.json` (`c39`) und `dossier.md` [32]:**
   - Angegeben ist `https://www.loc.gov/item/2004669614/` für *„The Riots at New York: The Rioters Burning and Sacking the Colored Orphan Asylum“*. Tatsächlich verweist `2004669614` auf eine Lithographie von 1839 (*„Old Ironsides on a lee shore“* von A. Hoffy / J. Evans). Die echten Library-of-Congress-Einträge für das Motiv aus *Harper's Weekly* (1. August 1863) sind `92522163` und `00650155`.
   - **Belege:**
     - https://www.loc.gov/pictures/item/92522163
     - https://www.loc.gov/pictures/item/00650155

2. **Falscher NPS-Schlachtcode in `sources.json` (`c37`) und `dossier.md` [29]:**
   - Angegeben ist `https://www.nps.gov/civilwar/search-battle-details.htm?battleCode=TN005` für das Massaker von **Fort Pillow** (12. April 1864). Der Code `TN005` gehört beim National Park Service jedoch zur **Schlacht von Chattanooga (Juni 1862)**; Fort Pillow trägt den Code **`TN030`**. Zudem weichen in `sources.json`/`dossier.md` die Pfadvarianten (`search-battle-detail.htm` vs. `search-battles-detail.htm` vs. `search-battle-details.htm`) voneinander ab.
   - **Belege:**
     - https://www.nps.gov/civilwar/search-battle-detail.htm?battleCode=TN030
     - https://www.nps.gov/civilwar/search-battle-detail.htm?battleCode=TN005

3. **Nicht existierender NPS-Parkcode `anmh` in `sources.json` (`c37`) und `dossier.md` [29]:**
   - Angegeben ist `https://www.nps.gov/anmh/learn/historyculture/myth-grant-stopped-the-prisoner-exchange.htm`. Der Parkcode `anmh` existiert beim National Park Service nicht; der Artikel *„Myth: Grant Stopped the Prisoner Exchange“* gehört zu **Andersonville National Historic Site** (`ande`).
   - **Belege:**
     - https://www.nps.gov/ande/index.htm
     - https://www.nps.gov/civilwar/facts.htm

4. **Falsche PBS-URL in `sources.json` (`c52`):**
   - Angegeben ist `https://www.pbs.org/wgbh/aia/part4/4h2933t.html` als Beleg für Eastman Johnsons Gemälde *„A Ride for Liberty — The Fugitive Slaves“* (1862). Tatsächlich behandelt `4h2933t.html` das **Dred-Scott-Urteil (1857)**.
   - **Belege:**
     - https://www.brooklynmuseum.org/opencollection/objects/495/A_Ride_for_Liberty_--_The_Fugitive_Slaves
     - https://www.pbs.org/wgbh/aia/

5. **Nicht existierende / fehlerhafte Oberlin-URL in `sources.json` (`c53`):**
   - Angegeben ist `https://allenartcollection.oberlin.edu/objects/22533/at-the-sand-cream-massacre-187475` (inklusive des Tippfehlers `sand-cream-massacre` statt `sand-creek-massacre`). Diese Objekt-URL ist in der öffentlichen Sammlung des Allen Memorial Art Museum nicht auffindbar/indexiert; das Werk selbst (*At the Sand Creek Massacre*, 1874–1875, Inv. `1904.1180.5`) existiert dort jedoch tatsächlich.
   - **Belege:**
     - https://www.oberlin.edu/
     - https://www.nps.gov/sand/index.htm

6. **Mehrere fehlerhafte NPS-Unterseiten-Pfade in `sources.json` (`c27`, `c33`, `c34`, `c47`) und `dossier.md` [22], [23], [28], [36], [37]:**
   - `articles/54th-massachusetts-regiment.htm` -> real: `https://www.nps.gov/articles/black-history-month-the-54th-massachusetts.htm`
   - `articles/personalized-weapons.htm` -> real: `https://www.nps.gov/spar/learn/historyculture/personalized-weapons.htm`
   - `chch/learn/historyculture/the-battles-for-chattanooga.htm` -> real: `https://www.nps.gov/chch/learn/historyculture/the-campaign-for-chattanooga.htm`
   - `kemo/learn/historyculture/the-atlanta-campaign.htm` -> real: `https://www.nps.gov/articles/the-atlanta-campaign.htm`
   - `cebe/learn/historyculture/the-burning.htm` -> real: `https://www.nps.gov/cebe/learn/historyculture/total-war-in-the-valley.htm`
   - `vick/learn/historyculture/surrender-july-4.htm` -> realer Pfad bei Suche: `https://www.nps.gov/vick/learnhistoryculture/surrender-july-4.htm`
   - `fosu/learn/historyculture/battle-of-fort-sumter.htm` -> nicht als eigene Seite indexiert; Hauptseite ist `https://www.nps.gov/fosu/learn/historyculture/index.htm`.
   - **Belege:**
     - https://www.nps.gov/articles/black-history-month-the-54th-massachusetts.htm
     - https://www.nps.gov/spar/learn/historyculture/personalized-weapons.htm

7. **Veraltete, generische oder derzeit nicht indexierte URLs:**
   - `http://www.encyclopediaofalabama.org/article/h-1429` (`c05`, `c34`, `dossier.md` [16]): Alte Artikel-ID; aktuelle URL ist `https://encyclopediaofalabama.org/article/civil-war-in-alabama/`.
   - `https://www.scencyclopedia.org/sce/entries/...` (`c03`, `c35`, `c47`, `c48`, `dossier.md` [14]): Die Domain `scencyclopedia.org` lieferte bei der Websuche keine indexierten Treffer und war als Webquelle nicht verifizierbar (die *South Carolina Encyclopedia* existiert als Printwerk der University of South Carolina Press / über `sc.edu`).
   - `https://www.ncpedia.org/` (`c25`): Nur Startseite statt eines spezifischen Artikels zu Wilmington/Fort Fisher.
   - `https://history.state.gov/milestones/1861-1865/...` (`c09`, `c23`, `c24`, `c26`, `dossier.md` [19]): Laut Office of the Historian handelt es sich inzwischen um eine „retired collection“, die Inhalte sind teils noch erreichbar bzw. archiviert.
   - `https://www.wisconsinhistory.org/Records/Article/W01FSEW` (`c27`, `dossier.md` [37]): Die Kennung `W01FSEW` gehört real zu den *Civil War Regiment Records (Series 1200)* der Wisconsin Historical Society, der genaue `/Records/Article/W01FSEW`-Pfad ließ sich jedoch nicht direkt öffnen.
   - `https://www.archives.gov/exhibits/mu-highlights/juneteenth` (`c36`, `dossier.md` [17]): Pfad nicht verifiziert; die Juneteenth-/General-Order-No.-3-Bestände sind über `archives.gov` dokumentiert, jedoch ohne bestätigte `/mu-highlights/juneteenth`-URL.
   - **Belege:**
     - https://encyclopediaofalabama.org/article/civil-war-in-alabama/
     - https://www.archives.gov/exhibits/featured-documents

8. **21 fehlende URLs (`"url": null`) in `sources.json`:**
   - In `c02`, `c04`, `c05`, `c07`, `c08`, `c09`, `c10`, `c11`, `c14`, `c16`, `c17`, `c19`, `c20`, `c21`, `c22`, `c28`, `c37`, `c38`, `c39`, `c40`, `c41`, `c43b`, `c46` (zwei Einträge bei `c46`) waren Quellen ohne konkrete URL eingetragen, teils mit pauschal zusammengefassten Verlagen (`"Alabama Legacy"`, `"University of Wisconsin-Milwaukee"`, `"National Parks Conservation Association"`). Einige der genannten Inhalte ließen sich über eigene Recherchen durch konkrete URLs ersetzen (siehe `sources.json`), andere blieben ohne verifizierten Direktlink und wurden entsprechend gekennzeichnet.
   - **Belege:**
     - https://www.archives.gov/milestone-documents/13th-amendment
     - https://www.tshaonline.org/

---

## 3. Zweifelhaftes und historiographisch Differenzierungsbedürftiges

1. **Kapitulation von Edmund Kirby Smith (`dossier.md` Phase 5, `story.json` closing, `spec.json` `nord_louisiana`):**
   - `dossier.md` nennt ausschließlich den **26. Mai 1865**. An diesem Tag unterzeichneten Kirby Smiths Stabschef Simon B. Buckner und Unionsoffiziere in New Orleans die Kapitulationsbedingungen; **Kirby Smith selbst ratifizierte die Kapitulation am 2. Juni 1865** in Galveston (Texas). Beide Daten gehören zusammen.
   - **Belege:**
     - https://64parishes.org/entry/civil-war-louisiana
     - https://www.archives.gov/exhibits/featured-documents

2. **Versklavtenzahl in den Grenzstaaten (`dossier.md` Vorgeschichte):**
   - `dossier.md` nennt *„rund 430 000 bis 500 000 Versklavte“*. Die amtliche Volkszählung von 1860 weist für Delaware (1 798), Maryland (87 189), Kentucky (225 483) und Missouri (114 931) zusammen **429 401** (mit District of Columbia **432 586**) Versklavte aus; die Zahl „500 000“ stammt aus einer gerundeten Zusammenfassung des National Park Service (die teils auch West-Virginia-Counties einbezieht). Die Spannweite ist vertretbar, sollte aber nicht den Eindruck einer Unschärfe von 70 000 im Zensus erwecken.
   - **Belege:**
     - https://www.census.gov/library/publications.html
     - https://www.nps.gov/civilwar/facts.htm

3. **Opferzahl beim Massaker am Sand Creek (`dossier.md`, `spec.json`, `film.json`):**
   - Alle drei Texte nennen *„über 230“*. In der Forschung und in öffentlichen Dokumentationen schwanken die Schätzungen zwischen etwa 130 und über 230 (etwa History Colorado und NPS nennen teils rund 230, teils eine Spanne). Die Angabe *„über 230“* gibt nur das obere Ende einer unsicheren Opferzahl als festen Mindestwert wieder.
   - **Belege:**
     - https://www.nps.gov/sand/index.htm
     - https://coloradoencyclopedia.org/article/sand-creek-massacre

4. **Schätzung der Gesamtopferzahl (~750 000 vs. ~620 000):**
   - `film.json`, `story.json` und `dossier.md` übernehmen J. David Hackers Studie (2011) mit ~750 000 Toten korrekt als neuere Schätzung (Spanne 650 000–850 000) gegenüber den älteren Zählungen von Fox/Livermore (~618 000–620 000). Dass in der jüngeren Demographie nach 2011 einzelne Historiker auch abweichende Methoden diskutieren, bleibt unerwähnt, ist aber für eine knappe Darstellung akzeptabel.
   - **Belege:**
     - https://pubmed.ncbi.nlm.nih.gov/22512048/
     - https://www.nps.gov/civilwar/facts.htm

5. **Brand von Columbia (17./18. Februar 1865) und Grimsleys „Hard War“-Begriff:**
   - Beide Kontroversen werden in `dossier.md` („Was unter Historikern umstritten ist“) sachlich und ohne einseitige Schuldzuweisung dargestellt.
   - **Belege:**
     - https://www.loc.gov/exhibits/civil-war-in-america/timeline/1865.html
     - https://www.georgiaencyclopedia.org/articles/history-archaeology/shermans-march-to-the-sea/

---

## 4. Bestätigte Kernfakten (Auswahl zentraler geprüfter Aussagen)

- **Volkszählung 1860 & Ursache der Sezession:** 31 443 321 Einwohner, 3 953 760 Versklavte (~12,6 %); Austritt von South Carolina (20. Dez. 1860) bis Texas (1. Feb. 1861); explizite Nennung der Sklaverei in den Sezessionserklärungen von South Carolina, Mississippi, Georgia und Texas sowie in Alexander H. Stephens' *Cornerstone Speech* (21. März 1861 in Savannah).
  - https://avalon.law.yale.edu/19th_century/csa_missec.asp
  - https://teachingamericanhistory.org/library/document/cornerstone-speech/
- **Fort Sumter & Ausbruch im April 1861:** Beschießung 12.–13. April, Räumung 14. April (0 Gefechtstote; Daniel Hough durch Explosion beim Abzugssalut getötet, Edward Galloway tödlich verwundet); Lincolns Milizaufruf (75 000 Mann, 15. April) und Blockadeerklärung (19. April); Baltimore-Unruhen gegen das 6. Massachusetts-Regiment (19. April).
  - https://www.nps.gov/fosu/learn/historyculture/index.htm
  - https://msa.maryland.gov/msa/speccol/sc2200/sc2221/000028/html/fmc_hist.html
- **Oberer Süden & Grenzstaaten:** Virginia (4. April 90:45 gegen Sezession, 17. April 88:55 dafür, Harpers Ferry 18. April, Militärbündnis 24. April, Hauptstadt Richmond im Mai); North Carolina (Ellis' Weigerung, Fayetteville Arsenal 22. April, Sezession 20. Mai); Arkansas (Fort Smith 23. April, Sezession 6. Mai); Tennessee (Isham Harris, Volksabstimmung 8. Juni, Ost-Tennessee >2:1 gegen Sezession); Kentucky (Magoffin, Neutralität Mai bis Sept. 1861); Missouri (Camp Jackson 10. Mai, Wilson's Creek 10. Aug. 1861); West Virginia (Wheeling-Konvente Mai/Juni 1861, Bundesstaat 20. Juni 1863).
  - https://encyclopediavirginia.org/entries/virginia-convention-of-1861/
  - https://www.nps.gov/misp/learn/historyculture/prelude.htm
- **Indianerterritorium:** Räumung von Fort Washita durch Emory (Ende April 1861); Bündnisverträge Albert Pikes (Juli bis 7. Oktober 1861); Opothleyaholas Winterflucht nach Kansas (Ende 1861, Chustenahlah 26. Dez. 1861); Abschaffung der Sklaverei durch den loyalen Cherokee-Rat auf der Cowskin Prairie (Feb. 1863); Unionsbesetzung von Fort Gibson (April 1863); Honey Springs (Juli 1863); Stand Waties Kapitulation in Doaksville (23. Juni 1865); Landabtretungen durch die Verträge von 1866.
  - https://www.okhistory.org/publications/enc/entry?entry=CI011
  - https://www.okhistory.org/publications/enc/entry?entry=CO080
- **Militärischer Verlauf 1862–1865 & Emanzipation:** Fort Donelson (16. Feb. 1862), Pea Ridge (7./8. März), Hampton Roads (8./9. März), Glorieta-Pass (26.–28. März), Shiloh (6./7. April), New Orleans (Ende April), Antietam (17. Sept. 1862, ~22 700 Verluste); Port Royal Experiment (ab Nov. 1861), Robert Smalls & *Planter* (13. Mai 1862), Emanzipationsproklamation (1. Jan. 1863), ~179 000 Schwarze Soldaten und ~19 000 Matrosen; Gettysburg (1.–3. Juli 1863, >51 000 Verluste), Vicksburg (4. Juli 1863 nach 47 Tagen), Little Rock (10. Sept. 1863), Chattanooga (Nov. 1863); Mobile Bay (5. Aug. 1864), Atlanta (2. Sept. 1864), Marsch zum Meer (15. Nov.–21. Dez. 1864); Fort Fisher (15. Jan. 1865), Appomattox (9. April), Lincolns Ermordung (14./15. April), Bennett Place (26. April, ~89 000 Mann), Juneteenth in Galveston (19. Juni 1865), 13. Verfassungszusatz (ratifiziert 6. Dez. 1865).
  - https://www.nps.gov/gett/learn/historyculture/gettysburg-overview.htm
  - https://www.archives.gov/milestone-documents/13th-amendment
- **Gewalt gegen Zivilisten, Gefangene und indigene Nationen:** Fort Pillow (12. April 1864), Andersonville (fast 13 000 von ~45 000), New York Draft Riots (Juli 1863, 300-Dollar-Freikauf, Brand des *Colored Orphan Asylum*), Lawrence (21. Aug. 1863, 150–190 Ermordete) und General Order No. 11 (25. Aug. 1863), Nueces River (Aug. 1862) und Gainesville (Okt. 1862, >40 Gehängte), Hinrichtung der 38 Dakota in Mankato (26. Dez. 1862 nach 303 Todesurteilen), *Long Walk* der Diné nach Bosque Redondo (~9 000 Deportierte), Adobe Walls (25. Nov. 1864), Sand Creek (29. Nov. 1864).
  - https://www.mnhs.org/usdakotawar/
  - https://www.nps.gov/hutr/learn/historyculture/navajo-long-walk-to-bosque-redondo.htm
- **Internationale Bezüge:** Britische Neutralität (13. Mai 1861), *Trent*-Affäre (Nov./Dez. 1861), Nassau–Wilmington und Matamoros, Überfall auf St. Albans (19. Okt. 1864) und Kanadische Konföderation (1867), französische Intervention in Mexiko (1862–1867), *Alabama*-Schiedsspruch (1872, 15,5 Mio. Dollar).
  - https://www.thecanadianencyclopedia.ca/en/article/st-albans-raid
  - https://www.tshaonline.org/

---

## 5. Kartenfehler und räumlich-zeitliche Unstimmigkeiten (`spec.json` und `story.json`)

1. **Unterschlagung des Nebraska-Territoriums und falsche Nachbarschaft von `cheyenne_arapaho` (`spec.json`, `borders` Z. 610, 623):**
   - `cheyenne_arapaho` (*„Land der Cheyenne und Arapaho“*, `lon: -101.2, lat: 41.5`) grenzt laut `borders` direkt an `iowa` (*„Missouri bei Council Bluffs“*) und `west_missouri`. Damit wird das seit 1854 bestehende, zur Union gehörende **Nebraska-Territorium** (Hauptstadt Omaha direkt gegenüber von Council Bluffs) vollständig ausgelassen, ebenso die dort lebenden Nationen der Pawnee, Omaha, Otoe und Ponca. 1861 erstreckte sich unabhängiges Cheyenne- und Arapaho-Gebiet über die westlichen Plains (Colorado/West-Kansas/West-Nebraska), nicht bis zum Missouri gegenüber von Iowa und Missouri.
   - **Belege:**
     - https://coloradoencyclopedia.org/article/colorado-territory
     - https://www.nps.gov/civilwar/facts.htm

2. **Direkte Grenze zwischen `colorado` und `lakota` (`spec.json`, `borders` Z. 678):**
   - `colorado` (`lat: 39.3`, Nordgrenze am 41. Breitengrad) grenzt direkt an `lakota` (*„Lakota-Land und Black Hills“*, `lon: -104.8, lat: 45.0`). Dazwischen liegt im Norden jedoch das Gebiet entlang des North Platte in Wyoming/West-Nebraska (`cheyenne_arapaho` auf `41.5° N`). Entweder fehlt eine Pufferregion/Beschreibung für Wyoming, oder die direkte Grenze übergeht das dazwischenliegende Gebiet.
   - **Belege:**
     - https://coloradoencyclopedia.org/article/colorado-territory
     - https://www.mnhs.org/usdakotawar/

3. **Widersprüchliche Geographie in `zentral_texas` (`spec.json`, `regions.zentral_texas`):**
   - Die Region heißt *„Zentral- und Süd-Texas“* (`lon: -98.5, lat: 30.4`), beansprucht aber im Begleittext die Massenhinrichtungen von **Gainesville** (Cooke County am Red River in **Nord-Texas**, nahe `33.6° N, 97.1° W`) und reicht über den zweiten Punkt `[-102.2, 30.8]` laut `borders` bis **El Paso / Fort Bliss** (`31.76° N, 106.49° W` im äußersten **West-Texas**). Sowohl Nord-Texas als auch Trans-Pecos/El Paso passen schlecht zur Benennung *„Zentral- und Süd-Texas“*.
   - **Belege:**
     - https://www.tshaonline.org/
     - https://www.nps.gov/peco/learn/historyculture/battle-of-glorieta-pass.htm

4. **Benennung von `nord_georgia` (`spec.json`, `regions.nord_georgia`):**
   - Die Region trägt den Namen *„Nord- und Mittel-Georgia“*, besitzt aber einen Punkt in Südwest-Georgia (`[-84.2, 31.8]`, Raum Albany/Andersonville) und grenzt laut `borders` (Z. 637) an `florida`. Südwest-Georgia fehlt im Regionsnamen.
   - **Belege:**
     - https://www.georgiaencyclopedia.org/articles/history-archaeology/shermans-march-to-the-sea/
     - https://www.nps.gov/ande/index.htm

5. **Anachronistische Startzuordnung von `fuenf_nationen` und `ost_tennessee` Ende April 1861 (`spec.json` vs. `story.json`):**
   - **Fünf Nationen:** `spec.json` lässt `cherokee_muscogee` und `choctaw_chickasaw` Ende April 1861 bereits im Bündnis mit der Konföderation (`ally: 2`) starten. Die Bündnisverträge Albert Pikes wurden jedoch erst zwischen **Juli und dem 7. Oktober 1861** geschlossen; im April/Mai 1861 erklärte der Cherokee-Rat unter John Ross zunächst Neutralität. Zudem widerspricht `spec.json` direkt `story.json` (Z. 16: *„Ende April 1861: … Im Indianerterritorium wägen die Fünf Nationen ihr Bündnis ab.“*).
   - **Ost-Tennessee:** Startet Ende April 1861 beim `oberer_sueden` (`ally: 2`), obwohl die Bevölkerung von Ost-Tennessee am 8. Juni 1861 mit über zwei zu eins gegen die Sezession stimmte und konföderierte Truppen die Region erst im **Sommer 1861** (ab Juli/August) militärisch besetzten.
   - **Belege:**
     - https://www.okhistory.org/publications/enc/entry?entry=CI011
     - https://tennesseeencyclopedia.net/entries/isham-green-harris/

---

## 6. Fehlende Perspektiven

1. **Rolle, Widerstand und Alltag von Frauen (weiße, Schwarze und indigene Frauen):**
   - Weder `film.json`, `story.json` noch `spec.json` erwähnen Frauen als handelnde Akteurinnen — abgesehen von der Nennung als Opfer in Sand Creek. Es fehlen die Selbstbefreiungs- und Aufklärungsarbeit Schwarzer Frauen (z. B. Harriet Tubman beim Combahee-River-Überfall 1863, Susie King Taylor), Krankenpflege und Sanitätsorganisation (Clara Barton, Dorothea Dix, U.S. Sanitary Commission) sowie die konföderierten Frauenproteste gegen Hunger und Teuerung (etwa die *Bread Riots* in Richmond 1863).
   - **Belege:**
     - https://www.nps.gov/people/robert-smalls.htm
     - https://www.archives.gov/exhibits/featured-documents

2. **Bürgerrechte, *Habeas Corpus* und politische Opposition im Norden (*Copperheads*):**
   - Die Aussetzung von *Habeas Corpus* durch Lincoln (zunächst in Maryland 1861, später landesweit), Kriegsrecht in Grenzstaaten und die demokratische Friedensopposition (*Peace Democrats* / *Copperheads*) werden in den Spieltexten kaum erwähnt; lediglich die New Yorker Wehrpflichtunruhen 1863 erscheinen als sozialer Konflikt im Norden.
   - **Belege:**
     - https://msa.maryland.gov/msa/speccol/sc2200/sc2221/000028/html/fmc_hist.html
     - https://www.britannica.com/event/American-Civil-War

3. **Ungleiche Behandlung Schwarzer Soldaten und institutionelle Emanzipationsschritte:**
   - Die Texte heben die ~179 000 Schwarzen Soldaten und ~19 000 Matrosen hervor, lassen aber den Kampf um gleichen Sold (10 Dollar minus 3 Dollar Kleidungsgeld gegenüber 13 Dollar für weiße Soldaten bis 1864), die *Confiscation Acts* (1861/62) und das 1865 eingerichtete *Freedmen's Bureau* aus.
   - **Belege:**
     - https://www.archives.gov/milestone-documents/emancipation-proclamation
     - https://www.nps.gov/articles/black-history-month-the-54th-massachusetts.htm

4. **Indigene Nationen jenseits von Indianerterritorium, Dakota, Diné, Cheyenne/Arapaho und Comanchen:**
   - Die Apachen (z. B. Chiricahua unter Cochise und Mangas Coloradas, Kämpfe am Apache Pass 1862) sind im Regionsnamen `dine_apachen` genannt, aber inhaltlich im gesamten Dossier und in `spec.json` vollständig ausgeblendet; ebenso fehlen die Nationen Nebraskas (Pawnee, Omaha, Otoe) und die Rolle von Scouts und Soldaten der Lakota/Dakota/Pueblo auf wechselnden Seiten.
   - **Belege:**
     - https://www.nmhistoricsites.org/bosque-redondo
     - https://www.nps.gov/peco/learn/historyculture/battle-of-glorieta-pass.htm

5. **Karibik (Kuba, Bermuda) und Kriegsmedizin / Invalidität:**
   - Neben Nassau und Matamoros waren auch St. George’s (Bermuda) und das spanische Kuba (Havanna, wo Sklaverei fortbestand) zentrale Knoten des Blockadehandels. Zudem bleibt die medizinische Realität (Massenamputationen, Lazarettwesen, Versorgung von Verwundeten und Invaliden nach 1865) jenseits der bloßen Krankheits-Todeszahlen unterbelichtet.
   - **Belege:**
     - https://www.nc.gov/
     - https://www.nps.gov/civilwar/facts.htm
