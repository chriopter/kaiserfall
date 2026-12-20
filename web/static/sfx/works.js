// The pieces, written down. One for every map and a short one for the menu; score.js reads them.
//
//   tonic   the key note (MIDI)         hall   the space (bake.js)         gain   evens out the pieces' loudness
//   themes  {m: the bar in groups of quarters, line: the tune in degrees of the mode, chords: one or more to a bar}
//   movements [{name, tempo (quarters a minute), base: what holds for every section, sections: ['theme:treatment …']}]
//     L the tune (a>b: handed over half way)   2 a second voice under it   C a counter voice   P the pad
//     A plucked figure ins:shape (roll alb up spar strum puls)   B bass ins:shape (hold drone two walk puls)   D drums
//     v loudness   k key, semitones from the tonic   m mode   h=1.. chords found anew   o octaves   bars, gap, rit, t (tempo ×)
//     treatments: frag (heads of the phrases) seq (its head wanders) inv (upside down) aug (half of it, twice as slow)
//                 orn (long notes walk on) gr (grace notes) mute (chords only)
//   drums   letters on an even grid over the bar, rows by '/', the last row is the fill; letters: score.js HIT
//   tension what a fight adds: ost (low repeated notes; 1 root, 5 fifth, 8 octave), hit (held brass), double (the tune again)
//
// === welt === mittelmeer === mesopotamien === nordamerika === menu ===

