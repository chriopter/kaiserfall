# Unabhängige Prüfung A: `europa1939` (Der Zweite Weltkrieg in Europa, 1939–1945)

Geprüfte Dateien: `content/scenarios/europa1939/film/film.json`, `content/scenarios/europa1939/film/story.json`, `content/scenarios/europa1939/film/direction.json`, `content/scenarios/europa1939/spec.json`, `content/scenarios/europa1939/dossier.md`, `content/scenarios/europa1939/sources.json` (Hinweis: `content/scenarios/europa1939/journey.*` liegt in diesem Arbeitsstand nicht vor).

Kurzbefund: Die historische Gesamtdarstellung ist inhaltlich überwiegend präzise, nüchtern und frei von Verherrlichung oder NS-Symbolik; die Wahl des Startdatums **1. September 1939** gegenüber Sommer 1940 ist sowohl kartographisch-spielerisch als auch historisch plausibel begründet. Dem stehen jedoch **gravierende Mängel im Quellennachweis** (19 tote, erfundene oder falsch zugeordnete URLs in `sources.json` und `dossier.md`), **einzelne sachliche und chronologische Fehler** in `film.json`, `story.json` und `dossier.md`, **Kartierungs- und Animationsunschärfen** in `spec.json` und `direction.json` sowie **mehrere fehlende Perspektiven** gegenüber.

---

## 1. Fehler (`errors`)

### E1 · `film.json`, Szene 2, Satz 2: Katyn als „Lager“ bezeichnet
- **Stelle:** `content/scenarios/europa1939/film/film.json`, Szene 2 (`Überfall auf Polen und Teilung im Osten`), Satz 2.
- **Originaltext (156 Zeichen):**
  > Am 17. September rückt die Rote Armee in Ostpolen ein. Im Frühjahr 1940 ermordet der sowjetische Geheimdienst in Katyn und anderen Lagern rund 22 000 Polen.
- **Befund:** Katyn (ein Waldgebiet westlich von Smolensk) war **kein Lager**, sondern eine Erschießungs- und Begräbnisstätte für polnische Kriegsgefangene aus dem Lager **Koselsk**. Weitere Gefangene aus den Lagern **Starobelsk** und **Ostaschkow** wurden in Charkiw/Pjatychatky bzw. Kalinin (Twer)/Mednoje sowie in Gefängnissen in der Westukraine und Westbelarus ermordet. `dossier.md` (Abschnitt *Verbrechen auf sowjetischer Seite*) formuliert korrekt *„im Wald von Katyn und an weiteren Orten“*; `film.json` und `direction.json` (`"camp"`, `"katyn"`) vermengen Lager und Hinrichtungsort.
- **Deutscher Ersatzvorschlag (160 Zeichen):**
  > Am 17. September rückt die Rote Armee in Ostpolen ein. Im Frühjahr 1940 ermordet der sowjetische Geheimdienst im Wald von Katyn und anderen Orten rund 22 000 Polen.
- **Geprüfte Quellen:**
  - https://www.bpb.de/kurz-knapp/hintergrund-aktuell/203716/vor-85-jahren-verbrechen-von-katyn/
  - https://www.britannica.com/event/Katyn-Massacre
  - https://encyclopedia.ushmm.org/content/en/article/katyn

### E2 · `film.json`, Szene 5, Datumsangabe sowie Satz 1 und Satz 3: Zeitrahmen, Todesursachen in Leningrad und räumliche Zuordnung Transnistriens
- **Stelle:** `content/scenarios/europa1939/film/film.json`, Szene 5 (`Vernichtungskrieg im Osten`), Feld `date` sowie Satz 1 und Satz 3.
- **Originaltext:**
  - `date`: `"Mai 1941 bis Sommer 1942"`
  - Satz 1 (150 Zeichen): `Im 872 Tage eingeschlossenen Leningrad verhungern über eine Million Menschen. Von 5,7 Millionen gefangenen Rotarmisten sterben mehr als drei Millionen in deutschen Lagern.`
  - Satz 3 (156 Zeichen): `Allein in Babyn Jar bei Kiew morden sie in zwei Tagen 33 771 Menschen, Rumänien Hunderttausende in Transnistrien, und Millionen Zivilisten werden zur Zwangsarbeit verschleppt.`
- **Befund:**
  1. Das Szenendatum `"Mai 1941 bis Sommer 1942"` widerspricht dem Inhalt der Sätze: Die **872-tägige Blockade Leningrads** endete erst am **27. Januar 1944**, das Massensterben der 5,7 Mio. sowjetischen Kriegsgefangenen reichte bis 1945, die Massenerschießungen von rund zwei Millionen Juden durch Einsatzgruppen, Polizei, SS, Wehrmacht und lokale Helfer erstreckten sich bis **1943/1944**, ebenso die Zwangsarbeiterverschleppungen.
  2. In Leningrad starben über eine Million Menschen an **Hunger, Kälte, Seuchen und Beschuss** zusammen (Hunger und Kälte machten rund 95–97 % aus, Beschuss einen kleinen Teil; `dossier.md` formuliert korrekt *„an Hunger, Kälte und Beschuss“*).
  3. Die Gesamtzahl von „Hunderttausenden“ (280 000 bis 380 000) jüdischen Opfern rumänischer Verbrechen entfällt auf **Bessarabien, die Nordbukowina und Transnistrien zusammen** (in Transnistrien allein starben rund 90 000–100 000+ von 150 000–185 000 Deportierten plus Zehntausende einheimische ukrainische Jüdinnen und Juden). Die Formulierung *„Hunderttausende in Transnistrien“* verkürzt dies ungenau.
- **Deutscher Ersatzvorschlag:**
  - `date`: `"Mai 1941 bis 1944"`
  - Satz 1 (164 Zeichen): `Im 872 Tage eingeschlossenen Leningrad sterben über eine Million Menschen an Hunger und Kälte. Von 5,7 Millionen Gefangenen kommen über drei Millionen in Lagern um.`
  - Satz 3 (161 Zeichen): `Allein in Babyn Jar bei Kiew morden sie in zwei Tagen 33 771 Menschen, Rumänien Hunderttausende bis nach Transnistrien; Millionen werden zur Zwangsarbeit verschleppt.`
