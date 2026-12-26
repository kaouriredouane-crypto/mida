import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { serve, launch, open, rule } from './helpers.mjs';

let srv, browser;
before(async () => { srv = await serve(); browser = await launch(); });
after(async () => { await browser.close(); srv.close(); });
const profile = { sex: 'm', birth: 1990, height: 178, weight: 82, activity: 'light', sessions: 3, goal: 'recomp' };
const key = (n = 0) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const done = async (o, extra = []) => { assert.deepEqual(o.errors.filter(e => !extra.some(r => r.test(e))), []); await o.ctx.close(); };
const star = page => page.getAttribute('.star', 'aria-label');

test('première ouverture : profil, objectif, puis repas noté et gardé après rechargement', async () => {
  const o = await open(browser, srv.url), { page } = o, out = [];
  page.on('request', r => { if (!r.url().startsWith(srv.url)) out.push(r.url()); });
  await page.click('[data-a="go-profile"]'); await page.click('[data-k="sex"][data-v="m"]');
  for (const [k, v] of [['birth', '1990'], ['height', '178'], ['weight', '82,5']]) await rule(page, `[data-k="${k}"]`, v);
  assert.match(await page.textContent('#goal'), /165 g de protéines/);
  await page.click('.tab[data-tab="journal"]');
  await page.click('[data-a="add"][data-m="midi"]'); await page.fill('.sheet [data-f="q"]', 'tajine kefta'); await page.click('.sheet .res [data-a="food"]');
  await page.click('.sheet .rg-b[data-d="1"]'); assert.equal(await page.inputValue('.sheet [data-f="c"]'), '1,25'); await page.click('.sheet .rg-b[data-d="1"]'); assert.equal(await page.inputValue('.sheet [data-f="c"]'), '1,5');
  await page.click('.sheet [data-a="ok"]'); await page.waitForTimeout(400); await page.click('.sheet .x');
  assert.match(await page.textContent('.row'), /Tajine de kefta aux œufs1,5 assiette · 450 g/);
  const before = await star(page); await page.waitForTimeout(400); await page.reload(); await page.waitForSelector('body.ready');
  assert.equal(await star(page), before); assert.match(before, /^7\d\d kcal sur/);
  assert.deepEqual(out, []); await done(o);
});

test('modifier, déplacer, retirer, annuler ; ajout rapide', async () => {
  const o = await open(browser, srv.url, { state: { profile } }), { page } = o;
  await page.click('[data-a="add"][data-m="matin"]'); await page.click('.sheet [data-a="quick"]');
  await page.click('.sheet >> nth=1 >> [data-a="ok"]'); assert.match(await page.textContent('.err'), /calories/);
  await page.fill('[data-k="n"]', 'Sandwich <b>'); await rule(page, '[data-k="kcal"]', '450'); await rule(page, '.form [data-k="p"]', '22,5');
  await page.click('.sheet >> nth=1 >> [data-a="ok"]'); await page.waitForTimeout(400);
  await page.fill('.sheet [data-f="q"]', 'oeuf dur'); await page.click('.sheet .res [data-a="food"]'); await page.click('.sheet [data-a="ok"]'); await page.waitForTimeout(400); await page.click('.sheet .x'); await page.waitForTimeout(400);
  assert.match(await star(page), /^524 kcal/);
  await page.click('.row:has-text("Œuf dur")'); await page.fill('.sheet [data-f="c"]', '2'); await page.click('.sheet [data-a="meal"][data-m="soir"]'); await page.click('.sheet [data-a="ok"]'); await page.waitForTimeout(400);
  assert.match(await star(page), /^597 kcal/); assert.equal(await page.locator('.meal >> nth=3 >> .row').count(), 1);
  await page.click('.row:has-text("Sandwich")'); await page.click('.sheet [data-a="del"]'); await page.waitForTimeout(400);
  assert.match(await star(page), /^147 kcal/); await page.click('[data-a="undo"]'); assert.match(await star(page), /^597 kcal/);
  await done(o);
});

