/* Mida — journal du jour : étoile, repas, semaine. */
'use strict';

/* Étoile à huit branches (khatam) : deux carrés croisés. Le contour se remplit au fil du jour. */
const STAR = (() => {
  const p = [];
  for (let i = 0; i < 16; i++) { const a = -Math.PI / 2 + i * Math.PI / 8, r = i % 2 ? 62 : 81; p.push(`${(90 + r * Math.cos(a)).toFixed(2)} ${(90 + r * Math.sin(a)).toFixed(2)}`); }
  return `M${p.join('L')}Z`;
})();
let lastFill = 0;
function star(kcal, t) {
  const r = t ? Math.min(1, kcal / t.kcal) : 0, left = t ? t.kcal - Math.round(kcal) : 0, from = lastFill; lastFill = r;
  const big = t ? Math.abs(left) : kcal, sub = !t ? 'kcal' : left >= 0 ? 'kcal restantes' : 'kcal au-dessus';
  return `<div class="star" role="img" aria-label="${f0(kcal)} kcal${t ? ` sur ${f0(t.kcal)}` : ''}">
    <svg viewBox="0 0 180 180" aria-hidden="true"><path class="s0" d="${STAR}" pathLength="100"/><path class="s1" d="${STAR}" pathLength="100" stroke-dasharray="${r > 0 ? (r * 100).toFixed(2) : 0} 200" style="--from:${((from - r) * 100).toFixed(2)};${r > 0 ? '' : 'opacity:0'}"/></svg>
    <div><b class="num">${f0(big)}</b><span>${sub}</span></div></div>`;
}
function macroBars(tot, t) {
  return `<div class="macros">${MACROS.map(([k, l]) => `<div class="mc ${k}"><div><span>${l}</span><b class="num">${f0(tot[k])}${t ? `<i> / ${f0(t[k])} g</i>` : '<i> g</i>'}</b></div>
    <div class="bar"><i style="width:${t && t[k] ? Math.min(100, tot[k] / t[k] * 100) : 0}%"></i></div></div>`).join('')}</div>`;
}
function weekStrip() {
  const mon = monday(day);
  return `<div class="week card"><button class="wk" data-a="day" data-d="${dshift(day, -7)}" aria-label="Semaine précédente">${ICON.back}</button>${[0, 1, 2, 3, 4, 5, 6].map(i => {
    const k = dshift(mon, i), t = targetOf(k), kc = Calc.sum(dayOf(k).items).kcal, h = kc ? Math.max(8, Math.min(100, t ? kc / t.kcal * 100 : 60)) : 0;
    return `<button class="wd ${k === day ? 'on' : ''} ${k === today() ? 'now' : ''}" data-a="day" data-d="${k}" aria-label="${esc(cap(DF.format(dparse(k))))}, ${f0(kc)} kcal" ${k === day ? 'aria-current="date"' : ''}><span>${'LMMJVSD'[i]}</span><i><em style="height:${h}%"></em></i><b class="num">${dparse(k).getDate()}</b></button>`;
  }).join('')}<button class="wk" data-a="day" data-d="${dshift(day, 7)}" aria-label="Semaine suivante">${ICON.chev}</button></div>`;
}
const extra = x => `${x.h && x.h !== 'normal' ? (x.h === 'peu' ? ' · peu d\'huile' : ' · riche en huile') : ''}${x.s && x.s !== 'normal' ? { sans: ' · sans sucre', peu: ' · peu sucré', fort: ' · très sucré' }[x.s] : ''}`;
const qty = x => x.u && x.u !== 'g' ? `${(Math.round(x.c * 100) / 100).toLocaleString('fr-FR')} ${esc(x.u)}${x.q ? ` · ${f0(x.q)} g` : ''}` : x.q ? `${f0(x.q)} g` : 'Ajout rapide';
function mealCard(m) {
  const list = dayOf(day).items.filter(x => x.m === m), tot = Calc.sum(list), prev = dayOf(dshift(day, -1)).items.filter(x => x.m === m);
  const pd = !list.length && day <= today() && planned(day), plan = pd && pd.meals[m] && !pd.meals[m].done ? pd.meals[m] : null;
  return `<section class="card meal"><header><h2>${mealName(m)}</h2><span class="num">${list.length ? `${f0(tot.kcal)} kcal` : ''}</span><button class="add" data-a="add" data-m="${m}" aria-label="Ajouter au ${mealName(m).toLowerCase()}">${ICON.plus}</button></header>
    ${list.map(x => `<button class="row" data-a="item" data-id="${esc(x.id)}"><span><b>${esc(x.n)}</b><em>${qty(x)}${extra(x)}</em></span><strong class="num">${f0(x.kcal)}<em>${f0(x.p)} g prot.</em></strong></button>`).join('')}
    ${plan ? `<button class="same" data-a="log-plan" data-m="${m}">${ICON.check}<span>Noter le repas prévu : ${esc(Plan.title(m, plan.t))}</span></button>` : ''}
    ${!list.length && !plan && prev.length ? `<button class="same" data-a="same" data-m="${m}">${ICON.copy}<span>Comme la veille : ${esc(prev.map(x => x.n).join(', '))}</span></button>` : ''}</section>`;
}
function viewJournal() {
  const d = dayOf(day), t = targetOf(day), tot = Calc.sum(d.items);
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches;
  return `<header class="head"><h1>${esc(dname(day))}</h1>${day !== today() ? '<button class="link" data-a="day" data-d="now">Revenir à aujourd\'hui</button>' : ''}</header>
    ${Diag.updateReady() ? '<div class="card note"><p><b>Nouvelle version prête.</b> Tes données restent en place.</p><button class="btn sm" data-a="apply-update">Mettre à jour</button></div>' : ''}
    ${ios && !S.meta.hideInstall ? `<div class="card note"><p><b>Installe Mida.</b> Touche Partager dans Safari, puis « Sur l'écran d'accueil ».</p><button class="btn sm soft" data-a="hide-install">Compris</button></div>` : ''}
    ${weekStrip()}
    ${ramadanNote()}${reviewNote()}
    <section class="card day">${star(tot.kcal, t)}${t || d.items.length ? macroBars(tot, t) : ''}
      ${t ? `<button class="train ${d.train ? 'on' : ''}" data-a="train" aria-pressed="${d.train}">${ICON.dumb}<span><b>${d.train ? 'Jour de séance' : day === today() ? 'Séance aujourd\'hui ?' : 'Séance ce jour-là ?'}</b><em>${d.train ? 'Glucides augmentés pour l\'entraînement' : 'Touche pour augmenter les glucides'}</em></span></button>${actRows()}`
      : `<div class="ask"><p>Indique ta taille, ton poids et ton but : Mida calcule tes calories et tes protéines.</p><button class="btn" data-a="go-profile">Calculer mon objectif</button></div>`}</section>
    ${mealsOf(day).map(mealCard).join('')}`;
}

/** Ajoute des éléments au jour affiché. */
function addItems(list, msg) {
  const k = day, ids = list.map(x => x.id);
  editDay(k).items.push(...list); save(); haptic('success'); render();
  toast(msg, () => { S.days[k].items = S.days[k].items.filter(x => !ids.includes(x.id)); save(); render(); });
}
function sameAsBefore(m) {
  const l = dayOf(dshift(day, -1)).items.filter(x => x.m === m).map(x => Object.assign({}, x, { id: uid() }));
  if (l.length) addItems(l, `${mealName(m)} repris de la veille`);
}
function removeItem(id) {
  const k = day, items = S.days[k].items, i = items.findIndex(x => x.id === id); if (i < 0) return;
  const [x] = items.splice(i, 1); save(); render();
  toast(`${x.n} retiré`, () => { S.days[k].items.splice(i, 0, x); save(); render(); });
}
