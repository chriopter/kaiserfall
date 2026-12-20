// music_check.mjs -- sfx/music/list.js names what today's notes and orchestra make, the ambience's beds are there, and every
// rendered file is whole (tools/music.mjs --check). A piece that is not rendered on this machine is only named: it plays live
//   docker run --rm --network none -v "$PWD":/w:ro -w /w node:22-alpine node --experimental-default-type=module tests/music_check.mjs
const site = new URL('../web/static', import.meta.url).pathname;
process.argv.splice(2, Infinity, site + '/sfx', site, '--check');
await import('../tools/music.mjs');
