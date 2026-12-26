import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { serve, launch, open } from './helpers.mjs';

const window = {}, ctx = vm.createContext({ window });
for (const f of ['foods.js', 'dishes.js', 'calc.js', 'catalog.js', 'planner.js']) vm.runInContext(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), ctx);
const { MidaPlanner: P, MidaCalc: C, MidaCatalog: Cat } = window;
const profile = { sex: 'm', birth: 1990, height: 178, weight: 82, activity: 'light', sessions: 3, goal: 'recomp' }, NOW = new Date(2026, 11, 21, 12);
const rand = seed => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const opts = (o = {}) => ({ target: i => C.target(o.profile || profile, [0, 2, 4].includes(i), NOW), train: [0, 2, 4], cooks: 4, friday: true, bread: 'd-khobz', khobz: 240, h: 'normal', s: 'normal', no: [], favs: [], recent: [], from: 0, ...o });
const all = d => P.MEALS.flatMap(m => d.meals[m].items);

test('semaines : objectif tenu, restes le lendemain, couscous du vendredi, équilibre', () => {
  for (let k = 1; k <= 12; k++) {
    const o = opts({ cooks: 2 + k % 6, friday: k % 3 > 0 }), w = P.week(o, rand(k)), q = P.balance(w);
    w.forEach((d, i) => {
      const T = o.target(i), v = P.total(all(d), o); assert.ok(Math.abs(v.kcal / T.kcal - 1) < .07, `${k}/${i} ${v.kcal} ${T.kcal}`); assert.ok(v.p > T.p * .82, `${k}/${i} prot ${v.p}`);
      for (const m of P.MEALS) { const e = d.meals[m]; assert.ok(e.items.length && P.title(m, e.t) !== 'Repas'); if (e.left != null) assert.ok(i - e.left >= 0 && i - e.left <= 1 && P.MEALS.some(x => w[e.left].meals[x].cook && w[e.left].meals[x].t === e.t), 'un reste se mange au plus tard le lendemain'); }
    });
    const cooks = w.flatMap(d => P.MEALS.map(m => d.meals[m]).filter(e => e.cook)); assert.equal(cooks.length, o.cooks); assert.equal(new Set(cooks.map(e => e.t)).size, cooks.length);
    if (o.friday) assert.match(w[4].meals.midi.t, /^d-couscous/);
    assert.ok(q.fish >= 2 && q.pulse >= 1 && q.red < 650, JSON.stringify(q));
  }
});

test('semaine entamée, plats écartés, petit objectif', () => {
  const w = P.week(opts({ from: 5 }), rand(3)); assert.deepEqual(w.map(Boolean).join(), 'false,false,false,false,false,true,true');
  for (const d of w.slice(5)) for (const m of P.MEALS) assert.ok(d.meals[m].left == null || d.meals[m].left >= 5, 'aucun reste d\'un plat jamais cuisiné');
  const no = ['d-harira', 'd-omelette', 'd-couscous-poulet', 'd-couscous-viande', 'd-couscous-legumes'];
  for (let k = 0; k < 5; k++) assert.ok(P.week(opts({ no }), rand(k)).every(d => P.MEALS.every(m => !no.includes(d.meals[m].t))));
  P.week(opts({ no: P.mains }), rand(1)); // tout écarté : pas de plantage
  const o = opts({ profile: { sex: 'f', birth: 1960, height: 155, weight: 50, activity: 'sit', sessions: 0, goal: 'cut' } });
  P.week(o, rand(2)).forEach((d, i) => assert.ok(Math.abs(P.total(all(d), o).kcal / o.target(i).kcal - 1) < .2));
});

test('remplacer un repas : même objectif, plat différent', () => {
  const o = opts(), w = P.week(o, rand(5)), d = w[0];
  for (const m of P.MEALS) {
    const l = P.options(d, m, o.target(0), o, rand(1)); assert.ok(l.length >= 4); assert.ok(l.every(x => x.t !== d.meals[m].t && !!x.cook === !!d.meals[m].cook));
    const v = P.total([...P.MEALS.filter(x => x !== m).flatMap(x => d.meals[x].items), ...l[0].items], o); assert.ok(Math.abs(v.kcal / o.target(0).kcal - 1) < .06);
  }
});

