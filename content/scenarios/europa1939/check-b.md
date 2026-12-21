# Unabhängige Prüfung B und Schlichtung: `europa1939` (Der Zweite Weltkrieg in Europa, 1939–1945)

Stand: 2026-12-16 · Geprüfte Dateien: `content/scenarios/europa1939/sources.json`, `content/scenarios/europa1939/spec.json`, `content/scenarios/europa1939/dossier.md`, `content/scenarios/europa1939/film/film.json`, `content/scenarios/europa1939/film/story.json`, `web/static/story/quellen.md`, `web/static/lang/story-europa1939.json` (sowie abgleichend `content/scenarios/europa1939/film/direction.json`; eine Datei `journey.json` existiert im Projekt nicht).

Vorgehen: Zuerst wurden **ohne Kenntnis von `check-a.md`** die zwanzig tragenden Tatsachenbehauptungen des Szenarios samt interner Konsistenz der Dateien eigenständig an Primärquellen, Gedenkstätten, Museen, wissenschaftlichen Editionen und Fachpublikationen geprüft (Teil I). Anschließend wurde `content/scenarios/europa1939/check-a.md` gelesen (`check.md` liegt nicht vor) und **jede Abweichung einzeln an den Quellen entschieden** (Teil II), ergänzt um eine vollständige URL-Nachprüfung aller 95 Einträge in `sources.json` (Teil III).

---

## Teil I · Eigene Vorabprüfung der zwanzig wichtigsten Aussagen (vor Lektüre von `check-a.md`)

1. **Anschluss Österreichs (12./13. März 1938) und Zahl der österreichischen Jüdinnen und Juden (`c03`):**
   - *Befund:* Einmarsch am 12. März und Annexion am 13. März 1938 bestätigt. **Abweichung an der Quelle entdeckt:** `sources.json` behauptete, der USHMM-Artikel *Anschluss* nenne „around 185,000 Jews in Austria“; tatsächlich nennt USHMM dort für ganz Österreich **rund 192 000** Jüdinnen und Juden (fast 4 % der Gesamtbevölkerung), während sich rund 185 000 auf Wien bzw. ca. 181 000–185 000 auf die registrierten Mitglieder der Israelitischen Kultusgemeinden beziehen; nach den im Mai 1938 eingeführten Nürnberger Rassegesetzen galten in Österreich rund 201 000 bis 206 000 Menschen als Juden. Zudem war der dritte Link in `c03` (`yadvashem.org/.../1939.pdf`) tot.
   - *URLs:* https://encyclopedia.ushmm.org/content/en/article/anschluss-1 · https://www.dhm.de/lemo/kapitel/ns-regime/aussenpolitik/anschluss-oesterreich-1938.html

2. **Münchner Abkommen (29./30. September 1938) und Zerschlagung der Tschechoslowakei im März 1939 (`c05`, `c06`):**
   - *Befund:* Bestätigt. Abtretung des Sudetenlands ohne Beteiligung Prags am 29./30. September 1938; slowakische Unabhängigkeitserklärung als abhängiger Satellitenstaat unter deutschem Druck am 14. März 1939; deutscher Einmarsch in die tschechischen Länder und Errichtung des Protektorats Böhmen und Mähren am 15. März 1939.
   - *URLs:* https://www.dhm.de/lemo/kapitel/ns-regime/aussenpolitik/muenchner-abkommen-1938.html · https://encyclopedia.ushmm.org/content/en/article/czechoslovakia

3. **Deutsch-sowjetischer Nichtangriffspakt und Geheimes Zusatzprotokoll vom 23. August 1939 (`c13`, `c14`):**
   - *Befund:* Sachlich bestätigt (Aufteilung Ostmitteleuropas in Interessensphären: Finnland, Estland, Lettland, Ostpolen und Bessarabien an die UdSSR, Westpolen und zunächst Litauen an Deutschland). Die Dateinamen bei Yale Avalon (`ns205.asp`, `ns206.asp`) erwiesen sich in der Nachprüfung als falsch und wurden durch die echten Avalon-Primärquellenpfade ersetzt.
   - *URLs:* https://avalon.law.yale.edu/20th_century/nonagres.asp · https://avalon.law.yale.edu/20th_century/addsepro.asp · https://encyclopedia.ushmm.org/content/en/article/german-soviet-pact

4. **Deutscher Überfall auf Polen am 1. September 1939, Kriegserklärungen vom 3. September und Kapitulation Warschaus am 28. September (`c16`, `c82`):**
   - *Befund:* Bestätigt (Angriff ohne Kriegserklärung am 1. September 1939 samt Beschuss der Westerplatte bei Danzig und Beteiligung slowakischer Verbände; britische und französische Kriegserklärungen am 3. September 1939; offizielle Kapitulation Warschaus am 28. September 1939).
   - *URLs:* https://encyclopedia.ushmm.org/content/en/article/invasion-of-poland-fall-1939 · https://www.dhm.de/lemo/kapitel/der-zweite-weltkrieg/kriegsverlauf/ueberfall-auf-polen-1939.html

5. **Sowjetischer Einmarsch in Ostpolen (17. September 1939), Grenzvertrag (28. September 1939) und Morde von Katyn im Frühjahr 1940 (`c17`, `c19`):**
   - *Befund:* Einmarsch am 17. September 1939, Grenz- und Freundschaftsvertrag vom 28. September 1939 (Litauen in sowjetische Sphäre) und Ermordung von rund 22 000 polnischen Offizieren, Polizisten und Intellektuellen durch das NKWD gemäß Politbürobeschluss vom 5. März 1940 bestätigt. **Eigener Fehlerbefund in `film.json` Szene 2, Satz 2:** Die Formulierung *„in Katyn und anderen Lagern“* ist falsch, weil der Wald von Katyn bei Smolensk kein Lager, sondern eine Hinrichtungsstätte für Gefangene aus dem Lager Koselsk war (weitere Gefangene aus Starobelsk und Ostaschkow wurden in Charkiw und Kalinin/Twer sowie in Gefängnissen ermordet).
   - *URLs:* https://avalon.law.yale.edu/20th_century/gsbound.asp · https://www.bpb.de/themen/zeitgeschichte/hintergrund-aktuell/548231/vor-85-jahren-verbrechen-von-katyn/ · https://www.britannica.com/event/Katyn-Massacre

6. **Westfeldzug ab 10. Mai 1940, Evakuierung aus Dünkirchen und Waffenstillstand von Compiègne (`c21`, `c22`, `c23`):**
   - *Befund:* Sachlich bestätigt: Angriff auf die neutralen Staaten Niederlande, Belgien und Luxemburg sowie Frankreich am 10. Mai 1940; Evakuierung von über 338 000 (338 226) alliierten Soldaten aus Dünkirchen vom 26. Mai bis 4. Juni 1940; Kriegseintritt Italiens am 10. Juni 1940; Waffenstillstand von Compiègne am 22. Juni 1940.
   - *URLs:* https://www.dhm.de/lemo/kapitel/zweiter-weltkrieg/kriegsverlauf/westoffensive-1940.html · https://www.britannica.com/event/Dunkirk-evacuation · https://avalon.law.yale.edu/wwii/frgearm.asp

