// map_pictures.cjs -- photographs every map on the game's own board (tools/map_pictures.sh runs it in its container)
//   /site answers the page's requests; what does not belong to the board (menu, film, sound, cards) stays away
const fs = require('fs'), { chromium } = require('/tmp/node_modules/playwright-core');
const TYPE = { js: 'text/javascript', css: 'text/css', html: 'text/html', json: 'application/json', svg: 'image/svg+xml', wasm: 'application/wasm', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2' };
const AWAY = /^\/(site\/(menu|recorder)|story\/story|sfx\/sfx|cards)\.js$/, HOST = 'http://localhost';
const SIZES = [['', 2600, 420e3], ['-klein', 1200, 130e3]];      // of the one photograph: name, width, the most bytes
// So much sea and country lies around the lands that a place of any shape, from a tall poster to a flat strip, can show all of them
const WIDEST = 3.3, TALLEST = .95, AIR = 1.1, AREA = 2600*1500;
const SEED = 7, NOON = .38;
/** in the page: where the lands lie in the window, in its pixels */
function lands() {
  const { G, state } = bollwerk, camera = window.boardCamera, full = [innerWidth, innerHeight], x = [], y = [];
  camera.clearViewOffset(); camera.updateMatrixWorld();
  for (const t of state.terr) for (const [c, r] of t.cells) {
    const at = G.cellPos(c, r), v = camera.position.clone().set(at.x, 0, at.z).project(camera);
    x.push((v.x + 1) / 2 * full[0]); y.push((1 - v.y) / 2 * full[1]);
  }
  return { left: Math.min(...x), right: Math.max(...x), top: Math.min(...y), bottom: Math.max(...y), full };
}
/** in the page: the lands in the middle of the picture, the room around them as wide as asked for. -> where they lie in it: [x, y, w, h], each a share of the picture */
function frameLand([l, WIDEST, TALLEST, AIR]) {
  const wide = l.right - l.left, high = l.bottom - l.top, shape = l.full[0] / l.full[1];
  const w = Math.max(wide * AIR, high * AIR * WIDEST, Math.max(high * AIR, wide * AIR / TALLEST) * shape), h = w / shape, x = (l.left + l.right - w) / 2, y = (l.top + l.bottom - h) / 2;
  window.boardCamera.setViewOffset(...l.full, x, y, w, h);
  return [(l.left - x) / w, (l.top - y) / h, wide / w, high / h].map(n => Number(n.toFixed(4)));
}
(async () => {
  const list = JSON.parse(/\[[\s\S]*\]/.exec(fs.readFileSync('/site/maps/list.js', 'utf8'))[0]), wanted = process.argv.slice(2);
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  for (const map of list.filter(m => !wanted.length || wanted.includes(m.id))) {
    const context = await browser.newContext({ viewport: { width: 1600, height: 720 }, reducedMotion: 'reduce' }), page = await context.newPage();
    page.setDefaultTimeout(150000); await context.addInitScript(() => localStorage.setItem('bollwerk.set', '{"view":"tilt"}'));      // seen aslant, whatever a game begins with
    page.on('pageerror', e => console.log(map.id, String(e).slice(0, 300)));
    await page.route('**/*', r => {
      const path = decodeURIComponent(new URL(r.request().url()).pathname), file = '/site' + path;
      if (AWAY.test(path)) return r.fulfill({ contentType: TYPE.js, body: '' });
      if (path.startsWith('/api/') || !fs.existsSync(file) || !fs.statSync(file).isFile()) return r.fulfill({ status: 404, json: {} });
      return r.fulfill({ contentType: TYPE[path.split('.').pop()] || 'application/octet-stream', body: path === '/view.js' ? fs.readFileSync(file, 'utf8') + '\n;window.boardCamera = camera; window.bareBoard = () => { camera.layers.disable(1); board.army.group.visible = false; shadowDirty = true; };' : fs.readFileSync(file) });      // (the board's camera, for frameLand)
    });
    // the war's own start, or a deal on the world map; every seat a person's: nobody moves before the picture is taken
    await page.goto(`${HOST}/spiel.html?map=${map.id}&mode=${map.sides ? 'scenario' : 'random'}&humans=6&seed=${SEED}&gov=0`);
    await page.waitForFunction(() => window.boardCamera && window.bollwerk?.setDay && window.bollwerk.camera?.dist, null, { polling: 500 });
    await page.addStyleTag({ content: 'body>*:not(#board){display:none!important}' });
    await page.evaluate(() => bareBoard());                             // lands, borders and colours: no armies, no numbers
    await page.evaluate(day => { bollwerk.setDay(day); dispatchEvent(new Event('resize')); }, NOON);
    await page.waitForTimeout(3000);                                    // the sea and the coasts are painted bit by bit: a picture taken before shows them in blocks
    const dark = await context.newPage();                               // an empty page turns the photograph into WebP
    const first = await page.evaluate(lands), w0 = first.right - first.left, h0 = first.bottom - first.top;
    const shape = Math.max(w0, h0 * WIDEST) / Math.max(h0, w0 / TALLEST);                            // the picture's own, as the map needs it
    await page.setViewportSize({ width: Math.round(Math.sqrt(AREA * shape)), height: Math.round(Math.sqrt(AREA / shape)) }); await page.waitForTimeout(1500);
    const land = await page.evaluate(frameLand, [await page.evaluate(lands), WIDEST, TALLEST, AIR]);
    fs.writeFileSync(`/out/${map.id}.json`, JSON.stringify([...land, Number((page.viewportSize().width / page.viewportSize().height).toFixed(4))]));
    const from = await page.evaluate(() => bollwerk.perf.frames);
    await page.waitForFunction(n => bollwerk.perf.frames > n + 6, from, { polling: 500 });               // the view settles, the plants and flags stand
    const shot = await page.screenshot({ timeout: 150000 });
    for (const [name, width, most] of SIZES) {
      const [data, quality] = await dark.evaluate(async ([png, width, most]) => {
        const image = await createImageBitmap(await (await fetch(png)).blob(), { resizeWidth: width, resizeQuality: 'high' });
        const canvas = new OffscreenCanvas(image.width, image.height); canvas.getContext('2d').drawImage(image, 0, 0);
        let blob, q = .86;
        do blob = await canvas.convertToBlob({ type: 'image/webp', quality: q }); while (blob.size > most && (q -= .04) > .4);
        return [btoa(Array.from(new Uint8Array(await blob.arrayBuffer()), c => String.fromCharCode(c)).join('')), q];
      }, ['data:image/png;base64,' + shot.toString('base64'), width, most]);
      const bytes = Buffer.from(data, 'base64'); fs.writeFileSync(`/out/${map.id}${name}.webp`, bytes);
      console.log(`${map.id}${name}.webp  ${width} px  ${Math.round(bytes.length / 1000)} KB  (${quality.toFixed(2)})`);
    }
    await context.close();
  }
  await browser.close();
})().catch(e => { console.error(String(e).slice(0, 900)); process.exit(1); });
