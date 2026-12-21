# Check A: Unabhängige Fakten- und Quellenprüfung (`xuanzang`)

Geprüft wurden `content/scenarios/xuanzang/film/film.json`, `content/scenarios/xuanzang/film/story.json`, `content/scenarios/xuanzang/film/direction.json`, `content/scenarios/xuanzang/spec.json`, `content/scenarios/xuanzang/journey.json`, `content/scenarios/xuanzang/dossier.md`, `content/scenarios/xuanzang/sources.json` sowie die zugehörigen Belege in `web/static/story/quellen.md`. Alle angegebenen URLs und die historischen Sachverhalte wurden unabhängig im Web nachgeschlagen (Stand 2026-12-16).

---

## 1. Fehler (Errors) — mit deutschen Ersatztexten ähnlicher Länge

### 1.1 Falscher Name des Abtes von Liangzhou: „Huijing“ statt **Huiwei**
- **Fundort:** `content/scenarios/xuanzang/journey.json`, Station `n=3` (`liangzhou`, `happened`).
- **Behauptung im Text:** *„Als der Präfekt seine Rückkehr nach Chang'an anordnete, verhalf ihm der Abt Huijing mit zwei Schülern zur nächtlichen Weiterreise.“*
- **Befund:** In Huilis Biografie (*Da Tang Daci'en Si Sanzang Fashi Zhuan*, Buch I) heißt der leitende Mönch von Liangzhou, der Xuanzangs Flucht heimlich durch seine beiden Schüler Huilin und Daozheng organisierte, **Huiwei** (惠威 / 慧威; bei Beal: *Hwui-wei*), nicht „Huijing“.
- **Belege:**
  - Huili/Yancong, *The Life of Hiuen-Tsiang*, Buch I (Archive.org): https://archive.org/details/lifeofhiuentsian030569mbp
  - Chinesischer Volltext *Da Tang Daci'en Si Sanzang Fashi Zhuan* (Buch I, Wikisource): https://zh.wikisource.org/wiki/%E5%A4%A7%E5%94%90%E5%A4%A7%E6%85%88%E6%81%A9%E5%AF%BA%E4%B8%89%E8%97%8F%E6%B3%95%E5%B8%AB%E5%82%B3/%E5%8D%B7%E4%B8%80
- **Ersatztext (Deutsch, ähnliche Länge):**
  `„Als der Präfekt seine Rückkehr nach Chang'an anordnete, verhalf ihm der Meister Huiwei mit zwei Schülern zur nächtlichen Weiterreise.“`

### 1.2 Aufenthaltsdauer in Nalanda: „rund fünf Jahre“ statt **rund zwei Jahre**
- **Fundort:** `content/scenarios/xuanzang/film/story.json` (`facts`, Eintrag 4); `content/scenarios/xuanzang/spec.json` (`regions.nalanda.note`); `content/scenarios/xuanzang/dossier.md` (Phase 5); `content/scenarios/xuanzang/sources.json` (`c17`).
- **Behauptung im Text:** *„An der Klosteruniversität Nalanda in Ostindien verbrachte Xuanzang in zwei Aufenthalten zusammen rund fünf Jahre.“* (`dossier.md` nennt im selben Satz `(637–638 und Ende 641–642)` und schreibt dennoch `insgesamt rund fünf Jahre`).
- **Befund:** Rechnerisch wie quellenkritisch unhaltbar. Nach Huilis Biografie (*Ci'en Zhuan*, Bücher III–IV) und der chronologischen Analyse in Thomas Watters / Vincent Smith blieb Xuanzang beim ersten Aufenthalt in Nalanda **fünfzehn Monate** (637–638; so auch in `journey.json` `n=24`) und beim zweiten Aufenthalt von Ende 641 bis Spätherbst 642 knapp ein Jahr (`journey.json` `n=41`) — zusammen also rund **zwei bis zweieinhalb Jahre**. Angaben von „fünf Jahren“ in Teilen der Sekundärliteratur vermengen dies mit seiner gesamten Zeit in Ost- bzw. Zentralindien oder folgen einer überholten Chronologie.
- **Belege:**
  - Huili, *The Life of Hiuen-Tsiang*, Bücher III–IV: https://archive.org/details/lifeofhiuentsian030569mbp
  - Thomas Watters (mit Vincent A. Smith), *On Yuan Chwang's Travels in India*, Band II (Chronologie): https://archive.org/details/india.history.resource.88860
- **Ersatztext (Deutsch, ähnliche Länge):**
  - `story.json`: `„An der Klosteruniversität Nalanda in Ostindien verbrachte Xuanzang in zwei Aufenthalten zusammen rund zwei Jahre.“`
  - `spec.json` (`regions.nalanda.note`): `„An der Klosteruniversität Nalanda in Magadha studierte und lehrte Xuanzang in zwei Aufenthalten insgesamt gut zwei Jahre lang Yogacara-Philosophie, Logik und Sanskrit unter Abt Silabhadra.“`
  - `dossier.md` (Phase 5): `„...und verbrachte in zwei Aufenthalten (637–638 und Ende 641–642) insgesamt gut zwei Jahre an der Klosteruniversität Nalanda unter Abt Silabhadra [1][20][21][25].“`

### 1.3 „Bis an die Südspitze Indiens“ für Kanchipuram
- **Fundort:** `content/scenarios/xuanzang/film/story.json` (`briefing.facts`, Eintrag 2); `content/scenarios/xuanzang/film/film.json` (Szene 6, Titel).
- **Behauptung im Text:** *„bis an die Südspitze Indiens“* (`story.json`) bzw. *„An die Südspitze und durch den Dekkan“* (`film.json`).
- **Befund:** Kanchipuram (`12,83° N, 79,70° O`, im nördlichen Tamil Nadu bei Chennai) liegt in **Südindien**, aber mehr als 500 Kilometer nördlich der tatsächlichen Südspitze Indiens (Kap Komorin / Kanyakumari bei `8,08° N`). Zwar beschreibt das *Da Tang Xiyu Ji* weiter südlich gelegene Gegenden (Malakuta), doch nach Huilis Biografie brach Xuanzang bereits von Kanchipuram nach Nordwesten auf, und auch Karte und Reiseroute enden im Süden in Kanchipuram.
- **Belege:**
  - Encyclopædia Britannica, *Kancheepuram*: https://www.britannica.com/place/Kancheepuram
  - Thomas Watters, *On Yuan Chwang's Travels in India*, Band II (Dravida/Kanchipuram): https://archive.org/details/india.history.resource.88860
- **Ersatztext (Deutsch, ähnliche Länge):**
  - `story.json`: `„Sechzehn Jahre lang zieht er durch Oasen, Gebirge und über hundert Staaten bis nach Südindien.“`
  - `film.json` (Szene 6, Titel): `„Nach Südindien und durch den Dekkan“`

### 1.4 Beginn der offiziellen Tang–Harsha-Gesandtschaften erst „ab 643“
- **Fundort:** `content/scenarios/xuanzang/film/story.json` (`facts`, Eintrag 8); `content/scenarios/xuanzang/dossier.md` (Abschnitt „Wie die Reise endete und welche Folgen sie hatte“); `content/scenarios/xuanzang/sources.json` (`c28`).
- **Behauptung im Text:** *„Xuanzangs Begegnung mit Kaiser Harsha löste ab 643 offizielle Gesandtschaften zwischen dem Tang-Hof und Nordindien aus.“*
- **Befund:** Nach den Tang-Annalen (*Xin Tangshu*) und Tansen Sen (2001) sandte Kaiser Harshavardhana bereits **641** eine erste offizielle Gesandtschaft an Kaiser Taizong — also zwei Jahre *vor* seinem Zusammentreffen mit Xuanzang Anfang 643 —, die Taizong noch **641** mit der Mission unter **Liang Huaijing** erwiderte, bevor 643 die Gesandtschaft unter Li Yibiao und Wang Xuance folgte. Xuanzangs Ruf in Indien mag den Kontakt angeregt haben, doch löste nicht erst das Treffen von 643 den Gesandtschaftsverkehr ab 643 aus.
- **Belege:**
  - Tansen Sen, *In Search of Longevity and Good Karma: Chinese Diplomatic Missions to Middle India in the Seventh Century*, *Journal of World History* 12.1 (2001): https://doi.org/10.1353/jwh.2001.0025
  - Encyclopædia Britannica, *Harsha*: https://www.britannica.com/biography/Harsha-Indian-emperor
- **Ersatztext (Deutsch, ähnliche Länge):**
  - `story.json`: `„Zur Zeit von Xuanzangs Reise begannen ab 641 auch offizielle Gesandtschaften zwischen Kaiser Harsha und dem Tang-Hof.“`
  - `dossier.md`: `„Zugleich begann parallel zu seinem Indienaufenthalt ab 641 der diplomatische Gesandtschaftsverkehr zwischen Kaiser Harsha und dem Tang-Hof (641 unter Liang Huaijing, ab 643 unter Li Yibiao und Wang Xuance) [26].“`

### 1.5 Rückgabe der Khotan-Lasttiere schon in Loulan vor der letzten Wüstenstrecke
- **Fundort:** `content/scenarios/xuanzang/journey.json`, Station `n=55` (`loulan`, `happened`).
- **Behauptung im Text:** *„Dort [in Nafupo/Loulan] gab er die aus Khotan geliehenen Lasttiere ohne Bezahlung zurück und durchquerte die letzte Wüstenstrecke zum Jadetor.“*
- **Befund:** In Huilis Biografie (*Ci'en Zhuan*, Buch V) zog Xuanzang über Nafupo (altes Loulan) weiter, **erreichte chinesisches Grenzgebiet** (`達於自境`), erhielt dort Reit- und Packtiere der Tang-Behörden (`得鞍乘已`) und schickte *erst dann* die Begleiter und Lasttiere aus Khotan zurück (die einen kaiserlichen Lohn ablehnten). Ohne Lasttiere hätte die Bücherkarawane die letzte Wüstenstrecke nach Dunhuang kaum bewältigen können.
- **Belege:**
  - Huili, *The Life of Hiuen-Tsiang*, Buch V: https://archive.org/details/lifeofhiuentsian030569mbp
  - Xuanzang/Bianji, *Si-Yu-Ki*, Band 2, Buch XII: https://en.wikisource.org/wiki/Index:Si-yu-ki,_Buddhist_Records_of_the_Western_World_Vol_2.djvu
- **Ersatztext (Deutsch, ähnliche Länge):**
  `„Von dort durchquerte er die letzte Wüstenstrecke bis an die Tang-Grenze, erhielt dort neue Reittiere und sandte die Khotan-Tiere zurück; die Begleiter lehnten jeden Lohn ab.“`

### 1.6 Verwechslung von Gefährten- und Tierverlusten am Ling Shan sowie Fehlzuschreibung an Beal
- **Fundort:** `content/scenarios/xuanzang/spec.json` (`regions.aksu.note`), `content/scenarios/xuanzang/journey.json` (`n=10`), `content/scenarios/xuanzang/dossier.md` (Phase 2 und Gewalt-Abschnitt), `content/scenarios/xuanzang/sources.json` (`c07`).
- **Behauptung im Text:** *„bei dem rund drei bis vier Zehntel seiner Begleiter und Lasttiere erfroren“* (`spec.json`) bzw. Verweis in `sources.json` `c07`, Samuel Beals Übersetzung nenne „three or four out of every ten companions and beasts“.
- **Befund:** Im chinesischen Original (*Ci'en Zhuan*, Buch II: `徒侣之中萎冻死者，十有三四，牛马逾甚`) kamen **drei bis vier Zehntel der menschlichen Gefährten** um, während die Verluste unter den Rindern und Pferden **noch höher** lagen. Zudem druckt Samuel Beals englische Übersetzung von 1911 hier abweichend *„twelve or fourteen of the company“* (ein Übersetzungsfehler Beals gegenüber dem chinesischen `十有三四`), sodass `sources.json` `c07` Beal fälschlich zitiert.
- **Belege:**
  - Huili/Yancong, *A Biography of the Tripitaka Master*, übers. Li Rongxi (BDK America): https://www.bdkamerica.org/product/a-biography-of-the-tripitaka-master-of-the-great-cien-monastery/
  - Samuel Beal, *The Life of Hiuen-Tsiang* (1911, abweichender Text S. 48): https://archive.org/details/lifeofhiuentsian030569mbp
- **Ersatztext (Deutsch, ähnliche Länge):**
  - `spec.json` (`regions.aksu.note`): `„Von der Oase Aksu brach Xuanzang 630 zum siebentägigen Marsch über den vereisten Pass Ling Shan auf, bei dem drei bis vier Zehntel seiner Begleiter und noch mehr Lasttiere erfroren.“`
  - `journey.json` (`n=10`): `„...wo binnen sieben Tagen drei bis vier Zehntel der Gefährten und noch mehr Lasttiere erfroren oder verhungerten.“`

---

## 2. Erfundene, tote oder fehlerhafte Quellen (Invented, Dead, or Mismatched Sources)

1. **Tote / verschobene URL beim Metropolitan Museum of Art:**
   - `https://www.metmuseum.org/toah/hd/sira/hd_sira.htm` (zitiert in `dossier.md` Nr. 39 und `sources.json` `c33`) existiert nicht mehr / liefert keinen Treffer mehr auf `metmuseum.org`.
   - Aktive Alternativen beim Metropolitan Museum of Art: https://www.metmuseum.org/toah/hd/buai/hd_buai.htm (*Buddhism on the Silk Routes*) und https://www.metmuseum.org/toah/hd/budd/hd_budd.htm (*Buddhism and Buddhist Art*).

2. **Falscher Band unter Watters' Internet-Archive-Link:**
   - `https://archive.org/details/cu31924071132769` enthält ausschließlich **Band 1 (1904)** von Thomas Watters, *On Yuan Chwang's Travels in India*. Sowohl `dossier.md` (Nr. 5: „1904–1905“) als auch `sources.json` (`c20`, `c23`, `c25`, `c26`) verlinken diese URL fälschlich als **Band 2 (1905)** (für Odra, Kalinga, Kosala, Konkanapura, Valabhi, Gurjara, Ujjayini, Sindhu, Multan).
   - Verifizierte Links für Band 2: https://archive.org/details/india.history.resource.88860 und https://archive.org/details/dli.csl.6237.

3. **Unkanonische bzw. überholte URL-Pfade bei *Encyclopædia Iranica* und *Encyclopædia Britannica*:**
   - `https://www.iranicaonline.org/articles/bamian-town-in-central-afghanistan/bamian-ii-history-and-monuments/` (`dossier.md` Nr. 14, `sources.json` `c10`, `quellen.md`): kanonischer Artikelpfad ist https://www.iranicaonline.org/articles/bamian-ii-history-and-monuments (daneben UNESCO #208: https://whc.unesco.org/en/list/208/).
   - `https://www.iranicaonline.org/articles/khotan-parent/khotan-ii-history-in-the-pre-islamic-period/` (`dossier.md` Nr. 36, `sources.json` `c31`, `quellen.md`): kanonischer Artikelpfad ist https://www.iranicaonline.org/articles/khotan-ii-history-in-the-pre-islamic-period (daneben Britannica: https://www.britannica.com/place/Hotan).
   - `https://www.iranicaonline.org/articles/gandhara-op-gandara` (`dossier.md` Nr. 34, `sources.json` `c29`, `quellen.md`): der Eintrag unter https://www.iranicaonline.org/articles/gandhara behandelt primär das achämenidische Gandāra und belegt nicht speziell den späten Indusübergang Udabhandapura/Hund (für Udabhandapura greifen stattdessen Watters Band I https://archive.org/details/cu31924071132769 und Huili Buch V https://archive.org/details/lifeofhiuentsian030569mbp).
   - `https://www.britannica.com/topic/Great-Wild-Goose-Pagoda` (`dossier.md` Nr. 37, `sources.json` `c32`, `c36`, `quellen.md`): Britannica führt die Pagode unter https://www.britannica.com/place/Great-Wild-Goose-Pagoda (verknüpft mit UNESCO #1442: https://whc.unesco.org/en/list/1442/).

4. **Falsche Inhaltsangabe zu Samuel Beal (`sources.json` `c07`):**
   - Siehe Punkt 1.6: Beals Text (`https://archive.org/details/lifeofhiuentsian030569mbp`) nennt „twelve or fourteen of the company“, nicht „three or four out of every ten“.

---

## 3. Zweifelhaftes und wissenschaftlich Umstrittenes (Doubtful / Disputed)

1. **Bedel-Pass vs. Muzart-Pass (`Ling Shan`):**
   - Alle Texte (`film.json`, `spec.json`, `journey.json`, `dossier.md`) legen Xuanzangs *Ling Shan* widerspruchslos auf den **Bedel-Pass** fest. In der historischen Geografie wird jedoch seit dem 19. Jahrhundert zwischen dem **Bedel-Pass** (Watters, Grenard, Stein; heutige Mehrheitsmeinung) und dem **Muzart-Pass** (ältere Reisende und Teile der chinesischen Literatur) diskutiert. Im Abschnitt „Was unter Historikern umstritten ist“ (`dossier.md`) fehlt diese Debatte.
   - Belege: Thomas Watters, *On Yuan Chwang's Travels in India*, Band I (https://archive.org/details/cu31924071132769); Silk Road / Tian-Shan-Kontext bei Britannica *Aksu* (https://www.britannica.com/place/Aksu) und UNESCO #1442 (https://whc.unesco.org/en/list/1442/).

2. **Persönlicher Besuch in den Höhlen von Ajanta (`film.json` Szene 6, `journey.json` `n=30`, `spec.json`):**
   - In *Da Tang Xiyu Ji* (Buch XI, *Mo-ho-la-ch'a*) beschreibt Xuanzang ein in den Fels gehauenes Kloster des Arhat Ācāra (*O-che-lo*) an der Ostgrenze Maharashtras mit herausgearbeiteten Szenen aus dem Leben Buddhas (`彫鏤石壁`, von Beal frei mit *„painted“* und *„cut out“* wiedergegeben) und steinernen Elefanten vor dem Tor. Die Gleichsetzung mit Ajanta ist verbreitet, aber **ob Xuanzang die Höhlen selbst besuchte oder nur nach Hörensagen beschrieb, ist in der Forschung umstritten** und wird von vielen Historikern und Kunsthistorikern bezweifelt. Auch dies fehlt in den Streitfragen des Dossiers (`journey.json` setzt immerhin `certain: "likely"`).
   - Belege: Xuanzang/Bianji, *Si-Yu-Ki*, Band 2, Buch XI (https://en.wikisource.org/wiki/Index:Si-yu-ki,_Buddhist_Records_of_the_Western_World_Vol_2.djvu); Thomas Watters, *On Yuan Chwang's Travels in India*, Band II (https://archive.org/details/india.history.resource.88860); UNESCO #242 *Ajanta Caves* (https://whc.unesco.org/en/list/242/).

3. **Geburtsjahr Xuanzangs (`602` vs. `600` vs. `596`):**
   - `dossier.md` (Zeile 7) und `journey.json` (Zeile 5) nennen ohne Hinweis `602–664`. Während `602` (nach Mingxiang) heute meist bevorzugt wird, stützen andere frühe Quellen `600` (Daoxuan) oder `596` (auch `ChinaKnowledge.de` führt `596–664`).
   - Belege: *Internet Encyclopedia of Philosophy* (`c. 602–664`: https://iep.utm.edu/xuanzang/); *ChinaKnowledge.de* (`596–664`: https://www.chinaknowledge.de/Literature/Historiography/datangxiyuji.html).

4. **Verlust von „fünfzig Handschriften“ bei Udabhandapura (`film.json` Szene 9, `story.json`):**
   - `story.json` und `film.json` sprechen von „fünfzig Handschriften“. In Huilis Biografie (*Ci'en Zhuan*, Buch V; Beal, *Life*) ist von fünfzig Handschriftenexemplaren/-ladungen (samt seltenen Blumensamen) die Rede, für die er rund fünfzig Tage lang Ersatz in Uddiyana und Kaschmir kopieren ließ; wie alle wundersam gerahmten Reiseepisoden beruht dies allein auf Huili.
   - Belege: Huili, *The Life of Hiuen-Tsiang*, Buch V (https://archive.org/details/lifeofhiuentsian030569mbp); *A Biography of the Tripitaka Master*, BDK America (https://www.bdkamerica.org/product/a-biography-of-the-tripitaka-master-of-the-great-cien-monastery/).

5. **König von Süd-Kosala (`journey.json` `n=26`):**
   - `journey.json` nennt ihn „einen buddhistischen König“; Xuanzang (*Da Tang Xiyu Ji*, Buch X) und Huili (Buch IV) schreiben wörtlich, er sei ein **Kshatriya-König, der den Buddhismus hoch verehrte** (`王，剎帝利也。崇敬佛法`), was historisch der brahmanisch-synkretistischen Förderung durch die Panduvamshi-Herrscher von Sirpur (z. B. Mahashivagupta Balarjuna) besser entspricht.
   - Belege: Xuanzang/Bianji, *Si-Yu-Ki*, Band 2, Buch X (https://en.wikisource.org/wiki/Index:Si-yu-ki,_Buddhist_Records_of_the_Western_World_Vol_2.djvu); Watters, *On Yuan Chwang's Travels*, Band II (https://archive.org/details/india.history.resource.88860).

6. **Allein auf Huili beruhende Episoden:**
   - Der Steckbrief-Vorfall bei Li Chang und die Pfeile an den Yumen-Wachtürmen, der dreitägige Hungerstreik in Gaochang, der Sturm gegen die Durga-Flusspiraten vor Prayaga, der Überfall bei Sakala sowie der Brand und das Attentat bei Harshas Lehrgespräch in Kanyakubja samt Verbannung von 500 Brahmanen sind ausschließlich in Huilis hagiografisch geprägter Biografie (mit teils wundersamer Deutung) überliefert.
   - Belege: Huili, *The Life of Hiuen-Tsiang* (https://archive.org/details/lifeofhiuentsian030569mbp); *World History Encyclopedia*, Harsha (https://www.worldhistory.org/Harsha/).

---

## 4. Bestätigte Kernpunkte (Confirmed)

Alle übrigen großen Stationen, Daten, Zahlen und Ereignisse sind durch mindestens zwei unabhängige Quellen bestätigt:

- **Aufbruch Herbst 629 gegen das Tang-Ausreiseverbot, Qinzhou (mit Xiaoda), Lanzhou, Liangzhou, Suzhou, Guazhou (Shi Pantuo, Li Chang), Moheyan-Wüste (4 Nächte/5 Tage ohne Wasser), Hami:** bestätigt durch Huili (*Life*, Buch I: https://archive.org/details/lifeofhiuentsian030569mbp), Étienne de La Vaissière (2010: https://doi.org/10.2143/JA.298.1.2055070), Britannica (*Xuanzang*: https://www.britannica.com/biography/Xuanzang) und UNESCO #1442 (https://whc.unesco.org/en/list/1442/).
- **Gaochang (Qu Wentai, 4 Novizen, 25 Diener, 30 Pferde, 24 Briefe; Tang-Annexion 640), Yanqi, Kucha (~60 Tage, Mokshagupta), Aksu:** bestätigt durch Huili (Buch I–II: https://archive.org/details/lifeofhiuentsian030569mbp), *Si-Yu-Ki* (Band 1: https://en.wikisource.org/wiki/Index:Si-yu-ki,_Buddhist_Records_of_the_Western_World_Vol_1.djvu) und Britannica (*Gaochang*: https://www.britannica.com/place/Gaochang, *Kucha*: https://www.britannica.com/place/Kucha).
- **Suyab (Tong Yabghu Qaghan), Chach, Samarkand (Zoroastrismus, Fackelangriff, Prügelstrafe und Ausweisung nach Xuanzangs Fürsprache), Kunduz (Vergiftung Tardu Shads 630), Balch (Nava Vihara, Prajnakara), Bamiyan (zwei Kolossalbuddhas):** bestätigt durch Huili (Buch II: https://archive.org/details/lifeofhiuentsian030569mbp), *Si-Yu-Ki* (Band 1: https://en.wikisource.org/wiki/Index:Si-yu-ki,_Buddhist_Records_of_the_Western_World_Vol_1.djvu) und *Encyclopædia Iranica* (*Samarqand i*: https://www.iranicaonline.org/articles/samarqand-i-history-and-archaeology, *Buddhism i*: https://www.iranicaonline.org/articles/buddhism-i-in-pre-islamic-times, *Bāmīān ii*: https://www.iranicaonline.org/articles/bamian-ii-history-and-monuments).
- **Gandhara/Taxila (Ruinen nach Mihirakula), Kaschmir/Pravarapura (2 Jahre bei Sanghayasas, 20 Schreiber), Jalandhar (4 Monate), Mathura, Matipura (4,5 Monate beim 90-jährigen Mitrasena):** bestätigt durch *Si-Yu-Ki* (Band 1: https://en.wikisource.org/wiki/Index:Si-yu-ki,_Buddhist_Records_of_the_Western_World_Vol_1.djvu), Watters (Band I: https://archive.org/details/cu31924071132769), *Iranica* (*Hephthalites*: https://www.iranicaonline.org/articles/hephthalites) und UNESCO #139 (https://whc.unesco.org/en/list/139/).
- **Kanyakubja (Harsha, Viryasena), Prayaga, Lumbini (gespaltene Ashoka-Säule), Bodh Gaya, Nalanda (Silabhadra, Yogacara), Sasanka-Kontroverse, Tamralipti (Sturmwarnung), Dhanakataka (Subhuti und Surya), Kanchipuram (300 geflohene Mönche aus Sri Lanka), Banavasi/Konkanapura (umstritten), Pulakeshin II., Valabhi, Bhinmal (20-jähriger Kshatriya-König), Ujjayini, Alor/Sindhu, Multan (Sonnentempel):** bestätigt durch *Si-Yu-Ki* (Band 2: https://en.wikisource.org/wiki/Index:Si-yu-ki,_Buddhist_Records_of_the_Western_World_Vol_2.djvu), Watters (Band II: https://archive.org/details/india.history.resource.88860), UNESCO (#666 Lumbini: https://whc.unesco.org/en/list/666/, #1502 Nalanda: https://whc.unesco.org/en/list/1502/), Banglapedia (*Shashanka*: https://en.banglapedia.org/index.php/Shashanka) und Britannica (*Pulakeshin II*: https://www.britannica.com/biography/Pulakeshin-II).
- **Kamarupa/Pragjyotishapura (Bhaskaravarman, Drohung gegen Nalanda, Flussflotte nach Kajangala), Disputation von Kanyakubja (18 Tage), Almosenfest von Prayaga (75 Tage), Wakhan/Khandud, Pamir/Tashkurgan (Ertrinken des Elefanten), Kaschgar, Khotan (7–8 Monate), Niya, Nafupo/Loulan, Rückkehr nach Chang'an im Februar 645 (1. Mondmonat) mit 657 Werken in 520 Behältern auf 20 Pferden, *Da Tang Xiyu Ji* (646), Übersetzung von 75 Werken in 1335 Faszikeln bis 664, Große Wildganspagode (652), späterer Ming-Roman *Xiyouji*:** bestätigt durch Huili (Bücher V–VI: https://archive.org/details/lifeofhiuentsian030569mbp), *ChinaKnowledge.de* (*Da-Tang xiyu ji*: https://www.chinaknowledge.de/Literature/Historiography/datangxiyuji.html, *Xiyouji*: https://www.chinaknowledge.de/Literature/Novels/xiyouji.html), IEP (*Xuanzang*: https://iep.utm.edu/xuanzang/) und Britannica (*Great Wild Goose Pagoda*: https://www.britannica.com/place/Great-Wild-Goose-Pagoda).

---

## 5. Kartenfehler (Map Mistakes in `spec.json`, `direction.json`, `journey.json`)

1. **Ausreiseroute 629 durch Dunhuang (`direction.json`, Szene 1, Sätze 3–4):**
   - `direction.json` zieht die rote Linie im Herbst 629 direkt in die Oasenstadt **Dunhuang** (`[94.66, 40.14]`) und erst von dort zu den Yumen-Wachtürmen (`[93.89, 40.35]`). Historisch umging Xuanzang Dunhuang 629 von Guazhou (Suoyang, ~`96,2° O, 40,25° N`) aus nördlich über den Grenzfluss direkt zu den fünf Wachtürmen; erst auf der Rückkehr im Winter 644/645 betrat er Dunhuang (Shazhou). (`film.json` sagt vorsichtig *„bis nahe Dunhuang“*, die gezeichnete Linie stimmt damit nicht ganz überein.)
   - Belege: Huili, Buch I (https://archive.org/details/lifeofhiuentsian030569mbp); UNESCO #1442 (Suoyang/Guazhou: https://whc.unesco.org/en/list/1442/).

2. **Südindien-Fläche und „Südspitze“ (`spec.json`, `regions.kanchipuram.points`, `film.json` Szene 6):**
   - `spec.json` erweitert das Gebiet `kanchipuram` (`[79.70, 12.83]`) nach Süden um `[78.00, 10.80]` (Raum Tiruchirappalli/Madurai). Damit wird optisch suggeriert, Xuanzang sei bis tief in den Süden Tamil Nadus („an die Südspitze“) gezogen, obwohl Kanchipuram im Norden Tamil Nadus sein südlichster verbürgter Punkt war.
   - Belege: Britannica (*Kancheepuram*: https://www.britannica.com/place/Kancheepuram); Watters Band II (https://archive.org/details/india.history.resource.88860).

3. **Direkte Routenlinie nach Ajanta (`direction.json`, Szene 6, Satz 3; `spec.json`):**
   - `direction.json` führt den Weg von Banavasi über `[75.2, 17.6]` unmittelbar nach Ajanta (`[75.70, 20.55]`) als feste Reisestation, obwohl ein persönlicher Besuch dort unsicher ist. Zudem liegt der `points`-Stützpunkt `[73.85, 18.52]` (bei Pune) fast 300 km südwestlich im Konkan/Westdekkan.
   - Belege: *Si-Yu-Ki* Band 2, Buch XI (https://en.wikisource.org/wiki/Index:Si-yu-ki,_Buddhist_Records_of_the_Western_World_Vol_2.djvu); UNESCO #242 (https://whc.unesco.org/en/list/242/).

4. **Stationsname „Loulan“ auf den Koordinaten von Charklik/Nafupo (`spec.json`, `film.json` Szene 9):**
   - `loulan` steht bei `[88.17, 39.02]` (Charklik/Ruoqiang = *Nafupo*). Das historische Kroraina/Loulan am Nordwestufer des Lop Nor lag über 200 km nordöstlich (`~40,5° N, 89,9° O`) und war im 7. Jahrhundert bereits verlassen. Nur `journey.json` (`n=55`) erklärt `Loulan (Nafupo / Charklik)`, während `film.json` und `spec.json` schlicht „Loulan“ schreiben.
   - Belege: *Si-Yu-Ki* Band 2, Buch XII (https://en.wikisource.org/wiki/Index:Si-yu-ki,_Buddhist_Records_of_the_Western_World_Vol_2.djvu); Marc Aurel Stein, *Ancient Khotan* (https://archive.org/details/ancientkhotan1stei).

5. **Gezeichnete Flussläufe von Indus und Ganges (`spec.json`, `features`):**
   - Der `Indus` beginnt bei `[75.2, 34.7]` unmittelbar nordöstlich von Srinagar/Kaschmir statt weiter nördlich durch Ladakh/Baltistan (`~35,3°–35,8° N` bei Skardu/Gilgit).
   - Der `Ganges` zeigt ab `[87.8, 24.8]` nur den östlichen Hauptarm (Padma), nicht den westlichen Bhagirathi–Hooghly-Arm, an dem der Seehafen Tamralipti (`[87.85, 22.32]`) lag.
   - Belege: Banglapedia (*Tamralipti*: https://en.banglapedia.org/index.php/Tamralipti); Encyclopædia Iranica (*Gandhāra*: https://www.iranicaonline.org/articles/gandhara).

6. **„army“-Pfeil auf der Gangesfahrt nach Kanyakubja (`direction.json`, Szene 8, Satz 1):**
   - Obwohl das Szenario ausdrücklich „kein Krieg“ ist, zeichnet `direction.json` in Szene 8, Satz 1 einen `"army"`-Pfeil für Bhaskaravarmans Flotte von Pragjyotishapura nach Kanyakubja (entsprechend Huilis Angabe einer großen Heeres- und Schiffsflotte); im Spielkontext kann das irreführend wie ein Kriegszug wirken.
   - Belege: Huili, Buch V (https://archive.org/details/lifeofhiuentsian030569mbp); Britannica (*Kamarupa*: https://www.britannica.com/place/Kamarupa).

---

## 6. Fehlende Perspektiven (Missing Perspectives)

1. **Keine nicht-buddhistischen Gegenstimmen im Film/Story-Kern:**
   - Die Darstellung folgt fast durchweg der buddhistisch-hagiografischen Sicht Huilis und Xuanzangs. Während `dossier.md` dies bei König Sasanka von Gauda und der Disputation von Kanyakubja ausdrücklich problematisiert, übernimmt `film.json` etwa die Verbannung von fünfhundert Brahmanen in Kanyakubja oder den Konflikt mit Zoroastriern in Samarkand ohne Gegenstimme; zoroastrische, brahmanische oder jainistische Perspektiven kommen nicht zu Wort (in Samarkand und Nordindien sind sie aus zeitgenössischen indischen/iranischen Quellen kaum direkt überliefert, aber archäologisch und epigrafisch fassbar).
   - Belege: Banglapedia (*Shashanka*: https://en.banglapedia.org/index.php/Shashanka); *Encyclopædia Iranica* (*Samarqand i*: https://www.iranicaonline.org/articles/samarqand-i-history-and-archaeology).

2. **Namenlose Diener, Träger und fehlende Frauen:**
   - Die zwanzig bis fünfundzwanzig Diener/Träger aus Gaochang (`手力二十五人`), von denen drei bis vier Zehntel am vereisten Pass starben, sowie die zahllosen ungenannten Treiber, Fährleute und Schreiber bleiben völlig anonym; ihr sozialer Status (bezahlt, dienstverpflichtet oder unfrei) wird nicht thematisiert. Ebenso tritt in allen fünf Dateien keine einzige historische Frau auf — selbst nicht Harshas Schwester **Rajyashri**, die laut Huili beim Almosenfest von Prayaga eine zentrale Rolle spielte.
   - Belege: Huili, Buch I und Buch V (https://archive.org/details/lifeofhiuentsian030569mbp); *World History Encyclopedia*, Harsha (https://www.worldhistory.org/Harsha/).

3. **Strategisch-politisches Interesse des Tang-Hofes:**
   - `film.json` und `story.json` erzählen die Rückkehr von 645 vor allem als religiös-gelehrte Übersetzungstat. Dass Kaiser Taizong den Pilger nicht nur begnadigte, sondern ihn gerade wegen der zentralasiatischen Aufklärung (vor/während der Tang-Feldzüge gegen Gaochang 640, Yanqi 644 und Kucha 648) in den Staatsdienst ziehen wollte und das *Da Tang Xiyu Ji* als kaiserliches Informationswerk über die Westlande in Auftrag gab, erscheint nur im Dossier, nicht in Film oder Story.
   - Belege: *ChinaKnowledge.de*, *Da-Tang xiyu ji* (https://www.chinaknowledge.de/Literature/Historiography/datangxiyuji.html); Tansen Sen (2001, https://doi.org/10.1353/jwh.2001.0025).

4. **Eigeninteresse der zentralasiatischen Oasenstaaten:**
   - Reiche wie Yanqi, Gaochang (das 640 vom Tang-Heer unterworfen wurde) oder das Westtürkische Kaganat (dessen Herrscher Tong Yabghu Ende 630 ermordet wurde) erscheinen überwiegend als Durchgangsstationen; die kurze Erwähnung von Yanqis Feindschaft gegen Gaochang erklärt kaum die reale Furcht kleinerer Oasen vor Gaochangs und Tang-Chinas Machtpolitik.
   - Belege: Britannica (*Gaochang*: https://www.britannica.com/place/Gaochang); La Vaissière (2010: https://doi.org/10.2143/JA.298.1.2055070).
