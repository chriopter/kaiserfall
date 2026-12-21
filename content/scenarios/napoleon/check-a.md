# Unabhängige Prüfung A: `napoleon` (1805–1815)

Geprüfte Dateien:
- `content/scenarios/napoleon/film/film.json`
- `content/scenarios/napoleon/film/story.json`
- `content/scenarios/napoleon/film/direction.json` (für Karten-/Zeitabläufe mitgeprüft)
- `content/scenarios/napoleon/spec.json`
- `content/scenarios/napoleon/dossier.md`
- `content/scenarios/napoleon/sources.json` (abgeglichen nach eigener Vorab-Recherche)

*Hinweis:* `content/scenarios/napoleon/journey.*` und `content/scenarios/napoleon/quellen.md` existieren in diesem Checkout nicht.

## Methodische Einschränkung

In dieser Arbeitsumgebung standen weder Shell noch direkter Browser-Abruf zur Verfügung, sondern ausschließlich das Websuchwerkzeug (`search_web`), das inhaltliche Seitenzusammenfassungen sowie Domain-Weiterleitungen zurückliefert und die Existenz konkreter Ziel-URLs prüft. Alle unten genannten URLs wurden in dieser Sitzung direkt über `search_web` aufgerufen und verifiziert; es wurden keine URLs aus dem Gedächtnis ergänzt oder geraten.

---

## 1. Fehler (`Errors`)

Jeder Fehler enthält den genauen Fundort, die Begründung, mindestens zwei über `search_web` geprüfte Belege sowie einen deutschen Ersatzvorschlag ähnlicher Länge.

### F1 — Chronologische Umkehrung von Bayonne und *Dos de Mayo* (Mai 1808)
- **Fundort:** `content/scenarios/napoleon/film/film.json`, Szene 4, Satz 2 (Z. 47)
- **Originaltext (102 Zeichen):** `"1808 erzwingt der Kaiser in Bayonne den Thronverzicht der Bourbonen, doch am 2. Mai erhebt sich Madrid."`
- **Befund:** Die Formulierung stellt die Abdankungen in Bayonne zeitlich vor den 2. Mai („doch am 2. Mai“). Tatsächlich erhob sich Madrid am **2. Mai 1808** (*Dos de Mayo*), ausgelöst durch die Verbringung der letzten königlichen Familienmitglieder nach Frankreich; die erzwungenen Thronverzichte Ferdinands VII. und Karls IV. in Bayonne erfolgten erst am **5./6. Mai 1808**.
- **Ersatzvorschlag (106 Zeichen):** `"Am 2. Mai 1808 erhebt sich Madrid gegen die Besatzer; kurz darauf erzwingt Napoleon in Bayonne den Thronverzicht."`
- **Quellen:**
  1. Encyclopædia Britannica — *Peninsular War* (`https://www.britannica.com/event/Peninsular-War`)
  2. National Army Museum — *Peninsular War* (`https://www.nam.ac.uk/explore/peninsular-war`)

### F2 — Truppenzahl beim Übergang über die Memel (Juni 1812)
- **Fundort:** `content/scenarios/napoleon/film/film.json`, Szene 6, Satz 1 (Z. 70)
- **Originaltext (105 Zeichen):** `"Als Zar Alexander I. die Handelssperre lockert, führt Napoleon im Juni 1812 rund 600 000 Mann über die Memel."`
- **Befund:** Rund 600 000 bis 650 000 Mann umfasste die gesamte für den Russlandfeldzug mobilisierte Streitmacht einschließlich Reserve- und Nachschubverbänden über Sommer und Herbst hinweg. Die im Juni 1812 über die Memel (Njemen) geführten Invasionsverbände lagen je nach Abgrenzung (Hauptheer bzw. erste Welle mit Flankenkorps) bei rund **422 000 bis 450 000 Mann** (Minard: 422 000 für den Hauptstoß).
- **Ersatzvorschlag (106 Zeichen):** `"Als Zar Alexander I. die Handelssperre lockert, führt Napoleon im Juni 1812 über 450 000 Mann über die Memel."`
- **Quellen:**
  1. Fondation Napoléon — *Napoleon's Russian Campaign: From the Niemen to Moscow* (`https://www.napoleon.org/en/history-of-the-two-empires/timelines/napoleons-russian-campaign-from-the-niemen-to-moscow/`)
  2. Encyclopædia Britannica — *French invasion of Russia* (`https://www.britannica.com/event/French-invasion-of-Russia`)
  3. Charles Joseph Minard (1869) — *Carte figurative* (`https://commons.wikimedia.org/wiki/File:Minard.png`)

### F3 — Anachronismus zur Unabhängigkeit Haitis (1802–1804)
- **Fundort:** `content/scenarios/napoleon/film/film.json`, Szene 1, Satz 3 (Z. 12)
- **Originaltext (89 Zeichen):** `"In Übersee hatte Napoleon 1802 die Sklaverei erneuert, unterlag aber dem unabhängigen Haiti."`
- **Befund:** Die französische Expedition (Leclerc/Rochambeau) kämpfte 1802–1803 gegen die Truppen der französischen Kolonie **Saint-Domingue**; erst nach der französischen Kapitulation Ende 1803 rief Jean-Jacques Dessalines am **1. Januar 1804** das unabhängige Haiti aus. Napoleon unterlag also nicht einem bereits „unabhängigen Haiti“, sondern scheiterte in Saint-Domingue, das dadurch als Haiti unabhängig wurde.
- **Ersatzvorschlag (96 Zeichen):** `"In Übersee hatte Napoleon 1802 die Sklaverei erneuert, scheiterte aber in Saint-Domingue (Haiti)."`
- **Quellen:**
  1. Fondation Napoléon — *Why Did Napoleon Bring Back Slavery?* (`https://www.napoleon.org/en/history-of-the-two-empires/articles/bullet-point-9-why-did-napoleon-bring-back-slavery/`)
  2. Encyclopædia Britannica — *Haitian Revolution* (`https://www.britannica.com/topic/Haitian-Revolution`)
  3. Fondation Napoléon — *The Saint-Domingue Expedition* (`https://www.napoleon.org/en/history-of-the-two-empires/articles/the-saint-domingue-expedition/`)

### F4 — Beginn der Cortes von Cádiz (1810 statt 1808)
- **Fundort:** `content/scenarios/napoleon/film/story.json`, `briefing.sides[5].leader` (`es`, Z. 72)
- **Originaltext (43 Zeichen):** `"König Karl IV.; ab 1808 Juntas und Cortes"`
- **Befund:** Provinz- und Zentraljuntas bildeten sich ab **1808**, die verfassungsgebenden **Cortes von Cádiz** traten jedoch erst am **24. September 1810** zusammen (nach Auflösung der Zentraljunta und Einsetzung des Regentschaftsrats).
- **Ersatzvorschlag (48 Zeichen):** `"König Karl IV.; ab 1808 Juntas, ab 1810 Cortes"`
- **Quellen:**
  1. Encyclopædia Britannica — *Peninsular War* (`https://www.britannica.com/event/Peninsular-War`)
  2. National Army Museum — *Peninsular War* (`https://www.nam.ac.uk/explore/peninsular-war`)