- **Geprüfte Quellen:**
  - https://www.bpb.de/themen/deutschlandarchiv/500057/leningrad-niemand-ist-vergessen/
  - https://encyclopedia.ushmm.org/content/en/article/siege-of-leningrad
  - https://encyclopedia.ushmm.org/content/en/article/transnistria-governorate
  - https://www.yadvashem.org/articles/general/transnistria-the-death-trap.html
  - https://www.dhm.de/lemo/kapitel/der-zweite-weltkrieg/voelkermord/sowjetische-kriegsgefangene.html

### E3 · `film.json`, Szene 6, Datumsangabe: Zeitraum „Herbst 1939 bis Herbst 1942“ widerspricht Gesamt-Opferzahlen bis 1944/45
- **Stelle:** `content/scenarios/europa1939/film/film.json`, Szene 6 (`Der Mord an den europäischen Juden`), Feld `date`.
- **Originaltext (31 Zeichen):** `"Herbst 1939 bis Herbst 1942"`
- **Befund:** Die Szene nennt Gesamtzahlen des Vernichtungssystems weit über Herbst 1942 hinaus: Belzec, Sobibor und Treblinka operierten bis Herbst 1943 (rund 1,7 Millionen Ermordete), die Massenvernichtung in Auschwitz-Birkenau lief bis Ende 1944 (mindestens 1,1 Millionen Tote), die Deportationen aus den Niederlanden (rund 107 000) dauerten von Juli 1942 bis September 1944 und jene aus Frankreich bis August 1944.
- **Deutscher Ersatzvorschlag (23 Zeichen):** `"Herbst 1939 bis 1944"` (oder `"Herbst 1939 bis 1945"`, 23 Zeichen)
- **Geprüfte Quellen:**
  - https://encyclopedia.ushmm.org/content/en/article/operation-reinhard-einsatz-reinhard
  - https://encyclopedia.ushmm.org/content/en/article/the-netherlands
  - https://encyclopedia.ushmm.org/content/en/article/france
  - https://www.auschwitz.org/en/history/numeral-data-of-victims/

### E4 · `story.json`, `facts[7]`: Azoren-Abkommen im Oktober 1943 direkt zwischen Portugal und Großbritannien
- **Stelle:** `content/scenarios/europa1939/film/story.json`, `facts` (Eintrag 8, Zeile 92).
- **Originaltext (189 Zeichen):**
  > Das neutrale Portugal überließ Großbritannien und den USA im Oktober 1943 Luftstützpunkte auf den Azoren, was die Überwachung deutscher U-Boote im Mittelatlantik entscheidend erleichterte.
- **Befund:** Das am 17. August 1943 vereinbarte und am 8./12. Oktober 1943 unter Berufung auf das englisch-portugiesische Bündnis von 1373 vollzogene Abkommen übertrug Stützpunktrechte auf Terceira (Lajes) zunächst an **Großbritannien**; die USA erhielten Zugang mittelbar im Rahmen der alliierten Kooperation sowie über spätere bilaterale Abmachungen (u. a. Santa Maria 1944). Die pauschale Gleichsetzung für Oktober 1943 ist unscharf.
- **Deutscher Ersatzvorschlag (184 Zeichen):**
  > Das neutrale Portugal überließ Großbritannien im Oktober 1943 Stützpunkte auf den Azoren (später auch den USA), was die Überwachung deutscher U-Boote im Mittelatlantik erleichterte.
- **Geprüfte Quellen:**
  - https://www.britannica.com/place/Azores
  - https://www.nationalww2museum.org/war/topics/atlantic-theater

### E5 · `film.json`, Szene 4, Satz 3: Einmarschdatum Finnlands und Rumäniens am 22. Juni 1941 verdichtet
- **Stelle:** `content/scenarios/europa1939/film/film.json`, Szene 4 (`Vom Balkan bis vor Moskau`), Satz 3.
- **Originaltext (176 Zeichen):**
  > Am 22. Juni 1941 bricht Hitler den Pakt und fällt mit fast 3,3 Millionen deutschen Soldaten sowie finnischen, rumänischen und weiteren Verbündeten in die Sowjetunion ein.
- **Befund:** Am 22. Juni 1941 begann der deutsche Überfall; Finnland trat erst nach sowjetischen Luftangriffen am **25. Juni 1941** in den Krieg ein, und Rumänien eröffnete seine Großoffensive über den Pruth Anfang Juli 1941 (Ungarn am 27. Juni 1941). Der Satz liest sich so, als hätten finnische Verbände bereits am 22. Juni mitangegriffen. (In `dossier.md` wird dies im Gesamtzusammenhang durch das Präsens/Summarisieren zwar weniger missverständlich, in `film.json` jedoch an das konkrete Datum *22. Juni 1941* gebunden.)
- **Deutscher Ersatzvorschlag (174 Zeichen):**
  > Am 22. Juni 1941 bricht Hitler den Pakt und überfällt mit über drei Millionen deutschen Soldaten — bald unterstützt von Rumänien, Finnland und weiteren Staaten — die Sowjetunion.
- **Geprüfte Quellen:**
  - https://encyclopedia.ushmm.org/content/en/article/invasion-of-the-soviet-union-june-1941
  - https://www.bpb.de/kurz-knapp/hintergrund-aktuell/335359/22-juni-1941-ueberfall-auf-die-sowjetunion/
  - https://www.bpb.de/themen/europa/riss-durch-europa/554904/finnland/

---

## 2. Erfundene, tote oder falsch zugeordnete Quellen (`invented or dead sources`)

Bei der unabhängigen Öffnung und Einzelprüfung der URLs aus `sources.json` und `dossier.md` zeigten sich **19 schwerwiegende Quellenfehler** (tote/erfundene Pfade sowie reale URLs, die auf völlig andere Dokumente verweisen als angegeben).

### A. Tote oder erfundene URLs (nicht existent / 404 / unauffindbar)
1. **`https://www.yadvashem.org/odot_pdf/excel/bank%20reports/1939.pdf`** (`sources.json` `c03_anschluss_austria_1938`; `dossier.md` [21] als *Estimated Jewish Losses in the Holocaust*)
   - Befund: Nicht indexierter/toter Pfad; liefert kein Dokument zu jüdischen Bevölkerungszahlen 1938/1939.
   - Geprüfte Belege zur Sache: https://encyclopedia.ushmm.org/content/en/article/anschluss-1 · https://www.dhm.de/lemo/kapitel/ns-regime/aussenpolitik/anschluss-oesterreich-1938.html
