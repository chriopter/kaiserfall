# Check B und Quellenabgleich (Settlement): Peloponnesischer Krieg (`peloponnes`)

Stand: 16. Dezember 2026 (`2026-12-16`).
Hinweis zum Dateibestand: Eine separate Datei `content/scenarios/peloponnes/check.md` oder eine Datei `journey.json` existiert im Repository nicht (die Filmregie liegt unter `content/scenarios/peloponnes/film/direction.json`, die gemäß Vorgabe *„Change no files but those named“* unangetastet bleibt). Geprüft und nach dem Quellenentscheid berichtigt wurden ausschließlich die benannten Dateien:
- `content/scenarios/peloponnes/check-b.md`
- `content/scenarios/peloponnes/sources.json`
- `content/scenarios/peloponnes/spec.json`
- `content/scenarios/peloponnes/dossier.md`
- `content/scenarios/peloponnes/film/film.json`
- `content/scenarios/peloponnes/film/story.json`
- `web/static/story/quellen.md`
- `web/static/lang/story-peloponnes.json`

---

## Teil I: Eigene unabhängige Vorprüfung der zwanzig wichtigsten Aussagen (vor Lektüre von `check-a.md`)

Vor dem Öffnen von `check-a.md` wurden die zwanzig tragenden Sachaussagen des Szenarios unabhängig an Primärquellen, Inschrifteneditionen, Museumsbeständen und Fachliteratur geprüft:

1. **Gründung des Delisch-Attischen Seebunds (478/477 v. Chr.) und Bundeskasse auf der Akropolis ab 454/453 v. Chr. (`c01`)**
   - *Befund:* Bestätigt durch zwei unabhängige Primärquellen: Thukydides (1,18–19; 1,96–99) und die auf der Athener Akropolis einsetzenden Tributquotenlisten (*Lapis Primus*, *IG* I³ 259, Archontat des Ariston 454/453 v. Chr., Erstabgabe 1/60 an Athena). In `sources.json` fehlte für *IG* I³ 259 die direkte URL (`url: null`).
   - *URLs:* https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_1 · https://www.atticinscriptions.com/inscription/IGI3/259

2. **Vorkriegskrisen um Kerkyra (435–433 v. Chr.), Potidaia (432 v. Chr.) und Megara (`c03`–`c06`)**
   - *Befund:* Epidamnos, Defensivbündnis Athens mit Kerkyra (*epimachia*) und Sybota 433 v. Chr. sind doppelt und unabhängig gesichert durch Thukydides 1,24–55 und die attische Abrechnungsinschrift für die Kerkyra-Geschwader (*IG* I³ 364 / OR 148). Potidaia (Abfall 432 v. Chr., korinthische *epidamiourgoi*, Hilfskorps des Aristeus mit 1 600 Hopliten und 400 Leichtbewaffneten) ist durch Thukydides 1,56–65 (und Tributlisten zu Potidaias Tributpflicht; Einzelzahlen der Truppe nur bei Thukydides) belegt. In `film.json` (Szene 1, Satz 4) war jedoch verkürzt behauptet, Perikles habe Megara „alle Häfen des Reiches“ gesperrt und Sparta daraufhin den Frieden für gebrochen erklärt: Tatsächlich beschloss die athenische Volksversammlung den Ausschluss vom **attischen Markt (*agora*) und den Reichshäfen** (Thuk. 1,67,4; 1,139,1; Tragweite zwischen Kagan 1969 und de Ste. Croix 1972 umstritten), und Sparta stimmte 432 v. Chr. nach Klagen Korinths, Megaras und Äginas sowie laut Thuk. 1,88 vor allem aus Furcht vor Athens Machtzuwachs für den Vertragsbruch.
   - *URLs:* https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_1 · https://www.atticinscriptions.com/inscription/OR148/ · https://en.wikisource.org/wiki/Acharnians · https://www.livius.org/articles/concept/megarian-decree/

3. **Kriegsbeginn in Plataiai im zeitigen Frühjahr 431 v. Chr. (`c07`)**
   - *Befund:* Der nächtliche Einbruch von etwas über 300 Thebanern unter den Böotarchen Pythangelos und Diemporos in Plataiai im Frühjahr 431 v. Chr. ist durch Thukydides 2,2–6, Diodor 12,41–42 und Pseudo-Demosthenes (*Gegen Neaira* 59,99–101) belegt. Während Thukydides (2,5,7, gestützt durch [Demosth.] 59,100–101) die Hinrichtung von 180 gefangenen Thebanern berichtet, überliefert Diodor (12,41,6–42,1 nach Ephoros) eine abweichende Version über eine Herausgabe der Gefangenen; die genaue Zahl 180 steht allein bei Thukydides.
   - *URLs:* https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_2 · https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Diodorus_Siculus/home.html

4. **Bündniskatalog und Neutralitäten im Frühjahr 431 v. Chr. (`c08`–`c10`, `c13`, `c16`, `c17`)**
   - *Befund:* Die Zuordnung der 44 Kartenregionen für das Frühjahr 431 v. Chr. stimmt mit Thukydides 2,9 (ergänzt durch Diodor 12,42,4–5 und die attischen Tributlisten) überein: Argos neutral (30-jähriger Frieden mit Sparta von 451 v. Chr., Thuk. 5,14,4), Achaia außer Pellene anfangs neutral (Detail zu Pellene nur bei Thuk. 2,9,2), Melos und Thera außerhalb des Seebunds, Chios und Lesbos autonome Schiffsbündner, Zakynthos bereits im Frühjahr 431 bei Athen, Kephallenias vier Städte erst im Sommer 431 kampflos beigetreten (allein bei Thuk. 2,30,2), Makedonien (Perdikkas II.) und das Odrysenreich (Sitalkes) im zeitigen Frühjahr 431 noch außerhalb der Kriegsbündnisse (Verhandlungen durch Nymphodoros erst im Sommer 431, Thuk. 2,29).
   - *URLs:* https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_2 · https://www.atticinscriptions.com/inscription/IGI3/259 · https://www.britannica.com/place/Cephallenia

5. **Verfassung des Böotischen Bundes: Thebens Bezirke 431 vs. ab 427 v. Chr. (`c11`)**
   - *Befund (eigener Fehlerfund):* `dossier.md` (Z. 28) und `sources.json` (`c11`) schrieben ohne zeitliche Differenzierung, Theben habe vier der elf Bundesbezirke und vier der elf Böotarchen gestellt. Laut *Hellenica Oxyrhynchia* 16,3 (19,3) entfielen jedoch nur **zwei** dieser vier Bezirke auf die Stadt Theben selbst und **zwei weitere auf Plataiai, Skolos, Erythrai, Skaphai** und die früher mit Plataiai verbundenen Orte. Zu Spielbeginn im **Frühjahr 431 v. Chr.** war Plataiai noch unabhängig und mit Athen verbündet; Theben kontrollierte vier der elf Bezirke erst **nach der Einnahme und Zerstörung Plataiais 427 v. Chr.**
   - *URLs:* https://topostext.org/work/89 · https://www.britannica.com/topic/Boeotian-League