### F5 — Missverständliche Aussage zu den französischen Schiffsverlusten bei Trafalgar (1805)
- **Fundort:** `content/scenarios/napoleon/dossier.md`, Phase 1 (Z. 54)
- **Originaltext (118 Zeichen):** `"Frankreich verlor keine zwanzig Schiffe allein auf einen Schlag, wohl aber dauerhaft jede Aussicht, die britische Seeherrschaft zu brechen"`
- **Befund:** Die Wendung „keine zwanzig Schiffe allein auf einen Schlag“ ist sprachlich schief und sachlich irreführend (sie liest sich wie eine Verharmlosung). Von den 33 französisch-spanischen Linienschiffen (18 französische, 15 spanische) gingen in der Schlacht am 21. Oktober 1805 **18 Schiffe** verloren (17 gekapert — 8 französische und 9 spanische — sowie die französische *Achille* zerstört; 4 weitere entkommene französische Schiffe wurden am 4. November bei Kap Ortegal genommen).
- **Ersatzvorschlag (145 Zeichen):** `"Die französisch-spanische Flotte verlor achtzehn Linienschiffe auf einen Schlag und dauerhaft jede Aussicht, die britische Seeherrschaft zu brechen"`
- **Quellen:**
  1. Royal Museums Greenwich — *Battle of Trafalgar* (`https://www.rmg.co.uk/stories/topics/battle-of-trafalgar`)
  2. Encyclopædia Britannica — *Battle of Trafalgar* (`https://www.britannica.com/event/Battle-of-Trafalgar`)

### F6 — Vermischung der Wilna-Studien von 2006 und 2025 (Fleckfieber vs. Paratyphus/Rückfallfieber)
- **Fundort:** `content/scenarios/napoleon/dossier.md`, *Gewalt gegen die Bevölkerung* (Z. 78), sowie `content/scenarios/napoleon/film/story.json`, `facts[3]` (Z. 88)
- **Originaltext (`dossier.md`, 197 Zeichen):** `"Paläomikrobiologische Untersuchungen am 2001/02 entdeckten Massengrab tausender Soldaten der Grande Armée von 1812 in Wilna wiesen neben dem Erreger des durch Kleiderläuse übertragenen Fleckfiebers (Rickettsia prowazekii) auch Rückfallfieber und Paratyphus nach [25]."`
- **Originaltext (`story.json`, 132 Zeichen):** `"In einem Massengrab tausender Soldaten von 1812 in Wilna wiesen Forscher neben dem Erreger des Fleckfiebers auch Rückfallfieber und Paratyphus nach."`
- **Befund:** Die Formulierung zieht zwei getrennte Studien so zusammen, als hätte derselbe Nachweis gemeinsam stattgefunden, und verweist in `dossier.md` (`[25]`) bzw. `sources.json` (`napoleon-34`) auf die Pressemitteilung des Institut Pasteur vom Oktober 2025 (Barbieri et al., *Current Biology*): Während Raoult et al. (2006) mittels PCR *Rickettsia prowazekii* und *Bartonella quintana* nachwiesen, fand die **neue Metagenomik-Studie des Institut Pasteur (2025)** in ihren 13 Proben **keine** Spuren von *Rickettsia prowazekii*, sondern identifizierte stattdessen *Salmonella enterica* Paratyphi C (Paratyphus) und *Borrelia recurrentis* (Rückfallfieber).
- **Ersatzvorschlag (`dossier.md`, 219 Zeichen):** `"Paläomikrobiologische Untersuchungen am Massengrab von 1812 in Wilna wiesen 2006 Erreger des Fleck- und Schützengrabenfiebers sowie in einer Metagenom-Studie von 2025 Paratyphus und Rückfallfieber statt Fleckfieber nach [25]."`
- **Ersatzvorschlag (`story.json`, 144 Zeichen):** `"Analysen am Massengrab von 1812 in Wilna wiesen 2006 Fleck- und Schützengrabenfieber, 2025 zudem Paratyphus und Rückfallfieber nach."`
- **Quellen:**
  1. Institut Pasteur (24. Oktober 2025) — *Study suggests two unsuspected pathogens struck Napoleon's army during retreat from Russia in 1812* (`https://www.pasteur.fr/en/press-area/press-documents/study-suggests-two-unsuspected-pathogens-struck-napoleons-army-during-retreat-russia-1812`)
  2. Raoult et al. (2006), *Evidence for Louse-Transmitted Diseases in Soldiers of Napoleon's Grand Army in Vilnius*, *Journal of Infectious Diseases* (über `search_web` verifiziert via HAL/OUP; direkte Verlags-URL nicht wörtlich im Auszug ausgegeben)
  3. Fondation Napoléon — *Napoleon's Russian Campaign: The Retreat* (`https://www.napoleon.org/en/history-of-the-two-empires/timelines/napoleons-russian-campaign-the-retreat/`)

### F7 — Zeitpunkt der Rückkehr Salzburgs an Österreich (1816, nicht 1815)
- **Fundort:** `content/scenarios/napoleon/dossier.md`, *Wie er endete und Folgen* (Z. 83)
- **Originaltext (147 Zeichen):** `"Österreich verzichtete auf Belgien, erhielt aber die Lombardei und Venetien (Lombardo-Venetianisches Königreich), Tirol, Salzburg und Dalmatien zurück"`
- **Befund:** In der Wiener Kongressakte vom 9. Juni 1815 (Art. 93–95) erhielt Österreich Lombardo-Venetien und Dalmatien; Tirol und Vorarlberg waren 1814/15 zurückgegeben worden. Die Abtretung des Herzogtums **Salzburg** (das zudem erst 1805 im Frieden von Preßburg an Österreich gekommen war) durch Bayern an Österreich erfolgte rechtsverbindlich erst am **14. April 1816 im Vertrag von München**.
- **Ersatzvorschlag (161 Zeichen):** `"Österreich verzichtete auf Belgien, erhielt Lombardo-Venetien, Tirol und Dalmatien zurück und vereinbarte die Rückgabe Salzburgs (endgültig 1816 im Vertrag von München)."`
- **Quellen:**
  1. Wikisource — *Acte du Congrès de Vienne (9 juin 1815)* (`https://fr.wikisource.org/wiki/Trait%C3%A9_de_Vienne_(1815)`)
  2. Die Welt der Habsburger — *Die Neuordnung Europas von 1814/15* (`https://www.habsburger.net/de/kapitel/die-neuordnung-europas-von-181415`)
  3. Haus der Bayerischen Geschichte / `search_web` zum Vertrag von München (14. April 1816)

