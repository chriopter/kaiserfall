# Szenarien

Jedes Szenario (Karten-id: `napoleon`, `burg`, `zufall`, `welt` …) liegt ganz in einem Ordner `content/scenarios/<id>/`, immer mit denselben Namen:

```
content/scenarios/napoleon/
  spec.json          die Vorlage der Karte (historisch): Fenster, Regionen, Gruppen, Grenzen, Seiten  ─▶ tools/build_map.py
  drawing.json       statt spec.json, erfunden: die Zeichnung in den Einheiten des Bretts             ─▶ tools/build_fiction.py
  dossier.md         Fakten in der Tiefe, Streitfragen, Quellen (erfunden: Idee, Plakatzeile, Filmtext)
  sources.json       die Quellen mit Nummern, auf die Dossier und Film verweisen
  check-a.md, check-b.md   zwei unabhängige Prüfungen
  pictures.md        die Suche nach Bildern;  journey.json: der Weg einer Reise (polo, xuanzang …)
  shots.json         erfunden: die Szenen der gemalten Bilder (tools/story_pictures.sh)
  credits.json       Bildnachweis jedes Bildes in film/img/ (Urheber, Datum, Quelle, Lizenz, Prüfung)
  film/              der Film: film.json (Szenen), direction.json (Regie), story.json (Lage, «Wusstest du?», Schluss),
                     quellen.md (Belege je Szene), img/ (die Bilder), voice/ (der Sprecher, tools/narrate.sh)
  lang.json          die Wörter des Szenarios auf Englisch und Japanisch ({Deutsch: [Englisch, Japanisch]})
  map.js             die gebaute Karte (nie von Hand; eine gespielte Karte bleibt, wie sie ist: web/static/maps/README.md, Editionen)
  board.webp, board-klein.webp           die Karte, wie sie im Spiel aussieht (tools/map_pictures.sh)
  ground.webp, ground-nah.webp, ground-fern.webp   das Land darunter (tools/build_ground.py)
```

Was es nicht hat, fehlt einfach: `welt` hat weder Vorlage noch Dossier (gebaut aus `web/static/worldmap.js`), `zufall` keine Vorlage und kein
`ground` (gezeichnet von `server/wild.py`, `tools/build_world.py`).

`spec.json` im Einzelnen: Die Liste `borders` ist vollständig, Land wie Wasser. `sea: true` ist eine Verbindung über Wasser, `blocked: true` eine
Grenze, die es trotz Berührung nicht geben soll. Seiten mit `minor: true` sind kleinere Parteien. `ally: 1 | 2 | 3` nennt das Bündnis einer Seite
(Begründung und Belege im Dossier unter «Bündnisse als Teams»). Koordinaten sind ein Punkt im Inneren der Region, kein Umriss. `outlines` (nur
`weltkrieg`): die Staatsgrenzen der Zeit, eine Region wächst nur innerhalb ihres Staates.

Regeln:

- Die Seite behält ihre Adressen: `/story/<id>/` ist `film/`, `/maps/<id>.js` ist `map.js`, `/maps/bild/<id>.webp` ist `board.webp`,
  `/maps/ground/<id>*.webp` sind `ground*.webp`, `/lang/story-<id>.json` ist `lang.json`. Das sind Links unter `web/static`, die nur
  `tools/content.py` anlegt (`--check` prüft sie); die Bauwerkzeuge schreiben hierher und rufen es selbst auf.
- Nach jeder Änderung an Film, Bildern oder `credits.json`: `python3 tools/build_story.py` (schreibt `web/static/story/pictures.json`,
  `index.js` und `CREDITS.md`), dann `tests/story_check.mjs` und `tests/lang_check.mjs`. Neue oder geänderte Sätze spricht `tools/narrate.sh` ein.
- Alle Texte für Spieler sind deutsch und in eigenen Worten geschrieben; jede Tatsachenangabe hat eine Quellennummer.
- Live geht ein Szenario wie alles andere über `tools/deploy_view.sh`: es nimmt Dateien unter `content/` an und prüft sie unter ihrer Adresse.
