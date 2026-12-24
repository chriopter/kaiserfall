// What a soldier says, and in which tongue: the eight lines of every language, and who speaks what on which map.
//
//   tongue(state, tid) ─▶ the power that holds the land (SIDES), in a dealt game the country itself (LANDS) ─▶ SAID[tongue][line]
//   MEANS: what each line means, in the player's language ($t): one meaning for all tongues, so it is translated once
//   recorded by tools/narrate.sh --soldiers into gfx/voice/<tongue>/<line>.mp3 (VOICES, tools/narrate.mjs); without a recording there is the text
//
// Only tongues and lines that are certain. Who spoke one that is not (Punic, Akkadian, Median, Gaulish, the nations of North America, Lao, Khmer)
// speaks the nearest that is. No line boasts, threatens or mocks: these men ask for a game. A map that never was speaks as the player does.
//
// === lines ===  === who ===
import { $t, lang } from '../lang/t.js';

// === lines ===
export const LINES = ['hello', 'ask1', 'ask2', 'sit', 'turn', 'no', 'ouch1', 'ouch2'];
/** in LINES' order */
export const SAID = {
  de: ['Grüß dich!', 'He, willst du was spielen?', 'Lust auf ein Spiel?', 'Gut! Setz dich.', 'Du bist dran.', 'Schade. Ein andermal.', 'He! Was machst du da?', 'Sachte!'],
  alt: ['Gott zum Gruß!', 'Heda! Wollt Ihr ein Spiel wagen?', 'Habt Ihr Lust auf ein Spiel?', 'Wohlan! Setzt Euch.', 'Ihr seid am Zug.', 'Schade. Ein andermal denn.', 'He! Was soll das?', 'Potz Blitz!'],
  en: ['Hello there!', 'Hey, fancy a game?', 'Got time for a game?', 'Good! Have a seat.', 'Your move.', 'Pity. Another time, then.', 'Oi! What are you doing?', 'Easy now!'],
  fr: ['Salut !', 'Eh, tu veux jouer ?', 'Ça te dit, une partie ?', 'Parfait ! Assieds-toi.', 'À toi de jouer.', 'Dommage. Une autre fois.', 'Eh ! Qu’est-ce que tu fais ?', 'Doucement !'],
  es: ['¡Buenas!', 'Oye, ¿quieres jugar?', '¿Te apetece una partida?', '¡Bien! Siéntate.', 'Te toca.', 'Lástima. Otra vez será.', '¡Eh! ¿Qué haces?', '¡Con cuidado!'],
  it: ['Salve!', 'Ehi, vuoi giocare?', 'Ti va una partita?', 'Bene! Siediti.', 'Tocca a te.', 'Peccato. Sarà per un’altra volta.', 'Ehi! Ma che fai?', 'Piano, piano!'],
  pl: ['Cześć!', 'Hej, chcesz zagrać?', 'Masz ochotę na partyjkę?', 'Dobrze! Siadaj.', 'Twoja kolej.', 'Szkoda. Może innym razem.', 'Hej! Co robisz?', 'Ostrożnie!'],
  ru: ['Здравствуй!', 'Эй, хочешь сыграть?', 'Может, сыграем?', 'Хорошо! Садись.', 'Твой ход.', 'Жаль. Тогда в другой раз.', 'Эй! Что ты делаешь?', 'Осторожнее!'],
  nl: ['Goedendag!', 'Hé, wil je een spelletje doen?', 'Zin in een spelletje?', 'Mooi! Ga zitten.', 'Jij bent aan de beurt.', 'Jammer. Een andere keer dan.', 'Hé! Wat doe je nou?', 'Rustig aan!'],
  sv: ['God dag!', 'Hej, vill du spela?', 'Har du lust med ett parti?', 'Bra! Sätt dig.', 'Det är din tur.', 'Synd. En annan gång, då.', 'Hallå! Vad gör du?', 'Ta det lugnt!'],
  tr: ['Merhaba!', 'Hey, oyun oynamak ister misin?', 'Bir oyuna ne dersin?', 'Güzel! Otur.', 'Sıra sende.', 'Yazık. Başka sefere.', 'Hey! Ne yapıyorsun?', 'Yavaş ol!'],
  sr: ['Zdravo!', 'Hej, hoćeš da igraš?', 'Jesi li za partiju?', 'Dobro! Sedi.', 'Ti si na redu.', 'Šteta. Drugi put, onda.', 'Hej! Šta radiš?', 'Polako!'],
  sq: ['Përshëndetje!', 'Hej, do të luash?', 'Ke kohë për një lojë?', 'Mirë! Ulu.', 'Është radha jote.', 'S’ka gjë. Herën tjetër.', 'Hej! Çfarë bën?', 'Ngadalë!'],
  ar: ['السلام عليكم!', 'يا صديقي، هل تريد أن تلعب؟', 'هل لديك وقت للعبة؟', 'جيد! تفضل بالجلوس.', 'دورك الآن.', 'لا بأس. ربما في وقت آخر.', 'مهلًا! ماذا تفعل؟', 'على مهلك!'],
  fa: ['سلام!', 'می‌خواهی بازی کنی؟', 'وقت یک بازی داری؟', 'خوب است! بنشین.', 'نوبت توست.', 'حیف. یک وقت دیگر.', 'آهای! چه می‌کنی؟', 'آرام‌تر!'],
  he: ['שלום!', 'היי, רוצה לשחק?', 'יש לך זמן למשחק?', 'יופי! שב, בבקשה.', 'תורך.', 'חבל. אולי בפעם אחרת.', 'היי! מה זה?', 'לאט לאט!'],
  hi: ['नमस्ते!', 'सुनिए, क्या आप खेलेंगे?', 'एक खेल हो जाए?', 'अच्छा! बैठिए।', 'आपकी बारी है।', 'कोई बात नहीं। फिर कभी।', 'अरे! यह क्या कर रहे हैं?', 'ज़रा धीरे!'],
  zh: ['你好！', '嘿，想玩一局吗？', '有空玩一局吗？', '好！请坐。', '该你了。', '可惜。那下次吧。', '喂！你干什么？', '慢一点！'],
  ja: ['やあ。', 'なあ、ひと勝負どうだ？', 'ひとつ遊んでいかないか？', 'よし！まあ座れ。', 'お前の番だ。', '残念だ。また今度な。', 'おい！何をする！', 'お手柔らかに！'],
  ko: ['안녕하시오!', '이보시오, 한 판 하겠소?', '한 판 어떻소?', '좋소! 앉으시오.', '당신 차례요.', '아쉽구려. 다음에 합시다.', '이보시오! 무슨 짓이오?', '살살 하시오!'],
  mn: ['Сайн байна уу?', 'Хөөе, тоглох уу?', 'Нэг тоглох уу?', 'За, сайн! Суугаарай.', 'Таны ээлж.', 'Харамсалтай. Дараа тоглоё.', 'Хөөе! Юу хийж байна?', 'Болгоомжтой!'],
  vi: ['Xin chào!', 'Này, chơi một ván không?', 'Bạn có muốn chơi không?', 'Tốt! Mời ngồi.', 'Đến lượt bạn.', 'Tiếc quá. Để lần sau nhé.', 'Này! Làm gì vậy?', 'Nhẹ tay thôi!'],
  la: ['Salve!', 'Heus, visne ludere?', 'Ludamusne una?', 'Bene! Conside.', 'Nunc tu.', 'Alio igitur tempore.', 'Heus! Quid facis?', 'Lente, lente!'],
  grc: ['Χαῖρε!', 'Ἆρα βούλει παίζειν;', 'Παίζωμεν;', 'Καλῶς! Κάθιζε.', 'Νῦν σύ.', 'Ἄλλοτε οὖν.', 'Τί ποιεῖς;', 'Παπαῖ!'],
};
const MEANS = { hello: () => $t`Grüß dich!`, ask1: () => $t`He, willst du was spielen?`, ask2: () => $t`Lust auf ein Spiel?`, sit: () => $t`Gut! Setz dich.`, turn: () => $t`Du bist dran.`, no: () => $t`Schade. Ein andermal.`, ouch1: () => $t`He! Was machst du da?`, ouch2: () => $t`Sachte!` };
/** tongue, line -> [what he says, what it means; '' when he speaks as the player does] */
export const line = (tongue, id) => [SAID[tongue][LINES.indexOf(id)], tongue === lang ? '' : MEANS[id]()];
/** how the browser should write it: the page's language codes */
export const CODE = { alt: 'de', grc: 'grc' }, RTL = new Set(['ar', 'fa', 'he']);

