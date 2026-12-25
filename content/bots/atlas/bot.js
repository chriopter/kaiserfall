// Atlas, the commander: what the game knows of this player (content/bots/README.md). No imports: the site, the tests and the tools read it as it is.
export const BOT = {
  id: 'atlas', net: 'atlas-5', plain: 19, name: 'Atlas', level: 5, icon: 'map',
  trait: "Planvoll", title: "Der Feldherr",
  about: "Überblickt das ganze Brett.",
  // the words above in English and Japanese ({German: [English, Japanese]}, as lang/*.json have them)
  words: {
    "Planvoll": ["Methodical", "計画的"],
    "Der Feldherr": ["The General", "将軍"],
    "Überblickt das ganze Brett.": ["Sees the whole board.", "盤面全体を見渡す。"],
  },
  // his portrait (the commander: the two-pointed hat, a great beard, the world behind him), carved like the playing pieces: site/bots.js face() draws it
  face: { field: ['#3f6ca8', '#0b1730'], art: ({ EYES, LINE, SHINE }) => [
    ['path', { d: 'M48 4V92M4 48H92M11 27Q48 38 85 27M11 69Q48 58 85 69M48 4Q14 48 48 92M48 4Q82 48 48 92M48 4Q-14 48 48 92M48 4Q110 48 48 92', fill: 'none', stroke: '#e8c27c', 'stroke-width': 1, opacity: .5 }],
    ['path', { d: 'M8 98C8 80 24 74 36 72H60C72 74 88 80 88 98Z', fill: '#24375c' }], ['path', { d: 'M48 98V72H60C72 74 88 80 88 98Z', fill: '#121f3a' }], ['path', { d: 'M7 86C11 77 20 75 28 77L26 85ZM89 86C85 77 76 75 68 77L70 85Z', fill: '{m}' }], ['path', { d: 'M10 87V93M14 86V92M18 86V92M22 85V91M86 87V93M82 86V92M78 86V92M74 85V91', stroke: '#d9a955', 'stroke-width': 2 }],
    ['path', { d: 'M32 34H64V54C64 64 56 70 48 70S32 64 32 54Z', fill: '{i}' }], ['path', { d: 'M48 34H64V54C64 64 56 70 48 70Z', fill: '#7a5230', opacity: .3 }],
    ['path', { d: 'M30 46C28 66 36 86 48 88C60 86 68 66 66 46C64 55 58 57 48 57S32 55 30 46Z', fill: '#e9e2d2' }], ['path', { d: 'M48 57C58 57 64 55 66 46C68 66 60 86 48 88Z', fill: '#a9a091' }], ['path', { d: 'M38 66Q40 76 46 83M58 66Q56 76 50 83M48 66V86', fill: 'none', stroke: '#8d8475', 'stroke-width': 1.200 }],
    ['path', { d: 'M48 56.500C43 52.500 36 54 32.500 59C39 62.500 45 61.500 48 59C51 61.500 57 62.500 63.500 59C60 54 53 52.500 48 56.500Z', fill: '#fbf6ea', stroke: '#8d8475', 'stroke-width': .8 }], ...EYES(41, 45.5, 2.1, 14), ['path', { d: 'M35.500 42.500Q41 38 46 42M50 42Q55 38 60.500 42.500', fill: 'none', stroke: '#f5efe0', 'stroke-width': 3, 'stroke-linecap': 'round' }], ['path', { d: 'M48 44L45.800 53H50', fill: 'none', stroke: '#8d6238', 'stroke-width': 1.400 }],
    ['path', { d: 'M11 40C20 20 34 11 48 11S76 20 85 40C72 33 60 32 48 32S24 33 11 40Z', fill: '#16233f' }], ['path', { d: 'M11 40C24 33 36 32 48 32S72 33 85 40', fill: 'none', stroke: '{m}', 'stroke-width': 3 }], ['path', { d: 'M25 25C32 18 40 15 48 15', fill: 'none', stroke: '#6c88b8', 'stroke-width': 1.800, 'stroke-linecap': 'round' }], ['circle', { cx: 48, cy: 22, r: 5.400, fill: '{m}' }], ['circle', { cx: 48, cy: 22, r: 2.700, fill: '#a3342a' }]
  ] },
};