2. **`https://www.yadvashem.org/holocaust/about/fatestudio/theresienstadt.html`** (`sources.json` `c41_theresienstadt_ghetto_1941`; `dossier.md` [22])
   - Befund: Toter Pfad (`fatestudio` statt `fate-of-jews`).
   - Geprüfte Ersatz-URLs: https://www.yadvashem.org/holocaust/about/fate-of-jews/theresienstadt.html · https://encyclopedia.ushmm.org/content/en/article/theresienstadt-ghetto
3. **`https://www.iwm.org.uk/collections/item/object/1060035071`** (`sources.json` `c22_dunkirk_evacuation_1940`; `dossier.md` [19] als *Operation Dynamo – The Evacuation from Dunkirk*)
   - Befund: Erfundene bzw. auf `iwm.org.uk` nicht auffindbare Objekt-ID (0 Treffer).
   - Geprüfte Belege zur Sache: https://www.britannica.com/event/Dunkirk-evacuation · https://www.dhm.de/lemo/kapitel/zweiter-weltkrieg/kriegsverlauf/schlacht-um-frankreich-1940.html
4. **`https://avalon.law.yale.edu/20th_century/ns205.asp`** (`sources.json` `c13`; `dossier.md` [1] für Nichtangriffspakt 23. August 1939)
5. **`https://avalon.law.yale.edu/20th_century/ns206.asp`** (`sources.json` `c14`; `dossier.md` [2] für Geheimes Zusatzprotokoll 23. August 1939)
6. **`https://avalon.law.yale.edu/20th_century/ns203.asp`** (`sources.json` `c17`; `dossier.md` [18] für Grenz- und Freundschaftsvertrag 28. September 1939)
7. **`https://avalon.law.yale.edu/20th_century/bluebk19.asp`** (`sources.json` `c15`; `dossier.md` [3] für britisch-polnischer Beistandsvertrag 25. August 1939)
8. **`https://avalon.law.yale.edu/wwii/frgermarm.asp`** (`sources.json` `c23`; `dossier.md` [10] für Waffenstillstand von Compiègne 22. Juni 1940)
9. **`https://avalon.law.yale.edu/wwii/uksov1941.asp`** (`sources.json` `c34a`; `dossier.md` [18] für britisch-sowjetisches Abkommen 12. Juli 1941)
10. **`https://avalon.law.yale.edu/wwii/ger1945.asp`** (`dossier.md` [4] für Kapitulationsurkunde Reims 7. Mai 1945)
    - Befund zu 4–10: Alle sieben `avalon.law.yale.edu`-Dateipfade existieren in dieser Form nicht / sind tot (404). Die dort genannten Verträge und Protokolle selbst sind historisch unstrittig und liegen in gedruckten Editionen bzw. unter anderen gültigen Archiv-/Referenzseiten vor.
    - Geprüfte Belege zu den jeweiligen Vorgängen: https://www.britannica.com/event/German-Soviet-Nonaggression-Pact · https://encyclopedia.ushmm.org/content/en/article/german-soviet-pact · https://www.dhm.de/lemo/kapitel/zweiter-weltkrieg/kriegsverlauf/schlacht-um-frankreich-1940.html · https://avalon.law.yale.edu/wwii/surrender.asp · https://www.dhm.de/lemo/kapitel/zweiter-weltkrieg/kriegsverlauf/kriegsende-1945.html
11. **`https://avalon.law.yale.edu/20th_century/decade03.asp`** (`sources.json` `c34b`; `dossier.md` [4] als *Declaration by the United Nations, January 1, 1942*)
    - Befund: Verweist nur auf ein Verzeichnis bzw. eine nicht passende Datei, nicht auf den Vertragstext der Erklärung der Vereinten Nationen (auch die Variante `decad03.asp` löst nicht als aktiver Volltext auf).
    - Geprüfte Belege zur Sache: https://www.britannica.com/event/World-War-II · https://avalon.law.yale.edu/wwii/yalta.asp

### B. Reale URLs, die ein völlig anderes Thema behandeln oder die Behauptung nicht belegen
12. **`https://www.bpb.de/themen/wahlen/werner-patzelt/302685/hunger-als-kriegswaffe/`** (`sources.json` `c35_nazi_hunger_plan_1941`; `dossier.md` [24] als *zum NS-Hungerplan*)
    - Befund: **Falsch zugeordnet.** Es handelt sich um einen APuZ-Aufsatz von Alex de Waal und Bridget Conley (Januar 2020) über Hunger als Kriegswaffe in modernen Konflikten, insbesondere im **Jemen** — nicht um den nationalsozialistischen Hungerplan von 1941!
    - Geprüfte Ersatz-URLs: https://www.bpb.de/themen/nationalsozialismus-zweiter-weltkrieg/der-zweite-weltkrieg/199409/der-vernichtungskrieg-im-osten/ · https://www.dhm.de/lemo/kapitel/der-zweite-weltkrieg/kriegsverlauf/ueberfall-auf-die-sowjetunion-1941.html
13. **`https://www.bpb.de/themen/internal-security/kriminalitaet-strafrecht/268153/politische-strafjustiz-in-deutschland/`** (`sources.json` `c31_barbarossa_jurisdiction_decree_may_1941`; `dossier.md` [24] als *zum Kriegsgerichtsbarkeitserlass vom 13. Mai 1941*)
    - Befund: **Falsch zugeordnet.** Heribert Ostendorfs Beitrag behandelt die politische Justiz in der Weimarer Republik, die innere NS-Justiz (Sondergerichte, Volksgerichtshof) und die DDR-Justiz; der Barbarossa-Kriegsgerichtsbarkeitserlass vom 13. Mai 1941 ist darin nicht Thema.
    - Geprüfte Ersatz-URLs: https://www.1000dokumente.de/index.php?c=dokument_de&dokument=0093_kgs · https://www.bpb.de/themen/nationalsozialismus-zweiter-weltkrieg/der-zweite-weltkrieg/199409/der-vernichtungskrieg-im-osten/
14. **`https://www.bpb.de/themen/deutschlandarchiv/237976/vergessen-gegenwaertig/`** (`sources.json` `c37_soviet_prisoners_of_war_mortality`; `dossier.md` [24] als *sowjetische Kriegsgefangene*)
    - Befund: **Falsch zugeordnet.** Der Eintrag heißt *„Vergessen – Gegenwärtig. Die Leningrader Blockade: Lücken, Mythen und Politik der Erinnerung“* und handelt von der **Leningrader Blockade**, nicht von den 5,7 Millionen sowjetischen Kriegsgefangenen.
    - Geprüfte Ersatz-URLs: https://www.dhm.de/lemo/kapitel/der-zweite-weltkrieg/voelkermord/sowjetische-kriegsgefangene.html · https://encyclopedia.ushmm.org/content/en/article/nazi-persecution-of-soviet-prisoners-of-war
