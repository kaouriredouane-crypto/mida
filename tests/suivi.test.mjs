import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import vm from 'node:vm';
import { serve, launch, open, rule } from './helpers.mjs';

const window = {}, ctx = vm.createContext({ window });
for (const f of ['calc.js', 'track.js']) vm.runInContext(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), ctx);
const { MidaCalc: C, MidaTrack: T } = window;
const profile = { sex: 'm', birth: 1990, height: 178, weight: 82, activity: 'light', sessions: 3, goal: 'recomp' }, NOW = new Date(2026, 5, 1), D0 = T.dn('2026-06-01');
const rand = seed => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
/** Une personne dont la vraie dépense s'écarte de `bias` de la formule. */
function person(bias, { days = 28, every = 1, noise = .5, log = true, r = rand(5), extra = {} } = {}) {
  const f = C.target(profile, false, NOW), real = f.tdee + bias, weights = {}, eaten = {}; let kg = 82;
  for (let n = 0; n <= days; n++) { if (n % every === 0) weights[T.key(D0 + n)] = { kg: Math.round((kg + (r() - .5) * 2 * noise) * 10) / 10 }; const e = f.kcal + (r() - .5) * 200; if (log && n < days) eaten[T.key(D0 + n)] = { kcal: e, meals: 3, target: f.kcal }; kg += (e - real) / 7700; }
  return T.review({ weights, day: k => eaten[k], target: a => C.target(profile, false, NOW, a).kcal, tdee: f.tdee, adj: 0, pct: f.pct, checks: [], today: T.key(D0 + days), first: log ? T.key(D0) : null, ...(typeof extra === 'function' ? extra(weights) : extra) });
}

test('bilan : corrige dans le bon sens, avec prudence, et seulement avec assez de données', () => {
  let up = 0, down = 0, same = 0;
  for (let i = 1; i <= 20; i++) {
    const a = person(-300, { r: rand(i) }), b = person(300, { r: rand(i) }), c = person(0, { r: rand(i) });
    assert.ok(a.after <= a.before && b.after >= b.before, 'jamais à contresens d\'un grand écart'); down += a.state === 'change'; up += b.state === 'change'; same += c.state === 'keep';
    for (const x of [a, b, c]) assert.ok(Math.abs(x.adj) <= 250);
  }
  assert.ok(up >= 17 && down >= 17 && same >= 13, `${up} ${down} ${same}`);
  assert.equal(person(-300, { days: 10 }).state, 'early'); assert.equal(person(-300, { every: 7 }).state, 'data'); assert.equal(person(-300, { log: false }).state, 'data');
  assert.equal(person(0, { extra: { weights: {} } }).state, 'start');
  assert.equal(person(-300, { extra: { checks: [{ d: T.key(D0 + 20), adj: 0 }] } }).state, 'early', 'deux semaines entre deux bilans');
  const w = person(-450, { extra: ws => { const k = Object.keys(ws); ws[k[1]].waist = 92; ws[k[27]].waist = 90; return {}; } }); assert.equal(w.state, 'keep'); assert.equal(w.why, 'waist'); assert.equal(w.adj, 0);
  assert.ok(Math.abs(person(-900, { extra: { adj: -550, tdee: C.target(profile, false, NOW, -550).tdee } }).adj) <= 600);
});

test('tendance : lisse les écarts et supporte les trous ; correction sans effet sur un objectif protégé', () => {
  const l = T.trend({ '2026-06-03': { kg: 84 }, '2026-06-01': { kg: 82 }, '2026-06-02': { waist: 90 }, '2026-09-01': { kg: 78 } });
  assert.equal(l.length, 3); assert.ok(l[1].t > 82 && l[1].t < 83); assert.ok(Math.abs(l[2].t - 78) < .01);
  const teen = { ...profile, birth: 2010 }; assert.ok(C.target(teen, false, NOW, -600).kcal > 1500); assert.equal(C.target(teen, false, NOW).pct, 0);
  const t = C.target(profile, false, NOW), u = C.target(profile, false, NOW, -100); assert.ok(Math.abs(t.kcal - u.kcal - 85) <= 10); assert.equal(t.p, u.p);
});