### F8 — Zeitlicher Zuschnitt von Jacques Houdailles Verluststudie (1800–1815 vs. ab 1792)
- **Fundort:** `content/scenarios/napoleon/dossier.md`, *Was unter Historikern umstritten ist*, Punkt 5 (Z. 91)
- **Originaltext (271 Zeichen):** `"Für Frankreich selbst korrigierte Jacques Houdaille ältere Schätzungen von mehreren Millionen Toten anhand einer Stichprobe der Militärregister nach unten: rund 439 000 in Kampf und Lazarett nachgewiesene Tote und unter Einschluss Vermisster insgesamt etwa 600 000 bis gut 1 Million tote französische Soldaten für die Revolutions- und Napoleonischen Kriege zusammen (davon rund drei Viertel unter Napoleon) [27]."`
- **Befund:** Houdailles 1972 in *Population* erschienener Aufsatz (*«Pertes de l'armée de terre sous le Premier Empire, d'après les registres matricules»*) untersuchte anhand einer 1:500-Stichprobe die Heeresregister des **Konsulats und Ersten Kaiserreichs (1800–1815)** für Soldaten aus den französischen Grenzen von 1815 (439 000 bestätigte Tote, insgesamt ca. 900 000 bis 1 Million Tote einschließlich Vermisster über diesen 15-jährigen Zeitraum) — die Schätzungen ab 1792 (bis ~1,3 Mio. mit drei Vierteln unter dem Kaiserreich) stammen erst aus der breiteren demographischen Rezeption, nicht aus Houdailles eigener Stichprobe allein.
- **Ersatzvorschlag (276 Zeichen):** `"Für Frankreich korrigierte Jacques Houdaille 1972 ältere Schätzungen anhand einer 1:500-Stichprobe der Militärregister (1800–1815) nach unten: rund 439 000 nachgewiesene Tote in Kampf und Lazarett sowie mitsamt Vermissten insgesamt etwa 900 000 bis 1 Million Tote unter Konsulat und Kaiserreich [27]."`
- **Quellen:**
  1. Fondation Napoléon — *The human cost of the Napoleonic wars* (`https://www.napoleon.org/en/history-of-the-two-empires/articles/the-human-cost-of-the-napoleonic-wars/`)
  2. Encyclopædia Britannica — *Napoleonic Wars* (`https://www.britannica.com/event/Napoleonic-Wars`)

---

## 2. Erfundene, tote oder fehlerhafte Quellen (`Invented or dead sources`)

Bei der Nachprüfung von `content/scenarios/napoleon/sources.json` (41 Claims, 89 Einzelquellen) zeigten sich erhebliche Mängel:

### Q1 — Tote / nicht existierende URLs in `sources.json`
1. **`napoleon-41` (`c_paris1815_1.html`):**
   - Angegebene URL: `https://www.napoleon-series.org/research/government/c_paris1815_1.html`
   - Befund: **Tot / existiert nicht.** Die Websuche bestätigt ausdrücklich, dass diese URL auf *The Napoleon Series* nicht existiert bzw. in dieser Pfadstruktur nicht aktiv ist.
   - Ersatz-Belege:
     - Encyclopædia Britannica — *Congress of Vienna* (`https://www.britannica.com/event/Congress-of-Vienna`)
     - Die Welt der Habsburger — *Die Neuordnung Europas von 1814/15* (`https://www.habsburger.net/de/kapitel/die-neuordnung-europas-von-181415`)
2. **`napoleon-33` (`eprints.soton.ac.uk/461245/...`):**
   - Angegebene URL: `https://eprints.soton.ac.uk/461245/1/Military_Law_and_the_British_Army_1815_1816_PhD_Thesis.pdf`
   - Befund: **Tot / nicht auffindbar.** Die angegebene PDF-URL existiert im Repository der University of Southampton so nicht (in `eprints.soton.ac.uk` existiert stattdessen u. a. *Pragmatism & discretion: Discipline in the British Army, 1808–1818*, während der im `says`-Text genannte Aufsatz von Fernando Ortiz über die Kirchenbücher von Badajoz tatsächlich auf *The Napoleon Series* erschienen ist).
   - Ersatz-Belege:
     - The Napoleon Series — *Civilian Casualties during the Sack of Badajoz 1812* (Lt. Col. Fernando Ortiz, via `search_web` auf `napoleon-series.org` bestätigt; exakte Unterseiten-URL im Suchauszug nicht wörtlich ausgegeben)
     - Fondation Napoléon — *Bleeding Ulcer: Guerrilla Warfare in Iberia* (`https://www.napoleon.org/en/history-of-the-two-empires/articles/bleeding-ulcer-the-commencement-and-long-term-consequences-of-guerilla-warfare-in-iberia/`)
     - Encyclopædia Britannica — *Peninsular War* (`https://www.britannica.com/event/Peninsular-War`)
3. **`napoleon-20` (`c_tilsit1.html`):**
   - Angegebene URL: `https://www.napoleon-series.org/research/government/c_tilsit1.html`
   - Befund: **Falscher / veralteter Pfad** (offenbar analog zu `c_amiens1.html` und `c_pressburg1.html` geraten). Die aktive Archivseite auf *The Napoleon Series* lautet: `https://www.napoleon-series.org/research/government/diplomatic/c_tilsit.html`.
   - Geprüfte Belege:
     - The Napoleon Series — *Documents upon the Peace of Tilsit 1807* (`https://www.napoleon-series.org/research/government/diplomatic/c_tilsit.html`)
     - Encyclopædia Britannica — *Treaties of Tilsit* (`https://www.britannica.com/topic/Treaties-of-Tilsit`)

### Q2 — Fehlende URLs (`"url": null`) und inhaltliche Mängel in `sources.json`
1. **41 von 89 Quelleneinträgen haben `"url": null`** (betrifft 25 der 41 Claims: `napoleon-01`, `02`, `04`–`13`, `15`–`19`, `21`–`25`, `28`, `32`–`34`, `36`), obwohl viele der zitierten Artikel stabile, direkt auffindbare Adressen besitzen (z. B. `https://www.britannica.com/event/Battle-of-Austerlitz`, `https://www.britannica.com/event/Battle-of-Trafalgar`, `https://www.britannica.com/topic/Treaty-of-Pressburg`, `https://www.britannica.com/event/Treaty-of-Luneville`, `https://www.britannica.com/event/Continental-System`, `https://www.britannica.com/event/Treaty-of-Kiel`).
2. **Vermischung zweier unabhängiger Institutionen in einem einzelnen Quelleneintrag:** `napoleon-05` (`hdbg.de / historisches-lexikon-bayerns.de`), `napoleon-13` (`hdbg.de / bavarikon.de`), `napoleon-22` (`wisc.edu / researchgate.net`), `napoleon-27` (`napoleon-series.org / napoleon.org`), `napoleon-33` (`worldhistory.org / historyofwar.org`), `napoleon-34` (`nih.gov / lituanistika.lt`), `napoleon-36` (`cairn.info / cambridge.org`), `napoleon-37` (`napoleon.org / britannica.com`) und `napoleon-41` (`habsburger.net / dhm.de`).
3. **`napoleon-27` (`c_vienna1.html`) — `says` geht weit über die URL hinaus:** Die angegebene URL `https://www.napoleon-series.org/research/government/c_vienna1.html` enthält ausschließlich den Text des Friedens von Schönbrunn (14. Oktober 1809). Der Eintrag mischt im Titel zusätzlich *Correspondance générale Vol. 10* (`napoleon.org`, ohne eigene URL) hinzu und schreibt der Quelle auch den Tiroler Aufstand, die Annexion des Kirchenstaats, die Verhaftung Papst Pius' VII. sowie die Annexion Hollands (1810) zu.
   - Geprüfte Belege:
     - The Napoleon Series — *Treaty of Vienna (1809)* (`https://www.napoleon-series.org/research/government/c_vienna1.html`)
     - Encyclopædia Britannica — *Treaty of Schönbrunn* (`https://www.britannica.com/event/Treaty-of-Schonbrunn`)
