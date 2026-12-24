import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, open, rule } from './helpers.mjs';

let srv, b; before(async () => { srv = await serve(); b = await launch(); }); after(async () => { await b.close(); srv.close(); });
const profile = { sex: 'm', birth: 1990, height: 178, weight: 82, activity: 'light', sessions: 3, goal: 'recomp' }, T = '.sheet >> nth=-1 >> ';
const start = async state => { const o = await open(b, srv.url, { state: { profile, ...state } }); return [o, o.page]; };
const end = async o => { assert.deepEqual(o.errors, []); await o.ctx.close(); };
/** Glisse la règle de `n` crans de `gap` points, comme un doigt. */
const drag = async (p, px) => { await p.waitForTimeout(500); await p.evaluate(px => { const l = document.querySelectorAll('.rg-track'), t = l[l.length - 1]; t.dispatchEvent(new Event('touchstart')); t.scrollLeft += px; setTimeout(() => t.dispatchEvent(new Event('touchend')), 120); }, px); await p.waitForTimeout(600); };

test('quantité : glisser, boutons, clavier, frappe ; les calories suivent ; unités', async () => {
  const [o, p] = await start(), c = () => p.inputValue('[data-f="c"]'), kcal = async () => +(await p.textContent('.fact .kc b')).replace(/\s/g, '');
  await p.click('.tab[data-tab="aliments"]'); await p.click('[data-id="d-harira"]'); const one = await kcal();
  await drag(p, 17 * 4 + 2); assert.equal(await c(), '2'); assert.ok(Math.abs(await kcal() - 2 * one) <= 1);
  await p.click('.rg-b[data-d="-1"]'); assert.equal(await c(), '1,75'); await p.focus('.rg-track'); await p.keyboard.press('ArrowRight'); assert.equal(await c(), '2');
  await p.click('[data-a="unit"] >> nth=-1'); assert.equal(await c(), '500'); await p.click('.rg-b[data-d="1"]'); assert.equal(await c(), '505');
  await p.fill('.rg-in', '237'); assert.ok(Math.abs(await kcal() - one * 237 / 250) <= 1); await p.fill('.rg-in', '1250'); await p.locator('.rg-in').blur(); assert.equal(await c(), '1250', 'au-delà de la règle affichée');
  await p.fill('.rg-in', '0'); assert.ok(await p.isDisabled('[data-a="ok"]')); await p.fill('.rg-in', '237'); await p.click('[data-a="ok"]'); assert.equal(await p.evaluate(() => S.days[today()].items[0].q), 237); await end(o);
});

test('ce qui se dose finement se règle au gramme', async () => {
  const [o, p] = await start(); await p.evaluate(() => foodSheet('s-creatine')); await p.click('[data-a="unit"] >> nth=-1'); assert.equal(await p.inputValue('[data-f="c"]'), '3'); await p.click('.rg-b[data-d="1"]'); assert.equal(await p.inputValue('[data-f="c"]'), '4'); await end(o);
});

test('champs : aucun clavier avant la règle, valeur rendue, Échap sans effet, clavier', async () => {
  const [o, p] = await start({ profile: { ...profile, height: null } }); await p.click('.tab[data-tab="profil"]');
  const typed = await p.evaluate(() => { quickSheet('midi'); recipeSheet(); weighSheet(); labelSheet('3017620422003', () => { }); return [...document.querySelectorAll('input:not([type=file]):not([type=search]):not([type=date]):not([type=checkbox])')].filter(i => !i.readOnly && !i.closest('.rg')).map(i => i.dataset.k); });
  assert.deepEqual(typed.sort(), ['n', 'name', 'name']); await p.evaluate(() => { while (stack.length) closeSheet(); }); await p.waitForTimeout(400);
  await p.click('[data-k="height"]'); assert.equal(await p.inputValue('.rg-in'), '175'); await p.keyboard.press('Escape'); await p.waitForTimeout(400); assert.equal(await p.evaluate(() => S.profile.height), null);
  await p.click('.ln:has([data-k="height"]) span >> nth=0'); await drag(p, 11 * 3); await p.click(T + '[data-a="n-ok"]'); assert.equal(await p.evaluate(() => S.profile.height), 178); assert.equal(await p.inputValue('[data-k="height"]'), '178'); await p.waitForTimeout(400);
  await p.focus('[data-k="birth"]'); await p.keyboard.press('Enter'); assert.equal(await p.inputValue('.rg-in'), '1990'); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  for (const k of ['weight', 'birth']) { await rule(p, `[data-k="${k}"]`, k === 'weight' ? '81,3' : '1988'); } assert.deepEqual(await p.evaluate(() => [S.profile.weight, S.profile.birth]), [81.3, 1988]); await end(o);
});

test('pesée : la règle part du dernier poids ; tour de taille seul sans inventer de poids', async () => {
  const [o, p] = await start({ weights: { '2026-01-05': { kg: 81.4, waist: 92 } } });
  await p.evaluate(() => weighSheet()); assert.equal(await p.inputValue('#w-kg'), '81,4'); await drag(p, -10 * 6); assert.equal(await p.inputValue('#w-kg'), '80,8');
  await p.click('[data-a="w-only"]'); assert.ok(!(await p.isVisible('#w-kg'))); await p.click('#w-waist'); assert.equal(await p.inputValue(T + '.rg-in'), '92'); await p.click(T + '[data-a="n-ok"]'); await p.waitForTimeout(400); await p.click('[data-a="w-ok"]');
  assert.deepEqual(await p.evaluate(() => S.weights[today()]), { waist: 92 }); await p.waitForTimeout(400);
  await p.evaluate(() => weighSheet(today())); assert.ok(!(await p.isVisible('#w-kg'))); await p.click('[data-a="w-only"]'); await p.click('[data-a="w-ok"]'); assert.deepEqual(await p.evaluate(() => S.weights[today()]), { kg: 81.4, waist: 92 }); await end(o);
});

test('boutons assez grands sur toutes les règles', async () => {
  const [o, p] = await start(); const bad = await p.evaluate(() => { const out = []; for (const k of Object.keys(RULES)) { const i = document.createElement('input'); i.dataset.rule = k; i.dataset.title = 'x'; document.body.append(i); openRule(i); const r = document.querySelector('#sheets > div:last-child'); for (const e of r.querySelectorAll('button')) { const q = e.getBoundingClientRect(); if (q.height < 43.5) out.push(k); } if (!r.querySelectorAll('.rg-ticks i').length) out.push('vide ' + k); i.remove(); } return out; });
  assert.deepEqual(bad, []); await end(o);
});
