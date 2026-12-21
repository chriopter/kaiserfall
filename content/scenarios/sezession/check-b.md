# Check B und Schlichtung: Fakten- und Quellenprüfung (`sezession`)

Prüfung und Schlichtung für das historische Szenario `sezession` (Amerikanischer Bürgerkrieg, 1861–1865) am 16. Dezember 2026.

**Vorgehen:**
1. Zuerst wurden **ohne vorherige Lektüre von `check-a.md`** die zwanzig wichtigsten Tatsachenbehauptungen des Szenarios (`spec.json`, `dossier.md`, `film.json`, `story.json`, `quellen.md`, `story-sezession.json`) unabhängig anhand wissenschaftlicher Quelleneditionen, staatlicher Archive, Museen, Universitäten und Fachlexika geprüft (`journey.json` existiert in diesem Repository nicht; der Film besteht aus `film.json` und `direction.json`).
2. Anschließend wurde `content/scenarios/sezession/check-a.md` gelesen (`check.md` liegt nicht vor) und jeder einzelne Differenzpunkt zwischen Originalbestand und Check A direkt an den Primär- und Fachquellen entschieden.
3. Zuletzt wurden `sources.json` (kein einziger `null`-Link mehr; `confirmed` ausschließlich bei mindestens zwei voneinander unabhängigen, direkt geprüften Quellen) sowie `spec.json`, `dossier.md`, `film.json`, `story.json`, `quellen.md` und `story-sezession.json` entsprechend berichtigt.

---

## Teil I: Eigene Vorabprüfung der zwanzig wichtigsten Aussagen (vor Lektüre von `check-a.md`)

1. **Volkszählung 1860 und Bevölkerungsverteilung (`c01`, `c02`):**
   - *Befund:* Gesamtbevölkerung **31 443 321**, davon **3 953 760 Versklavte** (12,57 % ≈ 12,6 %) exakt bestätigt. Elf spätere Konföderationsstaaten ~9 Mio. (~5,5 Mio. Freie, ~3,5 Mio. Versklavte); die vier nicht ausgetretenen Grenzstaaten (DE 1 798, MD 87 189, KY 225 483, MO 114 931) zählten exakt **429 401 Versklavte** (mit D.C. 432 586; rund 500 000 nur bei Einrechnung westvirginischer Counties). Die alte Unterseiten-URL `census.gov/library/publications/1864/dec/1860a.html` in `dossier.md` [5] und `quellen.md` war durch das amtliche Digitalisatverzeichnis des Census Bureau bzw. IPUMS zu ersetzen.
   - *URLs:* https://www2.census.gov/library/publications/decennial/1860/ · https://usa.ipums.org/usa/volhrs/find_volumes.1860.shtml · https://www.nps.gov/civilwar/facts.htm

2. **Sezessionsdaten des Tiefen Südens, Begründungsschriften und Gründung in Montgomery (`c03`, `c04`, `c05`):**
   - *Befund:* Austrittsdaten von South Carolina (20. Dez. 1860), Mississippi (9. Jan. 1861), Florida (10. Jan.), Alabama (11. Jan.), Georgia (19. Jan.), Louisiana (26. Jan.) und Texas (1. Feb. 1861) bestätigt; ebenso die zentrale Nennung der Sklaverei in den Begründungsschriften beim Avalon Project. **Zwei Fehler im Originalbestand erkannt:** (a) Am 4. Februar 1861 gründeten in Montgomery zunächst **sechs** Staaten die Konföderation (Vereidigung von Jefferson Davis am 18. Februar), während Texas erst am 23. Februar per Referendum abstimmte und am **2. März 1861** aufgenommen wurde — `film.json` (`0.2`), `dossier.md` (Z. 15) und `spec.json` (`regions.alabama`) nannten ungenau sieben Gründerstaaten bereits am 4. bzw. im Februar 1861. (b) Georgias Erklärung heißt beim Avalon Project *A Declaration of the Causes which Impel the State of Georgia to Secede from the Federal Union*, nicht *Declaration of the Immediate Causes…* (`dossier.md` [3]).
   - *URLs:* https://avalon.law.yale.edu/19th_century/csa.asp · https://avalon.law.yale.edu/19th_century/csa_geosec.asp · https://encyclopediaofalabama.org/article/civil-war-in-alabama/ · https://www.tshaonline.org/handbook/entries/secession-convention

3. **Alexander H. Stephens' „Cornerstone Speech“ (`c06`):**
   - *Befund:* Rede vom 21. März 1861 in Savannah bestätigt: Stephens bezeichnete die afrikanische Sklaverei ausdrücklich als *„immediate cause of the late rupture“* und die rassistische Unterordnung Schwarzer Menschen als *„corner-stone“* der Konföderation. In `quellen.md` war der nicht verifizierte Link `battlefields.org/learn/primary-sources/cornerstone-speech` durch die verifizierte Biographiesektion des American Battlefield Trust zu ersetzen.
   - *URLs:* https://teachingamericanhistory.org/library/document/cornerstone-speech/ · https://www.battlefields.org/learn/biographies/alexander-stephens

4. **Fort Sumter, Todesopfer beim Salut, Milizaufruf und Blockade (`c08`, `c09`, `c47`):**
   - *Befund:* 34-stündige Beschießung am 12./13. April 1861 ohne Gefechtstote bestätigt; bei der Salutexplosion während des Abzugs am 14. April starb Private Daniel Hough sofort, Private Edward Galloway erlag am 19. April seinen Verletzungen. Lincolns Proklamation über 75 000 Milizsoldaten für 90 Tage (15. April 1861) und die Blockadeproklamation (19. April 1861) sind primärquellenmäßig gesichert.
   - *URLs:* https://www.nps.gov/fosu/learn/historyculture/index.htm · https://www.battlefields.org/learn/civil-war/battles/fort-sumter · https://www.presidency.ucsb.edu/node/202882 · https://history.state.gov/milestones/1861-1865/confederate-recognition

5. **Übertritt der vier Staaten des Oberen Südens im April–Juni 1861 (`c10`–`c13`):**
   - *Befund:* Virginia (4. April 90:45 gegen Sezession; 17. April 88:55 dafür; 18. April Harpers Ferry; Gosport/Norfolk; 24. April Militärabkommen; Hauptstadt Richmond im Mai), North Carolina (Gouverneur John W. Ellis' Weigerung am 15. April, Besetzung von Fort Macon und am 22. April des Arsenals von Fayetteville, Sezession 20. Mai), Arkansas (Fort Smith 23. April, Sezession 6. Mai) und Tennessee (Gouverneur Isham G. Harris' Weigerung im April, Militärbund im Mai, Volksabstimmung am 8. Juni mit etwa 2:1-Ablehnung in Ost-Tennessee) bestätigt.
   - *URLs:* https://encyclopediavirginia.org/entries/virginia-convention-of-1861/ · https://www.nps.gov/hafe/learn/historyculture/burning-of-the-us-armory.htm · https://www.ncpedia.org/secession · https://historicsites.nc.gov/all-sites/fort-macon · https://www.nps.gov/fosm/learn/historyculture/war-begins.htm · https://tennesseeencyclopedia.net/entries/isham-green-harris/