// === welt ===
// «Erdkreis», D: a call that rises a fifth and comes home by steps. Six movements round the globe: the departure (Dorian),
// the seas (major, in three), old empires (a chorale in minor), the steppe (Mixolydian, in five), the watch at night, the return.
const welt = {
  title: 'Erdkreis', tonic: 50, hall: 'hall',
  themes: {
    A: { m: [2, 2], line: "1q. 5,e 1q 2q | 5h. 4e 3e | 4q. 3e 2q 1q | 2h. rq | 1q. 5,e 1q 3q | 6h. 5e 4e | 3q. 2e 2q 5,q | 1w", chords: '1 | 5/7 | 4 | 5 | 6 | 4 | 1/5 5 | 1' },
    B: { m: [2, 2], line: "5q 6e 5e 3h | 2q 3e 2e 7,h | 1q 2e 3e 4h | 3e 2e 1q 2h | 5q 6e 5e 1'h | 7e 6e 5q 6h | 4q 5e 4e 3q 2q | 1h. rq", chords: '1 | 5 | 4 | 1 5 | 1/3 | 3 6 | 4 5 | 1' },
    C: { m: [3], line: "3h 5q | 1'h 7q | 6h 5q | 3h. | 4h 6q | 5h 3q | 2q 3q 4q | 2h. | 3h 5q | 1'h 2'q | 3'q 2'q 1'q | 6h. | 4q 5q 6q | 5h 3q | 2h 5,q | 1h.", chords: '1 | 1/3 | 4 | 1 | 4 | 1/3 | 2 | 5 | 1 | 6 | 1/3 | 4 | 2 | 1/5 | 5 | 1' },
    A3: { m: [3], line: "1q. 5,e 1q | 5h. | 4q. 3e 2q | 2h rq | 1q. 5,e 1q | 6h. | 5q 4q 3q | 2h. | 3q. 1e 3q | 1'h. | 7q 6q 5q | 6h rq | 4q. 5e 6q | 5h 3q | 2q. 1e 5,q | 1h.", chords: '1 | 5/7 | 4 | 5 | 6 | 4 | 1/3 | 5 | 6 | 6 | 3 | 4 | 2 | 1/5 | 5 | 1' },
    D: { m: [2, 2], line: "5h 4q 3q | 4h. 5q | 6h 5q 4q | 5w | 1'h 7q 6q | 5h. 4q | 3q 4q 2h | 1w", chords: '1 | 4 | 6 | 5o | 6 | 3 | 1 5 | 1' },
    E: { m: [3, 2], line: "5q. 4e 5q 1'h | 7q. 6e 5q 4h | 3q. 4e 5q 6h | 5h. 4q 2q | 5q. 4e 5q 1'h | 2'q. 1'e 7q 5h | 6q 5q 4q 2h | 1w rq", chords: '1 | 7 | 1:3 4:2 | 1:3 7:2 | 1 | 5 | 4:3 7:2 | 1' },
    F: { m: [2, 2], line: "rh 5q 3q | 2w | rh 6q 5q | 3w | rh 1'q 7q | 6h 5h | 3q 4q 2h | 1w", chords: '1 | 5 | 4 | 6 | 4 | 4 1 | 1 5 | 1' },
  },
  drums: { soft: 'm.......', step: 'm...b.m. / m...b.b.', march: 'M..sb.s. / M..sb.ss / M.ssb.f.', wave: 'm..... / m...b. / b...mm', five: 'm.....b... / m.....b.m. / m..b..b.mm', swell: 'm....... / c...m...', roll: 'M...b.f. / M..sb.fs / M.ssb.r.' },
  tension: { ost: 'cello', hit: 'brass', double: 'horn',
    rhythm: { '2+2': ['1.11.151', '11.11.15', '1.1.1511'], 3: ['1.1151', '1.5111'], '3+2': ['1.11.51.15', '11.1.11.15'] },
    drums: { '2+2': 'M..sB.sM / M.ssB.sf / M.ssBsfr', 3: 'M.sB.s / M.sBss / MssBsf', '3+2': 'M..sM.B.sf / M..sM.Bssf / MssfM.Bsfs' } },
  movements: [
    { name: 'Aufbruch', tempo: 66, base: 'P=strings A=harp:spar B=cello:hold v=.55 m=dorian', sections: [
      'A:mute A=- B=strings:drone D=- v=.42', 'A:frag L=horn v=.5', 'A L=horn A=harp:roll v=.56', 'B L=flute>oboe C=cello A=harp:alb v=.54', 'A L=strings 2=horn A=harp:up B=cello:two D=soft h=1 v=.66',
      'A:seq L=oboe C=cello A=pizz:spar B=- k=5 v=.5', 'B L=cello C=flute m=aeolian v=.52', 'A:orn L=strings 2=horn A=harp:up B=strings:walk D=march k=3 m=major v=.72', 'A:inv L=oboe>horn h=2 v=.48', 'B:frag L=flute A=harp:roll h=1 v=.42 gap=1'] },
    { name: 'Die Meere', tempo: 76, base: 'P=strings A=harp:roll B=cello:hold v=.54 m=major k=5', sections: [
      'C:mute L=- A=harp:up bars=8 v=.42', 'C L=oboe v=.52', 'A3 L=horn C=flute A=harp:alb D=wave v=.56', 'C:orn L=strings 2=cello B=cello:two h=1 v=.64', 'A3:seq L=flute>oboe P=horn A=pizz:roll m=lydian v=.5',
      'C L=cello P=voices C=flute A=harp:spar k=2 v=.5', 'A3:orn L=strings 2=horn D=wave B=strings:walk k=5 v=.68', 'C:frag L=oboe>flute A=harp:alb h=2 v=.42 gap=2'] },
    { name: 'Alte Reiche', tempo: 58, base: 'P=strings B=cello:hold v=.54 m=aeolian k=-3', sections: [
      'D L=horn P=- B=strings:hold v=.46', 'D L=cello P=voices A=harp:spar v=.5', 'A L=oboe C=horn A=harp:alb v=.5', 'D:orn L=strings 2=cello h=1 D=step B=strings:hold v=.64', 'B:seq L=flute>oboe A=harp:roll k=0 m=dorian v=.5',
      'D:inv L=horn>cello P=voices A=harp:spar v=.48', 'D L=strings 2=horn C=cello A=harp:strum B=strings:walk D=roll k=-1 v=.72', 'A:aug L=horn P=strings A=harp:spar h=1 v=.46', 'D:frag L=oboe P=voices B=cello:drone h=2 v=.38 gap=1'] },
    { name: 'Steppe', tempo: 82, base: 'P=strings A=pizz:alb B=cello:puls v=.55 m=mixolydian k=2', sections: [
      'E:mute A=harp:roll B=cello:drone v=.42', 'E L=oboe v=.52', 'E:gr L=flute A=pizz:roll D=five v=.55', 'E:seq L=horn C=oboe A=harp:alb B=cello:two h=1 v=.56', 'E L=strings 2=horn A=harp:up D=five k=-3 m=dorian v=.68',
      'E:inv L=oboe>flute P=- A=harp:roll B=pizz:puls v=.48', 'E:orn L=cello C=flute P=voices A=harp:spar B=strings:hold h=2 m=dorian v=.52', 'E:orn L=strings 2=cello A=harp:strum B=strings:walk D=five v=.7', 'E:aug L=horn A=harp:spar B=cello:drone v=.46', 'E:frag L=flute P=strings A=harp:alb B=cello:hold h=1 v=.4 gap=1'] },
    { name: 'Nachtwache', tempo: 52, base: 'P=strings A=harp:spar B=cello:hold v=.44 m=lydian k=-5', sections: [
      'F:mute P=voices B=cello:drone D=- v=.36', 'F L=flute v=.42', 'A:aug L=horn P=voices m=major v=.4', 'F L=cello P=strings C=oboe h=1 m=aeolian k=-8 v=.45', 'D:frag L=oboe P=- A=harp:roll m=aeolian k=-8 v=.4',
      'F:orn L=strings 2=cello P=horn k=-5 v=.5', 'F:inv L=flute>horn P=voices A=harp:alb h=2 v=.4', 'A:frag L=cello P=strings B=strings:drone m=major h=1 v=.34 gap=1'] },
    { name: 'Heimkehr', tempo: 68, base: 'P=strings A=harp:roll B=cello:two v=.58 m=major', sections: [
      'A:frag L=flute>horn A=harp:spar B=cello:drone v=.46', 'A L=oboe C=cello v=.54', 'B L=strings 2=cello A=harp:alb D=soft v=.62', 'A:seq L=horn C=flute A=pizz:roll D=step k=-2 m=mixolydian v=.58', 'D L=cello P=voices A=harp:alb m=major h=1 v=.56',
      'B:orn L=flute>strings 2=horn A=harp:up D=march k=5 v=.66', 'A L=strings 2=horn C=cello A=harp:strum B=strings:walk D=roll v=.78', 'A:inv L=oboe A=harp:alb B=cello:hold h=2 v=.52', 'B L=horn>cello P=voices A=harp:roll h=1 v=.5', 'F L=flute A=harp:spar B=cello:hold v=.42', 'A:aug L=horn P=strings B=strings:drone A=harp:spar v=.4 gap=2'] },
  ],
};

