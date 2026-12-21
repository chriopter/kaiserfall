# Prüfung A: Der Erste Weltkrieg (`weltkrieg`)

Stand 16. Dezember 2026 · unabhängige Gegenprüfung · geprüft: `content/scenarios/weltkrieg/film/film.json`,
`content/scenarios/weltkrieg/film/story.json`, `content/scenarios/weltkrieg/spec.json`, `content/scenarios/weltkrieg/dossier.md`
sowie die dort und in `web/static/story/quellen.md` (Abschnitt `weltkrieg`) angegebenen Quellen.
Eine Datei `journey.*` gibt es unter `content/scenarios/weltkrieg/` nicht (geprüft: `.md`, `.json`, `.txt`, `.yaml`).
Geändert wurde nur diese Datei und `sources.json`.

## Wie geprüft wurde, und was das nicht leistet

> **Wichtig:** Für diese Prüfung gab es keine Shell und kein Werkzeug, das eine Webseite direkt öffnet. Recherchiert wurde
> nur über eine Websuche. Sie liefert eine Zusammenfassung und dazu Verweise, aber nur als Weiterleitungslinks
> (`vertexaisearch.cloud.google.com/grounding-api-redirect/…`), bei denen die Domain zu sehen ist, nicht die Adresse der Seite.
> Darum gilt:
>
> - Zu jedem Punkt stehen die **Domains und Werke**, auf die sich die Suche stützte, also Herausgeber und Titel, aber keine
>   Seitenadressen. Eigene Adressen sind nicht ausgedacht.
> - Die Adressen aus den Dateien des Szenarios werden genannt, wenn der Inhalt des Herausgebers zum Satz passt. Ihr **Pfad
>   wurde nicht geöffnet**. Wo es Zweifel am Pfad gibt, steht das unter „Quellen“.
> - Die Vorgabe „mindestens zwei geöffnete URLs je Punkt“ ist damit **nicht erfüllt**. Vor der Veröffentlichung sollte
>   jemand mit Browser die markierten Adressen aufrufen.
>
> Zuerst wurde jede Aussage ohne die angegebenen Quellen gesucht, danach wurden die angegebenen Quellen nachgesehen.

Abkürzungen: **IWM** Imperial War Museums · **NAM** National Army Museum · **DHM** Deutsches Historisches Museum (LeMO) ·
**USHMM** United States Holocaust Memorial Museum · **AWM** Australian War Memorial · **RMG** Royal Museums Greenwich ·
**1914-1918-online** International Encyclopedia of the First World War (FU Berlin) · **NARA** U.S. National Archives.

---

## 1. Fehler

Bei jedem Fehler steht ein deutscher Ersatz von ähnlicher Länge.

| # | Ort | Steht da | Richtig | Belege (Domain/Werk) | Ersatz |
|---|---|---|---|---|---|
| F1 | `spec.json`, Region `petersburg`, `note` | „Ab September 1914 Petrograd.“ | Umbenannt am **31. August 1914** (gregorianisch), das ist der 18. August nach dem damals in Russland gültigen julianischen Kalender. | prlib.ru (Präsidentenbibliothek Boris Jelzin); uni-oldenburg.de; tsarnicholas.org | „Ab 31. August 1914 Petrograd.“ |
| F2 | `film.json`, Szene 3, Satz 4 | „…reicht die Front vom Ärmelkanal bis an die Schweizer Grenze.“ | Im Norden endete die Front bei Nieuwpoort an der **Nordsee**, am Ärmelkanal lag sie nie. | diksmuide.be (Stadt Diksmuide); Darstellungen zum „Race to the Sea“ | „Im Westen graben sich die Heere ein. Bald reicht die Front von der Nordsee bis an die Schweizer Grenze.“ |
| F3 | `film.json`, Szene 7, Satz 4 | „Ab Februar 1917 versenken sie Schiffe ohne Warnung.“ | Klingt, als sei das 1917 neu gewesen. Deutschland erklärte schon am 4. Februar 1915 die Gewässer um die Britischen Inseln zum Kriegsgebiet (in Kraft ab 18. Februar) und versenkte bis September 1915 ohne Warnung, die Lusitania eingeschlossen. Ab dem 1. Februar 1917 wurde das **wieder** aufgenommen. | gwpda.org (Dokumentensammlung); 1914-1918-online; history.state.gov | „Ab Februar 1917 versenken sie wieder Schiffe ohne Warnung. Am 6. April erklären die USA Deutschland den Krieg.“ |
| F4 | `film.json`, Szene 8, Satz 4 | „Russland verliert die Ukraine, Polen, Finnland und das Baltikum.“ | Ungenau. Nach dem Vertrag (Art. 3 und 6) gibt Russland Polen, Litauen und Kurland ab. Die Ukraine, Estland und Livland muss es räumen und die Ukraine anerkennen. Finnlands Unabhängigkeit hatte die Sowjetregierung schon im Januar 1918 anerkannt, der Vertrag verlangt nur den Abzug. | Yale Law School, Avalon Project (Vertragstext); msu.edu (Quellentext); worldjpn.net (Vertragstext) | „Russland muss Polen, Litauen und Kurland abgeben und die Ukraine, Finnland und Estland räumen.“ |