6. **Grenzstaaten und Abspaltung West Virginias (`c14`–`c18`):**
   - *Befund:* Zusammenstöße in Baltimore gegen das 6th Massachusetts Regiment am 19. April 1861, Verbleib von Delaware und Maryland außerhalb der Konföderation, Wheeling-Konvente (Mai/Juni 1861) und Aufnahme West Virginias als 35. Staat am 20. Juni 1863, Neutralität Kentuckys von Mai bis September 1861 sowie Camp Jackson in St. Louis (10. Mai 1861) und die Schlacht am Wilson's Creek (10. August 1861, Tod General Nathaniel Lyons) bestätigt.
   - *URLs:* https://msa.maryland.gov/msa/speccol/sc2200/sc2221/000028/html/fmc_hist.html · https://www.battlefields.org/learn/articles/border-states · https://www.wvencyclopedia.org/articles/1979 · https://www.nps.gov/misp/learn/historyculture/prelude.htm · https://www.nps.gov/ulsg/learn/historyculture/grant-s-experiences-during-the-camp-jackson-affair.htm · https://www.nps.gov/wicr/index.htm

7. **Fünf Nationen im Indianerterritorium (`c19`–`c22`, `c55`):**
   - *Befund:* Räumung von Fort Washita im April 1861, Albert Pikes Konföderationsverträge von Juli bis zum Cherokee-Vertrag vom 7. Oktober 1861, Opothleyaholas Winterflucht nach Kansas (Gefecht von Chustenahlah am 26. Dez. 1861), Beschluss des unionsloyalen Cherokee-Nationalrats auf der Cowskin Prairie vom 17./18. Februar 1863 zur Aufkündigung des Bündnisses und Abschaffung der Sklaverei, Wiederbesetzung von Fort Gibson im April 1863, Sieg bei Honey Springs im Juli 1863, Stand Waties Kapitulation in Doaksville am 23. Juni 1865 als letzter konföderierter General sowie die Landabtretungsverträge von 1866 bestätigt.
   - *URLs:* https://www.okhistory.org/publications/enc/entry?entry=CI011 · https://www.okhistory.org/publications/enc/entry?entry=CO080 · https://www.okhistory.org/publications/enc/entry?entry=WA040 · https://www.nps.gov/articles/forgotten-warriors-american-indian-home-guard.htm · https://www.battlefields.org/learn/biographies/stand-watie

8. **Fort Monroe („Contrabands“) und Feldzüge von 1861/62 (`c28`–`c31`):**
   - *Befund:* General Benjamin Butlers „Contraband“-Entscheidung in Fort Monroe (23./24. Mai 1861), dauerhafte Unionskontrolle über Fort Monroe und Fort Pickens, First Bull Run / Manassas (21. Juli 1861), Port Royal Sound (7. Nov. 1861), Fort Donelson (16. Feb. 1862), Pea Ridge (7./8. März 1862), Hampton Roads (8./9. März 1862; Panzerschiffduell CSS *Virginia* gegen USS *Monitor* am 9. März), Baylors Einnahme von Mesilla (Juli 1861) und Glorieta-Pass (26.–28. März 1862), Shiloh (6./7. April 1862) sowie Farraguts Durchbruch und die Übergabe von New Orleans Ende April 1862 bestätigt.
   - *URLs:* https://www.nps.gov/articles/fort-monroe-and-the-contrabands-of-war.htm · https://encyclopediavirginia.org/entries/fort-monroe-during-the-civil-war/ · https://www.nps.gov/fodo/index.htm · https://www.nps.gov/peco/learn/historyculture/battle-of-glorieta-pass.htm · https://64parishes.org/entry/civil-war-louisiana

9. **Antietam, Emanzipationsproklamation und Schwarze Streitkräfte (`c32`):**
   - *Befund:* Schlacht am Antietam am 17. September 1862 (~22 700–23 000 Verluste, blutigster Einzeltag der US-Geschichte), vorläufige Ankündigung am 22. September 1862, Inkrafttreten der Emanzipationsproklamation am 1. Januar 1863 sowie Dienst von rund **179 000** Schwarzen Soldaten im US-Heer (~10 %) und rund **19 000** Matrosen in der US-Marine bestätigt.
   - *URLs:* https://www.nps.gov/anti/index.htm · https://www.archives.gov/exhibits/featured-documents/emancipation-proclamation · https://www.archives.gov/exhibits/featured-documents/black-soldiers

10. **Gettysburg, Vicksburg, Little Rock und Chattanooga (`c33`, `c49`):**
    - *Befund:* Gettysburg am 1.–3. Juli 1863 (rund 51 000 Verluste laut NPS), Kapitulation Vicksburgs am 4. Juli 1863 nach 47-tägiger Belagerung, Einnahme von Little Rock durch General Frederick Steele nach dem Gefecht am Bayou Fourche am 10. September 1863 und Aufhebung der Belagerung von Chattanooga im November 1863 bestätigt.
    - *URLs:* https://www.nps.gov/gett/learn/historyculture/gettysburg-overview.htm · https://www.nps.gov/vick/learn/historyculture/surrender-july-4.htm · https://encyclopediaofarkansas.net/entries/little-rock-campaign-7089/ · https://www.nps.gov/chch/learn/historyculture/the-campaign-for-chattanooga.htm

11. **Schwarze Kriegsgefangene, Ende des Austauschs, Fort Pillow und Lagersterblichkeit (`c37`, `c38`):**
    - *Befund:* Konföderierte Weigerung zur Gleichbehandlung Schwarzer Unionssoldaten, Lincolns General Order 252 (30. Juli 1863), das Massaker an sich ergebenden (überwiegend Schwarzen) Unionssoldaten in Fort Pillow unter Nathan Bedford Forrest am 12. April 1864 sowie die Gesamtzahlen gestorbener Kriegsgefangener (30 218 von 211 411 Unionsgefangenen, darunter fast 13 000 von rund 45 000 in Andersonville; 25 976 von 462 634 konföderierten Gefangenen) bestätigt. **Quellenfehler im Originalbestand erkannt:** Nicht existierender NPS-Parkcode `anmh` statt `ande` sowie falscher Schlachtcode `TN005` (Chattanooga 1862) statt `TN030` (Fort Pillow).
    - *URLs:* https://www.nps.gov/ande/learn/historyculture/myth-grant.htm · https://tennesseeencyclopedia.net/entries/fort-pillow/ · https://www.nps.gov/ande/index.htm · https://georgiaencyclopedia.org/articles/history-archaeology/andersonville-prison/

