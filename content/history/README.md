# Historische Karten: Inhalte

Stand 2026-12-15. Vier historische Karten neben der Weltkarte, je ein Ordner pro Karten-ID. Alle Texte für Spieler sind deutsch und in eigenen Worten geschrieben; jede Tatsachenangabe hat eine Quellennummer, die im `dossier.md` der Karte aufgelöst wird.

## Überblick

| Karte | Ordner | Krieg | Zeitraum | Ausgangslage der Karte | Regionen | Gruppen | Seiten | empfohlene Seite |
|---|---|---|---|---|---|---|---|---|
| Der Erste Weltkrieg | `weltkrieg/` | Erster Weltkrieg | 1914–1918 | Sommer 1914 | 54 | 9 | 6 | Deutschland |
| Hannibals Krieg | `mittelmeer/` | Zweiter Punischer Krieg | 218–201 v. Chr. | Frühjahr 218 v. Chr. | 36 | 6 | 6 (2 große, 4 kleine) | Karthago |
| Der Untergang Assyriens | `mesopotamien/` | Krieg um das Assyrische Reich | 626–609 v. Chr. | Frühjahr 616 v. Chr. | 34 | 7 | 6 (4 große, 2 kleine) | Babylonien |
| Der Krieg um den Kontinent | `nordamerika/` | Siebenjähriger Krieg in Nordamerika | 1754–1763 | Sommer 1754 | 35 | 7 | 6 (2 große, 4 kleine) | Großbritannien |

Zweite Wahl, jeweils verworfen: Peloponnesischer Krieg (Mittelmeer), römisch-persischer Krieg 602–628 (Mesopotamien), Krieg von 1812 (Nordamerika). Begründungen stehen am Anfang jedes Dossiers.

## Dateien

Je Karte zwei Dateien:

- `spec.json`: der maschinenlesbare Kartenentwurf (Fenster, Regionen, Gruppen, Grenzen, Seiten, Zeichenelemente), aus dem `tools/build_map.py` die Karte baut. Die Liste `borders` ist vollständig, Land wie Wasser. `sea: true` ist eine Verbindung über Wasser, `blocked: true` eine Grenze, die es trotz Berührung nicht geben soll. Seiten mit `minor: true` sind kleinere Parteien. `ally: 1 | 2 | 3` nennt das Bündnis einer Seite («Historische Bündnisse» im Vorraum); Begründung und Belege stehen im Dossier unter «Bündnisse als Teams». Koordinaten sind ein Punkt im Inneren der Region, kein Umriss.
- `outlines` in `spec.json` (nur `weltkrieg`): die Staatsgrenzen der Zeit. Eine Region wächst nur innerhalb ihres Staates.
- `dossier.md`: Fakten in der Tiefe, Streitfragen, Quellenliste mit Einschränkungen.

Was Spieler lesen und hören, steht bei den Filmen: `web/static/story/<karte>/film.json` (Szenen), `direction.json` (Regie), `story.json` (Lage zu Beginn, «Wusstest du?», Schluss). Belege je Szene in `web/static/story/<karte>/quellen.md`, Bildrechte in `web/static/story/pictures.json` und `CREDITS.md`. Nach jeder Änderung dort: `python3 tools/build_story.py`, dann `tests/story_check.mjs`. Die Weltkarte («Schlacht um die Kontinente») ist erfunden: kein Ordner hier, kein Film. Der Film zum Ersten Weltkrieg nutzt sie als zweites Brett für alles, was außerhalb seiner Karte liegt (`world` in `direction.json`).