let srv, b; before(async () => { srv = await serve(); b = await launch(); }); after(async () => { await b.close(); srv.close(); });
const key = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const at = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d.getTime(); };
const meal = (n, m, kcal) => ({ id: `a${n + 40}${m}`, m, ref: null, n: 'Repas', q: 100, u: '', c: 1, kcal, p: 60, g: 80, l: 30, f: 5 });
const go = async (o, t) => { await o.page.click(`.tab[data-tab="${t}"]`); };

test('écran : première pesée, correction, suppression, annulation, profil qui suit la tendance', async () => {
  const o = await open(b, srv.url, { state: { profile } }), p = o.page;
  assert.equal(await p.locator('.wgh').count(), 0, 'pas de rappel avant la première pesée');
  await go(o, 'suivi'); await p.click('[data-a="weigh"]');
  assert.equal(await p.inputValue('#w-kg'), '82'); await p.click('[data-a="w-only"]'); await p.click('[data-a="w-ok"]'); assert.match(await p.textContent('#w-hint'), /Indique/); await p.click('[data-a="w-only"]');
  await p.fill('#w-kg', '820'); await p.click('[data-a="w-ok"]'); assert.match(await p.textContent('#w-hint'), /entre 30 et 300/);
  await p.fill('#w-kg', '81,4'); await p.fill('#w-day', key(-1)); await p.click('[data-a="w-ok"]');
  await p.waitForSelector('.hero'); assert.match(await p.textContent('.hero'), /81,4/); assert.equal(await p.evaluate(() => S.profile.weight), 81.4);
  await go(o, 'journal'); await p.click('.wgh'); await p.fill('#w-kg', '81,0'); await rule(p, '#w-waist', '91'); await p.click('[data-a="w-ok"]');
  await go(o, 'suivi'); await p.waitForSelector('.chart .tl'); await p.click('[data-a="tr-list"]'); assert.equal(await p.locator('.sheet .row').count(), 2);
  await p.click('.sheet .row >> nth=0'); await p.click('[data-a="w-del"]'); await p.waitForSelector('[data-a="undo"]'); assert.equal(await p.evaluate(() => Object.keys(S.weights).length), 1);
  await p.click('[data-a="undo"]'); assert.equal(await p.evaluate(() => Object.keys(S.weights).length), 2);
  await go(o, 'profil'); assert.equal(await p.locator('[data-f="pf"][data-k="weight"]').count(), 0); assert.match(await p.textContent('.wt'), /tendance/);
  const w = await p.evaluate(() => S.weights); await p.reload(); await p.waitForSelector('body.ready'); assert.deepEqual(await p.evaluate(() => S.weights), w);
  assert.deepEqual(o.errors, []); await o.ctx.close();
});

test('écran : bilan accepté, objectif passé inchangé, annulation, lecture de la courbe', async () => {
  const weights = {}, days = {};
  for (let n = -27; n <= 0; n++) { weights[key(n)] = { kg: 82 + (n % 2 ? .3 : -.3) }; if (n < 0) days[key(n)] = { train: false, set: true, items: [meal(n, 'midi', 1000), meal(n, 'soir', 1050)] }; }
  const o = await open(b, srv.url, { state: { profile, weights, days } }), p = o.page;
  await p.click('[data-a="go-track"]'); const before = await p.evaluate(() => target(false).kcal);
  await p.locator('.chart').focus(); await p.keyboard.press('ArrowLeft'); assert.match(await p.textContent('.tip'), /Pesée/);
  await p.click('[data-a="tr-ok"]'); const now = await p.evaluate(() => [target(false).kcal, targetOf(dshift(today(), -1)).kcal, S.checks.length]);
  assert.ok(now[0] < before - 60, `${before} → ${now[0]}`); assert.equal(now[1], before); assert.equal(now[2], 1);
  assert.match(await p.textContent('#view'), /Prochain bilan/);
  await p.click('[data-a="undo"]'); assert.equal(await p.evaluate(() => target(false).kcal), before);
  await p.click('[data-a="tr-no"]'); assert.equal(await p.evaluate(() => target(false).kcal), before); assert.equal(await p.locator('[data-a="tr-ok"]').count(), 0);
  await p.click('.cols button >> nth=3'); assert.equal(await p.evaluate(() => day), key(-11));
  assert.deepEqual(o.errors, []); await o.ctx.close();
});