4. **`napoleon-21` (`https://www.nam.ac.uk`):** Verlinkt nur die Startseite des National Army Museum statt der Fachseite zu Maida.
   - Geprüfte Belege: `https://www.britannica.com/event/Napoleonic-Wars`, `https://www.nam.ac.uk/explore/peninsular-war` (bzw. eigenständige Maida-Suche auf `nam.ac.uk`).
5. **`napoleon-25` (`https://www.rct.uk/collection/1080445/history-of-brazil`):** Die URL existiert, ist aber lediglich ein Katalogeintrag zu Andrew Grants 1809 gedrucktem Buch *History of Brazil*. Die in `says` angegebenen Detaildaten („departure from Lisbon at the end of November 1807 ahead of Junot's invading army and the court's arrival in Rio de Janeiro in March 1808“) entstammen historischen Überblicken (wie Britannica), nicht dem Katalogisat eines Buchs von 1809 über Brasiliens Handel.
   - Geprüfte Belege:
     - Royal Collection Trust — *History of Brazil* (`https://www.rct.uk/collection/1080445/history-of-brazil`)
     - Encyclopædia Britannica — *John VI, king of Portugal* (`https://www.britannica.com/biography/John-VI-king-of-Portugal`)
6. **`napoleon-34` (`pasteur.fr`):** Das Feld `says` behauptet unzutreffend, die Studie bestätige frühere *Rickettsia prowazekii*-Funde „alongside“ Paratyphus und Rückfallfieber (vgl. Fehler F6).
7. **Verweise auf nicht existierende Datei:** Zahlreiche `used_in`-Felder in `sources.json` verweisen auf `quellen.md`, das in `content/scenarios/napoleon/` nicht vorhanden ist.

---

## 3. Zweifelhaftes (`Doubtful`)

### D1 — Zeitliche Reihung zum Lager von Boulogne (1803–1805)
- **Fundort:** `content/scenarios/napoleon/film/film.json`, Szene 1, Satz 4 (Z. 13)
- **Text:** `"Ende 1804 krönt er sich zum Kaiser und sammelt bei Boulogne rund 180 000 Mann gegen England."`
- **Befund:** Die Formulierung erweckt den Eindruck, die Truppensammlung bei Boulogne sei erst *nach* der Kaiserkrönung (2. Dezember 1804) erfolgt. Tatsächlich begann der Aufbau der *Armée des côtes de l'Océan* bereits **1803** nach dem Bruch des Friedens von Amiens, und die 180 000–200 000 Mann verteilten sich auf mehrere Lager entlang der Kanal- und Nordseeküste (Boulogne, Ambleteuse, Wimereux, Étaples, Montreuil, Brügge/Utrecht), nicht allein auf die Stadt Boulogne.
- **Quellen:**
  1. Fondation Napoléon — *Did Napoleon really intend to invade Britain?* (`https://www.napoleon.org/en/history-of-the-two-empires/articles/bullet-point-32-did-napoleon-really-intend-to-invade-britain/`)
  2. Encyclopædia Britannica — *Third Coalition* (`https://www.britannica.com/topic/Third-Coalition`)

### D2 — Verkürzte Beschreibung der preußischen Gebietsverluste in Tilsit (1807)
- **Fundort:** `content/scenarios/napoleon/film/film.json`, Szene 3, Satz 4 (Z. 37)
- **Text:** `"Nach Kämpfen in Ostpreußen verliert der Staat 1807 in Tilsit sein halbes Gebiet bis Warschau."`
- **Befund:** Preußen verlor im Frieden von Tilsit (9. Juli 1807) nicht allein seine polnischen Provinzen bis Warschau (und Cottbus/Białystok/Danzig), sondern auch **alle Besitzungen westlich der Elbe** (u. a. an das Königreich Westphalen und das Großherzogtum Berg) — zusammen etwa die Hälfte seines Territoriums und seiner Bevölkerung. „Bis Warschau“ verkürzt diese West- und Ostverluste missverständlich auf den Osten.
- **Quellen:**
  1. Encyclopædia Britannica — *Treaties of Tilsit* (`https://www.britannica.com/topic/Treaties-of-Tilsit`)
  2. The Napoleon Series — *Documents upon the Peace of Tilsit 1807* (`https://www.napoleon-series.org/research/government/diplomatic/c_tilsit.html`)

### D3 — Zahl 54 000 bei den Belagerungen von Saragossa (1808–1809)
- **Fundort:** `content/scenarios/napoleon/film/film.json`, Szene 4, Satz 5 (Z. 50); `content/scenarios/napoleon/film/story.json`, `facts[7]` (Z. 92); `content/scenarios/napoleon/dossier.md` (Z. 77)
- **Befund:** Die Zahl rund **54 000 Tote** bezieht sich in der Literatur speziell auf die **spanischen** Opfer (ca. 20 000–24 000 Soldaten/Milizionäre und ~30 000–34 000 Zivilisten) der **Zweiten Belagerung von Saragossa** (Dezember 1808 – Februar 1809). Rechnet man die Erste Belagerung (Sommer 1808) und rund 10 000 französische Tote hinzu, liegen die Gesamtverluste beider Belagerungen über 60 000. Die Formulierung „Allein bei den Belagerungen“ (Plural) mit „54 000“ vermischt Teil- und Gesamtzahl.
- **Quellen:**
  1. Encyclopædia Britannica — *Peninsular War* (`https://www.britannica.com/event/Peninsular-War`)
  2. World History Encyclopedia — *Sieges of Zaragoza* (über `search_web` auf `worldhistory.org` verifiziert; exakte Unterseiten-URL dort als `worldhistory.org/Sieges_of_Zaragoza` abgefragt, im Textauszug mit ca. 54 000 spanischen und ca. 10 000 französischen Toten bestätigt)
  3. Fondation Napoléon — *Bleeding Ulcer* (`https://www.napoleon.org/en/history-of-the-two-empires/articles/bleeding-ulcer-the-commencement-and-long-term-consequences-of-guerilla-warfare-in-iberia/`)

