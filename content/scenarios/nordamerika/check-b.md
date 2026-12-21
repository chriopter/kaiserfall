# CHECK B — Independent Verification and Source Settlement (`nordamerika`)

- **Scenario:** Der Siebenjährige Krieg in Nordamerika (`nordamerika`, 1754–1763)
- **Inspected files (read-only):**
  - `content/scenarios/nordamerika/film/film.json`
  - `content/scenarios/nordamerika/film/story.json`
  - `content/scenarios/nordamerika/spec.json`
  - `content/scenarios/nordamerika/dossier.md`
  - `content/scenarios/nordamerika/check-a.md` (`check.md` does not exist)
- **Updated files:** `content/scenarios/nordamerika/check-b.md` and `content/scenarios/nordamerika/sources.json` only. `film.json`, `story.json`, `spec.json`, and `dossier.md` were **not** modified.

---

## 1. Needed Corrections (`film.json`, `story.json`, `spec.json`, and `dossier.md`)

All replacement strings for `film.json` and `story.json` respect the length, punctuation, thin-space (`\u202f`), and pronunciation-dictionary (`direction.json` `say`) constraints enforced by `tests/story_check.mjs`.

### A. Core Game & Story Files (`film.json`, `story.json`, `spec.json`)

#### 1. `content/scenarios/nordamerika/film/film.json` — Scene 1, sentence 3 (line 12): 1750 British colonial population
- **File:** `content/scenarios/nordamerika/film/film.json` (scene 1 `"Wessen Land?"`, `"date": "um 1750"`, line 12)
- **Old German text:**
  `In den britischen Kolonien leben über 1,5 Millionen Menschen, darunter viele versklavte Afrikaner.`
- **New German text:**
  `In den britischen Kolonien leben bald 1,5 Millionen Menschen, darunter viele versklavte Afrikaner.`
