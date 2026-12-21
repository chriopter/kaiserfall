// Pip, the recruit: what the game knows of this player (content/bots/README.md). No imports: the site, the tests and the tools read it as it is.
export const BOT = {
  id: 'pip', net: 'pip-7', plain: 95, name: 'Pip', level: 1, icon: 'soldier',
  trait: "Draufgängerisch", title: "Der Rekrut",
  about: "Stürmt gern los und vergisst die Grenze.",
  // the words above in English and Japanese ({German: [English, Japanese]}, as lang/*.json have them)
  words: {
    "Draufgängerisch": ["Reckless", "無鉄砲"],
    "Der Rekrut": ["The Recruit", "新兵"],
    "Stürmt gern los und vergisst die Grenze.": ["Loves to charge and forgets the border.", "突撃が大好きで、国境の守りを忘れがち。"],
  },
  // his portrait (the recruit: ears, freckles, a helmet two sizes too big), carved like the playing pieces: site/bots.js face() draws it
  face: { field: ['#7f9a55', '#1d2a17'], art: ({ EYES, LINE, SHINE }) => [
    ['path', { d: 'M13 98C14 78 30 72 48 72S82 78 83 98Z', fill: '#5d6b38' }], ['path', { d: 'M48 72C66 72 82 78 83 98H56Z', fill: '#39441f' }], ['path', { d: 'M36 73L48 86L60 73L56 69H40Z', fill: '#d9c796' }], ['path', { d: 'M41 60H55V74L48 81L41 74Z', fill: '#c09a64' }],
    ['ellipse', { cx: 27.5, cy: 51, rx: 5.5, ry: 6.5, fill: '{i}' }], ['ellipse', { cx: 68.5, cy: 51, rx: 5.5, ry: 6.5, fill: '#b98d57' }], ['path', { d: 'M29 45C29 63 38 71 48 71S67 63 67 45Z', fill: '{i}' }],
    ...EYES(40.5, 51.5, 3.4, 15), ['path', { d: 'M41 60.500Q48.500 67 56 59.500', fill: 'none', stroke: LINE, 'stroke-width': 1.9, 'stroke-linecap': 'round' }], ['path', { d: 'M48 54.500Q50 57 47.500 57.500', fill: 'none', stroke: '#8f6739', 'stroke-width': 1.5, 'stroke-linecap': 'round' }],
    ['path', { d: 'M34 58H34.100M37 60H37.100M60 58H60.100M63 59.500H63.100', stroke: '#a8713e', 'stroke-width': 1.900, 'stroke-linecap': 'round' }], ['path', { d: 'M30 45Q32 70 48 73.500Q64 70 66 45', fill: 'none', stroke: '#5a3a1c', 'stroke-width': 1.800 }],
    ['g', { transform: 'rotate(-7 48 42)' }, [['path', { d: 'M24 41C23 21 35 11.500 48 11.500S73 21 72 41Z', fill: '{m}' }], ['path', { d: 'M18 43.500C26 37 70 37 78 43.500C70 49.500 26 49.500 18 43.500Z', fill: '#8c6831' }], ['path', { d: 'M18 43.500C26 38.500 70 38.500 78 43.500C70 45.500 26 45.500 18 43.500Z', fill: '#e0b86f' }], ['path', { d: 'M32 33C33 23 38 18 45 16', fill: 'none', stroke: SHINE, 'stroke-width': 2.600, 'stroke-linecap': 'round', opacity: .75 }], ['path', { d: 'M54 29L60 25.500L66 29M54 34L60 30.500L66 34', fill: 'none', stroke: '#6b4a20', 'stroke-width': 2.200, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }]]]
  ] },
};