6. **Spartanisches Doppelkönigtum 431 v. Chr. (`c12`)**
   - *Befund:* Bestätigt durch Thukydides (2,10–12; 2,21; 3,26,2; 5,16,1–3) und Plutarch (*Perikles* 22–23; 33): Der Eurypontide Archidamos II. führte 431 v. Chr. das Bundesheer, während der Agiade Pleistoanax nach seinem Rückzug aus Attika 446/445 v. Chr. im Exil am Lykaion lebte (Rückberufung im 19. Jahr, 427/426 v. Chr.) und sein Bruder Kleomenes für den unmündigen Pausanias die Regentschaft führte.
   - *URLs:* https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_2 · https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_5 · https://en.wikisource.org/wiki/Plutarch%27s_Lives_(Clough)/Life_of_Pericles

7. **Mittelaufstellung des Perikles 431 v. Chr. (`c15`)**
   - *Befund:* Die in `dossier.md` ausdrücklich nach Thukydides (2,13,3–8) zitierten Zahlen (300 seeklare Trieren, 13 000 Feldhopliten, 16 000 Mann Wach- und Mauerbesatzung, 1 200 Reiter einschl. berittener Bogenschützen, 1 600 Fußbogenschützen, rund 600 Talente jährlicher Bundeseinkünfte, 6 000 Talente gemünztes Silber auf der Akropolis von vormals höchstens 9 700 Talenten) stimmen exakt mit Thukydides überein; Diodor 12,40,1–4 überliefert nach Ephoros leicht abweichende Parallelzahlen (u. a. 460 Talente Tribut).
   - *URLs:* https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_2 · https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Diodorus_Siculus/home.html

8. **Seuche von Athen (430–426 v. Chr.), Verlustzahlen (Thuk. 3,87,3) und Erregerstreit (`c28`)**
   - *Befund (eigener Fehlerfund):* `dossier.md` (Z. 36) behauptete fälschlich, **„allein beim zweiten Ausbruch 427/426 v. Chr.“** verzeichne Thukydides mindestens 4 400 tote Hopliten und 300 Reiter. Tatsächlich zieht Thukydides in 3,87,1–3 die **Gesamtbilanz beider Seuchenwellen** (des zweijährigen ersten Ausbruchs ab 430 und des einjährigen zweiten Ausbruchs ab Winter 427/426 v. Chr.). Die Zahlen 4 400 und 300 sind allein bei Thukydides überliefert. Der Erreger bleibt umstritten: Die Typhus-Hypothese von Papagrigorakis u. a. (2006, PMID 16412683) wurde von Shapiro u. a. (2006, PMID 16730469) methodisch widerlegt bzw. bestritten.
   - *URLs:* https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_3 · https://pubmed.ncbi.nlm.nih.gov/16412683/ · https://pubmed.ncbi.nlm.nih.gov/16730469/

9. **Kapitulation Potidaias (Winter 430/429 v. Chr.) und Seesiege Phormions (429 v. Chr.) (`c04`, `c29`)**
   - *Befund (eigener Fehlerfund):* Während `spec.json` und `dossier.md` die Übergabe Potidaias korrekt in den **Winter 430/429 v. Chr.** (Thuk. 2,70,1) setzen, verengte `film.json` (Szene 2, Satz 4) das Datum unbelegt auf **„Anfang 429 v. Chr.“**. Phormions zwei Seesiege vom Stützpunkt Naupaktos aus im Sommer 429 v. Chr. (Thuk. 2,83–92; Diod. 12,48) sind korrekt.
   - *URLs:* https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_2 · https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Diodorus_Siculus/home.html

10. **Abfall und Bestrafung Mytilenes (428–427 v. Chr.) (`c31`)**
    - *Befund:* Aufhebung des ersten Totalhinrichtungsbeschlusses am Folgetag, Hinrichtung von „etwas mehr als 1 000“ als Hauptschuldige geltenden Männern auf Antrag Kleons und Aufteilung des Landes auf Lesbos (außer Methymna) in 3 000 Kleruchie-Lose (300 für die Götter, 2 700 für athenische Kleruchen) stimmen mit Thukydides 3,36–50 und Diodor 12,55,8–10 überein (wobei Diodor über Ephoros von Thukydides abhängt; die Debatte um die Textzahl 1 000 wird in `dossier.md` Streitfrage 5 korrekt genannt).
    - *URLs:* https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_3 · https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Diodorus_Siculus/home.html

11. **Kapitulation und Zerstörung Plataiais im Sommer 427 v. Chr. (`c32`)**
    - *Befund:* Die „kurze Frage“ der fünf spartanischen Richter, die Hinrichtung von mindestens 200 Plataiern und 25 Athenern, die Versklavung der Frauen und die Schleifung der Stadt auf Betreiben Thebens sind durch Thukydides 3,52–68 sowie unabhängig in der attischen Rednerüberlieferung (Isokrates, *Plataikos* Or. 14; [Demosthenes] 59,103) und bei Diodor 12,56,5–6 gesichert.
    - *URLs:* https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_3 · https://www.perseus.tufts.edu/hopper/text?doc=Perseus:text:1999.01.1448 · https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Diodorus_Siculus/home.html

12. **Pylos und Sphakteria (425 v. Chr.), Beuteschild (*IG* I³ 522) und Tributdekret des Thoudippos (*IG* I³ 71) (`c34`)**
    - *Befund:* Unabhängig voneinander durch Thukydides 4,3–41 und zwei zeitgenössische Originalinschriften bestätigt: den im Athener Agora-Museum erhaltenen erbeuteten Bronzeschild (*IG* I³ 522, Inv. B 262) und die Marmorstele der Tributneuveranlagung von 425/424 v. Chr. (*IG* I³ 71 / AIO 959). Präzisierung: Thukydides 4,38,5 nennt exakt 292 Lebendgefangene, davon **„etwa 120“** (*peri eikosi kai hekaton*) Spartiaten – nicht exakt 120.
    - *URLs:* https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_4 · https://www.atticinscriptions.com/inscription/IGi3/522 · https://www.atticinscriptions.com/inscription/AIO/959

13. **Helotie und die angebliche geheime Tötung von 2 000 Heloten (Thuk. 4,80) (`c36`)**
    - *Befund:* Die wirtschaftliche und militärische Abhängigkeit Spartas von den unterworfenen Heloten Lakoniens und Messeniens sowie der Einsatz freigelassener *Neodamodeis* sind zweifelsfrei belegt. Die Episode der rund 2 000 bekränzten und heimlich beseitigten Heloten (Thuk. 4,80,3–4; abhängig davon Diod. 12,67,4 und Plut. *Lykurg* 28,6) ist in der modernen Forschung umstritten (Cartledge 2002 vs. Paradiso 2004) und muss durchgängig als umstritten geführt werden (`status: "disputed"` in `sources.json`).
    - *URLs:* https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_4 · https://www.redalyc.org/journal/511/51155694017/html/ · https://www.britannica.com/topic/helot

