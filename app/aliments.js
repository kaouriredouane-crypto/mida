/* Mida — recherche, liste des aliments, choix d'une quantité. */
'use strict';

const kindOf = x => x.mine ? `Ma recette · ${f1(x.servings)} part${x.servings > 1 ? 's' : ''}` : x.dish ? x.med ? 'Méditerranée' : 'Plat maison' : x.group;
const foodRow = (z, raw) => { const x = Cat.tune(z, habits());
  const [n, g] = raw === true ? ['g', 1] : Cat.portions(x)[0], q = n === 'g' ? 100 : g, v = Calc.scale(x, q); return `<button class="row" data-a="food" data-id="${esc(x.id)}"><span><b>${esc(x.name)}</b><em>${n === 'g' ? '100 g' : `1 ${esc(n)} · ${f0(g)} g`}</em></span><strong class="num">${f0(v.kcal)}<em>${f0(v.p)} g prot.</em></strong></button>`; };

/** Aliments déjà notés, des plus fréquents et récents aux plus anciens. */
function usage() {
  const u = new Map();
  Object.keys(S.days).sort().slice(-60).forEach((k, i, all) => S.days[k].items.forEach(x => { if (x.ref) u.set(x.ref, (u.get(x.ref) || 0) + 1 + i / all.length); }));
  return u;
}
const FILTERS = [['tous', 'Tous'], ['mine', 'Mes recettes'], ['scan', 'Produits scannés'], ['plats', 'Plats marocains'], ['med', 'Méditerranée'], ['favoris', 'Favoris'], ['g2', 'Fruits et légumes'], ['g4', 'Viandes, œufs, poissons'], ['g5', 'Laitages'], ['g3', 'Céréales et pain'], ['g6', 'Boissons'], ['g7', 'Sucré'], ['g11', 'Compléments']];
const shelf = { q: '', f: 'tous' }; // recherche de l'onglet Aliments
const KINDS = [['soupe', 'Soupes'], ['salade', 'Salades et légumes'], ['tajine', 'Tajines et plats mijotés'], ['couscous', 'Couscous et plats de fête'], ['legumineuse', 'Légumineuses et légumes cuits'], ['grillade', 'Grillades et poissons'], ['oeuf', 'Œufs'], ['plat', 'Assiettes et sandwichs'], ['pain', 'Pains'], ['galette', 'Galettes et beignets'], ['boisson', 'Boissons'], ['douceur', 'Douceurs']];
const newRecipe = `<button class="btn wide nr" data-a="new-recipe">Créer une recette</button>`;
function results(q, f, pick) {
  const u = usage(), only = pick ? x => !x.mine : f === 'mine' ? x => x.mine : f === 'scan' ? x => x.pack : f === 'plats' ? x => x.dish && !x.mine && !x.med : f === 'med' ? x => x.med : f === 'favoris' ? x => S.favs.includes(x.id) : /^g\d/.test(f) ? x => x.gr === +f.slice(1) : null;
  if (Cat.norm(q)) { const find = o => Cat.search(q, { boost: (id, x) => pick ? (x.raw ? 45 : x.dish ? -20 : 0) : (u.has(id) ? 15 : 0) + (S.favs.includes(id) ? 10 : 0), only: o }); let r = find(only), wide = ''; if (!r.length && only && !pick) { r = find(null); wide = '<h3>Rien dans ce filtre. Dans tous les aliments :</h3>'; } return r.length ? `${wide}<div class="list card">${r.map(x => foodRow(x, pick)).join('')}</div>` : `<div class="none"><b>Rien pour « ${esc(q)} »</b><p>Essaie un mot plus simple, ou note les calories de l'étiquette avec l'ajout rapide.</p></div>`; }
  const block = (t, l) => l.length ? `<h3>${t}</h3><div class="list card">${l.map(x => foodRow(x, pick)).join('')}</div>` : '';
  if (f === 'favoris') return block('Favoris', S.favs.map(Cat.get).filter(Boolean)) || '<div class="none"><b>Pas encore de favori</b><p>Ouvre un aliment et touche le cœur pour le retrouver ici.</p></div>';
  if (pick) return block('Ingrédients de base', ['17270', ...Object.keys(Cat.RAW).sort((a, b) => Cat.get(a).name.localeCompare(Cat.get(b).name, 'fr'))].map(Cat.get)) + block('Aliments courants', Cat.foods.filter(x => x.common && x.id !== '17270'));
  if (f === 'mine') return newRecipe + (block('Mes recettes', Cat.mine) || '<div class="none"><b>Pas encore de recette</b><p>Pars de zéro, ou ouvre un plat de Mida et touche « Adapter à ma façon ».</p></div>');
  if (f === 'scan') return block('Produits scannés', Cat.packs) || '<div class="none"><b>Pas encore de produit</b><p>Scanne un code-barres : le produit reste ici, même hors ligne.</p></div>';
  if (f === 'plats' || f === 'med') return KINDS.map(([k, l]) => block(l, Cat.dishes.filter(x => x.kind === k && only(x)))).join('');
  if (only) return block('Courants', Cat.foods.filter(x => x.common && only(x)));
  const rec = [...u].sort((a, b) => b[1] - a[1]).slice(0, 8).map(a => Cat.get(a[0])).filter(Boolean);
  return block('Tes habitudes', rec) + block('Mes recettes', Cat.mine) + block('Plats marocains', Cat.dishes.filter(x => !x.med)) + block('Méditerranée', Cat.dishes.filter(x => x.med)) + block('Aliments courants', Cat.foods.filter(x => x.common));
}
const searchInput = (q, ph) => `<div class="search">${ICON.search}<input type="search" data-f="q" value="${esc(q)}" placeholder="${ph}" aria-label="Chercher un aliment" autocomplete="off" autocorrect="off" enterkeyhint="search"></div>`;
const searchBox = (q, f) => `${searchInput(q, 'Harira, œuf, riz…')}
  <div class="chips">${FILTERS.map(([k, l]) => `<button class="chip ${k === f ? 'on' : ''}" data-a="filter" data-k="${k}" aria-pressed="${k === f}">${l}</button>`).join('')}</div>`;