7. **Luftschlacht um England (Juli bis Oktober 1940) (`c25`):**
   - *Befund:* Bestätigt (erfolgreiche Abwehr der Luftwaffe durch die Royal Air Force verhindert eine deutsche Landung in Großbritannien).
   - *URLs:* https://www.dhm.de/lemo/kapitel/zweiter-weltkrieg/kriegsverlauf/luftschlacht-um-england-194041.html · https://www.iwm.org.uk/history/the-battle-of-britain

8. **Verbrecherische Befehle vor „Barbarossa“: Kriegsgerichtsbarkeitserlass (13. Mai 1941), Kommissarbefehl (6. Juni 1941) und Hungerplan (`c31`, `c32`, `c35`):**
   - *Befund:* Alle drei Planungs- und Befehlskomplexe (Aufhebung des Rechtsschutzes für Zivilisten und Straffreiheit für Wehrmachtssoldaten am 13. Mai 1941; Befehl zur sofortigen Erschießung politischer Kommissare am 6. Juni 1941; Kalkül von bis zu 30 Millionen Hungertoten im Hungerplan vom Frühjahr 1941) inhaltlich bestätigt, jedoch waren die in `sources.json` hinterlegten `bpb.de`- und `1000dokumente.de`-Links fehlerhaft zugeordnet bzw. kollidierten unter `index.php`.
   - *URLs:* https://www.1000dokumente.de/index.php?title=Erlass_%C3%BCber_die_Aus%C3%BCbung_der_Kriegsgerichtsbarkeit_im_Gebiet_%22Barbarossa%22 · https://germanhistorydocs.org/de/deutschland-nationalsozialismus-1933-1945/ghdi:document-1548 · https://encyclopedia.ushmm.org/content/en/article/commissar-order · https://www.gedenkorte-europa.eu/content/list/108

9. **Überfall auf die Sowjetunion am 22. Juni 1941 (`c33`):**
   - *Befund:* Bestätigt, mit Präzisierungsbedarf zur Truppenstärke (über drei bis knapp 3,3 Millionen deutsche Soldaten, mit Verbündeten über 3,5 bis knapp 3,8 Millionen) und zum gestaffelten Kriegseintritt der Verbündeten (Slowakei 23. Juni, Finnland 25. Juni, Ungarn 27. Juni, rumänische Hauptoffensive ab 2. Juli 1941).
   - *URLs:* https://www.bpb.de/kurz-knapp/hintergrund-aktuell/335359/22-juni-1941-ueberfall-auf-die-sowjetunion/ · https://encyclopedia.ushmm.org/content/en/article/invasion-of-the-soviet-union-june-1941 · https://www.dhm.de/lemo/kapitel/der-zweite-weltkrieg/kriegsverlauf/ueberfall-auf-die-sowjetunion-1941.html

10. **Blockade Leningrads (8. September 1941 bis 27. Januar 1944, 872 Tage, über eine Million Tote) (`c36`):**
    - *Befund:* Bestätigt (über eine Million Todesopfer durch Hunger, Kälte und Beschuss).
    - *URLs:* https://www.bpb.de/themen/deutschlandarchiv/340059/leningrad-niemand-ist-vergessen/ · https://encyclopedia.ushmm.org/content/en/article/siege-of-leningrad

11. **Massensterben sowjetischer Kriegsgefangener (`c37`):**
    - *Befund:* Bestätigt (rund 3 bis 3,3 Millionen Tote von etwa 5,7 Millionen gefangenen Rotarmisten in deutschem Gewahrsam).
    - *URLs:* https://encyclopedia.ushmm.org/content/en/article/nazi-persecution-of-soviet-prisoners-of-war · https://www.dhm.de/lemo/kapitel/zweiter-weltkrieg/kriegsverlauf/kriegsgefangenschaft.html

12. **Verwüstung und „Bandenbekämpfung“ im besetzten Belarus (`c38`):**
    - *Befund:* **Eigener Quellen- und Präzisierungsbefund:** In `sources.json` `c38` nannte der zweite Link (DHM *Völkermord*) die Zahl 9 200 überhaupt nicht, und der erste Link führte zu einem fachfremden Text. In der Forschung und Archivüberlieferung steht die Zahl von **rund 9 200** für alle im Krieg ganz oder teilweise zerstörten belarussischen Dörfer, während **5 295 Dörfer** im Rahmen deutscher „Partisanenbekämpfung“ mitsamt der gesamten oder einem Teil der Bevölkerung niedergebrannt wurden (darunter 628 „Feuerdörfer“ wie Chatyn mit ihren Bewohnern).
    - *URLs:* https://kontakte-kontakty.de/projekte/ueberlebende-der-verbrannten-doerfer-in-belarus/ · https://www.dekoder.org/de/specials/feuerdoerfer · https://archives.gov.by/en/the-aftermath-of-the-war

13. **Gesamtzahl der Schoah (rund sechs Millionen ermordete Juden) und Ghettos im besetzten Polen (`c39`, `c40`):**
    - *Befund:* Gesamtopferzahl von rund sechs Millionen europäischen Jüdinnen und Juden (knapp zwei Drittel) bestätigt. **Eigener Fehlerbefund in `dossier.md` und `sources.json` `c40` (von `check-a.md` übersehen):** `dossier.md` schrieb, in den geschlossenen Ghettos im besetzten Polen seien *„bis zu einer Million Menschen“* gestorben, und stützte dies auf USHMM *How Many People did the Nazis Murder?*. Dort bezieht sich die Spanne von **800 000 bis einer Million** jedoch ausdrücklich auf **Ghettos, Arbeitslager und Konzentrationslager im gesamten besetzten Europa zusammen**! In den Ghettos des besetzten Polen selbst starben **Hunderttausende** (rund eine halbe Million) vor den Deportationen in die Vernichtungslager (`film.json` formulierte bereits zutreffend *„Hunderttausende“*).
    - *URLs:* https://encyclopedia.ushmm.org/content/en/article/how-many-people-did-the-nazis-murder · https://www.yadvashem.org/de/holocaust/about.html · https://encyclopedia.ushmm.org/content/en/article/the-warsaw-ghetto

14. **Massenerschießungen im Osten (~2 Millionen Juden), Babyn Jar (33 771 Ermordete am 29./30. September 1941) und rumänische Verbrechen (280 000–380 000 Tote) (`c42`, `c43`, `c44`):**
    - *Befund:* Bestätigt (rund zwei Millionen Erschossene durch Einsatzgruppen, Ordnungspolizei, Waffen-SS, Wehrmacht und lokale Hilfskräfte; 33 771 jüdische Opfer in Babyn Jar am 29./30. September 1941; 280 000 bis 380 000 jüdische Todesopfer unter rumänischer Verantwortung in Bessarabien, der Nordbukowina und Transnistrien zusammen).
    - *URLs:* https://encyclopedia.ushmm.org/content/en/article/einsatzgruppen · https://encyclopedia.ushmm.org/content/en/article/mass-shootings-at-babyn-yar-babi-yar · https://www.yadvashem.org/exhibitions/kiev-babi-yar/learning-environment.html · https://encyclopedia.ushmm.org/content/en/article/transnistria-governorate

