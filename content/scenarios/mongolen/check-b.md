# Independent Historical Verification & Source Settlement (Check B): `mongolen`

Checked: 2026-12-16  
Files audited and settled:
- `content/scenarios/mongolen/check-a.md` (`check.md` is not present in this repository copy)
- `content/scenarios/mongolen/sources.json`
- `content/scenarios/mongolen/spec.json`
- `content/scenarios/mongolen/dossier.md`
- `content/scenarios/mongolen/film/film.json`
- `content/scenarios/mongolen/film/story.json`
- `web/static/story/quellen.md`
- `web/static/lang/story-mongolen.json`
- `journey.json`: **not present** anywhere in this repository copy (film staging lives in `content/scenarios/mongolen/film/direction.json`, which is not in the named edit list and is kept untouched; all edited `film.json` sentences preserve exact sentence counts, ≤180-character limits, and every pronunciation token required by `direction.say`).

**Method:** Before reading `content/scenarios/mongolen/check-a.md`, Check B independently verified the twenty historical claims that matter most across the scenario files using live `search_web` lookups against primary sources in scholarly editions, museum and archive records, specialist academic reference works (*Encyclopædia Iranica*, *ChinaKnowledge.de*, *TDV İslâm Ansiklopedisi*, *Internet Encyclopedia of Ukraine*), Cambridge University Press histories, UNESCO, and *Encyclopædia Britannica* (using Wikipedia solely to identify primary and academic literature, never as a source). After the independent audit, `check-a.md` was read and every divergence between the original scenario texts, Check A, and Check B was settled directly at the sources. Every URL cited below and in `sources.json`, `dossier.md`, and `quellen.md` was verified verbatim via `search_web`.

---

## 1. Independent Audit of the Twenty Claims That Matter Most (Conducted Before Reading `check-a.md`)

1. **1206 Kurultai on the Onon, title Chinggis Khan, decimal system & 95 *mingghan* (`c01`)** — **Confirmed.** At the 1206 assembly at the headwaters of the Onon, Temüjin was proclaimed Chinggis Khan and organized the steppe forces across tribal lines into tens, hundreds, and ninety-five thousands (*mingghan*) alongside the imperial guard (*keshig*).  
   - URLs: https://cedar.wwu.edu/cedarbooks/4/ · https://www.iranicaonline.org/articles/cengiz-khan · https://www.metmuseum.org/toah/hd/khan1/hd_khan1.htm

2. **Subjugation of Naimans (1204), Forest Peoples (1207), Uyghurs (1209), and Karluks (1211) (`c02, c04, c05`)** — **Confirmed.** Defeat of the Naimans in 1204, Jochi's 1207 subjugation of the Oirats and Yenisei Kirghiz („Waldvölker“) and Irtysh appanage, Idiqut Barchuq Art Tegin's voluntary alignment in 1209 (Qocho/Beshbaliq), and the 1211 submission of Karluk rulers (Almaliq, Qayaliq) are all confirmed.  
   - URLs: https://cedar.wwu.edu/cedarbooks/4/ · https://www.iranicaonline.org/articles/joci · https://www.iranicaonline.org/articles/qara-khetay · https://www.cambridge.org/core/books/cambridge-history-of-the-mongol-empire/339475953C6AECE567FA50F1AED951A7

3. **Rus' Principalities & Halych-Volhynia in Spring 1219 (`spec.json` `rus`, `galitsch`; `dossier.md`; `c25`)** — **Correction needed on Halych 1219–1221.** Grand Prince Yuri II Vsevolodovich resumed rule in Vladimir-Suzdal in February 1218 after Konstantin's death (confirmed for spring 1219), and Danylo Romanovych held Volhynia. However, Mstyslav Mstyslavych only *began* his campaign for Halych in early 1219 (briefly expelling Hungarian prince Coloman before a late-1219 Polish-Hungarian counteroffensive restored Coloman) and did not decisively defeat and capture Coloman to secure Halych until **1221**.  
   - URLs: https://www.encyclopediaofukraine.com/display.asp?linkPath=pages%5CK%5CA%5CKalkaRiver.htm · https://www.encyclopediaofukraine.com/display.asp?linkPath=pages%5CC%5CU%5CCumans.htm · https://sourcebooks.fordham.edu/source/novgorod1.asp

4. **Early Jin War (1211–1223): Yehuling, Bianliang move, Zhongdu sack, Liaodong, Dongxia, and Muqali (`c09–c13`)** — **Confirmed (with minor Shandong date refinement).** Invasion of Jin in 1211 (Yehuling), Yelü Liuge's 1212–1213 Khitan revolt in Liaodong, Jin court relocation to Bianliang (Kaifeng) in 1214, fall of Zhongdu and Puxian Wannu's Dongzhen/Eastern Xia in 1215 (crushed by Güyük in 1233), Muqali's 1217 appointment as *guowang* and 1218 capture of Taiyuan and Pingyang, and Jin's 1220 Nine Dukes (*Jiugong*) policy are confirmed; Shandong's „Red Coats“ (*Hong'ao*) uprisings began around 1214–1215 and escalated with Song backing from 1218.  
   - URLs: https://www.chinaknowledge.de/History/Altera/jin.html · https://www.chinaknowledge.de/Literature/Misc/mengdabeilu.html · https://ctext.org/wiki.pl?if=en&res=469231 · https://www.cambridge.org/core/books/cambridge-history-of-china/volume-6-alien-regimes-and-border-states-9071368

