"""tongues2.py -- invented names for an invented world (server/wild2.py; FROZEN with it, as words/places2.txt): its own, its groups', its lands', its towns'.

   a tongue (how words begin, what stands between two vowels, how they end) ─▶ syllables ─▶ a name, and the same syllables in katakana
   A world speaks three of them: one gives it its name, each group has one for its lands and towns.
   No name twice, none that exists (words/places2.txt), none that is an ugly word somewhere (UGLY): fit().

   A name is the same in German and English; only Japanese writes it in its own letters (web/static/maps/index.js takes `kana`).
"""
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))

# === letters ===
VOWEL = {'a': 'ア', 'e': 'エ', 'i': 'イ', 'o': 'オ', 'u': 'ウ'}
ROW = {'': 'ア イ ウ エ オ', 'k': 'カ キ ク ケ コ', 's': 'サ シ ス セ ソ', 't': 'タ ティ トゥ テ ト', 'n': 'ナ ニ ヌ ネ ノ', 'h': 'ハ ヒ フ ヘ ホ', 'm': 'マ ミ ム メ モ', 'y': 'ヤ イ ユ イェ ヨ',
       'r': 'ラ リ ル レ ロ', 'l': 'ラ リ ル レ ロ', 'g': 'ガ ギ グ ゲ ゴ', 'z': 'ザ ジ ズ ゼ ゾ', 'd': 'ダ ディ ドゥ デ ド', 'b': 'バ ビ ブ ベ ボ', 'p': 'パ ピ プ ペ ポ', 'f': 'ファ フィ フ フェ フォ',
       'v': 'ヴァ ヴィ ヴ ヴェ ヴォ', 'w': 'ワ ウィ ウ ウェ ウォ', 'sh': 'シャ シ シュ シェ ショ', 'ch': 'チャ チ チュ チェ チョ', 'j': 'ジャ ジ ジュ ジェ ジョ', 'th': 'サ シ ス セ ソ', 'kh': 'ハ ヒ フ ヘ ホ', 'c': 'カ チ ク チェ コ'}
ROW = {k: dict(zip('aiueo', v.split())) for k, v in ROW.items()}
ALONE = {'k': 'ク', 's': 'ス', 't': 'ト', 'n': 'ン', 'm': 'ム', 'r': 'ル', 'l': 'ル', 'g': 'グ', 'd': 'ド', 'c': 'ク', 'b': 'ブ', 'p': 'プ', 'f': 'フ', 'v': 'ヴ', 'z': 'ズ', 'sh': 'シュ', 'ch': 'チ', 'th': 'ス', 'kh': 'フ', 'j': 'ジ', 'h': '', 'w': 'ウ', 'y': 'イ'}
SOUND = re.compile('sh|ch|th|kh|[a-z]')


def kana(word):
    """'Tarvelun' -> 'タルヴェルン': a consonant before a vowel is written with it, any other alone"""
    out, held = '', ''
    for s in SOUND.findall(word.lower()) + ['']:
        if s in VOWEL:
            out, held = out + ROW[held][s], ''
            continue
        if held:
            out += 'ン' if held == 'm' and s in ('b', 'p') else ALONE[held]
        held = s
    return out


