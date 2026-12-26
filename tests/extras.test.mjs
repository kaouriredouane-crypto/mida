import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { serve, launch, open, BROWSER, rule } from './helpers.mjs';

const window = {}, ctx = vm.createContext({ window });
for (const f of ['foods.js', 'dishes.js', 'calc.js', 'catalog.js', 'planner.js', 'barcode.js']) vm.runInContext(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), ctx);
const { MidaPlanner: P, MidaCalc: C, MidaCatalog: Cat, MidaBarcode: B } = window;
const profile = { sex: 'm', birth: 1990, height: 178, weight: 82, activity: 'light', sessions: 3, goal: 'recomp' }, NOW = new Date(2027, 1, 8, 12);
const rand = seed => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const CODE = '3017620422003';

test('menus de Ramadan : shour, ftour, dîner à l\'objectif, restes, couscous, semaine mixte', () => {
  for (let k = 1; k <= 12; k++) {
    const first = k % 3 ? 0 : 3, o = { target: i => C.target({ ...profile, ...(k % 4 ? {} : { sex: 'f', weight: 60, goal: 'cut' }) }, i % 2 === 0, NOW), train: [0, 2, 4], cooks: 4, friday: true, bread: 'd-khobz', khobz: 240, h: 'normal', s: 'normal', no: [], favs: [], recent: [], from: 0, fast: i => i >= first };
    const w = P.week(o, rand(k));
    w.forEach((d, i) => {
      const T = o.target(i), v = P.total(P.MEALS.flatMap(m => d.meals[m] ? d.meals[m].items : []), o); assert.ok(Math.abs(v.kcal / T.kcal - 1) < .08, `${k}/${i} ${v.kcal} ${T.kcal}`); assert.ok(v.p > T.p * .8, `${k}/${i} ${v.p} ${T.p}`);
      assert.equal(!!d.fast, i >= first); assert.equal(!d.meals.midi, i >= first);
      if (d.fast) { assert.match(d.meals.gouter.t, /^f-/); assert.ok(d.meals.gouter.items.some(x => x.ref === '13011'), 'dattes'); assert.ok(!d.meals.matin.items.some(x => x.ref === '12066' || x.ref === 'd-the-menthe')); assert.notEqual(P.title('gouter', d.meals.gouter.t), 'Repas'); }
      for (const e of Object.values(d.meals)) if (e.left != null) assert.ok(i - e.left <= 1 && Object.values(w[e.left].meals).some(x => x.cook && x.t === e.t));
    });
    assert.match(w[4].meals.soir.t, /^d-couscous/);
    const alt = P.options(w[5], 'gouter', o.target(5), o, rand(k)); assert.ok(alt.length >= 5 && alt.every(x => /^f-/.test(x.t)));
  }
});

test('codes-barres : lus penchés, retournés ou bruités, clé contrôlée', () => {
  const draw = (code, { m = 3, ang = 0, noise = 0, con = 1 } = {}, r = rand(9)) => {
    const w = 640, h = 360, M = B.modules(code), g = new Uint8ClampedArray(w * h), c = Math.cos(ang), s = Math.sin(ang), W = 95 * m, H = 60 * m;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let k = 0; k < 6; k++) { const X = x - w / 2 + (k + .5) / 6 - .5, Y = y - h / 2, u = X * c + Y * s + W / 2, t = -X * s + Y * c + H / 2; v += u >= 0 && u < W && t >= 0 && t < H && M[Math.floor(u / m)] === '1' ? 0 : 1; } g[y * w + x] = 128 + (v / 6 - .5) * 200 * con + (r() - .5) * noise; }
    return g;
  };
  for (const o of [{}, { m: 1.5 }, { ang: .3 }, { ang: Math.PI / 2, m: 2.5 }, { ang: Math.PI }, { noise: 30, con: .5 }]) for (const c of [CODE, '6111245591063', '0012345678905']) assert.equal(B.decode(draw(c, o), 640, 360), c, JSON.stringify(o));
  assert.equal(B.decode(new Uint8ClampedArray(640 * 360).fill(200), 640, 360), null);
  assert.equal(B.clean('3 017620 422003'), CODE); assert.equal(B.clean('3017620422004'), null); assert.equal(B.clean('012345678905'), '0012345678905'); assert.equal(B.clean('96385074'), '96385074'); assert.equal(B.clean(''), null);
});