12. **New Yorker Wehrpflichtunruhen (`c39`):**
    - *Befund:* Unruhen vom 13.–16. Juli 1863 gegen das Wehrpflichtgesetz (300-Dollar-Freikaufklausel), Brandstiftung am *Colored Orphan Asylum* (Evakuierung der Kinder) und rassistische Morde an Schwarzen Einwohnern bestätigt. **Quellenfehler im Originalbestand erkannt:** `loc.gov/item/2004669614/` zeigte eine Schiffslithographie von 1839 (*Old Iron Sides*) statt des Holzstichs `loc.gov/pictures/item/92522163`.
    - *URLs:* https://www.loc.gov/pictures/item/92522163 · https://www.britannica.com/event/American-Civil-War

13. **Nueces River, Gainesville, Lawrence und General Order No. 11 (`c40`, `c41`):**
    - *Befund:* Überfall und Erschießung verwundeter deutsch-texanischer Unionisten am Nueces River (10. August 1862), Erhängung von über 40 mutmaßlichen Unionisten in Gainesville (Oktober 1862), Quantrills Massaker an 150 bis 190 unbewaffneten Männern und Jungen in Lawrence, Kansas (21. August 1863) und General Thomas Ewings *General Order No. 11* zur Zwangsräumung von vier Counties in West-Missouri (25. August 1863) bestätigt. **Geographischer Fehler erkannt:** Gainesville liegt im Cooke County am Red River in **Nord-Texas**, nicht im Raum Austin / „Zentral- und Süd-Texas“ (`spec.json`).
    - *URLs:* https://www.tshaonline.org/handbook/entries/great-hanging-at-gainesville · https://www.tshaonline.org/handbook/entries/nueces-battle-of-the · https://atlas.thc.texas.gov/Details/5097005347 · https://www.kansashistory.gov/p/quantrills-raids-kansapedia/18195 · https://www.civilwaronthewesternborder.org/content/general-orders-no-11

14. **US–Dakota-Krieg 1862 und Massenhinrichtung von Mankato (`c42`):**
    - *Befund:* Krieg in Minnesota im August 1862, 303 Todesurteile vor Militärtribunalen, Lincolns Überprüfung und Bestätigung (38 am 26. Dezember 1862 gleichzeitig in Mankato Gehängte — größte Massenhinrichtung der US-Geschichte) sowie die Feldzüge von 1863/64 in die Dakota- und Lakota-Gebiete bestätigt.
    - *URLs:* https://www.mnhs.org/usdakotawar/ · https://www.loc.gov/pictures/item/2003672892/

15. **„Long Walk“ der Diné nach Bosque Redondo und Erste Schlacht bei Adobe Walls (`c43`, `c43b`):**
    - *Befund:* Kit Carsons Feldzug der verbrannten Erde 1863/64, Zwangsdeportation von rund 9 000 Diné (neben zuvor internierten Mescalero-Apachen) nach Bosque Redondo / Fort Sumner mit Tausenden Toten (~2 000–3 500) bis zum Vertrag von 1868 sowie die Abwehr von Carsons Kolonne durch Comanchen, Kiowa und Plains-Apachen bei Adobe Walls am 25. November 1864 bestätigt.
    - *URLs:* https://www.nps.gov/hutr/learn/historyculture/navajo-long-walk-to-bosque-redondo.htm · https://www.nmhistoricsites.org/bosque-redondo · https://www.tshaonline.org/handbook/entries/adobe-walls-first-battle-of · https://atlas.thc.texas.gov/Details/5233001690

16. **Massaker am Sand Creek (`c44`):**
    - *Befund:* Angriff von rund 675 Colorado-Freiwilligen unter Oberst John M. Chivington am 29. November 1864 auf das friedliche, unter US- und weißer Parlamentärflagge lagernde Wintercamp von Cheyenne und Arapaho bestätigt. **Differenzierung bei der Opferzahl erkannt:** Während NPS (`nps.gov/sand`) und History Colorado *„more than 230“* nennen, beziffern National Archives und Fachliteratur die Spanne der Getöteten auf **rund 150 bis über 230** (überwiegend Frauen, Kinder und Alte); die Zahl ist als Schätzung/Spanne anzugeben.
    - *URLs:* https://www.nps.gov/sand/index.htm · https://coloradoencyclopedia.org/article/sand-creek-massacre

17. **Feldzüge von 1864 und Blockadehandel über Nassau/Wilmington und Matamoros (`c25`, `c26`, `c34`):**
    - *Befund:* Belagerung von Petersburg ab Juni 1864, Sheridans Verwüstung des Shenandoah-Tals im Herbst 1864, Schließung der Mobile Bay am 5. August 1864, Einnahme Atlantas am 2. September 1864, Shermans Marsch zum Meer (15. Nov. – 21. Dez. 1864), Blockadebrecherroute Nassau–Wilmington bis zur Erstürmung von Fort Fisher am 15. Januar 1865 (**Ungenauigkeit in `film.json` 7.0 erkannt:** Fort Fisher schützte den Hafen Wilmington, war aber nicht selbst der Hafen) sowie der Baumwolllandweg über Matamoros und die französische Intervention in Mexiko (1862–1867) bestätigt.
    - *URLs:* https://www.nps.gov/cebe/learn/historyculture/total-war-in-the-valley.htm · https://www.georgiaencyclopedia.org/articles/history-archaeology/shermans-march-to-the-sea/ · https://historicsites.nc.gov/all-sites/fort-fisher · https://history.state.gov/milestones/1861-1865/french-intervention · https://www.tshaonline.org/handbook/entries/cotton-culture

18. **Brand von Columbia und Forschungsdebatte um „Hard War“ (`c35`, `c46`):**
    - *Befund:* Niederbrennen weiter Teile Columbias am 17./18. Februar 1865 mit bis heute diskutiertem Zusammenwirken mehrerer Ursachen (brennende Baumwolle beim Abzug Wade Hamptons, starker Wind, Brandstiftung durch Unionssoldaten) sowie Mark Grimsleys Einordnung der Feldzüge Shermans und Sheridans als gezielter *hard war* (*directed severity*) statt schrankenlosem „totalem Krieg“ (*The Hard Hand of War*, Cambridge University Press 1995) bestätigt.
    - *URLs:* https://www.loc.gov/exhibits/civil-war-in-america/timeline/1865.html · https://www.cambridge.org/core/books/hard-hand-of-war/6CEE20C6EBA77DCA28186D58C0BF4A89