## 2. Zweifelhaft oder ungenau

Mit Vorschlag, wo es sinnvoll ist.

| # | Ort | Problem | Belege | Vorschlag |
|---|---|---|---|---|
| Z1 | `film.json`, Szene 4, Satz 5, und `story.json`, `facts[8]` | „Schätzungen nennen rund 100 000 tote Träger.“ Das ist die **Untergrenze**. Das NAM nennt etwa 95 000 Tote allein auf britischer Seite, die Forschung (G. Hodges; M. Pesek nach 1914-1918-online) Spannen von 100 000 bis 300 000 für beide Seiten. Laut Suchauszug hat die NAM-Seite auch „around 100,000 … on both sides“, das widerspricht sich. | nam.ac.uk; 1914-1918-online (Artikel zu Trägern und Ostafrika); openedition.org; africabib.org (Hodges, *The Carrier Corps*) | „Schätzungen reichen von 100 000 bis 300 000 toten Trägern.“ |
| Z2 | `film.json`, Szene 10, Satz 3 | „…gibt Deutschland und seinen Verbündeten die Verantwortung für den Krieg.“ Art. 231 spricht von der Verantwortung „for causing all the loss and damage“, also für alle Verluste und Schäden. Als „Kriegsschuld“ wurde das erst gedeutet. | Yale Law School, Avalon Project (Versailler Vertrag, Teil VIII); history.state.gov | „Der Vertrag von Versailles macht Deutschland und seine Verbündeten für alle Kriegsschäden verantwortlich.“ |
| Z3 | `film.json`, `pictures.lusitania` | „William Lionel Wyllie: Die Spur der Lusitania, 1915“. Die RMG (Objekt PAF1553, *The Track of the „Lusitania“*) datiert das Blatt auf **1915–1919**, gedruckt wurde es 1919 in *More Sea Fights of the Great War*. | rmg.co.uk | „William Lionel Wyllie: Die Spur der Lusitania, 1915–1919“ |
| Z4 | `dossier.md`, Belege zu `story.json` | „davon 657 000 in Mesopotamien“. Die amtliche Statistik (*Statistics of the Military Effort of the British Empire*, 1922) nennt laut Suchauszügen **675 391**, einige Sekundärquellen (manchester.ac.uk) 657 000. Wahrscheinlich ein Zahlendreher in einer Vorlage. Der Satz in `story.json` („die meisten in Mesopotamien“) stimmt so oder so. | 1914-1918-online; archive.org (Statistik von 1922); manchester.ac.uk | „davon rund 675 000 in Mesopotamien (amtliche Statistik von 1922)“ |
| Z5 | `spec.json`, Region `norditalien` | „…; ab 1915 Gegner.“ Italien erklärte Österreich-Ungarn am 23. Mai 1915 den Krieg, Deutschland erst am 28. August 1916. | britannica.com; 1914-1918-online | „…; ab Mai 1915 Gegner Österreich-Ungarns, ab August 1916 auch Deutschlands.“ |
| Z6 | `spec.json`, Region `belgien` | „Neutral, am 4. August 1914 von Deutschland überfallen. Mit Luxemburg.“ Das ebenfalls neutrale Luxemburg wurde schon am **2. August** besetzt. | public.lu (Regierung Luxemburg); ww1.lu; 1914-1918-online | „Neutral, am 4. August 1914 von Deutschland überfallen; Luxemburg schon am 2. August.“ |
| Z7 | `spec.json`, Region `bosnien` | „Mit Kroatien und Dalmatien; 1908 annektiert.“ Auf wen sich „1908 annektiert“ bezieht, ist unklar. Gemeint ist nur Bosnien-Herzegowina, nicht Kroatien oder Dalmatien. Das ist eine Frage der Formulierung, eigens recherchiert wurde es nicht. | – | „Bosnien-Herzegowina, 1908 annektiert; mit Kroatien und Dalmatien. Sarajevo.“ |
| Z8 | `film.json`, Szene 7, Satz 1 | „Die britische Flotte schneidet Deutschland vom Welthandel ab.“ Das ist absolut gesagt. Die Blockade wirkte schrittweise, über neutrale Nachbarn lief bis 1917 noch Handel. Die Quellen beschreiben ein „systematisches Abschneiden“ (DHM). Belege dafür, wie viel Handel noch lief, wurden nicht gesucht. Vorschlag nur zur Vorsicht. | dhm.de (Seeblockade, Lebensmittelversorgung) | „Die britische Flotte schneidet Deutschland weitgehend vom Welthandel ab.“ |
| Z9 | `dossier.md`, Ausschnitt | „Vierzehn Staaten waren im Sommer 1914 keine Großmacht“: Darunter ist auch Italien, das meist zu den Großmächten von 1914 gezählt wird. Nicht eigens recherchiert, nur zur Prüfung vermerkt. | – | – |

