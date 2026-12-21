# Independent Historical & Source Audit (Check A): `mongolen`

Checked: 2026-12-16  
Files audited:
- `content/scenarios/mongolen/film/film.json`
- `content/scenarios/mongolen/film/story.json`
- `content/scenarios/mongolen/spec.json`
- `content/scenarios/mongolen/dossier.md`
- `content/scenarios/mongolen/sources.json`
- `content/scenarios/mongolen/journey.*`: **not present** in this repository copy (checked `.md`, `.json`, `.txt`, `.yaml`, `.html`, `.js`, `.mjs`, `.csv`, `.tsv`).

**Method note:** Shell access and direct HTTP fetching are unavailable in this environment. Independent evidence for every factual claim was searched first via `search_web` against primary editions, scholarly encyclopedias, museum/archive collections, and academic histories (using Wikipedia only to locate better sources), and every URL cited in `dossier.md` and `sources.json` was subsequently checked via targeted `search_web` queries. Only URLs confirmed verbatim in `search_web` outputs are listed below.

---

## 1. Errors (with German replacements of similar length)

### E1. Size of the Kyzylkum desert column (1219–1220)
- **Where:** `content/scenarios/mongolen/film/film.json`, Scene 2, Sentence 3 (line 24):  
  > *„Mit etwa 75 000 bis 150 000 Mann zieht der Khan durch die Wüste Kysylkum nach Buchara und Samarkand.“*
- **Problem:** Modern military historians estimate 75,000–150,000 (commonly ~70,000–110,000 core and allied troops) for Chinggis Khan's **entire** 1219 invasion force across all Khwarazmian fronts—including the columns sent against Otrar (Chagatai and Ögedei), along the lower Syr Darya (Jochi), and toward Banakat/Khojend—as `story.json` (line 87) and `dossier.md` (line 83) state. The flanking column that actually crossed the Kyzylkum Desert with Chinggis Khan and Tolui to surprise Bukhara in February 1220 is estimated at roughly 30,000–50,000 men.
- **German replacement (similar length):**  
  > `Mit rund 30 000 bis 50 000 Mann seines Gesamtheeres zieht der Khan durch die Wüste Kysylkum nach Buchara und Samarkand.`
- **Sources:**
  - *Encyclopædia Iranica*, „Bukhara iii. After the Mongol Invasion“: https://www.iranicaonline.org/articles/bukhara-iii
  - *Encyclopædia Britannica*, „Genghis Khan“: https://www.britannica.com/biography/Genghis-Khan

### E2. Hülegü's personal role at Damascus (1260)
- **Where:** `content/scenarios/mongolen/film/film.json`, Scene 8, Sentence 3 (line 92):  
  > *„Hülegü nimmt Anfang 1260 Aleppo und Damaskus ein, kehrt nach der Todesnachricht aber mit dem Hauptheer um.“*
- **Problem:** Hülegü personally led the storming of Aleppo in January 1260, but did **not** personally take or enter Damascus. After Aleppo, he dispatched his general **Kitbuqa** southward, who received Damascus's peaceful surrender in March 1260 while Hülegü withdrew eastward toward Azerbaijan with most of the army (prompted both by Great Khan Möngke's death and Syrian summer pasture constraints).
- **German replacement (similar length):**  
  > `Hülegü nimmt Anfang 1260 Aleppo ein, lässt Damaskus durch Kitbuqa besetzen und kehrt nach der Todesnachricht mit dem Hauptheer um.`
- **Sources:**
  - *Encyclopædia Iranica*, „Hulāgu Khan“: https://www.iranicaonline.org/articles/hulagu-khan
  - *Encyclopædia Britannica*, „Battle of Ain Jalut“: https://www.britannica.com/event/Battle-of-Ayn-Jalut

### E3. „Der letzte Jin-Herrscher“ committing suicide at Caizhou (1234)
- **Where:** `content/scenarios/mongolen/dossier.md`, line 40 (*Verlauf in Phasen*, Phase 2):  
  > *„…erstürmten Mongolen und mit ihnen verbündete Truppen der Südlichen Song gemeinsam die letzte Zuflucht Caizhou, wo der letzte Jin-Herrscher Selbstmord beging [14][18][21].“*