const fonte = { v: 2, programs: [], workouts: [{ id: 'w1', start: at(-2), exercises: [] }, { id: 'w2', start: at(-4), exercises: [] }, { id: 'w3', start: at(-200) }, { start: 'x' }, null], body: [{ id: 'b1', t: at(-3), kg: 81.2, waist: 90 }, { id: 'b2', t: at(-1), kg: 80.9 }, { id: 'b3', t: at(-5), kg: 9999 }, { id: 'b4', t: at(-6), kg: '<img src=x onerror=alert(1)>' }] };
const file = o => ({ name: 'fonte.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(o)) });

test('Fonte : pesées et séances reprises, saisies de Mida gardées, annulation', async () => {
  const o = await open(b, srv.url, { state: { profile, weights: { [key(-1)]: { kg: 81.5 } }, days: { [key(-4)]: { set: true, train: false, items: [] } } } }), p = o.page;
  await go(o, 'suivi'); await p.setInputFiles('#imp-f', file({ bonjour: 1 })); await p.waitForSelector('#toast:not([hidden])'); assert.match(await p.textContent('#toast'), /pas une sauvegarde/);
  await p.setInputFiles('#imp-f', file(fonte)); await p.click('[data-a="f-ok"]');
  assert.deepEqual(await p.evaluate(() => [S.weights, Object.keys(S.days).filter(k => S.days[k].train)]), [{ [key(-3)]: { kg: 81.2, waist: 90, src: 'f' }, [key(-1)]: { kg: 81.5 } }, [key(-2)]]);
  await p.click('[data-a="undo"]'); assert.deepEqual(await p.evaluate(() => Object.keys(S.weights)), [key(-1)]);
  assert.deepEqual(o.errors, []); await o.ctx.close();
});

test('Fonte : sauvegarde chiffrée, mauvais puis bon mot de passe', async () => {
  const c = webcrypto.subtle, salt = webcrypto.getRandomValues(new Uint8Array(16)), iv = webcrypto.getRandomValues(new Uint8Array(12)), b64 = x => Buffer.from(x).toString('base64'), iter = 100000;
  const k = await c.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, await c.importKey('raw', Buffer.from('couscous 7 légumes'), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const enc = { fonte: 'chiffre', v: 1, iter, salt: b64(salt), iv: b64(iv), data: b64(await c.encrypt({ name: 'AES-GCM', iv }, k, Buffer.from(JSON.stringify(fonte)))) };
  const o = await open(b, srv.url, { state: { profile } }), p = o.page; await go(o, 'profil');
  await p.setInputFiles('#imp', file(enc)); await p.fill('#f-pw', 'faux'); await p.click('[data-a="f-dec"]'); await p.waitForFunction(() => /incorrect/.test(document.querySelector('.pw + .hint').textContent));
  await p.fill('#f-pw', 'couscous 7 légumes'); await p.click('[data-a="f-dec"]'); await p.click('[data-a="f-ok"]');
  assert.equal(await p.evaluate(() => Object.keys(S.weights).length), 2); assert.deepEqual(o.errors, []); await o.ctx.close();
});

test('données piégées : mesures et bilans nettoyés', async () => {
  const x = '<img src=x onerror=alert(1)>', o = await open(b, srv.url, { state: { profile, weights: { [x]: { kg: 80 }, [key(-1)]: { kg: x, waist: 1e9 }, [key(-2)]: { kg: 80, src: x, note: x }, [key(5)]: { kg: 79 } }, checks: [{ d: x, adj: 1 }, { d: key(-20), adj: 1e9 }, null], meta: { fonte: x } } });
  assert.deepEqual(await o.page.evaluate(() => [S.weights, S.checks, S.meta.fonte]), [{ [key(-2)]: { kg: 80 }, [key(5)]: { kg: 79 } }, [{ d: key(-20), adj: 600 }], null]);
  await go(o, 'suivi'); await o.page.click('[data-a="tr-list"]'); assert.equal(await o.page.locator('#view img, .sheet img').count(), 0); assert.deepEqual(o.errors, []); await o.ctx.close();
});
