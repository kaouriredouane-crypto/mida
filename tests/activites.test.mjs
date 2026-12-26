import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { serve, launch, open } from './helpers.mjs';

const window = {}, ctx = vm.createContext({ window, console });
for (const f of ['calc.js', 'track.js']) vm.runInContext(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), ctx);
const { MidaCalc: C, MidaTrack: T } = window, NOW = new Date(2026, 11, 26, 12);
const profile = { sex: 'm', birth: 1990, height: 178, weight: 80, activity: 'light', sessions: 3, goal: 'recomp' };
const near = (a, b, d, m) => assert.ok(Math.abs(a - b) <= d, `${m || ''} ${a} ≠ ${b}`);

test('calcul : dépense au-dessus du repos, une partie revient en glucides', () => {
  assert.equal(C.burn('foot', 0, 60, 80), 480); assert.equal(C.burn('marche', 0, 30, 80), 112); assert.equal(C.burn('constructor', 0, 60, 80), 0); assert.equal(C.burn('marche', 2, 60, 80), 0);
  for (const a of Object.values(C.ACTS)) for (let i = 1; i < a.lv.length; i++) assert.ok(a.lv[i][1] > a.lv[i - 1][1], a.name);
  const t = C.target(profile, false, NOW), u = C.target(profile, false, NOW, 0, 480); near(u.kcal - t.kcal, 240, 10); assert.equal(u.p, t.p); assert.equal(u.l, t.l); near((u.g - t.g) * 4, 240, 12);
  const keep = { ...profile, goal: 'keep' }; near(C.target(keep, false, NOW, 0, 480).kcal - C.target(keep, false, NOW).kcal, 384, 10);
  assert.equal(C.backShare({ ...profile, birth: 2010 }, NOW), .8, 'pas de déficit avant 18 ans');
});

test('bilan : une activité notée ne corrige pas les calories une seconde fois', () => {
  const D0 = T.dn('2026-06-01'), f = C.target(profile, false, NOW), run = noted => {
    const weights = {}, eaten = {}, act = n => n % 3 === 0 ? 900 : 0; let kg = 80;
    for (let n = 0; n <= 28; n++) { weights[T.key(D0 + n)] = { kg: Math.round(kg * 10) / 10 }; const e = f.kcal + act(n) * .5; if (n < 28) eaten[T.key(D0 + n)] = { kcal: e, meals: 3, target: e }; kg += (e - f.tdee - act(n)) / 7700; }
    return T.review({ weights, day: k => eaten[k], target: a => C.target(profile, false, NOW, a).kcal, tdee: f.tdee, adj: 0, pct: f.pct, checks: [], today: T.key(D0 + 28), first: T.key(D0), ...(noted ? { act: k => act(T.dn(k) - D0), back: .5 } : {}) });
  };
  const a = run(true), b = run(false); assert.ok(b.adj >= 100, `sans note, le bilan rattrape : ${b.adj}`); near(a.adj, 0, 40, 'notée'); near(a.act, 321, 15); near(a.rate, a.want, .12, 'rythme visé');
});

let srv, b; before(async () => { srv = await serve(); b = await launch(); }); after(async () => { await b.close(); srv.close(); });
const kcal = p => p.evaluate(() => targetOf(day).kcal), acts = p => p.evaluate(() => actsOf(day));
const pick = (p, a, v) => p.click(`.sheet [data-a="${a}"][data-v="${v}"]`);