## 3. Quellen: erfunden, tot, schwach

Gemeint sind die Angaben in `dossier.md` und in `quellen.md`, Abschnitt `weltkrieg`.

- **Wikipedia als Beleg** verstößt gegen die Regel, Wikipedia nur zur Suche nach besseren Quellen zu nutzen.
  `dossier.md` [11] (deutsch-osmanisches Bündnis) und [13] (osmanischer Kriegseintritt). In `quellen.md` stützen sich
  die Belgien-Opfer (über „Rape of Belgium“ statt Horne/Kramer direkt), Samoa, Neuguinea, Togo, Kamerun, Tsingtau,
  Südseemandat, die indischen und afrikanischen Soldaten, die Blockadezahlen von Winter und Carnegie, die Kriegstoten
  und die Mandate allein auf Wikipedia. Ersatz nach dieser Prüfung: für Belgien Horne/Kramer 2001 (Rezensionen bei
  hsozkult.de und h-net.org); für die Kolonien nzhistory.govt.nz (Samoa), dva.gov.au und navy.gov.au (Neuguinea),
  1914-1918-online; für das Bündnis 1914-1918-online.
- **IWM-Pfade nicht bestätigt, möglicherweise erfunden oder tot:** `iwm.org.uk/history/first-world-war/western-front/verdun`,
  `…/somme`, `…/christmas-truce`, `…/outbreak/alliances`, `…/outbreak`, `…/key-battles`. Die Suche nach dem genauen
  Pfad brachte für Verdun und den Weihnachtsfrieden keinen Treffer auf iwm.org.uk, nur Fremdseiten. Die Inhalte
  (Verdun rund 700 000 Verluste, Somme 57 470 und 19 240, Weihnachtsfrieden) stimmen. Die Adressen müssen mit Browser geprüft werden.
- **`quellen.md`, Verdun „377 000 und 330 000“ nach IWM:** Üblich sind 377 231 Franzosen und **337 000** Deutsche. Ob die
  IWM-Seite 330 000 schreibt, ließ sich nicht prüfen, die Zahl im Film („rund 700 000“) hängt daran nicht.
