// Rook, the besieger: what the game knows of this player (content/bots/README.md). No imports: the site, the tests and the tools read it as it is.
export const BOT = {
  id: 'rook', net: 'rook-9', plain: 71, name: 'Rook', level: 3, icon: 'tank',
  trait: "Beharrlich", title: "Der Belagerer",
  about: "Nimmt Kontinent um Kontinent und hält ihn.",
  // the words above in English and Japanese ({German: [English, Japanese]}, as lang/*.json have them)
  words: {
    "Beharrlich": ["Persistent", "粘り強い"],
    "Der Belagerer": ["The Besieger", "攻城の将"],
    "Nimmt Kontinent um Kontinent und hält ihn.": ["Takes continent after continent and holds on to it.", "大陸を一つずつ奪い、守り抜く。"],
  },
  // his portrait (the besieger: a tower for a helm, embers behind the slit), carved like the playing pieces: site/bots.js face() draws it
  face: { field: ['#a8492f', '#2b0f0b'], art: ({ EYES, LINE, SHINE }) => [
    ['path', { d: 'M6 98C6 80 18 74 32 73H64C78 74 90 80 90 98Z', fill: '#4d5963' }], ['path', { d: 'M48 98V73H64C78 74 90 80 90 98Z', fill: '#2c353d' }], ['path', { d: 'M9 88C13 79 22 76.500 31 76M87 88C83 79 74 76.500 65 76', fill: 'none', stroke: '{m}', 'stroke-width': 3 }],
    ['path', { d: 'M28 80L31.500 37H25V15H34V22.500H43V15H53V22.500H62V15H71V37H64.500L68 80Q48 87 28 80Z', fill: '{i}' }], ['path', { d: 'M53 15V22.500H62V15H71V37H64.500L68 80Q60 83.500 52 84Q56 60 53 37Z', fill: '#4f331c', opacity: .42 }], ['path', { d: 'M25 33H71V38.500H25Z', fill: '{m}' }],
    ['path', { d: 'M31 44H65L64 55.500Q48 60 32 55.500Z', fill: '#150b08' }], ['ellipse', { cx: 40, cy: 50, rx: 4.600, ry: 2.500, fill: '#ff8a3a' }], ['ellipse', { cx: 56, cy: 50, rx: 4.600, ry: 2.500, fill: '#ff8a3a' }], ['ellipse', { cx: 40, cy: 50, rx: 2, ry: 1.300, fill: '#fff0c0' }], ['ellipse', { cx: 56, cy: 50, rx: 2, ry: 1.300, fill: '#fff0c0' }], ['path', { d: 'M48 44V59', stroke: '#b98a4a', 'stroke-width': 3 }],
    ['path', { d: 'M39 65V75M45 66V77M51 66V77M57 65V75', stroke: '#2a180d', 'stroke-width': 2.400, 'stroke-linecap': 'round' }], ['path', { d: 'M29 29H38M44 26H52M58 29H67M31 62H35M61 62H65', stroke: '#7d5a33', 'stroke-width': 1.200 }], ['path', { d: 'M28 17V31', stroke: SHINE, 'stroke-width': 1.800, opacity: .7 }]
  ] },
};