14. **Delion (424 v. Chr.), Amphipolis (424/423 und 422 v. Chr.), Exil des Thukydides und Nikiasfrieden (421 v. Chr.) (`c37`)**
    - *Befund:* Sieg der Böoter unter Pagondas bei Delion (424), Einnahme von Amphipolis durch Brasidas (Winter 424/423), Tod von Kleon und Brasidas vor Amphipolis (422) und Abschluss des Nikiasfriedens im Frühjahr 421 v. Chr. gegen den Widerstand Böotiens, Korinths, Elis' und Megaras (Thuk. 4,89–108; 5,6–26; Diod. 12,68–75) sind gesichert; in `dossier.md` war jedoch „für zwanzig Jahre verbannt“ ungenau, da Thukydides (5,26,5) von einem faktisch zwanzig Jahre (424–404 v. Chr.) dauernden Exil spricht.
    - *URLs:* https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_4 · https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_5 · https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Diodorus_Siculus/home.html

15. **Viererbund 420 v. Chr. (*IG* I³ 83), Mantineia 418 v. Chr. und Unterwerfung von Melos 416/415 v. Chr. (`c09`, `c38`, `c39`)**
    - *Befund:* Der Viererbund Athens mit Argos, Mantineia und Elis (420 v. Chr.) ist sowohl bei Thukydides 5,47 als auch auf dem erhaltenen Marmorfragment *IG* I³ 83 überliefert; Agis' II. Sieg bei Mantineia 418 v. Chr. ebenso. Zu **Melos 416/415 v. Chr.** sind Belagerung, Tötung der erwachsenen Männer, Versklavung der Frauen und Kinder sowie Ansiedlung von 500 athenischen Kolonisten durch Thukydides 5,84–116 und Xenophon (*Hellenika* 2,2,3; 2,2,9) gesichert. Unhaltbar vereinfacht war jedoch die Formel **„ohne Kriegsgrund die neutrale Insel Melos“** (`dossier.md` Z. 38, `film.json` Szene 5, Satz 3): Laut Thukydides 3,91 und **5,84,2** war Melos nach Nikias' Plünderungszug von 426 v. Chr. „in offenen Krieg eingetreten“ (*es polemon phaneron katestesan*), Athen veranlagte Melos 425/424 v. Chr. mit 15 Talenten (*IG* I³ 71), und die lakonische Kriegskasseninschrift (*IG* V 1, 1 / RO 151) verzeichnet zwei Silberzahlungen der Melier an Sparta, deren Datierung (um 427 v. Chr. nach Loomis 1992 vs. um 416 v. Chr. oder später) in der Forschung umstritten ist.
    - *URLs:* https://www.atticinscriptions.com/inscription/IGI3/83 · https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_5 · https://en.wikisource.org/wiki/Hellenica_(Dakyns)/Book_2 · https://bmcr.brynmawr.edu/1992/1992.06.12/

16. **Sizilische Expedition (415–413 v. Chr.) und Gefangene in den Latomien von Syrakus (`c24`, `c40`)**
    - *Befund:* Hilfegesuch Segestas gegen Selinus, Hermenfrevel und Flucht des Alkibiades nach Sparta, Stützpunkt Katane, Neutralität von Akragas und Rhegion, Eingreifen des Gylippos 414 v. Chr., Verlust von über 200 Trieren (134 der ersten und 73 der zweiten Flotte, Thuk. 6,43; 7,42), Hinrichtung von Nikias und Demosthenes sowie Einsperrung von mindestens 7 000 Gefangenen in den Steinbrüchen sind durch Thukydides Buch 6–7 sowie die auf sizilischer Tradition (Philistos/Timaios) fußenden Berichte Diodors (13,2–33) und Plutarchs (*Nikias* 28–29) unabhängig voneinander bestätigt. Beim Schicksal der Überlebenden differenzieren Thuk. 7,87,3–4 und Plut. *Nikias* 29 (Verkauf fast aller Überlebenden, vereinzelte Freilassungen/Fluchten).
    - *URLs:* https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_6 · https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_7 · https://en.wikisource.org/wiki/Plutarch%27s_Lives_(Clough)/Nicias

17. **Befestigung Dekeleias (Frühjahr 413 v. Chr.), Laureion-Bergbau und Überfall auf Mykalessos (`c41`, `c54`)**
    - *Befund:* Die dauerhafte Besetzung Dekeleias durch Agis II., die Lähmung des attischen Landbaus und Silberbergbaus in Laureion sowie die Bereicherung Böotiens durch Beute und billig aufgekaufte entflohene Sklaven sind unabhängig voneinander durch Thukydides (7,19; 7,27–28), die *Hellenica Oxyrhynchia* 17 (12) und die erhaltenen Erzwäschen von Soureza dokumentiert (die konkrete Schätzung „mehr als 20 000“ stammt allein aus Thuk. 7,27,5 und ist im Film bereits ausdrücklich „nach Thukydides“ markiert). Das Massaker entlassener thrakischer Söldner unter Diitrephes in Mykalessos (einschl. der Knabenschule) wird von Thukydides 7,29–30 und Pausanias 1,23,3 bezeugt.
    - *URLs:* https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_7 · https://topostext.org/work/89 · https://www.theoi.com/Text/Pausanias1B.html · https://commons.wikimedia.org/wiki/File:Level_Washery_in_Soureza_Lavrion_Greece.jpg

18. **Persisch-spartanische Verträge (412/411 v. Chr.), Abfall der Bundesgenossen, Umsturz von 411 v. Chr. und Kyzikos (410 v. Chr.) (`c25`, `c42`, `c43`)**
    - *Befund (eigener Fehlerfund):* `spec.json`, `dossier.md` und `sources.json` (`c43`) verlegten alle drei Verträge zwischen Sparta und Tissaphernes von 412/411 v. Chr. pauschal „nach Milet“; laut Thukydides **8,58,1** wurde der dritte Vertrag jedoch ausdrücklich **in der Mäanderebene** (*en to Maiandrou pedio*) geschlossen. Zudem regierte in Daskyleion 431 v. Chr. noch **Pharnakes II.** (Thuk. 2,67,1; 5,1), ehe ihm um 413 v. Chr. sein Sohn **Pharnabazos II.** folgte. Der Abfall von Chios (Sommer 412), der drei Poleis von Rhodos (Winter 412/411; Synoikismos 408/407 nach Diod. 13,75,1) und Euböas (Spätsommer 411), der Umsturz der Vierhundert, die demokratische Flotte vor Samos sowie die Siege bei Kynossema (411) und Kyzikos (410) sind gesichert.
    - *URLs:* https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_8 · https://www.iranicaonline.org/articles/ciothrafarnah · https://www.iranicaonline.org/articles/dascylium · https://en.wikisource.org/wiki/Hellenica_(Dakyns)/Book_1