// === mittelmeer ===
// «Zwei Küsten», E: lyra and double pipe over frame drums in seven for Carthage, a plain hymn in four for Rome. The
// Carthaginian tune turns round the minor second above the key note; the ice of the Alps takes everything away but the air.
const mittelmeer = {
  title: 'Zwei Küsten', tonic: 52, hall: 'stone', gain: 1.12,
  themes: {
    A: { m: [1.5, 1, 1], line: "1e 2e 3e 5q 4q | 3e 4e 3e 2q 1q | 2e 3e 4e 3q 1q | 2q. 1h | 5e 4e 5e 6q 5q | 4e 3e 4e 5q 3q | 2e 3e 2e 1q 7,q | 1q. _h", chords: '1 | 1:1.5 2:2 | 2:1.5 1:2 | 2:1.5 1:2 | 1:1.5 2:2 | 7:1.5 1:2 | 2:1.5 7:2 | 1o' },
    B: { m: [1.5, 1, 1], line: "5q. 4q 3q | 4q. 1h | 3q. 2q 1q | 2q. 5,h | 5q. 6q 5q | 1'q. 7h | 6e 5e 4e 5q 3q | 2q. 1h", chords: '1 | 4 | 1 | 5 | 1 | 4:1.5 3:2 | 4:1.5 1:2 | 5:1.5 1:2' },
    C: { m: [2, 2], line: "1q 1e 2e 3q 5q | 4q. 3e 2h | 3q 3e 4e 5q 1'q | 7q. 6e 5h | 6q. 5e 4q 6q | 5q. 4e 3q 5q | 4e 3e 2q 1q 7,q | 1h. rq", chords: '1 | 7 | 1 | 3 | 4 | 1 | 7 | 1' },
    D: { m: [3], line: "5h. | 6h 5q | 3h. | rq 1q 2q | 4h. | 3h 2q | 2h. | rh. | 5h. | 1'h 7q | 5h. | rq 4q 3q | 2h 3q | 4h 2q | 1h. | _h.", chords: '1 | 6 | 1 | 6 | 4 | 6 | 5 | 5o | 1 | 6 | 3 | 4 | 7 | 7 | 1o | 1' },
    E: { m: [3, 2], line: "1h. 2q 1q | 3h. 2h | 1q 2q 3q 4q 3q | 2w _q | 5h. 6q 5q | 4h. 3h | 2q 3q 2q 1q 7,q | 1w rq", chords: '1 | 1:3 2:2 | 1:3 2:2 | 2 | 1:3 2:2 | 7:3 1:2 | 2:3 7:2 | 1o' },
    F: { m: [2, 2], line: "1h 5h | 6q. 5e 4h | 5h 3q 4q | 2w | 3h 5h | 1'q. 7e 6h | 5q 4q 3q 2q | 1w", chords: '1 | 4 | 1 | 7 | 1 | 4 | 1 7 | 1' },
  },
  drums: { seven: 'd..t.t. / d..t.tk / d.kd.t. / D.kt.tt', dance: 'D..T.tk / D.kT.t. / D..T.kt / D.tD.Tt', four: 'b...t... / b..kt.k. / b.ktb.tt', march: 'B..kt.t. / B.kkt.t. / B.ktB.tt', five: 'd.....t... / d..k..t.k. / D.kt..D.tk', ice: 'b..... / ...... / b...k.' },
  tension: { ost: 'cello', hit: 'brass', double: 'aulos',
    rhythm: { '1.5+1+1': ['1.11.1.', '1.11151', '1115.1.'], '2+2': ['1.11.11.', '1.1.1115'], 3: ['1.1.11', '1..151'], '3+2': ['1.11.11.1.', '11.1..1.15'] },
    drums: { '1.5+1+1': 'D.kT.T. / D.kT.Tk / D.tB.TT', '2+2': 'B.kTB.T. / B.kTBkTk / BkTTB.TT', 3: 'B..T.k / B.kT.T / B.TBTT', '3+2': 'B..kT.B.T. / B.kkT.B.Tk / B.TTB.BTTT' } },
  movements: [
    { name: 'Kart Hadascht', tempo: 92, base: 'A=lyra:roll B=cello:drone v=.54 m=phrygian', sections: [
      'A:mute L=- P=strings v=.42', 'A L=lyra A=- P=strings D=seven v=.54', 'A:gr L=aulos A=lyra:alb D=seven v=.54', 'B L=flute A=lyra:roll B=cello:two P=strings m=dorian v=.52', 'A:orn L=strings 2=cello A=lyra:strum D=dance B=cello:puls v=.64',
      'A:seq L=lyra A=- C=flute P=voices h=1 D=seven v=.5', 'B:gr L=aulos>flute C=cello A=lyra:alb B=pizz:puls D=seven m=dorian k=5 v=.56', 'A:inv L=cello A=lyra:spar P=strings v=.48', 'A:mute A=lyra:puls C=aulos D=seven h=2 v=.46', 'A:gr L=lyra>aulos A=- C=cello P=strings D=seven k=5 h=1 v=.54', 'B:inv L=flute A=lyra:alb B=cello:two P=voices m=dorian v=.48',
      'B:orn L=strings 2=horn A=lyra:strum B=cello:walk D=dance m=dorian k=-2 v=.66', 'A L=aulos>lyra A=lyra:roll B=cello:puls D=dance v=.6', 'A:aug L=flute P=strings A=lyra:spar h=1 v=.44 gap=2'] },
    { name: 'Das Heer zieht', tempo: 74, base: 'P=strings A=lyra:alb B=cello:two v=.56 m=aeolian k=-2', sections: [
      'C:frag L=horn A=- B=cello:drone D=four v=.48', 'C L=horn D=four v=.56', 'C L=aulos 2=- C=cello A=lyra:roll D=march v=.58', 'F L=cello P=voices A=lyra:spar m=dorian v=.5', 'C:orn L=strings 2=horn A=lyra:strum B=strings:walk D=march k=3 v=.7',
      'C:seq L=flute>aulos P=- A=lyra:puls B=pizz:puls D=four h=1 m=dorian v=.52', 'C:inv L=horn>cello A=lyra:alb h=2 v=.5', 'F:orn L=aulos C=cello A=lyra:puls B=cello:drone D=four m=mixolydian v=.54', 'C:gr L=cello>flute A=lyra:roll B=cello:walk D=four m=dorian k=-4 v=.54', 'C L=strings 2=aulos C=cello B=strings:walk D=march h=1 v=.7', 'C:aug L=horn B=cello:drone A=lyra:spar D=four v=.44 gap=1'] },
    { name: 'Eis und Stein', tempo: 56, base: 'P=strings B=cello:hold v=.44 m=aeolian k=2', sections: [
      'D L=flute B=strings:drone v=.4', 'D L=cello P=voices A=lyra:spar v=.44', 'D:orn L=aulos C=cello A=lyra:spar D=ice h=1 v=.46', 'D:inv L=flute>horn P=strings A=harp:spar k=-1 v=.44', 'D L=strings 2=cello A=harp:alb D=ice m=dorian h=2 v=.54', 'D:frag L=lyra P=voices B=cello:drone v=.36 gap=1'] },
    { name: 'Cannae', tempo: 88, base: 'P=strings A=lyra:puls B=cello:puls D=five v=.55 m=phrygian', sections: [
      'E:mute A=lyra:puls B=cello:drone v=.42', 'E L=aulos v=.54', 'E L=cello C=flute A=lyra:roll v=.52', 'E:orn L=strings 2=horn A=lyra:strum B=strings:puls v=.68', 'E:seq L=flute>aulos P=voices A=lyra:alb k=5 h=1 v=.54',
      'E:inv L=horn A=lyra:spar B=cello:hold h=2 D=- v=.46', 'E:orn L=lyra A=- C=flute P=voices B=cello:drone v=.5', 'E:seq L=cello>horn A=lyra:puls B=pizz:puls h=2 k=3 v=.56', 'E:gr L=aulos 2=- C=cello A=lyra:alb k=-2 v=.6', 'E L=strings 2=brass C=aulos A=lyra:strum B=strings:walk v=.72', 'E:aug L=cello P=voices A=lyra:spar B=cello:drone D=- v=.42 gap=1'] },
    { name: 'Rom', tempo: 63, base: 'P=strings A=harp:alb B=cello:hold v=.56 m=mixolydian k=-4', sections: [
      'F L=horn P=- A=- v=.5', 'F L=strings 2=cello A=harp:spar v=.56', 'C:orn L=oboe C=cello A=lyra:alb m=dorian v=.52', 'F:orn L=flute>oboe P=voices A=harp:roll h=1 v=.52', 'F L=strings 2=horn C=cello A=harp:strum B=strings:walk D=march k=1 v=.72',
      'F:seq L=cello C=oboe A=lyra:spar h=2 m=major v=.52', 'F:inv L=horn>oboe P=strings A=harp:alb v=.48', 'C:aug L=cello P=voices A=harp:roll m=dorian h=1 v=.46', 'F:orn L=strings 2=cello C=oboe A=lyra:alb B=cello:two m=major v=.6', 'F:aug L=horn P=voices B=cello:drone A=harp:spar v=.42 gap=1'] },
    { name: 'Abend über Zama', tempo: 80, base: 'A=lyra:roll B=cello:hold P=strings v=.5 m=phrygian', sections: [
      'A:frag L=flute A=lyra:spar B=cello:drone v=.42', 'B L=cello C=flute A=lyra:alb m=dorian v=.5', 'A L=lyra A=- 2=- C=cello P=voices D=seven v=.5', 'A:orn L=aulos>strings A=lyra:strum D=seven h=1 B=cello:two v=.6', 'B:orn L=strings 2=cello A=harp:alb m=major D=seven v=.6',
      'B:seq L=flute A=lyra:roll P=voices m=dorian k=5 h=1 v=.48', 'A:inv L=cello A=lyra:alb h=2 v=.46', 'B L=horn>flute A=harp:roll B=cello:two m=major v=.5', 'E:orn L=oboe A=lyra:spar P=voices B=cello:hold m=aeolian v=.44', 'A:seq L=lyra>cello A=harp:spar D=seven h=1 v=.46', 'D L=strings 2=cello A=harp:roll B=cello:hold m=major k=0 t=.8 v=.46', 'A:gr L=lyra A=- P=strings B=cello:drone v=.42', 'A:aug L=flute P=voices A=lyra:spar B=cello:drone v=.36 gap=2'] },
  ],
};

