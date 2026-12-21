# Kaiserfall

- Während aktiver Arbeit spätestens etwa stündlich `git status` und die eigenen
  Änderungen prüfen. Zusammenhängende, getestete Arbeit regelmäßig committen,
  auch vor dem Abschluss einer Aufgabe. Nur eigene Pfade bzw. Hunks aufnehmen;
  vor jedem Commit den Index prüfen. Keine leeren Commits. Getestete Commits
  regelmäßig und vor Aufgabenabschluss auf `origin/main` pushen, ohne Force.
- Das Spiel heißt Kaiserfall (https://kaiserfall.com), bis Dezember 2026 Bollwerk. Der alte Name bleibt nur intern
  (Pfade, Container, Variablen, Speicherschlüssel, `bollwerk-rules-2`); umbenennen würde laufende Partien abreißen.
- Checkout: `/home/bollwerk/game`. Temporäres und Experimente unter
  `/home/bollwerk/tmp`. Laufzeitdaten, Logs, Datenbanken, Sicherungen, Secrets,
  Downloads und Binärpakete gehören nicht in Git. Persistentes niemals in `tmp`.
- `origin` ist `git@github-kaiserfall:chriopter/kaiserfall.git` (SHA-256, Verlauf ab Dezember 2026). Das alte
  `chriopter/bollwerk` ist geleert und verweist nur noch hierher; sein Verlauf liegt als Bundle bei den Sicherungen.
- Live-Checkout: `web/static` wird direkt ausgeliefert. Änderungen der Spielansicht
  außerhalb vorbereiten und über `tools/deploy_view.sh` prüfen und veröffentlichen.
  Getestete Frontend-Änderungen direkt live stellen und prüfen, dass ein normaler
  Browser-Reload die neue Version lädt.
  Vor Pfadänderungen Startbefehle, Mounts und lokale Änderungen prüfen.
  Laufende Spiele und Dienste nicht unterbrechen.
- Jedes Szenario liegt ganz in `content/scenarios/<id>/`, jeder Computergegner in `content/bots/<id>/` (je ein README dort erklärt den
  Aufbau). Die alten Adressen (`/story/<id>/`, `/maps/<id>.js`, `/nets/<name>.net` …) sind Links unter `web/static`, die nur
  `tools/content.py` anlegt (`--check` prüft sie); der Web-Container bindet `./content` nach `/content`. `tools/deploy_view.sh` nimmt
  Dateien unter `content/` an. Links nie von Hand durch Dateien ersetzen.
- Das dauernd im Leerlauf laufende Training (Turnier, Arena) nur über `tools/train.sh`: höchstens 5 % eines CPU-Kerns.
  Was der Owner in Auftrag gibt (Training, Vergleiche, Tests), darf die Kerne voll nutzen, mit niedrigem Gewicht
  (`--cpu-shares=64`), damit laufende Partien Vorrang behalten.
- Begonnene Partien müssen nach jeder Änderung weitergehen, solange die Spielregeln (`RULES`) gleich bleiben.
  Nach Änderungen an Kern oder `game-core.js`: `tests/old_rooms.mjs` gegen eine Kopie der Datenbank laufen lassen.
  Der Server prüft jeden Befehl mit demselben Kern: nach Kernänderungen auch `core/wasm/referee.sh` bauen, `tests/referee_test.py`,
  `tests/referee_games.mjs` und `tests/referee_rooms.py` (Datenbankkopie) laufen lassen.
  Neue Räume führt der Server (`config.led`): `tests/led_test.py`, `tests/led_games.mjs`. Seed, Zufall, Stapel und fremde Karten dürfen in
  keiner Antwort stehen. Jede Partie bleibt gespeichert (`games`, `deeds`); `tools/games.py <db> check` spielt sie nach, `export` schreibt sie aus.
  Netze nie ersetzen, nur neue Plätze in `SLOTS` anhängen: Der Zug eines Gegners ist nur als Befehl `bot` gespeichert, den sein Netz beim
  Nachspielen (Beitritt zu nicht geführten Räumen, `tools/games.py check`) neu ausrechnet. Im Ordner eines Gegners liegt nur sein aktuelles Netz, ältere kommen nach `content/bots/archive/` (`tools/candidate.sh`).
  Geführte Partien: Kommt jemand zurück, nachdem 30 Minuten niemand da war (`RESUME_SECONDS`, `renew` in `server/server.py`), spielen die Gegner
  ab da mit ihrem aktuellen Netz; der Wechsel steht in `swaps`, `tools/games.py` spielt ihn mit nach. Nicht geführte Räume behalten ihre Netze.
- Zufallswelten: Startwert und Fassung bauen jede Welt wieder genau gleich (`server/wild.py`, Name `zufall-<Fassung><Startwert>`).
  Den Generator nur als neue Fassung ändern (`wild<N>.py`, ggf. `tongues<N>.py`, `words/places<N>.txt`), alte nie;
  `tests/worlds_frozen.py` hält ihre Fingerabdrücke. Die Datenbank bleibt die Wahrheit für Partien; Fassung 1 gibt es nur dort.
- Jede Karte hat einen Film mit aufgenommenem Sprecher (ElevenLabs). `tools/narrate.sh` erkennt fehlende oder
  geänderte Szenen und nimmt nur diese auf; `tools/deploy_view.sh` ruft es selbst auf, `tests/story_check.mjs` prüft es.
  Schlüssel: `.secrets/elevenlabs-key`, nie in Git.
- Musik und Atmosphäre werden vorab gerendert: `tools/music.sh` (ohne Browser, rendert nur Geändertes ins Lager `/home/bollwerk/musik` und
  legt fertige Stücke nach `web/static/sfx/music/`). Die Musik steht nicht in Git; was fehlt, spielt live. Nach Änderungen an `works.js`,
  `score.js`, `music.js`, `bake.js` oder `beds.js` laufen lassen; `tests/music_check.mjs` prüft es.