19. **Kyros der Jüngere (ab 407 v. Chr.), Notion (407/406 v. Chr.), Arginusen (406 v. Chr.) und Aigospotamoi (405 v. Chr.) (`c44`, `c45`)**
    - *Befund:* Entsendung Kyros' des Jüngeren nach Sardes 407 v. Chr. und Subsidien für Lysander sind durch Xenophon (*Hell.* 1,5,1–7) und *Encyclopædia Iranica* gesichert. Das Gefecht von Notion wird in der Forschung je nach Chronologie auf **407 oder Anfang 406 v. Chr. (`407/406 v. Chr.`)** datiert (nicht sicher allein 406). Der Sammelprozess und die Hinrichtung der sechs heimgekehrten Arginusen-Strategen trotz des Einspruchs des Prytanen Sokrates sind unabhängig durch Xenophon (*Hell.* 1,7,1–35), Platon (*Apologie* 32b) und Diodor (13,101–103) bestätigt. Bei Aigospotamoi (Spätsommer 405 v. Chr.) floh Konon laut Xenophon (*Hell.* 2,1,28–29) mit neun Schiffen insgesamt – acht fuhren mit ihm zu Euagoras nach Zypern, die *Paralos* nach Athen –; für die auf Bundesbeschluss hingerichteten athenischen Gefangenen nennt Xenophon keine Zahl, Plutarch (*Lysander* 11,6; 13,1) **3 000** und Pausanias (9,32,9) **4 000** Mann.
    - *URLs:* https://en.wikisource.org/wiki/Hellenica_(Dakyns)/Book_1 · https://en.wikisource.org/wiki/Hellenica_(Dakyns)/Book_2 · https://en.wikisource.org/wiki/Apology_(Jowett) · https://www.iranicaonline.org/articles/cyrus-vi-younger/ · https://en.wikisource.org/wiki/Plutarch%27s_Lives_(Clough)/Lysander · https://www.theoi.com/Text/Pausanias9B.html

20. **Kapitulation Athens (Frühjahr 404 v. Chr.), Herrschaft der Dreißig (404–403 v. Chr.), Samier-Stele (*IG* I³ 127 / *IG* II² 1) und Ausblick bis zum Königsfrieden (387/386 v. Chr.) (`c47`, `c48`, `c50`, `c55`)**
    - *Befund:* Hungerblockade, Ablehnung der Zerstörungsforderung Korinths und Thebens durch Sparta, Friedensbedingungen (Schleifung der Langen Mauern und Piräus-Befestigungen, Auslieferung bis auf zwölf Schiffe, Rückkehr der Verbannten, Heeresfolge), rund 1 500 ohne Verfahren Getötete unter den Dreißig (*Athenaion Politeia* 35,4; Xen. *Hell.* 2,3–4), demokratische Rückkehr unter Thrasybulos und Amnestie 403 v. Chr., Bürgerrechtsverleihung an Samos 405/404 v. Chr. mit Erneuerung auf der erhaltenen Marmorstele 403/402 v. Chr. (AIO 796) sowie Korinthischer Krieg (395–387/386 v. Chr.) und Königsfrieden (387/386 v. Chr., Xen. *Hell.* 5,1,31) sind durch mehrere unabhängige Quellen gesichert.
    - *URLs:* https://en.wikisource.org/wiki/Hellenica_(Dakyns)/Book_2 · https://en.wikisource.org/wiki/Athenian_Constitution · https://www.atticinscriptions.com/inscription/AIO/796 · https://en.wikisource.org/wiki/Hellenica_(Dakyns)/Book_5 · https://www.iranicaonline.org/articles/greece-i/

---

## Teil II: Einzelentscheid aller Punkte aus `check-a.md` sowie der Zusatzfunde aus Check B

### A. Entscheidungen zu Abschnitt 1 von `check-a.md` (Fehler F1–F6)

#### Punkt F1: „Drei Verträge in Milet“ (412/411 v. Chr.)
- **Wer hatte recht?** **Check A** (übereinstimmend mit dem unabhängigen Befund von Check B).
- **Warum?** Thukydides überliefert in Buch 8 drei Vertragsfassungen zwischen Sparta und Tissaphernes (8,18; 8,37; 8,58). Während der erste Vertrag im Sommer 412 v. Chr. nach dem Abfall Milets mit Chalkideus geschlossen wurde und der zweite im Winter 412/411 v. Chr. im Raum Milet/Ionien ausgehandelt wurde, nennt die Präambel des dritten Vertrags (Frühjahr 411 v. Chr., Thuk. 8,58,1) ausdrücklich die **Mäanderebene** (*en to Maiandrou pedio*) als Abschlussort. „Drei Verträge in Milet“ ist für den dritten Vertrag unzutreffend.
- **URLs:**
  - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_8
  - https://www.iranicaonline.org/articles/ciothrafarnah
  - https://www.iranicaonline.org/articles/greece-i/
- **Umsetzung:** Berichtigt in `spec.json` (Region `ionien`), `dossier.md` (*Die Seiten*, *Verlauf Phase 4*, *Entscheidende Momente*, *Bündnisse als Teams*), `quellen.md` (`peloponnes` Nr. 7) und `sources.json` (`c43`, Status `corrected`). (`film.json` Szene 7, Satz 3 bezieht sich nur auf die Zusage von 412 v. Chr. in Milet und sprach nie von drei dortigen Verträgen.)

#### Punkt F2: Pestsummen „allein beim zweiten Ausbruch 427/426 v. Chr.“ (Thuk. 3,87,3)
- **Wer hatte recht?** **Check A** (übereinstimmend mit dem unabhängigen Befund von Check B).
- **Warum?** Thukydides 3,87,1–3 fasst anlässlich des Wiederaufflammens der Seuche im Winter 427/426 v. Chr. die Gesamtdauer beider Seuchenzüge (zwei Jahre beim ersten Mal, ein Jahr beim zweiten Mal) zusammen und beziffert daraufhin die **kumulativen Gesamtverluste** Athens durch die Epidemie auf mindestens 4 400 Hopliten aus den Stammrollen, 300 Reiter und eine unermittelbare Zahl der übrigen Bevölkerung (dazu gehörten bereits die 1 050 vor Potidaia gestorbenen Hopliten aus Thuk. 2,58,3). Die Formulierung „allein beim zweiten Ausbruch“ in `dossier.md` war falsch.
- **URLs:**
  - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_3
  - https://www.britannica.com/event/Peloponnesian-War
- **Umsetzung:** Berichtigt in `dossier.md` (*Verlauf Phase 1*) und präzisiert in `sources.json` (`c28`).

#### Punkt F3: Satrap von Daskyleion im Jahr 431 v. Chr. (Pharnakes II. vor Pharnabazos II.)
- **Wer hatte recht?** **Check A**.
- **Warum?** Im Frühjahr 431 v. Chr. amtierte in Daskyleion (Hellespontisches Phrygien) **Pharnakes II.**, bezeugt bei Thukydides 2,67,1 (Sommer 430 v. Chr.) und 5,1 (422 v. Chr.). Sein Sohn **Pharnabazos II.** trat erst um/kurz vor 413 v. Chr. als Satrap hervor (Thuk. 8,6,1). Während `sources.json` (`c25`) allgemein die Pharnakiden-Dynastie nannte, stellte `dossier.md` („431 Pissuthnes ... und Daskyleion (Pharnabazos)“) Pharnabazos missverständlich in eine Reihe mit dem Stichjahr 431 v. Chr., und in `spec.json` / `story.json` fehlte Pharnakes II. in der Anführerzeile Persiens.
- **URLs:**
  - https://www.iranicaonline.org/articles/dascylium
  - https://www.britannica.com/biography/Pharnabazus
  - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_2
  - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_8