15. **`https://www.bpb.de/themen/zeitgeschichte/deutschland-archiv/555816/belarus-terra-incognita/`** (`sources.json` `c38_belarus_occupation_and_destroyed_villages`, `c72_operation_bagration_june_1944`; `dossier.md` [25] als *Vernichtungskrieg und zerstörte Dörfer*)
    - Befund: **Falsch zugeordnet.** Es handelt sich um eine Rede von Karl Schlögel vom Januar 2025 zur Verleihung des Werner-Schulz-Preises an Ina Rumiantseva über das heutige Belarus (2020er-Proteste, politische Gefangene unter Lukaschenka) — nicht um die 9 200 im Zweiten Weltkrieg zerstörten Dörfer oder die Operation Bagration.
    - Geprüfte Ersatz-URLs: https://www.dhm.de/lemo/kapitel/der-zweite-weltkrieg/voelkermord/ · https://www.britannica.com/event/Operation-Bagration
16. **`https://www.yadvashem.org/odot_pdf/Microsoft%20Word%20-%206304.pdf`** (`sources.json` `c45_chelmno_killing_center_december_1941`; `dossier.md` [22] als *Chelmno*)
    - Befund: **Falsch zugeordnet.** Dieses PDF enthält *Extract from Guidelines by Heydrich for Higher SS and Police Leaders in the Occupied Territories of the Soviet Union, July 2, 1941* — nicht einen Eintrag zum Vernichtungslager Chełmno/Kulmhof!
    - Geprüfte Ersatz-URLs: https://www.yadvashem.org/holocaust/about/final-solution/chelmno.html · https://encyclopedia.ushmm.org/content/en/article/chelmno-killing-center
17. **`https://www.1000dokumente.de/index.php?c=dokument_de&dokument=0088_kbe&object=introduction`** (`sources.json` `c32_commissar_order_june_1941`; `dossier.md` [5] als *Kommissarbefehl*)
    - Befund: **Defekter/kollidierender `.php`-Link.** Unter `index.php` führt `0088_kbe` zum **Radikalenerlass von 1972** (*Runderlass zur Beschäftigung von Radikalen im öffentlichen Dienst*); der Kommissarbefehl vom 6. Juni 1941 liegt unter `index.html` (analog führt `0025_pak` unter `.php` ohne `&object=introduction` zum Kabinettsrücktritt v. Schleicher 1933).
    - Geprüfte Ersatz-URLs: https://www.1000dokumente.de/index.html?c=dokument_de&dokument=0088_kbe&object=translation · https://encyclopedia.ushmm.org/content/en/article/commissar-order
18. **`https://www.iwm.org.uk/collections/item/object/205194293`** (`sources.json` `c25_battle_of_britain_1940`; `dossier.md` [19] als *The Battle of Britain*)
    - Befund: **Unzureichend / falsch beschrieben.** Das Objekt ist lediglich eine einzelne **Fotografie** von neun Hawker Hurricanes (*IWM C 1500*), kein Überblickstext zum Zeitraum Juli–Oktober 1940 oder zum Abbruch des Unternehmens Seelöwe.
    - Geprüfte Ersatz-URLs: https://www.dhm.de/lemo/kapitel/zweiter-weltkrieg/kriegsverlauf/luftschlacht-um-england-194041.html · https://www.britannica.com/event/World-War-II
19. **`https://www.bpb.de/themen/nationalsozialismus-zweiter-weltkrieg/zusammenbruch/47178/die-vertreibung-der-deutschen-aus-den-gebieten-jenseits-von-oder-und-neisse/`** (`sources.json` `c77_flight_and_expulsion_of_germans_1944_1948`; `dossier.md` [26])
    - Befund: **Inhaltlich falsch zusammengefasst.** Bernd Faulenbachs bpb-Text schreibt dort ausdrücklich *„ca. zwei Millionen – immerhin etwa ein Sechstel – ums Leben gekommen sind“* und diskutiert gerade **nicht** die in `sources.json` `c77` behauptete Revision auf 500 000–600 000 nachweisbare Todesfälle. (Die Revision selbst auf ca. 500 000–600 000 stammt aus Bundesarchiv-Auswertungen sowie Forschungen von Rüdiger Overmans und Ingo Haar; `dhm.de` erwähnt die Opferzahlen-Debatte allgemein.)
    - Geprüfte URLs: https://www.bpb.de/themen/nationalsozialismus-zweiter-weltkrieg/zusammenbruch/47178/die-vertreibung-der-deutschen-aus-den-gebieten-jenseits-von-oder-und-neisse/ · https://www.dhm.de/lemo/kapitel/nachkriegsjahre/flucht-und-vertreibung.html

---

## 3. Zweifelhafte oder differenzierungsbedürftige Aussagen (`doubtful`)

- **D1 · Österreichische Jüdinnen und Juden im März 1938 („rund 185 000“)** (`film.json` S1, `spec.json` `oesterreich.note`, `dossier.md` *Vorgeschichte*):
  USHMM nennt rund 185 000 (Mitglieder jüdischer Kultusgemeinden ~181 882 nach österreichischer Forschung), während nach den Nürnberger Rassegesetzen rund **201 000** Menschen in Österreich ab März 1938 als Jüdinnen und Juden verfolgt wurden. Da ein Beleg in `c03` tot ist (`1939.pdf`), sollte die Bezugsgröße (Glaubensjuden vs. NS-Rassendefinition) mindestens im Dossier präzisiert werden.
  - Geprüfte URLs: https://encyclopedia.ushmm.org/content/en/article/anschluss-1 · https://www.dhm.de/lemo/kapitel/ns-regime/aussenpolitik/anschluss-oesterreich-1938.html
