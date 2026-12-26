import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const window = {}, ctx = vm.createContext({ window });
for (const f of ['foods.js', 'dishes.js', 'calc.js', 'catalog.js']) vm.runInContext(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), ctx);
const { MidaCatalog: Cat, MidaCalc: Calc } = window;

test('aliments : identifiants uniques, valeurs plausibles, noms courants tous reliés', () => {
  assert.ok(Cat.foods.length > 3200);
  assert.equal(new Set(Cat.all.map(x => x.id)).size, Cat.all.length);
  for (const x of Cat.all) {
    assert.ok(x.kcal >= 0 && x.kcal <= 900.5, x.name);
    // la table arrondit : la somme des nutriments peut dépasser 100 g de peu
    assert.ok([x.p, x.g, x.l].every(v => v >= 0) && x.p + x.g + x.l <= 104, `${x.name} ${x.p + x.g + x.l}`);
    assert.ok(Cat.portions(x).every(([n, g]) => n && g > 0));
  }
  assert.deepEqual([...Object.keys(Cat.COMMON)].filter(c => !Cat.get(c)), []); assert.deepEqual(Object.keys(Cat.RAW).filter(c => !Cat.get(c)?.raw), []);
});

test('plats maison : poids cohérent et valeurs proches des exemples publiés', () => {
  for (const d of Cat.dishes) {
    const raw = d.parts.reduce((a, p) => a + p[1], 0), dry = d.parts.reduce((a, [c, g]) => { const x = Cat.get(c); return a + g * (x.p + x.g + x.l) / 100; }, 0);
    assert.ok(d.weight > dry, `${d.name} : plus léger que sa matière sèche`); assert.ok(d.weight < raw * 4, `${d.name} : trop d'eau`);
    const e = 4 * d.p + 4 * d.g + 9 * d.l + 2 * (d.f || 0); assert.ok(Math.abs(e - d.kcal) < Math.max(8, d.kcal * .1), `${d.name} : ${e} contre ${d.kcal}`);
  }
  // kcal pour 100 g citées par le HCP (table marocaine, 2026) ; les recettes diffèrent, l'ordre de grandeur non
  const hcp = { 'd-harira': 55.4, 'd-taktouka': 149.2, 'd-zaalouk': 185.7, 'd-tajine-viande-olives': 148.3, 'd-rfissa': 235.7, 'd-couscous-legumes': 101.5 };
  for (const [id, k] of Object.entries(hcp)) { const r = Cat.get(id).kcal / k; assert.ok(r > .7 && r < 1.35, `${id} : ${r}`); }
});

test('recherche : mots de tous les jours, accents et noms marocains', () => {
  const first = q => Cat.search(q)[0]?.name;
  for (const [q, n] of [['banane', 'Banane'], ['riz', 'Riz blanc cuit'], ['khobz', 'Khobz blanc'], ['TAJINE kefta', 'Tajine de kefta aux œufs'], ['atay', 'Thé à la menthe'], ['thon', 'Thon au naturel en boîte'], ['hrira', 'Harira']]) assert.equal(first(q), n, q);
  assert.ok(Cat.search('djaj').every(x => /poulet|rfissa|paella/i.test(x.name)));
  assert.equal(Cat.search('oeuf')[0].name, Cat.search('œuf')[0].name);
  assert.equal(Cat.search('xqzw').length, 0);
  for (const q of ['patate douce', 'pomme de terre douce', 'batata hlouwa']) { const l = Cat.search(q).slice(0, 6).map(x => x.id); for (const id of ['4102', '4101', 'd-frites-patate-douce-four', 'd-frites-patate-douce']) assert.ok(l.includes(id), `${q} : ${id} dans ${l}`); }
  for (const q of ['pil pil', 'pil-pil', 'tagine pile pile', 'tajine crevettes']) assert.equal(first(q), 'Tajine pil-pil aux crevettes', q);
  for (const q of ['jawhara', 'jouhara', 'ktefa']) assert.equal(first(q), 'Jawhara', q); assert.ok(Cat.search('tagine').length > 8);
  assert.equal(first('patate douce'), 'Patate douce cuite'); assert.equal(Cat.portions(Cat.get('4102'))[0][1], 150); assert.ok(!/douce/.test(first('pomme de terre'))); assert.ok(!/douce/.test(first('frites')));
});

test('objectif : calcul, jours de séance et garde-fous', () => {
  const now = new Date(2026, 5, 1), p = { sex: 'm', birth: 1990, height: 178, weight: 82, activity: 'light', sessions: 3, goal: 'recomp' };
  const r = Calc.target(p, false, now), t = Calc.target(p, true, now);
  assert.equal(r.bmr, 1758); assert.equal(r.p, 164);
  assert.equal(t.p, r.p); assert.equal(t.l, r.l); assert.equal(t.kcal - r.kcal, 160);
  assert.ok(Math.abs((t.kcal * 3 + r.kcal * 4) / 7 - r.tdee * .85) < 10, 'la moyenne de la semaine respecte le déficit');
  for (const x of [r, t]) assert.ok(Math.abs(x.p * 4 + x.g * 4 + x.l * 9 - x.kcal) < 12);
  // pas de déficit pour un mineur ou un poids déjà bas
  for (const q of [{ birth: 2010 }, { weight: 55 }]) { const x = Calc.target({ ...p, goal: 'cut', ...q }, false, now); assert.equal(x.pct, 0); assert.equal(x.notes.length, 1); }
  // jamais sous les besoins de repos, hors décalage des jours de séance
  const low = Calc.target({ sex: 'f', birth: 1960, height: 155, weight: 50, activity: 'sit', sessions: 0, goal: 'cut' }, false, now); assert.ok(low.kcal >= 1200 && low.notes.length);
  assert.equal(Calc.target({ ...p, weight: null }), null);
  assert.equal(Calc.target({ ...p, weight: 140 }, false, now).p, Math.round(2 * 27 * 1.78 ** 2));
});

test('huile et sucre réglables : bornés aux plats concernés, table intacte', () => {
  const z = Cat.get('d-zaalouk'), k0 = z.kcal, less = Cat.tune(z, { h: 'peu' }), more = Cat.tune(z, { h: 'fort' });
  assert.ok(less.l < z.l && z.l < more.l); assert.ok(less.weight < z.weight); assert.equal(z.kcal, k0);
  assert.equal(Cat.tune(z, { h: 'constructor' }).kcal, k0);
  // 37,5 g d'huile en moins retirent leurs calories au plat entier, rien d'autre
  assert.ok(Math.abs((z.kcal * z.weight - less.kcal * less.weight) / 100 - 37.5 * 9) < 6);
  for (const id of ['d-khobz', 'd-msemen', 'd-chebakia', '9104']) assert.equal(Cat.tune(Cat.get(id), { h: 'fort', s: 'sans' }), Cat.get(id));
  assert.ok(Cat.tune(Cat.get('d-the-menthe'), { s: 'sans' }).kcal <= 5.1);
});