19. **Kapitulationen 1865, Attentat auf Lincoln, Verfassungszusätze und internationale Folgen (`c23`, `c24`, `c36`, `c50`):**
    - *Befund:* Appomattox am 9. April 1865, Schuss John Wilkes Booths auf Lincoln am 14. April (Tod am 15. April 1865), Johnstons Kapitulation mit über 89 000 Mann am Bennett Place am 26. April 1865, Unterzeichnung der Trans-Mississippi-Kapitulation durch Simon B. Buckner am 26. Mai in New Orleans und Ratifizierung durch Edmund Kirby Smith am **2. Juni 1865** in Galveston (**Ergänzungsbedarf in `dossier.md` und `spec.json` erkannt**), General Order No. 3 in Galveston am 19. Juni 1865 (*Juneteenth*), Ratifizierung des 13. Zusatzartikels am 6. Dezember 1865, Bürger- und Wahlrechtsgarantien des 14. (1868) und 15. Zusatzartikels (1870) und erneute Entrechtung (*Jim Crow*) nach 1877 sowie britische Neutralität (13. Mai 1861), *Trent*-Affäre (Nov./Dez. 1861), St.-Albans-Überfall (19. Okt. 1864), Kanadische Konföderation (1867) und *Alabama*-Schiedsspruch (15,5 Mio. Dollar, 1872) bestätigt.
    - *URLs:* https://www.nps.gov/apco/index.htm · https://www.nps.gov/foth/index.htm · https://64parishes.org/entry/civil-war-louisiana · https://www.archives.gov/museum/exhibits/general-order-3 · https://www.archives.gov/milestone-documents/13th-amendment · https://www.archives.gov/milestone-documents/15th-amendment · https://www.thecanadianencyclopedia.ca/en/article/st-albans-raid · https://history.state.gov/milestones/1861-1865/trent-affair

20. **Forschungsstreit zur Gesamtzahl der gefallenen Soldaten (`c45`) und Robert Smalls' Flucht (`c48`):**
    - *Befund:* Gegenüberstellung der Zählungen des 19. Jahrhunderts (Fox/Livermore: ~618 000–620 000 gestorbene Soldaten, rund zwei Drittel durch Krankheit) und J. David Hackers zensusbasierter Demographiestudie von 2011 (~750 000 innerhalb einer Spanne von 650 000–850 000) bestätigt; ebenso Robert Smalls' Übernahme des Dampfers *Planter* im Hafen von Charleston am 13. Mai 1862.
    - *URLs:* https://pubmed.ncbi.nlm.nih.gov/22512048/ · https://www.nps.gov/civilwar/facts.htm · https://www.nps.gov/people/robert-smalls.htm · https://history.house.gov/People/Detail/21764

---

## Teil II: Punkt-für-Punkt-Schlichtung aller Differenzen mit `check-a.md` (und zusätzlicher Check-B-Befunde)

### 1. Tatsachen- und Textkorrekturen (zu `check-a.md` Abschnitt 1)

#### Punkt 1.1: Gründung der Konföderation in Montgomery — sechs statt sieben Staaten im Februar 1861 (`c05`)
- **Wer hatte recht:** **Check A hatte in der Sache recht**; **Check B erweitert die Korrektur**, da Check A denselben Fehler in `dossier.md` (Z. 15) und `spec.json` (`regions.alabama.note`) übersehen hatte.
- **Warum:** Am 4. Februar 1861 traten in Montgomery Delegierte aus **sechs** Staaten (South Carolina, Mississippi, Florida, Alabama, Georgia, Louisiana) zusammen, verabschiedeten am 8. Februar die provisorische Verfassung, wählten am 9. Februar Jefferson Davis und vereidigten ihn am 18. Februar. Texas beschloss die Sezession zwar am 1. Februar, bestätigte sie aber erst am 23. Februar per Volksabstimmung und wurde am **2. März 1861** in den Provisorischen Kongress aufgenommen. Berichtigt in `film.json` (`0.2`), `story-sezession.json`, `dossier.md` und `spec.json`.
- **URLs:** https://encyclopediaofalabama.org/article/civil-war-in-alabama/ · https://www.tshaonline.org/handbook/entries/secession-convention · https://www.britannica.com/event/American-Civil-War

#### Punkt 1.2: Fort Fisher als Festung vor dem Hafen Wilmington (`c25`)
- **Wer hatte recht:** **Check A hatte recht.**
- **Warum:** `dossier.md` und `spec.json` nannten Fort Fisher korrekt als Schutzfestung vor Wilmington, während `film.json` (`7.0`) verkürzt formulierte, mit Fort Fisher falle „der letzte Atlantikhafen“. Fort Fisher sicherte die Einfahrt des Cape Fear River zum Hafen Wilmington (gefallen am 15. Januar 1865), dem letzten großen offenen Atlantikhafen der Konföderation für Blockadebrecher. Berichtigt in `film.json` (`7.0`) und `story-sezession.json`.
- **URLs:** https://historicsites.nc.gov/all-sites/fort-fisher · https://www.ncpedia.org/secession · https://www.britannica.com/event/American-Civil-War

#### Punkt 1.3: Aussetzung des Gefangenenaustauschs und Lagersterblichkeit (`c37`, `c38`)
- **Wer hatte recht:** **Beide Seiten teilweise recht — an der Fachquelle des NPS geschlichtet.**
- **Warum:** Die historische Analyse der Andersonville National Historic Site (*„Myth: Grant Stopped the Prisoner Exchange“*) belegt, dass das Dix-Hill-Kartell von 1862 zwar schon Mitte 1863 durch Streitigkeiten über Ehrenwort-Entlassungen (*paroles*) belastet war, die **entscheidende Ursache** für Lincolns Aussetzungsbefehl (*General Order 252* vom 30. Juli 1863) und für das Scheitern einer Wiederaufnahme 1864 jedoch tatsächlich die Weigerung der Konföderation blieb, gefangene Schwarze Unionssoldaten und ihre weißen Offiziere als Kriegsgefangene zu behandeln. Check A wies aber zu Recht darauf hin, dass `film.json` (`6.0`) verschwieg, dass Zehntausende Gefangene in Lagern **beider Seiten** starben (30 218 Unions- und 25 976 Konföderiertensoldaten). `film.json` (`6.0`), `story-sezession.json` und `dossier.md` nennen nun sowohl den Streit um Schwarze Soldaten (und im Dossier zusätzlich die Parole-Konflikte) als auch ausdrücklich die Toten in Lagern beider Seiten.
- **URLs:** https://www.nps.gov/ande/learn/historyculture/myth-grant.htm · https://www.nps.gov/ande/index.htm · https://www.nps.gov/civilwar/facts.htm