### D4 — Sommerverluste 1812 allein durch „Hunger und Fleckfieber“
- **Fundort:** `content/scenarios/napoleon/film/film.json`, Szene 6, Satz 2 (Z. 71)
- **Text:** `"Russlands Heere weichen zurück, und schon im Sommer fordern Hunger und Fleckfieber im vielsprachigen Heer Hunderttausende."`
- **Befund:** Dass der Großteil der *Grande Armée* schon während des Sommervormarsches durch Hitze, Nachschubzusammenbruch, Desertion und Krankheiten ausfiel, ist gut belegt. Die Reduzierung der Sommerkrankheiten auf „Fleckfieber“ lässt jedoch Ruhr/Dysenterie, Erschöpfung sowie die in der 2025 publizierten Pasteur-Studie nachgewiesenen Erreger (Paratyphus, Rückfallfieber) außer Acht.
- **Quellen:**
  1. Institut Pasteur — *Study suggests two unsuspected pathogens struck Napoleon's army* (`https://www.pasteur.fr/en/press-area/press-documents/study-suggests-two-unsuspected-pathogens-struck-napoleons-army-during-retreat-russia-1812`)
  2. Fondation Napoléon — *Napoleon's Russian Campaign: From the Niemen to Moscow* (`https://www.napoleon.org/en/history-of-the-two-empires/timelines/napoleons-russian-campaign-from-the-niemen-to-moscow/`)

### D5 — „Die meisten durch Seuchen“ für Soldaten und Zivilisten gemeinsam
- **Fundort:** `content/scenarios/napoleon/film/film.json`, Szene 9, Satz 5 (Z. 108)
- **Text:** `"Geschätzt rund drei Millionen Soldaten und mindestens eine Million Zivilisten sind tot, die meisten durch Seuchen."`
- **Befund:** Die Größenordnung (~2,5–3,5 Mio. Soldaten und 1 Mio.+ Zivilisten) entspricht dem Forschungskonsens mit großen Unsicherheitsmargen. Während für das **Militär** Seuchen und Lazarettkrankheiten unstrittig deutlich mehr Todesopfer forderten als direkte Kampfhandlungen, sind die zivilen Todesursachen europaweit statistisch kaum sauber zwischen Seuchen, Blockadehunger, Flucht und Kriegsgewalt aufzuschlüsseln.
- **Quellen:**
  1. Fondation Napoléon — *The human cost of the Napoleonic wars* (`https://www.napoleon.org/en/history-of-the-two-empires/articles/the-human-cost-of-the-napoleonic-wars/`)
  2. Encyclopædia Britannica — *Napoleonic Wars* (`https://www.britannica.com/event/Napoleonic-Wars`)

### D6 — 13 vs. 14 Jahre des portugiesischen Hofes in Brasilien
- **Fundort:** `content/scenarios/napoleon/film/story.json`, `facts[4]` (Z. 89) vs. `content/scenarios/napoleon/sources.json`, `napoleon-25` (Z. 600)
- **Befund:** `story.json` nennt korrekt **13 Jahre** Regentschaft aus Brasilien (Ankunft in Rio de Janeiro im März 1808, Rückkehr Johanns VI. nach Lissabon im April 1821); `sources.json` gibt in der Britannica-Zusammenfassung dagegen „14-year court stay“ an (ab Abfahrt Ende November 1807 bis Ankunft in Lissabon im Juli 1821 sind es rund 13 Jahre und 7 Monate). Der Widerspruch zwischen Text und Quellenbeschreibung sollte bereinigt werden.
- **Quellen:**
  1. Encyclopædia Britannica — *John VI, king of Portugal* (`https://www.britannica.com/biography/John-VI-king-of-Portugal`)
  2. Royal Collection Trust — *History of Brazil* (`https://www.rct.uk/collection/1080445/history-of-brazil`)

### D7 — Pauschale Einstufung Neapels als „neutral“ im August 1805
- **Fundort:** `content/scenarios/napoleon/spec.json`, `regions.neapel` (Z. 70); `content/scenarios/napoleon/dossier.md` (Z. 29)
- **Befund:** Das Königreich Neapel war im Sommer 1805 formell nicht kriegführend, stand aber keineswegs frei von fremder Militärpräsenz: Seit 1803 hielt ein französisches Korps unter General Laurent de Gouvion Saint-Cyr apulische Häfen (Tarent, Brindisi, Otranto) besetzt. Erst der Neutralitätsvertrag vom 21. September 1805 führte zum französischen Abzug im Oktober, bevor Neapel (nach einem geheimen Abkommen vom 10. September) im November 1805 britisch-russische Truppen ins Land ließ.
- **Quellen:**
  1. Encyclopædia Britannica — *Third Coalition* (`https://www.britannica.com/topic/Third-Coalition`)
  2. Encyclopædia Britannica — *Napoleonic Wars* (`https://www.britannica.com/event/Napoleonic-Wars`)

### D8 — Datierungsdetail zum Geheimvertrag von Bogenhausen (24./25. August 1805)
- **Fundort:** `content/scenarios/napoleon/spec.json`, `regions.bayern` (Z. 76); `content/scenarios/napoleon/dossier.md` (Z. 54)
- **Befund:** Die Angabe „25. August 1805“ entspricht der offiziellen Urkundendatierung und ist üblich; nach dem Haus der Bayerischen Geschichte (`hdbg.de`) wurde der Vertrag tatsächlich am Abend des 24. August unterzeichnet und auf Wunsch Kurfürst Maximilians IV. Joseph um einen Tag auf den 25. August 1805 vordatiert.
- **Quellen:**
  1. Haus der Bayerischen Geschichte (`hdbg.de`) — Auswertungen zum Geheimvertrag von Bogenhausen (über `search_web` bestätigt)
  2. Encyclopædia Britannica — *Napoleonic Wars* (`https://www.britannica.com/event/Napoleonic-Wars`)

---

## 4. Kartenfehler (`Map mistakes` in `spec.json` und `direction.json`)

### K1 — Westfalen und neutrales Nordwestdeutschland als französisches Gebiet (`hannover`)
- **Fundort:** `content/scenarios/napoleon/spec.json`, `regions.hannover` (Z. 74: `lon: 9.6, lat: 52.7, points: [[8.3, 51.4]], holder: "fr"`)
- **Befund:** Der zweite Saatpunkt `[8.3, 51.4]` liegt im südlichen Westfalen (Raum Arnsberg/Paderborn), und die Notiz schlägt ausdrücklich „die noch neutralen Gebiete Nordwestdeutschlands“ der Region `hannover` (`fr`) zu. Im August 1805 gehörten weite Teile Westfalens (Münster, Paderborn, Mark, Minden, Ravensberg, Cleve) jedoch zu **Preußen (`pr`)**, während Oldenburg, Braunschweig, Hessen-Kassel und die Hansestädte Hamburg, Bremen und Lübeck **neutral** waren. Frankreich erhält dadurch auf der Startkarte Territorien preußischer und neutraler Reichsstände.
- **Quellen:**
  1. Encyclopædia Britannica — *Napoleonic Wars* (`https://www.britannica.com/event/Napoleonic-Wars`)
  2. German History in Documents and Images — *Declaration of Emperor Francis II (1806)* (`https://germanhistorydocs.org/en/the-holy-roman-empire-1648-1815/ghdi:document-5355`)