15. **Wannsee-Konferenz (20. Januar 1942) und Forschungsdebatte zum Entscheidungsprozess (`c46`, `c79`):**
    - *Befund:* Bestätigt (15 Teilnehmer unter Reinhard Heydrich zur behördenübergreifenden Koordinierung der europaweiten Deportationen, nicht als erstmaliger Grundsatzbeschluss; schrittweise Radikalisierung zwischen Sommer 1941 und Frühjahr 1942).
    - *URLs:* https://www.ghwk.de/fileadmin/Redaktion/PDF/Konferenz/protokoll-januar1942_barrierefrei.pdf · https://www.1000dokumente.de/index.html?c=dokument_de&dokument=0127_wan&object=introduction · https://encyclopedia.ushmm.org/content/en/article/wannsee-conference-and-the-final-solution · https://www.bpb.de/themen/hintergrund-aktuell/346146/die-wannseekonferenz/

16. **Vernichtungslager Kulmhof/Chełmno (ab 8. Dezember 1941), „Aktion Reinhard“ (rund 1,7 Millionen Tote) und Auschwitz-Birkenau (mindestens 1,1 Millionen Tote) (`c45`, `c47`, `c48`):**
    - *Befund:* Bestätigt: Beginn stationärer Vergasungen (Gaswagen) in Kulmhof am 8. Dezember 1941; rund 1,7 Millionen Ermordete in Belzec, Sobibor und Treblinka; mindestens 1,1 Millionen Ermordete in Auschwitz-Birkenau (rund 1 Mio. Juden – davon ca. 900 000 sofort nach Ankunft vergast –, 70 000–75 000 nichtjüdische Polen, rund 20 000–21 000 Sinti und Roma, ca. 14 000–15 000 sowjetische Kriegsgefangene).
    - *URLs:* https://encyclopedia.ushmm.org/content/en/article/chelmno-killing-center · https://www.yadvashem.org/odot_pdf/Microsoft%20Word%20-%206263.pdf · https://encyclopedia.ushmm.org/content/en/article/operation-reinhard-einsatz-reinhard · https://www.auschwitz.org/en/history/numeral-data-of-victims/

17. **Deportationen aus Westeuropa und Ungarn sowie versperrte Fluchtwege (Palästina-Weißbuch 1939, Schweiz) (`c09`, `c49`, `c50`, `c55`, `c67`):**
    - *Befund:* Bestätigt: rund 107 000 Deportierte aus den Niederlanden (nur ca. 5 000–5 200 Überlebende); ca. 76 000–77 000 Deportierte aus Frankreich unter Mitwirkung des Vichy-Regimes; über 420 000 bis knapp 440 000 (ca. 434 000–437 000) Deportierte aus Ungarn nach der deutschen Besetzung vom 19. März 1944 zwischen Mitte Mai und 9. Juli 1944; britisches Weißbuch vom Mai 1939 (75 000 über fünf Jahre); Aufnahme von knapp 30 000 jüdischen Flüchtlingen in der Schweiz bei gleichzeitiger Abweisung von rund 20 000 bis 24 500 Zivilflüchtlingen (überwiegend Jüdinnen und Juden) an der Grenze laut USHMM und Bergier-Kommission.
    - *URLs:* https://encyclopedia.ushmm.org/content/en/article/the-netherlands · https://encyclopedia.ushmm.org/content/en/article/france · https://lekcja.auschwitz.org/en_6_dep_zydow/ · https://avalon.law.yale.edu/20th_century/brwh1939.asp · https://encyclopedia.ushmm.org/content/en/article/escape-from-german-occupied-europe · https://www.uek.ch/en/schlussbericht/sre/uekesre.pdf

18. **NS-Krankenmorde („Euthanasie“), Völkermord an Sinti und Roma, Zwangsarbeit und Italienische Militärinternierte (`c56`, `c57`, `c58`, `c59`):**
    - *Befund:* „Euthanasie“-Opfer (ca. 250 000–300 000) und Völkermord an den europäischen Sinti und Roma (Schätzungen mindestens 250 000 bis 500 000, als Spanne markiert) bestätigt. **Eigene Präzisierung zu `c58` und `c59`:** Bei der NS-Zwangsarbeit (über 13 Millionen ausländische Zivilisten, Kriegsgefangene und KZ-Häftlinge im Reich) unterlagen laut dem echten bpb-Dossier (`228604`) **über drei Millionen** zivile Arbeitskräfte aus der Sowjetunion den „Ostarbeiter“-Erlassen (davon über zwei bis 2,8 Millionen ins Reich verschleppt; die Angabe „rund 2,5 Millionen“ im alten `dossier.md` lag auf einem falschen Link `zeitgeschehen-tierrechte`). Bei den Italienischen Militärinternierten nennt `ns-zwangsarbeit.de` **etwa 650 000** (andere Darstellungen rund 600 000).
    - *URLs:* https://encyclopedia.ushmm.org/content/en/article/euthanasia-program-and-aktion-t4 · https://encyclopedia.ushmm.org/content/en/article/genocide-of-european-roma-gypsies-1939-1945 · https://www.bpb.de/themen/ns-zwangsarbeit/lernen-mit-interviews/228604/ueberblick-die-nationalsozialistische-zwangsarbeit/ · https://www.ns-zwangsarbeit.de/italienische-militaerinternierte/

19. **Militärische Wendepunkte und Zweifrontenkrieg 1942–1944 (Stalingrad, El-Alamein/Tunesien, Normandie, Bagration, Warschauer Aufstand) (`c61`, `c63`, `c71`, `c72`, `c73`):**
    - *Befund:* Bestätigt: Stalingrad (Einkesselung Nov. 1942, Kapitulation der 6. Armee bis 2. Febr. 1943); El-Alamein (Okt./Nov. 1942), Operation Torch (8. Nov. 1942) und Kapitulation von über 250 000 Achsensoldaten in Tunesien (Mai 1943); Landung in der Normandie am 6. Juni 1944; Operation Bagration ab 23. Juni 1944; Warschauer Aufstand vom 1. August bis 2. Oktober 1944.
    - *URLs:* https://www.dhm.de/lemo/kapitel/zweiter-weltkrieg/kriegsverlauf/schlacht-um-stalingrad-194243.html · https://www.nam.ac.uk/explore/struggle-north-africa · https://www.nationalww2museum.org/war/topics/d-day-and-normandy-campaign · https://www.dhm.de/lemo/kapitel/der-zweite-weltkrieg/kriegsverlauf/sommeroffensive-1944.html · https://encyclopedia.ushmm.org/content/en/article/warsaw-polish-uprising-1944

