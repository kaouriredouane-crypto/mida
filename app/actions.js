/* Mida — gestes et démarrage. */
'use strict';

const actions = {
  day: el => { day = el.dataset.d === 'now' ? today() : el.dataset.d; if (el.dataset.go) { setTab('journal'); return; } haptic('light'); render(); },
  add: el => addSheet(el.dataset.m),
  item: el => editItem(el.dataset.id),
  same: el => sameAsBefore(el.dataset.m),
  train: () => { const d = editDay(day); d.train = !d.train; d.set = true; save(); haptic('medium'); render(); },
  act: el => actSheet(el.dataset.id),
  'log-plan': el => logMeal(day, el.dataset.m),
  'mn-log': el => logMeal(menuDate(), el.dataset.m),
  'mn-day': el => { menuDay = +el.dataset.i; haptic('light'); render(); },
  'mn-week': el => { menuWeek = +el.dataset.v; menuDay = null; haptic('light'); render(); },
  'mn-make': () => makeWeek(),
  'mn-set': () => menuSettings(),
  'mn-meal': el => mealSheet(menuDate(), el.dataset.m),
  ...ramadanActions,
  scan: () => scanSheet(null),
  weigh: el => weighSheet(el.dataset.d),
  'tr-range': el => { trackRange = el.dataset.v; haptic('light'); render(); },
  'tr-list': () => measuresSheet(),
  'tr-ok': () => decide(true),
  'tr-no': () => decide(false),
  'tr-fonte': () => $('#imp-f').click(),
  'go-track': () => setTab('suivi'),
  'mn-shop': () => shopSheet(),
  'new-recipe': () => recipeSheet(null),
  food: el => foodSheet(el.dataset.id),
  filter: el => applyFilter($('#view'), shelf, el),
  'go-profile': () => setTab('profil'),
  'hide-install': () => { S.meta.hideInstall = true; save(); render(); },
  'apply-update': () => { flush().then(() => Diag.applyUpdate()); },
  undo: () => { const f = undoFn; undoFn = null; $('#toast').hidden = true; if (f) { f(); haptic('light'); } },
  'close-sheet': el => closeSheet(stack.find(s => s.el.contains(el))),
  set: el => {
    const { k, v } = el.dataset;
    if (k === 'haptics') { S.settings.haptics = !S.settings.haptics; applySettings(); } else if (['oil', 'sugar', 'bread'].includes(k)) S.settings[k] = v; else S.profile[k] = k === 'sessions' ? +v : v;
    save(); haptic('light'); const y = window.scrollY; render(); window.scrollTo(0, y);
    const same = $$(`[data-a="set"][data-k="${k}"]`).find(b => b.dataset.v === v); if (same) same.focus({ preventScroll: true });
  },
  export: exportData,
  import: () => $('#imp').click(),
  diag: () => openSheet(`<ul class="log">${Diag.list().map(x => `<li><b>${esc(x.w)}</b> ${esc(x.m)}${x.n ? ` (${x.n} fois)` : ''}</li>`).join('')}</ul>`, { title: 'Journal des erreurs' }),
  reset: () => confirmSheet('Tout effacer ?', 'Ton journal, tes menus, ton profil, tes pesées, tes recettes, tes produits et tes favoris seront supprimés de ce téléphone.', 'Tout effacer', () => { const old = S; S = defaults(); applySettings(); save(true); render(); toast('Tout est effacé', () => { S = old; applySettings(); save(true); render(); }); }, true),
};
document.addEventListener('click', ev => {
  const t = ev.target.closest('.tab'); if (t) { setTab(t.dataset.tab); return; }
  const el = ev.target.closest('[data-a]'); if (!el || el.disabled) return;
  const top = stack[stack.length - 1], a = el.dataset.a;
  if (top && top.el.contains(el) && top.onAction && top.onAction(a, el)) return;
  if (actions[a]) actions[a](el);
});
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && stack.length) closeSheet(); });
document.addEventListener('input', ev => { if (ev.target.dataset.f === 'pf') setNumber(ev.target); if (ev.target.dataset.f === 'khobz') setKhobz(ev.target); });
document.addEventListener('change', ev => { if (['imp', 'imp-f'].includes(ev.target.id) && ev.target.files[0]) { importFile(ev.target.files[0]); ev.target.value = ''; } });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { flush(); return; }
  // l'app reste ouverte la nuit : au matin, elle passe au nouveau jour
  if (seenToday !== today()) { if (day === seenToday) day = today(); seenToday = today(); if (!stack.length) render(); }
  syncFromStore();
});

(async () => {
  let d = null;
  try { d = await Store.load(); } catch (e) { Diag.add('lecture des données', e); }
  S = Store.sanitize(d, defaults); applySettings();
  bindSearch($('#view'), shelf);
  render(true); document.body.classList.add('ready');
  Diag.onUpdate = () => { if (tab === 'journal' && !stack.length) render(); };
  Diag.watch();
})();