function viewFoods() {
  return `<header class="head"><h1>Aliments</h1></header>${searchBox(shelf.q, shelf.f)}${scanBtn}<div class="res">${results(shelf.q, shelf.f)}</div>
    <p class="src">Aliments : table Ciqual 2025 © Anses, <a href="https://creativecommons.org/licenses/by/4.0/deed.fr" target="_blank" rel="noopener">CC BY 4.0</a>. Plats maison : estimations calculées par Mida depuis leurs ingrédients. Produits scannés : <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a>, licence ODbL.</p>`;
}
/** Relie un champ de recherche à sa liste ; `st` garde le mot et le filtre. */
function bindSearch(root, st) {
  root.addEventListener('input', e => { if (e.target.dataset.f !== 'q') return; st.q = e.target.value; $('.res', root).innerHTML = results(st.q, st.f, st.raw); });
  root._search = st;
}
/** Redessine les listes visibles après un changement de recette. */
const refreshSearch = () => [$('#view'), ...stack.map(s => s.el)].forEach(r => { const l = $('.res', r); if (l && r._search) l.innerHTML = results(r._search.q, r._search.f, r._search.raw); });
function applyFilter(root, st, el) {
  st.f = el.dataset.k; $$('.chip', root).forEach(c => { const on = c === el; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); });
  $('.res', root).innerHTML = results(st.q, st.f); haptic('light');
}
const mealNow = () => { const h = new Date().getHours(); return fasts(day) ? h < 12 ? 'matin' : h < 21 ? 'gouter' : 'soir' : h < 11 ? 'matin' : h < 15 ? 'midi' : h < 18 ? 'gouter' : 'soir'; };

function addSheet(m) {
  const st = { q: '', f: 'tous' };
  const s = openSheet(`<div class="stick">${searchBox('', 'tous')}${scanBtn}<button class="same quick" data-a="quick">${ICON.bolt}<span>Ajout rapide, si l'aliment manque</span></button></div><div class="res">${results('', 'tous')}</div>`, { title: mealName(m), full: true, right: '<button class="x" data-a="close-sheet">Terminé</button>' });
  bindSearch(s.el, st);
  s.onAction = (a, el) => {
    if (a === 'filter') { applyFilter(s.el, st, el); return true; }
    if (a === 'food') { foodSheet(el.dataset.id, { m }); return true; }
    if (a === 'quick') { quickSheet(m); return true; }
    if (a === 'scan') { scanSheet(m); return true; }
  };
}