### K2 — Überdehnung der Region „Bayern und Schwaben“ bis Mainz und Hessen
- **Fundort:** `content/scenarios/napoleon/spec.json`, `regions.bayern` (Z. 76) und `borders` (Z. 123 `belgien - bayern`, „Mittelrhein bei Mainz“; Z. 140 `hannover - bayern`, „über Hessen und Main“)
- **Befund:** Durch diese Grenzen deckt die als „Bayern und Schwaben“ benannte Region auch ganz Franken, Hessen-Darmstadt, Nassau, Frankfurt und den rechten Mittelrhein bei Mainz ab; der Name beschreibt nur den südlichen Teil dieser großen Sammelregion zutreffend.
- **Quellen:**
  1. German History in Documents and Images — *Declaration of Emperor Francis II (1806)* (`https://germanhistorydocs.org/en/the-holy-roman-empire-1648-1815/ghdi:document-5355`)
  2. Encyclopædia Britannica — *Confederation of the Rhine* (`https://www.britannica.com/topic/Confederation-of-the-Rhine`)

### K3 — Schwedisch-Pommern (Stralsund) fehlt auf der Karte als schwedischer Besitz
- **Fundort:** `content/scenarios/napoleon/spec.json`, `regions.brandenburg` (Z. 78) und `features` (Z. 219–273)
- **Befund:** Die Notiz erwähnt korrekt, dass an der Küste die schwedische Festung Stralsund lag (Schwedisch-Pommern und Rügen gehörten 1805 zu Schweden). Im Gegensatz zu Gibraltar (`fort`) fehlt Stralsund jedoch in `features`, und das Gebiet ist optisch vollständig der preußischen Region `brandenburg` zugeordnet.
- **Quellen:**
  1. Encyclopædia Britannica — *Treaties of Tilsit* (`https://www.britannica.com/topic/Treaties-of-Tilsit`)
  2. Encyclopædia Britannica — *Treaty of Kiel* (`https://www.britannica.com/event/Treaty-of-Kiel`)

### K4 — Vorzeitige Umfärbung Dänemarks (`neutral`) und Norwegens (`se`) bereits im Oktober 1813
- **Fundort:** `content/scenarios/napoleon/film/direction.json`, Szene 7, Schritt 3 (Leipzig, Oktober 1813, Z. 49)
- **Befund:** Die Zeile `[3, "neutral", [21, 23, 24, 27], [12.38, 51.34]]` und `[3, "se", [28], [10.75, 59.91]]` färben schon beim Satz über die Schlacht bei Leipzig (Oktober 1813) **Dänemark (27)** als neutral und **Norwegen (28)** als schwedisch ein. Historisch blieb Dänemark-Norwegen nach Leipzig weiter an Frankreichs Seite; erst nach dem schwedischen Feldzug gegen Holstein trat Dänemark Norwegen am **14. Januar 1814 im Frieden von Kiel** an Schweden ab (und auch Bayern, Region 23, war seit dem Vertrag von Ried vom 8. Oktober 1813 aktiver Kriegsgegner Frankreichs, nicht neutral).
- **Quellen:**
  1. Encyclopædia Britannica — *Treaty of Kiel* (`https://www.britannica.com/event/Treaty-of-Kiel`)
  2. Encyclopædia Britannica — *Battle of Leipzig* (`https://www.britannica.com/event/Battle-of-Leipzig`)

### K5 — Fehlende Grenze zwischen Westgalizien (`galizien`) und `litauen` (1805)
- **Fundort:** `content/scenarios/napoleon/spec.json`, `borders` (Z. 167–169)
- **Befund:** Das seit 1795 habsburgische Westgalizien reichte am Bug bis in den Raum Brest-Litowsk und grenzte 1805 im Nordosten nicht nur an Südpreußen (`suedpreussen`) und die Ukraine (`ukraine`), sondern auch an das russische Gouvernement Grodno (`litauen`).
- **Quellen:**
  1. Encyclopædia Britannica — *Duchy of Warsaw* (`https://www.britannica.com/place/Duchy-of-Warsaw`)
  2. Encyclopædia Britannica — *Treaty of Schönbrunn* (`https://www.britannica.com/event/Treaty-of-Schonbrunn`)

### K6 — Zusammenfassung von Kirchenstaat und Königreich Etrurien unter `neutral`
- **Fundort:** `content/scenarios/napoleon/spec.json`, `regions.kirchenstaat` (Z. 69)
- **Befund:** Der Kirchenstaat war im Sommer 1805 tatsächlich neutral, das benachbarte Königreich Etrurien (Toskana, 1801 von Napoleon für die bourbonische Nebenlinie von Parma geschaffen) fungierte faktisch jedoch bereits als französischer Klientelstaat (1807 von Frankreich annektiert). Die Gleichsetzung beider Territorien als „unabhängig/neutral“ ist eine kartenbedingte Vereinfachung.
- **Quellen:**
  1. Encyclopædia Britannica — *Napoleonic Wars* (`https://www.britannica.com/event/Napoleonic-Wars`)
  2. Encyclopædia Britannica — *Treaty of Lunéville* (`https://www.britannica.com/event/Treaty-of-Luneville`)

---

## 5. Bestätigtes (`Confirmed`)

Die folgende Übersicht bündelt alle unabhängig geprüften und bestätigten Hauptaussagen aus `film.json`, `story.json`, `spec.json` und `dossier.md` (mit mindestens je zwei direkt geprüften URLs):

1. **Vorgeschichte 1795–1804 (Belgien/Linkes Rheinufer, Lunéville 1801, Act of Union 1801, Reichsdeputationshauptschluss 1803, Amiens 1802 & Bruch Mai 1803 um Malta):** Bestätigt.
   - `https://www.britannica.com/event/Treaty-of-Luneville`
   - `https://www.napoleon.org/en/history-of-the-two-empires/articles/the-peace-of-amiens-1802/`
   - `https://www.napoleon-series.org/research/government/c_amiens1.html`
2. **Besetzung Hannovers (1803), Batavische Republik (Juni 1803), Spanien im Krieg ab Dez. 1804 (Kap Santa Maria 5. Okt. 1804):** Bestätigt (Ergänzungen für Hannovers & Bataviens Kriegeintritt über `search_web` auch an CUP/Brill/EUR und für Kap Santa Maria an RMG bestätigt).
   - `https://www.britannica.com/event/Napoleonic-Wars`
   - `https://www.britannica.com/topic/Third-Coalition`
3. **Kaisertum Frankreich (Mai/2. Dez. 1804), Kaisertum Österreich (11. Aug. 1804), Königreich Italien (Mai 1805) & Annexion Genuas (Juni 1805), Korsika vs. Sardinien, Schweizer Mediationsakte (1803) & Grenzbesetzung 1805 (Wattenwyl):** Bestätigt.
   - `https://www.habsburger.net/de/kapitel/franz-i-und-das-kaisertum-oesterreich`
   - `https://www.britannica.com/event/Napoleonic-Wars`