let srv, b; before(async () => { srv = await serve(); b = await launch(); }); after(async () => { await b.close(); srv.close(); });
/** Fait croire à l'app que nous sommes à cette date. */
const at = iso => `{ const D = Date, o = new D('${iso}').getTime() - D.now(); window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + o); } static now() { return D.now() + o; } }; }`;
const off = (o, reply) => { const urls = []; return o.page.route('https://world.openfoodfacts.org/**', r => { urls.push(r.request().url()); return reply ? r.fulfill({ status: reply.status || 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify(reply.body) }) : r.abort(); }).then(() => urls); };
const NUT = { status: 1, product: { product_name_fr: 'Pâte à tartiner', brands: 'Marque, Groupe', serving_quantity: '15', nutriments: { 'energy-kcal_100g': 539, proteins_100g: 6.3, carbohydrates_100g: 57.5, fat_100g: '30.9' } } };

test('Ramadan : proposé à l\'approche, dates réglables, jour sans jeûne, arrêt', async () => {
  const o = await open(b, srv.url, { state: { profile }, init: at('2027-02-02T10:00:00') }), p = o.page;
  await p.click('.ramq [data-a="ram-on"]'); assert.deepEqual(await p.evaluate(() => S.fasts), [{ from: '2027-02-08', days: 29 }]);
  await p.click('[data-a="ram-set"][data-v="1"]'); await p.click('[data-a="ram-set"][data-v="d30"]'); assert.deepEqual(await p.evaluate(() => S.fasts), [{ from: '2027-02-09', days: 30 }]);
  await p.click('.tab[data-tab="journal"]'); assert.equal(await p.locator('.meal').count(), 4); await o.ctx.close();
  const q = await open(b, srv.url, { state: { profile, fasts: [{ from: '2027-02-08', days: 30 }], days: { '2027-02-07': { train: false, items: [] } } }, init: at('2027-02-10T19:30:00') }), z = q.page;
  assert.deepEqual(await z.locator('.meal h2').allTextContents(), ['Shour', 'Ftour', 'Dîner']); assert.match(await z.textContent('.ramn'), /jour 3/);
  await z.click('.meal >> nth=1 >> [data-a="add"]'); await z.click('.sheet .res [data-a="food"] >> nth=0'); assert.match(await z.textContent('.sheet >> nth=-1 >> [data-a="ok"]'), /ftour/); await z.click('.sheet >> nth=-1 >> [data-a="ok"]'); await z.click('.sheet .x');
  assert.equal(await z.evaluate(() => S.days[today()].items[0].m), 'gouter');
  await z.click('[data-a="ram-day"]'); assert.equal(await z.locator('.meal').count(), 4); await z.click('[data-a="ram-day"]'); assert.equal(await z.locator('.meal').count(), 3);
  await z.click('.tab[data-tab="menus"]'); await z.click('[data-a="mn-make"]'); assert.deepEqual((await z.locator('.plan .when').allTextContents()).map(t => t.replace(/À cuisiner|Reste.*/, '')), ['Shour', 'Ftour', 'Dîner']);
  await z.click('[data-a="mn-log"] >> nth=0'); assert.match(await z.textContent('#toast'), /Shour noté/);
  await z.click('.tab[data-tab="profil"]'); await z.click('[data-a="ram-off"]'); assert.deepEqual(await z.evaluate(() => S.fasts), [{ from: '2027-02-08', days: 2 }]);
  await z.click('.tab[data-tab="menus"]'); await z.waitForSelector('.note [data-a="mn-make"]');
  assert.deepEqual([o.errors, q.errors], [[], []]); await q.ctx.close();
});

test('après minuit, le dîner se note sur la veille', async () => {
  const o = await open(b, srv.url, { state: { profile, fasts: [{ from: '2027-02-08', days: 30 }] }, init: at('2027-02-11T00:40:00') });
  await o.page.click('.wgh[data-d="2027-02-10"]'); assert.equal(await o.page.evaluate(() => day), '2027-02-10'); await o.ctx.close();
});