test('courses : quantités crues, par personne, rayons', () => {
  const o = opts(), one = P.shop([{ ref: '9104', q: 200 }, { ref: '22010', q: 110 }, { ref: '22000', q: 55 }, { ref: 'd-khobz', q: 180 }, { ref: 'd-the-menthe', q: 1000 }, { ref: 'd-loubia', q: 500 }], 1, o), get = (l, id) => l.flatMap(a => a.list).find(x => x.id === id);
  assert.equal(get(one, '9100').g, 72); assert.equal(get(one, '22000').label, '3'); assert.equal(get(one, 'd-khobz').label, '1 pain'); assert.ok(get(one, '18076').g < 20); assert.ok(!get(one, '20502') && get(one, '20501').g > 50);
  assert.equal(get(P.shop([{ ref: '9104', q: 200 }], 4, o), '9100').g, 288);
  const l = P.shop(P.week(o, rand(4)).flatMap(all), 2, o); assert.ok(l.flatMap(a => a.list).every(x => x.name && x.label && x.g >= 0));
  assert.deepEqual([...new Set(l.flatMap(a => a.list).map(x => x.id))].length, l.flatMap(a => a.list).length);
});

test('whey : une dose au goûter des jours de séance, objectif tenu, pour une seule personne aux courses', () => {
  const whey = { ref: 's-whey-krc', u: 'dose', g: 30 }, has = d => all({ meals: { matin: { items: [] }, midi: { items: [] }, ...d.meals } }).filter(x => x.ref === whey.ref).length, small = { sex: 'f', birth: 1960, height: 155, weight: 50, activity: 'sit', sessions: 3, goal: 'cut' };
  for (let k = 1; k <= 12; k++) {
    const o = opts({ whey, ...(k % 4 ? {} : { profile: small }), ...(k % 3 ? {} : { fast: () => true }) }), w = P.week(o, rand(k));
    w.forEach((d, i) => {
      const T = o.target(i), v = P.total(P.MEALS.flatMap(m => d.meals[m] ? d.meals[m].items : []), o); assert.equal(has(d), d.train ? 1 : 0, `${k}/${i}`); assert.notEqual(P.title('gouter', d.meals.gouter.t), 'Repas');
      assert.ok(Math.abs(v.kcal / T.kcal - 1) < (k % 4 ? .08 : .2), `${k}/${i} ${v.kcal} ${T.kcal}`); assert.ok(v.p > T.p * .82, `${k}/${i} prot ${v.p} ${T.p}`);
    });
    if (k % 3) assert.equal(new Set(w.filter(d => d.train).map(d => d.meals.gouter.t)).size, 3, 'goûters variés');
    const alt = P.options(w[0], 'gouter', o.target(0), o, rand(k)); assert.ok(alt.some(x => x.items.some(z => z.ref === whey.ref)));
    const row = P.shop(w.flatMap(d => Object.values(d.meals).flatMap(e => e.items)), 4, o).flatMap(a => a.list.map(x => [a.aisle, x])).find(([, x]) => x.id === whey.ref); assert.deepEqual([row[0], row[1].g], ['À vérifier au placard', 90]);
  }
  assert.ok(P.week(opts(), rand(1)).every(d => !has(d)));
});