20. **Kapitulation im Mai 1945, Opferbilanzen, Flucht und Vertreibung sowie interne Konsistenz (`c75`, `c77`, `c78`, `c81`):**
    - *Befund:* Kapitulationen in Reims (7. Mai 1945) und Berlin-Karlshorst (8./9. Mai 1945), Nürnberger Hauptkriegsverbrecherprozess (ab Nov. 1945), sowjetische (24 bis ca. 27 Mio.) und polnische Kriegstote (5,6–5,8 Mio., darunter ~3 Mio. Juden) sowie Flucht und Vertreibung von 12–14 Mio. Deutschen (Opferdebatte ~500 000–600 000 nachweisbare Todesfälle vs. ältere Schätzungen von 2 Mio.) bestätigt.
    - **Zwei weitere eigene Fehlerbefunde (von `check-a.md` übersehen):**
      1. **Anachronismus „KPdSU“ (1939–1945):** `spec.json` (`sides[su].leader`) und `story.json` nannten Stalin *„Generalsekretär der KPdSU“*. Die Partei hieß jedoch von 1925 bis Oktober 1952 offiziell **WKP(B)** (*Allunions-Kommunistische Partei (Bolschewiki)*) und wurde erst auf dem XIX. Parteitag im Oktober 1952 in KPdSU umbenannt.
      2. **Widerspruch zwischen `spec.json` und `dossier.md`/`sources.json` bei `sides[su].ally`:** `spec.json` führt die Sowjetunion am 1. September 1939 bewusst **ohne** `ally` (vgl. `design_notes[0]`), während `dossier.md` (Abschnitt *Bündnisse als Teams*) und `sources.json` (`c34a`, `c34b`) fälschlich behaupteten, die Sowjetunion stehe in `spec.json` unter `ally: 2` (samt falscher Koalitionsrechnung von 59 statt 41 alliierten Startarmeen).
    - *URLs:* https://avalon.law.yale.edu/wwii/surrenderjv.asp · https://avalon.law.yale.edu/wwii/surrender.asp · https://www.britannica.com/topic/Casualties-of-World-War-II · https://www.bpb.de/themen/nationalsozialismus-zweiter-weltkrieg/der-zweite-weltkrieg/199408/die-vertreibung-der-deutschen-aus-den-gebieten-jenseits-von-oder-und-neisse/ · https://www.hdg.de/lemo/kapitel/nachkriegsjahre/alltag/flucht-und-vertreibung.html · https://www.1000dokumente.de/index.html?c=dokument_de&dokument=0025_pak&object=introduction

---

## Teil II · Schlichtung aller Punkte aus `check-a.md` an den Quellen

### 1. Zu Abschnitt 1 (`errors`: E1–E5)

- **E1 · Katyn in `film.json` Szene 2, Satz 2 als „Lager“ bezeichnet**
  - **Wer hatte recht:** **Prüfung A hat recht** (übereinstimmend mit dem eigenen Befund in Teil I, Nr. 5).
  - **Warum:** Katyn war ein Wald- und Hinrichtungsgebiet westlich von Smolensk für Gefangene aus dem Sonderlager Koselsk; weitere polnische Gefangene aus Starobelsk und Ostaschkow sowie aus Gefängnissen in Westbelarus und der Westukraine wurden in Charkiw, Kalinin (Twer) und weiteren NKWD-Stätten erschossen. `film.json` (und `story-europa1939.json`) wird auf *„im Wald von Katyn und an anderen Orten“* berichtigt. (`direction.json` gehört nicht zu den zur Änderung freigegebenen Dateien; siehe M2.)
  - **Geprüfte URLs:** https://www.bpb.de/themen/zeitgeschichte/hintergrund-aktuell/548231/vor-85-jahren-verbrechen-von-katyn/ · https://www.britannica.com/event/Katyn-Massacre · https://encyclopedia.ushmm.org/content/en/article/katyn

- **E2 · `film.json` Szene 5: Szenendatum „Mai 1941 bis Sommer 1942“, Todesursachen in Leningrad und räumlicher Bezug Transnistriens**
  - **Wer hatte recht:** **Prüfung A hat in allen drei Teilpunkten recht.**
  - **Warum:** (1) Die 872-tägige Blockade Leningrads dauerte bis zum 27. Januar 1944, das Sterben der über drei Millionen sowjetischen Kriegsgefangenen, die Massenerschießungen von rund zwei Millionen Juden und die Zwangsarbeiterverschleppungen reichten bis 1943/44; das Szenendatum wird auf `"Mai 1941 bis 1944"` korrigiert. (2) In Leningrad starben über eine Million Menschen an Hunger, Kälte und Beschuss (überwiegend Hunger und Kälte), nicht ausschließlich durch Verhungern. (3) Die 280 000 bis 380 000 jüdischen Todesopfer unter rumänischer Verantwortung umfassen Bessarabien, die Nordbukowina und Transnistrien zusammen; der Satz in `film.json` wird auf *„bis nach Transnistrien“* präzisiert.
  - **Geprüfte URLs:** https://www.bpb.de/themen/deutschlandarchiv/340059/leningrad-niemand-ist-vergessen/ · https://encyclopedia.ushmm.org/content/en/article/siege-of-leningrad · https://encyclopedia.ushmm.org/content/en/article/transnistria-governorate · https://www.yadvashem.org/odot_pdf/Microsoft%20Word%20-%206307.pdf · https://www.dhm.de/lemo/kapitel/zweiter-weltkrieg/kriegsverlauf/kriegsgefangenschaft.html

- **E3 · `film.json` Szene 6: Szenendatum „Herbst 1939 bis Herbst 1942“**
  - **Wer hatte recht:** **Prüfung A hat recht.**
  - **Warum:** Die Szene nennt Gesamtopferzahlen der Lager der „Aktion Reinhard“ (bis Herbst 1943), von Auschwitz-Birkenau (bis Ende 1944) sowie der Deportationen aus Westeuropa (bis Sommer/Herbst 1944). Das Datum wird auf `"Herbst 1939 bis Herbst 1944"` geändert.
  - **Geprüfte URLs:** https://encyclopedia.ushmm.org/content/en/article/operation-reinhard-einsatz-reinhard · https://www.auschwitz.org/en/history/numeral-data-of-victims/ · https://encyclopedia.ushmm.org/content/en/article/the-netherlands · https://encyclopedia.ushmm.org/content/en/article/france

- **E4 · `story.json` `facts[7]`: Azoren-Stützpunkte im Oktober 1943**
  - **Wer hatte recht:** **Prüfung A hat recht.**
  - **Warum:** Portugal räumte die Stützpunktrechte auf den Azoren im Oktober 1943 unter Berufung auf das englisch-portugiesische Bündnis zunächst **Großbritannien** ein; US-Streitkräfte erhielten darauf aufbauend Mitnutzungs- und 1944 eigene Stützpunktrechte. `story.json`, `spec.json`, `sources.json` `c66` und `story-europa1939.json` werden entsprechend präzisiert.
  - **Geprüfte URLs:** https://www.britannica.com/place/Azores · https://www.nationalww2museum.org/war/topics/battle-atlantic

- **E5 · `film.json` Szene 4, Satz 3: Kriegseintritt Finnlands und weiterer Verbündeter am 22. Juni 1941**
  - **Wer hatte recht:** **Prüfung A hat recht.**
  - **Warum:** Am 22. Juni 1941 begann der deutsche Angriff; die Slowakei trat am 23. Juni, Finnland am 25. Juni und Ungarn am 27. Juni 1941 in den Krieg ein, und die deutsch-rumänische Hauptoffensive aus Rumänien folgte ab 2. Juli 1941. Satz 3 in Szene 4 wird so gefasst, dass der gestaffelte Beitritt der Verbündeten nicht auf den 22. Juni selbst verengt wird.
  - **Geprüfte URLs:** https://encyclopedia.ushmm.org/content/en/article/invasion-of-the-soviet-union-june-1941 · https://www.bpb.de/kurz-knapp/hintergrund-aktuell/335359/22-juni-1941-ueberfall-auf-die-sowjetunion/ · https://www.bpb.de/themen/zeitgeschichte/russland/555136/finnland/

---

### 2. Zu Abschnitt 2 (`invented or dead sources`: Punkte 1–19)