- **Problem:** Jin Emperor **Aizong** (r. 1224–1234) abdicated in Caizhou to his commander/relative **Wanyan Chenglin** (Emperor Mo) immediately before hanging himself; the *last* Jin emperor, Wanyan Chenglin, was killed in the fighting hours later during the final assault.
- **German replacement (similar length):**  
  > `…erstürmten Mongolen und mit ihnen verbündete Truppen der Südlichen Song gemeinsam die letzte Zuflucht Caizhou, wo Kaiser Aizong nach der Abdankung Selbstmord beging und sein Nachfolger im Kampf fiel [14][18][21].`
- **Sources:**
  - Ulrich Theobald, *ChinaKnowledge.de*, „Jin Dynasty (Jurchens, 1115–1234)“: https://www.chinaknowledge.de/History/Altera/jin.html
  - *Encyclopædia Britannica*, „Jin dynasty“: https://www.britannica.com/topic/Jin-dynasty-China-Mongolia-1115-1234

### E4. All of Mesopotamia attributed to Abbasid Caliph al-Nasir in 1219
- **Where:** `content/scenarios/mongolen/spec.json`, line 127 (`regions["bagdad"]`):  
  > `"name": "Mesopotamien (Bagdad)"`, `"note": "Eigenständiges Herrschaftsgebiet des Abbasiden-Kalifen an-Nasir, eines scharfen Rivalen Choresms; im Februar 1258 erstürmte Hülegü Bagdad und ließ Kalif al-Musta'sim töten."`
- **Problem:** Direct Abbasid rule under Caliph al-Nasir (r. 1180–1225) encompassed central and southern Iraq (Baghdad, Wasit, Basra, Tikrit). Upper Mesopotamia (the Jazira, Mosul, Erbil, Diyar Bakr) was governed by Zengid/Lu'lu'id, Artuqid, and Ayyubid rulers, not directly by Baghdad.
- **German replacement for `spec.json` line 127 `note` (similar length):**  
  > `Zentral- und Südirak unter Abbasiden-Kalif an-Nasir, einem Rivalen Choresms (im Norden die Dschazira); 1258 erstürmte Hülegü Bagdad und ließ al-Musta'sim töten.`
- **Sources:**
  - *Encyclopædia Iranica*, „Baghdad i. The Iranian Connection: Before the Mongol Invasion“: https://www.iranicaonline.org/articles/baghdad/baghdad-iranian-connection-i-pr-mongol
  - *Encyclopædia Iranica*, „Baghdad ii. From the Mongol Invasion to the Ottoman Occupation“: https://www.iranicaonline.org/articles/baghdad/baghdad-iranian-connection-ii/

---

## 2. Invented, Dead, or Misattributed Sources (in `sources.json` and `dossier.md`)

1. **Wrong slug: `https://www.iranicaonline.org/articles/jahangosa-ye-jovayni-tarik-e`**  
   - Used in `sources.json` (`c19`) and `dossier.md` (`#9`).  
   - **Finding:** Searching `iranicaonline.org` resolves the actual article to `https://www.iranicaonline.org/articles/jahangosa-ye-jovayni` (without `-tarik-e`).  
   - Verified URLs: https://www.iranicaonline.org/articles/jahangosa-ye-jovayni · https://www.iranicaonline.org/articles/qara-khetay

2. **Wrong slug: `https://www.iranicaonline.org/articles/jame-al-tawarik`**  
   - Used in `dossier.md` (`#9`).  
   - **Finding:** The actual *Encyclopædia Iranica* URL is percent-encoded `https://www.iranicaonline.org/articles/jame%ca%bf-al-tawari%e1%b8%b5/` (already used in `sources.json` `c48`), with illustrations at `https://www.iranicaonline.org/articles/jame-al-tawarikh-ii-illustrations`.  
   - Verified URLs: https://www.iranicaonline.org/articles/jame%ca%bf-al-tawari%e1%b8%b5/ · https://www.iranicaonline.org/articles/jame-al-tawarikh-ii-illustrations