test('sans sucre : aucun sucre, miel, pâtisserie ni fruit sec, toute l\'année et pendant le Ramadan', () => {
  const words = /sucre(?!s? ajout)|miel|datte|raisin|pruneau|abricot|amlou|chebakia|sirop|confiture|chocolat/i, bad = items => items.filter(x => P.sugary(x.ref) || words.test(Cat.get(x.ref).name.replace('sans sucre', '')) || (Cat.get(x.ref).parts || []).some(p => words.test(Cat.get(p[0]).name.replace('sans sucre', '')))).map(x => x.ref);
  assert.ok(P.sugary('d-the-menthe') && P.sugary('31008') && P.sugary('d-tajine-abricots') && !P.sugary('d-harira') && !P.sugary('13005'));
  assert.ok(Cat.search('couscous').filter(x => /^d-couscous/.test(x.id)).length >= 3, 'le couscous reste à noter dans les aliments');
  for (let k = 1; k <= 16; k++) {
    const o = opts({ dry: true, nocous: true, friday: false, cooks: 2 + k % 6, whey: k % 2 ? { ref: 's-whey-krc', u: 'dose', g: 30 } : null, fast: () => k % 4 === 0 }), w = P.week(o, rand(k));
    w.forEach((d, i) => {
      const T = o.target(i), it = Object.values(d.meals).flatMap(e => e.items), v = P.total(it, o); assert.equal(bad(it).join(), '', `${k}/${i}`); assert.ok(!it.some(x => /couscous/i.test(Cat.get(x.ref).name)), 'couscous');
      assert.ok(Math.abs(v.kcal / T.kcal - 1) < .08, `${k}/${i} ${v.kcal} ${T.kcal}`); assert.ok(v.p > T.p * .82, `${k}/${i} prot ${v.p}`);
      for (const [m, e] of Object.entries(d.meals)) { assert.notEqual(P.title(m, e.t), 'Repas'); assert.doesNotMatch(P.title(m, e.t), words); }
    });
    for (const m of Object.keys(w[0].meals)) { const l = P.options(w[0], m, o.target(0), o, rand(k)); assert.ok(l.length >= 3); assert.equal(l.flatMap(x => bad(x.items)).length, 0); }
  }
});

let srv, browser;
before(async () => { srv = await serve(); browser = await launch(); });
after(async () => { await browser.close(); srv.close(); });
const done = async o => { assert.deepEqual(o.errors, []); await o.ctx.close(); };
const pause = p => p.waitForTimeout(400), L = '.sheet >> nth=-1 >> ';
const small = p => p.evaluate(() => [...document.querySelectorAll('button, summary')].filter(b => { const r = b.getBoundingClientRect(); return r.width && r.height < 43.5; }).map(b => b.outerHTML.slice(0, 90)));

test('écran : créer, noter, annuler, retrouver au journal et après rechargement', async () => {
  const o = await open(browser, srv.url, { state: { profile } }), { page } = o;
  await page.click('.tab[data-tab="menus"]'); await page.click('[data-a="mn-make"]'); assert.equal(await page.locator('.plan').count(), 4);
  assert.deepEqual(await small(page), []); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.doesNotMatch(await page.textContent('#view'), /undefined|NaN|œuf œuf/);
  const items = () => page.evaluate(() => dayOf(today()).items.length);
  await page.click('[data-a="mn-log"][data-m="matin"]'); const n = await items(); assert.ok(n > 2); assert.equal(await page.locator('.plan.done').count(), 1);
  await page.click('[data-a="undo"]'); assert.equal(await items(), 0); assert.equal(await page.locator('.plan.done').count(), 0);
  await page.click('.tab[data-tab="journal"]'); await page.click('[data-a="log-plan"][data-m="midi"]'); assert.ok(await items() > 0); assert.equal(await page.locator('[data-a="log-plan"][data-m="midi"]').count(), 0);
  const plan = await page.evaluate(() => S.plan); await pause(page); await page.reload(); await page.waitForSelector('body.ready');
  assert.deepEqual(await page.evaluate(() => S.plan), plan); await done(o);
});

