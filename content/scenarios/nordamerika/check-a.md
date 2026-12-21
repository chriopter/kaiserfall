# CHECK A — Independent Historical Verification (`nordamerika`)

- **Checked files:**
  - `content/scenarios/nordamerika/film/film.json`
  - `content/scenarios/nordamerika/film/story.json`
  - `content/scenarios/nordamerika/spec.json`
  - `content/scenarios/nordamerika/dossier.md`
  - `content/scenarios/nordamerika/journey.*`: **not present** in repository at the time of inspection.
- **Methodology:** Every factual claim was checked via independent web searches before inspecting the 17 references in `dossier.md`. Afterward, each cited reference in `dossier.md` was checked to verify whether it exists and supports the specific claim attributed to it. Note: this environment provides web search summaries and grounded source URLs rather than a raw HTTP client, so exact full-page wording beyond search excerpts is noted conservatively where relevant.

---

## 1. Errors (with German replacements of similar length)

### E1. Havana 1762: "about 2,400 enslaved Africans took part as laborers in the British expedition"
- **Where:** `content/scenarios/nordamerika/dossier.md`, line 54 (section *Gewalt gegen die Bevölkerung*, citing `[11]`).
- **Problem:** Neither of the two sources cited under `[11]` (`blogs.loc.gov/law/2022/01/how-havana-became-british-for-eleven-months/` and `navyrecords.org.uk/the-siege-and-capture-of-havana-1762/`) substantiates that ~2,400 enslaved Africans served as laborers in the British expedition. Recent scholarship (Elena Schneider; Maria Alessandra Bollettino) and campaign records show that British commanders initially sought up to ~2,000 enslaved pioneers from Jamaica (plus ~600 from Martinique/Antigua), but Jamaican planters resisted without compensation guarantees and only ~600 enslaved pioneers arrived from Jamaica. Conversely, Spanish authorities mobilized thousands of enslaved and free Black defenders in Havana under promises of freedom (largely broken after 1763), and during the 11-month British occupation British merchants imported ~3,200 enslaved Africans into Cuba. ("2,400" appears in sources as the ~2,400 Spanish regular troops in Havana's garrison or ~2,400 post-siege British deaths, or licensing quota proposals.)
- **Sources:**
  - [Navy Records Society — *The Siege and Capture of Havana, 1762*](https://www.navyrecords.org.uk/the-siege-and-capture-of-havana-1762/)
  - [Library of Congress, *In Custodia Legis* — *How Havana Became British … For Eleven Months* (2022)](https://blogs.loc.gov/law/2022/01/how-havana-became-british-for-eleven-months/)
  - [Elena Schneider / Maria Alessandra Bollettino via UC Berkeley & UT Austin grounding summaries](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEan6i9WqoTk7jGG7QsgMGLacSgAr6efrVatH6qmJrvLCzGNmHAfjgkKkjfWUkaU_F7DYQP_Wk7trj5ezx4LZnDON4y8FsYXVWFuL52veCmJ_kKEOZFpdP9RHiNW6Mzn-90neOkHyVfbz6TFXoKuLWUVw==)
  - [UT Austin slavery/pioneers summary on 1762 Havana](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQG0SnEXQzhaBUOdbtnoCqzOadbaxYJNr9IylbzV4-eokxArzN5VcBc0Bhvoug3pY8vJr7XPFdNUuxMaHh9X8v83HdaFbn9JcUYIaHJ-JB9i-v8_rsxRKgbg_8VYDq8o32i-n2f2EZkLsie2d2mzZsQaCQaph9MRWQ6JYy-bXKecFc0Zg_Gih2_fNWmFhGhNnxSRIA==)
- **German replacement (similar length):**
  `Der Reichtum der südlichen Kolonien und Havannas beruhte auf versklavten Afrikanern; vor Havanna zwangen die Briten Hunderte aus der Karibik herbeigeschaffte Versklavte zu Schanzarbeiten, während auf spanischer Seite viele Versklavte für versprochene Freiheit kämpften.`

### E2. Louisiana population ca. 1750 presented as "about 10,000 [French settlers]"
- **Where:** `content/scenarios/nordamerika/dossier.md`, line 15 (`"in Kanada rund 60 000 französische Siedler und etwa 10 000 weitere in Louisiana [15]"`).
- **Problem:** The sentence states that ~10,000 more *French settlers* lived in Louisiana, and cites `[15]` (NPS Teacher's Education Kit, which only gives ~70,000 for all of New France and was admittedly read only via search snippet). In fact, mid-18th-century censuses (e.g., 1746) show roughly 3,200 white settlers and 4,730 people of African descent—meaning over half (~60%) of Louisiana's ~8,000–10,000 non-Indigenous population were enslaved Africans, not French settlers.
- **Sources:**
  - [64 Parishes — *French Colonial Louisiana*](https://64parishes.org/french-colonial-louisiana)
  - [U.S. National Park Service — *French and Indian War 1754–1763, Teacher's Education Kit*](https://www.nps.gov/common/uploads/teachers/lessonplans/F&I%20teacher%20background(508)5.pdf)
- **German replacement (similar length):**
  `Um 1750 lebten in den britischen Festlandskolonien mehr als 1,5 Millionen Menschen, in Kanada rund 60 000 französische Siedler und in Louisiana knapp 10 000 Nicht-Indigene, von denen über die Hälfte versklavte Afrikaner waren.`

### E3. Western Louisiana attributed to the 1763 Treaty of Paris instead of the 1762 Treaty of Fontainebleau
- **Where:** `content/scenarios/nordamerika/film/story.json`, `closing`, line 82 (`"Im Februar 1763 schloss man in Paris Frieden. Frankreich trat Kanada und das Land östlich des Mississippi an Großbritannien ab, das Land westlich davon ging an Spanien."`).
- **Problem:** The 1763 Treaty of Paris did not transfer western Louisiana to Spain; France had already secretly ceded western Louisiana and New Orleans to Spain on 3 November 1762 in the Treaty of Fontainebleau. This also contradicts `spec.json` line 66, which correctly mentions 1762.
- **Sources:**
  - [The Avalon Project, Yale Law School — *Treaty of Paris 1763*](https://avalon.law.yale.edu/18th_century/paris763.asp)
  - [64 Parishes — *Treaty of Fontainebleau*](https://64parishes.org/treaty-of-fontainebleau)
  - [Encyclopædia Britannica — *Treaty of Paris (1763)*](https://www.britannica.com/event/Treaty-of-Paris-1763)
- **German replacement (similar length):**
  `Im Februar 1763 schloss man in Paris Frieden. Frankreich trat Kanada und das Land östlich des Mississippi (ohne New Orleans) an Großbritannien ab; das Land westlich davon samt New Orleans hatte es bereits im November 1762 heimlich an Spanien übertragen. Spanien gab Florida und erhielt Havanna zurück.`

### E4. Mobile and Gulf Coast described as ceded to Spain in 1762
- **Where:** `content/scenarios/nordamerika/spec.json`, `regions` entry `louisiana`, line 66 (`"New Orleans und die Golfküste bis Mobile; vom Krieg kaum berührt, 1762 an Spanien abgetreten."`).
- **Problem:** Only western Louisiana and New Orleans (the Isle of Orleans) were ceded by France to Spain in 1762. Mobile and the French Gulf Coast east of the Mississippi were ceded by France to **Great Britain** in the February 1763 Treaty of Paris and became part of British West Florida.
- **Sources:**
  - [64 Parishes — *Treaty of Fontainebleau*](https://64parishes.org/treaty-of-fontainebleau)
  - [The Avalon Project, Yale Law School — *Treaty of Paris 1763* (Article 7)](https://avalon.law.yale.edu/18th_century/paris763.asp)
  - [Encyclopædia Britannica — *Treaty of Paris (1763)*](https://www.britannica.com/event/Treaty-of-Paris-1763)
- **German replacement (similar length):**
  `"New Orleans und die Golfküste bis Mobile; 1762 trat Frankreich New Orleans und West-Louisiana an Spanien ab, 1763 fiel Mobile an Großbritannien."`

### E5. Cherokee towns destroyed (1760–1761): "fifteen towns" conflates 1761 alone with both campaigns
- **Where:** `content/scenarios/nordamerika/film/film.json`, scene 8, line 94 (`"Britische Truppen zerstören fünfzehn Städte und ihre Felder."`); `content/scenarios/nordamerika/dossier.md`, line 52 (`"so im Cherokee-Land fünfzehn Städte und ihre Felder [8]"`).
- **Problem:** Colonel James Grant's **1761** expedition alone destroyed 15 Middle and Out Towns, *after* Colonel Archibald Montgomery's **1760** expedition had already burned several Lower Towns (such as Keowee and Estatoe). Saying British campaigns in 1760 and 1761 destroyed 15 towns understates the two campaigns combined.
- **Sources:**
  - [South Carolina Encyclopedia — *Cherokee War (1759–1761)*](https://www.scencyclopedia.org/sce/entries/cherokee-war-1759-1761/)
  - [NCpedia / Anchor — *Fort Dobbs and the French and Indian War*](https://www.ncpedia.org/anchor/fort-dobbs-and-french-and-indian)
  - [South Carolina Historical Society (via grounding summary on Montgomery 1760 & Sept 1761)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFk1RHym61qy_k2uQ98LqUcaQkwhgM-6kpcNPmHIA6l1UUuyTWoDqfPWaxWfMaKyuFb3P7WkWcd1padNv6VHl5DCZ7XcmOHcWgznklZtfnTMndcxjq-JXIJcs6SW-qwTQ0wUsWpX6vn1pm6zWS4wxtSrWlRVtHpDHfaPjgzPYV7cXDud3k=)
- **German replacements (similar length):**
  - `film.json` line 94: `Britische Feldzüge zerstören über fünfzehn Städte und ihre Felder. Im Frieden von 1761 verlieren die Cherokee Jagdgebiete.`
  - `dossier.md` line 52: `britische und koloniale Truppen zerstörten ihrerseits Dörfer, so im Cherokee-Land 1760 mehrere Untere Städte und 1761 unter James Grant weitere fünfzehn Städte samt ihren Feldern [8]`

### E6. British leadership 1754–1763 omits King George III and Pitt's 1761 resignation
- **Where:** `content/scenarios/nordamerika/film/story.json`, `sides[0].leader`, line 22; `content/scenarios/nordamerika/spec.json`, `sides[0].leader`, line 17 (`"König Georg II., ab 1757 Minister William Pitt; dreizehn Kolonien"`).
- **Problem:** The scenario runs through 1763 (`"1754 bis 1763"`), and `film.json` scene 9 explicitly names King George III. George II died on 25 October 1760 (succeeded by George III), and William Pitt resigned in October 1761. Leaving only George II and "from 1757 Pitt" creates an inaccuracy and internal inconsistency. (Likewise on the French side, Montcalm died in September 1759 and was succeeded in command by Lévis.)
- **Sources:**
  - [Encyclopædia Britannica — *French and Indian War*](https://www.britannica.com/event/French-and-Indian-War)
  - [Encyclopædia Britannica — *Proclamation of 1763*](https://www.britannica.com/event/Proclamation-of-1763)
- **German replacement (similar length):**
  `"König Georg II. (ab 1760 Georg III.), 1757–1761 Minister William Pitt; dreizehn Kolonien"`

### E7. `spec.json` still uses the rejected colonial war name `"Franzosen- und Indianerkrieg"`
- **Where:** `content/scenarios/nordamerika/spec.json`, line 5 (`"war": {"name": "Siebenjähriger Krieg in Nordamerika (Franzosen- und Indianerkrieg)", ...}`).
- **Problem:** `content/scenarios/nordamerika/dossier.md` line 5 explicitly rejects `"Franzosen- und Indianerkrieg"` as a one-sided name from the British/colonial perspective and states that the game avoids it in favor of `"Krieg um den Kontinent"` / Seven Years' War in North America.
- **Sources:**
  - [The Canadian Encyclopedia — *Seven Years' War*](https://www.thecanadianencyclopedia.ca/en/article/seven-years-war)
  - [U.S. Department of State, Office of the Historian — *French and Indian War/Seven Years' War, 1754–63*](https://history.state.gov/milestones/1750-1775/french-indian-war)
- **German replacement (similar length):**
  `"Siebenjähriger Krieg in Nordamerika"`

---

## 2. Invented or Dead Sources (Audit of `dossier.md` lines 98–114)

- **No fabricated/dead URLs found:** Every single one of the 17 entries in `dossier.md` (Canadian Encyclopedia `[1]–[3], [9]–[10]`, Dictionary of Canadian Biography `[4], [16]–[17]`, NPS `[5], [15]`, US State Dept `[6]`, Avalon Project `[7]`, South Carolina Encyclopedia `[8]`, Library of Congress & Navy Records Society `[11]`, UMass Amherst Peter d'Errico `[12]`, Encyclopedia.com `[13]`, Wikipedia `[13]–[14]`) corresponds to a real, existing publication/page verified in web search.
- **Protocol & attribution issues in the source list:**
  1. **Misattributed claim in `[11]`:** Both `[11]` URLs are real, but neither supports the `2,400 enslaved laborers` claim in `dossier.md` line 54 (see **E1**).
  2. **Over-claimed reading in `[15]`:** `dossier.md` line 116 admits `[15]` was only read via a search snippet; `[15]` gives ~70,000 for all of New France and does *not* support breaking Louisiana down into 10,000 French settlers (see **E2**).
  3. **Wikipedia used as primary reference in `[13]` and `[14]`:** `dossier.md` cites English Wikipedia for the Treaty of Easton, Ian K. Steele's 1990 casualty range (69–184) at Fort William Henry, and Signal Hill (1762), rather than primary/encyclopedic/scholarly works (e.g., [Encyclopedia Virginia Easton Minutes](https://encyclopediavirginia.org/entries/the-minutes-of-conferences-held-at-easton-in-october-1758/), [The Canadian Encyclopedia — Easton Treaty](https://www.thecanadianencyclopedia.ca/en/article/easton-treaty), [Parks Canada — Signal Hill](https://parks.canada.ca/lhn-nhs/nl/signalhill)).
  4. **Outdated `http://` links in `[4]`, `[16]`, `[17]`:** `biographi.ca` serves over `https://` (`https://www.biographi.ca/...`).
  5. **Review/access dates:** `dossier.md` lines 3 & 96 state `2026-10-02` and line 92 states `15. Dezember 2026` (current date is `2026-12-16`).

---

## 3. Doubtful or Disputed Claims

### D1. Jumonville Glen death toll: "13 French dead"
- **Where:** `content/scenarios/nordamerika/film/film.json`, line 24; `content/scenarios/nordamerika/dossier.md`, line 32.
- **Assessment:** Doubtful as an unqualified single number. George Washington's initial report to Governor Dinwiddie (29 May 1754) and Mount Vernon's Digital Encyclopedia state **10 killed, 1 wounded, 21 captured** (plus 1 escaped), while NPS Fort Necessity interpretive materials cite **13** (or 13–14 killed / 13–17 killed and wounded) and 21 captured, reflecting differing accounts and prisoners killed after the initial volley. Best stated as a range ("10 bis 13" or "etwa ein Dutzend").
- **Sources:**
  - [U.S. National Park Service — *Jumonville Glen*](https://www.nps.gov/fone/learn/historyculture/jumonville-glen.htm)
  - [Mount Vernon Digital Encyclopedia — *Jumonville Glen Skirmish*](https://www.mountvernon.org/library/digitalhistory/digital-encyclopedia/article/jumonville-glen-skirmish/)
  - [American Battlefield Trust — *Jumonville Glen*](https://www.battlefields.org/learn/revolutionary-war/battles/jumonville-glen)

### D2. Fort William Henry casualties: "69 to 184 killed and missing"
- **Where:** `content/scenarios/nordamerika/film/film.json`, line 49; `content/scenarios/nordamerika/dossier.md`, line 53.
- **Assessment:** Scholarly consensus follows Ian K. Steele (*Betrayals: Fort William Henry and the "Massacre"*, 1990) in rejecting the contemporary rumor of up to 1,500 dead and estimating 69 to 184 killed and missing (~3–8% of the ~2,308 garrison and camp followers). Marked doubtful here only because `dossier.md` relies on Wikipedia (`[14]`) rather than verifying Steele (1990) directly, and `The Canadian Encyclopedia` article summary did not independently confirm the exact 69–184 figure in search output (only ResearchGate's record of Steele's work and regional press did).
- **Sources:**
  - [The Canadian Encyclopedia — *Siege of Fort William Henry*](https://www.thecanadianencyclopedia.ca/en/article/siege-of-fort-william-henry)
  - [Dictionary of Canadian Biography — *Montcalm, Louis-Joseph de*](https://www.biographi.ca/en/bio/montcalm_louis_joseph_de_3E.html)
  - [Ian K. Steele, *Betrayals* (1990) via ResearchGate grounding summary](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGLhAOBIJqFmyM1WPF2ijMhAXFZGYaoBUxXM_u9FmEsRLVPCl81XvpKUQxLhokD-5AHL8S4iYf-d84KQY2BVk-gB-7qSAqG-RR02kp8kCDZjEAxlDfTmvibTjF-mcFHHi6uh0YHX9B35MMQal8301M7LymoLIrTSrg8jeeaVCdmgMcff0U=)

### D3. Fort Oswego prisoners: "1,700 prisoners" without mentioning post-surrender killings
- **Where:** `content/scenarios/nordamerika/dossier.md`, line 34 (`"nahm Montcalm Fort Oswego mit 1 700 Gefangenen"`).
- **Assessment:** Sources report ~1,600–1,700 prisoners (including ~120 women and workers), which is within normal rounding. However, Indigenous allies also attacked and killed an estimated 30–100+ prisoners/civilians after the surrender before French officers intervened—an omission that makes Oswego look cleaner than it was compared to Fort William Henry.
- **Sources:**
  - [Dictionary of Canadian Biography — *Montcalm, Louis-Joseph de*](https://www.biographi.ca/en/bio/montcalm_louis_joseph_de_3E.html)
  - [Encyclopædia Britannica — *French and Indian War*](https://www.britannica.com/event/French-and-Indian-War)
  - [American Battlefield Trust / Oswego historical grounding summary](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHBdv1_WJlCuPOU721vqYFpMxipP8wbO7qUOwGBsg0KUNYSLNggNeZ6dRy8nIjvMItaiNkdKeWKfE-5KnGYj9_csk0-htt4oqKyJxRybra2pqB4tbxssl9LzKGWngr8OP4UUuhju-MLmGWAQFGsPGiyIr89HAlXoBPrIE8plA==)

### D4. Cherokee peace treaty dated simply to "September 1761"
- **Where:** `content/scenarios/nordamerika/dossier.md`, line 40 (`"Frieden im September 1761"`).
- **Assessment:** Preliminary peace terms with South Carolina were signed at Ashley Ferry on 23 September 1761, followed by Virginia's Treaty of Long Island of the Holston (November 1761) and final ratification in Charlestown in December 1761. September 1761 is accurate as the start of peace, though ratification extended into late 1761.
- **Sources:**
  - [South Carolina Encyclopedia — *Cherokee War (1759–1761)*](https://www.scencyclopedia.org/sce/entries/cherokee-war-1759-1761/)
  - [South Carolina Historical Society grounding summary](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQG7f0oWdvQuqhNEwng1eCLRe9OcK6Tnh3V1PHJ3urnY6hSB0PpoBYqY6K5NaZZ4jHK9jZNnAQl6gqKBdNd9I0xL_jGvN99ZEeC-oV1unbSrFLN7lCYdUOqAVLhBfplRNFw4T6DmjK89G6dW3BbTVqWLfyoGVWoyNFLFbdK3hsdP1vgEnQ==)

---

## 4. Confirmed Claims

1. **War names & dates (1754–1763 in North America, 1756–1763 in Europe):** Confirmed ([Canadian Encyclopedia](https://www.thecanadianencyclopedia.ca/en/article/seven-years-war); [US State Dept](https://history.state.gov/milestones/1750-1775/french-indian-war)).
2. **British colonial population >1.5 million (incl. enslaved Africans) vs. ~70,000 in New France (~1:20 ratio):** Confirmed as standard mid-century estimates (1.2–2M vs. 55,000–75,000; ~1.5M vs. ~70,000 in NPS kit) ([NPS Teacher's Kit](https://www.nps.gov/common/uploads/teachers/lessonplans/F&I%20teacher%20background(508)5.pdf); [Canadian Encyclopedia](https://www.thecanadianencyclopedia.ca/en/article/seven-years-war)).
3. **1752 Pickawillany attack; 1753 French fort chain (Presque Isle, Le Boeuf, Venango); winter 1753/54 Washington mission for Dinwiddie; 1754 Fort Duquesne:** Confirmed ([Mount Vernon — Fort Necessity](https://www.mountvernon.org/library/digitalhistory/digital-encyclopedia/article/fort-necessity/); [NPS Fort Necessity](https://www.nps.gov/fone/index.htm)).
4. **28 May 1754 Jumonville Glen (~15 min, Washington & Tanaghrisson, 21 French captured, unknown who fired first, Washington's "bullets whistle ... charming" letter of 31 May 1754); 3 July 1754 Fort Necessity surrender & French `"l'assassinat"` document:** Confirmed ([Founders Online, May 31, 1754](https://founders.archives.gov/documents/Washington/02-01-02-0075); [NPS Jumonville Glen](https://www.nps.gov/fone/learn/historyculture/jumonville-glen.htm); [Mount Vernon — Fort Necessity](https://www.mountvernon.org/library/digitalhistory/digital-encyclopedia/article/fort-necessity/)).
5. **1755 four-pronged British plan; 9 July 1755 Monongahela (Braddock died 13 July); 8 Sept 1755 Lake George (Dieskau captured, William Johnson, Mohawk leader Theyanoguin/Hendrick killed); June 1755 Fort Beauséjour falls:** Confirmed ([Britannica — Battle of the Monongahela](https://www.britannica.com/event/Battle-of-the-Monongahela); [Dictionary of Canadian Biography — Johnson](https://www.biographi.ca/en/bio/johnson_william_4E.html); [Dictionary of Canadian Biography — Theyanoguin](https://www.biographi.ca/en/bio/theyanoguin_3E.html)).
6. **1755–1763 Acadian Deportation (~10,000 deported; ~1,649 of ~3,100 died after Louisbourg 1758; Charles Lawrence's unconditional oath demand; Thomas Davies' 1758 Grimross watercolor; "Cajun" etymology from Acadian):** Confirmed ([Canadian Encyclopedia — Acadian Expulsion](https://www.thecanadianencyclopedia.ca/en/article/the-deportation-of-the-acadians-feature); [64 Parishes — Spanish Colonial Louisiana](https://64parishes.org/spanish-colonial-louisiana); [National Gallery of Canada / Needham History grounding on Grimross](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQG3chaG6FNFef_uG0hAd_MRKKvn3UzhVXZmkGRSq9R0Myr4ItW1l0DAmC7hjkvfFMhg3759vlRm3yimLTRL95sH3TkVqHnZRR_m54QM4LyMh-Sj7JWmLbPvS6CA4Fiqnm4yBrJbZ1U=)).
7. **Montcalm–Vaudreuil strategic conflict; Aug 1756 Oswego fall; Aug 1757 Fort William Henry 6-day siege, free withdrawal terms, and Indigenous attack on departing column:** Confirmed ([Dictionary of Canadian Biography — Montcalm](https://www.biographi.ca/en/bio/montcalm_louis_joseph_de_3E.html); [Canadian Encyclopedia — Siege of Fort William Henry](https://www.thecanadianencyclopedia.ca/en/article/siege-of-fort-william-henry)).
8. **1758 turning point: Pitt's >20,000 regulars & naval blockade; 8 July 1758 Carillon (~3,800 French vs >15,000 British under Abercromby); 26 July 1758 Louisbourg (7-week siege); Aug 1758 Fort Frontenac destroyed; Oct 1758 Treaty of Easton (Pennsylvania relinquishes land west of Alleghenies); Nov 1758 French abandon Fort Duquesne:** Confirmed ([American Battlefield Trust — Fort Carillon](https://www.battlefields.org/learn/french-and-indian-war/battles/fort-carillon); [Canadian Encyclopedia — Louisbourg](https://www.thecanadianencyclopedia.ca/en/article/louisbourg); [Canadian Encyclopedia — Fort Frontenac](https://www.thecanadianencyclopedia.ca/en/article/fort-frontenac); [Encyclopedia Virginia — Easton Minutes](https://encyclopediavirginia.org/entries/the-minutes-of-conferences-held-at-easton-in-october-1758/); [Canadian Encyclopedia — Easton Treaty](https://www.thecanadianencyclopedia.ca/en/article/easton-treaty)).
9. **1759–1760 conquest of Canada: July 1759 Fort Niagara; June–Sept 1759 Québec siege (~9,000 under Wolfe, destruction of countryside); 13 Sept 1759 Plains of Abraham (~4,500 each, Wolfe & Montcalm die); 28 April 1760 Sainte-Foy (Lévis); May 1760 British fleet; Aug/Sept 1760 Seven Nations peace (Oswegatchie/Kahnawake); 8 Sept 1760 Montréal capitulation (Vaudreuil):** Confirmed ([Canadian Encyclopedia — Fort Niagara](https://www.thecanadianencyclopedia.ca/en/article/fort-niagara); [Canadian Encyclopedia — Plains of Abraham](https://www.thecanadianencyclopedia.ca/en/article/battle-of-the-plains-of-abraham); [Britannica — Battle of Quebec](https://www.britannica.com/event/Battle-of-Quebec-North-America-1759); [Canadian Encyclopedia — Lévis](https://www.thecanadianencyclopedia.ca/en/article/francois-gaston-de-levis); [Canadian Encyclopedia — Seven Nations](https://www.thecanadianencyclopedia.ca/en/article/seven-nations)).
10. **Cherokee War causes & key events (hostage killings at Fort Prince George Feb 1760; Fort Loudoun surrender Aug 1760; Attakullakulla & Oconostota; territorial losses):** Confirmed ([South Carolina Encyclopedia](https://www.scencyclopedia.org/sce/entries/cherokee-war-1759-1761/); [NCpedia](https://www.ncpedia.org/anchor/fort-dobbs-and-french-and-indian)).
11. **1761–1762 Spain & Atlantic/Caribbean: 1761 Franco-Spanish alliance, Jan 1762 British declaration of war; June–Aug 1762 Siege of Havana (Morro Castle stormed 30 July 1762, heavy British disease deaths); Summer–15 Sept 1762 St. John's / Battle of Signal Hill:** Confirmed ([Navy Records Society](https://www.navyrecords.org.uk/the-siege-and-capture-of-havana-1762/); [Royal Museums Greenwich — BHC0409](https://collections.rmg.co.uk/collections/objects/11993.html); [Parks Canada — Signal Hill](https://parks.canada.ca/lhn-nhs/nl/signalhill); [Britannica — French and Indian War](https://www.britannica.com/event/French-and-Indian-War)).
12. **10 Feb 1763 Treaty of Paris (Canada & eastern Louisiana except New Orleans to Britain, Saint-Pierre & Miquelon retained by France, Florida/Havana swap, no Indigenous participation):** Confirmed ([Avalon Project — Treaty of Paris 1763](https://avalon.law.yale.edu/18th_century/paris763.asp); [Britannica — Treaty of Paris 1763](https://www.britannica.com/event/Treaty-of-Paris-1763)).
13. **1763–1766 Pontiac's War (Obwandiyag, Fort Pitt smallpox blankets 24 June 1763 William Trent & 13/16/26 July 1763 Amherst–Bouquet letters; Oct 1763 Royal Proclamation along Appalachians; Benjamin West Oct 1764 Muskingum conference artwork; war debts/taxes & American Revolution):** Confirmed ([Canadian Encyclopedia — Pontiac](https://www.thecanadianencyclopedia.ca/en/article/pontiac); [UMass Amherst — Peter d'Errico](https://people.umass.edu/derrico/amherst/lord_jeff.html); [Britannica — Proclamation of 1763](https://www.britannica.com/event/Proclamation-of-1763); [Library of Congress — 2003688819](https://www.loc.gov/item/2003688819/); [Encyclopedia Virginia — Bouquet at a Council Fire](https://encyclopediavirginia.org/entries/colonel-bouquet-at-a-council-fire/); [US State Dept](https://history.state.gov/milestones/1750-1775/french-indian-war)).
14. **Haudenosaunee ("People of the Longhouse", 6 nations, Grand Council at Onondaga, Confederacy neutrality vs divided actions); Halifax founded 1749; Philadelphia largest city; Virginia most populous; Fort Toulouse (1717) & Muscogee diplomacy; Fort Saint-Frédéric (Crown Point):** Confirmed ([Dictionary of Canadian Biography — Johnson](https://www.biographi.ca/en/bio/johnson_william_4E.html); [Dictionary of Canadian Biography — Theyanoguin](https://www.biographi.ca/en/bio/theyanoguin_3E.html); [Encyclopedia of Alabama / grounding — Fort Toulouse](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQF5kVFSb2WWf4WLaQeAnBYZkyNeSmHc8u8X50KfMjwGrdt4PBxrAvQZAj6Yo19XXWLL9JgmX0rlY_apzR3OXI1dFvC-iHAo-GsCfyQ5qd1Jz6kpbSFYQi0I8oyVZEVxZtHfRB3geSlg8en6LO31NNfbGrAE_w==); [Nova Scotia Archives / Britannica — Halifax 1749](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEbhqD2cTvK4kRLplBT65HMFKqbg1jMZ5P7fKL3BqoLZiaPVopGSz05VIv-BkNyjj1irqk19ANcwJEK8NFZhhTnX1BF2_-rRHYiwUp7qI6hCdJRFL1wKzVH3ZU0j5S0Y_86vtCz7OZVtOPX51CPbwek-8DeLFM-shsbnfHMrgeB0Wb_rrVHKCl9JZz1hdbwhg==)).

---

## 5. Map Mistakes (`spec.json` & `film.json`)

1. **`spec.json` line 66 (`louisiana`):** Incorrectly states that Louisiana `"bis Mobile"` was ceded to Spain in 1762; Mobile (east of the Mississippi) was ceded by France to Great Britain in 1763 (British West Florida). *(See **E4**; [Treaty of Paris 1763](https://avalon.law.yale.edu/18th_century/paris763.asp); [Treaty of Fontainebleau](https://64parishes.org/treaty-of-fontainebleau).)*
2. **`spec.json` lines 39–40 (`akadien` vs. `neuschottland`) & line 9 (`design_notes`):**
   - The Acadian deportation note appears only on French-held `akadien` (Mainland New Brunswick), not on `neuschottland` (Nova Scotia peninsula), even though British authorities began the 1755 deportations in Nova Scotia itself (Grand-Pré, Annapolis Royal, Chignecto) before expelling residents from Île Royale, Île Saint-Jean, and the Saint John River in 1758.
   - `design_notes` line 9 notes that French western regions (`detroit`, `illinois`, `ohio_gabelung`, `niagara`) were posts on sovereign Indigenous land, but omits `akadien`, where Mi'kmaq and Wolastoqiyik remained unceded nations.
   - Sources: [Canadian Encyclopedia — Acadian Expulsion](https://www.thecanadianencyclopedia.ca/en/article/the-deportation-of-the-acadians-feature); [Parks Canada / grounding summary on St. John River 1758](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQG3chaG6FNFef_uG0hAd_MRKKvn3UzhVXZmkGRSq9R0Myr4ItW1l0DAmC7hjkvfFMhg3759vlRm3yimLTRL95sH3TkVqHnZRR_m54QM4LyMh-Sj7JWmLbPvS6CA4Fiqnm4yBrJbZ1U=).
3. **`spec.json` lines 99 & 101 (`pennsylvania`–`ohio_gabelung` & `virginia`–`ohio_gabelung` borders):** Labeled `"Forbes-Straße, 1758"` and `"Braddock-Straße, 1755"`, even though the map's `start_situation` is Summer 1754, before either road was cut across the Alleghenies. Reasonable for a multi-year game board, but anachronistic at turn 1.
4. **`spec.json` line 12 (`design_notes`):** Lists merged colonies (Maryland into Virginia, Georgia into Carolinas, etc.) but omits **Delaware** (the Lower Counties, implicitly merged into `pennsylvania`).
5. **`film.json` line 147 (`names.prince`: `"Fort Prince George"`):** Named in `film.json` overlays, but has no fort marker in `spec.json` `features` (unlike Fort Loudoun).
6. **Coordinates & Polylines (`spec.json` lines 144–174):** Spot-checked coordinates of cities, forts, rivers (St. Lawrence, Hudson, Ohio, Mississippi), and the Appalachians are geographically sound.

---

## 6. Missing Perspectives

1. **Enslaved and Free Black People across All Theaters:**
   - Slavery is noted briefly for British colonies (`film.json` scene 1) and southern plantations/Havana (`dossier.md` line 54), but omitted for **French Louisiana** (where enslaved Africans were ~60% of the non-Indigenous population around 1750) and Canada/Illinois (including enslaved Indigenous *panis*).
   - For **Havana 1762**, the texts miss both the **enslaved and free Black militias** who fought for Spain after being promised freedom (promises largely broken after 1763) and the **~3,200 enslaved Africans imported by British merchants** during the 11-month occupation ([64 Parishes — French Colonial Louisiana](https://64parishes.org/french-colonial-louisiana); [Royal Museums Greenwich & UC Berkeley grounding on Havana](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHmVNhzrLizRGj_s3dBQEts83B2TFkUabUtJxyqUc-ks7RS8zWEntZxkmnS6_P8P9sVFHh9yAu-Hl2qvWxzCQtDsLz4A_rXPwvC2OCzaXQMlcxJD1yq9-KKLQGvrMtrjC5VURP6iCq4irnF7Q==)).
2. **Women and Non-Combatant Civilians:**
   - Missing are **Haudenosaunee Clan Mothers** (who appointed/deposed sachems and held decisive voice in war and peace), **Cherokee women** (e.g., Beloved Women/diplomacy and civilian survival during the 1760–1761 scorched-earth campaigns), and the **women and children** among frontier captives (adopted into Indigenous nations or returned at Muskingum 1764) and Acadian deportees ([Library of Congress — Bouquet 1764](https://www.loc.gov/item/2003688819/); [Canadian Encyclopedia — Acadian Expulsion](https://www.thecanadianencyclopedia.ca/en/article/the-deportation-of-the-acadians-feature)).
3. **Intra-Indigenous Diplomacy & Omitted Confederacies:**
   - **Easton 1758:** The texts omit the disputed **1754 Albany Purchase** (in which Haudenosaunee leaders sold Susquehanna/Ohio lands over Lenape and Shawnee heads) and **Teedyuscung's** role, flattening a three-way dispute into a bilateral Pennsylvania–Ohio gesture ([Encyclopedia Virginia — Easton Minutes](https://encyclopediavirginia.org/entries/the-minutes-of-conferences-held-at-easton-in-october-1758/); [Canadian Encyclopedia — Easton Treaty](https://www.thecanadianencyclopedia.ca/en/article/easton-treaty)).
   - **Wabanaki Confederacy (Mi'kmaq, Wolastoqiyik, Abenaki, Penobscot):** Present as map names (`Dawnland`, `akadien`) and one line in `dossier.md`, but absent from `film.json` and `story.json`, including their 1760–1761 Peace and Friendship Treaties with Britain.
   - **Seven Nations of Canada:** Mentioned in one sentence in `film.json` scene 7, absent from `story.json` and barely noted in `dossier.md` ([Canadian Encyclopedia — Seven Nations](https://www.thecanadianencyclopedia.ca/en/article/seven-nations)).
4. **Canadien Rural Population & Spanish/Floridian Perspectives:**
   - **Canadiens:** Rural St. Lawrence inhabitants appear mostly as victims of Wolfe's 1759 burnings and passive subjects of Montréal's capitulation, with little on militia life or the post-1760 British military regime ([Canadian Encyclopedia — Plains of Abraham](https://www.thecanadianencyclopedia.ca/en/article/battle-of-the-plains-of-abraham)).
   - **Spain & Florida:** Spain appears only as a late entrant losing Florida for Havana, without its strategic motive (the 1761 Bourbon Family Compact) or the 1763 evacuation of Spanish and allied Indigenous residents from St. Augustine and Pensacola ([US State Dept](https://history.state.gov/milestones/1750-1775/french-indian-war); [Britannica — Treaty of Paris 1763](https://www.britannica.com/event/Treaty-of-Paris-1763)).
