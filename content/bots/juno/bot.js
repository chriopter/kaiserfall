// Juno, the strategist: what the game knows of this player (content/bots/README.md). No imports: the site, the tests and the tools read it as it is.
export const BOT = {
  id: 'juno', net: 'juno-7', plain: 89, name: 'Juno', level: 2, icon: 'gun',
  trait: "Vorsichtig", title: "Die Strategin",
  about: "Hält ihre Grenzen und greift erst ab anderthalbfacher Übermacht an.",
  // the words above in English and Japanese ({German: [English, Japanese]}, as lang/*.json have them)
  words: {
    "Vorsichtig": ["Cautious", "慎重"],
    "Die Strategin": ["The Strategist", "戦略家"],
    "Hält ihre Grenzen und greift erst ab anderthalbfacher Übermacht an.": ["Guards her borders and attacks only when half again as strong.", "国境を固め、相手の1.5倍の兵力があるときだけ攻める。"],
  },
  // his portrait (the strategist: a level look, laurel, one pearl), carved like the playing pieces: site/bots.js face() draws it
  face: { field: ['#4d8f95', '#0d2730'], art: ({ EYES, LINE, SHINE }) => [
    ['path', { d: 'M25 62C18 44 22 20 48 18C74 20 78 44 71 62C70 74 64 78 60 80H36C32 78 26 74 25 62Z', fill: '#4a2418' }], ['circle', { cx: 48, cy: 17, r: 9.500, fill: '#5b2d1d' }], ['path', { d: 'M41 14Q48 8.500 55 14', fill: 'none', stroke: '#a5623f', 'stroke-width': 1.600 }],
    ['path', { d: 'M12 98C14 82 30 77 40 74H56C66 77 82 82 84 98Z', fill: '#1f5664' }], ['path', { d: 'M48 98L56 74C66 77 82 82 84 98Z', fill: '#123643' }], ['path', { d: 'M42 62H54V75C54 80 42 80 42 75Z', fill: '#c69d68' }], ['path', { d: 'M30 80Q48 94 66 80', fill: 'none', stroke: '{m}', 'stroke-width': 3.200 }], ['circle', { cx: 48, cy: 87.500, r: 3.600, fill: '#f3e7cd' }],
    ['path', { d: 'M33 42C33 59 41 70 48 70S63 59 63 42C63 32 57 27 48 27S33 32 33 42Z', fill: '{i}' }], ['path', { d: 'M48 27C57 27 63 32 63 42C63 59 55 70 48 70C53 60 52 40 48 27Z', fill: '#8a5e33', opacity: .34 }],
    ['path', { d: 'M32 42C32 28 40 24 48 24S64 28 64 42C60 35 55 32 48 32S36 35 32 42Z', fill: '#4a2418' }],
    ['path', { d: 'M36.500 46.500Q41 42.800 45 46.800Q41 49 36.500 46.500ZM51 46.800Q55 42.800 59.500 46.500Q55 49 51 46.800Z', fill: '#fff8e8', stroke: LINE, 'stroke-width': 1 }], ['circle', { cx: 41.200, cy: 46.200, r: 1.900, fill: '#1c4a50' }], ['circle', { cx: 55, cy: 46.200, r: 1.900, fill: '#1c4a50' }],
    ['path', { d: 'M35.500 42Q40 38.800 45 41.500M51 41.500Q56 38.800 60.500 42', fill: 'none', stroke: '#3d1d13', 'stroke-width': 1.700, 'stroke-linecap': 'round' }], ['path', { d: 'M48 47L46.500 55H49.500', fill: 'none', stroke: '#916638', 'stroke-width': 1.300 }], ['path', { d: 'M43 61Q48 58.500 53 61Q48 65 43 61Z', fill: '#8f3528' }],
    ['path', { d: 'M26 43Q26 30 40 25M70 43Q70 30 56 25', fill: 'none', stroke: '#8b6730', 'stroke-width': 1.500 }], ['path', { d: 'M26 42Q20 38 22 32Q28 35 26 42ZM28 35Q24 29 28 24Q32 29 28 35ZM33 29Q32 22 38 19Q40 26 33 29ZM70 42Q76 38 74 32Q68 35 70 42ZM68 35Q72 29 68 24Q64 29 68 35ZM63 29Q64 22 58 19Q56 26 63 29Z', fill: '{m}' }], ['circle', { cx: 31.500, cy: 57, r: 2.300, fill: '#f6ecd4' }], ['circle', { cx: 64.500, cy: 57, r: 2.300, fill: '#cdb88f' }]
  ] },
};