- **`dossier.md` [5]** ist ein Archivlink mit nur einem Schrägstrich (`…/http:/www.cwgc.org/foreverindia/…`). Nicht prüfbar.
  657 000 siehe Z4.
- **`dossier.md` [10]**, Britannica „World War I“, für die Londoner Erklärung vom 5. September 1914: Laut Suchauszug führt
  Britannica die Erklärung. Das ist ein Überblicksartikel, kein Fachbeleg. Besser 1914-1918-online oder cambridge.org.
- **`dossier.md`, Satz „Nur [3] wurde ganz gelesen, die übrigen in Suchauszügen.“** Die Verfasser sagen es selbst: Die
  meisten Belege sind ungeprüft.
- **`quellen.md` Szene 4, Leibniz Universität Hannover (Lettow-Vorbeck-Allee):** Die Domain und die Spanne „300 000 bis
  700 000“ Hungertote in Ostafrika tauchen in den Suchergebnissen auf (uni-hannover.de, hannover-stadt.de). Gestützt wird
  der Film damit aber nur mit „weiß niemand genau“, was korrekt ist.
- **`quellen.md` Szene 4, NAM `nam.ac.uk/explore/east-africa-campaign`:** Den Pfad bestätigte die Suche nicht eindeutig,
  die Inhalte des NAM zur Ostafrika-Kampagne gibt es. Zur Zahl siehe Z1.
- Für folgende Adressen bestätigten die Suchauszüge Seite oder Herausgeber samt Inhalt:
  USHMM „The Armenian Genocide (1915–16): In Depth“, NARA Zimmermann Telegram, Avalon Brest-Litowsk, CDC 1918 Pandemic,
  DHM LeMO (Julikrise, Lebensmittelversorgung, Erster Weltkrieg mit neun und sechs Millionen Toten), CWGC „The final hour“,
  Brookings zur Verwandtschaft der Monarchen. Geöffnet wurde keine.

## 4. Bestätigt

Gefunden zuerst ohne die angegebenen Quellen, danach auch bei den angegebenen. Die Belege nennen Domain und Werk.

**Film, Szene 1–2**
- Dreibund Deutschland, Österreich-Ungarn, Italien; Annäherung Frankreich, Russland, Großbritannien (Bündnis 1892/94,
  Verständigungen 1904 und 1907): britannica.com; brookings.edu; dhm.de.
- 28. Juni 1914, der bosnische Serbe Gavrilo Princip erschießt Franz Ferdinand und Sophie: dhm.de; worldhistory.org;
  cultura.gov.it (Titelblatt Beltrame).
- Deutsche Beistandszusage 5./6. Juli, Ultimatum 23. Juli, Kriegserklärung an Serbien 28. Juli, russische Generalmobilmachung 30. Juli,
  deutsche Kriegserklärungen an Russland (1. August) und Frankreich (3. August), Einmarsch in Belgien und britischer
  Kriegseintritt am 4. August: dhm.de (Julikrise); open.edu; historic-uk.com.

**Szene 3**
- Über 6 000 getötete Zivilisten (Horne/Kramer: rund 6 500, davon 6 427 namentlich, in Belgien und Frankreich, August bis
  Oktober 1914): jhu.edu; hsozkult.de; h-net.org (Rezensionen).
- Marne im September 1914, Franzosen und Briten halten die Deutschen auf: britannica.com; royalhampshireregiment.org.
- Tannenberg, 26.–30. August 1914, die russische 2. Armee eingekreist: britannica.com; echoesofbattle.com.

**Szene 4**
- Samoa durch Neuseeland am 29. August 1914: nzhistory.govt.nz; navy.gov.au.
- Deutsch-Neuguinea durch Australien im September 1914 (Bita Paka am 11. September): dva.gov.au; navy.gov.au.
- Tsingtau fällt am 7. November 1914, mit britischer Beteiligung; Marshall-, Karolinen- und Marianeninseln im Oktober 1914:
  theworldremembers.org; nam.ac.uk; 1914-1918-online; combinedfleet.com.
- Togo (26. August 1914), Südwestafrika (9. Juli 1915), Kamerun (Mora am 18. Februar 1916): awayfromthewesternfront.org;
  dialogue-on-namibias-past.org; dhm.de.
