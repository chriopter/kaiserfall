# The asset folder

Everything here is generated; nothing is drawn by hand or taken from elsewhere. Rebuild with
`python3 tools/build_assets.py` (the textures) and `python3 tools/build_identity.py` (icons, logo, pictures).

| File | What it is for | Made by |
|---|---|---|
| `units.png` | the eight surfaces the models wear (plate, cloth, masonry, track, planks, roof, skin, leaves) | build_assets |
| `fx.png` | the effect sprites: fire and smoke flip-books, single sprites, cloud puffs | build_assets |
| `shadow.png` | the soft blob under a figure (plain quality) | build_assets |
| `stone.png`, `parchment.png` | the panels' stone and the paper (theme.css) | build_assets |
| `cursor.png`, `cursor-attack.png`, `cursor-move.png` | the pointers (CSS cursor images, hotspot 2 2) | build_assets, build_identity |
| `icons/<name>.svg`, `icons.svg`, `icons.json` | the icon set: single files, the sprite (`<use href="/assets/icons.svg#name">`), the list of names | build_identity |
| `logo/emblem.svg` | the emblem in use (direction b: shield and wall), full colour on a stone tile | build_identity |
| `logo/emblem-a.svg`, `-b.svg`, `-c.svg` | the three directions: star fort, shield and wall, tower with banner | build_identity |
| `logo/emblem-gold.svg`, `-light.svg`, `-dark.svg` | the emblem without a tile: chiselled gold, one colour light, one colour dark | build_identity |
| `favicon.svg`, `favicon-16/32/48/180/192/512.png` | the page icons (180: Apple touch, 192/512: Android) | build_identity |
| `social.jpg` | the preview picture for links (1200 x 630): the title page's scene with the name | a picture of the start page |
| `keycap.svg` | a blank key cap | build_identity |
| `empty-rooms.svg`, `empty-tickets.svg`, `empty-training.svg`, `loading.svg` | pictures for empty states and waiting | build_identity |

Icon names: see `icons.json`.

## Fonts (`fonts/`)

Fetched by `tools/build_fonts.sh` from the Google Fonts repository on GitHub (`https://github.com/google/fonts`, directory
`ofl/<family>`), cut to Latin with the German letters, stored as WOFF2. All are under the SIL Open Font License 1.1; each
family's licence text lies beside it (`<Family>-OFL.txt`). Nothing is loaded from another server.

| Files | Family | Designer / foundry | Source | Used for |
|---|---|---|---|---|
| `Marcellus-400.woff2` | Marcellus | Astigmatic | `ofl/marcellus` | headings, the brand, big numbers |
| `Barlow-400/600.woff2` | Barlow | Jeremy Tribby | `ofl/barlow` | all text, tables, buttons |