- **Punkt 1 (`yadvashem.org/odot_pdf/excel/bank%20reports/1939.pdf` in `c03`)**
  - **Wer hatte recht:** **Prüfung A hat recht.** Der Pfad ist tot und wird entfernt; `c03` stützt sich auf die geprüften Seiten von USHMM und DHM.
  - **Geprüfte URLs:** https://encyclopedia.ushmm.org/content/en/article/anschluss-1 · https://www.dhm.de/lemo/kapitel/ns-regime/aussenpolitik/anschluss-oesterreich-1938.html

- **Punkt 2 (`yadvashem.org/holocaust/about/fatestudio/theresienstadt.html` in `c41`)**
  - **Wer hatte recht:** **Prüfung A hat beim Befund (toter Link) recht**, ihr Ersatzvorschlag wurde jedoch gegen den tatsächlich im Yad-Vashem-Index nachgewiesenen Shoah-Resource-Center-Beitrag zu Theresienstadt (`5869.pdf`) ausgetauscht.
  - **Geprüfte URLs:** https://www.yadvashem.org/odot_pdf/Microsoft%20Word%20-%205869.pdf · https://encyclopedia.ushmm.org/content/en/article/theresienstadt-ghetto

- **Punkt 3 (`iwm.org.uk/collections/item/object/1060035071` in `c22`)**
  - **Wer hatte recht:** **Prüfung A hat recht.** Die Objektnummer existiert nicht; ersetzt durch den echten IWM-Überblicksartikel zu Dünkirchen neben Britannica und DHM.
  - **Geprüfte URLs:** https://www.iwm.org.uk/history/what-you-need-to-know-about-dunkirk · https://www.britannica.com/event/Dunkirk-evacuation · https://www.dhm.de/lemo/kapitel/zweiter-weltkrieg/kriegsverlauf/schlacht-um-frankreich-1940.html

- **Punkte 4–10 (sieben `avalon.law.yale.edu`-Pfade: `ns205.asp`, `ns206.asp`, `ns203.asp`, `bluebk19.asp`, `frgermarm.asp`, `uksov1941.asp`, `ger1945.asp`)**
  - **Wer hatte recht:** **Prüfung A hat recht, dass alle sieben Dateinamen tot (404) waren.** Prüfung B hat darüber hinaus auf `avalon.law.yale.edu` die **tatsächlichen Primärquellen-URLs** aller sieben Verträge bzw. Urkunden ermittelt, sodass die Primärquelleneditionen erhalten bleiben.
  - **Geprüfte echte Avalon-URLs:**
    - Nichtangriffspakt (23. August 1939): https://avalon.law.yale.edu/20th_century/nonagres.asp
    - Geheimes Zusatzprotokoll (23. August 1939): https://avalon.law.yale.edu/20th_century/addsepro.asp
    - Grenz- und Freundschaftsvertrag (28. September 1939): https://avalon.law.yale.edu/20th_century/gsbound.asp
    - Britisch-polnischer Beistandsvertrag (25. August 1939): https://avalon.law.yale.edu/wwii/blbk19.asp
    - Deutsch-französischer Waffenstillstand (22. Juni 1940): https://avalon.law.yale.edu/wwii/frgearm.asp
    - Britisch-sowjetisches Abkommen (12. Juli 1941): https://avalon.law.yale.edu/wwii/ussr1.asp
    - Kapitulationsurkunde Reims (7. Mai 1945): https://avalon.law.yale.edu/wwii/surrenderjv.asp

- **Punkt 11 (`https://avalon.law.yale.edu/20th_century/decade03.asp` in `c34b`)**
  - **Wer hatte recht:** **Die ursprüngliche Datei `sources.json` hatte recht; Prüfung A lag falsch.**
  - **Warum:** Die direkte Prüfung auf `avalon.law.yale.edu` bestätigt, dass `20th_century/decade03.asp` (aus *A Decade of American Foreign Policy 1941–1949*) den vollständigen Wortlaut der *Declaration by United Nations* vom 1. Januar 1942 enthält (*„The Governments signatory hereto, Having subscribed to a common program of purposes and principles…“*). Der Link bleibt als Primärquelle erhalten.
  - **Geprüfte URLs:** https://avalon.law.yale.edu/20th_century/decade03.asp · https://avalon.law.yale.edu/wwii/wash119.asp · https://www.britannica.com/event/World-War-II

- **Punkt 12 (`bpb.de/.../302685/hunger-als-kriegswaffe/` in `c35`)**
  - **Wer hatte recht:** **Prüfung A hat recht.** Der APuZ-Artikel behandelt moderne Hungerkrisen (u. a. Jemen), nicht den NS-Hungerplan von 1941. Ersetzt durch den spezifischen Fachbeitrag zum Hungerplan auf Gedenkorte Europa neben DHM LeMO.
  - **Geprüfte URLs:** https://www.gedenkorte-europa.eu/content/list/108 · https://www.dhm.de/lemo/kapitel/der-zweite-weltkrieg/kriegsverlauf/ueberfall-auf-die-sowjetunion-1941.html

- **Punkt 13 (`bpb.de/.../268153/politische-strafjustiz-in-deutschland/` in `c31`)**
  - **Wer hatte recht:** **Prüfung A hat recht.** Ostendorfs Text behandelt die innerstaatliche politische Strafjustiz, nicht den Kriegsgerichtsbarkeitserlass vom 13. Mai 1941. Ersetzt durch die geprüfte MediaWiki-Edition auf `1000dokumente.de`, GHDI (`germanhistorydocs.org`) und den bpb-Beitrag zum Überfall auf die Sowjetunion.
  - **Geprüfte URLs:** https://www.1000dokumente.de/index.php?title=Erlass_%C3%BCber_die_Aus%C3%BCbung_der_Kriegsgerichtsbarkeit_im_Gebiet_%22Barbarossa%22 · https://germanhistorydocs.org/de/deutschland-nationalsozialismus-1933-1945/ghdi:document-1548 · https://www.bpb.de/kurz-knapp/hintergrund-aktuell/229431/vor-80-jahren-ueberfall-auf-die-sowjet-union/

- **Punkt 14 (`bpb.de/.../237976/vergessen-gegenwaertig/` in `c37`)**
  - **Wer hatte recht:** **Prüfung A hat beim Befund (falscher Artikel über Leningrad) recht**, ihr eigener Ersatzvorschlag (`dhm.de/.../voelkermord/sowjetische-kriegsgefangene.html`) trug jedoch einen nicht existierenden Pfad. Eingesetzt wird die echte LeMO-Seite `kriegsgefangenschaft.html` neben USHMM.
  - **Geprüfte URLs:** https://encyclopedia.ushmm.org/content/en/article/nazi-persecution-of-soviet-prisoners-of-war · https://www.dhm.de/lemo/kapitel/zweiter-weltkrieg/kriegsverlauf/kriegsgefangenschaft.html