5. **Qara Khitai Annexation (1218) and Otrar Incident (1218) (`c19, c21`)** — **Confirmed.** Jebe's 1218 defeat of the Naiman usurper Küchlüg annexed Balasaghun and Kashgar up to the Syr Darya; Otrar governor Inalchuq (Ghayir Khan) arrested and executed Chinggis Khan's caravan of roughly 450 merchants in 1218, and Muhammad II killed Chinggis Khan's chief envoy (Uquna in *Secret History* § 254), precipitating the 1219 invasion.  
   - URLs: https://www.iranicaonline.org/articles/qara-khetay · https://www.iranicaonline.org/articles/otrar · https://cedar.wwu.edu/cedarbooks/4/

6. **Khwarazmian Empire, Salghurid Fars, Kerman, Azerbaijan, and Mesopotamia in Spring 1219 (`c20, c40, c43`)** — **Two corrections needed in `spec.json`.** Muhammad II's 1219 holdings and Eldiguzid Atabeg Özbeg's de facto autonomy in Azerbaijan are confirmed, but: (a) `spec.json` (`fars`) erroneously made **Sa'd I** (d. 1226) the ruler who preserved Shiraz by submitting to the Mongols, whereas it was his son **Abū Bakr b. Saʿd** (r. 1226–1260, *Qutlugh Khan*) under Ögedei; and (b) `spec.json` (`bagdad`) attributed all of Mesopotamia to Abbasid Caliph al-Nasir, whose direct rule covered central and southern Iraq while Upper Mesopotamia (*al-Jazira*) stood under Zengid/Lu'lu'id, Artuqid, and Ayyubid rulers.  
   - URLs: https://www.iranicaonline.org/articles/khwarazmshah/iii-the-line-of-anustigin/ · https://www.iranicaonline.org/articles/atabakan-e-fars · https://www.iranicaonline.org/articles/baghdad/baghdad-iranian-connection-i-pr-mongol · https://www.britannica.com/biography/al-Nasir

7. **1219 Army Size and the Kyzylkum Desert March to Bukhara (Feb 1220) (`c22, c39, c41`)** — **Correction needed in `film.json` Scene 2.3.** Modern scholarship estimates Chinggis Khan's **total** multi-column 1219 invasion army at ~70,000–110,000 core/allied troops (outer range ~75,000–150,000 with auxiliaries), divided across at least four columns (Otrar, lower Syr Darya, Khujand, and the Kyzylkum march). `film.json` Scene 2.3 falsely marched the entire 75,000–150,000-man army across the Kyzylkum Desert. Also Muhammad II died on a Caspian island near Abaskun in Shawwal 617 AH (**December 1220 or January 1221**).  
   - URLs: https://www.iranicaonline.org/articles/bukhara-iii · https://www.iranicaonline.org/articles/khwarazmshah/iii-the-line-of-anustigin/ · https://www.britannica.com/biography/Genghis-Khan · https://www.cambridge.org/core/books/cambridge-history-of-the-mongol-empire/339475953C6AECE567FA50F1AED951A7

8. **Gurganj, Merv, Nishapur, Parwan, and the Battle of the Indus (1221) (`c22, c23`)** — **Confirmed.** Sack of Gurganj/Urgench (1221), Tolui's devastation of Merv and Nishapur (1221), Jalal al-Din's victory over Shigi Qutuqu at Parwan, and his defeat by Chinggis Khan on the Indus in November 1221 (escaping across the river and fighting on until 1231) are confirmed.  
   - URLs: https://www.iranicaonline.org/articles/nishapur-1-historical-geography-and-history · https://www.iranicaonline.org/articles/khwarazmshah/iii-the-line-of-anustigin/ · https://cedar.wwu.edu/cedarbooks/4/

9. **Caspian Raid, Battle of the Kalka River (31 May 1223), Volga Bulgaria, and Jebe's Fate (`c24, c25`)** — **Correction needed in `film.json` Scene 3.4.** Defeat of Georgia (1220–1221), Caucasus crossing, raid on Sudak (Jan 1223), victory over Khan Köten and the Rus' princes at the Kalka River (31 May 1223), and the Volga Bulgar ambush (late 1223) are confirmed, **except** that `film.json` stated both Jebe and Subutai returned east: Jebe vanishes from historical records around 1223–1224 and his fate (death on the return march vs. earlier death near the Dnieper/Kalka, argued by Stephen Pow 2017) is disputed.  
   - URLs: https://sourcebooks.fordham.edu/source/novgorod1.asp · https://www.encyclopediaofukraine.com/display.asp?linkPath=pages%5CK%5CA%5CKalkaRiver.htm · https://www.iranicaonline.org/articles/golden-horde