#### Punkt 1.4: Dokumenttitel der Sezessionserklärung Georgias (`c04`)
- **Wer hatte recht:** **Check A hatte recht** (Check B berichtigt zusätzlich den Sammelbegriff im Fließtext von `dossier.md` Z. 15).
- **Warum:** Beim Avalon Project lautet Georgias Dokumenttitel vom 29. Januar 1861 *A Declaration of the Causes which Impel the State of Georgia to Secede from the Federal Union* (parallel zu Texas), während nur South Carolina und Mississippi *Declaration of the Immediate Causes…* im Titel führten. Berichtigt in `dossier.md` (Fließtext und Quelle [3]).
- **URLs:** https://avalon.law.yale.edu/19th_century/csa_geosec.asp · https://avalon.law.yale.edu/19th_century/csa_scarsec.asp

#### Punkt 1.5: Grammatik und umstrittene Brandursache in `spec.json` (`regions.south_carolina`)
- **Wer hatte recht:** **Check A hatte recht.**
- **Warum:** In `regions.south_carolina.note` stand fehlerhaft *„brannte weite Teile von Columbia nieder“*. Berichtigt zu *„brannten aus bis heute umstrittener Ursache weite Teile von Columbia nieder“* (womit zugleich die Regel umgesetzt wird, umstrittene Sachverhalte als umstritten zu kennzeichnen).
- **URLs:** https://www.loc.gov/exhibits/civil-war-in-america/timeline/1865.html · https://www.britannica.com/event/American-Civil-War

#### Punkt 1.6 (Zusätzlicher Check-B-Befund): Präzisierung zu Lincolns Ermordung (`film.json` `7.2`)
- **Wer hatte recht:** **Eigener Befund von Check B.**
- **Warum:** `film.json` (`7.2`) formulierte: *„Fünf Tage darauf erschießt der Konföderationsanhänger John Wilkes Booth in Washington Präsident Lincoln.“* Fünf Tage nach Appomattox (9. April) war der Abend des **14. April 1865**, an dem Booth im Ford's Theatre auf Lincoln schoss; Lincoln starb erst am Morgen des **15. April 1865**. Um keinen sofortigen Tod am 14. April zu suggerieren, wurde der Satz präzisiert zu: *„Fünf Tage darauf schießt der Konföderationsanhänger John Wilkes Booth in Washington tödlich auf Präsident Lincoln.“*
- **URLs:** https://www.nps.gov/foth/index.htm · https://www.nps.gov/apco/index.htm

---

### 2. Quellen- und URL-Prüfung (zu `check-a.md` Abschnitt 2)