- **Punkt 15 (`bpb.de/.../555816/belarus-terra-incognita/` in `c38` und `c72`)**
  - **Wer hatte recht:** **Prüfung A hat recht.** Karl Schlögels Rede von 2025 belegt weder die Zahl zerstörter Dörfer im Zweiten Weltkrieg noch die Operation Bagration. Für `c38` (Belarus: rund 9 200 zerstörte Dörfer insgesamt, davon 5 295 mit ihrer Bevölkerung bzw. Teilen davon niedergebrannt) setzt Prüfung B zwei unabhängige, die Zahlen tatsächlich nennende Quellen ein; für `c72` (Operation Bagration) tritt die echte DHM-LeMO-Seite `sommeroffensive-1944.html` neben Britannica.
  - **Geprüfte URLs:** https://kontakte-kontakty.de/projekte/ueberlebende-der-verbrannten-doerfer-in-belarus/ · https://www.dekoder.org/de/specials/feuerdoerfer · https://archives.gov.by/en/the-aftermath-of-the-war · https://www.dhm.de/lemo/kapitel/der-zweite-weltkrieg/kriegsverlauf/sommeroffensive-1944.html · https://www.britannica.com/event/Operation-Bagration

- **Punkt 16 (`yadvashem.org/odot_pdf/Microsoft%20Word%20-%206304.pdf` in `c45`)**
  - **Wer hatte recht:** **Prüfung A hat recht.** `6304.pdf` enthält Heydrichs Richtlinien vom 2. Juli 1941; das echte Yad-Vashem-Dokument zu Chełmno/Kulmhof ist `6263.pdf`.
  - **Geprüfte URLs:** https://www.yadvashem.org/odot_pdf/Microsoft%20Word%20-%206263.pdf · https://encyclopedia.ushmm.org/content/en/article/chelmno-killing-center

- **Punkt 17 (`1000dokumente.de/index.php?...0088_kbe` in `c32`)**
  - **Wer hatte recht:** **Prüfung A hat recht** (und Prüfung B stellte darüber hinaus fest, dass auch `0093_kgs` unter `index.php` auf Ernst Noltes FAZ-Artikel von 1986 statt auf den Kriegsgerichtsbarkeitserlass führte und `2401_wan` in `c46` durch die echte Kennung `0127_wan` bzw. das Protokoll-PDF der Gedenkstätte Haus der Wannsee-Konferenz zu ersetzen war).
  - **Geprüfte URLs:** https://www.1000dokumente.de/index.html?c=dokument_de&dokument=0088_kbe&l=de · https://germanhistorydocs.org/de/deutschland-nationalsozialismus-1933-1945/ghdi:document-1548 · https://www.1000dokumente.de/index.html?c=dokument_de&dokument=0127_wan&object=introduction · https://www.ghwk.de/fileadmin/Redaktion/PDF/Konferenz/protokoll-januar1942_barrierefrei.pdf

- **Punkt 18 (`iwm.org.uk/collections/item/object/205194293` in `c25`)**
  - **Wer hatte recht:** **Prüfung A hat recht.** Das Einzelbild einer Hurricane-Staffel wird durch den historischen Überblicksartikel der Imperial War Museums ersetzt.
  - **Geprüfte URLs:** https://www.iwm.org.uk/history/the-battle-of-britain · https://www.dhm.de/lemo/kapitel/zweiter-weltkrieg/kriegsverlauf/luftschlacht-um-england-194041.html

- **Punkt 19 (`bpb.de/.../47178/die-vertreibung-der-deutschen...` in `c77`)**
  - **Wer hatte recht:** **Prüfung A hat recht** (und Prüfung B stellte zudem fest, dass der zweite Link in `c77`, `dhm.de/lemo/kapitel/nachkriegsjahre/flucht-und-vertreibung.html`, ebenfalls falsch war, weil das Nachkriegskapitel von LeMO unter `hdg.de/lemo/kapitel/nachkriegsjahre/alltag/flucht-und-vertreibung.html` liegt). Eingesetzt werden der bpb-Fachbeitrag `199408` (der die Spanne zwischen älteren Schätzungen von 2 Millionen und rund 600 000 nachgewiesenen Todesopfern ausdrücklich behandelt) sowie die echte LeMO-Seite bei `hdg.de`.
  - **Geprüfte URLs:** https://www.bpb.de/themen/nationalsozialismus-zweiter-weltkrieg/der-zweite-weltkrieg/199408/die-vertreibung-der-deutschen-aus-den-gebieten-jenseits-von-oder-und-neisse/ · https://www.hdg.de/lemo/kapitel/nachkriegsjahre/alltag/flucht-und-vertreibung.html

---

### 3. Zu Abschnitt 3 (`doubtful`: D1–D6)

- **D1 · Österreichische Jüdinnen und Juden im März 1938 („rund 185 000“ vs. „192 000“ / „über 200 000“)**
  - **Wer hatte recht:** **Weder Original noch Prüfung A gaben USHMM exakt wieder; in der Sache hat Prüfung A mit der Differenzierung recht.**
  - **Warum:** USHMM (`anschluss-1`) nennt für Österreich **rund 192 000** Jüdinnen und Juden (rund 185 000 lebten in Wien bzw. ca. 181 000–185 000 gehörten den Israelitischen Kultusgemeinden an), während nach den Nürnberger Gesetzen über 200 000 Menschen verfolgt wurden. `film.json`, `spec.json`, `quellen.md`, `story-europa1939.json` und `dossier.md` werden auf rund 192 000 (bzw. im Dossier mit Erläuterung der Spanne von ca. 185 000 Kultusgemeindemitgliedern bis über 200 000 nach NS-Rassendefinition) gebracht.
  - **Geprüfte URLs:** https://encyclopedia.ushmm.org/content/en/article/anschluss-1 · https://www.dhm.de/lemo/kapitel/ns-regime/aussenpolitik/anschluss-oesterreich-1938.html

- **D2 · Italienische Militärinternierte („600 000“ vs. „650 000“)**
  - **Wer hatte recht:** **Prüfung A hat recht.**
  - **Warum:** Das Dokumentationszentrum NS-Zwangsarbeit nennt **etwa 650 000** verschleppte italienische Soldaten, andere Darstellungen rund 600 000. `sources.json` `c59` und `dossier.md` nennen nun die Spanne **rund 600 000 bis 650 000** (`film.json` und `story.json`: *„über 600 000“*).
  - **Geprüfte URLs:** https://www.ns-zwangsarbeit.de/italienische-militaerinternierte/ · https://encyclopedia.ushmm.org/content/en/article/italy · https://www.bpb.de/themen/nationalsozialismus-krieg-holocaust/krieg-im-eigenen-land/54630/krieg-im-eigenen-land/

- **D3 · Deutsche Kriegstote („4,2 bis über 6,6 Millionen“)**
  - **Wer hatte recht:** **Prüfung A hat recht.**
  - **Warum:** Seit Rüdiger Overmans’ Standarduntersuchung gelten allein rund **5,3 Millionen** gefallene oder verstorbene Militärangehörige in der Wehrmacht (einschließlich Österreichern und Eingezogenen außerhalb der Grenzen von 1937) als gesichert; einschließlich ziviler Bomben- und Kriegstoter liegen neuere Gesamtschätzungen bei rund **6 bis über 6,6 Millionen** (während ältere/engere Aufstellungen wie bei Britannica ab 4,2 Mio. Militär- und Luftkriegstoten beginnen). `dossier.md` und `sources.json` `c78` (Status `disputed`) stellen diese Abgrenzungsunterschiede nun präzise dar.
  - **Geprüfte URLs:** https://www.nationalww2museum.org/students-teachers/student-resources/research-starters/research-starters-worldwide-deaths-world-war · https://www.britannica.com/topic/Casualties-of-World-War-II