test('jours : reprise de la veille, séance, semaine', async () => {
  const it = (m, n, kcal) => ({ id: m + n, m, ref: '22010', n, q: 55, u: 'œuf', c: 1, kcal, p: 7, g: 0, l: 5, f: 0 });
  const o = await open(browser, srv.url, { state: { profile, days: { [key(-1)]: { items: [it('matin', 'Œuf dur', 74), it('soir', 'Harira', 200)] } } } }), { page } = o;
  await page.click('[data-a="same"][data-m="matin"]'); assert.match(await star(page), /^74 kcal/);
  const goal = async () => +(await star(page)).split('sur')[1].replace(/\D/g, ''), g = await goal();
  await page.click('[data-a="train"]'); assert.equal(await goal(), g + 160);
  await page.click(`[data-a="day"][data-d="${key(-7)}"]`); assert.match(await star(page), /^0 kcal/);
  await page.click('[data-d="now"]'); assert.match(await star(page), /^74 kcal/);
  assert.equal(await page.evaluate(k => S.days[k].items.length, key(-1)), 2);
  await done(o);
});

test('données piégées : nettoyées et jamais exécutées', async () => {
  const x = '<img src=x onerror="window.__x=1">';
  const o = await open(browser, srv.url, { state: { profile: { ...profile, goal: x, weight: 'NaN' }, favs: [x, 'd-harira', '__proto__'], days: { [key()]: { items: [{ id: x, m: x, ref: x, n: x, kcal: 100, u: x, c: 1, q: 50 }, { n: 'sans calories' }, null] }, [x]: { items: [] }, '__proto__': { items: [] } } } }), { page } = o;
  assert.match(await page.textContent('.row b'), /<img/); assert.equal(await page.locator('#view img').count(), 0);
  await page.click('.row'); await page.waitForSelector('.sheet'); await page.keyboard.press('Escape');
  await page.click('.tab[data-tab="aliments"]'); await page.fill('[data-f="q"]', x); await page.click('.tab[data-tab="profil"]');
  assert.equal(await page.evaluate(() => window.__x), undefined); assert.equal(await page.evaluate(() => S.profile.goal), 'recomp');
  await done(o);
});

test('sauvegarde : exportée, effacée, importée ; un autre fichier est refusé', async () => {
  const o = await open(browser, srv.url, { init: () => { Object.defineProperty(navigator, 'canShare', { value: undefined }); }, state: { profile, days: { [key()]: { train: true, items: [{ id: 'a', m: 'midi', ref: null, n: 'Plat', kcal: 640, p: 40 }] } } } }), { page } = o;
  await page.click('.tab[data-tab="profil"]');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-a="export"]')]);
  const text = readFileSync(await dl.path(), 'utf8'); assert.match(dl.suggestedFilename(), /^mida-sauvegarde-20/);
  await page.click('[data-a="reset"]'); await page.click('[data-a="cf-ok"]'); await page.waitForTimeout(400); assert.equal(await page.evaluate(() => Object.keys(S.days).length), 0);
  const put = b => page.setInputFiles('#imp', { name: 's.json', mimeType: 'application/json', buffer: Buffer.from(b) });
  await put('{"workouts":[]}'); await page.waitForSelector('#toast:has-text("pas une sauvegarde")');
  await put(text); await page.click('[data-a="cf-ok"]'); await page.waitForTimeout(400);
  await page.click('.tab[data-tab="journal"]'); assert.match(await star(page), /^640 kcal/);
  await done(o);
});