4. **Dritte Koalition (St. Petersburg 11. April 1805; Beitritt Österreichs 9. August 1805), Ulm (17.–20. Okt. 1805), Trafalgar (21. Okt. 1805: 27 britische vs. 33 französisch-spanische Schiffe, Nelsons Tod), Austerlitz (2. Dez. 1805) und Preßburg (26. Dez. 1805; Abtretung Venetiens und Dalmatiens seit 1797):** Bestätigt.
   - `https://www.britannica.com/event/Battle-of-Ulm`
   - `https://www.rmg.co.uk/stories/topics/battle-of-trafalgar`
   - `https://www.britannica.com/event/Battle-of-Trafalgar`
   - `https://www.napoleon.org/en/history-of-the-two-empires/close-ups/a-close-up-on-the-epoch-making-battle-of-austerlitz/`
   - `https://www.britannica.com/event/Battle-of-Austerlitz`
   - `https://www.napoleon-series.org/research/government/c_pressburg1.html`
   - `https://www.britannica.com/topic/Treaty-of-Pressburg`
5. **Rheinbund (12. Juli 1806), Niederlegung der Reichskrone (6. Aug. 1806), Jena und Auerstedt (14. Okt. 1806), Berliner Dekret (21. Nov. 1806) & Tilsit (7./9. Juli 1807; Gründung des Herzogtums Warschau aus Preußisch-Polen):** Bestätigt.
   - `https://germanhistorydocs.org/en/the-holy-roman-empire-1648-1815/ghdi:document-5355`
   - `https://germanhistorydocs.org/de/das-heilige-roemische-reich-1648-1815/ghdi:document-5355`
   - `https://www.britannica.com/event/Battle-of-Jena`
   - `https://www.napoleon.org/en/history-of-the-two-empires/articles/the-berlin-decree-of-november-21-1806/`
   - `https://www.britannica.com/topic/Treaties-of-Tilsit`
   - `https://www.napoleon-series.org/research/government/diplomatic/c_tilsit.html`
   - `https://www.britannica.com/place/Duchy-of-Warsaw`
6. **Neapel/Kalabrien & Sizilien (1806–1808), Kopenhagen (Sept. 1807) & Kieler Friede (14. Jan. 1814), Finnland (1808–1809, Borgå März 1809, Fredrikshamn 17. Sept. 1809), Bernadotte (1810/1813):** Bestätigt.
   - `https://www.nam.ac.uk/explore/copenhagen-expedition`
   - `https://www.britannica.com/event/Treaty-of-Kiel`
   - `https://www.britannica.com/topic/Treaty-of-Hamina`
   - `https://commons.wikimedia.org/wiki/File:Porvoon_valtiop%C3%A4iv%C3%A4t_1809_by_Emanuel_Thelning.jpg`
7. **Portugal (Invasion Nov. 1807, Flucht nach Rio de Janeiro, Torres Vedras 1810), Spanien (Bailén Juli 1808, Moore bei La Coruña 1809, Vitoria 21. Juni 1813), Gewalt gegen Zivilisten in Badajoz (April 1812) und San Sebastián (1813):** Bestätigt.
   - `https://www.nam.ac.uk/explore/peninsular-war`
   - `https://www.britannica.com/event/Peninsular-War`
   - `https://www.britannica.com/biography/John-VI-king-of-Portugal`
   - `https://www.napoleon.org/en/history-of-the-two-empires/articles/bleeding-ulcer-the-commencement-and-long-term-consequences-of-guerilla-warfare-in-iberia/`
8. **Krieg von 1809 (Aspern 21./22. Mai, Wagram 5./6. Juli, Schönbrunn 14. Okt., Tirol/Andreas Hofer), Annexion des Kirchenstaats & Verhaftung Pius' VII. (Mai/Juli 1809), Holland (1810), Serbien & Friede von Bukarest (28. Mai 1812, Bessarabien an Russland):** Bestätigt.
   - `https://www.habsburger.net/de/kapitel/der-sieger-von-aspern`
   - `https://www.napoleon-series.org/research/government/c_vienna1.html`
   - `https://www.britannica.com/event/Treaty-of-Schonbrunn`
   - `https://www.britannica.com/event/Treaty-of-Bucharest-1812`
9. **Russlandfeldzug 1812 (Sommerverluste vor dem Winter, Borodino 7. Sept. 1812 mit über 70 000 Opfern, Brand Moskaus, Rückzug über Beresina und Wilna), Leipzig (16.–19. Okt. 1813), Fleckfieber in Mainz (1813/14), Paris & Elba (1814), Hundert Tage (Wiener Ächtung 13. März 1815), Waterloo (18. Juni 1815), *Bellerophon* & St. Helena (1815):** Bestätigt.
   - `https://www.napoleon.org/en/history-of-the-two-empires/timelines/napoleons-russian-campaign-from-the-niemen-to-moscow/`
   - `https://www.britannica.com/event/Battle-of-Borodino`
   - `https://www.dhm.de/lemo/rueckblick/voelkerschlacht-bei-leipzig`
   - `https://www.britannica.com/event/Battle-of-Leipzig`
   - `https://www.napoleon-series.org/research/government/c_1815declaration1.html`
   - `https://www.nam.ac.uk/explore/battle-waterloo`
   - `https://www.britannica.com/event/Battle-of-Waterloo`
   - `https://www.rmg.co.uk/stories/blog/bellerophon-napoleon-plymouth-sound`
   - `https://www.dhm.de/lemo/kapitel/vormaerz-und-revolution/wiener-kongress/schlacht-bei-waterloo.html`
10. **Wiener Kongressakte (9. Juni 1815), Zweiter Pariser Friede (20. Nov. 1815, Grenzen von 1790), *Code civil* (1804, Rechtsstellung verheirateter Frauen), Judenemanzipation / *Décret infâme* (17. März 1808) / Preußisches Edikt (11. März 1812) / Art. 16 Bundesakte (8. Juni 1815) sowie Sklaverei und Sklavenhandel (1794, 1802, Guadeloupe/Delgrès, *Slave Trade Act* 1807, Wiener Erklärung 8. Feb. 1815):** Bestätigt.
    - `https://fr.wikisource.org/wiki/Trait%C3%A9_de_Vienne_(1815)`
    - `https://www.dhm.de/lemo/kapitel/vormaerz-und-revolution/wiener-kongress.html`
    - `https://www.britannica.com/event/Congress-of-Vienna`
    - `https://fr.wikisource.org/wiki/Code_civil_des_Fran%C3%A7ais_1804`
    - `https://www.britannica.com/topic/Napoleonic-Code`
    - `https://www.napoleon.org/en/history-of-the-two-empires/articles/a-close-up-on-the-great-sanhedrin-jews-during-the-empire/`
    - `https://www.verfassungen.de/preussen/juden12.htm`
    - `https://germanhistorydocs.org/en/from-vormaerz-to-prussian-dominance-1815-1866/ghdi:document-233`
    - `https://www.parliament.uk/about/living-heritage/transformingsociety/tradeindustry/slavetrade/`
    - `https://www.britannica.com/topic/Slave-Trade-Act`