# === tongues ===
# begin, vowels, between, end (a vowel first), how many syllables before the end; what a group's name ends in
TONGUES = {
    'nord':  ('b br d dr f fr g gr h hr k kr l m n r s sk st t th tr v'.split(), 'a a e e i o u ei'.split(), 'd ld lm nd ng r rd rn rv sk st th v'.split(), 'a ar en ik old orn und ur esk'.split(), (1, 1, 2), 'heim mark land'.split()),
    'sued':  (' b c d f g l m n p r s t v'.split(' '), 'a a e i i o o u ia'.split(), 'l ll lt m n nt r rr rt s st v z'.split(), 'a ano ello ena ia ino ora osa ua'.split(), (1, 2), 'ia ena ona'.split()),
    'wald':  ('b br d f g gl l m n r s t th w y'.split(), 'a ae e e i o u'.split(), 'd l ll lw n nn r rr s th v w'.split(), 'an ath el en eth il ion or wen in'.split(), (1, 2), 'dor wen iel'.split()),
    'sand':  (' b d f h j k kh m n r s sh t y z'.split(' '), 'a a a i i u'.split(), 'b d f h j kh l m n r s sh y z'.split(), 'a ah ar id im ir ud un ab'.split(), (1, 2), 'ara isar aya'.split()),
    'insel': (' h k l m n p r t v w'.split(' '), 'a a e i o o u ai au'.split(), 'h k l m n p r t v'.split(), 'a e i o u ai oa'.split(), (1, 2, 2), 'nui loa ako'.split()),
    'ost':   ('b ch d g h j k m n r s sh t y z'.split(), 'a a e i o o u ai'.split(), 'b g h k m n ng r sh t y z'.split(), 'a an e ei in o on u ori aki'.split(), (1, 2), 'shan gan dao'.split()),
    'berg':  ('b ch d dr g h k kr l m p r s sh sk t v z'.split(), 'a a e i o u'.split(), 'b ch d g k l m n r rk s sh sk v z'.split(), 'ak an ec ik in ov ova ul av ira'.split(), (1, 2), 'ova avia una'.split()),
}
# what must not be in a name, in any of the page's languages or near them (a piece of a word is enough)
UGLY = ('anal anus arsch ass bast bitch bomb butt clit cock coon crap cum cunt depp dick dild doof dumm dyke ebola fag fart fick fuck fut gay geil gook hell hitler homo hure hur idiot jap jew jud junk kack kill kike kkk klo '
        'kot kotz krepier kuso lesb manko mist mord mort nazi neger nig nigg nutt orgas paki penis pest piss pimmel poop popo porn pus puta rape rect sau scheis schw seks sex shit shine shoah shota slut sperm ss'
        ' suck suiz tit tod tot trann turd twat unko vag wank weib whor wix xxx hamas isis jihad allah jesus gott satan krebs aids leich kadav blut moor kaffir sklav slav kz chink chinp oral urin kaka kasu baka aho').split()
UGLY = re.compile('|'.join(sorted(UGLY, key=len, reverse=True)))
_real = set()


def real():
    """names that exist: countries, rivers, towns, everything on our other maps"""
    if not _real:
        with open(os.path.join(HERE, 'words', 'places2.txt'), encoding='utf-8') as f:
            _real.update(ln.strip() for ln in f if ln.strip() and ln[0] != '#')
    return _real


def fit(name):
    """may something be called so? Each of its words alone too"""
    low = name.lower()
    flat = low.replace(' ', '')
    if UGLY.search(flat) or not re.fullmatch(r'[a-z]+( [a-z]+)?', low) or re.search(r'(.)\1\1|[aeiou]{3}|[^aeiou]{4}|(..)\2', flat):
        return False
    return not any(w in real() or (len(w) > 6 and any(w[:-k] in real() for k in (1, 2))) for w in low.split() + [flat])


class Names:
    """a world's names; sizes: how many lands each group has"""
    def __init__(self, rng, sizes):
        self.rng, self.used, self.kana = rng, set(), {}
        spoken = rng.sample(sorted(TONGUES), 3)
        self.world = self.name(spoken[0], 2, 'world')
        self.groups, self.lands, tongue = [], [], []
        for i, n in enumerate(sizes):
            t = spoken[i % 3] if i < 3 else rng.choice(spoken)
            tongue.append(t)
            self.groups.append(self.name(t, 1, 'group'))
            self.lands += [self.name(t) for _ in range(n)]
        self.towns = [self.name(tongue[i % len(tongue)]) for i in range(9)]

    def name(self, tongue, least=1, what='land'):
        begin, vowel, between, end, many, whole = TONGUES[tongue]
        pick = self.rng.choice
        for _ in range(400):
            word = pick(begin) + pick(vowel)
            for _ in range(max(least, pick(many)) - 1):
                word += pick(between) + pick(vowel)
            last = pick(whole) if what == 'group' and self.rng.random() < .5 else pick(end)
            word += (pick(between) if last[0] in 'aeiou' or self.rng.random() < .2 else '') + last
            if not (5 if what == 'world' else 4) <= len(word) <= (9 if what == 'land' else 10):
                continue
            # no name like another: they stand side by side on one map
            if word[:4] in self.used or word[-5:] in self.used or len(kana(word)) > 9 or not fit(word):
                continue
            self.used |= {word[:4], word[-5:]}
            word = word.capitalize()
            self.kana[word] = kana(word)
            return word
        raise RuntimeError('no more names')