- **D2 · Zahl der Italienischen Militärinternierten („600 000“ vs. „650 000“)** (`film.json` S7, `story.json` `facts[8]`, `spec.json` `norditalien.note`, `dossier.md` *Weitere NS-Massenverbrechen*):
  Das Dokumentationszentrum NS-Zwangsarbeit (in `sources.json` `c59` selbst zitiert!) beziffert die Zahl der entwaffneten und verschleppten italienischen Soldaten auf **rund 650 000**, während der bpb-Beitrag und der Spieltext „rund 600 000“ nennen. Die Angabe „rund 600 000“ liegt im Bereich der Schätzungen (600 000–650 000), doch das Zitat in `sources.json` `c59` gibt den Text von `ns-zwangsarbeit.de` ungenau wieder.
  - Geprüfte URLs: https://www.ns-zwangsarbeit.de/italienische-militaerinternierte/ · https://www.bpb.de/themen/zeitgeschichte/ns-taeter-italien/556094/8-september-1943-italiens-waffenstillstand-und-die-deutschen-kriegsverbrechen/
- **D3 · Deutsche Kriegstote („4,2 bis über 6,6 Millionen“)** (`dossier.md` *Wie er endete*, `sources.json` `c78`):
  Britannicas Zahl von 4,2 Millionen ist überholt bzw. eng gefasst; seit Rüdiger Overmans (*Deutsche militärische Verluste im Zweiten Weltkrieg*) gelten allein rund **5,3 Millionen** deutsche Militärangehörige (einschließlich Wehrmachtssoldaten aus Österreich und von außerhalb der Grenzen von 1937) als gefallen oder vermisst. Auch die Tabelle des National WWII Museum in `sources.json` `c78` (5,533 Mio. Militär, 6,6–8,8 Mio. gesamt/zivil je nach Abgrenzung) wird im Zitattext dort leicht vermengt.
  - Geprüfte URLs: https://www.britannica.com/topic/Casualties-of-World-War-II · https://www.nationalww2museum.org/students-teachers/student-resources/research-starters/research-starters-worldwide-deaths-world-war
- **D4 · Status Albaniens nach April 1939 („besetzt und annektiert“)** (`spec.json` `albanien.note`):
  Staatsrechtlich errichtete Italien am 12./16. April 1939 eine **Personalunion** unter König Viktor Emanuel III. (als König von Albanien) bzw. ein abhängiges Protektorat, keine förmliche Eingliederung als italienische Provinz – faktisch war es jedoch vollständige italienische Herrschaft. (Auch USHMM verwendet verkürzt „conquest and annexation“.)
  - Geprüfte URLs: https://encyclopedia.ushmm.org/content/en/article/axis-powers-in-world-war-ii · https://www.dhm.de/lemo/jahreschronik/1939
- **D5 · Kulmhof (Chełmno): Opferzahl und Kontext** (`dossier.md`, `spec.json` `westpolen.note`):
  Die Texte nennen keine einzelne Gesamtzahl für Kulmhof (gut, weil die Schätzungen auseinandergehen: USHMM nennt mindestens 152 000–172 000, Yad Vashem bis zu ~320 000).
  - Geprüfte URLs: https://encyclopedia.ushmm.org/content/en/article/chelmno-killing-center · https://www.yadvashem.org/holocaust/about/final-solution/chelmno.html
- **D6 · Zahl der Wehrmachtssoldaten bei Beginn von „Barbarossa“ („fast 3,3 Millionen“)** (`film.json` S4, `dossier.md` *Verlauf in Phasen 4*):
  In der Fachliteratur schwanken die Angaben für die rein deutschen Heeres-/Wehrmachtskräfte zu Beginn am 22. Juni 1941 zwischen **über drei Millionen** (ca. 3,05 Mio. Heer bzw. 3,2–3,3 Mio. einschließlich Luftwaffe/Reserven; gesamt mit Achsenverbündeten über 3,5 bis 3,8 Mio.). Die Zahl ist daher vertretbar, aber als Maximalwert knapp an der Obergrenze für deutsche Truppen.
  - Geprüfte URLs: https://www.bpb.de/kurz-knapp/hintergrund-aktuell/335359/22-juni-1941-ueberfall-auf-die-sowjetunion/ · https://encyclopedia.ushmm.org/content/en/article/invasion-of-the-soviet-union-june-1941

---

## 4. Bestätigte Aussagen (`confirmed`)

Nach unabhängiger Gegenprüfung vor Einsicht der angegebenen Quellen sind die zentralen historischen Aussagen in `film.json`, `story.json`, `spec.json` und `dossier.md` sachlich zutreffend (sofern nicht unter 1–3 beanstandet):

- **Vorgeschichte 1933–1939:** Frühe KZ-Gründungen Dachau (22. März 1933) und Buchenwald (Juli 1937); Einmarsch und „Anschluss“ Österreichs (12./13. März 1938) sowie KZ Mauthausen (Sommer/August 1938); Münchner Abkommen ohne Tschechoslowakei (29./30. September 1938); Zerschlagung der Rest-Tschechoslowakei mit abhängiger Slowakei (14. März 1939) und Protektorat Böhmen und Mähren (15. März 1939); Erpressung des Memellands (22. März 1939); italienische Besetzung Albaniens (ab 7. April 1939); britisches Weißbuch zu Palästina (Mai 1939, Begrenzung auf 75 000 jüdische Einwanderer in fünf Jahren); Stahlpakt (22. Mai 1939); britisch-ägyptischer Vertrag (26. August 1936) und Abkommen von Montreux (20. Juli 1936); Hitler-Stalin-Pakt samt geheimem Zusatzprotokoll (23. August 1939); britisch-polnischer Beistandsvertrag (25. August 1939).
  - Geprüfte URLs: https://www.dhm.de/lemo/kapitel/der-zweite-weltkrieg/voelkermord/kz-dachau.html · https://encyclopedia.ushmm.org/content/en/article/czechoslovakia · https://avalon.law.yale.edu/20th_century/brwh1939.asp · https://www.britannica.com/event/German-Soviet-Nonaggression-Pact · https://www.britannica.com/event/Montreux-Convention