test('écran : changer un plat cuisiné change son reste ; écarter ; refaire garde les repas notés', async () => {
  const o = await open(browser, srv.url, { state: { profile, plan: { couscous: 'ven' } } }), { page } = o;
  await page.click('.tab[data-tab="menus"]'); await page.click('[data-a="mn-week"][data-v="1"]'); await page.click('[data-a="mn-make"]');
  const cook = () => page.evaluate(() => { const w = S.plan.weeks[menuMon()]; return [w.days[4].meals.midi.t, w.days[5].meals.midi.t, w.days[5].meals.midi.left]; });
  await page.click('[data-a="mn-day"][data-i="4"]'); const a = await cook(); assert.equal(a[0], a[1]);
  await page.click('.pl[data-m="midi"]'); assert.deepEqual(await small(page), []); await page.click(L + '.recipe summary'); assert.ok(await page.locator('.recipe li').count() > 5);
  await page.click(L + '[data-a="use"] >> nth=0'); await pause(page); const b = await cook(); assert.notEqual(b[0], a[0]); assert.equal(b[1], b[0]); assert.equal(b[2], 4);
  await page.click('[data-a="undo"]'); assert.deepEqual(await cook(), a);
  await page.click('.pl[data-m="midi"]'); await page.click(L + '[data-a="ban"]'); await pause(page); assert.deepEqual(await page.evaluate(() => S.plan.no), [a[0]]);
  await page.click('[data-a="mn-set"]'); assert.deepEqual(await small(page), []); await page.click(L + '[data-k="people"][data-v="3"]'); await page.click(L + '[data-k="train"][data-v="1"]'); assert.equal(await page.evaluate(() => S.profile.sessions), 4);
  await page.click(L + '[data-a="allow"]'); await page.click(L + '[data-a="again"]'); await pause(page); assert.equal(await page.evaluate(() => S.plan.no.length), 0);
  await page.click('[data-a="mn-shop"]'); assert.match(await page.textContent('.shop'), /Pour 3 personnes/); const n = await page.locator('.tick').count(); await page.click('.tick >> nth=2'); await page.click('.tick >> nth=3'); assert.equal(await page.locator('.tick.on').count(), 2);
  await page.click(L + '.x'); await pause(page); await page.click('[data-a="mn-shop"]'); assert.equal(await page.locator('.tick.on').count(), 2); assert.equal(await page.locator('.tick').count(), n);
  await page.click(L + '.x'); await pause(page); await page.click('[data-a="mn-week"][data-v="0"]'); await page.click('[data-a="mn-make"]'); await page.click('[data-a="mn-log"][data-m="matin"]');
  const eaten = await page.evaluate(() => planned(today()).meals.matin.t); await page.click('[data-a="mn-set"]'); await page.click(L + '[data-a="again"]'); await pause(page);
  assert.deepEqual(await page.evaluate(() => [planned(today()).meals.matin.t, planned(today()).meals.matin.done]), [eaten, true]); await done(o);
});

test('écran : sans profil, et menus piégés', async () => {
  let o = await open(browser, srv.url); await o.page.click('.tab[data-tab="menus"]'); await o.page.click('[data-a="go-profile"]'); assert.ok(await o.page.isVisible('#goal')); await done(o);
  const x = '<img src=x onerror="window.__x=1">', it = { ref: '22000', u: x, c: 1, q: 55 };
  const bad = await (async () => { const d = new Date(), i = (d.getDay() + 6) % 7; d.setDate(d.getDate() - i); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; return { [k]: { got: { [x]: 1, '22000': 'a' }, days: Array(7).fill({ train: x, meals: { matin: { t: 'constructor', items: [it, { ref: x, q: 5 }, null] }, midi: { t: x, items: [it] }, soir: { t: 'r-disparue', items: [{ ref: 'r-disparue', q: 100 }, it], left: 99 } } }) }, [x]: {}, '__proto__': {} }; })();
  o = await open(browser, srv.url, { state: { profile, plan: { people: 1e9, cooks: 'x', train: [9, 1, 'a'], no: [x], weeks: bad } } }); const { page } = o;
  await page.click('.tab[data-tab="menus"]'); assert.deepEqual(await page.evaluate(() => [S.plan.people, S.plan.cooks, S.plan.train, S.plan.no, Object.keys(S.plan.weeks).length]), [8, 4, [1], [], 1]);
  assert.equal(await page.locator('#view img').count(), 0); await page.click('.pl >> nth=0'); assert.equal(await page.locator('.sheet img').count(), 0); await page.click(L + '.x'); await pause(page);
  await page.click('.pl[data-m="soir"]'); await page.click(L + '[data-a="use"] >> nth=0'); await pause(page); await page.click('[data-a="mn-shop"]'); assert.equal(await page.evaluate(() => window.__x), undefined); await done(o);
});