test('produit : code tapé, une seule requête, puis hors ligne, au journal et en recette', async () => {
  const o = await open(b, srv.url, { state: { profile } }), p = o.page, urls = await off(o, { body: NUT });
  await p.click('.meal >> nth=2 >> [data-a="add"]'); await p.click('.sheet [data-a="scan"]');
  const type = async c => { await p.fill('.sheet >> nth=-1 >> [data-k="code"]', c); await p.click('.sheet >> nth=-1 >> [data-a="go"]'); };
  await type('3017620422004'); assert.match(await p.textContent('.sheet >> nth=-1 >> .err'), /incomplet/); await type(CODE);
  await p.waitForSelector('.fact .kc'); await p.waitForFunction(() => /81/.test(document.querySelector('.fact .kc').textContent)); await p.click('.sheet >> nth=-1 >> [data-a="ok"]');
  assert.deepEqual(await p.evaluate(() => { const x = S.days[today()].items[0]; return [x.n, x.ref, x.m, x.q, Math.round(x.kcal)]; }), ['Pâte à tartiner, Marque', 'b-' + CODE, 'gouter', 15, 81]);
  assert.equal(urls.length, 1); assert.match(urls[0], new RegExp(`/product/${CODE}\\.json\\?fields=[a-z_,]+$`));
  await p.click('.sheet [data-a="scan"]'); await type(CODE); await p.waitForSelector('.sheet >> nth=-1 >> [data-a="label"]'); assert.equal(urls.length, 1, 'déjà connu : aucune requête');
  await p.click('.sheet >> nth=-1 >> [data-a="label"]'); await rule(p, '[data-k="kcal"]', '500'); await p.click('.sheet >> nth=-1 >> [data-a="ok"]'); assert.equal(await p.evaluate(() => S.products[0].kcal), 500);
  await p.evaluate(() => flush()); await p.reload(); await p.waitForSelector('body.ready'); assert.equal(await p.evaluate(() => Cat.search('tartiner')[0].id), 'b-' + CODE);
  assert.deepEqual(o.errors, []); await o.ctx.close();
});

test('produit inconnu, réseau absent, fiche piégée ou incomplète', async () => {
  const run = async reply => { const o = await open(b, srv.url, { state: { profile } }); await off(o, reply); await o.page.evaluate(c => { openCode(c, id => { window.got = id; }); }, CODE); return o; };
  let o = await run({ status: 404, body: { status: 0 } }); await o.page.waitForSelector('.sheet .form'); assert.match(await o.page.textContent('.sheet .muted'), /pas dans la base/);
  await o.page.fill('[data-k="name"]', 'Biscuits'); await o.page.click('[data-a="ok"]'); assert.match(await o.page.textContent('.err'), /calories/); await rule(o.page, '[data-k="kcal"]', '450'); await rule(o.page, '[data-k="g"]', '60'); await rule(o.page, '[data-k="p"]', '50'); await o.page.click('[data-a="ok"]'); assert.match(await o.page.textContent('.err'), /100 g/);
  await rule(o.page, '[data-k="p"]', ''); await o.page.click('[data-a="ok"]'); assert.equal(await o.page.evaluate(() => S.products[0].p), null); assert.equal(await o.page.evaluate(() => window.got), 'b-' + CODE); await o.ctx.close();
  o = await run(null); await o.page.waitForSelector('.sheet .form'); assert.match(await o.page.textContent('.sheet .muted'), /Internet/); await o.ctx.close();
  o = await run({ body: { status: 1, product: { product_name: 'Sans calories', nutriments: {} } } }); await o.page.waitForSelector('.sheet .form'); assert.equal(await o.page.inputValue('[data-k="name"]'), 'Sans calories'); await o.ctx.close();
  const x = '<img src=x onerror=alert(1)>'; o = await run({ body: { status: 1, product: { product_name: x, brands: [x], serving_quantity: x, nutriments: { energy_100g: 1000, proteins_100g: 1e9, fat_100g: x } } } });
  await o.page.waitForFunction(() => window.got); assert.deepEqual(await o.page.evaluate(() => S.products[0]), { id: 'b-' + CODE, name: x, kcal: 239.01, p: null, g: null, l: null, f: null, srv: null });
  await o.page.evaluate(() => { foodSheet(window.got); setTab('aliments'); }); assert.equal(await o.page.locator('img').count(), 0); assert.deepEqual(o.errors, []); await o.ctx.close();
});