- **Kriegsbeginn, Polen, Winterkrieg, Nord- und Westeuropa 1939–1940:** Polnische Enigma-Entschlüsselung (Marian Rejewski u. a.) und Weitergabe im Juli 1939 bei Pyry; deutscher Überfall auf Polen mit slowakischer Beteiligung ohne Kriegserklärung am 1. September 1939 (Westerplatte), britische/französische Kriegserklärungen am 3. September, Kapitulation Warschaus am 28. September; sowjetischer Einmarsch am 17. September und Grenzvertrag am 28. September; NKVD-Morde von Katyn an rund 22 000 Polen im Frühjahr 1940; sowjetisch-finnischer Winterkrieg (30. November 1939 bis 12./13. März 1940, Abtretung von Teilen Kareliens); sowjetische Annexion des Baltikums sowie Bessarabiens und der Nordbukowina im Sommer 1940; Besetzung Dänemarks und Norwegens am 9. April 1940; Westoffensive am 10. Mai 1940 (Niederlande, Belgien, Luxemburg, Bombardierung Rotterdams am 14. Mai, Ardennendurchbruch); Evakuierung von über 338 000 (338 226) britischen, französischen und belgischen (sowie kleineren niederländischen/polnischen) Soldaten aus Dünkirchen (26. Mai–4. Juni 1940); italienischer Kriegseintritt am 10. Juni 1940, Waffenstillstand von Compiègne am 22. Juni 1940, Aufruf Charles de Gaulles am 18. Juni 1940, Amtsantritt Winston Churchills am 10. Mai 1940; Luftschlacht um England (Juli–Oktober 1940).
  - Geprüfte URLs: https://history.blog.gov.uk/2019/07/26/whats-the-context-polish-cryptologists-reveal-they-have-cracked-the-enigma-code-26-july-1939/ · https://encyclopedia.ushmm.org/content/en/article/invasion-of-poland-fall-1939 · https://www.bpb.de/themen/europa/riss-durch-europa/554904/finnland/ · https://www.dhm.de/lemo/kapitel/zweiter-weltkrieg/kriegsverlauf/westoffensive-1940.html · https://www.ordredelaliberation.fr/fr/les-appels-du-general-de-gaulle
- **Balkan, Mittelmeer und Ostfront 1940–1943:** Beitritt Ungarns, Rumäniens (Nov. 1940) und Bulgariens (März 1941) zum Dreimächtepakt; gescheiterter italienischer Angriff auf Griechenland (ab Okt. 1940) und deutscher Balkanfeldzug (ab 6. April 1941) samt Luftlandung auf Kreta (Mai 1941); Nordafrika-Krieg (Rommels Afrikakorps ab Febr. 1941, Belagerung von Tobruk, britischer Sieg unter Montgomery bei El-Alamein Okt./Nov. 1942, Operation Torch 8. Nov. 1942, Kapitulation von über 250 000 Achsentruppen in Tunesien im Mai 1943); alliierte Eroberung Syriens und des Libanons (Juni/Juli 1941); britisch-sowjetisches Abkommen (12. Juli 1941), Atlantik-Charta (August 1941), US-Kriegseintritt (Dez. 1941) und Erklärung der Vereinten Nationen (1. Jan. 1942); Scheitern vor Moskau unter Georgi Schukow (Dez. 1941), Eroberung Sewastopols unter Manstein (Juli 1942), Einkesselung und Kapitulation der 6. Armee unter Paulus in Stalingrad (Nov. 1942–Febr. 1943), Scheitern bei Kursk (Juli 1943) und vor Grosny im Kaukasus (Herbst 1942).
  - Geprüfte URLs: https://www.dhm.de/lemo/kapitel/zweiter-weltkrieg/kriegsverlauf/balkanfeldzug-1941.html · https://www.awm.gov.au/articles/encyclopedia/operation_exporter · https://www.nam.ac.uk/explore/struggle-north-africa-1940-43 · https://www.dhm.de/lemo/kapitel/zweiter-weltkrieg/kriegsverlauf/schlacht-um-stalingrad-194243.html · https://www.dhm.de/lemo/kapitel/der-zweite-weltkrieg/kriegsverlauf/schlacht-bei-kursk-1943.html
- **Vernichtungskrieg im Osten, Schoah und weitere NS-Massenverbrechen:** Kriegsgerichtsbarkeitserlass (13. Mai 1941), Kommissarbefehl (6. Juni 1941), Hungerplan (ca. 30 Mio. einkalkulierte Hungertote), Zerstörung von ca. 9 200 Dörfern in Belarus, rund 3 bis 3,3 Millionen tote sowjetische Kriegsgefangene (von ~5,7 Mio.), rund sechs Millionen ermordete europäische Jüdinnen und Juden, Ghettos im besetzten Polen sowie Theresienstadt (ab Nov. 1941), Massenerschießungen von rund zwei Millionen Juden im Osten (Babyn Jar 29./30. Sept. 1941: 33 771 Ermordete), rumänische Morde an 280 000–380 000 Juden, Beginn der Gaswagen-Morde in Kulmhof/Chełmno im Dez. 1941, koordinierende Rolle der Wannsee-Konferenz (20. Jan. 1942, 15 Teilnehmer), rund 1,7 Millionen Ermordete in Belzec, Sobibor und Treblinka, mindestens 1,1 Millionen in Auschwitz-Birkenau (ca. 1 Mio. Juden, 70 000–75 000 Polen, ca. 20 000–21 000 Sinti und Roma, 15 000 sowj. Kriegsgefangene), ca. 107 000 Deportierte aus den Niederlanden (ca. 5 000–5 200 Überlebende), Vichy-Kollaboration, Deportation Salonikis (ca. 46 000–50 000, 1943), Bulgarien (Rettung im Kernland, Auslieferung von >11 000 aus Thrakien/Mazedonien), Aufstand im Warschauer Ghetto (April/Mai 1943), Rettung der dänischen Juden im Okt. 1943 (u. a. durch *Gerda III*), Deportation von >420 000–440 000 ungarischen Juden (Mai–Juli 1944), „Euthanasie“-Morde (ab 1939), Völkermord an Sinti und Roma (250 000–500 000), 12–13+ Mio. Zwangsarbeiter (ca. 2,5 Mio. „Ostarbeiter“), Jasenovac (77 000–99 000 Opfer des Ustaša-Regimes), Widerlegung der „sauberen Wehrmacht“.
  - Geprüfte URLs: https://www.1000dokumente.de/index.php?c=dokument_de&dokument=0093_kgs · https://encyclopedia.ushmm.org/content/en/article/how-many-people-did-the-nazis-murder · https://www.auschwitz.org/en/history/numeral-data-of-victims/ · https://encyclopedia.ushmm.org/content/en/article/wannsee-conference-and-the-final-solution · https://www.bpb.de/themen/nationalsozialismus-zweiter-weltkrieg/243282/vor-20-jahren-eine-ausstellung-ueber-verbrechen-der-wehrmacht-polarisiert-deutschland/