// === who ===
/** the powers of a war, in the order of maps/<id>.js sides */
export const SIDES = {
  kreuzzug: 'ar grc tr alt en fr',
  streitende: 'zh zh zh zh zh zh',
  alexander: 'grc grc fa ar fa hi',
  hammurabi: 'ar ar ar fa ar ar',
  heraclius: 'grc fa alt alt ar',
  maurya: 'hi grc hi hi hi',
  reichskrise: 'la la ar fa alt alt',
  kadesch: 'ar fa ar ar grc ar',
  bauernkrieg: 'alt alt alt alt alt alt', dreissig: 'alt sv fr es alt nl', europa1939: 'en de fr pl it ru', imjin: 'ko ja ja zh', kosovo: 'en sr sq sq', mesopotamien: 'ar ar fa ar he fa', mittelmeer: 'he la grc grc la la',
  emukrieg: 'en en en en', mongolen: 'mn fa zh zh ru tr', napoleon: 'fr en de ru de es', nordamerika: 'en fr en fr en es', peloponnes: 'grc grc grc grc grc grc', sezession: 'en en en en en', vietnam: 'vi vi vi en vi fr', weltkrieg: 'fr en tr de de ru',
};
/** the groups of lands, in the order of maps/<id>.js continents and then maps/edition.js; several: land by land. No entry: a place that never was */
export const LANDS = {
  kreuzzug: ['grc', 'grc', 'grc', 'tr', 'fr', 'ar', 'ar', 'fr', 'ar', 'ar', 'ar', 'ar', 'grc', 'grc', 'grc', 'grc', 'grc', 'tr', 'tr', 'grc', 'ar', 'ar', 'ar', 'ar'],
  streitende: ['zh'],
  alexander: ['ar', 'fa', 'grc', 'grc', 'grc', 'grc', 'he', 'ar', 'fa', 'fa', 'fa', 'hi', 'hi', 'grc', 'grc', 'grc fa', 'fa', 'ar', 'ar', 'fa', 'fa', 'fa', 'fa', 'hi'],
  hammurabi: ['ar'],
  heraclius: ['grc', 'fa', 'grc', 'grc', 'grc', 'ar', 'ar', 'grc', 'grc', 'fa', 'ar', 'alt', 'alt', 'alt', 'grc', 'grc', 'grc', 'grc', 'grc', 'fa', 'fa', 'grc', 'fa', 'fa', 'alt', 'ar'],
  maurya: ['hi', 'hi', 'hi', 'hi', 'hi', 'hi', 'hi', 'hi', 'hi', 'hi', 'hi', 'fa', 'grc', 'hi', 'hi', 'hi', 'hi', 'hi', 'hi', 'hi', 'hi', 'hi', 'fa', 'fa'],
  reichskrise: ['la', 'grc', 'la', 'la', 'la', 'la', 'la', 'grc', 'grc', 'ar', 'fa', 'alt', 'grc', 'la', 'la', 'la', 'la', 'la', 'la', 'la', 'grc', 'grc', 'ar', 'grc', 'fa', 'fa', 'alt', 'alt', 'alt'],
  kadesch: ['ar', 'ar', 'ar', 'ar', 'ar', 'ar', 'ar', 'ar', 'ar', 'fa', 'fa', 'grc', 'ar', 'ar', 'ar', 'ar', 'he', 'he ar', 'ar', 'ar', 'ar', 'fa', 'fa', 'fa', 'grc'],
  bauernkrieg: ['alt'], dreissig: ['sv', 'alt', 'alt', 'nl', 'fr', 'alt', 'alt', 'it', 'pl', 'alt'], europa1939: ['en', 'sv', 'fr', 'de', 'pl', 'sr', 'es it', 'ar', 'ru', 'de'], ibnbattuta: ['ar', 'ar', 'ar fa', 'tr', 'fa hi', 'hi', 'zh', 'ar es'],
  imjin: ['zh', 'zh', 'zh', 'ko', 'ko', 'ja', 'ja', 'ja'], kosovo: ['sq', 'sr', 'sr', 'sr', 'sr', 'sq', 'sr', 'en', 'it'], mesopotamien: ['ar', 'ar', 'ar', 'fa', 'fa', 'he', 'ar'], mittelmeer: ['la', 'la', 'la', 'grc', 'he', 'grc'],
  emukrieg: ['en'], mongolen: ['mn', 'zh', 'zh', 'fa', 'fa', 'tr', 'tr', 'ru', 'tr'], napoleon: ['en', 'es', 'fr', 'it', 'de', 'sv', 'de', 'tr', 'pl'], nordamerika: ['fr', 'en', 'en', 'en', 'fr', 'fr', 'es'], odyssee: ['grc'], peloponnes: ['grc'],
  polo: ['it', 'fa', 'fa', 'mn zh', 'zh', 'zh', 'hi', 'it'], sezession: ['en'], vietnam: ['vi', 'vi', 'vi', 'vi', 'vi', 'vi', 'fr', 'fr', 'vi'], welt: ['en', 'es', 'de fr it pl', 'ar fr', 'zh ja hi ru', 'en'],
  weltkrieg: ['en', 'fr', 'de', 'de', 'sr', 'it', 'sv', 'ru', 'tr ar'], xuanzang: ['zh', 'zh', 'fa', 'hi', 'hi', 'hi', 'hi', 'zh'], zhenghe: ['zh', 'zh', 'zh', 'hi', 'hi', 'ar', 'ar', 'ar'],
};
/** which tongue a soldier of a land speaks */
export function tongue(state, tid) {
  const t = state.terr[tid], sides = state.mode === 'scenario' && SIDES[state.mapId]?.split(' '); if (sides?.[t.owner]) return sides[t.owner];
  const all = LANDS[state.mapId], some = all && (all[t.cont] || all[0]).split(' '); return some ? some[tid % some.length] : SAID[lang] ? lang : 'en';
}