const paint = `(code => { const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const x = c.getContext('2d'); const draw = () => { x.fillStyle = '#eee'; x.fillRect(0, 0, 1280, 720); x.save(); x.translate(640, 360); x.rotate(.12); x.fillStyle = '#111'; [...window.MidaBarcode.modules(code)].forEach((m, i) => { if (m === '1') x.fillRect(-285 + i * 6, -130, 6, 260); }); x.restore(); }; draw(); return { c, draw }; })`;
test('photo d\'un code-barres', async () => {
  const o = await open(b, srv.url, { state: { profile } }), p = o.page; await off(o, { body: NUT });
  const png = await p.evaluate(`${paint}('${CODE}').c.toDataURL('image/png')`);
  await p.click('.tab[data-tab="aliments"]'); await p.click('[data-a="scan"]'); await p.waitForSelector('.cam.off');
  await p.setInputFiles('.pic input', { name: 'c.png', mimeType: 'image/png', buffer: Buffer.from(png.split(',')[1], 'base64') });
  await p.waitForSelector('.fact .kc'); assert.equal(await p.evaluate(() => S.products[0].id), 'b-' + CODE); await o.ctx.close();
});
// la vidéo tirée d'un dessin n'existe que dans Chromium sans écran
test('caméra : code lu en direct, caméra coupée à la fermeture', { skip: BROWSER !== 'chromium' }, async () => {
  const o = await open(b, srv.url, { state: { profile } }), p = o.page; await off(o, { body: NUT });
  await p.evaluate(`{ const cam = code => { const k = ${paint}(code); setInterval(k.draw, 50); window.st = k.c.captureStream(20); return st; }; Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => cam('${CODE}') } }); }`);
  await p.click('.tab[data-tab="aliments"]'); await p.click('[data-a="scan"]'); await p.waitForSelector('.fact .kc');
  assert.equal(await p.evaluate(() => st.getTracks()[0].readyState), 'ended'); assert.deepEqual(o.errors, []); await o.ctx.close();
});

test('données piégées : jours de jeûne et produits nettoyés', async () => {
  const x = '<img src=x>', o = await open(b, srv.url, { state: { profile, fasts: [{ from: x, days: 30 }, { from: '2026-02-18', days: 400 }, { from: '2026-02-18', days: 30 }, null], products: [{ id: x, name: 'a', kcal: 1 }, { id: 'b-12345678', name: x, kcal: 1e9 }, { id: 'b-12345678', name: 'Ok', kcal: 100, p: -4 }], meta: { hideRam: x } } });
  assert.deepEqual(await o.page.evaluate(() => [S.fasts, S.products, S.meta.hideRam]), [[{ from: '2026-02-18', days: 30 }], [{ id: 'b-12345678', name: 'Ok', kcal: 100, p: null, g: null, l: null, f: null, srv: null }], null]); await o.ctx.close();
});

test('champ en cours de saisie : ni une feuille déjà fermée ni la vibration de l\'iPhone ne lui prennent la main', async () => {
  const o = await open(b, srv.url, { state: { profile }, init: () => Object.defineProperty(Navigator.prototype, 'vibrate', { value: undefined }) }), p = o.page;
  const who = f => p.evaluate(async f => { const c = openSheet('<input id="champ">', { title: 'b' }).el.querySelector('#champ'); if (f === 'warn') { haptic('warn'); c.focus(); } else { c.focus(); haptic('light'); } const l = [document.activeElement === c]; await new Promise(r => setTimeout(r, 160)); return [...l, document.activeElement === c]; }, f);
  await p.evaluate(() => closeSheet(openSheet('<p>Recherche</p>', { title: 'a' })));
  for (const f of ['light', 'warn']) assert.deepEqual(await who(f), [true, true], f);
  // sans champ actif, l'interrupteur invisible ne garde pas la main
  assert.notEqual(await p.evaluate(() => { document.activeElement.blur(); haptic('light'); return document.activeElement.type; }), 'checkbox');
  assert.deepEqual(o.errors, []); await o.ctx.close();
});