- **Umsetzung:** Berichtigt in `dossier.md` (*Die Seiten – Perserreich*), `spec.json` (`sides` `persien.leader` sowie `daskyleion.note`), `story.json` (`briefing.sides` `persien.leader`), `story-peloponnes.json` (englische und japanische Übersetzung) und `sources.json` (`c25`, Status `corrected`).

#### Punkt F4: Megarisches Psephisma und Kriegsbeschluss Spartas (`film.json` Szene 1, Satz 4)
- **Wer hatte recht?** **Check A** (übereinstimmend mit dem unabhängigen Befund von Check B).
- **Warum?** Erstens schloss der Beschluss der athenischen Volksversammlung die Megarer sowohl vom **attischen Markt (*agora*)** als auch von **allen Häfen des Seereichs** aus (Thuk. 1,67,4; 1,139,1). Zweitens erklärte Sparta den Dreißigjährigen Frieden 432 v. Chr. nicht allein wegen Megara für gebrochen, sondern nach den Beschwerden Korinths (Kerkyra, Potidaia), Megaras und Äginas – und nach Thukydides' Urteil (1,88) vor allem aus Furcht vor Athens wachsender Macht.
- **URLs:**
  - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_1
  - https://www.livius.org/articles/concept/megarian-decree/
  - https://www.britannica.com/event/Peloponnesian-War
- **Umsetzung:** Berichtigt in `film.json` (Szene 1, Satz 4: *„Als Athen den Bürgern von Megara Markt und Häfen des Reiches sperrt, erklärt Sparta nach Klagen der Verbündeten den Frieden für gebrochen.“*) und samt englischer und japanischer Übersetzung in `story-peloponnes.json`.

#### Punkt F5: Exil des Thukydides („für zwanzig Jahre verbannt“)
- **Wer hatte recht?** **Check A**.
- **Warum?** Thukydides 5,26,5 schreibt, es sei ihm widerfahren, nach seinem Kommando vor Amphipolis zwanzig Jahre lang seinem Vaterland fern im Exil zu leben (*pheugein ten emautou ete eikosi*, 424–404 v. Chr., bis zur Rückkehr nach Kriegsende). Es war keine auf zwanzig Jahre befristete Strafe.
- **URLs:**
  - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_5
  - https://www.livius.org/sources/about/peloponnesian-war/
- **Umsetzung:** Berichtigt in `dossier.md` (*Verlauf Phase 1*: *„zwanzig Jahre im Exil leben musste“*) und `sources.json` (`c37`, Status `corrected`).

#### Punkt F6: Verfassername des Iranica-Artikels „Cyrus vi. Cyrus the Younger“
- **Wer hatte recht?** **Check A**.
- **Warum?** Der Artikel *«CYRUS vi. Cyrus the Younger»* in der *Encyclopædia Iranica* wurde von **Rüdiger Schmitt** verfasst (M. A. Dandamayev wird dort nur in der Literatur zitiert).
- **URLs:**
  - https://www.iranicaonline.org/articles/cyrus-vi-younger/
- **Umsetzung:** Verfassername und URL in `dossier.md` (Quellen Nr. 14) berichtigt; URL ebenfalls in `sources.json` (`c44`) und `quellen.md` (`peloponnes` Nr. 8) korrigiert.

---

### B. Entscheidungen zu Abschnitt 2 von `check-a.md` (Quellen und URLs 2.1–2.5)

#### Punkte 2.1 und 2.2: Fehlerhafte Iranica-URLs für Tissaphernes und Kyros den Jüngeren
- **Wer hatte recht?** **Check A**.
- **Warum?** Die Prüfung auf `iranicaonline.org` bestätigt, dass `cirafarnah-elamite/` und `cyrus-younger` Fehlpfade waren; die aktiven Artikeladressen lauten `https://www.iranicaonline.org/articles/ciothrafarnah` und `https://www.iranicaonline.org/articles/cyrus-vi-younger/`. Check A übersah allerdings, dass dieselben beiden Fehl-URLs auch in `web/static/story/quellen.md` (Nr. 7 und Nr. 8) standen.
- **URLs:**
  - https://www.iranicaonline.org/articles/ciothrafarnah
  - https://www.iranicaonline.org/articles/cyrus-vi-younger/
- **Umsetzung:** In `dossier.md` (Nr. 14), `sources.json` (`c43`, `c44`) **und** `quellen.md` (`peloponnes` Nr. 7 und 8) korrigiert.

#### Punkt 2.3: 16 Einträge mit `"url": null` in `sources.json` und reine Domainnennungen in `dossier.md`
- **Wer hatte recht?** **Check A** (übereinstimmend mit Check B).
- **Warum?** Alle sechzehn fehlenden Einzelseiten-URLs ließen sich über Fachportale direkt ermitteln bzw. durch geprüfte Primär- und Fachseiten ersetzen; nicht verifizierbare Pauschaltitel ohne Einzelseite (wie „Cephallenia in the Peloponnesian War“ auf ToposText) wurden durch real geprüfte Referenzseiten ersetzt.
- **URLs (Auswahl der neu eingesetzten Direktbelege):**
  - https://www.atticinscriptions.com/inscription/IGI3/259 (`c01`)
  - https://www.atticinscriptions.com/inscription/OR148/ (`c03`)
  - https://en.wikisource.org/wiki/Acharnians und https://www.livius.org/articles/concept/megarian-decree/ (`c05`)
  - https://www.atticinscriptions.com/inscription/IGI3/83 (`c09`)
  - https://topostext.org/work/89 und https://www.britannica.com/topic/Boeotian-League (`c11`, `c41`)
  - https://en.wikisource.org/wiki/The_History_of_Herodotus_(Rawlinson)/Book_6 und https://www.atticinscriptions.com/inscription/IGII311032/ (`c14`)
  - https://www.britannica.com/place/Cephallenia (`c16`)
  - https://www.atticinscriptions.com/inscription/OR150/ und https://www.atticinscriptions.com/inscription/IGII2110/ (`c18`)
  - https://www.britannica.com/place/Crete (`c20`)
  - https://www.atticinscriptions.com/inscription/IGI3/53 und https://www.atticinscriptions.com/inscription/OR149B/ (`c22`)
  - https://www.iranicaonline.org/articles/anatolia-i (`c26`)
  - https://pubmed.ncbi.nlm.nih.gov/16412683/ und https://pubmed.ncbi.nlm.nih.gov/16730469/ (`c28`)
  - https://en.wikisource.org/wiki/The_History_of_Herodotus_(Rawlinson)/Book_7 (`c30`)
  - https://www.redalyc.org/journal/511/51155694017/html/ und https://www.britannica.com/topic/helot (`c36`)
  - https://www.theoi.com/Text/Pausanias1B.html (`c41`)
  - https://www.britannica.com/biography/Dionysius-I (`c46`)
  - https://en.wikisource.org/wiki/Athenian_Constitution (`c48`, `c52`)
  - https://www.theoi.com/Text/Pausanias5B.html (`c53`)
- **Umsetzung:** In `sources.json` gibt es keinen einzigen `url: null`-Eintrag mehr; `dossier.md` (Quellen Nr. 12, 13, 17, 18) nennt nun ebenfalls die konkreten geprüften URLs und entfernt den überholten Entschuldigungshinweis am Dateiende.