- **Endphase 1943–1945, sowjetische Verbrechen, Luftkrieg und Folgen:** Sizilien-Landung (Juli 1943), Waffenstillstand von Cassibile (3./8. Sept. 1943), Monte Cassino; Deportation von ca. 180 000–200 000 Krimtataren (Mai 1944); Normandie (6. Juni 1944), Operation Dragoon & Befreiung von Paris (Aug. 1944); Operation Bagration (ab 23. Juni 1944); Warschauer Aufstand (1. Aug.–2. Okt. 1944); Seitenwechsel Rumäniens (Aug. 1944) und Bulgariens (Sept. 1944), Waffenstillstand Finnlands (Sept. 1944); Ardennenoffensive (ab 16. Dez. 1944); Befreiung von Auschwitz (27. Jan. 1945, ca. 7 000 Überlebende); Jalta (4.–11. Febr. 1945); Bombardierung Dresdens (Febr. 1945); Schlacht um Berlin, Hitlers Suizid (30. April 1945), Kapitulationen in Reims (7. Mai) und Berlin-Karlshorst (8./9. Mai 1945); bis zu 27 Mio. sowjetische und 5,6–5,8 Mio. polnische Kriegstote (ca. ein Fünftel der Vorkriegsbevölkerung, darunter ~3 Mio. polnische Juden); 12–14 Mio. von Flucht/Vertreibung betroffene Deutsche; Nürnberger Prozess (ab Nov. 1945); schweizerische Flüchtlingspolitik (~30 000 jüdische Aufgenommene, ~20 000 Abgewiesene) sowie Neutralität Irlands, Schwedens, Spaniens (mit „Blauer Division“) und der Türkei (bis Febr. 1945).
  - Geprüfte URLs: https://www.auschwitz.org/en/history/liberation/ · https://www.nationalww2museum.org/war/topics/d-day-and-normandy-campaign · https://www.bpb.de/themen/europa/krim/544605/die-krim-und-die-krimtataren/ · https://www.uek.ch/en/schlussbericht/sre/uekesre.pdf · https://avalon.law.yale.edu/subject_menus/imt.asp

---

## 5. Kartenfehler und grafische Unstimmigkeiten (`map mistakes`)

1. **M1 · Nördlicher Kartenausschnitt (`north: 62.6`) schneidet Narvik, Lappland und die Nordmeerrouten ab** (`spec.json`, Zeile 11, 138, 158, 611–698)
   - `spec.json` beschränkt das Kartenfenster auf `north: 62.6`. Dadurch liegen das in `norwegen.note` ausdrücklich erwähnte **Narvik** (ca. 68,4° N) sowie **Lappland** (in `finnland.note` erwähnt, >66° N) und die für die sowjetische Versorgung wichtigen Eismeerhäfen (Murmansk) außerhalb des Kartenausschnitts.
   - Zudem fehlt in `borders` eine direkte Landgrenze zwischen `norwegen` und `finnland` (weil die gemeinsame Grenze nördlich von 68° N abgeschnitten ist), was die Operationen im hohen Norden 1941–1945 ausblendet.
   - Geprüfte URLs: https://www.dhm.de/lemo/kapitel/zweiter-weltkrieg/kriegsverlauf/besetzung-norwegens-1940.html · https://www.bpb.de/themen/europa/riss-durch-europa/554904/finnland/
2. **M2 · `direction.json` Szene 2 kennzeichnet Katyn mit dem Symbol `"camp"`** (`direction.json`, Zeile 13)
   - `[2, "camp", "katyn", [31.79, 54.77]]` markiert den Hinrichtungswald von Katyn (Koordinaten bei Smolensk geografisch korrekt) irreführend als Lager (`"camp"` statt `"dot"`), passend zum Textfehler in `film.json` Szene 2.
   - Geprüfte URLs: https://www.bpb.de/kurz-knapp/hintergrund-aktuell/203716/vor-85-jahren-verbrechen-von-katyn/ · https://www.britannica.com/event/Katyn-Massacre
3. **M3 · `direction.json` Szene 8 & 9: Vereinfachungen und Fehlzuordnungen bei Befreiung und Besatzungszonen 1944–1945**
   - **Szene 9, Schritt 1 (`areas`):** Färbt Region `14` (`rheinland` = *„Rheinland und Westfalen / Ruhrgebiet“*) amerikanisch (`"us"`) und ganz `19` (`oesterreich`) sowjetisch (`"su"`). Tatsächlich gehörten Nordrhein-Westfalen/Ruhrgebiet (nach der gemeinsamen Umfassung) zur **britischen** Besatzungszone und Teile von Rheinland-Pfalz zur französischen; und auch Österreich wurde – wie `story.json` *closing* selbst schreibt – in **vier** Zonen geteilt (West- und Südösterreich kamen unter amerikanische, britische und französische Besatzung), auch wenn Wien von der Roten Armee erobert wurde.
   - **Szene 9, Schritt 0 (`areas`):** Färbt zum Satz über die Befreiung von Auschwitz (27. Januar 1945) bereits ganz `schlesien` (`17`, Breslau kapitulierte erst am 6. Mai 1945), `ostpreussen` (`18`, Königsberg fiel im April 1945) und `ungarn` (`25`, Budapest fiel am 13. Februar 1945) sowjetisch.
   - **Szene 8, Schritt 4 (`areas`):** Färbt das befreite **Belgien** (`8`) im selben grauen `"neutral"` wie Finnland, Jugoslawien, Albanien und Griechenland, während `ostfrankreich` (`10`) blau (`"fr"`) wird. Das erweckt den Eindruck, Belgien sei wieder neutral statt alliierter Operations- und Befreiungsraum im Westen gewesen.
   - Geprüfte URLs: https://www.dhm.de/lemo/kapitel/zweiter-weltkrieg/kriegsverlauf/kriegsende-1945.html · https://avalon.law.yale.edu/wwii/yalta.asp
4. **M4 · `spec.json` grobe Nachbarschaften auf dem 50-Regionen-Raster**
   - `ostfrankreich` (*Elsass-Lothringen und Champagne*) grenzt laut `borders` (Zeile 623) unmittelbar an `westfrankreich` (*Normandie und Bretagne*), wodurch `nordfrankreich` (*Nordfrankreich und Paris*) dazwischen umgangen werden kann (auf einem 50-Regionen-Spielbrett vertretbare Vereinfachung, sollte aber bewusst bleiben).
   - `spanien` besitzt eine Seegrenze zu `norditalien` (Zeile 721), jedoch keine zu `sueditalien` (obwohl Sardinien Teil von `sueditalien` ist).
   - `boehmen` (*Böhmen, Mähren und Slowakei*) ordnet die am 14. März 1939 für unabhängig erklärte Slowakei am 1. September 1939 direkt unter `holder: "de"` ein; dies ist in `design_notes` und `dossier.md` offen erläutert (Schutzvertrag vom März 1939, Mitangriff auf Polen am 1. September), stellt staatsrechtlich aber eine Vereinfachung (Satellitenstaat statt Annexion) dar.
   - Geprüfte URLs: https://encyclopedia.ushmm.org/content/en/article/czechoslovakia · https://encyclopedia.ushmm.org/content/en/article/axis-powers-in-world-war-ii