/** Fiche d'un aliment. `o.m` : repas ; `o.item` : élément à modifier ; `o.pick` : choix d'un ingrédient. */
function foodSheet(id, o = {}) {
  const x0 = Cat.get(id); if (!x0) return;
  const kn = o.pick ? {} : Calc.knobs(x0), lv = o.item ? { h: o.item.h || 'normal', s: o.item.s || 'normal' } : o.pick ? {} : habits();
  let x = Cat.tune(x0, lv), bread = 0;
  const withBread = !o.item && !o.pick && x.dish && ['soupe', 'salade', 'tajine', 'legumineuse', 'grillade', 'oeuf', 'mine'].includes(x.kind);
  const level = (k, t, map) => kn[k] ? `<div class="knob"><span>${t}</span><div class="seg" role="group" aria-label="${t}">${Object.entries(map).map(([v, l]) => `<button data-a="lv" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div></div>` : '';
  const P = Cat.portions(x), it = o.item;
  let u = it ? Math.max(0, P.findIndex(p => p[0] === it.u)) : o.pick ? P.findIndex(p => p[0] === 'g') : 0;
  if (it && P[u][0] !== it.u) u = P.length - 1;
  let c = it ? (P[u][0] === 'g' ? it.q : it.c) || 1 : P[u][0] === 'g' ? 100 : 1, m = o.m || (it && it.m) || mealNow();
  const grams = () => c * P[u][1];
  const s = openSheet(`<p class="sub">${esc(kindOf(x))}${x.full && x.full !== x.name ? ` · ${esc(x.full)}` : ''}</p>
      <div class="chips units">${P.map(([n, g], i) => `<button class="chip" data-a="unit" data-i="${i}">${n === 'g' ? 'Grammes' : `${esc(cap(n))} <i>${f0(g)} g</i>`}</button>`).join('')}</div>
      <div class="step"><button data-a="less" aria-label="Moins">${ICON.minus}</button><label><input data-f="c" inputmode="decimal" aria-label="Quantité"><span></span></label><button data-a="more" aria-label="Plus">${ICON.plus}</button></div>
      <div class="fact"></div>
      ${level('h', 'Huile et beurre', OIL)}${level('s', 'Sucre', SWEET)}
      ${withBread ? `<div class="knob"><span>Avec du pain <em></em></span><div class="seg" role="group" aria-label="Avec du pain">${[[0, 'Sans'], [.25, '¼'], [.5, '½'], [1, 'Entier']].map(([v, l]) => `<button data-a="bread" data-v="${v}">${l}</button>`).join('')}</div></div>` : ''}
      ${o.pick ? '' : `<div class="chips meals" role="group" aria-label="Repas">${[...new Set([...mealsOf(day), m])].map(k => [k, fasts(day) ? FASTING[k][1] : MEALS_S[k]]).map(([k, l]) => `<button class="chip" data-a="meal" data-m="${k}">${l}</button>`).join('')}</div>`}
      ${x.supp && x.kcal ? '<p class="src">Valeurs moyennes : elles changent un peu selon la marque et le parfum. Scanne le code-barres de ton pot pour avoir les siennes.</p>' : ''}
      ${x.pack && !o.pick ? '<button class="btn soft wide" data-a="label">Corriger l\'étiquette</button>' : ''}
      ${x.dish ? `<details class="recipe"><summary>Ce qu'il y a dans cette quantité</summary><ul></ul><p>${x.mine ? 'Ta recette, pesée crue.' : 'Recette courante, pesée crue. Ta version peut différer.'}</p></details>${o.pick ? '' : `<button class="btn soft wide" data-a="${x.mine ? 'edit-r' : 'adapt'}">${x.mine ? 'Modifier la recette' : 'Adapter à ma façon'}</button>`}` : ''}`,
    { title: esc(x.name), right: `${o.pick ? '' : `<button class="fav ${S.favs.includes(id) ? 'on' : ''}" data-a="fav" aria-label="Favori" aria-pressed="${S.favs.includes(id)}">${ICON.heart}</button>`}<button class="x" data-a="close-sheet">Fermer</button>`,
      foot: `<button class="btn wide" data-a="ok"></button>${it ? '<button class="btn wide danger" data-a="del">Retirer du journal</button>' : ''}` });
  const inp = $('[data-f="c"]', s.el);
  const draw = typing => {
    const g = grams(), v = Calc.scale(x, g);
    $$('[data-a="lv"]', s.el).forEach(b => { const on = b.dataset.v === lv[b.dataset.k]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    $$('[data-a="bread"]', s.el).forEach(b => { const on = +b.dataset.v === bread; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    if (withBread) $('.knob em', $('[data-a="bread"]', s.el).closest('.knob')).textContent = bread ? `+ ${f0(Calc.scale(Cat.get(S.settings.bread), bread * S.settings.khobz).kcal)} kcal` : '';
    if (!typing) inp.value = f1(c).replace(/\s/g, '');
    $('.step span', s.el).textContent = P[u][0] === 'g' ? 'grammes' : `${P[u][0]} · ${f0(g)} g`;
    $$('.units .chip', s.el).forEach((b, i) => { b.classList.toggle('on', i === u); b.setAttribute('aria-pressed', i === u); });
    $$('.meals .chip', s.el).forEach(b => { b.classList.toggle('on', b.dataset.m === m); b.setAttribute('aria-pressed', b.dataset.m === m); });
    $('.fact', s.el).innerHTML = `<div class="kc"><b class="num">${f0(v.kcal)}</b><span>kcal</span></div>${MACROS.map(([k, l]) => `<div class="${k}"><b class="num">${f1(v[k])} g</b><span>${l}</span></div>`).join('')}<div><b class="num">${v.f == null ? '–' : f1(v.f) + ' g'}</b><span>Fibres</span></div>`;
    if (x.dish) $('.recipe ul', s.el).innerHTML = x.parts.map(([k, w]) => [Cat.get(k), w * g / x.weight]).filter(a => a[1] >= .5).sort((a, b) => b[1] - a[1]).map(([a, w]) => `<li><span>${esc(a.name)}</span><b class="num">${f0(w)} g</b></li>`).join('');
    const ok = $('[data-a="ok"]', s.el); ok.disabled = !(g > 0); const label = o.pick ? 'Ajouter à la recette' : it ? 'Enregistrer' : `Ajouter au ${mealName(m).toLowerCase()}`;
    // Safari annule l'appui en cours si le texte du bouton est réécrit, même à l'identique
    if (ok.textContent !== label) ok.textContent = label;
  };
  inp.addEventListener('input', () => { const n = num(inp.value); c = n == null ? 0 : Math.max(0, Math.min(P[u][0] === 'g' ? 5000 : 50, n)); draw(true); });
  inp.addEventListener('focus', () => setTimeout(() => inp.select(), 0));
  inp.addEventListener('blur', () => draw());
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); });
  s.onAction = (a, el) => {
    const g = P[u][0] === 'g', st = g ? 10 : .5;
    if (a === 'unit') { const q = grams(); u = +el.dataset.i; c = P[u][0] === 'g' ? Math.max(1, Math.round(q)) : 1; haptic('light'); draw(); return true; }
    if (a === 'less' || a === 'more') { c = a === 'more' ? Math.floor(c / st + 1.0001) * st : Math.max(st, Math.ceil(c / st - 1.0001) * st); haptic('light'); draw(); return true; }
    if (a === 'lv') { lv[el.dataset.k] = el.dataset.v; x = Cat.tune(x0, lv); haptic('light'); draw(); return true; }
    if (a === 'bread') { bread = +el.dataset.v; haptic('light'); draw(); return true; }
    if (a === 'adapt') { closeSheet(s); recipeSheet(null, x); return true; }
    if (a === 'label') { closeSheet(s); labelSheet(id.slice(2), i => foodSheet(i, o.item ? { m } : o), '', S.products.find(z => z.id === id)); return true; }
    if (a === 'edit-r') { closeSheet(s); recipeSheet(S.recipes.find(z => z.id === id)); return true; }
    if (a === 'meal') { m = el.dataset.m; haptic('light'); draw(); return true; }
    if (a === 'fav') { const on = !S.favs.includes(id); S.favs = on ? [id, ...S.favs] : S.favs.filter(z => z !== id); el.classList.toggle('on', on); el.setAttribute('aria-pressed', on); save(); haptic('light'); return true; }
    if (a === 'del') { closeSheet(s); removeItem(it.id); return true; }
    if (a === 'ok' && o.pick) { const q = Math.round(grams() * 10) / 10; closeSheet(s); o.pick(id, q); return true; }
    if (a === 'ok') {
      const n = Object.assign({ id: it ? it.id : uid(), m, ref: x.id, n: x.name, q: Math.round(grams() * 10) / 10, u: P[u][0], c }, kn.h ? { h: lv.h } : {}, kn.s ? { s: lv.s } : {}, Calc.scale(x, grams()));
      closeSheet(s);
      if (it) { const l = editDay(day).items, i = l.findIndex(z => z.id === it.id); if (i >= 0) l[i] = n; save(); haptic('success'); render(); toast('Modifié'); }
      else { const b = Cat.get(S.settings.bread), q = bread * S.settings.khobz, pu = { .25: ['quart de pain', 1], .5: ['demi-pain', 1], 1: ['pain entier', 1] }[bread];
        addItems(bread ? [n, Object.assign({ id: uid(), m, ref: b.id, n: b.name, q: Math.round(q * 10) / 10, u: pu[0], c: pu[1] }, Calc.scale(b, q))] : [n], `${x.name}${bread ? ' et pain' : ''} ajouté au ${mealName(m).toLowerCase()}`); }
      return true;
    }
  };
  draw();
}

/** Ajout ou modification à la main, sans passer par la table. */
function quickSheet(m, it) {
  const F = [['n', 'Nom', 'Sandwich', 'text'], ['kcal', 'Calories (kcal)', '450', 'decimal'], ['p', 'Protéines (g)', 'facultatif', 'decimal'], ['g', 'Glucides (g)', 'facultatif', 'decimal'], ['l', 'Lipides (g)', 'facultatif', 'decimal']];
  const s = openSheet(`<div class="form">${F.map(([k, l, ph, mode]) => `<label class="${k === 'n' || k === 'kcal' ? 'full' : ''}"><span>${l}</span><input data-k="${k}" inputmode="${mode}" maxlength="80" placeholder="${ph}" value="${it && it[k] != null ? esc(k === 'n' ? it.n : f1(it[k]).replace(/\s/g, '')) : ''}"></label>`).join('')}</div><p class="err" role="alert"></p>`,
    { title: it ? 'Modifier' : 'Ajout rapide', foot: `<button class="btn wide" data-a="ok">${it ? 'Enregistrer' : `Ajouter au ${mealName(m).toLowerCase()}`}</button>${it ? '<button class="btn wide danger" data-a="del">Retirer du journal</button>' : ''}` });
  const val = k => $(`[data-k="${k}"]`, s.el).value.trim();
  s.onAction = a => {
    if (a === 'del') { closeSheet(s); removeItem(it.id); return true; }
    if (a !== 'ok') return false;
    const v = Object.fromEntries(['kcal', 'p', 'g', 'l'].map(k => [k, num(val(k))]));
    if (v.kcal == null || v.kcal < 0 || v.kcal > 5000) { $('.err', s.el).textContent = 'Indique les calories, entre 0 et 5 000.'; $('[data-k="kcal"]', s.el).focus(); return true; }
    ['p', 'g', 'l'].forEach(k => { if (v[k] != null) v[k] = Math.max(0, Math.min(500, v[k])); });
    const n = Object.assign({ id: it ? it.id : uid(), m: it ? it.m : m, ref: null, n: val('n') || 'Ajout rapide', q: it ? it.q : null, u: it ? it.u : '', c: it ? it.c : null, f: it ? it.f : null }, v);
    closeSheet(s);
    if (it) { const l = editDay(day).items, i = l.findIndex(z => z.id === it.id); if (i >= 0) l[i] = n; save(); render(); toast('Modifié'); } else addItems([n], `${n.n} ajouté`);
    return true;
  };
}
function editItem(id) { const it = dayOf(day).items.find(x => x.id === id); if (!it) return; if (it.ref && Cat.get(it.ref)) foodSheet(it.ref, { item: it }); else quickSheet(it.m, it); }
