// Nova, the attacker: what the game knows of this player (content/bots/README.md). No imports: the site, the tests and the tools read it as it is.
export const BOT = {
  id: 'nova', net: 'nova-7', plain: 26, name: 'Nova', level: 4, icon: 'bomber',
  trait: "Angriffslustig", title: "Die Angreiferin",
  about: "Bricht am liebsten fremde Kontinente auf.",
  // the words above in English and Japanese ({German: [English, Japanese]}, as lang/*.json have them)
  words: {
    "Angriffslustig": ["Aggressive", "攻撃的"],
    "Die Angreiferin": ["The Raider", "急襲の名手"],
    "Bricht am liebsten fremde Kontinente auf.": ["Loves breaking up other players' continents.", "他人の大陸を崩すのが何より好き。"],
  },
  // his portrait (the attacker: wings on her helm, a stripe of war paint, a star breaking behind her), carved like the playing pieces: site/bots.js face() draws it
  face: { field: ['#eda23c', '#4a1708'], art: ({ EYES, LINE, SHINE }) => [
    ['path', { d: 'M48 46L38 2L58 2ZM48 46L72 4L86 14ZM48 46L24 4L10 14ZM48 46L94 30V48ZM48 46L2 30V48Z', fill: '#ffe1a0', opacity: .42 }],
    ['path', { d: 'M28 40C20 58 24 76 34 84H62C72 76 76 58 68 40Z', fill: '#e9e3d6' }], ['path', { d: 'M48 40H68C76 58 72 76 62 84H48Z', fill: '#9c968c' }],
    ['path', { d: 'M9 98C10 82 26 78 38 75H58C70 78 86 82 87 98Z', fill: '#8c2f22' }], ['path', { d: 'M48 98V75H58C70 78 86 82 87 98Z', fill: '#54150f' }], ['path', { d: 'M14 88C20 80 30 80 35 84L26 96ZM82 88C76 80 66 80 61 84L70 96Z', fill: '{m}' }], ['path', { d: 'M41 62H55V75L48 83L41 75Z', fill: '#8a5230' }],
    ['path', { d: 'M32 40C32 59 40 71 48 71S64 59 64 40Z', fill: '#c98a57' }], ['path', { d: 'M48 40H64C64 59 56 71 48 71Z', fill: '#7e4727', opacity: .6 }],
    ['path', { d: 'M32.500 47.500L63.500 44V51L33.500 54.500Z', fill: '#b3281c' }], ['path', { d: 'M36.500 48.800Q41 45.500 45.500 49.500Q41 51.500 36.500 48.800ZM51 49Q55.500 44.800 60 47.600Q55.500 51 51 49Z', fill: '#fff8e8' }], ['circle', { cx: 41.500, cy: 48.500, r: 1.900, fill: LINE }], ['circle', { cx: 55.500, cy: 47.700, r: 1.900, fill: LINE }], ['path', { d: 'M35 45.500L45.500 46.800M51 46.300L61 43.300', stroke: '#3a1d10', 'stroke-width': 2, 'stroke-linecap': 'round' }],
    ['path', { d: 'M48 49L46.500 57H50', fill: 'none', stroke: '#6b3a1e', 'stroke-width': 1.400 }], ['path', { d: 'M42.500 63Q49 65 54.500 60.500', fill: 'none', stroke: '#5e2114', 'stroke-width': 2.100, 'stroke-linecap': 'round' }],
    ['path', { d: 'M29.500 43C28 24 38 15 48 15S68 24 66.500 43L57 36.500L48 45L39 36.500Z', fill: '{m}' }], ['path', { d: 'M48 15C58 15 68 24 66.500 43L57 36.500L48 45Z', fill: '#6d4420', opacity: .4 }], ['path', { d: 'M48 14V44', stroke: '#fff0c2', 'stroke-width': 2.400 }],
    ['path', { d: 'M31 33C22 31 14 24 13 10C18 15 22 16 25 16C23 13 23 11 23.500 8C28 14 34 18 35 27ZM65 33C74 31 82 24 83 10C78 15 74 16 71 16C73 13 73 11 72.500 8C68 14 62 18 61 27Z', fill: '#f7ecd2', stroke: '#8d6a3a', 'stroke-width': 1.100 }], ['path', { d: 'M17 17Q22 25 31 28M79 17Q74 25 65 28', fill: 'none', stroke: '#b08d58', 'stroke-width': 1.200 }]
  ] },
};