10. **Destruction of Western Xia and Chinggis Khan's Death in August 1227 (`c06, c07, c08`)** — **Correction needed in `film.json` Scene 4.1.** Western Xia's 1210 tributary submission, 1219 troop refusal, and 1226–1227 destruction are confirmed, as is the dispute over Chinggis Khan's cause of death (*Secret History* hunting-fall fever vs. *Yuan shi* illness). However, `film.json` Scene 4.1 stated Chinggis Khan died **„vor Xingqing“**; in reality, while Mongol forces besieged Xingqing (Yinchuan), Chinggis Khan spent the summer far to the south in the **Liupan Mountains / Qingshui region** (Gansu/southern Ningxia) and died there in August 1227 just before Xingqing fell.  
    - URLs: https://cedar.wwu.edu/cedarbooks/4/ · https://www.iranicaonline.org/articles/cengiz-khan · https://www.britannica.com/place/Xi-Xia · https://www.chinaknowledge.de/History/Altera/xixia.html

11. **Fall of Bianliang (1233), Jin Gunpowder Bombs (*zhentianlei*), and Joint Mongol-Song Assault on Caizhou (1234) (`c16, c45`)** — **Correction needed in `dossier.md` line 40.** Tolui's outflanking of Tongguan (1231–1232), Jin deployment of cast-iron gunpowder bombs (*zhentianlei*) defending Bianliang (1232–1233), Bianliang's surrender (1233), and the joint Mongol-Song capture of Caizhou (Feb 1234) followed by the 1235–1279 Mongol-Song war are confirmed. However, at Caizhou Emperor **Aizong** abdicated to **Wanyan Chenglin** (Emperor Mo) right before hanging himself, and Chenglin died in battle hours later—so Aizong was not „der letzte Jin-Herrscher“.  
    - URLs: https://www.chinaknowledge.de/History/Altera/jin.html · https://www.britannica.com/topic/Jin-dynasty-China-Mongolia-1115-1234 · https://www.cambridge.org/core/books/cambridge-history-of-china/volume-6-alien-regimes-and-border-states-9071368