test('écran : noter, corriger, supprimer, annuler, et retrouver après relance', async () => {
  const o = await open(b, srv.url, { state: { profile } }), p = o.page, t0 = await kcal(p);
  await p.click('[data-a="act"]'); assert.match(await p.textContent('#ac-res'), /560 kcal/); assert.equal(await p.locator('.sheet [data-a="ac-del"]').count(), 0);
  await pick(p, 'ac-lv', 0); await p.fill('#ac-min .rg-in', '90'); assert.match(await p.textContent('#ac-res'), /720 kcal.*360/); await p.click('.sheet [data-a="ac-ok"]');
  await p.waitForFunction(() => !document.querySelector('.sheet')); assert.match(await p.textContent('.act.on'), /Mini-foot · tranquille, 90 min/); near(await kcal(p) - t0, 360, 10);
  await p.click('[data-a="undo"]'); assert.equal((await acts(p)).length, 0); assert.equal(await kcal(p), t0);
  await p.click('[data-a="act"]'); await pick(p, 'ac-t', 'marche'); assert.equal(await p.locator('.sheet [data-a="ac-lv"]').count(), 2); await p.click('.sheet [data-a="ac-ok"]'); await p.waitForFunction(() => !document.querySelector('.sheet'));
  await p.click('.act.on'); await pick(p, 'ac-t', 'velo'); await p.fill('#ac-min .rg-in', '45'); await p.click('.sheet [data-a="ac-ok"]'); await p.waitForFunction(() => !document.querySelector('.sheet'));
  assert.deepEqual((await acts(p)).map(a => [a.t, a.lv, a.min, a.kcal]), [['velo', 1, 45, 420]]);
  // la suivante reprend la dernière notée
  await p.click('.act:not(.on)'); assert.equal(await p.getAttribute('.sheet .chip.on', 'data-v'), 'velo'); assert.equal(await p.inputValue('#ac-min .rg-in'), '45'); await p.click('.sheet .x'); await p.waitForFunction(() => !document.querySelector('.sheet'));
  await p.evaluate(() => flush()); await p.reload(); await p.waitForSelector('body.ready'); assert.equal((await acts(p))[0].kcal, 420);
  await p.click('.act.on'); await p.click('.sheet [data-a="ac-del"]'); assert.equal((await acts(p)).length, 0); assert.equal(await kcal(p), t0);
  assert.deepEqual(o.errors, []); await o.ctx.close();
});

test('écran : calories de la montre, autre activité, autre jour, sans profil', async () => {
  const o = await open(b, srv.url, { state: { profile } }), p = o.page;
  await p.click('[data-a="act"]'); await p.click('.sheet [data-a="ac-own"]'); assert.ok(await p.isHidden('#ac-min')); assert.equal(await p.inputValue('#ac-kcal .rg-in'), '560');
  await p.fill('#ac-kcal .rg-in', '610'); await p.click('.sheet [data-a="ac-ok"]'); await p.waitForFunction(() => !document.querySelector('.sheet'));
  await p.click('.act:not(.on)'); await pick(p, 'ac-t', 'autre'); assert.ok(await p.isHidden('.sheet [data-a="ac-own"]')); await p.fill('#ac-kcal .rg-in', '200'); await p.click('.sheet [data-a="ac-ok"]'); await p.waitForFunction(() => !document.querySelector('.sheet'));
  assert.deepEqual((await acts(p)).map(a => [a.t, a.min, a.kcal, a.own]), [['foot', null, 610, true], ['autre', null, 200, true]]); assert.match(await p.textContent('.act.on >> nth=1'), /Autre activité/);
  await p.click('.wk'); assert.equal(await p.locator('.act.on').count(), 0); await p.click('.train.act'); await pick(p, 'ac-t', 'course'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await p.click('.sheet .x'); await p.waitForFunction(() => !document.querySelector('.sheet'));
  assert.equal(await p.evaluate(() => actsOf(today()).length), 2); assert.deepEqual(o.errors, []); await o.ctx.close();
  const q = await open(b, srv.url); assert.equal(await q.page.locator('[data-a="act"]').count(), 0); await q.ctx.close();
});

test('données piégées : activités inconnues ou hors bornes écartées', async () => {
  const o = await open(b, srv.url, { state: { profile, days: { '2026-12-01': { acts: [{ id: 'a1', t: 'foot', lv: 1, min: 60, kcal: 500 }, { t: '__proto__', lv: 0, min: 60, kcal: 5 }, { t: 'foot', lv: 'x', min: 60, kcal: 1e9 }, { t: 'velo', lv: 0, min: -5, kcal: 100 }, { t: 'marche', lv: 9, min: 30, kcal: 90 }, '<img src=x>', { id: '<img src=x>', t: 'autre', kcal: 50 }] }, '2026-12-02': { acts: 'x' } } } });
  assert.deepEqual(await o.page.evaluate(() => actsOf('2026-12-01').map(a => [a.t, a.lv, a.min, a.kcal, a.own])), [['foot', 1, 60, 500, false], ['marche', 0, 30, 90, false], ['autre', 0, null, 50, true]]);
  assert.equal(await o.page.evaluate(() => S.days['2026-12-02']), undefined); await o.page.evaluate(() => { day = '2026-12-01'; render(); }); assert.equal(await o.page.locator('img').count(), 0); assert.equal(await o.page.locator('.act.on').count(), 3);
  assert.deepEqual(o.errors, []); await o.ctx.close();
});