#### Punkt 2.1: Falsche Library-of-Congress-ID `2004669614` (`c39`, `dossier.md` [32], `quellen.md` Szene 5)
- **Wer hatte recht:** **Check A hatte recht.**
- **Warum:** `https://www.loc.gov/item/2004669614/` zeigt eine Lithographie von 1839 (*„Old Iron Sides on a lee shore“*). Der zeitgenössische Holzstich zur Plünderung und Brandstiftung am *Colored Orphan Asylum* in New York (*Harper's Weekly*, 1. August 1863) trägt in der Library of Congress die Katalognummern `92522163` und `00650155`. Check A hatte dies nur in `sources.json` geändert; Check B berichtigt nun auch `dossier.md` [32] und `quellen.md` (Szene 5).
- **URLs:** https://www.loc.gov/pictures/item/92522163 · https://www.loc.gov/pictures/item/00650155

#### Punkt 2.2: Falscher NPS-Schlachtcode `TN005` für Fort Pillow — und fehlende Unabhängigkeit der Zweitquelle in Check A (`c37`, `dossier.md` [29])
- **Wer hatte recht:** **Check A hatte beim Schlachtcode recht, verletzte aber in `sources.json` die Zwei-Quellen-Regel; Check B behebt beides.**
- **Warum:** `TN005` bezeichnet beim NPS die Schlacht von Chattanooga (Juni 1862), während Fort Pillow (12. April 1864) unter `TN030` geführt wird. Allerdings trug Check A in `sources.json` bei `c37` zwei `nps.gov`-Seiten ein, sodass nur eine einzige Institution (National Park Service) als Beleg diente. Check B ergänzt als unabhängige wissenschaftliche Zweitquelle die *Tennessee Encyclopedia* (`tennesseeencyclopedia.net/entries/fort-pillow/`) und korrigiert `dossier.md` [29].
- **URLs:** https://www.nps.gov/civilwar/search-battle-detail.htm?battleCode=TN030 · https://tennesseeencyclopedia.net/entries/fort-pillow/

#### Punkt 2.3: Nicht existierender NPS-Parkcode `anmh` (`c37`, `dossier.md` [29], `quellen.md` Szene 7)
- **Wer hatte recht:** **Check A hatte recht.**
- **Warum:** Der Parkcode `anmh` existiert beim NPS nicht; der Beitrag *„Myth: Grant Stopped the Prisoner Exchange“* gehört zur **Andersonville National Historic Site** (`ande`). Check B trägt die direkt verifizierte Artikel-URL `https://www.nps.gov/ande/learn/historyculture/myth-grant.htm` in `sources.json`, `dossier.md` [29] und `quellen.md` (Szene 7) ein.
- **URLs:** https://www.nps.gov/ande/learn/historyculture/myth-grant.htm · https://www.nps.gov/ande/index.htm

#### Punkt 2.4: Falsche PBS-URL `4h2933t.html` bei Eastman Johnsons Gemälde (`c52`)
- **Wer hatte recht:** **Check A hatte bei der Streichung recht; Check B ergänzt die verifizierte Zweit-URL.**
- **Warum:** `https://www.pbs.org/wgbh/aia/part4/4h2933t.html` behandelt das *Dred-Scott*-Urteil von 1857, nicht Eastman Johnsons Gemälde *A Ride for Liberty — The Fugitive Slaves* (1862). Statt des von Check A belassenen `url: null` weist Check B neben dem Brooklyn Museum als unabhängige Zweitquelle das **Smithsonian American Art Museum** nach.
- **URLs:** https://www.brooklynmuseum.org/opencollection/objects/495/A_Ride_for_Liberty_--_The_Fugitive_Slaves · https://americanart.si.edu/blog/eye-level/2013/02/21/civil-war-and-american-art-ride-liberty

#### Punkt 2.5: Fehlerhafte Oberlin-URL `sand-cream-massacre` für Howling Wolfs Ledger-Zeichnung (`c53`)
- **Wer hatte recht:** **Check A hatte bei der Fehlererkennung recht; Check B ermittelt die echte Sammlungs-URL.**
- **Warum:** Die ursprüngliche URL enthielt den Tippfehler `sand-cream-massacre` und eine falsche Objektnummer (`22533`). In der Online-Sammlung des Allen Memorial Art Museum am Oberlin College ist Howling Wolfs Ledger-Buchblatt (`Inv. 1904.1180.5`, *At the Sand Creek Massacre*, 1874–1875) unter Objektnummer `5096` verzeichnet. Damit ersetzt Check B `url: null` durch den echten Museumslink.
- **URLs:** https://allenartcollection.oberlin.edu/objects/5096/22-pawnees-21-blank-page-3-blank-page-4-at-the-sand-c · https://www.nps.gov/sand/index.htm

#### Punkt 2.6: NPS-Unterseitenpfade (`c27`, `c33`, `c34`, `c47`, `dossier.md`, `quellen.md`)
- **Wer hatte recht:** **Check A hatte bei fünf Pfaden recht, irrte aber beim Vicksburg-Pfad (`learnhistoryculture` ohne Schrägstrich).**
- **Warum:** Bestätigt sind die realen NPS-Pfade `articles/black-history-month-the-54th-massachusetts.htm`, `spar/learn/historyculture/personalized-weapons.htm`, `chch/learn/historyculture/the-campaign-for-chattanooga.htm`, `articles/the-atlanta-campaign.htm`, `cebe/learn/historyculture/total-war-in-the-valley.htm` und `fosu/learn/historyculture/index.htm`. Bei Vicksburg schrieb Check A jedoch versehentlich `vick/learnhistoryculture/surrender-july-4.htm` (fehlender Schrägstrich); der korrekte NPS-Pfad lautet `https://www.nps.gov/vick/learn/historyculture/surrender-july-4.htm`. Sämtliche Pfade wurden in `sources.json`, `dossier.md` und `quellen.md` vereinheitlicht.
- **URLs:** https://www.nps.gov/vick/learn/historyculture/surrender-july-4.htm · https://www.nps.gov/articles/black-history-month-the-54th-massachusetts.htm · https://www.nps.gov/chch/learn/historyculture/the-campaign-for-chattanooga.htm · https://www.nps.gov/cebe/learn/historyculture/total-war-in-the-valley.htm

#### Punkt 2.7: Veraltete, generische oder in der Websuche nicht indexierte URLs
- **Wer hatte recht:** **Check A hatte recht; Check B ersetzt darüber hinaus alle bloßen Startseiten-Links durch spezifische Fachseiten.**
- **Warum:**
  - `encyclopediaofalabama.org/article/h-1429` wurde auf `https://encyclopediaofalabama.org/article/civil-war-in-alabama/` umgestellt (`dossier.md` [16], `quellen.md` Szenen 1 und 7).
  - `census.gov/library/publications/1864/dec/1860a.html` bzw. die generische Übersichtsseite `publications.html` wurde durch das direkte Digitalisatverzeichnis `https://www2.census.gov/library/publications/decennial/1860/` und `https://usa.ipums.org/usa/volhrs/find_volumes.1860.shtml` ersetzt (`c01`, `c02`, `dossier.md` [5], `quellen.md` Szene 1).
  - `archives.gov/milestones/13th-amendment` wurde auf `https://www.archives.gov/milestone-documents/13th-amendment` und `archives.gov/exhibits/mu-highlights/juneteenth` auf `https://www.archives.gov/museum/exhibits/general-order-3` berichtigt (`c36`, `dossier.md` [17], `quellen.md` Szenen 8 und 9).
  - Die bloße Startseite `https://www.ncpedia.org/` bei `c25` / `quellen.md` wurde durch `https://historicsites.nc.gov/all-sites/fort-fisher` und `https://www.ncpedia.org/secession` ersetzt.
  - Da `scencyclopedia.org` in der Websuche keine direkt prüfbaren Seiten zurückliefert, wurden alle allein darauf gestützten Belege in `sources.json`, `dossier.md` und `quellen.md` durch direkt abrufbare Primär-, Archiv- und Museumsquellen abgesichert (`avalon.law.yale.edu`, `loc.gov`, `nps.gov`, `battlefields.org`, `history.house.gov`, `britannica.com`).
- **URLs:** https://www2.census.gov/library/publications/decennial/1860/ · https://historicsites.nc.gov/all-sites/fort-fisher · https://www.archives.gov/museum/exhibits/general-order-3 · https://encyclopediaofalabama.org/article/civil-war-in-alabama/

#### Punkt 2.8: Vollständige Beseitigung aller `url: null`-Einträge in `sources.json`
- **Wer hatte recht:** **Check A benannte das Problem zutreffend, beließ aber selbst 22 Quellen mit `"url": null` bei gleichzeitigem Status `"confirmed"`; Check B schließt sämtliche Lücken.**
- **Warum:** Nach der Aufgabenregel darf ein Eintrag nur dann als `confirmed` gelten, wenn **zwei voneinander unabhängige Quellen mit verifizierter URL** den Sachverhalt tatsächlich belegen. Check B hat alle verbliebenen `null`-Einträge (`c02`, `c04`, `c07`, `c08`, `c09`, `c10`, `c11`, `c14`, `c16`, `c17`, `c19`, `c20`, `c21`, `c22`, `c28`, `c37`, `c38`, `c40`, `c41`, `c43b`, `c46`, `c47`, `c48`, `c52`, `c53`, `c55`) sowie den ungesicherten Slug in `c17` (`shsmo.org/collections/images/st-louis-civil-war/` -> `https://historicmissourians.shsmo.org/claiborne-fox-jackson/`) und `c27` (`wisconsinhistory.org` -> `https://www.battlefields.org/learn/articles/a-legend-is-born-at-brawners-farm`) durch direkt geprüfte Primär-, Archiv-, Museums- und Universitätslinks ersetzt.
- **URLs (Auswahl der neu nachgewiesenen Zweitquellen):**
  - https://www.battlefields.org/learn/primary-sources/declaration-causes-seceding-states (`c04`)
  - https://www.kansashistory.gov/kansapedia/wyandotte-constitution/13884 (`c07`)
  - https://www.presidency.ucsb.edu/node/202882 (`c09`)
  - https://historicmissourians.shsmo.org/claiborne-fox-jackson/ (`c17`)
  - https://atlas.thc.texas.gov/Details/5097005347 (`c40`)
  - https://www.civilwaronthewesternborder.org/content/general-orders-no-11 (`c41`)
  - https://atlas.thc.texas.gov/Details/5233001690 (`c43b`)
  - https://www.cambridge.org/core/books/hard-hand-of-war/6CEE20C6EBA77DCA28186D58C0BF4A89 (`c46`)
  - https://www.kshs.org/kansapedia/william-addison-phillips/17094 (`c55`)

---

### 3. Historiographische Differenzierungen und strittige Zahlen (zu `check-a.md` Abschnitt 3)

#### Punkt 3.1: Kapitulationsdaten Edmund Kirby Smiths (26. Mai und 2. Juni 1865, `c36`)
- **Wer hatte recht:** **Check A hatte recht.**
- **Warum:** Am 26. Mai 1865 handelte Generalleutnant Simon B. Buckner in New Orleans die Kapitulationsbedingungen für das Trans-Mississippi-Department aus; Edmund Kirby Smith selbst unterzeichnete sie am **2. Juni 1865** in Galveston. `dossier.md` (Phase 5) und `spec.json` (`regions.nord_louisiana.note`) nennen nun präzise beide Daten.
- **URLs:** https://64parishes.org/entry/civil-war-louisiana · https://www.tshaonline.org/handbook/entries/civil-war

#### Punkt 3.2: Versklavtenzahl in den vier Grenzstaaten (`c02`)
- **Wer hatte recht:** **Check A hatte mit der exakten Zensusaddition recht; die Obergrenze des Originals beruhte auf einer gerundeten NPS-Angabe unter Einschluss weiterer Gebiete.**
- **Warum:** Delaware (1 798), Maryland (87 189), Kentucky (225 483) und Missouri (114 931) zählten im Zensus von 1860 zusammen **429 401** Versklavte (432 586 mit Washington, D.C.). `dossier.md` formuliert nun exakt: *„rund 430 000 Versklavte (mit dem Bundesdistrikt Washington und dem späteren West Virginia knapp eine halbe Million)“*.
- **URLs:** https://www2.census.gov/library/publications/decennial/1860/ · https://www.nps.gov/civilwar/facts.htm

#### Punkt 3.3: Opferzahl beim Massaker am Sand Creek (`c44`)
- **Wer hatte recht:** **Beide Seiten teilweise recht — als dokumentierte Forschungsspanne (150 bis über 230) dargestellt.**
- **Warum:** Der National Park Service (`nps.gov/sand`) und History Colorado beziffern die Ermordeten auf *„more than 230“* (gestützt auf jüngere Stammes- und Quellenauswertungen), während die National Archives und ältere Fachstudien *„at least 150“* bis rund 230 angeben. Gemäß der Vorgabe, strittige Zahlen als Spanne bzw. Schätzung auszuweisen, nennen `film.json` (`5.3`), `story-sezession.json`, `spec.json` (`regions.colorado.note`), `dossier.md` und `quellen.md` nun ausdrücklich *„nach Schätzungen 150 bis über 230“*.
- **URLs:** https://www.nps.gov/sand/index.htm · https://coloradoencyclopedia.org/article/sand-creek-massacre

#### Punkt 3.4 & 3.5: Gesamtzahl der gefallenen Soldaten (~620 000 vs. ~750 000, `c45`), Brand von Columbia (`c35`) und „Hard War“ (`c46`)
- **Wer hatte recht:** **Übereinstimmung zwischen Originaltext und Check A.**
- **Warum:** Alle drei Forschungskontroversen waren in `dossier.md` bereits ausgewogen als Debatten dargestellt; `dossier.md` ergänzt bei `c45` noch den Hinweis auf die fortdauernde demographische Methodendiskussion seit Hackers Studie von 2011, und `quellen.md` (Szene 8) vermerkt ausdrücklich die strittige Ursache des Brandes von Columbia.
- **URLs:** https://pubmed.ncbi.nlm.nih.gov/22512048/ · https://www.loc.gov/exhibits/civil-war-in-america/timeline/1865.html · https://www.cambridge.org/core/books/hard-hand-of-war/6CEE20C6EBA77DCA28186D58C0BF4A89

---

### 4. Kartenstruktur, Regionszuschnitte und Startzeitpunkt Ende April 1861 (zu `check-a.md` Abschnitt 5)

*Technisch-methodische Vorbemerkung:* `content/scenarios/sezession/film/direction.json` (nicht Teil der zu ändernden Dateien) referenziert die 48 Regionen aus `spec.json` fest über ihre 0-basierten Array-Indizes (`0..47`), und `tools/build_map.py` passt die Hexfelder topologisch an die Liste in `borders` an. Das Einfügen oder Löschen einer Region würde alle nachfolgenden Indizes in `direction.json` verschieben; das Streichen real aneinandergrenzender Voronoi-Nachbarschaften würde geschlossene Kanten ohne Grenze erzeugen. Alle fünf kartographischen Einwände von Check A lassen sich jedoch innerhalb der bestehenden 48-Regionen-Topologie vollständig und historisch präzise auflösen:

#### Punkt 5.1 & 5.2: Nebraska-Territorium, indigene Nationen am unteren Platte und Grenze `colorado`–`lakota` (`spec.json`, `dossier.md`)
- **Wer hatte recht:** **Check A hatte historisch recht; die Lösung erfolgt über präzise Benennung und Erläuterung des Sammelraums ohne Bruch der 48-Regionen-Indizes.**
- **Warum:** Zwischen Iowa/Missouri am Missouri River und den westlichen Jagdgebieten der Cheyenne und Arapaho lag 1861 das seit 1854 organisierte **Nebraska-Territorium** (Hauptstadt Omaha gegenüber Council Bluffs, laut Zensus 1860 erst 28 841 nicht-indigene Einwohner am Ostsaum) samt den Vertragsgebieten der Pawnee, Omaha, Otoe-Missouria und Ponca; nördlich von Colorado verlief der Übergang zu den Lakota über den North Platte und die Laramie-Ebene (heutiges Wyoming). In `spec.json` heißt Region 44 (`cheyenne_arapaho`) nun *„Platte-Ebene, Cheyenne und Arapaho“*, und `regions.cheyenne_arapaho.note`, `borders` (*„Missouri bei Council Bluffs und Omaha“*, *„North Platte und Laramie-Ebene“*), `design_notes` sowie `dossier.md` („Hinweise zur Karte“) benennen das dünn besiedelte östliche Nebraska-Territorium und die dortigen indigenen Nationen ausdrücklich.
- **URLs:** https://www2.census.gov/library/publications/decennial/1860/ · https://coloradoencyclopedia.org/article/colorado-territory

#### Punkt 5.3: Zuschnitt von `zentral_texas` und Lage von Gainesville in Nord-Texas (`spec.json`, `dossier.md`)
- **Wer hatte recht:** **Check A hatte recht.**
- **Warum:** Da Texas auf der Karte in nur zwei Regionen geteilt ist (`ost_texas` und `zentral_texas` mit Punkten bis `[-102.2, 30.8]` und Grenzen am Red River sowie bei El Paso), umfasst Region 36 neben Zentral- und Süd-Texas auch West-Texas und den nördlichen Grenzsaum am Red River; Gainesville liegt im Cooke County in **Nord-Texas**. Region 36 heißt nun *„Zentral-, Süd- und West-Texas“*, und die Regionsnotiz verortet das Massaker am Nueces River im Süden/Hill Country sowie die Massenhinrichtungen von Gainesville ausdrücklich **in Nord-Texas nahe dem Red River**.
- **URLs:** https://www.tshaonline.org/handbook/entries/great-hanging-at-gainesville · https://www.tshaonline.org/handbook/entries/nueces-battle-of-the

#### Punkt 5.4: Benennung von `nord_georgia` (`spec.json`)
- **Wer hatte recht:** **Check A hatte recht.**
- **Warum:** Die Region umfasst neben Atlanta und Nord-Georgia über den Punkt `[-84.2, 31.8]` und die Grenze zu Florida auch Südwest-Georgia (mit Andersonville). Der Regionsname lautet nun präzise *„Nord-, Mittel- und Südwest-Georgia“*.
- **URLs:** https://georgiaencyclopedia.org/articles/history-archaeology/andersonville-prison/ · https://www.nps.gov/ande/index.htm

#### Punkt 5.5: Startzuordnung von `fuenf_nationen` (`ally: 2`) und `ost_tennessee` (`holder: "oberer_sueden"`) Ende April 1861 (`spec.json`, `story.json`, `dossier.md`)
- **Wer hatte recht:** **Check A benannte die zeitliche Spannung zutreffend; die Spielmechanik (`ally` nur für den optionalen Team-Modus) und die Texte werden widerspruchsfrei harmonisiert.**
- **Warum:**
  1. Im Normalmodus spielen die `fuenf_nationen` als eigenständige Fraktion (`minor: true`); das Feld `ally: 2` greift ausschließlich im optionalen Vorraum-Modus „Historische Bündnisse“, in dem jede nicht-neutrale Macht einem der beiden Kriegslager des Gesamtverlaufs zugeordnet sein muss. `spec.json` (`design_notes`, `cherokee_muscogee.note`) und `dossier.md` stellen nun ausdrücklich klar, dass die Fünf Nationen Ende April 1861 noch neutral abwogen (Neutralitätsproklamation John Ross' im Mai 1861) und Albert Pikes Bündnisverträge erst von Juli bis 7. Oktober 1861 geschlossen wurden. Zugleich wurde in `story.json` (`briefing.situation`) und `story-sezession.json` **Delaware** neben Maryland, Kentucky, Missouri und Nordwest-Virginia bei den neutral startenden Grenzregionen ergänzt.
  2. Ost-Tennessee unterstand Ende April 1861 staatsrechtlich der Regierung Tennessees unter Gouverneur Isham G. Harris (der am 15. April Lincolns Aufgebot verweigert hatte und am 7. Mai ein Militärbündnis mit der Konföderation schloss), stimmte am 8. Juni 1861 etwa zwei zu eins gegen die Sezession und wurde ab Sommer 1861 militärisch von konföderierten Truppen besetzt. Genau diese Abfolge steht nun übereinstimmend in `spec.json` (`ost_tennessee.note`, `design_notes`) und `dossier.md`.
- **URLs:** https://www.okhistory.org/publications/enc/entry?entry=CI011 · https://tennesseeencyclopedia.net/entries/isham-green-harris/ · https://www.battlefields.org/learn/articles/border-states

---

### 5. Ergänzte Perspektiven (zu `check-a.md` Abschnitt 6)

Check A wies in Abschnitt 6 zu Recht auf fünf unterbelichtete historische Dimensionen hin. Check B hat diese Punkte jeweils an mindestens zwei unabhängigen Fachquellen verifiziert, als eigene Einträge (`c56`–`c58`) in `sources.json` aufgenommen und sachlich in `dossier.md` sowie `spec.json` (`regions.dine_apachen.note`) eingearbeitet:

1. **Handlungsmacht von Frauen, Sanitätswesen und Versorgungsproteste (`c56`):** Selbstbefreiung, Aufklärung und Krankenpflege Schwarzer Frauen — insbesondere **Harriet Tubman** beim Combahee-River-Unternehmen in South Carolina am 2. Juni 1863 (Befreiung von über 700 Versklavten) —, Sanitäts- und Lazarettarbeit im Norden (*U.S. Sanitary Commission*, Clara Barton) sowie Hungerproteste von Frauen im Süden (*Richmond Bread Riot* vom 2. April 1863).
   - *URLs:* https://www.nps.gov/articles/harriet-tubman-and-the-54th-massachusetts.htm · https://www.battlefields.org/learn/biographies/harriet-tubman · https://encyclopediavirginia.org/entries/richmond-bread-riot/
2. **Ungleicher Sold Schwarzer Soldaten, *Confiscation Acts*, *Freedmen's Bureau* sowie *Habeas Corpus* und Friedensopposition im Norden (`c57`):** *Confiscation Acts* (1861/62), Protest Schwarzer Regimenter wie der 54th Massachusetts gegen ungleichen Sold bis zur gesetzlichen Gleichstellung durch den Kongress im Juni 1864, Einrichtung des *Freedmen's Bureau* im März 1865 sowie Lincolns Aussetzung von *Habeas Corpus* (ab April 1861 entlang der Bahnlinie in Maryland, 1863 landesweit gesetzlich ermächtigt) und die demokratische Friedensopposition (*Peace Democrats* / *Copperheads*).
   - *URLs:* https://www.nps.gov/articles/black-history-month-the-54th-massachusetts.htm · https://www.archives.gov/research/african-americans/freedmens-bureau · https://msa.maryland.gov/msa/speccol/sc2200/sc2221/000028/html/fmc_hist.html · https://www.britannica.com/event/American-Civil-War
3. **Kriege gegen Mescalero- und Chiricahua-Apachen (`c58`):** Zwangsweise Internierung von rund 400 bis 500 **Mescalero-Apachen (Ndé)** in Bosque Redondo ab 1862/63 sowie die Kämpfe der US-Armee gegen die **Chiricahua-Apachen** unter Mangas Coloradas und Cochise (Gefecht am Apache Pass im Juli 1862, Tötung des gefangenen Mangas Coloradas im Januar 1863) — nun sowohl in `dossier.md` als auch in `spec.json` (`regions.dine_apachen.note`) benannt.
   - *URLs:* https://www.nps.gov/articles/000/the-apache-wars-part-i-cochise.htm · https://www.nmhistoricsites.org/bosque-redondo