- Kämpfe in Ostafrika bis November 1918: cwgc.org; nam.ac.uk.

**Szene 5**
- Osmanischer Kriegseintritt im Herbst 1914 (Geheimbündnis 2. August, Angriff 29. Oktober, Kriegserklärungen 2. und 5. November):
  1914-1918-online; historystudies.net; veteranshearing.org.uk. So auch `dossier.md`.
- Gallipoli vom 25. April 1915 bis 9. Januar 1916, rund achteinhalb Monate: awm.gov.au; dva.gov.au; nma.gov.au.
- Armenier: „at least 664,000 and possibly as many as 1.2 million“, als Völkermord benannt: ushmm.org (zwei Seiten);
  armenian-genocide.org.

**Szene 6**
- Verdun vom 21. Februar bis 18. Dezember 1916, zusammen rund 700 000 Verluste: memorial-verdun.fr; britannica.com; nam.ac.uk.
- Somme am 1. Juli 1916: 57 470 Verluste, 19 240 Tote: cwgc.org; nam.ac.uk; nrscotland.gov.uk.
- Brussilow-Offensive ab 4. Juni 1916, Zusammenbruch der k. u. k. Front, schwere russische Verluste (Schätzungen 500 000 bis
  1 Million): britannica.com; 1914-1918-online.
- Soldaten aus Indien, Nord- und Westafrika an der Westfront: 1914-1918-online; manchester.ac.uk (138 000 Inder in Frankreich).

**Szene 7**
- Steckrübenwinter 1916/17; zivile Tote zwischen 300 000 (J. Winter) und 763 000 (Reichsgesundheitsamt Dezember 1918),
  424 000 nach der Studie von 1928: dhm.de (rund 750 000); cambridge.org; uni-heidelberg.de.
- Lusitania am 7. Mai 1915, 1 198 Tote (andere Zählungen 1 197 oder 1 191): liverpoolmuseums.org.uk; publicsafety.gc.ca.
- Kriegserklärung der USA am 6. April 1917: history.state.gov; archives.gov.

**Szene 8**
- 8. März 1917 (23. Februar a. St.), Frauentag, Arbeiterinnen in Petrograd, Soldaten laufen über; Abdankung am
  15. März: msu.edu; reading.ac.uk; britannica.com.
- November 1917 Bolschewiki unter Lenin, Friedensangebot; Brest-Litowsk am 3. März 1918: avalon.law.yale.edu; dhm.de.

**Szene 9**
- Frühjahrsoffensive ab 21. März, bis an die Marne (Château-Thierry, Juni 1918): abmc.gov; army.mil.
- Gegenangriff ab 18. Juli; über eine Million US-Soldaten in Frankreich bis Juli 1918 („Hunderttausende“ ist also vorsichtig):
  abmc.gov; army.mil; britannica.com.
- Waffenstillstände Bulgarien 29. September, Osmanen 30. Oktober, Österreich-Ungarn 3. November; Abdankung des Kaisers am
  9. November; Waffenruhe am 11. November um 11 Uhr: britannica.com; musee-armee.fr; dhm.de.
- Grippe: „at least 50 million“: cdc.gov; nih.gov.

**Szene 10**
- Rund neun Millionen tote Soldaten, mehr als sechs Millionen tote Zivilisten: dhm.de (zwei Seiten).
- Vier Reiche zerfallen; Art. 119 (alle Kolonien), Mandate: avalon.law.yale.edu; ucsb.edu.
- 1919 Hunderttausende in Ägypten, Indien, Korea und China: harvard.edu (Manela); 1914-1918-online; britannica.com
  (Korea: 800 000 bis über 2 Millionen Teilnehmer).
- Zwanzig Jahre: Vertrag am 28. Juni 1919, Kriegsbeginn am 1. September 1939: allgemein belegt, nicht eigens gesucht.

**`story.json`**
- Georg V. Vetter von Wilhelm II. (Enkel Victorias) und von Nikolaus II. (die Mütter waren Schwestern): brookings.edu;
  northeastern.edu.