test('écran : whey au goûter, valeurs du pot scanné, réglage pour la retirer', async () => {
  const pack = { id: 'b-3012003251669', name: 'Iso Whey, KRC Nutrition', kcal: 361, p: 85.7, g: 1.4, l: 1.4, f: null, srv: 30 }, plan = { train: [0, 1, 2, 3, 4, 5, 6] };
  const o = await open(browser, srv.url, { state: { profile, plan } }), p = o.page, snack = () => p.evaluate(() => S.plan.weeks[monday(today())].days[todayIdx()].meals.gouter.items.map(x => x.ref));
  await p.click('.tab[data-tab="menus"]'); await p.click('[data-a="mn-make"]'); assert.ok((await snack()).includes('s-whey-krc')); assert.match(await p.textContent('.plan >> nth=2'), /1 dose de whey/);
  await p.click('.plan >> nth=2 >> [data-a="mn-log"]'); assert.ok(await p.evaluate(() => S.days[today()].items.some(x => x.ref === 's-whey-krc' && Math.round(x.p) === 25)));
  await p.evaluate(() => { delete S.days[today()]; delete S.plan.weeks[monday(today())]; }); await p.evaluate(x => saveProduct(Store.product(x)), pack); await p.evaluate(() => makeWeek()); assert.ok((await snack()).includes(pack.id)); assert.match(await p.textContent('.plan >> nth=2'), /1 portion de whey/);
  await p.evaluate(() => menuSettings()); await p.click('[data-k="whey"][data-v="0"]'); assert.deepEqual(await small(p), []); await p.click('.sheet [data-a="again"]'); assert.ok(!(await snack()).includes(pack.id));
  await p.evaluate(() => flush()); await p.reload(); await p.waitForSelector('body.ready'); assert.equal(await p.evaluate(() => S.plan.whey), false); await done(o);
});

test('écran : ancienne semaine sucrée signalée puis refaite ; sucre permis au choix', async () => {
  const o = await open(browser, srv.url, { state: { profile, plan: { sugar: true } } }), p = o.page, sweet = () => p.evaluate(() => S.plan.weeks[menuMon()].days.filter(Boolean).some(d => Object.values(d.meals).some(e => e.items.some(z => Plan.sugary(z.ref)))));
  await p.click('.tab[data-tab="menus"]'); await p.evaluate(() => { menuWeek = 1; makeWeek(); }); assert.ok(await sweet());
  await p.evaluate(() => { S.plan.sugar = false; render(); }); await p.click('.note [data-a="mn-make"]'); assert.ok(!(await sweet())); assert.equal(await p.locator('.note [data-a="mn-make"]').count(), 0);
  await p.evaluate(() => menuSettings()); await p.click('[data-k="couscous"][data-v="ven"]'); assert.equal(await p.evaluate(() => S.plan.couscous), 'ven'); assert.equal(await p.getAttribute('[data-k="sugar"][data-v="0"]', 'aria-pressed'), 'true'); await done(o);
});

test('le tajine pil-pil est proposé dans les menus, compté comme poisson ; la jawhara, sucrée, jamais', () => {
  let pil = 0; for (let k = 0; k < 40; k++) { const w = P.week(opts({ dry: true, nocous: true, friday: false, cooks: 4 }), rand(k)); for (const d of w) for (const m of Object.values(d.meals)) for (const i of m.items) { if (i.ref === 'd-tajine-pil-pil') pil++; assert.notEqual(i.ref, 'd-jawhara'); } }
  assert.ok(pil > 0); assert.equal(P.family(Cat.get('d-tajine-pil-pil')), 'poisson');
});