3. **Unverified / non-matching slug: `https://www.iranicaonline.org/articles/alamut-index`**  
   - Used in `sources.json` (`c32`) and `dossier.md` (`#11`).  
   - **Finding:** `site:iranicaonline.org "alamut-index"` returned no match. The verified *Encyclopædia Iranica* entries are `https://www.iranicaonline.org/articles/alamut` (Bernard Hourcade) and `https://www.iranicaonline.org/articles/alamut-valley-alborz-northeast-of-qazvin-`.  
   - Verified URLs: https://www.iranicaonline.org/articles/alamut · https://www.iranicaonline.org/articles/hulagu-khan

4. **Unverified URL: `https://www.chinaknowledge.de/History/Altera/southwest.html`**  
   - Used in `sources.json` (`c49`).  
   - **Finding:** `site:chinaknowledge.de` did not confirm `southwest.html` verbatim; ChinaKnowledge's verified page on Dali and Nanzhao is `https://www.chinaknowledge.de/History/Altera/dali.html`, which also does not serve as a specific architectural reference for the 9th–10th-century Three Pagodas of Chongsheng Temple.  
   - Verified URLs: https://www.chinaknowledge.de/History/Altera/dali.html · https://theme.npm.gov.tw/khan/Article.aspx?sNo=03009223&lang=2

5. **Unverified Cambridge Core hash: `.../volume-6-alien-regimes-and-border-states-9071368/C66FFCC0384594C107EF6DF220E77FF5`**  
   - Used in `sources.json` (`c10–c15, c30, c34, c45`) and `dossier.md` (`#18`).  
   - **Finding:** *The Cambridge History of China, Vol. 6: Alien Regimes and Border States, 907–1368* (ed. Herbert Franke and Denis Twitchett, 1994) is verified on `cambridge.org` at `https://www.cambridge.org/core/books/cambridge-history-of-china/volume-6-alien-regimes-and-border-states-9071368`, whereas the trailing 32-character hash `C66FFCC0384594C107EF6DF220E77FF5` did not appear in search outputs (unlike `339475953C6AECE567FA50F1AED951A7` for *The Cambridge History of the Mongol Empire*).  
   - Verified URLs: https://www.cambridge.org/core/books/cambridge-history-of-china/volume-6-alien-regimes-and-border-states-9071368 · https://www.cambridge.org/core/books/cambridge-history-of-the-mongol-empire/339475953C6AECE567FA50F1AED951A7

