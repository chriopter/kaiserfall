#!/usr/bin/env python3
"""The scenario "Zufallswelt" as one of the maps: a world of server/wild.py chosen by hand stands for all of them where no table has
drawn its own yet: on the poster and in its film, in the list of maps, in the tests.

  python3 tools/build_world.py <seed>     content/scenarios/zufall/map.js, its line in web/static/maps/list.js and status.json, core/data/zufall.txt

Only when another world is wanted there: what is written stays as it is (games may play on it). Afterwards tools/map_pictures.sh zufall."""
import pathlib, sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "server")]
import build_map as maps, wild

m = dict(wild.make(int(sys.argv[1])), title=wild.now.TITLE)
text = m.pop("rules")
maps.core_text = lambda data: text                      # the core's text as the server writes it for every world
maps.write(m, f"seed {sys.argv[1]} by server/wild.py (tools/build_world.py)")
maps.write_status({"id": "zufall", "errors": wild.now.judge(m), "warnings": [], "notes": [], "data": m})
print(m["id"], len(m["terr"]), "lands")
