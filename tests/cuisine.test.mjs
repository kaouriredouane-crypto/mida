import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, open, rule } from './helpers.mjs';

let srv, browser;
before(async () => { srv = await serve(); browser = await launch(); });
after(async () => { await browser.close(); srv.close(); });
const profile = { sex: 'm', birth: 1990, height: 178, weight: 82, activity: 'light', sessions: 3, goal: 'recomp' };
const key = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const done = async o => { assert.deepEqual(o.errors, []); await o.ctx.close(); };
const pause = p => p.waitForTimeout(400);
const kcal = p => p.evaluate(() => parseInt([...document.querySelectorAll('.sheet .fact .kc b')].pop().textContent.replace(/\D/g, ''), 10));
const pick = async (page, q) => { await page.click('[data-a="add"][data-m="midi"]'); await page.fill('.sheet [data-f="q"]', q); await page.click('.sheet .res [data-a="food"]'); };

test('huile et pain : réglés dans la fiche, notés dans le journal, gardés à la modification', async () => {
  const o = await open(browser, srv.url, { state: { profile } }), { page } = o;
  await pick(page, 'tajine poulet legumes');
  const n = await kcal(page); await page.click('[data-a="lv"][data-v="fort"]'); const f = await kcal(page); await page.click('[data-a="lv"][data-v="peu"]'); const p = await kcal(page);
  assert.ok(p < n - 25 && f > n + 30, `${p} < ${n} < ${f}`);
  await page.click('[data-a="bread"][data-v="0.5"]'); await page.click('.sheet >> nth=-1 >> [data-a="ok"]'); await pause(page); await page.click('.sheet .x'); await pause(page);
  const items = await page.evaluate(k => S.days[k].items, key());
  assert.equal(items.length, 2); assert.equal(items[0].h, 'peu'); assert.equal(items[1].q, 120); assert.equal(items[1].ref, 'd-khobz');
  assert.match(await page.textContent('.row >> nth=0'), /peu d'huile/);
  await page.click('.row >> nth=0'); assert.equal(await page.locator('[data-a="lv"].on').getAttribute('data-v'), 'peu'); assert.equal(await kcal(page), p);
  await done(o);
});

test('habitudes du profil : appliquées aux plats, au thé et au pain', async () => {
  const o = await open(browser, srv.url, { state: { profile } }), { page } = o;
  const read = () => page.evaluate(() => ['d-tajine-poulet-legumes', 'd-the-menthe', 'd-msemen'].map(i => Cat.tune(Cat.get(i), habits()).kcal));
  const a = await read(); await page.click('.tab[data-tab="profil"]');
  await page.click('[data-k="oil"][data-v="fort"]'); await page.click('[data-k="sugar"][data-v="sans"]'); await page.click('[data-k="bread"][data-v="d-khobz-orge"]');
  await rule(page, '[data-f="khobz"]', '20'); assert.equal(await page.evaluate(() => S.settings.khobz), 60, 'borne basse'); await rule(page, '[data-f="khobz"]', '300');
  const b = await read(); assert.ok(b[0] > a[0] && b[1] <= 5.1 && b[2] === a[2], JSON.stringify([a, b]));
  await pause(page); await page.reload(); await page.waitForSelector('body.ready'); await page.click('.tab[data-tab="journal"]');
  await pick(page, 'harira'); await page.click('[data-a="bread"][data-v="0.25"]'); await page.click('.sheet >> nth=-1 >> [data-a="ok"]'); await pause(page);
  const it = await page.evaluate(k => S.days[k].items, key()); assert.equal(it[0].h, 'fort'); assert.equal(it[1].ref, 'd-khobz-orge'); assert.equal(it[1].q, 75);
  await done(o);
});

test('recette personnelle : créée, notée, modifiée, supprimée sans toucher au journal', async () => {
  const o = await open(browser, srv.url, { state: { profile } }), { page } = o, last = '.sheet >> nth=-1 >> ';
  await page.click('.tab[data-tab="aliments"]'); await page.click('[data-a="filter"][data-k="mine"]'); await page.click('[data-a="new-recipe"]');
  await page.click(last + '[data-a="ok"]'); assert.match(await page.textContent('.err'), /nom/);
  await page.fill('[data-k="name"]', 'Poulet <i>riz'); await rule(page, '[data-k="servings"]', '2');
  const add = async (q, g) => { await page.click('[data-a="ing"]'); await page.fill(last + '[data-f="q"]', q); await page.click(last + '.res [data-a="food"] >> nth=0'); assert.equal(await page.inputValue(last + '[data-f="c"]'), '100'); await page.fill(last + '[data-f="c"]', g); assert.equal(await page.locator(last + '[data-a="meal"]').count(), 0); await page.click(last + '[data-a="ok"]'); await pause(page); };
  await add('riz blanc cuit', '400'); await add("huile d'olive", '20'); await page.click('[data-a="ing"]'); await page.fill(last + '[data-f="q"]', 'oignon'); assert.equal(await page.locator(last + '.res .row b').first().textContent(), 'Oignon cru'); await page.keyboard.press('Escape'); await pause(page); assert.equal(await page.locator('.pt').count(), 2);
  const per = await kcal(page); assert.ok(per > 300 && per < 420, per);
  await page.click(last + '[data-a="ok"]'); await pause(page); assert.match(await page.textContent('.res .row'), /Poulet <i>riz/);
  await page.click('.tab[data-tab="journal"]'); await pick(page, 'poulet <i>riz'); assert.equal(await kcal(page), per); await page.click(last + '[data-a="ok"]'); await pause(page); await page.click('.sheet .x'); await pause(page);
  await page.reload(); await page.waitForSelector('body.ready');
  await page.click('.tab[data-tab="aliments"]'); await page.click('[data-a="filter"][data-k="mine"]'); await page.click('.res .row'); await page.click('.recipe summary'); await page.click('[data-a="edit-r"]'); await pause(page);
  await rule(page, '.pt input >> nth=1', '60'); await page.click(last + '[data-a="ok"]'); await pause(page);
  assert.ok(await page.evaluate(() => Cat.mine[0].kcal * Cat.mine[0].weight / 200) > per + 150);
  await page.click('.res .row'); await page.click('.recipe summary'); await page.click('[data-a="edit-r"]'); await pause(page); await page.click(last + '[data-a="del"]'); await pause(page);
  assert.equal(await page.evaluate(() => S.recipes.length), 0); await page.click('[data-a="undo"]'); assert.equal(await page.evaluate(() => S.recipes.length + Cat.mine.length), 2);
  await page.evaluate(() => { S.recipes = []; applySettings(); }); await page.click('.tab[data-tab="journal"]');
  assert.equal(await page.evaluate(k => Math.round(S.days[k].items[0].kcal), key()), per);
  await page.click('.row'); await page.waitForSelector('.sheet'); await done(o);
});

test('adapter un plat, et recettes piégées écartées', async () => {
  const x = '<img src=x onerror="window.__x=1">';
  const o = await open(browser, srv.url, { state: { profile, days: { [key()]: { items: [{ n: 'a', kcal: 1, h: 'constructor', s: '__proto__' }] } }, settings: { oil: '__proto__', khobz: 1e9, bread: x }, recipes: [{ id: 'r-ok', name: x, parts: [['20019', 100], ['r-ok', 5], ['99999', 10], [x, 1], ['20019', -4]], servings: 0 }, { id: 'd-harira', name: 'vol', parts: [['20019', 1]] }, { id: 'r-vide', name: 'vide', parts: [] }, null] } }), { page } = o, last = '.sheet >> nth=-1 >> ';
  assert.deepEqual(await page.evaluate(() => [S.recipes.length, S.settings.oil, S.settings.khobz, S.settings.bread, Cat.get('d-harira').name, S.days[Object.keys(S.days)[0]].items[0].h ?? null]), [1, 'normal', 1000, 'd-khobz', 'Harira', null]);
  await page.click('.tab[data-tab="aliments"]'); await page.click('[data-a="filter"][data-k="mine"]'); assert.equal(await page.locator('.res img').count(), 0);
  await page.click('[data-a="filter"][data-k="med"]'); assert.match(await page.textContent('.res'), /Houmous/);
  await page.fill('[data-f="q"]', 'zaalouk'); assert.match(await page.textContent('.res h3'), /Rien dans ce filtre/); await page.click('.res .row'); const k = await kcal(page); await page.click('.recipe summary'); await page.click('[data-a="adapt"]'); await pause(page);
  assert.ok(Math.abs(await kcal(page) - k) < k * .25); await page.click(last + '[data-a="ok"]'); await pause(page);
  assert.equal(await page.evaluate(() => S.recipes[0].name), 'Zaalouk, ma recette'); assert.equal(await page.evaluate(() => window.__x), undefined);
  await done(o);
});

test('après la saisie d\'un poids, le premier appui sur le bouton compte', async () => {
  const o = await open(browser, srv.url, { state: { profile } }), { page } = o;
  await pick(page, 'riz blanc cuit'); const ok = page.locator('.sheet >> nth=-1 >> [data-a="ok"]');
  await ok.evaluate(b => { window.label = b.firstChild; });
  await page.fill('.sheet >> nth=-1 >> [data-f="c"]', '2'); await page.locator('.sheet >> nth=-1 >> [data-f="c"]').blur();
  assert.ok(await ok.evaluate(b => b.firstChild === window.label), 'le texte du bouton n\'est pas réécrit');
  await page.fill('.sheet >> nth=-1 >> [data-f="c"]', '3'); await ok.click(); await pause(page);
  assert.equal(await page.evaluate(k => S.days[k].items[0].c, key()), 3); await done(o);
});

test('compléments : whey et créatine trouvées, notées en doses, sans fausser les calories', async () => {
  const o = await open(browser, srv.url, { state: { profile: { sex: 'm', birth: 1990, height: 178, weight: 82, activity: 'light', sessions: 3, goal: 'recomp' } } }), p = o.page;
  assert.deepEqual(await p.evaluate(() => ['whey isolate stevia', 'whey', 'protéine poudre', 'creatine', 'créatine monohydrate nature'].map(q => Cat.search(q)[0].id)), ['s-whey-iso', 's-whey-iso', 's-whey-iso', 's-creatine', 's-creatine']);
  await p.click('.tab[data-tab="aliments"]'); await p.click('[data-k="g11"]'); assert.equal(await p.locator('.res .row').count(), 4); assert.equal(await p.evaluate(() => Cat.search('krc')[0].id), 's-whey-krc');
  for (const id of ['s-whey-iso', 's-creatine']) { await p.click(`.res [data-id="${id}"]`); await p.click('.sheet >> nth=-1 >> [data-a="ok"]'); await p.waitForFunction(() => !document.querySelector('.sheet')); }
  await p.evaluate(() => flush()); await p.reload(); await p.waitForSelector('body.ready');
  assert.deepEqual(await p.evaluate(() => S.days[today()].items.map(x => [x.ref, x.q, Math.round(x.kcal), Math.round(x.p)])), [['s-whey-iso', 30, 113, 25], ['s-creatine', 3, 0, 0]]);
  assert.deepEqual(o.errors, []); await o.ctx.close();
});