---

## 6. Fehlende Perspektiven (`missing perspectives`)

1. **Sowjetische Repressionen 1939–1941 im Baltikum, in Ostpolen und Bessarabien sowie Schicksal zurückgekehrter sowjetischer Kriegsgefangener**
   - Die Massenverschleppungen der sowjetischen Besatzungsmacht 1940/41 im Baltikum (Juni 1941), in Ostpolen und Bessarabien werden in `film.json` und `story.json` gar nicht und in `spec.json` (`baltikum.note`) überhaupt nicht erwähnt; ebenso fehlt, dass viele überlebende sowjetische Kriegsgefangene nach 1945 in der Sowjetunion unter Kollaborationsverdacht in den Gulag verschleppt wurden.
   - Geprüfte URLs: https://encyclopedia.ushmm.org/content/en/article/nazi-persecution-of-soviet-prisoners-of-war · https://encyclopedia.ushmm.org/content/en/article/estonia · https://encyclopedia.ushmm.org/content/en/article/romania
2. **Widerstand in Europa (jugoslawische Partisanen, jüdischer Partisanenwiderstand, deutscher und westeuropäischer Widerstand)**
   - In `film.json` und `story.json` fehlen der **jugoslawische Partisanenkrieg** (obwohl einer der größten bewaffneten Befreiungskämpfe Europas), die **jüdischen und sowjetischen Partisanenbewegungen** in den Wäldern Osteuropas (z. B. Familienlager wie die Bielski-Brigade), der **zivile Streik- und Rettungs-Widerstand** (etwa der niederländische Februarstreik 1941 oder *Żegota* in Polen) sowie der **innerdeutsche Widerstand** (Arbeiter-, Jugend- und kirchlicher Widerstand, Weiße Rose, 20. Juli 1944).
   - Geprüfte URLs: https://encyclopedia.ushmm.org/content/en/article/jewish-partisans · https://www.dhm.de/lemo/kapitel/der-zweite-weltkrieg/widerstand.html
3. **Koloniale und außereuropäische Soldaten sowie Lebensrealität in Nordafrika**
   - Während `dossier.md` Truppen des britischen Commonwealth (Australien, Neuseeland, Indien, Südafrika) knapp in Klammern nennt, fehlen in `film.json` und `story.json` sowohl die Rolle **kolonialer Truppen aus Nord- und Westafrika** (die einen großen Teil des Freien Frankreich in Italien und Südfrankreich stellten) und **indischer, australischer, neuseeländischer und südafrikanischer Verbände** als auch die Perspektive der nordafrikanischen Zivilbevölkerung unter Kolonial-, Vichy- und Kriegsherrschaft.
   - Geprüfte URLs: https://www.awm.gov.au/articles/encyclopedia/operation_exporter · https://www.awm.gov.au/articles/encyclopedia/tobruk · https://www.nationalww2museum.org/war/articles/operation-dragoon-invasion-southern-france
4. **Weitere nichtjüdische NS-Verfolgtengruppen, Frauen, ziviler Alltag und konkrete osteuropäische Bevölkerungen (Belarus, Ukraine, Griechenland)**
   - In `film.json` erscheinen politische Gefangene (Kommunisten, Sozialdemokraten, Gewerkschafter) nur pauschal für 1933, während **Zeugen Jehovas** und **Homosexuelle** in den Konzentrationslagern gar nicht erwähnt werden; ebenso fehlen in `film.json` und `story.json` **Belarus** (mit rund 9 200 zerstörten Dörfern), die **Hungersnot im besetzten Griechenland** sowie die spezifischen Erfahrungen von **Frauen** (als Verfolgte, Zwangsarbeiterinnen, Widerstandskämpferinnen und an der Heimatfront) und **Kriegsalltag**.
   - Geprüfte URLs: https://encyclopedia.ushmm.org/content/en/article/non-jewish-victims-of-nazi-persecution · https://encyclopedia.ushmm.org/content/en/article/women-during-the-holocaust · https://www.dhm.de/lemo/kapitel/der-zweite-weltkrieg/alltag.html
5. **Wirtschaftliche Verstrickung neutraler Staaten (Schweiz, Schweden, Portugal)**
   - In `film.json` und `story.json` erscheint die Neutralität der Schweiz, Schwedens und Portugals (abgesehen von den Azoren und abgewiesenen Flüchtlingen) weitgehend unproblematisch; die im Bergier-Bericht dokumentierten **Gold- und Finanzgeschäfte der Schweiz**, die **schwedischen Eisenerz- und Kugellagerlieferungen** (nur kurz in `spec.json` erwähnt) sowie **portugiesische Wolfram-Exporte** an Deutschland fehlen in Film und Storytexten.
   - Geprüfte URLs: https://www.uek.ch/en/schlussbericht/sre/uekesre.pdf · https://encyclopedia.ushmm.org/content/en/article/escape-from-german-occupied-europe
6. **Nordmeer-Geleitzüge (Murmansk/Archangelsk) und alliierte Kriegs- bzw. Besatzungsverbrechen im Vormarsch 1944/45**
   - Die lebenswichtigen Nordmeer-Geleitzüge zur Versorgung der Sowjetunion fallen durch den Nordrand (`62.6° N`) heraus (`schottland.note` erwähnt sie in einem Wort); ebenso fehlen im Kapitel zu Kriegsende und Folgen Hinweise auf **massenhafte sexuelle Gewalt** gegen Frauen beim Vormarsch 1944/45 sowie auf die politische Verfolgung polnischer, baltischer und ukrainischer Untergrundbewegungen durch den NKWD ab 1944.
   - Geprüfte URLs: https://www.dhm.de/lemo/kapitel/der-zweite-weltkrieg/kriegsverlauf/warschauer-aufstand-1944.html · https://www.dhm.de/lemo/kapitel/nachkriegsjahre/flucht-und-vertreibung.html