- **D4 · Status Albaniens ab April 1939 („besetzt und annektiert“ vs. Personalunion)**
  - **Wer hatte recht:** **Prüfung A hat staatsrechtlich recht**, das Original folgte einer verbreiteten Kurzformel (auch bei USHMM).
  - **Warum:** Italien besetzte Albanien vom 7. bis 15. April 1939 und band es formell in einer Personalunion unter König Viktor Emanuel III. an sich, faktisch unter vollständiger italienischer Herrschaft. `spec.json` (`albanien.note`), `dossier.md` und `sources.json` `c08` formulieren nun präzise *„besetzt und in Personalunion unter italienische Herrschaft gestellt“*.
  - **Geprüfte URLs:** https://www.dhm.de/lemo/jahreschronik/1939 · https://encyclopedia.ushmm.org/content/en/article/axis-powers-in-world-war-ii

- **D5 · Kulmhof (Chełmno): Verzicht auf eine Einzelzahl in Kurztexten**
  - **Wer hatte recht:** **Beide übereinstimmend.**
  - **Warum:** Da die Opferzahlen für Kulmhof in der Forschung zwischen mindestens 152 000–172 000 (USHMM/neuere Forschung) und höheren älteren Schätzungen schwanken, nennen `film.json` und `spec.json` zu Recht keine Einzelzahl, während `dossier.md` und `sources.json` `c45` den Mindestbefund (mindestens 152 000–172 000) samt Unsicherheit benennen.
  - **Geprüfte URLs:** https://encyclopedia.ushmm.org/content/en/article/chelmno-killing-center · https://www.yadvashem.org/odot_pdf/Microsoft%20Word%20-%206263.pdf

- **D6 · Deutsche Truppenstärke bei „Barbarossa“ („fast 3,3 Millionen“ vs. „über drei Millionen“)**
  - **Wer hatte recht:** **Prüfung A hat in der Präzisierung recht.**
  - **Warum:** Je nach Einrechnung von Luftwaffe, Reserve- und rückwärtigen Verbänden nennen Fachquellen über 3 bis knapp 3,3 Millionen deutsche Soldaten (mit Verbündeten über 3,5 bis 3,8 Millionen). `film.json` formuliert zusammen mit E5 nun *„mit über drei Millionen deutschen Soldaten“*, `dossier.md` nennt beide Größenordnungen.
  - **Geprüfte URLs:** https://www.bpb.de/kurz-knapp/hintergrund-aktuell/335359/22-juni-1941-ueberfall-auf-die-sowjetunion/ · https://encyclopedia.ushmm.org/content/en/article/invasion-of-the-soviet-union-june-1941

---

### 4. Zu Abschnitt 4 (`confirmed`) und ergänzenden URL-/Sachkorrekturen durch Prüfung B

- **Sachbestand:** Die in Abschnitt 4 von `check-a.md` bestätigten Eckdaten sind historisch zutreffend, mit den vier durch Prüfung B aufgedeckten Korrekturen: (a) Ghetto-Sterblichkeit in Polen (`c40`, Hunderttausende statt „bis zu einer Million“), (b) „Ostarbeiter“-Gesamtzahl laut bpb (`c58`, über drei Millionen unter den Ostarbeiter-Erlassen bzw. über zwei Millionen ins Reich Verschleppte), (c) Parteibezeichnung **WKP(B)** statt „KPdSU“ für 1939–1945 in `spec.json` und `story.json`, (d) Bereinigung des Widerspruchs um `sides[su].ally` zwischen `spec.json` (kein Verbündeter am 1. September 1939) und `dossier.md`/`sources.json`.
- **Zusätzliche URL-Berichtigungen durch Prüfung B (von `check-a.md` nicht bemerkt):** Bei der vollständigen Domain-Prüfung von `sources.json` wurden neben den 18 berechtigten URL-Beanstandungen aus `check-a.md` weitere fehlerhafte Artikelnummern bzw. Pfade ersetzt:
  - `bpb.de`: `554904` → `555136/finnland/`; `203716` → `548231/vor-85-jahren-verbrechen-von-katyn/`; `500057` → `340059/leningrad-niemand-ist-vergessen/`; `240562` (`zeitgeschehen-tierrechte`) → `228604/ueberblick-die-nationalsozialistische-zwangsarbeit/`; `296225` → `294240/1939-beginn-der-ns-euthanasie-programme/`; `518698` → `517604/europaeischer-holocaust-gedenktag-fuer-sinti-und-roma/`; `556094` → `54630/krieg-im-eigenen-land/` (ergänzt um USHMM `italy`); `544605` → `544973/die-krim-und-die-krimtataren/`; `504381` → `346146/die-wannseekonferenz/`; `243282` → `244302/vor-20-jahren-eine-ausstellung-ueber-verbrechen-der-wehrmacht-polarisiert-deutschland/`.
  - `yadvashem.org`: aktualisiert auf die indizierten Pfade `exhibitions/kiev-babi-yar/learning-environment.html`, `odot_pdf/Microsoft%20Word%20-%206307.pdf` (Transnistria), `holocaust/about/cluster-index/operation-reinhard.html`, `holocaust/about/communities/netherlands.html`, `holocaust/about/fate-of-jews/western-europe.html`, `education/educational-materials/learning-environments/salonika.html`, `odot_pdf/Microsoft%20Word%20-%205837.pdf` (Bulgaria), `holocaust/about/rescue-denmark/historical-background.html`, `holocaust/about/fatality/hungary.html`, `untoldstories/database/camp.asp?cid=635` (Jasenovac).
  - `awm.gov.au`: `operation_exporter` → `https://www.awm.gov.au/articles/encyclopedia/syrian_campaign`.
  - `nam.ac.uk`: `struggle-north-africa-1940-43` → `https://www.nam.ac.uk/explore/struggle-north-africa`.
  - `nationalww2museum.org`: `atlantic-theater` → `battle-atlantic`; `liberation-of-paris` → `liberation-paris`; `crippling-nazi-war-machine...` → `war/articles/combined-bomber-offensive`; `battle-of-the-bulge` → `battles-elsenborn-ridge-part-i` (ergänzt um USHMM `battle--of-the-bulge`).
  - `mysticseaport.org`: `explore/vessels/gerda-iii/` → `https://mysticseaport.org/explore/historic-vessels/gerda-iii/`.

---

### 5. Zu Abschnitt 5 (`map mistakes`: M1–M4)

- **M1 · Nordrand `window.north: 62.6` vs. Narvik, Lappland und Nordmeergeleitzüge**
  - **Wer hatte recht:** **Prüfung A hat geografisch recht.** Narvik (~68,4° N), Lappland (>66° N) und die Eismeerroute nach Murmansk liegen nördlich des gewählten Kartenausschnitts (`62.6° N`), der das Hexraster auf Mittel-, West-, Süd- und Osteuropa konzentriert.
  - **Lösung:** Um die Spielbalance der 50 Regionen zu wahren, wird in `spec.json` (`design_notes`, `schottland.note`, `norwegen.note`, `finnland.note`) und `dossier.md` (*Hinweise zur Karte*) ausdrücklich vermerkt, dass Narvik, Lappland und die Eismeerhäfen nördlich des Kartenrands liegen.
  - **Geprüfte URLs:** https://www.dhm.de/lemo/kapitel/zweiter-weltkrieg/kriegsverlauf/besetzung-norwegens-1940.html · https://www.bpb.de/themen/zeitgeschichte/russland/555136/finnland/