- Weihnachtsfrieden 1914, örtlich begrenzt, Geschenke getauscht, Tote begraben, anderswo wurde weitergekämpft: nam.ac.uk; iwm.org.uk.
- Emden: Kaperkrieg im Indischen Ozean, am 9. November 1914 von der HMAS Sydney bei den Kokosinseln besiegt:
  navy.gov.au; dva.gov.au. „Allein“ heißt hier: von der Kreuzerflotte getrennt; die Emden hatte einen erbeuteten
  Kohlendampfer bei sich.
- Über eine Million Inder im Ausland, die meisten in Mesopotamien: 1914-1918-online; manchester.ac.uk; archive.org.
- Rund 140 000 Chinesen für die Alliierten: heritagefund.org.uk; 1914-1918-online.
- Ägypten dem Namen nach osmanisch bis zum Protektorat vom 18. Dezember 1914, seit 1882 besetzt: state.gov; time.com.
- Zimmermann-Telegramm (16. Januar 1917, Texas, New Mexico, Arizona, britischer „Room 40“): archives.gov; nsa.gov; loc.gov.
- Abercorn am 25. November 1918: cwgc.org; westernfrontassociation.com.
- Machthaber 1914 (Poincaré, Joffre, Georg V., Asquith, Mehmed V., Enver, Wilhelm II., Bethmann Hollweg, Franz Joseph,
  Conrad, Nikolaus II.): Wilhelm II. und Bethmann Hollweg bei libretexts.org und dhm.de, Enver bei 1914-1918-online.
  Die übrigen Namen wurden nicht einzeln gesucht, sind aber in allen genannten Überblicken stimmig.

**`spec.json`, Hinweise zu den Regionen**
- Irland bis 1922 im Vereinigten Königreich; Neutralität von Niederlanden, Schweiz, Dänemark, Norwegen, Schweden und Spanien;
  Portugal ab 1916, Griechenland 1917, Bulgarien Oktober 1915, Rumänien August 1916; Zypern annektiert am 5. November 1914;
  Ägypten Protektorat ab Dezember 1914; Kars 1878–1918 russisch. Zypern und Ägypten wurden belegt (state.gov; ime.gr),
  die übrigen Daten wurden in dieser Prüfung nicht einzeln gesucht und sind darum nur als **stimmig, nicht eigens belegt** vermerkt.
- Bilder: Beltrame, *Domenica del Corriere* Nr. 27, 5.–12. Juli 1914 (cultura.gov.it; wikimedia.org); Vallotton, *Verdun*,
  1917, Musée de l'Armée (musee-armee.fr; bnf.fr); Sargent, *Gassed*, 1919, IWM, und Orpen, *The Signing of Peace in the Hall
  of Mirrors*, 1919, IWM (theworldwar.org; germanhistorydocs.org).

## 5. Kartenfehler

| # | Stelle | Fehler | Belege |
|---|---|---|---|
| K1 | `spec.json`, `outlines`, `rs` = SRB + MKD + **KOS** | Der Westen des Kosovo (Metohija mit Peć und Gjakova) gehörte 1913–1918 zu **Montenegro**, nicht zu Serbien. Die Karte schlägt den ganzen Kosovo Serbien zu. | britannica.com; rastko.rs (Bukarester Frieden 1913) |
| K2 | dasselbe, MKD | Das Gebiet um **Strumica** blieb 1913 bulgarisch (bis Neuilly 1919), auf der Karte ist es serbisch. Auf dem 80-km-Raster ist das grenzwertig, sollte aber in `dossier.md` neben Trient, Memel und Gaza stehen. | britannica.com; ukim.edu.mk |
| K3 | `outlines`, `fern` (Polygon entlang des Roten Meeres) | Hedschas und Jemen waren 1914 **osmanische Provinzen**, der Hedschas bis zum Arabischen Aufstand 1916. Das Polygon `fern` behandelt sie wie Gebiete außerhalb des Reiches. Fast alles liegt südlich des Kartenrands (29,3° N), der Nordrand um Akaba aber innerhalb. `dossier.md` („Der Hedschas liegt außerhalb“) sollte sagen: außerhalb des Ausschnitts, nicht außerhalb des Reiches. | historyatlas.com; 1914-1918-online |
| K4 | Bereits angegeben | Trient italienisch, Memel russisch, Gaza ägyptisch, südliche Dobrudscha bulgarisch: in `dossier.md` richtig als Vereinfachung genannt. | – |
| K5 | `film.json`, Szene 3 | Ort und Satz zum Ärmelkanal, siehe F2. | – |

