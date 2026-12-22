/* Mida — recettes personnelles : créer, adapter un plat, modifier. */
'use strict';

/** Éditeur. `r` : recette existante ; `base` : plat de Mida servant de départ. */
function recipeSheet(r, base) {
  const d = r ? JSON.parse(JSON.stringify(r)) : base ? { name: `${base.name}, ma recette`, parts: base.parts.map(p => [p[0], Math.round(p[1])]).filter(p => p[1] > 0), servings: Math.max(1, Math.round(base.weight / base.portions[0][1] * 2) / 2), weight: Math.round(base.weight) } : { name: '', parts: [], servings: 4, weight: null };
  const s = openSheet(`<div class="form rc"><label class="full"><span>Nom</span><input data-k="name" maxlength="80" placeholder="Tajine de maman" value="${esc(d.name)}"></label></div>
      <h3>Ingrédients, pesés crus</h3><div class="card list parts"></div><button class="same quick" data-a="ing">${ICON.plus}<span>Ajouter un ingrédient</span></button>
      <div class="form two"><label><span>Nombre de parts</span><input data-k="servings" inputmode="decimal" maxlength="3" value="${f1(d.servings)}"></label><label><span>Poids cuit (g), facultatif</span><input data-k="weight" inputmode="decimal" maxlength="6" placeholder="si tu l'as pesé" value="${d.weight || ''}"></label></div>
      <p class="src">Le poids cuit sert seulement si tu notes ce plat en grammes. Par part, le calcul est juste sans lui.</p><div class="fact"></div><p class="err" role="alert"></p>`,
    { title: r ? 'Modifier la recette' : 'Nouvelle recette', full: true, foot: `<button class="btn wide" data-a="ok">Enregistrer la recette</button>${r ? '<button class="btn wide danger" data-a="del">Supprimer la recette</button>' : ''}` });
  const read = () => { const v = k => $(`[data-k="${k}"]`, s.el).value; d.name = v('name').trim(); d.servings = Math.min(100, Math.max(1, num(v('servings')) || 1)); d.weight = num(v('weight')) > 0 ? Math.min(100000, num(v('weight'))) : null; };
  const facts = () => {
    read(); const t = Calc.sum(d.parts.map(([c, g]) => Calc.scale(Cat.get(c), g))), n = d.servings;
    $('.fact', s.el).innerHTML = `<div class="kc"><b class="num">${f0(t.kcal / n)}</b><span>kcal par part</span></div>${MACROS.map(([k, l]) => `<div class="${k}"><b class="num">${f1(t[k] / n)} g</b><span>${l}</span></div>`).join('')}<div><b class="num">${f1(t.f / n)} g</b><span>Fibres</span></div>`;
  };
  const draw = () => {
    d.parts = d.parts.filter(p => Cat.get(p[0]));
    $('.parts', s.el).innerHTML = d.parts.map(([c, g], i) => { const x = Cat.get(c); return `<div class="pt"><span>${esc(x.name)}</span><label><input data-i="${i}" inputmode="decimal" maxlength="6" value="${f1(g).replace(/\s/g, '')}" aria-label="Grammes de ${esc(x.name)}"><i>g</i></label><button data-a="rm" data-i="${i}" aria-label="Retirer ${esc(x.name)}">${ICON.trash}</button></div>`; }).join('') || '<p class="none">Ajoute les ingrédients un par un. N\'oublie pas l\'huile.</p>';
    facts();
  };
  s.el.addEventListener('input', e => { const i = e.target.dataset.i; if (i != null) { const g = num(e.target.value); d.parts[i][1] = g > 0 ? Math.min(20000, g) : 0; } facts(); });
  s.onAction = (a, el) => {
    if (a === 'ing') { pickSheet((c, g) => { const p = d.parts.find(z => z[0] === c); if (p) p[1] += g; else d.parts.push([c, g]); draw(); }); return true; }
    if (a === 'rm') { d.parts.splice(+el.dataset.i, 1); draw(); haptic('light'); return true; }
    if (a === 'del') {
      closeSheet(s); const i = S.recipes.findIndex(z => z.id === r.id), [old] = S.recipes.splice(i, 1), fav = S.favs; S.favs = fav.filter(z => z !== r.id);
      const redo = () => { applySettings(); save(); render(); }; redo(); toast('Recette supprimée, ton journal ne change pas', () => { S.recipes.splice(i, 0, old); S.favs = fav; redo(); }); return true;
    }
    if (a === 'ok') {
      read(); d.parts = d.parts.filter(p => p[1] >= .1);
      const err = !d.name ? 'Donne un nom à ta recette.' : !d.parts.length ? 'Ajoute au moins un ingrédient avec son poids.' : '';
      if (err) { $('.err', s.el).textContent = err; $('.err', s.el).scrollIntoView({ block: 'center' }); if (!d.name) $('[data-k="name"]', s.el).focus(); return true; }
      if (r) S.recipes[S.recipes.findIndex(z => z.id === r.id)] = d; else S.recipes.unshift(Object.assign({ id: 'r-' + uid() }, d));
      applySettings(); save(); closeSheet(s); haptic('success'); if (!stack.length) render(); else refreshSearch(); toast(r ? 'Recette modifiée' : 'Recette enregistrée dans Mes recettes'); return true;
    }
  };
  draw();
}

/** Choix d'un ingrédient puis de son poids. */
function pickSheet(done) {
  const st = { q: '', f: 'tous', raw: true };
  const s = openSheet(`<div class="stick">${searchInput('', 'Oignon, huile, poulet cru…')}</div><div class="res">${results('', 'tous', true)}</div>`, { title: 'Ingrédient', full: true });
  bindSearch(s.el, st);
  s.onAction = (a, el) => { if (a !== 'food') return false; foodSheet(el.dataset.id, { pick: (id, g) => { closeSheet(s); done(id, g); } }); return true; };
}
