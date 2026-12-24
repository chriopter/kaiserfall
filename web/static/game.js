// The game's stable door: view.js (and whoever else) imports this file, never the bundle behind it.
//
//   core/status.json (fetched fresh, never from a cache) ── build ──▶ game-core.js?b=<build> ──▶ core-worker.js?b= ──▶
//                                                                      engine.js?b= ──▶ core.wasm?b=, nets/*.net?b=
//
// The whole core bundle carries one build id in every address, so a browser can never run this layer with another
// build's worker or core, however long it caches files. The id is the hash of the bundle's files, written by
// core/wasm/status.py after every change to one of them (tests/game_check.mjs fails when it is stale). This file
// itself changes only when the bundle's list of exports does. Its own ?v= (the site's version, stamped by the server) goes along: the layer
// imports pages' files by it (the list of maps), and a browser that kept the old address would play by an old list.
const status = await (await fetch(new URL('./core/status.json', import.meta.url), { cache: 'no-store' })).json();
const core = await import('./game-core.js?b=' + status.build + '&v=' + (new URL(import.meta.url).searchParams.get('v') || ''));
export const {
  AWAY_MS, BUILD, COLS, ROWS, CONTINENTS, CORE, FEATURES, KIND_NAMES, MAP, MAP_DATA,
  MODES, NETS, PLAYER_COLORS, alone, around, bonusShare, holderOf, tollOf, RULES, SIDES, SQ3, START, aiTurn, ally,
  attack, awake, bestSet, blitz, buildMap, canAttack, cellLatLon, cellNeighbors, cellPos,
  chance, chat, continentBonus, endAttack, endTurn, fortify, joinGame, leaveRoom, moveIn,
  newGame, onAction, owned, ownsContinent, place, placedSince, reachable, ready, reinforcements, setMoveIn,
  rest, resting, setStart, sitsOut, stateHash, suggest, summary, timeLeft, trade, useTransport, victor,
} = core;