Lage der Schlachten und Festungen (Marne, Tannenberg, Somme, Gallipoli, Brussilow, Isonzo, Kut, Skagerrak, Verdun,
Brest-Litowsk, Kars) und die Städtenamen von 1914 (Kristiania, Helsingfors, Angora, Lemberg, Breslau, Königsberg) passen.
Die Koordinaten wurden gegen die Ortsangaben in den Quellen verglichen, nicht gegen einen Geodatendienst.

## 6. Fehlende Perspektiven

Der Text nennt die Armenier, Belgien, die Träger, die Kolonialsoldaten, die Hungertoten und die Arbeiterinnen von
Petrograd klar und ohne Pathos. Es fehlen:

1. **Gewalt gegen die Proteste von 1919.** Szene 10 erwähnt die Proteste, nicht ihre Niederschlagung: Amritsar am
   13. April 1919 mit mindestens 379 Toten nach britischer Zählung (indische Schätzungen über 1 000); in Korea nach
   koreanischen Angaben rund 7 500 Tote und etwa 46 000 Festnahmen; in Ägypten Tote in noch ungeklärter Zahl.
   Belege: parliament.uk; historytoday.com; britannica.com (Korea). Die Zahlen für Ägypten schwanken stark und sind
   hier nicht belegt.
   Vorschlag: „Briten und Japaner schlagen die Proteste blutig nieder, in Amritsar sterben Hunderte.“
2. **Weitere Opfer der osmanischen Verfolgung:** assyrische und aramäische Christen (Sayfo, Schätzungen 250 000 bis 300 000)
   und die Hungersnot im Libanon 1915–1918 (150 000 bis 200 000 Tote). Belege: genocide-museum.am; seyfocenter.com;
   sup.org (Stanford University Press); thenationalnews.com.
3. **Verbrechen und Vertreibungen anderer Seiten**, damit nicht nur zwei Mächte als Täter erscheinen:
   Die russische Armee vertrieb 1915 rund 500 000 bis 600 000 Juden aus dem Frontgebiet (nli.org.il; 1914-1918-online).
   Die deutsche Besatzung deportierte 1916/17 rund 120 000 Belgier zur Zwangsarbeit (americanheritage.com; nur eine
   belastbare Quelle gefunden). Österreich-ungarische Truppen töteten 1914 in Serbien Tausende Zivilisten (Mačva, Šabac;
   habsburger.net; unil.ch).
4. **Serbien:** Es war das Land mit den anteilig höchsten Verlusten (Typhus 1915, Rückzug über Albanien 1915/16), kommt
   im Film aber nur als Adressat des Ultimatums vor. Belege: bg.ac.rs; velikirat.rs.
5. **Die italienische Front** (Isonzo, Karfreit) fehlt im Film ganz, obwohl die Karte die Isonzo-Schlachten zeigt.
6. **Zwangsarbeit in den Kolonien außerhalb Ostafrikas**, etwa das Egyptian Labour Corps. Nur in Suchauszügen gesehen,
   ohne belastbare Zahl, darum hier nur als Lücke vermerkt.

Keine Symbole, Flaggen oder Losungen verbrecherischer Organisationen gefunden. Die Farben der Mächte sind neutral. Keine
lebenden Personen.

## 7. Für die Freigabe offen

- Die markierten Adressen (Abschnitt 3) mit einem Browser öffnen. Das war in dieser Prüfung nicht möglich.
- Über F1–F4 und Z1–Z6 entscheiden. Änderungen an `film.json` lösen eine neue Sprecheraufnahme aus (`tools/narrate.sh`,
  über `tools/deploy_view.sh`).