- **M2 & M3 · `direction.json`: Symbol `"camp"` bei Katyn (Szene 2) sowie Gebietsfärbungen 1944/45 (Szenen 8 und 9)**
  - **Wer hatte recht:** **Prüfung A hat in der Sache recht** (Katyn war Hinrichtungsort statt Lager; Nordrhein-Westfalen kam in die britische Besatzungszone und Österreich wurde wie Deutschland in vier Zonen geteilt; Schlesien/Ostpreußen/Ungarn fielen erst zwischen Februar und Mai 1945 vollständig; Belgien wurde im Herbst 1944 westalliierter Befreiungsraum).
  - **Lösung:** Gemäß Aufgabenregel (*„Change no files but those named“*) darf `content/scenarios/europa1939/film/direction.json` in diesem Arbeitsschritt **nicht** verändert werden. Die Punkte M2 und M3 sind hier für einen späteren Regie-Durchlauf dokumentiert; in den Textdateien (`film.json`, `story.json`, `dossier.md`, `quellen.md`) ist die Vier-Zonen-Teilung Deutschlands und Österreichs sowie die schematische Natur der Kartenanimationen klar benannt.
  - **Geprüfte URLs:** https://www.dhm.de/lemo/kapitel/zweiter-weltkrieg/kriegsverlauf/kriegsende-1945.html · https://avalon.law.yale.edu/wwii/yalta.asp

- **M4 · `spec.json`: Nachbarschaften (`ostfrankreich`–`westfrankreich`, Seegrenze `spanien`–`sueditalien`) und Zuordnung der Slowakei**
  - **Wer hatte recht:** **Prüfung A hat bei den beiden Grenzen recht; bei der Slowakei war die Vereinfachung bereits transparent begründet.**
  - **Lösung:** In `spec.json` entfällt die unnatürliche Umgehung von Paris über `ostfrankreich`–`westfrankreich` (beide bleiben über `nordfrankreich` und `suedfrankreich` regulär verbunden), und die Seegrenze `spanien`–`sueditalien` (über das westliche Mittelmeer / Sardinien) wird ergänzt, ohne Regionsindizes zu verändern. Die Zusammenfassung der abhängigen Slowakei mit Böhmen und Mähren bleibt als in `design_notes`, `boehmen.note`, `dossier.md` und `quellen.md` offengelegte Rastervereinfachung bestehen.
  - **Geprüfte URLs:** https://encyclopedia.ushmm.org/content/en/article/czechoslovakia · https://encyclopedia.ushmm.org/content/en/article/axis-powers-in-world-war-ii

---

### 6. Zu Abschnitt 6 (`missing perspectives`: Punkte 1–6)

Alle sechs von Prüfung A benannten Perspektiven sind quellenmäßig gesichert und werden nüchtern in `dossier.md`, `spec.json` und `sources.json` (jeweils mit mindestens zwei unabhängigen Belegen) sowie – soweit es die strikten Zeichenlimits erlauben – in `story.json` verankert:

1. **Sowjetische Deportationen 1940/41 im Baltikum, in Ostpolen und Bessarabien sowie Repressionen gegen befreite sowjetische Kriegsgefangene nach 1945:** Ergänzt in `spec.json` (`baltikum.note`) und `dossier.md` sowie als neuer Quellenkomplex `c96` in `sources.json`.
   - *URLs:* https://encyclopedia.ushmm.org/content/en/article/estonia · https://encyclopedia.ushmm.org/content/en/article/nazi-persecution-of-soviet-prisoners-of-war · https://encyclopedia.ushmm.org/content/en/article/german-soviet-pact
2. **Europäischer und innerdeutscher Widerstand (jugoslawische, sowjetische und jüdische Partisanen, polnischer und westeuropäischer Untergrund- und Rettungswiderstand, innerdeutscher Widerstand):** Ausgebaut in `dossier.md` und `story.json` sowie als `c97` in `sources.json`.
   - *URLs:* https://encyclopedia.ushmm.org/content/en/article/jewish-partisans · https://encyclopedia.ushmm.org/content/en/article/yugoslavia · https://www.dhm.de/lemo/kapitel/der-zweite-weltkrieg/widerstand-im-zweiten-weltkrieg.html · https://www.dhm.de/lemo/kapitel/ns-regime/widerstand-im-nationalsozialismus.html
3. **Koloniale und Commonwealth-Truppen (nord- und westafrikanische Verbände des Freien Frankreich, indische, australische, neuseeländische und südafrikanische Truppen) sowie Kriegsfolgen in Nordafrika:** Ergänzt in `spec.json` (`algerien.note`, `suedfrankreich.note`) und `dossier.md` sowie als `c98` in `sources.json`.
   - *URLs:* https://www.nationalww2museum.org/war/articles/operation-dragoon-invasion-southern-france · https://www.awm.gov.au/articles/encyclopedia/syrian_campaign · https://www.nam.ac.uk/explore/struggle-north-africa
4. **Weitere nichtjüdische NS-Verfolgtengruppen (politische Gefangene, Homosexuelle, Zeugen Jehovas), zerstörte Dörfer in Belarus, Hungersnot im besetzten Griechenland und Erfahrungen von Frauen:** Ergänzt in `dossier.md` und `spec.json` (`sueddeutschland.note`, `griechenland.note`) sowie als `c99` und `c100` in `sources.json`.
   - *URLs:* https://encyclopedia.ushmm.org/content/en/article/gay-men-under-the-nazi-regime · https://encyclopedia.ushmm.org/content/en/article/nazi-persecution-of-jehovahs-witnesses · https://www.dhm.de/lemo/kapitel/ns-regime/ausgrenzung-und-verfolgung/homosexuellenverfolgung.html · https://www.britannica.com/place/Greece · https://www.dhm.de/lemo/kapitel/zweiter-weltkrieg/kriegsverlauf/balkanfeldzug-1941.html
5. **Wirtschaftsbeziehungen neutraler Staaten mit dem NS-Regime (schwedisches Eisenerz, Schweizer Gold- und Finanzgeschäfte laut Bergier-Kommission, portugiesische Wolframliferungen):** Ergänzt in `spec.json` (`schweiz.note`, `portugal.note`) und `dossier.md` sowie in `c66`/`c67`.
   - *URLs:* https://www.uek.ch/en/schlussbericht/sre/uekesre.pdf · https://encyclopedia.ushmm.org/content/en/article/escape-from-german-occupied-europe
6. **Nordmeer-Geleitzüge sowie Gewalt gegen Zivilisten (darunter massenhafte sexuelle Gewalt gegen Frauen) und NKWD-Verfolgung osteuropäischer Untergrundbewegungen 1944/45:** Ergänzt in `dossier.md` (*Verbrechen auf sowjetischer Seite, Bombenkrieg sowie Flucht und Vertreibung* und *Hinweise zur Karte*) mit Belegen in `c73` und `c77`.
   - *URLs:* https://www.hdg.de/lemo/kapitel/nachkriegsjahre/alltag/flucht-und-vertreibung.html · https://www.dhm.de/lemo/kapitel/der-zweite-weltkrieg/kriegsverlauf/warschauer-aufstand-1944.html