#### Punkt 2.4: Angeblich nicht vorhandene Dateien `direction.json`, `pictures.md` und `quellen.md`
- **Wer hatte recht?** **Die Originalfassung von `sources.json` hatte recht; Check A irrte.**
- **Warum?** Alle drei Dateien sind im Repository vorhanden (`content/scenarios/peloponnes/film/direction.json`, `content/scenarios/peloponnes/pictures.md`, `web/static/story/quellen.md`). Check A hatte nur seine vier Prüfdateien eingesehen und daraus fälschlich auf das Fehlen dieser Dateien geschlossen.
- **URLs (in diesen Dateien belegte Objekte):**
  - https://www.atticinscriptions.com/inscription/AIO/796
  - https://www.atticinscriptions.com/inscription/IGII2/6217
  - https://www.metmuseum.org/art/collection/search/251812
- **Umsetzung:** Die Einträge `c49`–`c50` und `c53`–`c58` bleiben mit präzisierten Pfadangaben in `used_in` erhalten.

#### Punkt 2.5: Übrige aktive URLs
- **Wer hatte recht?** **Beide** (alle übrigen URLs auf Wikisource, LacusCurtius, AIO, Iranica, Livius, Britannica, World History Encyclopedia, Akropolismuseum, Met Museum und Wikimedia Commons wurden bestätigt).

---

### C. Entscheidungen zu Abschnitt 3 von `check-a.md` (Zweifelhaftes und Ungenauigkeiten 3.1–3.5)

#### Punkt 3.1: Melos „ohne Kriegsgrund“ (`film.json` Szene 5, Satz 3; `dossier.md` Phase 2; `spec.json` `melos`)
- **Wer hatte recht?** **Check A** (vertieft durch den epigraphischen Befund von Check B).
- **Warum?** Im Frühjahr 431 v. Chr. gehörte Melos nicht zum Seebund (`holder: "neutral"` in `spec.json` ist für 431 v. Chr. völlig korrekt). Doch für 416/415 v. Chr. ist „ohne Kriegsgrund die neutrale Insel Melos“ ungenau: Nikias hatte Melos bereits **426 v. Chr.** mit 60 Schiffen und 2 000 Hopliten angegriffen und verwüstet (Thuk. 3,91), worauf die Melier laut **Thukydides 5,84,2** „in offenen Krieg eintraten“ (*es polemon phaneron katestesan*); 425/424 v. Chr. setzte Athen Melos auf die Tributliste (*IG* I³ 71, 15 Talente), und die lakonische Kriegskasseninschrift (*IG* V 1, 1 / RO 151) verzeichnet melische Geldgaben an Sparta, deren Datierung (um 427 v. Chr. nach Loomis 1992 vs. 416 v. Chr. oder später) unter Althistorikern umstritten ist. Im Melierdialog 416 v. Chr. verzichteten die athenischen Gesandten allerdings ausdrücklich auf Rechtsvorwände (Thuk. 5,89), während die Melier anboten, bündnisfreie Freunde zu bleiben (5,94; 5,112).
- **URLs:**
  - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_3
  - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_5
  - https://www.atticinscriptions.com/inscription/AIO/959
  - https://bmcr.brynmawr.edu/1992/1992.06.12/
- **Umsetzung:** In `film.json` (Szene 5, Satz 3) geändert zu *„416 v. Chr. greift eine Flotte das bündnisfreie Melos erneut an und verlangt ohne Rechtsvorwand seine Unterwerfung.“* (samt `story-peloponnes.json`); in `spec.json` (`melos.note`), `dossier.md` (Phase 2 und Streitfragen), `quellen.md` (`peloponnes` Nr. 5) und `sources.json` (`c39`, Status `disputed` hinsichtlich der Vorkriegsneutralität / Datierung von *IG* V 1, 1) entsprechend differenziert.

#### Punkt 3.2: Schicksal der Überlebenden in den Steinbrüchen von Syrakus (`film.json` Szene 6, Satz 5; `dossier.md`)
- **Wer hatte recht?** **Check A** (Differenzierung berechtigt).
- **Warum?** Thukydides 7,87,3–4 berichtet, dass nach rund 70 Tagen die übrigen Verbündeten in die Sklaverei verkauft wurden, während Athener, Sizilier und Italioten insgesamt rund acht Monate in den Latomien litten; laut Diodor 13,33,1 und Plutarch (*Nikias* 29,1–2) wurde die große Mehrheit der Überlebenden versklavt (oft gebrandmarkt), einzelne kamen jedoch frei oder entkamen.
- **URLs:**
  - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_7
  - https://en.wikisource.org/wiki/Plutarch%27s_Lives_(Clough)/Nicias
- **Umsetzung:** In `film.json` (Szene 6, Satz 5: *„fast alle Überlebenden werden versklavt“*), `story-peloponnes.json`, `dossier.md` (*Gewalt*) und `sources.json` (`c40`) präzisiert.

#### Punkt 3.3: Zeitfolge der Abfälle von Chios, Rhodos und Euböa (`film.json` Szene 7, Satz 4)
- **Wer hatte recht?** **Check A**.
- **Warum?** Chios fiel im Sommer 412 v. Chr. ab (Thuk. 8,14), Rhodos im Winter 412/411 v. Chr. (nach julianischem Kalender Anfang 411 v. Chr., Thuk. 8,44) und Euböa im Spätsommer 411 v. Chr. (Thuk. 8,95). „Chios, Rhodos und im Jahr darauf auch Euböa“ ist nach moderner Jahreszählung missverständlich.
- **URLs:**
  - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_8
  - https://www.britannica.com/event/Peloponnesian-War
- **Umsetzung:** In `film.json` (Szene 7, Satz 4) geändert zu *„Chios, bald darauf Rhodos und 411 v. Chr. auch Euböa fallen von der geschwächten Seemacht ab.“* (samt `story-peloponnes.json`).

#### Punkt 3.4: Datierung der Samier-Urkundenstele (`story.json` Fakten, Satz 10)
- **Wer hatte recht?** **Check A**.
- **Warum?** Die Verleihung des athenischen Bürgerrechts an die demokratischen Samier erfolgte **405/404 v. Chr.** nach Aigospotamoi unter Archon Alexias (*IG* I³ 127, mit Aufstellungsbefehl auf Stein); nach Beseitigung unter den Dreißig wurde das Dekret **403/402 v. Chr.** unter Archon Eukleides bestätigt und gemeinsam mit zwei neuen Beschlüssen auf der erhaltenen Reliefstele (*IG* II² 1, Akropolismuseum Inv. 1333, AIO 796) neu eingemeißelt.
- **URLs:**
  - https://www.atticinscriptions.com/inscription/AIO/796
  - https://www.theacropolismuseum.gr/en/content/from-5th-century-bc-end-antiquity
- **Umsetzung:** In `story.json` (Fakten) und `story-peloponnes.json` präzisiert (*„Noch 405 v. Chr. verlieh Athen den Samiern das eigene Bürgerrecht; die 403/402 v. Chr. erneuerte Marmorstele ist erhalten.“*).

#### Punkt 3.5: Ausweisung der Forschungsstreitfragen in `dossier.md`
- **Wer hatte recht?** **Beide** (die Streitfragen 1–6 in `dossier.md` wurden bestätigt und um die Kontroversen zu *IG* V 1, 1 / Melos sowie die abweichenden Gefangenenzahlen von Aigospotamoi ergänzt).

