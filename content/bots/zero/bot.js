// Zero, the one who thinks ahead: what the game knows of this player (content/bots/README.md). No imports: the site, the tests and the tools read it as it is.
export const BOT = {
  id: 'zero', net: 'zero-6', plain: 1, name: 'Zero', level: 6, icon: 'strategic',
  trait: "Berechnend", title: "Der Vordenker",
  about: "Sieht, wie weit seine Truppen reichen, und nimmt immer den besten Zug.",
  // the words above in English and Japanese ({German: [English, Japanese]}, as lang/*.json have them)
  words: {
    "Berechnend": ["Calculating", "計算高い"],
    "Der Vordenker": ["The Mastermind", "知将"],
    "Sieht, wie weit seine Truppen reichen, und nimmt immer den besten Zug.": ["Sees how far his armies reach and always takes the best move.", "自軍がどこまで届くかを見抜き、常に最善手を選ぶ。"],
  },
  // his portrait (the one who thinks ahead: a hood, a calm mask, a ring on its brow, its thoughts circling behind), carved like the playing pieces: site/bots.js face() draws it
  face: { field: ['#6d5aa6', '#120d26'], art: ({ EYES, LINE, SHINE }) => [
    ['circle', { cx: 48, cy: 46, r: 36, fill: 'none', stroke: '#ffc37a', 'stroke-width': 1.100, 'stroke-dasharray': '1 4.500', 'stroke-linecap': 'round' }], ['path', { d: 'M17 28A36 36 0 0 1 40 11M79 28A36 36 0 0 1 84 46', fill: 'none', stroke: '#ffc37a', 'stroke-width': 1.500 }],
    ...[[17, 28, 3.400], [40, 11, 2.500], [79, 28, 3.400], [84, 46, 2.200], [12.500, 50, 2.200]].map(([cx, cy, r]) => ['circle', { cx, cy, r, fill: '#ffdca6' }]),
    ['path', { d: 'M8 98C9 84 20 77 26 70C19 42 30 17 48 13C66 17 77 42 70 70C76 77 87 84 88 98Z', fill: '#3a2f63' }], ['path', { d: 'M48 13C66 17 77 42 70 70C76 77 87 84 88 98H48Z', fill: '#221a42' }], ['path', { d: 'M27.500 68C22 44 31 21 48 17.500S74 44 68.500 68', fill: 'none', stroke: '{m}', 'stroke-width': 2.400 }],
    ['path', { d: 'M29 50C29 31 37 24 48 24S67 31 67 50C67 68 58 80 48 81C38 80 29 68 29 50Z', fill: '#090614' }], ['path', { d: 'M32 49C32 35 38 29 48 29S64 35 64 49C64 63 57 75 48 77.500C39 75 32 63 32 49Z', fill: '{i}' }], ['path', { d: 'M48 29C58 29 64 35 64 49C64 63 57 75 48 77.500Z', fill: '#4a3564', opacity: .38 }],
    ['path', { d: 'M34.500 50.500Q40.500 46.500 46 52.500Q39.500 55 34.500 50.500ZM50 52.500Q55.500 46.500 61.500 50.500Q56.500 55 50 52.500Z', fill: '#180d22' }], ['circle', { cx: 41, cy: 51, r: 1.900, fill: '#ffb25c' }], ['circle', { cx: 55, cy: 51, r: 1.900, fill: '#ffb25c' }],
    ['circle', { cx: 48, cy: 39, r: 4.600, fill: '#2a1840', stroke: '#ff9a45', 'stroke-width': 2.200 }], ['path', { d: 'M48 54.500V62', stroke: '#8b6a4a', 'stroke-width': 1.300 }], ['path', { d: 'M43 68H53', stroke: '#5c3b2a', 'stroke-width': 1.500, 'stroke-linecap': 'round' }], ['path', { d: 'M36 40Q38 34 43 32', fill: 'none', stroke: SHINE, 'stroke-width': 1.700, 'stroke-linecap': 'round', opacity: .9 }],
    ['path', { d: 'M22 88Q48 101 74 88', fill: 'none', stroke: '{m}', 'stroke-width': 2.600 }]
  ] },
};
