// Real guns for the attack (shots/, where they come from: shots/QUELLEN.md): a cannon, and before powder a ram on a gate.
// They take the place of punch.js's computed blow and steel, which remain for a browser that cannot read the files.
const FILES = { blow: ['gun-1', 'gun-2', 'gun-3'], steel: ['ram-1', 'ram-2', 'ram-3', 'ram-4'] };

/** from a millisecond before the blow on: whatever the decoder put in front of it would come after the click */
function prompt(ctx, b) {
  const d = b.getChannelData(0); let n = 0; while (n < d.length && Math.abs(d[n]) < 0.06) n++;
  n = Math.max(0, n - Math.round(b.sampleRate * 0.001));
  const out = ctx.createBuffer(1, d.length - n, b.sampleRate); out.getChannelData(0).set(d.subarray(n)); return out;
}
/** -> {blow, steel} as the engine's bank holds them; a name whose files do not come is left out */
export async function shots(ctx) {
  const bank = {};
  await Promise.all(Object.entries(FILES).map(async ([name, files]) => {
    try {
      bank[name] = await Promise.all(files.map(async f => {
        const r = await fetch(new URL(`./shots/${f}.webm?v=28`, import.meta.url)); if (!r.ok) throw Error(f + ': ' + r.status);
        return { buf: prompt(ctx, await ctx.decodeAudioData(await r.arrayBuffer())), root: 0, loop: null };
      }));
    } catch { /* the computed one sounds */ }
  }));
  return bank;
}