- **Reason:** In 1750 proper, the thirteen British mainland colonies had roughly 1.17 million inhabitants (U.S. Census *Historical Statistics*, Series Z 1–19: 1,170,760 including ~236,420 enslaved Africans), reaching ~1.4–1.5 million only by the mid-1750s (and 1.59 million in 1760). `"bald 1,5 Millionen"` (or `"rund 1,5 Millionen"` for war's outbreak) avoids overstating the 1750 figure while preserving the ~20:1 demographic ratio.

#### 2. `content/scenarios/nordamerika/film/film.json` — Scene 2, sentence 4 (line 24): Jumonville Glen French dead
- **File:** `content/scenarios/nordamerika/film/film.json` (scene 2 `"Schüsse in der Schlucht"`, line 24)
- **Old German text:**
  `Wer zuerst schießt, ist unbekannt. Nach einer Viertelstunde sind dreizehn Franzosen tot.`
- **New German text:**
  `Wer zuerst schießt, ist unbekannt. Nach einer Viertelstunde sind zehn bis vierzehn Franzosen tot.`
- **Reason:** Primary and museum accounts diverge between 10 Frenchmen killed (Washington's dispatch of 29 May 1754 to Dinwiddie: 10 killed, 1 wounded, 21 prisoners) and 13–14 killed (later French reports and NPS tallies counting wounded killed after surrender). Per `web/static/story/quellen.md` (disputed figures given as a range), `"zehn bis vierzehn"` is historically exact.

#### 3. `content/scenarios/nordamerika/film/film.json` — Scene 8, sentence 3 (line 94): Cherokee towns destroyed (1760–1761)
- **File:** `content/scenarios/nordamerika/film/film.json` (scene 8 `"Cherokee und Havanna"`, line 94)
- **Old German text:**
  `Britische Truppen zerstören fünfzehn Städte und ihre Felder. Im Frieden von 1761 verlieren die Cherokee Jagdgebiete.`
- **New German text:**
  `Britische Truppen zerstören über fünfzehn Städte und ihre Felder. Im Frieden von 1761 verlieren die Cherokee Jagdgebiete.`
- **Reason:** Colonel James Grant's 1761 expedition alone burned 15 Middle and Out Towns and ~1,400–1,500 acres of crops, *after* Colonel Archibald Montgomery's 1760 campaign had already burned several Lower Cherokee towns (including Estatoe, Sugar Town, and Keowee).

#### 4. `content/scenarios/nordamerika/film/story.json` — `briefing.sides[0].leader` (line 22): British leadership 1754–1763
- **File:** `content/scenarios/nordamerika/film/story.json` (`briefing.sides[0].leader`, line 22)
- **Old German text:**
  `König Georg II., ab 1757 Minister William Pitt; dreizehn Kolonien`
- **New German text:**
  `König Georg II., ab 1760 Georg III.; 1757–1761 Minister William Pitt; dreizehn Kolonien`
- **Reason:** George II died on 25 October 1760 and was succeeded by George III (named in `film.json` scene 9 line 107; compare Spain's `"König Ferdinand VI., ab 1759 Karl III."`); William Pitt resigned in October 1761.

#### 5. `content/scenarios/nordamerika/film/story.json` — `closing[0]` (line 82): Cession of western Louisiana and New Orleans
- **File:** `content/scenarios/nordamerika/film/story.json` (`closing[0]`, line 82)
- **Old German text:**
  `Im Februar 1763 schloss man in Paris Frieden. Frankreich trat Kanada und das Land östlich des Mississippi an Großbritannien ab, das Land westlich davon ging an Spanien. Spanien gab Florida und erhielt Havanna zurück. Die indigenen Nationen wurden nicht gefragt. Noch im selben Jahr griffen viele von ihnen unter Führung von Obwandiyag (Pontiac) und anderen die britischen Forts an. Die Kriegsschulden führten zu Steuern, gegen die sich die Kolonien zwölf Jahre später erhoben.`
- **New German text:**
  `Im Februar 1763 schloss man in Paris Frieden. Frankreich trat Kanada und das Land östlich des Mississippi außer New Orleans an Großbritannien ab; das Land westlich davon samt New Orleans hatte es schon Ende 1762 an Spanien abgetreten. Spanien gab Florida und erhielt Havanna zurück. Die indigenen Nationen wurden nicht gefragt. Noch im selben Jahr griffen viele von ihnen unter Führung von Obwandiyag (Pontiac) und anderen die britischen Forts an. Die Kriegsschulden führten zu Steuern, gegen die sich die Kolonien zwölf Jahre später erhoben.`
- **Reason:** Western Louisiana and New Orleans were secretly ceded by France to Spain on 3 November 1762 in the Treaty of Fontainebleau—not in the February 1763 Treaty of Paris—and New Orleans (east of the Mississippi) was explicitly excluded from the cession to Great Britain (Treaty of Paris, Article 7).

#### 6. `content/scenarios/nordamerika/film/story.json` — `facts[1]` (line 86): Fort Necessity capitulation and Van Braam's translation
- **File:** `content/scenarios/nordamerika/film/story.json` (`facts[1]`, line 86)
- **Old German text:**
  `Bei der Übergabe von Fort Necessity unterschrieb Washington ein französisches Schriftstück, das von der Ermordung eines Offiziers sprach. Das Wort habe er nicht verstanden, sagte er später.`
- **New German text:**
  `Bei der Übergabe von Fort Necessity unterschrieb Washington ein französisches Schriftstück, das von der Ermordung eines Offiziers sprach. Die Stelle sei ihm falsch übersetzt worden, sagte er später.`
- **Reason:** Washington did not read French himself; he relied on an oral English translation by his Dutch-born interpreter Captain Jacob Van Braam and later stated that `l'assassinat` had been mistranslated to him as `"death"` or `"loss"` rather than `"assassination"`.

#### 7. `content/scenarios/nordamerika/spec.json` — `war.name` and `war.start_situation` (line 5): War name and site of the 1754 skirmishes
- **File:** `content/scenarios/nordamerika/spec.json` (`war`, line 5)
- **Old German text:**
  `"war": {"name": "Siebenjähriger Krieg in Nordamerika (Franzosen- und Indianerkrieg)", "from": "1754", "to": "1763", "start_situation": "Sommer 1754, nach den Gefechten an der Ohio-Gabelung"}`
- **New German text:**
  `"war": {"name": "Siebenjähriger Krieg in Nordamerika", "from": "1754", "to": "1763", "start_situation": "Sommer 1754, nach den Gefechten im oberen Ohioland"}`
- **Reason:** First, `dossier.md` line 5 explicitly rejects `"Franzosen- und Indianerkrieg"` as a one-sided translation from the British colonial viewpoint (`story.json` uses `"Der Siebenjährige Krieg in Nordamerika"`). Second, the armed engagements (`Gefechte`) of May and July 1754 (Jumonville Glen and Fort Necessity) did **not** occur at the Forks of the Ohio (`an der Ohio-Gabelung`, modern Pittsburgh, where Ensign Ward surrendered Trent's post without fighting on 17 April 1754), but ~80 km southeast in the Fayette County uplands (`web/static/story/quellen.md` line 78).

#### 8. `content/scenarios/nordamerika/spec.json` — `sides[0].leader` (line 17): British leadership 1754–1763
- **File:** `content/scenarios/nordamerika/spec.json` (`sides[0].leader`, line 17)
- **Old German text:**
  `König Georg II., ab 1757 Minister William Pitt; dreizehn Kolonien`
- **New German text:**
  `König Georg II., ab 1760 Georg III.; 1757–1761 Minister William Pitt; dreizehn Kolonien`
- **Reason:** Matches `story.json` line 22; includes King George III (reigned from October 1760) and the end of Pitt's ministry (October 1761).

#### 9. `content/scenarios/nordamerika/spec.json` — `regions` entry `neuschottland` (line 40): Acadian Deportation began on the Nova Scotia peninsula
- **File:** `content/scenarios/nordamerika/spec.json` (`regions` entry `neuschottland`, line 40)
- **Old German text:**
  `Britische Halbinsel mit dem Flottenstützpunkt Halifax, gegründet 1749.`
- **New German text:**
  `Britische Halbinsel mit Halifax (gegründet 1749) und akadischen Siedlungen an der Fundybucht, wo 1755 die Deportationen begannen.`
- **Reason:** Putting the deportation note solely on French-held `akadien` (mainland New Brunswick, line 39) hides the fact that the largest Acadian communities (Grand-Pré, Pisiquid, Annapolis Royal) lived in British-ruled peninsular Nova Scotia (`neuschottland`), where Governor Charles Lawrence launched the 1755 expulsions.

#### 10. `content/scenarios/nordamerika/spec.json` — `regions` entry `louisiana` (line 66): Mobile went to Great Britain in 1763, not to Spain in 1762
- **File:** `content/scenarios/nordamerika/spec.json` (`regions` entry `louisiana`, line 66)
- **Old German text:**
  `New Orleans und die Golfküste bis Mobile; vom Krieg kaum berührt, 1762 an Spanien abgetreten.`
- **New German text:**
  `New Orleans und die Golfküste bis Mobile; kaum umkämpft, 1762 fiel New Orleans mit West-Louisiana an Spanien, 1763 Mobile an Großbritannien.`
- **Reason:** Only New Orleans (the Island of Orleans) and Louisiana west of the Mississippi were ceded to Spain in November 1762 (Treaty of Fontainebleau). Mobile and the Gulf Coast east of the Mississippi/Iberville were ceded by France to Great Britain in February 1763 (Treaty of Paris, Article 7) and became part of British West Florida.

---

### B. Companion Dossier Corrections (`content/scenarios/nordamerika/dossier.md`)

1. **`dossier.md`, line 15 (Colonial populations & slavery in Louisiana):**
   - **Old German text:** `Um 1750 lebten in den britischen Festlandskolonien mehr als 1,5 Millionen Menschen, in Kanada rund 60 000 französische Siedler und etwa 10 000 weitere in Louisiana [15].`
   - **New German text:** `Um die Mitte des 18. Jahrhunderts wuchs die Bevölkerung der britischen Festlandskolonien auf rund 1,2 bis 1,5 Millionen Menschen (darunter Hunderttausende versklavte Afrikaner); in Kanada und Akadien lebten rund 70 000 französische Siedler und in Louisiana knapp 10 000 Nicht-Indigene, von denen über die Hälfte versklavte Afrikaner waren [15].`
2. **`dossier.md`, line 32 (Jumonville Glen death toll):**
   - **Old German text:** `Nach einer Viertelstunde waren 13 Franzosen tot, darunter ihr Anführer Jumonville, und 21 gefangen [5].`
   - **New German text:** `Nach einer Viertelstunde waren zehn bis vierzehn Franzosen tot, darunter ihr Anführer Jumonville, und 21 gefangen [5].`
3. **`dossier.md`, line 34 (Fort Oswego post-surrender killings):**
   - **Old German text:** `Im August 1756 nahm Montcalm Fort Oswego mit 1 700 Gefangenen [4];`
   - **New German text:** `Im August 1756 nahm Montcalm Fort Oswego mit rund 1 700 Gefangenen, wobei verbündete Krieger nach der Übergabe Dutzende Gefangene töteten, ehe französische Offiziere eingriffen [4];`
4. **`dossier.md`, lines 40 & 52 (Cherokee towns destroyed and peace ratification):**
   - **Old German text (line 40):** `britische Feldzüge brannten 1760 und 1761 Städte und Felder nieder. Frieden im September 1761 [8].`
   - **New German text (line 40):** `britische Feldzüge brannten 1760 mehrere Untere Städte und 1761 unter James Grant fünfzehn Mittlere Städte samt ihren Feldern nieder. Vorläufiger Frieden im September, endgültig im Dezember 1761 [8].`
   - **Old German text (line 52):** `so im Cherokee-Land fünfzehn Städte und ihre Felder [8]`
   - **New German text (line 52):** `so im Cherokee-Land 1760 und 1761 über fünfzehn Städte und ihre Felder [8]`
5. **`dossier.md`, line 54 (Havana 1762 enslaved laborers):**
   - **Old German text:** `Der Reichtum der südlichen Kolonien und Havannas beruhte auf versklavten Afrikanern; an der britischen Expedition gegen Havanna nahmen etwa 2 400 Versklavte als Arbeitskräfte teil [11].`
   - **New German text:** `Der Reichtum der südlichen Kolonien und Havannas beruhte auf versklavten Afrikanern; vor Havanna zwangen die Briten 1762 Hunderte aus der Karibik herbeigeschaffte Versklavte zu Schanzarbeiten (angefordert waren über 2 000), während auf spanischer Seite Versklavte und freie Schwarze zur Verteidigung eingesetzt wurden [11].`
6. **`dossier.md`, line 59 (Treaty of Fontainebleau 1762):**
   - **Old German text:** `Louisiana westlich des Mississippi samt New Orleans ging von Frankreich an Spanien [1][6].`
   - **New German text:** `Louisiana westlich des Mississippi samt New Orleans hatte Frankreich bereits im November 1762 im Geheimvertrag von Fontainebleau an Spanien abgetreten [1][6].`

---

## 2. Independent Check B of the Twenty Most Important Claims (Prior to Reading `check-a.md`)

Before opening `check-a.md`, the twenty claims carrying the greatest historical weight across `film.json`, `story.json`, `spec.json`, and `dossier.md` were independently verified against primary editions, museums, archives, scholarly works, and encyclopedias:

1. **War dates and names (1754–1763 in North America vs. 1756–1763 in Europe; US/Canadian/German naming):** Dates and English/French historiography confirmed ([The Canadian Encyclopedia — Seven Years' War](https://www.thecanadianencyclopedia.ca/en/article/seven-years-war); [U.S. Office of the Historian](https://history.state.gov/milestones/1750-1775/french-indian-war)). **Issue found:** `spec.json` line 5 keeps `"(Franzosen- und Indianerkrieg)"` despite `dossier.md` line 5 rejecting that British-colonial label.
2. **Colonial populations (~1750/1754) and slavery in British colonies & French Louisiana:** Overall ~20:1 imbalance confirmed, **but two flaws found:** (a) in 1750 the 13 British colonies held ~1,170,760 people (reaching ~1.5M in the mid-1750s and 1,593,625 in 1760), so `"Um 1750 ... über 1,5 Millionen"` slightly predates the 1.5M threshold; (b) `dossier.md` line 15 calls Louisiana's ~10,000 non-Indigenous residents `"französische Siedler"`, erasing the enslaved African majority (~4,730 people of African descent vs. ~3,200 white settlers/soldiers in the 1746 census) ([U.S. Census Bureau — *Historical Statistics*, Series Z 1–19](https://www2.census.gov/library/publications/1975/compendia/hist_stats_colonial-1970/hist_stats_colonial-chz.pdf); [64 Parishes — *French Colonial Louisiana*](https://64parishes.org/french-colonial-louisiana); [Daniel H. Usner Jr., UNC Press](https://uncpress.org/book/9780807843581/indians-settlers-and-slaves-in-a-frontier-exchange-economy/)).
3. **Raid on Pickawillany (21 June 1752), 1753 French fort chain (Presque Isle, Le Boeuf, Venango), and Washington's winter 1753/54 mission:** Confirmed ([Dictionary of Canadian Biography — *Mouet de Langlade*](https://www.biographi.ca/en/bio/mouet_de_langlade_charles_michel_4E.html); [NPS — *Fort Necessity*](https://www.nps.gov/fone/index.htm); [Mount Vernon — *Fort Necessity*](https://www.mountvernon.org/library/digitalhistory/digital-encyclopedia/article/fort-necessity/)).
4. **Jumonville Glen (28 May 1754):** Date, Washington's age (22), ~40 men plus Tanaghrisson's Mingo warriors, unknown first shot, ~15-minute duration, 21 prisoners, and Washington's 31 May 1754 `"charming in the sound"` letter confirmed ([Founders Online — GW to Dinwiddie, 29 May 1754](https://founders.archives.gov/documents/Washington/02-01-02-0056); [Founders Online — GW to J. A. Washington, 31 May 1754](https://founders.archives.gov/documents/Washington/02-01-02-0058); [NPS — *Jumonville Glen*](https://www.nps.gov/fone/learn/historyculture/jumonville-glen.htm)). **Two flaws found:** (a) `"dreizehn Franzosen tot"` states one contested figure where Washington reported 10 killed and later tallies give 13–14; (b) `spec.json` line 5 places the 1754 skirmishes `"an der Ohio-Gabelung"` instead of ~80 km southeast in the upper Ohio/Allegheny country.
5. **Surrender of Fort Necessity (3–4 July 1754) and `l'assassinat`:** Surrender ~5 weeks after Jumonville Glen confirmed ([Founders Online — *Capitulation of Fort Necessity*, 3 July 1754](https://founders.archives.gov/documents/Washington/02-01-02-0143); [Mount Vernon — *Fort Necessity*](https://www.mountvernon.org/library/digitalhistory/digital-encyclopedia/article/fort-necessity/)). **Flaw found:** `story.json` line 86 says `"Das Wort habe er nicht verstanden"`, whereas Washington could not read French and blamed Captain Jacob Van Braam's oral mistranslation.
6. **1755 campaigns — Monongahela (9 July 1755; Braddock died 13 July) and Lake George (8 Sept 1755; Dieskau captured, Mohawk leader Theyanoguin killed):** Confirmed ([Encyclopædia Britannica — *Battle of the Monongahela*](https://www.britannica.com/event/Battle-of-the-Monongahela); [Dictionary of Canadian Biography — *Theyanoguin*](https://www.biographi.ca/en/bio/theyanoguin_3E.html); [Dictionary of Canadian Biography — *Sir William Johnson*](https://www.biographi.ca/en/bio/johnson_william_4E.html)).
7. **Fall of Fort Beauséjour (June 1755) and the Acadian Deportation (1755–1763, ~10,000 deported, thousands dead incl. ~1,649 of ~3,100 in 1758, Grimross burned 1758 painted by Thomas Davies, "Cajun" in Louisiana):** Confirmed ([The Canadian Encyclopedia — *Acadian Expulsion*](https://www.thecanadianencyclopedia.ca/en/article/the-deportation-of-the-acadians-feature); [Dictionary of Canadian Biography — *Thomas Davies*](https://www.biographi.ca/en/bio/davies_thomas_5E.html); [64 Parishes — *Spanish Colonial Louisiana*](https://64parishes.org/spanish-colonial-louisiana)). **Map/note omission found:** `spec.json` mentions the deportation only on French-held `akadien` (New Brunswick), omitting British-held `neuschottland` (peninsular Nova Scotia), where the 1755 expulsions began.
8. **Haudenosaunee Confederacy ("People of the Longhouse", Six Nations, Grand Council at Onondaga, formal neutrality vs. Mohawk/Seneca alignments):** Confirmed ([The Canadian Encyclopedia — *Haudenosaunee (Iroquois)*](https://www.thecanadianencyclopedia.ca/en/article/iroquois); [Dictionary of Canadian Biography — *Sir William Johnson*](https://www.biographi.ca/en/bio/johnson_william_4E.html)).
9. **Vaudreuil–Montcalm strategic conflict and Capture of Fort Oswego (August 1756, ~1,700 prisoners, control of Lake Ontario):** Confirmed ([Dictionary of Canadian Biography — *Montcalm*](https://www.biographi.ca/en/bio/montcalm_louis_joseph_de_3E.html); [Encyclopædia Britannica — *French and Indian War*](https://www.britannica.com/event/French-and-Indian-War)), noting post-surrender killings of prisoners at Oswego omitted in `dossier.md`.
10. **Siege of Fort William Henry (August 1757) and post-surrender casualty scholarship (up to 1,500 in older accounts vs. 69–184 killed/missing in Ian K. Steele, *Betrayals*, 1990):** Confirmed ([The Canadian Encyclopedia — *Siege of Fort William Henry*](https://www.thecanadianencyclopedia.ca/en/article/siege-of-fort-william-henry); [Ian K. Steele, *Betrayals: Fort William Henry and the "Massacre"*, Oxford University Press, 1990](https://books.google.com/books/about/Betrayals.html?id=L7KxAAAAIAAJ); [ResearchGate scholarly summary citing Steele's 69–184 count](https://www.researchgate.net/publication/348270381_Fort_William_Henry_Massacre)).
11. **British war leadership 1754–1763 and Pitt's 1758 escalation (>20,000 regulars, naval blockade):** Escalation confirmed, **but error found** in `story.json` line 22 & `spec.json` line 17 omitting King George III (reigned from 25 October 1760) and Pitt's October 1761 resignation ([Encyclopædia Britannica — *French and Indian War*](https://www.britannica.com/event/French-and-Indian-War); [Encyclopædia Britannica — *Proclamation of 1763*](https://www.britannica.com/event/Proclamation-of-1763)).
12. **1758 battles — Carillon (8 July 1758: ~3,800 under Montcalm repulsing >15,000 under Abercromby), Louisbourg (capitulated 26 July 1758 after 7-week siege), Fort Frontenac (destroyed August 1758):** Confirmed ([American Battlefield Trust — *Fort Carillon*](https://www.battlefields.org/learn/french-and-indian-war/battles/fort-carillon); [The Canadian Encyclopedia — *Louisbourg*](https://www.thecanadianencyclopedia.ca/en/article/louisbourg); [The Canadian Encyclopedia — *Fort Frontenac*](https://www.thecanadianencyclopedia.ca/en/article/fort-frontenac); [Dictionary of Canadian Biography — *Montcalm*](https://www.biographi.ca/en/bio/montcalm_louis_joseph_de_3E.html)).
13. **Treaty of Easton (October 1758) and French abandonment of Fort Duquesne (November 1758):** Confirmed ([Encyclopedia Virginia — *Minutes of Conferences, Held at Easton, in October, 1758*](https://encyclopediavirginia.org/entries/the-minutes-of-conferences-held-at-easton-in-october-1758/); [The Canadian Encyclopedia — *Easton Treaty*](https://www.thecanadianencyclopedia.ca/en/article/easton-treaty)), noting that Pennsylvania formally released the western portion of the 1754 Albany Purchase back to the Six Nations while pledging non-settlement west of the Alleghenies.
14. **Fall of Fort Niagara (July 1759) and Siege/Battle of Québec (June–September 1759: ~9,000 troops under Wolfe, burning of parishes, ~4,500 vs. ~4,500 on 13 September 1759, deaths of Wolfe & Montcalm, surrender 18 September):** Confirmed ([Dictionary of Canadian Biography — *Pierre Pouchot*](https://www.biographi.ca/en/bio/pouchot_pierre_4E.html); [The Canadian Encyclopedia — *Fort Niagara*](https://www.thecanadianencyclopedia.ca/en/article/fort-niagara); [The Canadian Encyclopedia — *Battle of the Plains of Abraham*](https://www.thecanadianencyclopedia.ca/en/article/battle-of-the-plains-of-abraham); [Encyclopædia Britannica — *Battle of Quebec*](https://www.britannica.com/event/Battle-of-Quebec-North-America-1759)).
15. **1760 Fall of Canada — Sainte-Foy (28 April 1760), British ships in May, three armies on Montréal, peace with the Seven Nations of Canada (Oswegatchie, late August 1760), Capitulation of Montréal (8 September 1760):** Confirmed ([Dictionary of Canadian Biography — *Lévis*](https://www.biographi.ca/en/bio/levis_francois_gaston_de_4E.html); [The Canadian Encyclopedia — *Capitulation of Montreal 1760*](https://www.thecanadianencyclopedia.ca/en/article/capitulation-of-montreal-1760); [The Canadian Encyclopedia — *Seven Nations*](https://www.thecanadianencyclopedia.ca/en/article/seven-nations); [Dictionary of Canadian Biography — *Sir William Johnson*](https://www.biographi.ca/en/bio/johnson_william_4E.html)).
16. **Anglo-Cherokee War (1759–1761) — Fort Prince George hostages (Feb 1760), Fort Loudoun (Aug 1760), burning of Cherokee towns, 1761 peace & loss of hunting grounds:** Core events confirmed, **but error found** in `film.json` line 94 and `dossier.md` line 52 treating Grant's 15 towns burned in 1761 as the entire 1760–1761 total ([South Carolina Encyclopedia — *Cherokee War (1759–1761)*](https://www.scencyclopedia.org/sce/entries/cherokee-war-1759-1761/); [South Carolina Historical Society — *September 1761: Cherokees Relinquish Their Hunting Lands*](https://schistory.org/september-1761-cherokees-relinquish-their-hunting-lands/); [Tennessee Encyclopedia — *Fort Loudoun*](https://tennesseeencyclopedia.net/entries/fort-loudoun/)).
17. **Spain's entry (1761/1762), Siege of Havana (June–August 1762, Morro Castle 30 July, heavy disease mortality, enslaved laborers), and Signal Hill / St. John's (15 Sept 1762):** Siege, Morro Castle, disease deaths (~4,708 of 5,366 dead), and Signal Hill confirmed ([Navy Records Society — *The Siege and Capture of Havana, 1762*](https://www.navyrecords.org.uk/the-siege-and-capture-of-havana-1762/); [Royal Museums Greenwich — *BHC0409*](https://collections.rmg.co.uk/collections/objects/11993.html); [Parks Canada — *Signal Hill*](https://parks.canada.ca/lhn-nhs/nl/signalhill)). **Error found** in `dossier.md` line 54 claiming `"etwa 2 400 Versklavte"` participated in the British expedition, which is unsupported by cited `[11]` and contradicted by scholarship showing ~2,000 requested from Jamaica and far fewer (~600 from the Caribbean) arriving ([Elena Schneider, *The Occupation of Havana*, UNC Press](https://www.uncpress.org/book/9781469645353/the-occupation-of-havana/); [Maria Alessandra Bollettino, UT Austin dissertation](http://hdl.handle.net/2152/ETD-UT-2009-12-543)).
18. **Treaty of Fontainebleau (3 Nov 1762) vs. Treaty of Paris (10 Feb 1763):** Treaty of Paris terms in `film.json` scene 9 confirmed ([The Avalon Project — *Treaty of Paris 1763*](https://avalon.law.yale.edu/18th_century/paris763.asp)), **but two clear errors found:** `story.json` line 82 assigns western Louisiana to Paris 1763 (and omits the New Orleans exception), while `spec.json` line 66 falsely assigns Mobile to the 1762 cession to Spain instead of the 1763 cession to Britain ([64 Parishes — *Treaty of Fontainebleau*](https://64parishes.org/treaty-of-fontainebleau)).
19. **Pontiac's War (1763–1766, Obwandiyag, Detroit, Bouquet's October 1764 Muskingum council illustrated by Benjamin West) and Fort Pitt smallpox blankets (24 June 1763 + July 1763 Amherst letters):** Confirmed ([The Canadian Encyclopedia — *Obwandiyag (Pontiac)*](https://www.thecanadianencyclopedia.ca/en/article/pontiac); [Historical Society of Pennsylvania — *Excerpts from William Trent's Journal*](https://hsp.org/sites/default/files/legacy_files/migrated/excerptsfromwilliamtrent.pdf); [UMass Amherst — *Jeffery Amherst and Smallpox Blankets*](https://people.umass.edu/derrico/amherst/lord_jeff.html); [Dictionary of Canadian Biography — *Jeffery Amherst*](https://www.biographi.ca/en/bio/amherst_jeffery_4E.html); [Library of Congress — *2003688819*](https://www.loc.gov/item/2003688819/)).
20. **Royal Proclamation of 7 October 1763, war-debt taxation & path to the American Revolution, and colonial city/province notes (Halifax 1749, Philadelphia largest city by mid-1750s, Virginia oldest & most populous colony):** Confirmed ([The Avalon Project — *Royal Proclamation of 1763*](https://avalon.law.yale.edu/18th_century/proc1763.asp); [U.S. Office of the Historian](https://history.state.gov/milestones/1750-1775/french-indian-war); [Parks Canada — *Halifax Citadel*](https://parks.canada.ca/lhn-nhs/ns/halifaxcitadel/culture/histoire-history/citadelles-citadels); [Oxford Research Encyclopedia of American History — *Philadelphia*](https://oxfordre.com/americanhistory/view/10.1093/acrefore/9780199329175.001.0001/acrefore-9780199329175-e-31); [U.S. Census Bureau — *Historical Statistics*, Series Z 1–19](https://www2.census.gov/library/publications/1975/compendia/hist_stats_colonial-1970/hist_stats_colonial-chz.pdf)).

---

## 3. Point-by-Point Settlement of `check-a.md` vs. Check B at the Source

### E1. Havana 1762: `"etwa 2 400 Versklavte als Arbeitskräfte"` (`dossier.md` line 54)
- **Who was right:** **Check A and Check B agree** that `dossier.md` is wrong; **Check B upgrades Check A's temporary grounding-redirect links to permanent scholarly URLs.**
- **Why:** Neither source cited in `dossier.md` `[11]` mentions 2,400 enslaved laborers in the British expedition. Campaign documents edited by David Syrett and studies by Maria Alessandra Bollettino and Elena Schneider show that Lord Albemarle sought 2,000 enslaved pioneers from Jamaica (plus ~500–600 from Windward/Leeward islands), but Jamaican slaveholders balked and Britain obtained far fewer (~600 from Antigua/Leeward Islands and reduced Jamaican contingents), while enslaved and free Black soldiers fought prominently in Spain's defense of Havana.
- **URLs:**
  - https://www.navyrecords.org.uk/the-siege-and-capture-of-havana-1762/
  - https://blogs.loc.gov/law/2022/01/how-havana-became-british-for-eleven-months/
  - https://www.uncpress.org/book/9781469645353/the-occupation-of-havana/
  - http://hdl.handle.net/2152/ETD-UT-2009-12-543

### E2. Mid-century colonial populations & Louisiana's `"etwa 10 000 weitere [französische Siedler]"` (`dossier.md` line 15; `film.json` line 12)
- **Who was right:** **Check A is right on Louisiana's enslaved majority; Check B adds a second independent scholarly source for Louisiana AND refines the 1750 British colonial population figure.**
- **Why:** The 1746 Louisiana census counted roughly 3,200 white settlers/soldiers and 4,730 people of African descent (~60% enslaved African majority), as documented by *64 Parishes* and Daniel H. Usner Jr. Calling Louisiana's ~8,000–10,000 non-Indigenous inhabitants `"französische Siedler"` erases enslaved Africans. In addition, Check B verified in U.S. Census *Historical Statistics* (Series Z 1–19) that the 13 British mainland colonies had ~1,170,760 inhabitants in **1750** proper (including ~236,420 enslaved people) and crossed 1.5 million only in the mid-to-late 1750s (1,593,625 in 1760), while New France's ~70,000 French settlers lived in Canada (~55,000 in the 1754 census) and Acadia/Île Royale (~15,000+). Thus `film.json` line 12 (`"um 1750 ... über 1,5 Millionen"`) should read `"bald 1,5 Millionen"` (or `"rund 1,5 Millionen"`).
- **URLs:**
  - https://64parishes.org/french-colonial-louisiana
  - https://uncpress.org/book/9780807843581/indians-settlers-and-slaves-in-a-frontier-exchange-economy/
  - https://www2.census.gov/library/publications/1975/compendia/hist_stats_colonial-1970/hist_stats_colonial-chz.pdf
  - https://www.thecanadianencyclopedia.ca/en/article/new-france

### E3. Western Louisiana attributed to Paris (Feb 1763) instead of Fontainebleau (Nov 1762) (`story.json` line 82; `dossier.md` line 59)
- **Who was right:** **Check A and Check B agree** (`story.json` is wrong); **Check B also notes that `story.json` omitted the New Orleans exception east of the Mississippi and flags `dossier.md` line 59 for clarity.**
- **Why:** Article 7 of the Treaty of Paris (10 February 1763) transferred French territory east of the Mississippi *except the town and island of New Orleans* to Great Britain; it did not cede western Louisiana to Spain. France had secretly ceded western Louisiana and New Orleans to Spain on 3 November 1762 in the Treaty of Fontainebleau.
- **URLs:**
  - https://avalon.law.yale.edu/18th_century/paris763.asp
  - https://64parishes.org/treaty-of-fontainebleau
  - https://www.britannica.com/event/Treaty-of-Paris-1763

### E4. Mobile and the Gulf Coast described as ceded to Spain in 1762 (`spec.json` line 66)
- **Who was right:** **Check A and Check B agree** (`spec.json` is wrong).
- **Why:** Article 7 of the Treaty of Paris (10 February 1763) explicitly states that the King of France *"cedes in full right, and guaranties to his Britannick Majesty the river and port of the Mobile, and every thing which he possesses, or ought to possess, on the left side of the river Mississippi, except the town of New Orleans and the island in which it is situated."* Mobile went to Great Britain in 1763 (becoming part of British West Florida), whereas only New Orleans and western Louisiana went to Spain in 1762.
- **URLs:**
  - https://avalon.law.yale.edu/18th_century/paris763.asp
  - https://64parishes.org/treaty-of-fontainebleau

### E5. Cherokee towns destroyed in 1760–1761 (`"fünfzehn Städte"`, `film.json` line 94 & `dossier.md` line 52)
- **Who was right:** **Check A and Check B agree** (`film.json` and `dossier.md` understate the two campaigns); **Check B replaces Check A's redirect link with the South Carolina Historical Society's canonical URL.**
- **Why:** Colonel Archibald Montgomery burned several Lower Cherokee towns (including Estatoe, Sugar Town, and Keowee) in summer 1760, and Colonel James Grant subsequently destroyed **15** Middle and Out Towns and ~1,400–1,500 acres of crops in summer 1761. Across 1760–1761, British forces destroyed *more than* fifteen Cherokee towns.
- **URLs:**
  - https://www.scencyclopedia.org/sce/entries/cherokee-war-1759-1761/
  - https://schistory.org/september-1761-cherokees-relinquish-their-hunting-lands/
  - https://www.ncpedia.org/anchor/fort-dobbs-and-french-and-indian

### E6. British leadership 1754–1763 (`story.json` line 22; `spec.json` line 17)
- **Who was right:** **Check A and Check B agree** (`story.json` and `spec.json` are incomplete).
- **Why:** Both files span 1754–1763 and update Spain's monarch (`"König Ferdinand VI., ab 1759 Karl III."`), yet omit King George III (who succeeded George II on 25 October 1760 and is named in `film.json` scene 9 line 107) and omit that William Pitt resigned in October 1761.
- **URLs:**
  - https://www.britannica.com/event/French-and-Indian-War
  - https://www.britannica.com/event/Proclamation-of-1763

### E7. Colonial war name `"(Franzosen- und Indianerkrieg)"` retained in `spec.json` line 5
- **Who was right:** **Check A and Check B agree** (`spec.json` contradicts `dossier.md` line 5 and `story.json` line 4).
- **Why:** `dossier.md` line 5 explains that `"Franzosen- und Indianerkrieg"` translates the Anglo-American colonial name from a one-sided British perspective and is avoided by the game.
- **URLs:**
  - https://www.thecanadianencyclopedia.ca/en/article/seven-years-war
  - https://history.state.gov/milestones/1750-1775/french-indian-war

### New Error E8 (Caught by Check B, Missed by Check A): `spec.json` line 5 places the 1754 skirmishes `"an der Ohio-Gabelung"`
- **Who was right:** **Check B** (missed by Check A).
- **Why:** `spec.json` line 5 sets `"start_situation": "Sommer 1754, nach den Gefechten an der Ohio-Gabelung"`. At the Forks of the Ohio (`Ohio-Gabelung`, modern Pittsburgh, `40.44°N, 80.01°W`), Ensign Edward Ward surrendered Trent's unfinished Virginia post to Contrecœur on 17 April 1754 **without a fight**. The two armed engagements (`Gefechte`) of May and July 1754—Jumonville Glen (28 May) and Fort Necessity (3 July)—took place ~80 km (50 miles) southeast in the Fayette County uplands (`39.81°N, 79.59°W`), as `web/static/story/quellen.md` line 78 itself notes.
- **URLs:**
  - https://www.nps.gov/fone/learn/historyculture/jumonville-glen.htm
  - https://www.mountvernon.org/library/digitalhistory/digital-encyclopedia/article/fort-necessity/

### New Error E9 (Caught by Check B, Missed by Check A): `story.json` line 86 misstates Washington's explanation of `l'assassinat` at Fort Necessity
- **Who was right:** **Check B** (Check A marked `c08` confirmed without catching the inaccuracy in `story.json` line 86 AND cited the wrong Founders Online URL).
- **Why:** `story.json` line 86 claims Washington later said he had not understood the word (`"Das Wort habe er nicht verstanden, sagte er später"`). In fact, Washington could not read the rain-soaked French capitulation articles (`l'assassinat du Sieur de Jumonville`) and relied on his Dutch-born interpreter Captain Jacob Van Braam's oral translation; Washington maintained afterward that Van Braam had mistranslated the word to him as `"death"` or `"loss"` rather than `"assassination"`.
- **URLs:**
  - https://founders.archives.gov/documents/Washington/02-01-02-0143
  - https://www.mountvernon.org/library/digitalhistory/digital-encyclopedia/article/fort-necessity/

### Audit of `dossier.md` Sources (`check-a.md` §2) and Check A's Own Source Errors (`check-a.md` §4 & `sources.json`)
- **Who was right:** **Check A was right** that none of the 17 URLs in `dossier.md` were dead/fabricated, that `[11]` and `[15]` did not substantiate their specific sub-claims (`2,400 enslaved` and `10,000 French settlers in Louisiana`), and that `[13]`–`[14]` relied on Wikipedia. **However, Check B caught two URL errors introduced by Check A itself and seven unverified temporary redirect links in `sources.json`:**
  1. **Wrong Founders Online document ID in Check A (`check-a.md` line 138 & `sources.json` `c08` line 173):** Check A cited `https://founders.archives.gov/documents/Washington/02-01-02-0075` for George Washington's 31 May 1754 letter to John Augustine Washington (`"I heard Bulletts whistle and believe me there was something charming in the sound"`). **Check A was wrong:** `02-01-02-0075` is *Minutes of a Council of War, 28 June 1754*. The 31 May 1754 letter to John Augustine Washington is **`https://founders.archives.gov/documents/Washington/02-01-02-0058`** (and Washington's 29 May 1754 dispatch to Dinwiddie is **`https://founders.archives.gov/documents/Washington/02-01-02-0056`**).
  2. **Wrong URL path in Check A (`check-a.md` line 106):** Check A cited `https://www.battlefields.org/learn/revolutionary-war/battles/jumonville-glen` (placing a 1754 French and Indian War skirmish under `/revolutionary-war/`). Removed and replaced with verified primary (`02-01-02-0056`) and museum (`nps.gov`, `mountvernon.org`) URLs.
  3. **Seven temporary `vertexaisearch.cloud.google.com/grounding-api-redirect/...` links in `sources.json` (`c04`, `c10`, `c16`, `c18`, `c25`):** All seven have been replaced in `sources.json` with verified canonical URLs from *Dictionary of Canadian Biography*, *South Carolina Historical Society*, *UNC Press*, *UT Austin Texas ScholarWorks*, *Parks Canada*, *Encyclopedia of Alabama*, *New Georgia Encyclopedia*, *New York State Parks*, *Oxford Research Encyclopedia of American History*, and *U.S. Census Bureau*.

### D1. Jumonville Glen death toll: `"dreizehn Franzosen tot"` (`film.json` line 24; `dossier.md` line 32)
- **Who was right:** **Check A and Check B agree — settled as requiring correction to a range (`"zehn bis vierzehn"`).**
- **Why:** Settled at primary sources: Washington's immediate dispatch to Lieutenant Governor Dinwiddie on 29 May 1754 (`02-01-02-0056`) reports **10 Frenchmen killed** (including Ensign Jumonville), **1 wounded**, and **21 taken prisoner** (plus 1 man, Monceau, who escaped to Fort Duquesne). Later French muster/prisoner tallies and National Park Service reconstructions give **13 to 14 dead** (or up to 17 killed and wounded), reflecting wounded men killed by Tanaghrisson's warriors at the end of the 15-minute clash. Because the primary accounts diverge between 10 and 13–14 dead, `"dreizehn"` cannot stand as an unqualified single number and is listed for correction at the top of `check-b.md` (status `"corrected"` in `sources.json` `c07`).
- **URLs:**
  - https://founders.archives.gov/documents/Washington/02-01-02-0056
  - https://www.nps.gov/fone/learn/historyculture/jumonville-glen.htm
  - https://www.mountvernon.org/library/digitalhistory/digital-encyclopedia/article/jumonville-glen-skirmish/

### D2. Fort William Henry casualties: `"Ältere Berichte nannten bis zu 1 500 Opfer. Eine genaue Untersuchung kommt auf 69 bis 184 Getötete und Vermisste."` (`film.json` line 49; `dossier.md` line 53)
- **Who was right:** **The scenario text is RIGHT; Check B settles Check A's source doubt and upgrades this claim from `"disputed"` to `"confirmed"`.**
- **Why:** Check A agreed that Ian K. Steele's *Betrayals: Fort William Henry and the "Massacre"* (Oxford University Press, 1990) established the modern scholarly consensus of **69 to 184 killed and missing** (versus sensationalized colonial reports of up to 1,500), and marked `D2`/`c11` `"disputed"` solely because `dossier.md` cited Wikipedia `[14]` rather than Steele directly. Check B verified Steele's 1990 Oxford University Press monograph record directly alongside independent academic scholarship confirming Steele's exact reconstruction of 69–184 killed/missing, together with *The Canadian Encyclopedia* and *Dictionary of Canadian Biography* on the August 1757 siege and post-surrender attack. The wording in `film.json` line 49 and `dossier.md` line 53 is historically accurate (only `dossier.md` footnote `[14]` needs direct citation of Steele 1990 instead of Wikipedia).
- **URLs:**
  - https://books.google.com/books/about/Betrayals.html?id=L7KxAAAAIAAJ
  - https://www.researchgate.net/publication/348270381_Fort_William_Henry_Massacre
  - https://www.thecanadianencyclopedia.ca/en/article/siege-of-fort-william-henry
  - https://www.biographi.ca/en/bio/montcalm_louis_joseph_de_3E.html

### D3. Fort Oswego (August 1756): `"1 700 Gefangenen"` (`dossier.md` line 34; `film.json` line 45)
- **Who was right:** **Both the scenario number (~1,700 prisoners) and Check A's contextual critique of `dossier.md` are valid — settled cleanly.**
- **Why:** `film.json` line 45 mentions no prisoner count and is completely accurate. In `dossier.md` line 34, the ~1,700 prisoner figure (roughly 1,600–1,700 British soldiers, sailors, shipwrights, and camp followers) is confirmed by the *Dictionary of Canadian Biography* (`montcalm_louis_joseph_de_3E.html`) and *Encyclopædia Britannica*. Check A rightly noted that Indigenous allies also killed dozens of prisoners/wounded (estimates range from ~30 to ~100) after the surrender before Montcalm halted the attacks; we include that contextual addition in Section 1.B (`dossier.md` line 34), while confirming the core Oswego capture claim (`c11`) in `sources.json`.
- **URLs:**
  - https://www.biographi.ca/en/bio/montcalm_louis_joseph_de_3E.html
  - https://www.britannica.com/event/French-and-Indian-War

### D4. Cherokee peace treaty dated `"Frieden im September 1761"` (`dossier.md` line 40 vs. `"Im Frieden von 1761"` in `film.json` line 94)
- **Who was right:** **`film.json` line 94 (`"Im Frieden von 1761"`) is completely right; Check A and Check B agree on clarifying `dossier.md` line 40.**
- **Why:** Preliminary peace terms between Cherokee delegates led by Attakullakulla and South Carolina Lieutenant Governor William Bull were signed at Ashley Ferry on **23 September 1761**, followed by Virginia's treaty at Long Island on the Holston in **November 1761** and final ratification with South Carolina in Charlestown on **18 December 1761**. Thus `film.json` needs no date change, while `dossier.md` line 40 is clarified in Section 1.B.
- **URLs:**
  - https://www.scencyclopedia.org/sce/entries/cherokee-war-1759-1761/
  - https://schistory.org/september-1761-cherokees-relinquish-their-hunting-lands/

### Map & Regional Checks (`check-a.md` §5 vs. Check B)
- **`spec.json` line 66 (`louisiana` / Mobile):** Both right — listed in Section 1.A (#10).
- **`spec.json` lines 39–40 (`akadien` vs. `neuschottland`):** Both right — Check A noted the omission on `neuschottland` in §5.2 without providing a German replacement in §1; Check B supplies the exact German replacement for `spec.json` line 40 in Section 1.A (#9), verified via [Parks Canada — *Grand-Pré National Historic Site*](https://parks.canada.ca/lhn-nhs/ns/grandpre) and [The Canadian Encyclopedia — *Acadian Expulsion*](https://www.thecanadianencyclopedia.ca/en/article/the-deportation-of-the-acadians-feature).
- **`spec.json` line 5 (`start_situation` `"nach den Gefechten an der Ohio-Gabelung"`):** Caught by Check B (missed by Check A) — listed in Section 1.A (#7).
- **`spec.json` lines 99 & 101 (`Forbes-Straße, 1758` / `Braddock-Straße, 1755`), line 12 (Delaware merged with Pennsylvania), `film.json` line 147 (`Fort Prince George` overlay), and coordinates (lines 144–174):** Check A and Check B agree these are acceptable game-board design choices and accurate geographic coordinates requiring no forced correction.
- **`spec.json` single-fact notes (`c25`–`c29` in `sources.json`):** Check B verified two independent canonical sources for each of the five facts bundled in Check A's old `c25` (Halifax 1749; Philadelphia overtaking Boston as largest city in British North America during the 1750s; Virginia as oldest and most populous colony; Fort Toulouse & Muscogee neutrality; Fort Saint-Frédéric at Crown Point on Lake Champlain).

### Perspectives, Tone & Sobriety (`check-a.md` §6 vs. Check B)
- **Check A and Check B agree** that the scenario texts (`film.json`, `story.json`, `spec.json`) maintain a sober, non-propagandistic register: Indigenous nations are named by their own preferred designations (*Haudenosaunee*, *Lenape*, *Odawa*, *Ojibwe*, *Mi'kmaq*, *Muscogee*, *Obwandiyag*), no commanders are heroized, no slurs or prohibited symbols appear, and crimes and violence against civilians—the deportation of the Acadians, frontier raids and scorched-earth destruction of Cherokee towns and St. Lawrence parishes, post-surrender attacks at Fort William Henry, plantation slavery, and the 1763 Fort Pitt smallpox blankets—are stated plainly.
- Applying the corrections in Section 1 fixes the remaining blind spots where enslaved majorities in French Louisiana (`dossier.md` line 15) and enslaved/free Black participants at Havana (`dossier.md` line 54) were misstated.
