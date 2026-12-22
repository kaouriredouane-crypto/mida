/* Mida — recherche, liste des aliments, choix d'une quantité. */
'use strict';

const kindOf = x => x.dish ? 'Plat maison' : x.group;
const foodRow = x => { const [n, g] = Cat.portions(x)[0], q = n === 'g' ? 100 : g, v = Calc.scale(x, q); return `<button class="row" data-a="food" data-id="${esc(x.id)}"><span><b>${esc(x.name)}</b><em>${n === 'g' ? '100 g' : `1 ${esc(n)} · ${f0(g)} g`}</em></span><strong class="num">${f0(v.kcal)}<em>${f0(v.p)} g prot.</em></strong></button>`; };

/** Aliments déjà notés, des plus fréquents et récents aux plus anciens. */
function usage() {
  const u = new Map();
  Object.keys(S.days).sort().slice(-60).forEach((k, i, all) => S.days[k].items.forEach(x => { if (x.ref) u.set(x.ref, (u.get(x.ref) || 0) + 1 + i / all.length); }));
  return u;
}
const FILTERS = [['tous', 'Tous'], ['plats', 'Plats maison'], ['favoris', 'Favoris'], ['g2', 'Fruits et légumes'], ['g4', 'Viandes, œufs, poissons'], ['g5', 'Laitages'], ['g3', 'Céréales et pain'], ['g6', 'Boissons'], ['g7', 'Sucré']];
const shelf = { q: '', f: 'tous' }; // recherche de l'onglet Aliments
function results(q, f) {
  const u = usage(), only = f === 'plats' ? x => x.dish : f === 'favoris' ? x => S.favs.includes(x.id) : /^g\d/.test(f) ? x => x.gr === +f.slice(1) : null;
  if (Cat.norm(q)) { const r = Cat.search(q, { boost: id => (u.has(id) ? 15 : 0) + (S.favs.includes(id) ? 10 : 0), only }); return r.length ? `<div class="list card">${r.map(foodRow).join('')}</div>` : `<div class="none"><b>Rien pour « ${esc(q)} »</b><p>Essaie un mot plus simple, ou note les calories de l'étiquette avec l'ajout rapide.</p></div>`; }
  const block = (t, l) => l.length ? `<h3>${t}</h3><div class="list card">${l.map(foodRow).join('')}</div>` : '';
  if (f === 'favoris') return block('Favoris', S.favs.map(Cat.get).filter(Boolean)) || '<div class="none"><b>Pas encore de favori</b><p>Ouvre un aliment et touche le cœur pour le retrouver ici.</p></div>';
  if (f === 'plats') return block('Plats maison', Cat.dishes);
  if (only) return block('Courants', Cat.foods.filter(x => x.common && only(x)));
  const rec = [...u].sort((a, b) => b[1] - a[1]).slice(0, 8).map(a => Cat.get(a[0])).filter(Boolean);
  return block('Tes habitudes', rec) + block('Plats maison', Cat.dishes) + block('Aliments courants', Cat.foods.filter(x => x.common));
}
const searchBox = (q, f) => `<div class="search">${ICON.search}<input type="search" data-f="q" value="${esc(q)}" placeholder="Harira, œuf, riz…" aria-label="Chercher un aliment" autocomplete="off" autocorrect="off" enterkeyhint="search"></div>
  <div class="chips">${FILTERS.map(([k, l]) => `<button class="chip ${k === f ? 'on' : ''}" data-a="filter" data-k="${k}" aria-pressed="${k === f}">${l}</button>`).join('')}</div>`;
function viewFoods() {
  return `<header class="head"><h1>Aliments</h1></header>${searchBox(shelf.q, shelf.f)}<div class="res">${results(shelf.q, shelf.f)}</div>
    <p class="src">Aliments : table Ciqual 2025 © Anses, <a href="https://creativecommons.org/licenses/by/4.0/deed.fr" target="_blank" rel="noopener">CC BY 4.0</a>. Plats maison : estimations calculées par Mida depuis leurs ingrédients.</p>`;
}
/** Relie un champ de recherche à sa liste ; `st` garde le mot et le filtre. */
function bindSearch(root, st) {
  root.addEventListener('input', e => { if (e.target.dataset.f !== 'q') return; st.q = e.target.value; $('.res', root).innerHTML = results(st.q, st.f); });
}
function applyFilter(root, st, el) {
  st.f = el.dataset.k; $$('.chip', root).forEach(c => { const on = c === el; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); });
  $('.res', root).innerHTML = results(st.q, st.f); haptic('light');
}
const mealNow = () => { const h = new Date().getHours(); return h < 11 ? 'matin' : h < 15 ? 'midi' : h < 18 ? 'gouter' : 'soir'; };