// === mesopotamien ===
// «Zwischen den Strömen», A: Hijaz (the step and a half between the second and third note), in the lament a second that lies
// between the keys (Bayati). Few chords, much drone: oud, reed flute, frame drums in ten, low drums for the Assyrian chariots.
const mesopotamien = {
  title: 'Zwischen den Strömen', tonic: 45, hall: 'court', gain: 1.14,
  themes: {
    A: { m: [2, 2], line: "5q. 4e 3e 4e 2q | 3h 1h | 1e 2e 3e 4e 5q 4q | 3w | 5q. 6e 5e 4e 3q | 4h 2h | 3e 4e 3e 2e 1q 7,q | 1w", chords: '1o | 1 | 1 | 1 | 1o | 2 | 1 7 | 1o' },
    B: { m: [1.5, 1, 1, 1.5], line: "1e 2e 3e 4q 3q 5q. | 4e 3e 2e 3q 2q 1q. | 5e 6e 5e 4q 5q 3q. | 2e 3e 2e 1h 5,q. | 5e 4e 5e 7q 6q 5q. | 6e 5e 4e 5q 4q 3q. | 4e 3e 2e 3q 2q 7,q. | 1q. _h _q.", chords: '1 | 2:3.5 1:1.5 | 1o | 2:1.5 1:3.5 | 1 | 2:3.5 1:1.5 | 2:3.5 7:1.5 | 1o' },
    C: { m: [3], line: "5h 1'q | 7h 6q | 5h 4q | 3h. | 4h 6q | 5h 3q | 2h 3q | 5,h. | 5h 1'q | 2'h 1'q | 7q 1'q 2'q | 1'h. | 6h 5q | 4q 3q 2q | 3q 2q #7,q | 1h.", chords: '1 | 3 | 1 | 6 | 4 | 1 | 5 | 5M | 1 | 7 | 5 | 6 | 4 | 7 | 5M | 1' },
    D: { m: [2, 2], line: "1e 1e 2e 1e 3q 1q | 4e 3e 2e 3e 1h | 5e 5e 6e 5e 4q 3q | 4e 3e 2q 1h | 1e 1e 2e 1e 5q 4q | 6e 5e 4e 5e 3h | 4q 3e 2e 3q 2q | 1h. rq", chords: '1 | 7 1 | 1 | 7 1 | 1 | 2 1 | 2 7 | 1o' },
    E: { m: [2, 2], line: "5h. 6e 5e | 4h 3h | rq 4e 3e 2h | 1w | rq 1'q 7e 6e 5q | 6e 5e 4e 3e 4h | rq 3e 4e 3e 2e 1q | 1w", chords: '1o | 4o | 1o | 1o | 1o | 4o | 1o | 1o' },
  },
  drums: { ten: 'd..t.ddt.k / d..t.ddt.. / d.kt.ddtkk', samai: 'D..T.DDT.k / D.kT.DDTk. / D.kTkDDTTt', slow: 'd....... / d...k... / d..kd.k.', maqsum: 'DT.TD.T. / DTkTD.Tk / DTkTDDTT', heart: 'b....... / b.b.....', three: 'd...t. / d..kt. / d.kdtk' },
  tension: { ost: 'cello', hit: 'brass', double: 'aulos',
    rhythm: { '2+2': ['1.11.11.', '11.11.1.', '1..1..11'], '1.5+1+1+1.5': ['1.11.111..', '1..1.1.1.1'], 3: ['1.1.11', '1..1.1'] },
    drums: { '2+2': 'B.kTB.Tk / B.TkBBT. / B.TTBTTT', '1.5+1+1+1.5': 'B..T.BBT.k / B.kT.BBTkT / B.TTkBBTTT', 3: 'B.kT.k / B.kTkT / BkTBTT' } },
  movements: [
    { name: 'Zwei Flüsse', tempo: 58, base: 'P=strings B=cello:drone v=.5 m=hijaz', sections: [
      'A:mute D=- v=.4', 'A:frag L=oud P=- v=.52', 'A L=ney A=oud:spar v=.5', 'A:gr L=oud A=- C=cello D=slow v=.54', 'E L=ney P=voices A=oud:spar m=bayati v=.46', 'A:orn L=strings 2=- C=cello A=oud:puls D=slow v=.6', 'A:seq L=ney>oud P=strings A=harp:spar k=5 h=1 v=.5', 'A:inv L=cello A=oud:alb h=2 v=.48', 'A:aug L=ney P=voices A=oud:spar v=.42 gap=1'] },
    { name: 'Die Karawane', tempo: 100, base: 'A=oud:roll B=cello:drone D=ten v=.54 m=hijaz', sections: [
      'B:mute A=oud:puls v=.46', 'B L=oud A=- P=strings v=.56', 'B L=ney A=oud:puls v=.52', 'B:orn L=strings 2=cello A=oud:strum D=samai B=cello:puls v=.64', 'B:seq L=oud A=- C=ney P=voices h=1 v=.52', 'B:gr L=aulos A=oud:alb B=pizz:puls D=samai k=-2 m=phrygian v=.56', 'A:orn L=ney>oud P=voices A=oud:spar B=cello:drone D=slow t=.62 v=.48',
      'B:inv L=cello P=strings A=oud:spar B=cello:hold D=- h=2 v=.46', 'B L=ney>strings C=cello A=oud:roll k=5 v=.56', 'B:orn L=oud 2=- P=strings A=- C=ney D=samai h=1 v=.56', 'B L=strings 2=aulos A=oud:strum B=cello:puls D=samai v=.68', 'B:aug L=ney P=strings A=oud:spar D=- v=.42 gap=2'] },
    { name: 'Die Gärten', tempo: 72, base: 'P=strings A=harp:roll B=cello:hold v=.5 m=aeolian k=3', sections: [
      'C:mute A=harp:alb bars=8 v=.4', 'C L=ney v=.48', 'C L=cello C=flute A=oud:spar v=.5', 'C:orn L=strings 2=cello A=harp:up D=three v=.58', 'C:seq L=flute>ney P=voices A=harp:alb h=1 k=-2 v=.46', 'C:gr L=oud P=strings A=- C=cello D=three v=.52', 'C:inv L=cello>ney A=oud:alb P=strings h=1 k=5 v=.48', 'C:frag L=ney P=voices A=harp:spar h=2 v=.38 gap=1'] },
    { name: 'Assurs Wagen', tempo: 86, base: 'P=strings A=oud:puls B=cello:puls D=maqsum v=.58 m=phrygian', sections: [
      'D:mute L=- A=oud:puls B=cello:drone D=heart v=.46', 'D L=oud A=- B=cello:drone v=.56', 'D L=aulos A=oud:puls v=.58', 'A L=strings 2=cello A=oud:strum B=strings:drone D=maqsum m=hijaz v=.66', 'D:seq L=cello C=aulos A=oud:alb h=1 v=.54', 'D:orn L=strings 2=horn A=oud:strum k=5 v=.7',
      'D:inv L=horn P=voices A=oud:spar B=cello:hold D=heart h=2 v=.48', 'D:gr L=aulos>strings C=cello A=oud:roll m=hijaz v=.62', 'D:seq L=oud>cello A=- C=ney B=pizz:puls h=2 k=-2 v=.54', 'D L=strings 2=brass C=aulos A=oud:strum B=strings:puls v=.74', 'A:orn L=ney A=oud:spar B=cello:drone D=heart m=hijaz v=.48', 'D:aug L=horn P=strings B=cello:drone A=- D=heart v=.44 gap=2'] },
    { name: 'Klage um Ninive', tempo: 50, base: 'P=strings B=cello:drone v=.44 m=bayati k=-2', sections: [
      'E L=ney A=- v=.42', 'E:gr L=oud P=- C=- A=- v=.46', 'E:orn L=cello P=voices A=harp:spar v=.46', 'E:seq L=ney P=strings A=oud:spar k=3 v=.46', 'E:orn L=strings 2=- C=cello A=oud:spar D=heart k=3 v=.52', 'E:inv L=oud>ney P=voices A=- k=-2 v=.42', 'E:aug L=ney P=strings B=strings:drone A=- v=.36 gap=1'] },
    { name: 'Asche und Wasser', tempo: 60, base: 'P=strings B=cello:drone A=oud:alb v=.5 m=hijaz', sections: [
      'A:frag L=ney A=harp:spar v=.4', 'A:orn L=oud A=- C=ney D=slow v=.5', 'E:orn L=ney A=oud:roll P=voices m=bayati v=.48', 'A L=strings C=cello A=oud:puls D=slow k=5 v=.58', 'D:orn L=cello A=oud:alb B=cello:hold D=heart m=phrygian h=1 v=.48', 'A:gr L=ney>strings 2=cello A=harp:roll D=slow h=2 v=.56', 'A:seq L=oud A=- P=voices C=cello h=1 v=.46', 'A:orn L=ney P=strings A=oud:spar m=phrygian v=.42', 'A:aug L=oud P=voices A=harp:spar v=.36 gap=2'] },
  ],
};