---

### D. Entscheidungen zu Abschnitt 5 von `check-a.md` (Kartenprüfung 5.1–5.3)

#### Punkt 5.1: Doppelte Nennung von Kyzikos in `troas` und der Seegrenze `chersones`–`daskyleion` (`spec.json`)
- **Wer hatte recht?** **Check A**.
- **Warum?** Da Kyzikos durch den Stützpunkt `[27.60, 40.32]`, die Schlachtmarke `Kyzikos 410` (`27.88, 40.39`) und den Regionstext zu `troas` (*Troas und Hellespont*, entsprechend Athens hellespontischem Tributbezirk) gezogen ist, widersprach sich die Nennung von Kyzikos im Grenzkommentar `chersones`–`daskyleion` (Z. 621).
- **URLs:**
  - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_8
  - https://en.wikisource.org/wiki/Hellenica_(Dakyns)/Book_1
- **Umsetzung:** Grenzkommentar `chersones`–`daskyleion` in `spec.json` berichtigt zu *„Propontis und Bosporus zwischen Perinthos, Byzantion und Kalchedon“*.

#### Punkt 5.2: Direkte Seegrenze `syrakus`–`lakonien` über das Ionische Meer (`spec.json` Z. 593)
- **Wer hatte recht?** **Die Originalfassung von `spec.json` hatte recht; Check A irrte.**
- **Warum?** Check A nahm an, peloponnesische Verbände seien stets nur die Küste entlang über Kerkyra und Taras nach Sizilien gefahren (wie Gylippos 414 v. Chr., Thuk. 6,104 – eine Route, die auf der Karte ohnehin über `kerkyra`–`taras`–`rhegion`–`katane`/`syrakus` existiert). **Thukydides 7,19,3–4** bezeugt jedoch ausdrücklich, dass Sparta und Böotien im Frühjahr 413 v. Chr. Lastschiffe mit 600 Heloten/Neodamodeis unter Ekkritos und 300 Böotern **von Kap Tainaron in Lakonien aus unmittelbar auf das offene Meer (*apo Tainarou tes Lakonikes es to pelagos*)** nach Sizilien schickten, um die athenische Küstenwache bei Naupaktos und Kerkyra zu umgehen (und 7,50,1–2 belegt eine weitere Hochseeüberfahrt peloponnesischer Truppen über Libyen nach Sizilien).
- **URLs:**
  - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_7
- **Umsetzung:** Seegrenze `syrakus`–`lakonien` beibehalten und ihren `note`-Vermerk in `spec.json` auf die belegte Hochseeroute ab Kap Tainaron (413 v. Chr., Thuk. 7,19,3–4) präzisiert.

#### Punkt 5.3: Regionale Vereinfachungen (Naupaktos/Westlokris, Ägina, Chalkidike) und Koordinaten
- **Wer hatte recht?** **Beide bei den Koordinaten (alle bestätigt); bei den Regionalzuschnitten ist `spec.json` spielmechanisch begründet, Check As Hinweis auf transparente Dokumentation wird übernommen.**
- **Warum?** Bei 44 Regionen lassen sich Kleinstenklaven wie das Hafenstädtchen Naupaktos oder die Insel Ägina nicht als eigene Risiko-Territorien schneiden, ohne unspielbare Mikrofelder zu erzeugen. `spec.json` erwähnt Naupaktos bereits bei `aitolien`, Amphissa bei der Grenze `phokis`–`aitolien` und Ägina bei `attika`–`argolis`. Zur vollständigen Transparenz werden Ägina (Vertreibung der Bewohner durch Athen im Sommer 431 v. Chr., Thuk. 2,27) sowie Naupaktos und die geteilte Haltung des westlichen (ozolischen) Lokris (Amphissa 431 bei Sparta laut Diod. 12,42,4; ozolische Lokrer 426 auf athenischer Seite laut Thuk. 3,95,3) zusätzlich in `dossier.md` (*Hinweise zur Karte*) und `spec.json` (`attika.note`) erläutert.
- **URLs:**
  - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_2
  - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_3
  - https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Diodorus_Siculus/home.html

---

### E. Entscheidungen zu Abschnitt 6 von `check-a.md` (Fehlende Perspektiven 6.1–6.5)

- **Wer hatte recht?** **Check A benennt berechtigte Lücken in `film.json` und `story.json`**, wobei `film.json` technisch an die 9 Szenen, die exakte Satzanzahl je Szene, die 180-Zeichen-Grenze und die ortsgebundene Kameraregie von `direction.json` gebunden ist.
- **Warum und wie umgesetzt?**
  1. **Helotie und spartanische Unterdrückung (6.1):** In `film.json` (Szene 3, Satz 4, Kamerafokus Pylos/Sphakteria in Messenien) wird Spartas Helotenherrschaft nun direkt benannt (*„425 v. Chr. nimmt Athen auf Sphakteria 292 Kämpfer gefangen, darunter rund 120 Spartiaten, und bedroht von Pylos Spartas Helotenherrschaft.“*, 139 Zeichen). Zusätzlich erhält `story.json` (`facts`) einen eigenen Eintrag zur Zwangsarbeit der Heloten in Lakonien/Messenien und zur umstrittenen Überlieferung über die heimliche Tötung von rund 2 000 Heloten (Thuk. 4,80).
  2. **Zwangsherrschaft gegenüber Seebund-Untertanen (6.2):** `story.json` (`facts`) wird um einen Eintrag zur drastischen Tributerhöhung von 425/424 v. Chr. (*IG* I³ 71) und zu Landenteignungen für athenische Kleruchen ergänzt.
  3. **Persische Eigeninteressen (6.4):** In `film.json` (Szene 7, Satz 3, Kamerafokus Milet/Sardes/Perserreich) wird das eigene Kriegsziel Dareios' II. – die Rückforderung der Tribute der kleinasiatischen Griechenstädte (Thuk. 8,5,5) – ausdrücklich genannt (*„412 v. Chr. fordert Dareios II. die Tribute Kleinasiens zurück; Sparta gibt Tissaphernes die Küstenstädte preis und erhält Geld für Schiffe.“*, 140 Zeichen).
  4. Alle neuen bzw. geänderten Sätze wurden wortgenau in `story-peloponnes.json` (Englisch und Japanisch) übertragen.
- **URLs:**
  - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_4
  - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_8
  - https://www.atticinscriptions.com/inscription/AIO/959
  - https://www.redalyc.org/journal/511/51155694017/html/

---

### F. Zusätzliche Befunde aus Check B (von Check A nicht beanstandet)