test('favoris, recette du plat, et boutons assez grands', async () => {
  const o = await open(browser, srv.url, { state: { profile } }), { page } = o;
  await page.click('.tab[data-tab="aliments"]'); await page.fill('[data-f="q"]', 'harira'); await page.click('.res [data-a="food"]');
  await page.click('.fav'); await page.click('.recipe summary'); assert.ok(await page.locator('.recipe li').count() > 8);
  const small = () => page.evaluate(() => [...document.querySelectorAll('button, summary')].filter(b => { const r = b.getBoundingClientRect(); return r.width && r.height < 43.5; }).map(b => b.outerHTML.slice(0, 80)));
  assert.deepEqual(await small(), []); await page.click('.sheet .x'); await page.waitForTimeout(400);
  await page.fill('[data-f="q"]', ''); await page.click('[data-a="filter"][data-k="favoris"]'); assert.match(await page.textContent('.res'), /Harira/);
  for (const t of ['journal', 'menus', 'suivi', 'profil', 'aliments']) { await page.click(`.tab[data-tab="${t}"]`); assert.deepEqual(await small(), [], t); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), t); }
  await done(o);
});

/* iOS 26 : la hauteur reste celle laissée par le clavier. On l'imite en réduisant la fenêtre sans champ actif. */
const installed = `Object.defineProperty(navigator, 'standalone', { get: () => true });`;
const bottomOf = (page, q) => page.evaluate(q => Math.round(document.querySelector(q).getBoundingClientRect().bottom), q);
const backAt = (page, h) => page.waitForFunction(h => Math.round(document.querySelector('#tabbar').getBoundingClientRect().bottom) === h, h);
const vtall = page => page.evaluate(() => document.documentElement.style.getPropertyValue('--vtall'));

test('hauteur d\'écran bloquée après le clavier : la barre du bas revient à sa place', async () => {
  const o = await open(browser, srv.url, { state: { profile }, init: installed }), { page } = o, { width, height: H } = page.viewportSize();
  await page.click('.tab[data-tab="profil"]'); assert.equal(await bottomOf(page, '#tabbar'), H); await page.evaluate(() => scrollTo(0, 120)); await page.waitForTimeout(300);
  await page.setViewportSize({ width, height: H - 250 }); await backAt(page, H); assert.equal(await page.evaluate(() => scrollY), 120, 'la page ne bouge pas');
  await page.evaluate(() => { openSheet('x', { title: 'Essai', full: true }); }); await page.waitForTimeout(600); assert.equal(await bottomOf(page, '.sheet'), H); assert.ok(await page.evaluate(() => document.querySelector('.sheet').getBoundingClientRect().top) < 80);
  await page.evaluate(() => { closeSheet(); toast('Essai'); }); await page.waitForTimeout(450); assert.ok(await bottomOf(page, '#toast') > H - 120);
  // jamais sous l'écran, même si le décalage n'est pas encore retiré
  await page.setViewportSize({ width, height: H }); await page.evaluate(h => document.documentElement.style.setProperty('--vtall', h + 'px'), H); assert.equal(await bottomOf(page, '#tabbar'), H);
  await page.waitForTimeout(500); assert.equal(await bottomOf(page, '#tabbar'), H); await done(o);
});

test('hauteur d\'écran : rien ne bouge pendant la saisie, ni dans le navigateur', async () => {
  for (const init of [installed, undefined]) {
    const o = await open(browser, srv.url, { state: { profile }, init }), { page } = o, { width, height: H } = page.viewportSize();
    await page.click('.tab[data-tab="aliments"]'); if (init) await page.focus('[data-f="q"]');
    await page.setViewportSize({ width, height: H - 250 }); await page.waitForTimeout(1800); assert.equal(await vtall(page), '');
    if (init) { assert.equal(await page.evaluate(() => document.activeElement.dataset.f), 'q'); await page.evaluate(() => document.activeElement.blur()); await backAt(page, H); }
    await done(o);
  }
});

test('hauteur d\'écran : nombre tapé sur une règle, le champ garde sa valeur et la barre revient', async () => {
  const o = await open(browser, srv.url, { state: { profile }, init: installed }), { page } = o, { width, height: H } = page.viewportSize();
  await page.click('.tab[data-tab="profil"]'); await page.click('[data-k="height"]'); await page.fill('.sheet .rg-in', '181'); await page.setViewportSize({ width, height: H - 250 });
  await page.click('.sheet [data-a="n-ok"]'); await backAt(page, H); assert.equal(await page.evaluate(() => S.profile.height), 181); await done(o);
});