// === nordamerika ===
// «Wälder und Forts», G: an air that rises through the gapped scale, fiddle and horn; fife and field drums for the columns on
// the road, a river in three, a winter with almost nothing in it, a dance at the frontier, and a hymn for the plain at Québec.
const nordamerika = {
  title: 'Wälder und Forts', tonic: 43, hall: 'wood', gain: 1.18,
  themes: {
    A: { m: [2, 2], line: "1q 2e 4e 5q. 4e | 5h 1'q 7e 5e | 4q. 5e 4e 2e 1q | 2h. 1e 2e | 4q 5e 7e 1'q. 7e | 5h 4q 2q | 1e 2e 4e 5e 4q 2q | 1h. rq", chords: '1 | 1 | 4 | 5 | 4 | 1 7 | 1 7 | 1' },
    B: { m: [2, 2], line: "1e. 2s 3q 1q 5q | 6e. 5s 4q 3h | 2e. 3s 4q 2q 5q | 3e. 2s 1q 2h | 1e. 2s 3q 5q 1'q | 7e. 6s 5q 6q 4q | 5e. 4s 3q 4e 3e 2q | 1q 1q 1q rq", chords: '1 | 4 1 | 5 | 1 5 | 1 | 5 4 | 1 7 | 1' },
    C: { m: [3], line: "1h 3q | 5h 3q | 6h 5q | 5q 3q 1q | 2h 3q | 4h 2q | 3h 2q | 5,h. | 1h 3q | 5h 1'q | 7q 6q 5q | 6h. | 5q 4q 3q | 4q 3q 2q | 1h 7,q | 1h.", chords: '1 | 1/3 | 4 | 1 | 5 | 2 | 6 | 5 | 1 | 1/3 | 3 | 4 | 1/5 | 2 | 5s:2 5:1 | 1' },
    D: { m: [2, 2], line: "rq 5q 4q 3q | 2h 5,h | rq 1q 2q 3q | 4w | rq 6q 5q 4q | 3h 1h | rq 2q 3q 7,q | 1w", chords: '1 | 5 | 6 | 4 | 4 | 6 | 7 | 1' },
    E: { m: [1.5, 1.5], line: "1e 2e 4e 5q 4e | 5e 7e 5e 4q 2e | 1e 2e 4e 5e 4e 2e | 1q. 5,q. | 1e 2e 4e 5q 7e | 1'q 7e 5q 4e | 5e 4e 2e 4e 2e 7,e | 1q. _q. | 1'q. 1'e 7e 5e | 7q. 7e 5e 4e | 5e 7e 1'e 2'q 1'e | 7q. 5q. | 1'e 7e 5e 7q 5e | 4e 5e 4e 2q 4e | 5e 4e 2e 4e 2e 7,e | 1q. rq.",
      chords: '1 | 1:1.5 7:1.5 | 1 | 1:1.5 5:1.5 | 1 | 4:1.5 1:1.5 | 7 | 1 | 1 | 7 | 1:1.5 5:1.5 | 3 | 1 | 7 | 7 | 1' },
    F: { m: [2, 2], line: "1h 1q 3q | 3h 2h | 1q 3q 5q 6q | 5w | 6h 1'q 6q | 5h 3h | 2q 1q 2q 3q | 1w", chords: '1 | 1 5 | 1 | 1 5 | 4 | 1 | 5 | 1' },
  },
  drums: { far: 's...s.s. / s..ss.s. / s.sss.f.', march: 'b.s.s.ss / b.s.sss. / b.ssf.s. / b.f.sfr.', road: 'B.s.f.ss / B.ssf.s. / B.f.f.r.', river: 'b..... / b...s.', jig: 'b.st.s / b.ss.s / b.sf.s / b.ssfs', heart: 'b....... / b.....b.', hymn: 'm...b... / m..sb.f. / M..sb.r.' },
  tension: { ost: 'cello', hit: 'horn', double: 'horn',
    rhythm: { '2+2': ['1.11.151', '1.1511.1', '11.1.151'], 3: ['1.1.15', '1.1151'], '1.5+1.5': ['1.11.5', '1.1151'] },
    drums: { '2+2': 'B.sfS.ss / B.ssS.sf / B.ssSsfs / BsfsS.r.', 3: 'B.s.ss / B.sfs. / B.ffsS', '1.5+1.5': 'B.sS.s / B.sSss / BssSfs' } },
  movements: [
    { name: 'Nebel am Ohio', tempo: 62, base: 'P=strings B=cello:hold v=.5 m=dorian', sections: [
      'A:mute B=strings:drone v=.4', 'A L=horn A=cittern:spar v=.5', 'A:gr L=fiddle A=dulcimer:spar C=cello v=.52', 'D L=flute A=cittern:alb m=aeolian v=.46', 'A:orn L=fiddle 2=cello A=cittern:roll B=cello:two h=1 v=.58', 'A:seq L=horn>flute C=cello A=dulcimer:alb k=5 v=.5', 'A L=strings 2=horn A=cittern:strum B=strings:walk D=far v=.68', 'A:inv L=oboe P=horn A=dulcimer:spar h=2 v=.46', 'A:aug L=horn B=strings:drone A=cittern:spar v=.4 gap=1'] },
    { name: 'Die Straße nach Westen', tempo: 88, base: 'P=strings A=cittern:alb B=cello:puls D=march v=.56 m=mixolydian k=-5', sections: [
      'B:mute P=- A=- B=- D=far v=.5', 'B L=fife P=- A=- B=cello:drone D=march o=0 v=.46', 'B L=fiddle A=cittern:strum v=.58', 'B L=fife>fiddle 2=- C=horn A=cittern:alb v=.54', 'A:orn L=cello C=fiddle A=dulcimer:roll B=cello:two m=dorian k=-3 v=.54', 'B:orn L=strings 2=horn B=strings:walk D=road k=-3 v=.7',
      'B:seq L=flute>oboe A=dulcimer:alb B=pizz:puls D=far h=1 v=.5', 'B:inv L=horn A=cittern:spar B=cello:hold D=far h=2 v=.48', 'B:orn L=flute 2=oboe A=dulcimer:roll B=cello:walk k=0 v=.54', 'A:gr L=fiddle>horn C=flute A=cittern:alb B=cello:two m=dorian k=2 h=1 v=.56', 'A L=fiddle 2=cello A=cittern:strum D=march m=dorian v=.6', 'B L=strings 2=fife C=horn B=strings:walk A=dulcimer:strum D=road h=1 v=.7', 'B:frag L=fife P=strings A=- B=cello:drone D=far v=.38 gap=2'] },
    { name: 'Der große Strom', tempo: 80, base: 'P=strings A=dulcimer:roll B=cello:hold v=.52 m=major k=0', sections: [
      'C:mute A=dulcimer:alb bars=8 v=.4', 'C L=fiddle v=.52', 'C L=horn C=flute A=cittern:roll v=.52', 'C:orn L=strings 2=cello A=harp:up B=cello:two D=river h=1 v=.62', 'C:seq L=oboe>flute P=horn A=dulcimer:alb k=5 v=.48', 'C L=cello C=fiddle A=cittern:spar m=aeolian k=-3 h=2 v=.5', 'C:inv L=horn>oboe A=dulcimer:spar P=strings h=1 v=.48', 'C:gr L=fiddle 2=cello A=dulcimer:up B=cello:walk D=river v=.6', 'C:frag L=flute P=strings A=dulcimer:spar h=2 v=.4 gap=2'] },
    { name: 'Winterquartier', tempo: 54, base: 'P=strings B=cello:hold v=.42 m=aeolian k=-3', sections: [
      'D L=cello P=- B=strings:drone v=.4', 'D L=fiddle A=cittern:spar v=.42', 'D:orn L=flute C=cello P=horn A=dulcimer:spar h=1 v=.42', 'F:aug L=horn m=major A=cittern:spar k=0 v=.42', 'D L=strings 2=cello A=cittern:alb D=heart h=2 v=.52', 'D:seq L=oboe P=voices A=dulcimer:spar v=.42', 'A:aug L=fiddle P=strings A=cittern:spar B=cello:drone m=dorian v=.4', 'D:inv L=fiddle>cello P=strings B=strings:drone A=- v=.36 gap=1'] },
    { name: 'Tanz an der Grenze', tempo: 98, base: 'A=cittern:strum B=cello:puls D=jig v=.54 m=dorian k=-5', sections: [
      'E:mute A=cittern:roll P=strings B=cello:drone D=- bars=8 v=.42', 'E L=fiddle v=.56', 'E:gr L=flute A=dulcimer:alb P=strings v=.52', 'E L=fiddle 2=- C=horn A=cittern:alb B=cello:two h=1 v=.58', 'E:inv L=cello P=strings A=dulcimer:spar B=cello:hold D=- h=2 v=.46', 'E:seq L=fife>fiddle A=cittern:strum P=horn k=0 v=.52', 'E:orn L=horn>fiddle C=cello A=dulcimer:alb P=strings h=1 m=mixolydian v=.54', 'E:orn L=strings 2=fiddle A=dulcimer:strum B=strings:puls k=-3 v=.68', 'E L=oboe>fiddle P=strings A=dulcimer:roll B=pizz:puls v=.52', 'E:frag L=fiddle P=strings A=cittern:spar B=cello:drone D=- v=.4 gap=2'] },
    { name: 'Die Ebene von Québec', tempo: 62, base: 'P=strings A=cittern:alb B=cello:hold v=.54 m=major', sections: [
      'A:frag L=horn A=- B=strings:drone D=heart m=dorian v=.42', 'A:orn L=oboe>fiddle C=cello D=hymn m=dorian h=1 v=.54', 'F L=horn P=strings A=harp:spar v=.5', 'F L=fiddle 2=cello A=cittern:roll v=.56', 'D:orn L=cello C=flute A=dulcimer:spar m=aeolian k=-3 v=.48', 'A L=strings 2=horn C=cello B=strings:walk A=cittern:strum D=road m=dorian v=.74', 'F:orn L=flute>horn P=voices A=harp:alb k=5 h=1 v=.5', 'F L=strings 2=horn C=cello A=harp:strum B=strings:walk D=hymn v=.72', 'A:inv L=fiddle A=dulcimer:spar h=2 m=mixolydian v=.46', 'F:aug L=horn P=strings B=strings:drone A=harp:spar v=.38 gap=2'] },
  ],
};

