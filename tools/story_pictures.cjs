// story_pictures.cjs -- paintings for the films of the fictional maps, out of the game's own board: no camera was there, and
// nobody else's picture is used. tools/story_pictures.sh runs it in its container, then paints over the photographs.
//   content/scenarios/<id>/shots.json {sides: {key: colour}, shots: {<name>: shot}}, places in the units of its drawing.json
//   shot: {at: [x, y], dist, tilt (from the vertical), turn, fov, hour, size (of the figures), hold: {side: [lands] | 'all'},
//          (a side whose name begins with _ is no side but the colour of the land: no forts, no men)  smoke: [[x, y, size], …]
//          marches: [[side, 'army' | 'sea' | 'flight', [[x, y], …], span]], fights: [{at, from, a, d, force, garrison, sea}], run: seconds before the picture}
const fs = require('fs'), { chromium } = require('/tmp/node_modules/playwright-core');
const TYPE = { js: 'text/javascript', json: 'application/json', png: 'image/png', webp: 'image/webp' }, SIZE = { width: 1400, height: 900 }, FINE = 2;      // the photograph is so many times as large as the painting (tools/story_paint.py makes it small again): the men keep their faces
(async () => {
  const all = Object.fromEntries(fs.readdirSync('/content/scenarios').filter(id => fs.existsSync(`/content/scenarios/${id}/shots.json`)).map(id => [id, JSON.parse(fs.readFileSync(`/content/scenarios/${id}/shots.json`, 'utf8'))])), wanted = process.argv.slice(2);
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  for (const [id, { sides, shots }] of Object.entries(all)) {
    const names = Object.keys(shots).filter(n => !wanted.length || wanted.includes(id) || wanted.includes(`${id}/${n}`)); if (!names.length) continue;
    for (const name of names) {
      const page = await browser.newPage({ viewport: SIZE }); page.setDefaultTimeout(170000); page.on('pageerror', e => console.log(id, name, String(e).slice(0, 300)));
      // a graphics card, as far as the page can tell: always the detailed models
      await page.addInitScript(() => { const get = WebGL2RenderingContext.prototype.getParameter; WebGL2RenderingContext.prototype.getParameter = function (k) { return k === 37446 ? 'Painter' : get.call(this, k); }; });
      await page.route('**/*', r => {
        const path = new URL(r.request().url()).pathname, file = '/site' + path;
        if (path === '/') return r.fulfill({ contentType: 'text/html', body: '<body style="margin:0;background:#000"><canvas id="c" style="width:100vw;height:100vh"></canvas></body>' });
        return fs.existsSync(file) ? r.fulfill({ contentType: TYPE[path.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(file) }) : r.fulfill({ status: 404, body: '' });
      });
      await page.goto('http://localhost/');
      const png = await page.evaluate(async ([id, sides, shot, w, h, fine]) => {
        let n = 1914; Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647;                         // the same picture every time
        const { MAP } = await import(`/maps/${id}.js`), { Board } = await import('/story/board.js'), SQ3 = Math.sqrt(3);
        const deg = ([x, y]) => [MAP.lon0 + (x / SQ3 + 0.5) * MAP.lonStep, MAP.latTop - (y / 1.5 + 0.5) * MAP.latStep], direction = { size: shot.size || 1, sides, scenes: [], open: Object.keys(sides).filter(k => k[0] === '_') };
        const b = await Board.open(document.getElementById('c'), { map: MAP, direction }); b.setLevel(0); b.resize(w, h); b.renderer.setPixelRatio(fine); b.renderer.setSize(w, h, false); b.scale.value *= fine;
        const end = b.crowd.end; b.crowd.end = function () { end.call(this, true); }; b.battles._lod = function () { this.fine.visible = true; this.plain.visible = false; };                 // at any distance if (shot.air === false) b.ambient.sky.visible = false;
        const own = {}; for (const [side, list] of Object.entries(shot.hold || {})) (list === 'all' ? MAP.terr.map((_, i) => i) : list.map(x => MAP.terr.findIndex(t => t.name === x))).forEach(i => { own[i] = side; });
        b.hold(own, true); b.daytime(shot.hour ?? 0.38);
        const view = { x: shot.at[0], z: shot.at[1], dist: shot.dist, tilt: shot.tilt ?? 1, turn: shot.turn || 0, fov: shot.fov || 38, shift: shot.shift || 0 }; b.draw(0, view);
        for (const [side, kind, pts, span = 5, who] of shot.marches || []) b.march({ side, kind, pts: pts.map(deg), span, who }).band.m.visible = false;
        for (const f of shot.fights || []) b.fight({ ...f, at: deg(f.at), from: deg(f.from) });
        for (let t = 0; t < (shot.run ?? 4); t += 0.1) {
          b.run(0.1); b.ambient.tick(0.1, t);
          for (const [x, z, s] of shot.smoke || []) b.fx.spawn(x + Math.random() * s * 0.3, b.height(x, z) + 0.6, z, (0.5 + Math.random() * 0.9) * s, (0.7 + Math.random() * 0.7) * s, (Math.random() - 0.6) * 0.7 * s, 7, 1.3 * s, 5.5 * s, [0.09, 0.05, 0.045], [0.16, 0.15, 0.16], 0.5, 0, 0, 0.12, 22);
        }
        await new Promise(r => setTimeout(r, 2500)); b.shadowKey = ''; b.draw(0.016, view); b.shadowKey = ''; b.shadowAt = 0; b.draw(0.016, view);
        return document.getElementById('c').toDataURL('image/png');
      }, [id, sides, shots[name], SIZE.width, SIZE.height, FINE]);
      fs.writeFileSync(`/out/${id}-${name}.png`, Buffer.from(png.split(',')[1], 'base64')); console.log(`${id}/${name}`); await page.close();
    }
  }
  await browser.close();
})().catch(e => { console.error(String(e).slice(0, 900)); process.exit(1); });