#### Punkt B1: Böotischer Bund – vier thebanische Bezirke erst nach 427 v. Chr. (`dossier.md`, `sources.json` `c11`)
- **Wer hatte recht?** **Check B** (Check A hatte in Abschnitt 4.3 die undifferenzierte Angabe fälschlich als bestätigt durchgewunken).
- **Warum?** Nach *Hellenica Oxyrhynchia* 16,3 (19,3) stellte Theben zwei Böotarchen für die eigene Stadt und zwei für das unterworfene Plataiai samt Skolos, Erythrai und Skaphai. Im Frühjahr 431 v. Chr. war Plataiai unabhängig und Verbündeter Athens; erst die Zerstörung und Einverleibung Plataiais 427 v. Chr. verschaffte Theben vier der elf Bundesbezirke.
- **URLs:** https://topostext.org/work/89 · https://www.britannica.com/topic/Boeotian-League
- **Umsetzung:** In `dossier.md` (*Die Seiten – Theben*) und `sources.json` (`c11`, Status `corrected`) zeitlich präzisiert.

#### Punkt B2: Übergabe Potidaias „Anfang 429 v. Chr.“ vs. „Im Winter 430/429 v. Chr.“ (`film.json` Szene 2, Satz 4)
- **Wer hatte recht?** **Check B** (von Check A übersehen).
- **Warum?** Thukydides 2,70,1 datiert die Übergabe des ausgehungerten Potidaia lediglich in den **Winter 430/429 v. Chr.** (*tou d' autou cheimonos*), was Ende 430 oder Anfang 429 v. Chr. einschließt.
- **URLs:** https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_2
- **Umsetzung:** In `film.json` (Szene 2, Satz 4: *„Im Winter 430/429 v. Chr. ergibt sich das ausgehungerte Potidaia, und Phormion sichert 429 von Naupaktos die Meerenge.“*) und `story-peloponnes.json` berichtigt.

#### Punkt B3: Datierung der Seeschlacht von Notion auf 407/406 v. Chr. (`dossier.md`, `sources.json` `c44`)
- **Wer hatte recht?** **Check B** (Check A hatte in Abschnitt 4.5 pauschal `406 v. Chr.` übernommen).
- **Warum?** Zwischen den Chronologien der Schlussjahre (Xenophon *Hell.* 1,5,11–15; Diodor 13,71) schwankt die Datierung von Notion in der Fachliteratur zwischen Spätjahr **407 v. Chr.** und Frühjahr **406 v. Chr.**
- **URLs:** https://en.wikisource.org/wiki/Hellenica_(Dakyns)/Book_1 · https://www.iranicaonline.org/articles/cyrus-vi-younger/
- **Umsetzung:** Auf `407/406 v. Chr.` in `dossier.md` (Phase 4) und `407/406 BC` in `sources.json` (`c44`, Status `corrected`) präzisiert.

#### Punkt B4: Zahlenpräzision bei Sphakteria (Thuk. 4,38,5) und Aigospotamoi (Plutarch vs. Pausanias; Konons Flucht)
- **Wer hatte recht?** **Check B**.
- **Warum?**
  1. Thukydides 4,38,5 beziffert den Anteil der Spartiaten unter den 292 Gefangenen von Sphakteria ausdrücklich mit **„etwa 120“** (*peri eikosi kai hekaton*).
  2. Für die nach Aigospotamoi 405 v. Chr. hingerichteten athenischen Bürger nennt Xenophon (*Hell.* 2,1,31–32) keine Zahl, Plutarch (*Lysander* 11,6; 13,1) **3 000** und Pausanias (9,32,9) **4 000** Mann. Gemäß dem Grundsatz in `quellen.md` (*„Strittige Zahlen nennt der Film als Schätzung oder als Spanne“*) wird diese Differenz sowohl im Film als auch in `dossier.md` und `quellen.md` offengelegt; zugleich wird Konons Flucht nach Xenophon (*Hell.* 2,1,28–29: acht Schiffe mit Konon nach Zypern, die *Paralos* nach Athen) in `dossier.md` eindeutig formuliert.
- **URLs:**
  - https://en.wikisource.org/wiki/History_of_the_Peloponnesian_War/Book_4
  - https://en.wikisource.org/wiki/Hellenica_(Dakyns)/Book_2
  - https://en.wikisource.org/wiki/Plutarch%27s_Lives_(Clough)/Lysander
  - https://www.theoi.com/Text/Pausanias9B.html
- **Umsetzung:** Präzisiert in `spec.json` (`messenien.note`), `dossier.md` (Phase 1, Phase 4, Entscheidende Momente, Gewalt, Streitfrage 5), `film.json` (Szene 3, Satz 4; Szene 8, Satz 4), `quellen.md` (`peloponnes` Nr. 3 und 8), `story-peloponnes.json` und `sources.json` (`c34`, `c45`).

#### Punkt B5: Strenge Quellenunabhängigkeit in `sources.json` (`confirmed` nur bei zwei unabhängigen Quellen)
- **Wer hatte recht?** **Check B** (Durchsetzung der Vorgabe *„confirmed only with two independent sources that really say it“*).
- **Warum?** In der Ausgangsfassung von `sources.json` trugen sämtliche 58 Einträge den Status `"confirmed"`, selbst dort, wo der eigene `note`-Text einräumte, dass allein Thukydides als unabhängiger antiker Zeuge vorliegt (und Diodor über Ephoros bzw. moderne Übersichten von Thukydides abhängen) oder wo es sich um offene Forschungsstreitfragen handelte.
- **Umsetzung in `sources.json`:**
  - `"confirmed"`: Nur dort vergeben, wo mindestens zwei **voneinander unabhängige** Quellen die Aussage tragen (z. B. Thukydides + zeitgenössische Steininschrift auf AIO, Münz-/Archäologiebefund, Aristophanes, Herodot, Platon, *Athenaion Politeia*, *Hellenica Oxyrhynchia*, Isokrates, Pausanias, sizilische Überlieferung bei Diodor 13 / Plutarch oder achämenidische Überlieferung in der *Encyclopædia Iranica*).
  - `"corrected"`: Bei den in Check B sachlich berichtigten Aussagen (`c11`, `c25`, `c37`, `c43`, `c44`), jeweils mit zwei geprüften unabhängigen Quellen.
  - `"disputed"`: Bei echten Forschungs- oder Quellenkontroversen (`c05` Megarisches Psephisma, `c27` Kalliasfrieden, `c28` Seuchenerreger, `c36` 2 000 Heloten, `c39` Melos' Vorkriegsstatus / Datierung von *IG* V 1, 1, `c45` Gefangenenzahl von Aigospotamoi 3 000 vs. 4 000).
  - `"written"`: Bei Aussagen, deren spezifischer Sachverhalt bzw. Einzelzahl im Kern auf **einer einzigen unabhängigen Primärquelle** (Thukydides) beruht, während Zweitbelege (Diodor/Ephoros oder Fachlexika) von Thukydides abhängen (`c07` Gefangenenzahl 180 gegenüber Diodors Abweichung, `c08` Ausnahme Pellenes, `c15` Einzelposten der Perikles-Rede, `c16` kampfloser Beitritt Kephallenias Sommer 431, `c19` thessalische Einzelkontingente 431/424, `c20` Angriff auf Kydonia 429, `c21` Feldzug gegen Stratos 429, `c29` Gefechte in Aitolien/Amphilochien, `c31` Zahl > 1 000 in Mytilene, `c33` Verlauf der *stasis* auf Kerkyra, `c35` Thyrea und Hysiai, `c49` Neuordnung Achaias Sommer 417) – jeweils mit ausdrücklichem Vermerk dieser Einzelquellenlage in `"note"`.