12. **Karakorum (1220/1235), Uyghur Script (1204), Postal Network (*yam*/*paiza*), and Güyük's 1246 Letter (`c03, c44`)** — **Confirmed.** Adoption of the vertical Uyghur script via captured Naiman seal-keeper Tata-tonga (1204), Karakorum supply camp (~1220) and Ögedei's 1235 walls, horse-relay postal stations (*yam*) with metal passes (*paiza*), and Great Khan Güyük's November 1246 Persian ultimatum to Pope Innocent IV with red Uyghur-script imperial seal in the Vatican Apostolic Archives are all confirmed.  
    - URLs: https://depts.washington.edu/silkroad/cities/mongolia/karakorum.html · https://www.iranicaonline.org/articles/guyuk-khan · https://www.metmuseum.org/art/collection/search/39624 · https://www.britannica.com/topic/Mongol-empire

13. **Batu and Subutai's Western Campaign (1236–1242), Rus' Conquest, and the Disputed 1242 Withdrawal (`c26, c27, c28, c42`)** — **Disputed status needed in `film.json` Scene 5.4 and `dossier.md`.** Destruction of Volga Bulgaria (1236), Ryazan (Dec 1237), Vladimir and Grand Prince Yuri II's death on the Sit River (Feb / 4 Mar 1238), spring thaw before Novgorod, fall of Kiev (6 Dec 1240), and establishment of Sarai and Golden Horde census/tribute over the Rus' are confirmed. However, why Batu withdrew from Central Europe in 1242 is actively disputed among historians (Ögedei's December 1241 death vs. climate/pasture crisis vs. fortifications, logistics, and princely politics): `story.json` already flagged this as disputed, whereas `film.json` Scene 5.4 and `dossier.md` stated Ögedei's death as the settled cause.  
    - URLs: https://sourcebooks.fordham.edu/source/novgorod1.asp · https://www.encyclopediaofukraine.com/display.asp?linkPath=pages%5CB%5CA%5CBatuKhan.htm · https://depts.washington.edu/silkroad/texts/carpini.html · https://www.cambridge.org/core/books/cambridge-history-of-the-mongol-empire/339475953C6AECE567FA50F1AED951A7

14. **Transcaucasia (1236) and Battle of Köse Dağ (June/July 1243) (`c29`)** — **Location in `spec.json` confirmed; primary-source date split noted.** Chormaqan's subjugation of Georgia and Greater Armenia from 1236 and Baiju's decisive victory over Sultan Kaykhusraw II of Rum at **Köse Dağ** in 1243 are confirmed. Primary Seljuk and specialist geography place the battlefield at **Kösedağ between Zara and Suşehri in Sivas Province** (`37.95° E, 39.90° N`), east of Sivas; sources diverge by one week on the exact day (**6 Muḥarram 641 / 26 June 1243** in *Iranica* vs. **14 Muḥarram 641 / 3 July 1243** in Ibn Bîbî / *TDV İslâm Ansiklopedisi*).  
    - URLs: https://www.iranicaonline.org/articles/bayju · https://islamansiklopedisi.org.tr/kosedag-savasi · https://www.britannica.com/topic/Seljuq

15. **Tibet (1240/1247) and Goryeo / *Tripitaka Koreana* (1219, 1231–1259) (`c18, c30, c46`)** — **Confirmed (with 1237–1248/1251 carving nuance).** Köden's 1240 Tibetan raid and the 1247 Liangzhou accord with Sakya Pandita are confirmed, as are the 1219 Kangdong operation, 1231–1259 Mongol invasions of Goryeo, Ganghwa Island refuge (from 1232), Goryeo's 1259 submission, and the 81,258 woodblocks of the *Tripitaka Koreana* at Haeinsa (engraved 1237–1248 per UNESCO; royal project completed/dedicated 1251).  
    - URLs: https://www.britannica.com/biography/Sakya-Pandita · https://www.britannica.com/topic/Goryeo-dynasty · https://whc.unesco.org/en/list/737

16. **Möngke's Election (1251) and Conquest of Dali (1253–1254) (`c31`)** — **Confirmed.** Möngke's 1251 election as Great Khan and Kublai and Uriyangkhadai's highland flanking march conquering the Dali Kingdom in Yunnan in 1253–1254 are confirmed.  
    - URLs: https://www.chinaknowledge.de/History/Altera/dali.html · https://www.britannica.com/topic/Mongol-empire

17. **Hülegü's Destruction of Alamut (1256), Chinese Siege Engineers, and Sack of Baghdad (Feb 1258) (`c32, c33, c39, c45`)** — **Death-toll range broadened in `film.json` Scene 7.4.** Surrender of Rukn al-Din Khurshah and demolition of Alamut (late 1256), deployment of 1,000 North Chinese siege-engineer households, and the January–February 1258 siege and sack of Baghdad with execution of Caliph al-Musta'sim (20 Feb 1258) are confirmed. Modern historians reject medieval claims of 800,000–2,000,000 dead and estimate **tens of thousands to hundreds of thousands** (`film.json` Scene 7.4 previously gave only „Zehntausende“).  
    - URLs: https://www.iranicaonline.org/articles/hulagu-khan · https://www.iranicaonline.org/articles/alamut · https://www.iranicaonline.org/articles/baghdad/baghdad-iranian-connection-ii/ · https://www.iranicaonline.org/articles/historiography-iv/

18. **Death of Great Khan Möngke before Diaoyucheng in August 1259 (`c34`)** — **Disputed cause made explicit in `film.json` Scene 8.2.** Möngke died in August 1259 (11 Aug in Persian sources) besieging Diaoyucheng (Hezhou, Sichuan); sources remain divided between camp epidemic/dysentery (Rashid al-Din) and wounds from Song siege weapons (*Yuan shi*, Song, and Syriac traditions).  
    - URLs: https://www.chinaknowledge.de/History/Yuan/yuan-event.html · https://www.cambridge.org/core/books/cambridge-history-of-china/volume-6-alien-regimes-and-border-states-9071368

19. **Aleppo, Damascus, Hülegü's Withdrawal, and Battle of Ain Jalut (3 September 1260) (`c35, c36`)** — **Correction needed in `film.json` Scene 8.3, `dossier.md` line 44, and `spec.json` line 128.** Hülegü stormed Aleppo in January 1260 (with Het'um I and Bohemond VI), but dispatched **Kitbuqa** to occupy Damascus (March 1260) while withdrawing eastward with his main army; Mamluk Sultan Qutuz and commander Baybars defeated and killed Kitbuqa at Ain Jalut on 3 September 1260.  
    - URLs: https://www.iranicaonline.org/articles/hulagu-khan · https://www.britannica.com/event/Battle-of-Ayn-Jalut · https://www.britannica.com/biography/Baybars-I

20. **1260 Fragmentation into Four Khanates, Systematic Violence (*hashar*, Artisan Deportations), and 14th-Century Plague (`c37, c38, c47`)** — **Confirmed.** The 1260–1264 Toluid Civil War (Kublai vs. Ariq Böke), 1262 Berke–Hülegü war, division into four khanates, systematic use of *hashar* captive siege levies and continent-wide artisan deportations (witnessed by Carpini 1246 and Rubruck 1254 at Karakorum), and 14th-century transmission of plague (*Yersinia pestis*) along connected Eurasian steppe and Black Sea routes are all confirmed.  
    - URLs: https://depts.washington.edu/silkroad/texts/carpini.html · https://depts.washington.edu/silkroad/texts/rubruck.html · https://www.britannica.com/event/Black-Death · https://www.cambridge.org/core/books/cambridge-history-of-the-mongol-empire/339475953C6AECE567FA50F1AED951A7

---

## 2. Point-by-Point Settlement (Original Files vs. `check-a.md` vs. Check B)

### S01. Battle of Köse Dağ (1243) Coordinates & Date (`spec.json` lines 126, 293; `dossier.md` line 42; `sources.json` `c29`; `check-a.md` § 5.1)
- **Who was right:** **Original `spec.json` and Check B were right on coordinates; Check A (§ 5.1) was wrong.** Check B adds the primary-source date divergence (26 June vs. 3 July 1243).
- **Why:** Check A (§ 5.1 and `c29` note) flagged `lon: 37.95, lat: 39.90` (near Zara/Suşehri in Sivas Province) as a map mistake and argued the battle belonged ~150 km northeast at `39.60° E, 40.28° N` between Erzincan and Gümüşhane (near modern Köse in Gümüşhane Province). Settling this at primary Seljuk historiography (Ibn Bîbî's *el-Evâmirü'l-Alâiyye*) and specialist scholarship (*TDV İslâm Ansiklopedisi* „Kösedağ Savaşı“, Claude Cahen, *Encyclopædia Iranica* „Bāyjū“) proves Check A confused two homonymous places in Turkey: Sultan Kaykhusraw II advanced east from Sivas and camped at **Kösedağ between Zara and Suşehri in Sivas Province** (~80 km east of Sivas above the Kelkit valley, right at `~37.95° E, 39.90° N`). Coordinates in `spec.json` therefore remain unchanged. On the exact date, *Iranica* (`bayju`) gives **6 Muḥarram 641 / 26 June 1243** whereas Ibn Bîbî and *TDV İslâm Ansiklopedisi* give **14 Muḥarram 641 / 3 July 1243**; `spec.json`, `dossier.md`, `quellen.md`, and `sources.json` (`c29`) now note both dates (`26. Juni bzw. 3. Juli 1243`).
- **URLs:** https://www.iranicaonline.org/articles/bayju · https://islamansiklopedisi.org.tr/kosedag-savasi · https://www.britannica.com/topic/Seljuq

### S02. Place of Chinggis Khan's Death in August 1227 (`film.json` Scene 4.1; `story-mongolen.json`; `dossier.md` line 40; `sources.json` `c08`; `check-a.md` § 4.2)
- **Who was right:** **Check B was right** (original `film.json` erred; Check A § 4.2 missed it).
- **Why:** `film.json` Scene 4.1 stated that Chinggis Khan *„stirbt aber im August 1227 vor Xingqing“* (and `dossier.md` line 40 wrote *„während der Endkämpfe um Xingqing“*). While Mongol forces besieged the Western Xia capital Xingqing (modern Yinchuan), Chinggis Khan himself passed the summer of 1227 campaigning and encamped hundreds of kilometers south in the **Liupan Mountains (Liupanshan) / Qingshui area** (southern Ningxia/Gansu), where he died in August 1227 shortly before Xingqing surrendered. Corrected in `film.json`, `story-mongolen.json`, `dossier.md`, and `sources.json` (`c08`), keeping `Xingqing` in the sentence for the siege of the capital (and preserving the `direction.say` token).
- **URLs:** https://cedar.wwu.edu/cedarbooks/4/ · https://www.iranicaonline.org/articles/cengiz-khan · https://www.britannica.com/place/Xi-Xia

### S03. Salghurids of Fars: Sa'd I vs. Abū Bakr b. Saʿd (`spec.json` line 123; `sources.json` `c20, c43`; `check-a.md` § 4.5)
- **Who was right:** **Check B was right** (original `spec.json` line 123 erred; Check A missed it in `spec.json`).
- **Why:** `spec.json` (`regions["fars"].note`) wrote: *„der Salghuriden-Atabeg Sa'd I. von Fars war ihm seit 1217/18 tributpflichtig und wahrte Schiras später durch Unterwerfung unter die Mongolen.“* Sa'd I died in 1226; it was his son and successor **Abū Bakr b. Saʿd** (r. 1226–1260, *Qutlugh Khan*) who voluntarily submitted to Great Khan Ögedei and spared Shiraz. Corrected in `spec.json` line 123 and `sources.json` (`c43`).
- **URLs:** https://www.iranicaonline.org/articles/atabakan-e-fars · https://www.cambridge.org/core/books/cambridge-history-of-the-mongol-empire/339475953C6AECE567FA50F1AED951A7

### S04. Mstyslav Mstyslavych and Halych, 1219–1221 (`spec.json` line 138; `dossier.md` lines 31, 93; `sources.json` `c25`; `check-a.md` § 4.6)
- **Who was right:** **Check B was right** (both original files and Check A § 4.6 treated the expulsion of Hungarian forces from Halych as completed in 1219).
- **Why:** Primary Rus' chronicles and *Internet Encyclopedia of Ukraine* confirm that Mstyslav Mstyslavych began fighting Hungarian-Polish forces for Halych in **1219** (briefly taking it in early 1219 and allying with Danylo Romanovych of Volhynia before Coloman was reinstalled later in 1219) and only defeated and captured Coloman to secure Halych in **1221**. `galitsch` rightly stays with `rus` for spring 1219 (Volhynia under Danylo + Mstyslav's 1219 entry into Halych), while `spec.json`, `dossier.md`, and `sources.json` (`c25`) now accurately state `1219–1221`.
- **URLs:** https://www.encyclopediaofukraine.com/display.asp?linkPath=pages%5CK%5CA%5CKalkaRiver.htm · https://www.encyclopediaofukraine.com/display.asp?linkPath=pages%5CC%5CU%5CCumans.htm · https://sourcebooks.fordham.edu/source/novgorod1.asp

### S05. Kyzylkum Desert Flanking Column vs. Total 1219 Army (`film.json` Scene 2.3; `story-mongolen.json`; `sources.json` `c41`; `check-a.md` E1)
- **Who was right:** **Check A (E1) and Check B agree** against the original `film.json`.
- **Why:** Applying the 75,000–150,000 total-army estimate directly to Chinggis Khan's Kyzylkum desert march ignores the division of the 1219 force into multiple armies (Otrar under Chagatai and Ögedei, lower Syr Darya under Jochi, Khujand, and the Kyzylkum column under Chinggis Khan and Tolui). Moreover, because sub-column figures (~30,000–50,000) are much less secure than total-army estimates, `film.json` Scene 2.3 now states cleanly that the empire attacked with roughly 75,000 to 150,000 men in all and the Khan led one part of the army through the Kyzylkum Desert to Bukhara and Samarkand.
- **URLs:** https://www.iranicaonline.org/articles/bukhara-iii · https://www.britannica.com/biography/Genghis-Khan · https://www.cambridge.org/core/books/cambridge-history-of-the-mongol-empire/339475953C6AECE567FA50F1AED951A7

### S06. Hülegü vs. Kitbuqa at Damascus in 1260 (`film.json` Scene 8.3; `dossier.md` line 44; `spec.json` line 128; `story-mongolen.json`; `sources.json` `c35`; `check-a.md` E2)
- **Who was right:** **Check A (E2) was right on `film.json`, and Check B additionally corrects the identical error in `dossier.md` (line 44) and `spec.json` (line 128), which Check A overlooked.**
- **Why:** Hülegü personally stormed Aleppo in January 1260, then sent his general **Kitbuqa** south to occupy Damascus (March 1260) while Hülegü withdrew eastward toward Azerbaijan with the main army. Corrected across all three files (`film.json`, `dossier.md`, `spec.json`) plus `story-mongolen.json`.
- **URLs:** https://www.iranicaonline.org/articles/hulagu-khan · https://www.britannica.com/event/Battle-of-Ayn-Jalut

### S07. Caizhou 1234: Emperor Aizong's Abdication to Wanyan Chenglin (`dossier.md` line 40; `sources.json` `c16`; `check-a.md` E3)
- **Who was right:** **Check A (E3) and Check B agree** against the original `dossier.md` line 40.
- **Why:** Emperor Aizong abdicated at Caizhou on 9 February 1234 to Wanyan Chenglin (Emperor Mo) right before hanging himself, and Chenglin died in the ensuing fighting. Corrected in `dossier.md` line 40.
- **URLs:** https://www.chinaknowledge.de/History/Altera/jin.html · https://www.britannica.com/topic/Jin-dynasty-China-Mongolia-1115-1234

### S08. Abbasid Rule in Mesopotamia vs. Upper Mesopotamia (*al-Jazira*) (`spec.json` line 127; `dossier.md` line 34; `sources.json` `c40`; `check-a.md` E4)
- **Who was right:** **Check A (E4) and Check B agree** against the original `spec.json` line 127.
- **Why:** Caliph al-Nasir directly governed central and southern Iraq around Baghdad and Basra, whereas Upper Mesopotamia (*al-Jazira*, Mosul, Mardin) stood under Zengid/Lu'lu'id, Artuqid, and Ayyubid rulers. Clarified in `spec.json` line 127 and `dossier.md` line 34.
- **URLs:** https://www.iranicaonline.org/articles/baghdad/baghdad-iranian-connection-i-pr-mongol · https://www.britannica.com/biography/al-Nasir

### S09. Disappearance of Jebe in 1223–1224 (`film.json` Scene 3.4; `story-mongolen.json`; `dossier.md` line 38; `sources.json` `c25`; `check-a.md` § 3.1)
- **Who was right:** **Check A (§ 3.1) and Check B agree** against the original `film.json` Scene 3.4.
- **Why:** Only Subutai is attested returning east after the 1223 Kalka and Volga Bulgaria fighting; Jebe disappears from the sources and his fate is disputed in modern scholarship. Corrected in `film.json`, `story-mongolen.json`, and `dossier.md`.
- **URLs:** https://www.iranicaonline.org/articles/golden-horde · https://www.encyclopediaofukraine.com/display.asp?linkPath=pages%5CK%5CA%5CKalkaRiver.htm · https://sourcebooks.fordham.edu/source/novgorod1.asp

### S10. Disputed Causes of Batu's 1242 Withdrawal from Central Europe (`film.json` Scene 5.4; `story-mongolen.json`; `dossier.md` lines 42 & 80ff.; `story.json` line 94; `sources.json` `c42`)
- **Who was right:** **`story.json` line 94 and Check B were right**; `film.json` Scene 5.4 and `dossier.md` line 42 treated Ögedei's death as the sole undisputed cause (an internal contradiction Check A did not flag).
- **Why:** Historians remain divided over the relative weight of Ögedei's death (Dec 1241), wet weather/pasture limits (Büntgen & Di Cosmo 2016), and fortifications, casualties, and regional war aims (Pow, Jackson, *Cambridge History of the Mongol Empire*). `film.json` Scene 5.4, `story-mongolen.json`, and `dossier.md` (Phase 3 and *Was unter Historikern umstritten ist*) now explicitly present the 1242 withdrawal reasons as disputed.
- **URLs:** https://www.cambridge.org/core/books/cambridge-history-of-the-mongol-empire/339475953C6AECE567FA50F1AED951A7 · https://www.britannica.com/place/Golden-Horde · https://www.encyclopediaofukraine.com/display.asp?linkPath=pages%5CB%5CA%5CBatuKhan.htm

### S11. Baghdad 1258 Modern Casualty Estimates (`film.json` Scene 7.4; `story-mongolen.json`; `sources.json` `c39`; `check-a.md` § 3.2)
- **Who was right:** **Check A (§ 3.2) and Check B agree** against the original `film.json` Scene 7.4.
- **Why:** Modern historians reject 800,000–2,000,000 medieval figures and place actual mortality across **tens of thousands to hundreds of thousands** (*Zehntausende bis Hunderttausende*), not merely *Zehntausende*. Updated in `film.json` and `story-mongolen.json`.
- **URLs:** https://www.iranicaonline.org/articles/hulagu-khan · https://www.iranicaonline.org/articles/baghdad/baghdad-iranian-connection-ii/ · https://www.iranicaonline.org/articles/historiography-iv/

### S12. Disputed Cause of Möngke Khan's Death at Diaoyucheng (`film.json` Scene 8.2; `story-mongolen.json`; `dossier.md` line 84; `sources.json` `c34`; `check-a.md` § 3.5)
- **Who was right:** **Check A (§ 3.5) and Check B agree** (`dossier.md` was right; `film.json` Scene 8.2 leaned one-sidedly toward epidemic disease).
- **Why:** Primary traditions split between camp epidemic/dysentery (Persian/Ilkhanid chronicles) and battle wounds from Song artillery/crossbows (Song, *Yuan shi*, and Syriac accounts). `film.json` Scene 8.2 and `story-mongolen.json` now explicitly state that whether epidemic or wound killed Möngke is disputed.
- **URLs:** https://www.chinaknowledge.de/History/Yuan/yuan-event.html · https://www.cambridge.org/core/books/cambridge-history-of-china/volume-6-alien-regimes-and-border-states-9071368

### S13. Winter 1220/1221 Death of Khwarazmshah Muhammad II (`spec.json` lines 34, 121; `story.json` line 32; `story-mongolen.json`; `dossier.md` line 38; `sources.json` `c22`; `check-a.md` § 3.3)
- **Who was right:** **Check A (§ 3.3) and Check B agree.**
- **Why:** Shawwal 617 AH spans December 1220 – January 1221 (`1220/21` / `Ende 1220 oder Anfang 1221`). Updated across `spec.json`, `dossier.md`, `story.json`, and `story-mongolen.json`.
- **URLs:** https://www.iranicaonline.org/articles/khwarazmshah/iii-the-line-of-anustigin/ · https://sourcebooks.fordham.edu/source/1220al-Athir-mongols.asp

### S14. *Tripitaka Koreana* Engraving vs. Completion Dates (`story.json` line 93; `story-mongolen.json`; `quellen.md` line 89; `sources.json` `c46`; `check-a.md` § 3.4)
- **Who was right:** **Check A (§ 3.4) and Check B agree** on reconciling UNESCO (1237–1248 engraving) with Korean royal records (completed/dedicated 1251).
- **Why:** Updated `story.json`, `story-mongolen.json`, `quellen.md`, and `sources.json` (`c46`) so the 1237–1248 engraving and 1251 completion are both accurately reflected without conflict.
- **URLs:** https://whc.unesco.org/en/list/737 · https://www.britannica.com/topic/Goryeo-dynasty

### S15. 1219 Invasion Force Estimate Nuance (`dossier.md` line 83; `story.json` line 87; `sources.json` `c39`; `check-a.md` § 3.6)
- **Who was right:** **Original outer bracket (75,000–150,000 including auxiliaries) is retained, with Check A/B nuance added in `dossier.md` line 83 (core estimates ~70,000–110,000, up to ~150,000 with allied contingents).**
- **Why:** Sverdrup (~70,000–75,000), Morgan and May (~90,000–110,000), and broader syntheses (~75,000–150,000 with Uyghur/Karluk auxiliaries) all fall far below medieval 400,000–800,000 figures.
- **URLs:** https://www.cambridge.org/core/books/cambridge-history-of-the-mongol-empire/339475953C6AECE567FA50F1AED951A7 · https://www.iranicaonline.org/articles/historiography-iv/

### S16. Shandong „Red Coats“ (*Hong'ao*) Start Date & Verified *Jin shi* URL (`spec.json` line 101; `sources.json` `c13` — Check B)
- **Who was right:** **Check B.**
- **Why:** The Red Coats uprisings in Shandong began around 1214–1215 while Song interventions escalated from 1218; Jin enfeoffed the Nine Dukes (*Jiugong*) in Xingding 4, 2nd month (1220). Refined `spec.json` line 101 and replaced `"url": null` in `sources.json` (`c13`) with the verified Chinese Text Project URL for *Jin shi* (`https://ctext.org/wiki.pl?if=en&res=469231`).
- **URLs:** https://ctext.org/wiki.pl?if=en&res=469231 · https://www.cambridge.org/core/books/cambridge-history-of-china/volume-6-alien-regimes-and-border-states-9071368 · https://www.chinaknowledge.de/History/Altera/jin.html

### S17. Caspian Sea Crossing `choresm` – `aserbaidschan` & Map Window Scope (`spec.json` line 250; `dossier.md` *Hinweise zur Karte*; `check-a.md` § 5.3–5.4)
- **Who was right:** **Original `spec.json` border is retained and justified at the source by Check B; Check A (§ 5.3) overlooked Khwarazmian control and naval use of Mangyshlak, while Check A (§ 5.4) rightly noted map-window cutoffs.**
- **Why:** *Encyclopædia Iranica* („Khwarazmshahs iii“) confirms that the Khwarazmshahs controlled the **Mangyshlak (Manqešlāq) peninsula** on the eastern Caspian coast and that in winter 1220/1221 Jalal al-Din himself crossed the Caspian via Mangyshlak to return to Gurganj. Removing a border in `spec.json` without regenerating `web/static/maps/mongolen.js` and `core/data/mongolen.txt` (unlisted files) would also desynchronize `spec.json` from the live map; instead, `spec.json` line 250 now specifies `"Kaspisches Meer (Mangyschlak – Schirwan)"`, and `dossier.md` explicitly notes the `22.5° E` map-window cutoff (Liegnitz and Mohi 1241).
- **URLs:** https://www.iranicaonline.org/articles/khwarazmshah/iii-the-line-of-anustigin/ · https://www.iranicaonline.org/articles/atabakan-e-azarbayjan

### S18. Broken/Unverified URLs, Fordham Excerpt Scope, and the Two-Independent-Sources Rule (`sources.json`, `dossier.md`, `quellen.md`; `check-a.md` § 2.1–2.7)
- **Who was right:** **Check A (§ 2.1–2.7) was right on the broken slugs and over-attributions, and Check B completes the cleanup in `dossier.md`, `quellen.md`, and `sources.json` so every confirmed claim has ≥2 genuinely independent, verbatim-verified URLs.**
- **Why:**
  1. `dossier.md` (#9, #11, #18) and `quellen.md` (#1, #3, #6, #7) still contained the broken Iranica slugs (`jahangosa-ye-jovayni-tarik-e`, `jame-al-tawarik`, `alamut-index`), the unverified Cambridge Core hash (`C66FFCC0384594C107EF6DF220E77FF5`), and over-attributions to Fordham's short 1220–1221 Ibn al-Athir excerpt (`1220al-Athir-mongols.asp`) for 1222–1223 Sudak, *hashar*, and Caliph al-Nasir's rumored letter. All are now corrected.
  2. In `sources.json`, every `"url": null` (`c13`, `c29`) and every single-publisher pair (`c19`, `c21`, `c40`, `c43`, `c49`) was upgraded with verified independent primary, museum, academic, or encyclopedia URLs (`cedar.wwu.edu/cedarbooks/4/` §§ 237 and 254; `ctext.org/wiki.pl?if=en&res=469231`; `islamansiklopedisi.org.tr/kosedag-savasi`; `britannica.com/topic/Seljuq`; `britannica.com/biography/al-Nasir`; `britannica.com/biography/Abaqa`; `britannica.com/place/Dali`).
- **URLs:** https://www.iranicaonline.org/articles/jahangosa-ye-jovayni · https://www.iranicaonline.org/articles/jame%ca%bf-al-tawari%e1%b8%b5/ · https://www.iranicaonline.org/articles/alamut · https://www.cambridge.org/core/books/cambridge-history-of-china/volume-6-alien-regimes-and-border-states-9071368 · https://depts.washington.edu/silkroad/texts/carpini.html

### S19. Underrepresented Historical Perspectives (`dossier.md`; `sources.json` `c36, c37, c38`; `check-a.md` § 6.1–6.4)
- **Who was right:** **Check A (§ 6.1–6.4) and Check B agree.**
- **Why:** Within a sober, non-propagandistic historical narrative, `dossier.md` is enriched with four well-documented points verified by ≥2 independent sources: (1) imperial regencies and political leadership of Mongol women (**Töregene Khatun**, regent 1242–1246, and **Sorghaghtani Beki**, who secured the 1251 Toluid succession); (2) the Kipchak slave-trade connection linking Mongol devastation of the Kipchak steppes to the rise of Kipchak *mamluks* such as **Baybars** who defeated Kitbuqa at Ain Jalut in 1260; (3) administrative debates preserving sedentary taxation over pasture conversion (**Yelü Chucai** under Ögedei); and (4) conscripted multi-ethnic auxiliary levies, refugee movements, and destruction of urban libraries/madrasas alongside selective religious tax exemptions.
- **URLs:** https://www.britannica.com/biography/Baybars-I · https://www.britannica.com/biography/Yelu-Chucai · https://www.cambridge.org/core/books/cambridge-history-of-the-mongol-empire/339475953C6AECE567FA50F1AED951A7 · https://www.britannica.com/topic/Mongol-empire