6. **Misattribution of the Fordham Ibn al-Athir excerpt (`https://sourcebooks.fordham.edu/source/1220al-Athir-mongols.asp`)**  
   - Used in `sources.json` (`c20, c21, c22, c24, c38, c40`) and `dossier.md` (`#2`).  
   - **Finding:** The Fordham page reproduces only E. G. Browne's short excerpt (*A Literary History of Persia*, Vol. 2) covering the general shock of 1220–1221, Muhammad II's paralysis/flight, Transoxiana, Khorasan, and Azerbaijan/Caspian. It does **not** contain the Otrar 450-merchant & envoy execution narrative (`c21`), the 1222/1223 raid on Sudak (`c24`), the systematic *hashar* / artisan sorting formula (`c38`), or the rumor that Caliph al-Nasir wrote to the Mongols (`c40`)—those belong to fuller editions of Ibn al-Athir (*al-Kamil fi al-ta'rikh*, trans. D. S. Richards, Part 3) or Juvayni.  
   - Verified URLs: https://sourcebooks.fordham.edu/source/1220al-Athir-mongols.asp · https://www.iranicaonline.org/articles/otrar

7. **Null URLs and bundled/over-attributed sources in `sources.json`**  
   - `c13` (`Jin shi` on `ctext.org`), `c14` (Britannica Yellow River), and `c29` (Britannica Battle of Köse Dağ) had `"url": null`. Britannica's Yellow River article is verified at `https://www.britannica.com/place/Yellow-River`; `ctext.org` hosts *Jin shi* (confirmed via `site:ctext.org`, exact subpage URL not printed verbatim); and Britannica covers Köse Dağ within Seljuq/Kaykhusraw II entries rather than a separate verified `Battle-of-Kose-Dag` Britannica URL.  
   - `c03` cites William of Rubruck (`1254`) in support of Karakorum's `1220` camp and `1235` enclosure, which actually come from `karakorum.html` and later chronicles, not Rubruck's 1254 eyewitness account.  
   - `c38` bundles John of Plano Carpini under Rubruck's URL (`rubruck.html`) without linking `https://depts.washington.edu/silkroad/texts/carpini.html`.  
   - Verified URLs: https://www.britannica.com/place/Yellow-River · https://depts.washington.edu/silkroad/texts/carpini.html · https://depts.washington.edu/silkroad/texts/rubruck.html

---

## 3. Doubtful Claims

1. **Both Jebe and Subutai returning east together (`film.json`, Scene 3, line 37)**  
   - *„In Wolgabulgarien geraten Dschebe und Subutai in einen Hinterhalt, kehren aber über die Steppe nach Osten zurück.“*  
   - **Why doubtful:** While the Mongol corps returned eastward across the steppes after the late-1223 Volga Bulgar ambush, Jebe disappears from historical records around 1223–1225; modern historians debate whether Jebe died before, during, or shortly after the return march. Only Subutai is clearly attested returning to report.  
   - *Suggested tightening:* `In Wolgabulgarien gerät das Heer in einen Hinterhalt; Subutai führt die Truppen über die Steppe nach Osten zurück, während sich Dschebes Spur verliert.`  
   - URLs: https://www.iranicaonline.org/articles/golden-horde · https://www.encyclopediaofukraine.com/display.asp?linkpath=pages%5CK%5CA%5CKalkaRiver.htm

2. **Baghdad 1258 death toll phrased solely as „Zehntausende“ (`film.json`, Scene 7, line 82)**  
   - *„Im Februar fällt die Stadt: Zehntausende Bewohner und Kalif al-Musta'sim werden getötet, und Kanäle verfallen.“*  
   - **Why doubtful:** Medieval claims of 800,000 to 2,000,000 dead are rejected by modern scholarship, which instead places losses in the range of **tens of thousands to hundreds of thousands** (`Zehntausende bis Hunderttausende`). Writing only `Zehntausende` sits at the low edge of scholarly estimates (whereas `dossier.md` line 82 explains the historiographical range accurately).  
   - URLs: https://www.iranicaonline.org/articles/hulagu-khan · https://www.iranicaonline.org/articles/baghdad/baghdad-iranian-connection-ii/

3. **Muhammad II's death dated „Ende 1220“ (`dossier.md`, line 38; `spec.json`, line 121)**  
   - **Why doubtful/imprecise:** Based on the lunar date (Shawwal 617 AH), modern references date Muhammad II's death on an island near Abaskun to **December 1220 or January 1221** (winter 1220–1221). Not an error, but worth noting the winter 1220/1221 overlap.  
   - URLs: https://www.iranicaonline.org/articles/khwarazmshah/iii-the-line-of-anustigin · https://sourcebooks.fordham.edu/source/1220al-Athir-mongols.asp

4. **Tripitaka Koreana carving dates (`story.json`, line 93: „zwischen 1237 und 1251“)**  
   - **Why doubtful/variant:** UNESCO (`whc.unesco.org/en/list/737`) gives **1237–1248** for the engraving of the ~80,000 blocks (81,258 blocks), whereas Korean and broader histories often cite **1236/1237–1251** through completion/dedication.  
   - URLs: https://whc.unesco.org/en/list/737 · https://www.britannica.com/topic/Goryeo-dynasty/Introduction

5. **Möngke's cause of death at Diaoyucheng (`film.json`, line 91: „wohl an einer Seuche“)**  
   - **Why doubtful:** Persian accounts (Rashid al-Din) attribute Möngke's August 1259 death to dysentery/epidemic disease, whereas Chinese (*Yuan shi* / Song accounts) and Syriac (Bar Hebraeus) traditions report a fatal battle wound from a crossbow bolt or trebuchet stone. `dossier.md` (line 84) presents both sides cleanly; `film.json` compresses this to „wohl an einer Seuche“.  
   - URLs: https://www.chinaknowledge.de/History/Yuan/yuan-event.html · https://www.britannica.com/topic/Mongol-empire

6. **Army size „75 000 bis 150 000 Mann“ (`story.json`, line 87; `dossier.md`, line 83)**  
   - **Why doubtful/wide range:** C. F. Sverdrup calculates ~70,000 core Mongol troops (and higher with auxiliaries), while David Morgan and Timothy May typically estimate ~90,000–110,000 for the 1219 Khwarazm campaign. The 75,000–150,000 bracket is defensible as an outer range including Uyghur/Karluk auxiliaries, though 150,000 is at the upper bound.  
   - URLs: https://www.cambridge.org/core/books/cambridge-history-of-the-mongol-empire/339475953C6AECE567FA50F1AED951A7 · https://www.iranicaonline.org/articles/cengiz-khan

---

## 4. Confirmed Claims (grouped by theater, ≥2 verified URLs each)

1. **Steppe Unification, Uyghur Script & Early Vassals (1204–1211)**  
   - Defeat of Naimans (1204) and adaptation of vertical Uyghur script via Tata-tonga (`story.json` line 85); 1206 kurultai at the Onon headwaters, proclamation of Temüjin as Chinggis Khan, decimal reorganization (`film.json` lines 10–11, `dossier.md` line 17); 1207 Jochi's subjugation of the Forest Peoples (Oirats, Yenisei Kirghiz) and Irtysh ulus (`film.json` line 12, `spec.json` lines 92–94); 1209 voluntary submission of Uyghur Idiqut Barchuq Art Tegin of Qocho/Beshbaliq, 1211 Karluk rulers (Arslan Khan, Almaliq) and Öngüt frontier alignment (`film.json` line 12, `dossier.md` line 19); Karakorum base c. 1220 and Ögedei's walled capital from 1235 (`film.json` line 46, `spec.json` line 91).  
   - URLs: https://cedar.wwu.edu/cedarbooks/4/ · https://www.iranicaonline.org/articles/cengiz-khan · https://www.iranicaonline.org/articles/joci · https://depts.washington.edu/silkroad/cities/mongolia/karakorum.html

2. **Western Xia (Tanguts) & Chinggis Khan's Death (1205–1227)**  
   - Raids from 1205, siege of Xingqing (Yinchuan) and tributary submission in 1210; refusal of troops in 1219; final punitive campaign in 1226–1227 destroying the Tangut state; Chinggis Khan's death in August 1227 (with divergent accounts of illness vs. hunting-fall fever in *Secret History* and *Yuan shi*).  
   - URLs: https://www.chinaknowledge.de/History/Altera/xixia.html · https://www.britannica.com/place/Xi-Xia · https://www.iranicaonline.org/articles/cengiz-khan

3. **Jurchen Jin, Manchuria, Yellow River & Southern Song (1194–1279)**  
   - 1194 Yellow River dike breach shifting flow south of Shandong into the Huai basin (`spec.json` line 295, `dossier.md` line 91); 1211 invasion and Yehuling breakthrough; 1212–1213 Yelü Liuge's Khitan uprising in Liaodong; 1214 Jin court move from Zhongdu to Bianliang; 1215 fall/sack of Zhongdu and Puxian Wannu's Dongzhen/Eastern Xia in Manchuria (crushed by Güyük in 1233); 1217 Muqali appointed *guowang*, 1218 capture of Taiyuan, Shandong Red Coats (*Hong'ao jun*), Fengxiang/Qin-Feng resistance to Muqali 1222–1223 before his 1223 death and fall in 1231; 1217–1224 Jin-Song war and 1221 Zhao Gong (*Mengda beilu*); 1224 imperial successions (Jin Xuanzong → Aizong; Song Ningzong → Lizong); 1229 Ögedei Great Khan; 1231–1232 Tolui outflanking Tongguan; 1232 Jin cast-iron gunpowder bombs (*zhentianlei*) at Bianliang; 1233 surrender of Bianliang; 1234 joint Mongol-Song capture of Caizhou; 1235–1279 Mongol-Song war; 1253–1254 Kublai and Uriyangkhadai conquering Dali; Aug 1259 Möngke's death at Diaoyucheng; 1271 Yuan dynasty, 1276 fall of Lin'an, 1279 end of Southern Song at sea.  
   - URLs: https://www.chinaknowledge.de/History/Altera/jin.html · https://www.chinaknowledge.de/Literature/Misc/mengdabeilu.html · https://www.chinaknowledge.de/History/Altera/dali.html · https://www.chinaknowledge.de/History/Yuan/yuan-event.html · https://www.britannica.com/place/Yellow-River · https://www.metmuseum.org/toah/hd/yuan/hd_yuan.htm

4. **Goryeo (Korea) & Tibet (1219–1259)**  
   - 1219 joint Mongol-Goryeo defeat of Khitan insurgents at Kangdong; 1231–1259 destructive invasions, Choe military regime's move to Ganghwa Island (1232), burning of earlier woodblocks (1232) and carving of the 81,258-block *Tripitaka Koreana*, Goryeo submission in 1259; 1240 Mongol raid into central Tibet under Köden's commander and 1247 Liangzhou meeting between Sakya Pandita and Prince Köden.  
   - URLs: https://www.britannica.com/topic/Goryeo-dynasty/Introduction · https://whc.unesco.org/en/list/737 · https://www.britannica.com/biography/Sakya-Pandita · https://www.cambridge.org/core/books/cambridge-history-of-china/volume-6-alien-regimes-and-border-states-9071368

5. **Qara Khitai & Khwarazmian Campaigns (1218–1231)**  
   - 1218 Jebe defeating Küchlüg and annexing Balasagun and Kashgar (`Qara Khitai`); Khwarazmshah Muhammad II's 1219 holdings across Transoxiana, Khwarazm, Fergana, Khorasan, former Ghurid Ghazna (1215), Mazandaran/Tabaristan (since 1210 Bavandid end), Jibal (1217), Kerman (assigned 1217 to Ghiyath al-Din Pirshah, later seized by Baraq Hajib in 1222), tributary Fars (1217–1218), and Eldiguzid Özbeg's autonomous Azerbaijan; 1218 Otrar incident (~450 merchants killed by Inalchuq) and envoy execution; 1219–1221 captures of Otrar, Bukhara (Feb 1220), Samarqand (1220), Gurganj/Urgench (1221), Merv and Nishapur (1221 under Tolui); Jalal al-Din's victory over Shigi Qutuqu at Parwan (1221), defeat by Chinggis Khan at the Indus (Nov 1221), escape across the river, and resistance until 1231.  
   - URLs: https://www.iranicaonline.org/articles/qara-khetay · https://www.iranicaonline.org/articles/otrar · https://www.iranicaonline.org/articles/bukhara-iii · https://www.iranicaonline.org/articles/nishapur-1-historical-geography-and-history · https://www.iranicaonline.org/articles/khwarazmshah/iii-the-line-of-anustigin · https://www.iranicaonline.org/articles/atabakan-e-fars

6. **Jebe & Subutai's Western Raid (1220–1223)**  
   - 1220–1221 defeat of Georgia under King George IV Lasha; crossing the Caucasus into Alan and Kipchak lands; raid on Crimean port of Sudak; Cuman Khan Köten appealing to Mstislav Mstislavich of Halych (who expelled Hungarian prince Coloman in 1219 while Danylo held Volhynia) and Mstislav III of Kiev; 31 May 1223 defeat of the Cuman-Rus' coalition at the Kalka River; late-1223 Volga Bulgar ambush on the return march.  
   - URLs: https://www.encyclopediaofukraine.com/display.asp?linkpath=pages%5CK%5CA%5CKalkaRiver.htm · https://www.encyclopediaofukraine.com/display.asp?linkpath=pages%5CC%5CU%5CCumans.htm · https://sourcebooks.fordham.edu/source/novgorod1.asp · https://www.iranicaonline.org/articles/golden-horde

7. **Western Campaign, Rus', Caucasus, Anatolia, Alamut, Baghdad, Ain Jalut & Fragmentation (1236–1264, 14th c.)**  
   - 1236 destruction of Volga Bulgaria and subjugation of Kipchak steppes; Dec 1237 Ryazan, Feb 1238 Vladimir, 4 Mar 1238 death of Grand Prince Yuri II at the Sit River, spring thaw before Novgorod (later Alexander Nevsky accepting tribute); 6 Dec 1240 sack of Kiev and devastation of Galicia-Volhynia; 1241 Legnica and Mohi and 1242 withdrawal (debated: Ögedei's death Dec 1241 vs. wet spring/pasture loss and stone castles); Sarai and Golden Horde census/tribute; Salghurid Abu Bakr of Fars sparing Shiraz via submission to Ögedei; Chormaqan in Transcaucasia from 1236 and Baiju's 26 June 1243 victory over Kaykhusraw II at Köse Dağ; 1251 Möngke Great Khan; 1256 surrender/destruction of Alamut; Jan–Feb 1258 siege/sack of Baghdad (including 1,000 households of Chinese siege engineers) and execution of Caliph al-Musta'sim, irrigation canal decay; 1260 Aleppo/Damascus with Het'um I and Bohemond VI, 3 Sep 1260 Mamluk victory (Qutuz and Baybars) over Kitbuqa at Ain Jalut; 1260–1264 Toluid Civil War (Kublai vs. Ariq Böke), 1262 Berke–Hülegü war, division into four khanates, *yam*/*paiza*, Güyük's 1246 Persian letter with red seal in the Vatican, Rubruck (1254) and Carpini (1245–1247), systematic *hashar*/artisan deportation/slavery, modern critique of medieval death counts and „Pax Mongolica“, and 14th-century Black Death transmission along Eurasian routes.  
   - URLs: https://www.encyclopediaofukraine.com/display.asp?linkpath=pages%5CB%5CA%5CBatuKhan.htm · https://www.britannica.com/place/Golden-Horde · https://www.iranicaonline.org/articles/bayju · https://www.iranicaonline.org/articles/alamut · https://www.iranicaonline.org/articles/hulagu-khan · https://www.iranicaonline.org/articles/guyuk-khan · https://www.britannica.com/event/Battle-of-Ayn-Jalut · https://www.britannica.com/event/Black-Death · https://www.metmuseum.org/art/collection/search/39624 · https://www.cambridge.org/core/books/cambridge-history-of-the-mongol-empire/339475953C6AECE567FA50F1AED951A7

---

## 5. Map Mistakes & Simplifications (`spec.json`)

1. **Battle of Köse Dağ (1243) marker coordinates (`spec.json` line 293)**  
   - `spec.json` places `Köse Dağ 1243` at `lon: 37.95, lat: 39.90` (near Suşehri/Zara in Sivas province). While local Sivas-area identifications exist, standard geographical references place Mount Köse / the pass between Erzincan and Gümüşhane (near modern Köse) around `40.28° N, 39.60° E` (~150 km northeast).  
   - URLs: https://www.iranicaonline.org/articles/bayju · https://www.britannica.com/topic/Mongol-empire

2. **`bagdad` („Mesopotamien (Bagdad)“) over-extended as direct Abbasid territory (`spec.json` line 127)**  
   - See Error E4 above: Upper Mesopotamia (Mosul, Jazira) was ruled by Zengid/Lu'lu'id, Artuqid, and Ayyubid rulers in 1219, not directly by Caliph al-Nasir in Baghdad.  
   - URLs: https://www.iranicaonline.org/articles/baghdad/baghdad-iranian-connection-i-pr-mongol · https://www.iranicaonline.org/articles/baghdad/baghdad-iranian-connection-ii/

3. **Caspian sea border `choresm` – `aserbaidschan` (`spec.json` line 250)**  
   - `choresm` is centered at `59.6, 41.7` (Amu Darya delta / Kunya-Urgench at `59.15, 42.33`, ~400 km inland from the Caspian across the Ustyurt/Karakum), yet has a direct sea border across the Caspian to `aserbaidschan` alongside `tabaristan`–`untere_wolga`. Even though Khwarazmian authority reached Mangyshlak on the eastern Caspian coast, this direct sea link between the Amu Darya delta and Azerbaijan is geographically stretched compared with the historical Abaskun–Volga crossing (`tabaristan`–`untere_wolga`).  
   - URLs: https://www.iranicaonline.org/articles/khwarazmshah/iii-the-line-of-anustigin · https://www.iranicaonline.org/articles/atabakan-e-azarbayjan

4. **Structural omissions and window cutoffs in `spec.json`**  
   - **Central European battles outside map window:** `dossier.md` (line 42) discusses the 1241 battles of Legnica (`~16.16° E`) and Mohi (`~20.9° E`), both west of `window.west: 22.5`.  
   - **Nizari Ismaili state absorbed into `tabaristan`:** Alamut (`50.58, 36.44`) is marked only as a fort inside Khwarazmian `tabaristan`, although the Nizari Ismailis held an independent fortress network in Rudbar and Quhistan until 1256.  
   - **Cilician Armenia, Trebizond, and Antioch missing:** `dossier.md` (line 44) highlights King Het'um I of Cilician Armenia and Prince Bohemond VI of Antioch as 1260 Mongol allies, yet neither appears as a region/polity on the map.  
   - **Smolensk/Polotsk omitted:** `nowgorod` borders `kiew` directly (`spec.json` line 245), omitting intermediate Rus' principalities (Smolensk, Polotsk).  
   - **Northern India / Delhi Sultanate outside regions:** `Indus 1221` (`71.80, 33.80`) is plotted, but Punjab/Delhi (where Jalal al-Din fled and later Mongol raids struck) is unrepresented.  
   - URLs: https://www.iranicaonline.org/articles/alamut · https://www.iranicaonline.org/articles/hulagu-khan · https://www.britannica.com/place/Golden-Horde

---

## 6. Missing Perspectives

The scenario already treats urban massacres, *hashar* forced labor, artisan deportations, irrigation collapse, and modern historiographical skepticism soberly. However, four major historical perspectives remain underrepresented or absent:

1. **Political agency of Mongol imperial women (and lived reality of enslaved women):**  
   - Women appear almost solely as unnamed victims of enslavement (`dossier.md` line 56) or briefly in one clause on Terken Khatun (`dossier.md` line 28). Omitted are the regencies and decisive court politics of **Töregene Khatun** (regent 1242–1246, who governed the empire and secured Güyük's election), **Sorghaghtani Beki** (Keraite Christian matriarch who engineered the Toluid rise of Möngke, Kublai, and Hülegü), and Oghul Qaimish (regent 1248–1251).  
   - URLs: https://www.britannica.com/topic/Mongol-empire · https://www.cambridge.org/core/books/cambridge-history-of-the-mongol-empire/339475953C6AECE567FA50F1AED951A7

2. **The Kipchak-to-Mamluk slave-soldier link:**  
   - The scenario treats the Kipchak steppes (1223/1236–1239) and the Mamluk victory at Ain Jalut (1260) separately without noting their direct human link: Mongol conquests in the Kipchak steppes shattered Cuman/Kipchak society and fed Mediterranean slave markets, producing Turkic-Kipchak *mamluks* such as **Sultan Baybars I** (born on the Kipchak steppe, enslaved after the Mongol advance) who ultimately defeated Kitbuqa in 1260.  
   - URLs: https://www.britannica.com/biography/Baybars-I · https://www.encyclopediaofukraine.com/display.asp?linkpath=pages%5CC%5CU%5CCumans.htm

3. **Debates over steppe conversion vs. sedentary taxation (e.g., Yelü Chucai):**  
   - The narrative omits the internal Mongol policy struggle in conquered China and Central Asia over whether to turn North China's farmland into nomadic pasture or preserve sedentary agriculture under regular taxation—most famously shaped by Khitan statesman **Yelü Chucai** under Ögedei Khan.  
   - URLs: https://www.britannica.com/biography/Yelu-Chucai · https://www.chinaknowledge.de/History/Yuan/yuan-event.html

4. **Non-elite troops, refugees, and intellectual/religious destruction:**  
   - Little is said of the everyday experience of forcibly levied auxiliary soldiers (Uyghurs, Karluks, Khitans, Jurchens, Han, Alans, Georgians, Armenians), mass refugee waves fleeing into Southern Song, Anatolia, India, and Eastern Europe, or the destruction of urban scholarly life, libraries, and schools (e.g., Baghdad 1258, Nishapur, Bukhara) alongside the survival of religious institutions under selective Mongol tax exemptions.  
   - URLs: https://www.iranicaonline.org/articles/baghdad/baghdad-iranian-connection-ii/ · https://www.iranicaonline.org/articles/nishapur-1-historical-geography-and-history