// === menu ===
// «Vor dem Aufbruch», D: the world's call for lute, flute and horn, with a tune of its own before it.
const menu = {
  title: 'Vor dem Aufbruch', tonic: 50, hall: 'hall', gain: 1.1,
  themes: {
    T: { m: [2, 2], line: "5,e 1e 2q. 3e 2e 1e | 5q. 4e 3h | 4e 3e 2q 1e 2e 3q | 2w | 5,e 1e 2q. 3e 4e 5e | 6q. 5e 4h | 3e 4e 3q 2e 1e 7,q | 1w", chords: '1 5 | 1 | 4 1 | 5 | 1 5 | 4 | 1 5 | 1' },
    A: welt.themes.A, B: welt.themes.B, F: welt.themes.F,
  },
  drums: { soft: 'm.......', step: 'm...b.m. / m...b.b.' },
  tension: welt.tension,
  movements: [{ name: 'Vor dem Aufbruch', tempo: 63, base: 'P=strings A=cittern:roll B=cello:hold v=.54 m=dorian', sections: [
    'T:frag L=flute A=cittern:spar B=cello:drone v=.46', 'T L=cittern A=- C=cello v=.56', 'A L=horn A=cittern:alb v=.54', 'T:orn L=flute 2=- C=cello A=cittern:roll D=soft h=1 v=.54', 'B L=oboe>flute A=harp:alb m=major v=.52', 'A:orn L=strings 2=horn A=harp:up B=cello:walk D=step m=major v=.66', 'T:mute A=cittern:roll h=1 v=.42', 'T:seq L=cello C=flute A=cittern:spar k=5 v=.48', 'F L=horn>flute P=voices A=harp:spar m=major v=.42', 'T:inv L=oboe A=cittern:alb h=2 v=.46', 'A:aug L=horn B=strings:drone A=harp:spar v=.4 gap=1'] }],
};

export const WORKS = { welt, mittelmeer, mesopotamien, nordamerika, menu };