function addSheet(m) {
  const st = { q: '', f: 'tous' };
  const s = openSheet(`<div class="stick">${searchBox('', 'tous')}<button class="same quick" data-a="quick">${ICON.bolt}<span>Ajout rapide, si l'aliment manque</span></button></div><div class="res">${results('', 'tous')}</div>`, { title: MEALS[m], full: true, right: '<button class="x" data-a="close-sheet">Terminé</button>' });
  bindSearch(s.el, st);
  s.onAction = (a, el) => {
    if (a === 'filter') { applyFilter(s.el, st, el); return true; }
    if (a === 'food') { foodSheet(el.dataset.id, { m }); return true; }
    if (a === 'quick') { quickSheet(m); return true; }
  };
}

/** Fiche d'un aliment. `o.m` : repas ; `o.item` : élément déjà noté à modifier. */
function foodSheet(id, o = {}) {
  const x = Cat.get(id); if (!x) return;
  const P = Cat.portions(x), it = o.item;
  let u = it ? Math.max(0, P.findIndex(p => p[0] === it.u)) : 0;
  if (it && P[u][0] !== it.u) u = P.length - 1;
  let c = it ? (P[u][0] === 'g' ? it.q : it.c) || 1 : P[0][0] === 'g' ? 100 : 1, m = o.m || (it && it.m) || mealNow();
  const grams = () => c * P[u][1];
  const s = openSheet(`<p class="sub">${esc(kindOf(x))}${x.full && x.full !== x.name ? ` · ${esc(x.full)}` : ''}</p>
      <div class="chips units">${P.map(([n, g], i) => `<button class="chip" data-a="unit" data-i="${i}">${n === 'g' ? 'Grammes' : `${esc(cap(n))} <i>${f0(g)} g</i>`}</button>`).join('')}</div>
      <div class="step"><button data-a="less" aria-label="Moins">${ICON.minus}</button><label><input data-f="c" inputmode="decimal" aria-label="Quantité"><span></span></label><button data-a="more" aria-label="Plus">${ICON.plus}</button></div>
      <div class="fact"></div>
      <div class="chips meals" role="group" aria-label="Repas">${Object.entries(MEALS_S).map(([k, l]) => `<button class="chip" data-a="meal" data-m="${k}">${l}</button>`).join('')}</div>
      ${x.dish ? `<details class="recipe"><summary>Ce qu'il y a dans cette quantité</summary><ul></ul><p>Recette courante, pesée crue. Ta version peut différer, surtout par l'huile, le sucre ou le beurre.</p></details>` : ''}`,
    { title: esc(x.name), right: `<button class="fav ${S.favs.includes(id) ? 'on' : ''}" data-a="fav" aria-label="Favori" aria-pressed="${S.favs.includes(id)}">${ICON.heart}</button><button class="x" data-a="close-sheet">Fermer</button>`,
      foot: `<button class="btn wide" data-a="ok"></button>${it ? '<button class="btn wide danger" data-a="del">Retirer du journal</button>' : ''}` });
  const inp = $('[data-f="c"]', s.el);
  const draw = typing => {
    const g = grams(), v = Calc.scale(x, g);
    if (!typing) inp.value = f1(c).replace(/\s/g, '');
    $('.step span', s.el).textContent = P[u][0] === 'g' ? 'grammes' : `${P[u][0]} · ${f0(g)} g`;
    $$('.units .chip', s.el).forEach((b, i) => { b.classList.toggle('on', i === u); b.setAttribute('aria-pressed', i === u); });
    $$('.meals .chip', s.el).forEach(b => { b.classList.toggle('on', b.dataset.m === m); b.setAttribute('aria-pressed', b.dataset.m === m); });
    $('.fact', s.el).innerHTML = `<div class="kc"><b class="num">${f0(v.kcal)}</b><span>kcal</span></div>${MACROS.map(([k, l]) => `<div class="${k}"><b class="num">${f1(v[k])} g</b><span>${l}</span></div>`).join('')}<div><b class="num">${v.f == null ? '–' : f1(v.f) + ' g'}</b><span>Fibres</span></div>`;
    if (x.dish) $('.recipe ul', s.el).innerHTML = x.parts.map(([k, w]) => [Cat.get(k), w * g / x.weight]).filter(a => a[1] >= .5).sort((a, b) => b[1] - a[1]).map(([a, w]) => `<li><span>${esc(a.name)}</span><b class="num">${f0(w)} g</b></li>`).join('');
    const ok = $('[data-a="ok"]', s.el); ok.disabled = !(g > 0); ok.textContent = it ? 'Enregistrer' : `Ajouter au ${MEALS[m].toLowerCase()}`;
  };
  inp.addEventListener('input', () => { const n = num(inp.value); c = n == null ? 0 : Math.max(0, Math.min(P[u][0] === 'g' ? 5000 : 50, n)); draw(true); });
  inp.addEventListener('focus', () => setTimeout(() => inp.select(), 0));
  inp.addEventListener('blur', () => draw());
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); });
  s.onAction = (a, el) => {
    const g = P[u][0] === 'g', st = g ? 10 : .5;
    if (a === 'unit') { const q = grams(); u = +el.dataset.i; c = P[u][0] === 'g' ? Math.max(1, Math.round(q)) : 1; haptic('light'); draw(); return true; }
    if (a === 'less' || a === 'more') { c = a === 'more' ? Math.floor(c / st + 1.0001) * st : Math.max(st, Math.ceil(c / st - 1.0001) * st); haptic('light'); draw(); return true; }
    if (a === 'meal') { m = el.dataset.m; haptic('light'); draw(); return true; }
    if (a === 'fav') { const on = !S.favs.includes(id); S.favs = on ? [id, ...S.favs] : S.favs.filter(z => z !== id); el.classList.toggle('on', on); el.setAttribute('aria-pressed', on); save(); haptic('light'); return true; }
    if (a === 'del') { closeSheet(s); removeItem(it.id); return true; }
    if (a === 'ok') {
      const n = Object.assign({ id: it ? it.id : uid(), m, ref: x.id, n: x.name, q: Math.round(grams() * 10) / 10, u: P[u][0], c }, Calc.scale(x, grams()));
      closeSheet(s);
      if (it) { const l = editDay(day).items, i = l.findIndex(z => z.id === it.id); if (i >= 0) l[i] = n; save(); haptic('success'); render(); toast('Modifié'); }
      else { addItems([n], `${x.name} ajouté au ${MEALS[m].toLowerCase()}`); }
      return true;
    }
  };
  draw();
}

/** Ajout ou modification à la main, sans passer par la table. */
function quickSheet(m, it) {
  const F = [['n', 'Nom', 'Sandwich', 'text'], ['kcal', 'Calories (kcal)', '450', 'decimal'], ['p', 'Protéines (g)', 'facultatif', 'decimal'], ['g', 'Glucides (g)', 'facultatif', 'decimal'], ['l', 'Lipides (g)', 'facultatif', 'decimal']];
  const s = openSheet(`<div class="form">${F.map(([k, l, ph, mode]) => `<label class="${k === 'n' || k === 'kcal' ? 'full' : ''}"><span>${l}</span><input data-k="${k}" inputmode="${mode}" maxlength="80" placeholder="${ph}" value="${it && it[k] != null ? esc(k === 'n' ? it.n : f1(it[k]).replace(/\s/g, '')) : ''}"></label>`).join('')}</div><p class="err" role="alert"></p>`,
    { title: it ? 'Modifier' : 'Ajout rapide', foot: `<button class="btn wide" data-a="ok">${it ? 'Enregistrer' : `Ajouter au ${MEALS[m].toLowerCase()}`}</button>${it ? '<button class="btn wide danger" data-a="del">Retirer du journal</button>' : ''}` });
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
