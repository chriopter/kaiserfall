// old_rooms.mjs -- does an older room still go on in this page's core? Every command of its log is played again and its
// hash compared. Against a server on a COPY of the live database, never the live one; one room a run:
//   node tests/old_rooms.mjs <room>:<map> [server]        rooms: SELECT id, map FROM rooms WHERE kind <> 'bots'
const { RoomClient } = await import('../web/static/site/room.js');
const { world } = await import('./world.mjs');
const [id, map] = process.argv[2].split(':');
await world(map, process.argv[3] || 'http://127.0.0.1:8788');          // a world drawn by chance is the server's
const room = await (await fetch((process.argv[3] || 'http://127.0.0.1:8788') + '/api/rooms/' + id)).json();
const G = await import(`../web/static/game-core.js?map=${map}&edition=${room.config?.edition || 1}`);
G.useTransport(() => new RoomClient({ base: process.argv[3] || 'http://127.0.0.1:8788' }));
try { const s = await G.joinGame(id, null); console.log(process.argv[2], 'ok', 'turn', s.turnNo, 'cmds', s.room.next, s.room.check.state || 'neu', s.room.error || ''); }
catch (e) { console.log(process.argv[2], 'REFUSED', e.message); }
process.exit(0);