---

## 6. Fehlende Perspektiven (`Missing perspectives`)

### M1 — Osmanisches Reich, Ägypten und der Konflikt von 1806–1809
- **Befund:** Das Osmanische Reich erscheint in `film.json`, `story.json` und `spec.json` fast nur als passiver neutraler Rand bzw. Verlierer Bessarabiens 1812. Es fehlen die Reformen und der Sturz Sultan Selims III. (*Nizam-ı Cedid*, Janitscharen-Revolte 1807/08), der britisch-osmanische Krieg 1807–1809 (britische Dardanellen-Operation und gescheiterte Alexandria-Expedition gegen Muhammad Ali in Ägypten 1807) sowie die gewaltsame osmanische Niederschlagung des Ersten Serbischen Aufstands 1813.
- **Quellen:**
  1. Encyclopædia Britannica — *Ottoman Empire: The era of the French Revolution* (`https://www.britannica.com/place/Ottoman-Empire/The-era-of-the-French-Revolution`)
  2. Encyclopædia Britannica — *Selim III* (`https://www.britannica.com/biography/Selim-III`)

### M2 — Globale Dimension: Britisch-Amerikanischer Krieg (1812–1815) und Kolonialkriege in Asien/Südamerika
- **Befund:** Während Haiti/Guadeloupe und Brasilien sachgerecht eingeordnet werden, fehlen die unmittelbaren globalen Folgen von Kontinentalsperre und britischem Gegenembargo (*Orders in Council*): der **Britisch-Amerikanische Krieg von 1812–1815** (samt Seekrieg, Zwangsrekrutierung und Indigenen-Bündnissen in Nordamerika) sowie britische Eroberungen im Indischen Ozean und Südostasien (Mauritius/Île de France 1810, Java 1811) und am Río de la Plata (1806/07).
- **Quellen:**
  1. Encyclopædia Britannica — *War of 1812* (`https://www.britannica.com/event/War-of-1812`)
  2. Encyclopædia Britannica — *Continental System* (`https://www.britannica.com/event/Continental-System`)

### M3 — Polnische Perspektive zwischen Hoffnungen, Zwangsaushebungen und Teilung
- **Befund:** Polen erscheint vorwiegend als Verfügungsmasse („Südpreußen“, „Herzogtum Warschau“, „Kongresspolen“). Die Perspektive der polnischen Gesellschaft — die Verfassung von 1807 (formale Aufhebung der Erbuntertänigkeit bei Fortbestand gutsherrlicher Eigentumsrechte), die hohen polnischen Truppenopfer für Napoleon (auch in Spanien und 1812) und die Enttäuschung der Unabhängigkeitshoffnungen 1815 — fehlt.
- **Quellen:**
  1. Encyclopædia Britannica — *Duchy of Warsaw* (`https://www.britannica.com/place/Duchy-of-Warsaw`)
  2. Encyclopædia Britannica — *Congress of Vienna* (`https://www.britannica.com/event/Congress-of-Vienna`)

### M4 — Norwegische Unabhängigkeitsbewegung und Verfassung von Eidsvoll (1814)
- **Befund:** `dossier.md` und `spec.json` stellen die Abtretung Norwegens an Schweden im Kieler Frieden (14. Januar 1814) wie einen glatten Besitzwechsel dar. Der norwegische Widerstand dagegen — Unabhängigkeitserklärung, Verfassung von Eidsvoll (Mai 1814) und schwedisch-norwegischer Krieg bis zur Konvention von Moss — bleibt unerwähnt.
- **Quellen:**
  1. Encyclopædia Britannica — *Treaty of Kiel* (`https://www.britannica.com/event/Treaty-of-Kiel`)
  2. Encyclopædia Britannica — *Napoleonic Wars* (`https://www.britannica.com/event/Napoleonic-Wars`)

### M5 — Zivilbevölkerung in Russland/Mitteleuropa, Konskriptionswiderstand und Wirtschaftskrise
- **Befund:** Neben Spanien, Kalabrien, Tirol und Mainz bleiben die Belastungen der ländlichen Zivilbevölkerung in Russland 1812 (verbrannte Erde, Verlust von Lebensgrundlagen, Zwangsmilizen/*Opoltschenije*), die weit verbreitete Desertion und Wehrpflichtverweigerung in Frankreich, Italien, den Niederlanden und Rheinbundstaaten sowie die durch Blockade und Kriegssteuern ausgelösten sozialen Krisen in Europa (z. B. Arbeiterunruhen/Luddismus in Großbritannien) unterbelichtet.
- **Quellen:**
  1. Encyclopædia Britannica — *French invasion of Russia* (`https://www.britannica.com/event/French-invasion-of-Russia`)
  2. Encyclopædia Britannica — *Continental System* (`https://www.britannica.com/event/Continental-System`)

### M6 — Aktive Rollen von Frauen und Rückschritte beim Scheidungs- und Familienrecht
- **Befund:** Der Text benennt treffend die Vormundschaftsregelung des *Code civil* über verheiratete Frauen, erwähnt aber weder den Rückschritt gegenüber den revolutionären Ehe- und Scheidungsrechten von 1792 noch die aktiven Rollen von Frauen in Krieg, Widerstand und Versorgung (z. B. bei der Verteidigung Saragossas — in `pictures.md` durch Goya abgebildet, im Text aber ungenannt — sowie als Marketenderinnen und in Hilfsvereinen).
- **Quellen:**
  1. Wikisource — *Code civil des Français (1804)* (`https://fr.wikisource.org/wiki/Code_civil_des_Fran%C3%A7ais_1804`)
  2. Encyclopædia Britannica — *Napoleonic Code* (`https://www.britannica.com/topic/Napoleonic-Code`)

### M7 — Napoleons Sklavenhandels-Verbot vom März 1815 und Fortdauer des illegalen Handels
- **Befund:** `film.json` und `dossier.md` betonen den Wiener Kongress-Beschluss vom 8. Februar 1815 gegen den Sklavenhandel, erwähnen aber nicht, dass diese Erklärung ohne Durchsetzungsfrist blieb, und ebenso wenig, dass Napoleon selbst während der Hundert Tage am **29. März 1815** per Dekret den französischen Sklavenhandel verbot (ohne die Sklaverei selbst aufzuheben), während der illegale atlantische Sklavenhandel in französischen, spanischen und portugiesischen Gebieten noch lange weiterging.
- **Quellen:**
  1. Fondation Napoléon — *Why Did Napoleon Bring Back Slavery?* (`https://www.napoleon.org/en/history-of-the-two-empires/articles/bullet-point-9-why-did-napoleon-bring-back-slavery/`)
  2. Wikisource — *Acte du Congrès de Vienne (9 juin 1815)* (`https://fr.wikisource.org/wiki/Trait%C3%A9_de_Vienne_(1815)`)
