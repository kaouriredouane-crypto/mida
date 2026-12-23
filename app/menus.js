/* Mida — menus de la semaine, remplacement d'un repas, liste de courses. */
'use strict';

let menuWeek = 0, menuDay = null; // 0 : cette semaine, 1 : la prochaine
const menuMon = () => dshift(monday(today()), menuWeek * 7);
const todayIdx = () => (dparse(today()).getDay() + 6) % 7;
const firstDay = () => menuWeek ? 0 : todayIdx();
const menuIdx = () => menuDay == null ? firstDay() : menuDay;
const menuDate = () => dshift(menuMon(), menuIdx());
const TRAIN_DAYS = { 0: [], 1: [2], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };
const trainDays = () => S.plan.train || TRAIN_DAYS[S.profile.sessions] || [];
const DAYS_L = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

/** 1.25 → « 1 ¼ » */
const frac = n => { const w = Math.floor(n + .001), r = { 25: '¼', 50: '½', 75: '¾' }[Math.round((n - w) * 100)]; return r ? `${w || ''}${w ? ' ' : ''}${r}` : f1(n); };
const plural = (s, n) => n < 2 ? s : s.replace(/^(.*?)(?= (?:à|de|d'|en|sans|au|aux)[ ]?|$)/, a => a.split(' ').map(w => /[sxz]$|^ou$/.test(w) ? w : w + 's').join(' '));
const shortName = x => isWhey(x) ? 'whey' : x.name.toLowerCase().replace(/ nature.*$| \(.*\)$| (cru|crue|en boîte)$/g, '').replace(/^khobz blanc$/, 'khobz').replace(/^datte sèche$/, 'datte');
/** « 2 œufs durs », « 1 cuillère à soupe d'huile d'olive ». Le plat principal, déjà en titre, donne seulement sa quantité. */
function phrase(i, title) {
  const x = Cat.get(i.ref), n = frac(i.c), name = shortName(x), of = /^([aeéèiouyœ]|huile)/.test(name) ? 'd\'' : 'de ';
  if (i.ref === title && i.u !== 'œuf') return `${n} ${plural(i.u, i.c)}`;
  if (/^d-khobz/.test(i.ref)) return `${n} ${plural('quart', i.c)} de ${name}`;
  if (i.u === 'fruit' || Cat.norm(name).startsWith(Cat.norm(i.u))) return `${n} ${plural(name, i.c)}`;
  if (x.kind === 'boisson') return `${n} ${plural(i.u, i.c)} de ${name}`;
  return `${n} ${plural(i.u, i.c)} ${of}${name}`;
}

/** Whey des menus : le pot scanné s'il y en a un, sinon les valeurs moyennes KRC Nutrition. */
const isWhey = x => !!x && (/^s-whey/.test(x.id) || (!!x.pack && x.p >= 60 && /\b(whey|isolate?|proteine?s?)\b/.test(x.key)));
function myWhey() { const x = Cat.packs.find(isWhey), sv = x && x.srv >= 15 && x.srv <= 60; return x ? { ref: x.id, u: sv ? 'portion' : 'dose', g: sv ? x.srv : 30 } : { ref: 's-whey-krc', u: 'dose', g: 30 }; }
/** Réglages passés au calcul des menus. */
function planOpts(mon) {
  const prev = S.plan.weeks[dshift(mon, -7)], recent = prev ? prev.days.filter(Boolean).flatMap(d => Object.values(d.meals)).filter(m => m.cook).map(m => m.t) : [];
  return Object.assign(habits(), { bread: S.settings.bread, khobz: S.settings.khobz, cooks: S.plan.cooks, friday: S.plan.couscous === 'ven', nocous: S.plan.couscous === 'non', dry: !S.plan.sugar, whey: S.plan.whey ? myWhey() : null, train: trainDays(), no: S.plan.no, favs: S.favs, recent, from: mon === monday(today()) ? todayIdx() : 0, target: i => target(trainDays().includes(i), dshift(mon, i)), fast: i => fasts(dshift(mon, i)) });
}
const planTarget = (k, d) => target(d.train, k);
const planItems = m => (m ? m.items : []).filter(i => Cat.get(i.ref));
const planSum = l => Plan.total(l, habits());

function makeWeek() {
  const mon = menuMon(), old = S.plan.weeks[mon], days = Plan.week(planOpts(mon));
  // les jours passés et les repas déjà notés restent
  if (old) old.days.forEach((d, i) => { if (!d) return; if (!days[i]) days[i] = d; else Plan.MEALS.forEach(m => { if (d.meals[m] && d.meals[m].done) days[i].meals[m] = d.meals[m]; }); });
  S.plan.weeks[mon] = { days, got: {} }; save(); haptic('success'); render(true); window.scrollTo(0, 0);
  toast(old ? 'Semaine refaite' : 'Menus prêts', () => { if (old) S.plan.weeks[mon] = old; else delete S.plan.weeks[mon]; save(); render(); });
}

function menuCard(k, d, m) {
  const e = d.meals[m]; if (!e) return '';
  const l = planItems(e), v = planSum(l), tag = e.cook ? `<i class="tag">${ICON.pot}À cuisiner</i>` : e.left != null ? `<i class="tag soft">Reste de ${DAYS_L[e.left].toLowerCase()}</i>` : '';
  return `<section class="card plan ${e.done ? 'done' : ''}"><button class="pl" data-a="mn-meal" data-m="${m}"><span class="when">${(d.fast ? FASTING[m][0] : MEALS[m])}${tag}</span><b>${esc(Plan.title(m, e.t))}</b>
      <em>${esc(l.map(i => phrase(i, e.t)).join(', '))}</em></button>
    <footer><span class="num">${f0(v.kcal)} kcal · ${f0(v.p)} g prot.</span>${e.done ? `<span class="ok">${ICON.check}Noté</span>` : k <= today() ? `<button class="btn sm" data-a="mn-log" data-m="${m}">Noter</button>` : `<button class="btn sm soft" data-a="mn-meal" data-m="${m}">Changer</button>`}</footer></section>`;
}
function balanceCard(w) {
  const q = Plan.balance(w.days), row = (l, v, r, ok) => `<li><span>${l}<em>${r}</em></span><b class="num ${ok ? '' : 'low'}">${v}</b></li>`, n = x => `${x} repas`;
  return `<h3>Équilibre de la semaine</h3><section class="card bal"><ul>${row('Poisson', n(q.fish), `Repère : 2, dont un gras${q.oily ? '' : ' (aucun gras prévu)'}`, q.fish >= 2 && q.oily)}${row('Légumes secs', n(q.pulse), 'Repère : au moins 2', q.pulse >= 2)}${row('Bœuf, agneau', `${f0(q.red)} g`, 'Repère : 500 g au plus', q.red <= 500)}</ul></section>
    <p class="src">Par personne, sur les jours de ce menu. Repères de <a href="https://www.sante.fr/les-recommandations-sur-lalimentation-lactivite-physique-et-la-sedentarite" target="_blank" rel="noopener">Santé publique France</a>.</p>`;
}
function viewMenus() {
  const head = (r = '') => `<header class="head"><h1>Menus</h1>${r}</header>`;
  if (!target(false)) return `${head()}<section class="card goal"><h2>Il me faut ton objectif</h2><p>Les menus suivent tes calories et tes protéines. Remplis d'abord ton profil.</p><button class="btn wide" data-a="go-profile">Remplir mon profil</button></section>`;
  const mon = menuMon(), w = S.plan.weeks[mon], i = menuIdx(), d = w && w.days[i], k = menuDate();
  const weeks = `<div class="seg wks" role="group" aria-label="Semaine">${[[0, 'Cette semaine'], [1, 'Semaine prochaine']].map(([v, l]) => `<button class="${v === menuWeek ? 'on' : ''}" data-a="mn-week" data-v="${v}" aria-pressed="${v === menuWeek}">${l}</button>`).join('')}</div>`;
  const gear = `<button class="gear" data-a="mn-set" aria-label="Réglages des menus">${ICON.gear}</button>`;
  if (!w) return `${head(gear)}${weeks}<section class="card goal start"><h2>${menuWeek ? 'Prépare la semaine prochaine' : 'Tes repas, prêts d\'avance'}</h2>
      <p>Mida compose tes repas ${menuWeek || !todayIdx() ? 'du lundi au dimanche' : `jusqu'à dimanche`}, à ton objectif, avec ${S.plan.cooks} plats à cuisiner${S.plan.couscous === 'ven' ? ' et le couscous du vendredi' : ''}. Tu peux changer chaque repas.</p>
      <button class="btn wide" data-a="mn-make">Créer mes menus</button><button class="btn wide soft" data-a="mn-set">Régler avant</button></section>`;
  const strip = `<div class="week card">${DAYS_L.map((n, j) => { const x = w.days[j], date = dshift(mon, j), ms = x ? Object.values(x.meals) : [], done = ms.length ? ms.filter(e => e.done).length / ms.length * 100 : 0;
    return `<button class="wd ${j === i ? 'on' : ''} ${date === today() ? 'now' : ''}" data-a="mn-day" data-i="${j}" ${x ? '' : 'disabled'} aria-label="${n}${x && x.train ? ', jour de séance' : ''}" ${j === i ? 'aria-current="date"' : ''}><span>${n[0]}</span><i><em style="height:${done}%"></em></i><b class="num">${dparse(date).getDate()}</b><u class="${x && x.train ? 'tr' : ''}"></u></button>`; }).join('')}</div>`;
  if (!d) return `${head(gear)}${weeks}${strip}<div class="none"><b>Pas de menu ce jour-là</b></div>`;
  const tot = planSum(Plan.MEALS.flatMap(m => planItems(d.meals[m]))), T = planTarget(k, d), left = shopList().reduce((a, x) => a + x.list.filter(z => !z.got && x.aisle !== 'À vérifier au placard').length, 0);
  const fromNow = w.days.filter((x, j) => x && dshift(mon, j) >= today()), off = fromNow.some(x => Object.values(x.meals).some(e => !e.done && e.items.some(z => (!S.plan.sugar && Plan.sugary(z.ref)) || (S.plan.couscous === 'non' && Plan.isCous(z.ref)))));
  const stale = w.days.some((x, j) => x && dshift(mon, j) >= today() && !!x.fast !== fasts(dshift(mon, j)));
  return `${head(gear)}${weeks}${strip}${off && !stale ? '<div class="card note"><p><b>Ces menus ne suivent plus tes réglages.</b> Refais la semaine pour enlever ce que tu ne manges pas.</p><button class="btn sm" data-a="mn-make">Refaire</button></div>' : ''}${stale ? '<div class="card note"><p><b>Tes jours de jeûne ont changé.</b> Refais la semaine pour adapter les repas.</p><button class="btn sm" data-a="mn-make">Refaire</button></div>' : ''}
    <button class="card shopb" data-a="mn-shop">${ICON.cart}<span><b>Liste de courses</b><em>${left ? `${left} article${left > 1 ? 's' : ''} à prendre` : 'Tout est pris'}${S.plan.people > 1 ? ` · ${S.plan.people} personnes` : ''}</em></span>${ICON.chev}</button>
    <section class="card day pday"><div class="pd"><h2>${k === today() ? 'Aujourd\'hui' : `${DAYS_L[i]} ${dparse(k).getDate()}`}</h2><span class="num">${f0(tot.kcal)}${T ? ` / ${f0(T.kcal)}` : ''} kcal</span></div>${d.train ? `<p class="tline">${ICON.dumb}Jour de séance : plus de glucides</p>` : ''}${macroBars(tot, T)}</section>
    ${Plan.MEALS.map(m => menuCard(k, d, m)).join('')}
    ${balanceCard(w)}`;
}

/** Note un repas prévu dans le journal du jour `k`. */
function logMeal(k, m) {
  const d = planned(k), e = d && d.meals[m]; if (!e || e.done) return;
  const h = habits(), items = planItems(e).map(i => { const x = Cat.tune(Cat.get(i.ref), h), kn = Calc.knobs(x); return Object.assign({ id: uid(), m, ref: x.id, n: x.name, q: i.q, u: i.u, c: i.c }, kn.h ? { h: h.h } : {}, kn.s ? { s: h.s } : {}, Calc.scale(x, i.q)); });
  if (!items.length) return;
  const had = S.days[k], ids = items.map(x => x.id); editDay(k).items.push(...items); e.done = true; save(); haptic('success'); render();
  toast(`${mealName(m, k)} noté`, () => { delete e.done; if (had) S.days[k].items = S.days[k].items.filter(x => !ids.includes(x.id)); else delete S.days[k]; save(); render(); });
}

/** Détail d'un repas prévu et autres idées. */
function mealSheet(k, m) {
  const mon = monday(k), i = (dparse(k).getDay() + 6) % 7, w = S.plan.weeks[mon], d = w && w.days[i], e = d && d.meals[m]; if (!e) return;
  const o = planOpts(mon), T = planTarget(k, d), alts = e.done || !T ? [] : Plan.options(d, m, T, o), main = m === 'midi' || m === 'soir', l = planItems(e), v = planSum(l);
  const line = x => { const z = Plan.total(x.items, o), rest = planItems(x).slice(1).map(y => shortName(Cat.get(y.ref))); return `<b>${esc(Plan.title(m, x.t))}</b><em>${esc(main ? rest.length ? `avec ${rest.join(', ')}` : 'plat complet' : planItems(x).map(y => shortName(Cat.get(y.ref))).join(', '))}</em></span><strong class="num">${f0(z.kcal)}<em>${f0(z.p)} g prot.</em></strong>`; };
  const x0 = main && Cat.get(e.t), rec = x0 && Cat.tune(x0, habits()), n = S.plan.people;
  const pot = rec && e.cook ? w.days.filter(Boolean).flatMap((z, j) => Plan.MEALS.map(q => z.meals[q]).filter(q => q && q.t === e.t && (q === e || q.left === i))).reduce((a, q) => a + (q.items.find(z => z.ref === e.t) || { q: 0 }).q, 0) * n : 0;
  const s = openSheet(`<div class="card list">${l.map(y => { const f = Cat.tune(Cat.get(y.ref), o); return `<div class="row"><span><b>${esc(f.name)}</b><em>${frac(y.c)} ${esc(plural(y.u, y.c))} · ${f0(y.q)} g</em></span><strong class="num">${f0(Calc.scale(f, y.q).kcal)}<em>${f0(Calc.scale(f, y.q).p)} g prot.</em></strong></div>`; }).join('')}</div>
      <p class="mtot num">${f0(v.kcal)} kcal · ${f0(v.p)} g de protéines${e.left != null ? ` · cuisiné ${DAYS_L[e.left].toLowerCase()}` : ''}</p>
      ${pot ? `<details class="recipe"><summary>Quoi mettre dans la marmite</summary><ul>${rec.parts.map(([c, g]) => [Cat.get(c), g * pot / rec.weight]).filter(a => a[1] >= 1).sort((a, b) => b[1] - a[1]).map(([a, g]) => `<li><span>${esc(a.name)}</span><b class="num">${f0(g)} g</b></li>`).join('')}</ul><p>Poids crus, pour tous les repas prévus avec ce plat${n > 1 ? `, ${n} personnes` : ''}.</p></details>` : ''}
      ${alts.length ? `<h3>Remplacer par</h3><div class="card list">${alts.map((x, j) => `<button class="row" data-a="use" data-i="${j}"><span>${line(x)}</button>`).join('')}</div>` : ''}
      ${main && !e.done && Plan.mains.includes(e.t) ? '<button class="btn wide danger" data-a="ban">Ne plus me proposer ce plat</button>' : ''}`,
    { title: `${(d.fast ? FASTING[m][0] : MEALS[m])}, ${DAYS_L[i].toLowerCase()}`, foot: !e.done && k <= today() ? '<button class="btn wide" data-a="log">Noter dans mon journal</button>' : '' });
  const put = (x, msg, undo2) => {
    const old = JSON.stringify(w.days); d.meals[m] = x;
    // le reste du lendemain suit le plat cuisiné
    if (x.cook) w.days.forEach((z, j) => z && ['midi', 'soir'].forEach(q => { const r = z.meals[q]; if (r && r.left === i && r.t === e.t && !r.done) z.meals[q] = Plan.adapt(z, q, x.t, i, planTarget(dshift(mon, j), z), o); }));
    save(); closeSheet(s); haptic('success'); render(); toast(msg, () => { w.days = JSON.parse(old); if (undo2) undo2(); save(); render(); });
  };
  s.onAction = (a, el) => {
    if (a === 'use') { const x = alts[+el.dataset.i]; put(x, x.cook ? 'Plat changé, le reste du lendemain aussi' : 'Repas changé'); return true; }
    if (a === 'ban') { if (!alts.length) { toast('Garde au moins un plat'); return true; } S.plan.no.push(e.t); put(alts[0], `${Plan.title(m, e.t)} ne sera plus proposé`, () => { S.plan.no = S.plan.no.filter(z => z !== e.t); }); return true; }
    if (a === 'log') { closeSheet(s); logMeal(k, m); return true; }
  };
}

function menuSettings() {
  const s = openSheet('<div class="set"></div>', { title: 'Réglages des menus', foot: `<button class="btn wide" data-a="again">${S.plan.weeks[menuMon()] ? 'Refaire la semaine' : 'Créer mes menus'}</button>` });
  const row = (k, l, opts, v, hint = '') => `<h3>${l}</h3><div class="seg" role="group" aria-label="${l}">${opts.map(([o, t]) => `<button class="${o === v ? 'on' : ''}" data-a="opt" data-k="${k}" data-v="${o}" aria-pressed="${o === v}">${t}</button>`).join('')}</div>${hint ? `<p class="src">${hint}</p>` : ''}`;
  const draw = () => {
    const p = S.plan, tr = trainDays();
    $('.set', s.el).innerHTML = `${row('people', 'Pour combien de personnes', [1, 2, 3, 4, 5, 6].map(n => [n, n]), p.people, 'Change seulement les courses et les quantités à cuisiner. Les portions affichées sont les tiennes.')}
      ${row('cooks', 'Plats à cuisiner par semaine', [2, 3, 4, 5, 6, 7].map(n => [n, n]), p.cooks, 'Un plat couvre souvent deux repas. Les autres repas sont rapides.')}
      ${row('couscous', 'Couscous', [['non', 'Jamais'], ['ven', 'Le vendredi'], ['oui', 'Parfois']], p.couscous)}
      ${row('sugar', 'Sucre dans les menus', [[0, 'Aucun'], [1, 'Permis']], +p.sugar, 'Aucun : ni sucre, ni miel, ni pâtisserie, ni dattes ou autres fruits secs, et le thé sans sucre. Les fruits frais restent.')}
      ${row('whey', 'Whey les jours de séance', [[1, 'Oui'], [0, 'Non']], +p.whey, `Une dose au goûter, ou au ftour pendant le Ramadan. ${Cat.packs.some(isWhey) ? 'Valeurs de ton pot scanné.' : 'Scanne ton pot pour utiliser ses valeurs exactes.'}`)}
      <h3>Tes jours de séance</h3><div class="seg" role="group" aria-label="Jours de séance">${DAYS_L.map((n, i) => `<button class="${tr.includes(i) ? 'on' : ''}" data-a="opt" data-k="train" data-v="${i}" aria-label="${n}" aria-pressed="${tr.includes(i)}">${n[0]}</button>`).join('')}</div><p class="src">Le nombre de séances de ton profil suit ces jours.</p>
      ${p.no.length ? `<h3>Plats écartés</h3><div class="card list">${p.no.map(id => `<button class="row" data-a="allow" data-id="${esc(id)}"><span><b>${esc((Cat.get(id) || { name: id }).name)}</b></span><em>Proposer à nouveau</em></button>`).join('')}</div>` : ''}`;
  };
  s.onAction = (a, el) => {
    if (a === 'opt') {
      const { k, v } = el.dataset;
      if (k === 'train') { const t = trainDays(); S.plan.train = t.includes(+v) ? t.filter(x => x !== +v) : [...t, +v].sort(); S.profile.sessions = S.plan.train.length; } else S.plan[k] = k === 'couscous' ? v : k === 'whey' || k === 'sugar' ? v === '1' : +v;
      save(); haptic('light'); draw(); const b = $(`[data-k="${k}"][data-v="${v}"]`, s.el); if (b) b.focus({ preventScroll: true }); return true;
    }
    if (a === 'allow') { S.plan.no = S.plan.no.filter(x => x !== el.dataset.id); save(); draw(); return true; }
    if (a === 'again') { closeSheet(s); makeWeek(); return true; }
  };
  s.onClose = () => render();
  draw();
}

/** Courses des repas à venir. Un reste compte avec le jour de cuisson. */
function shopList() {
  const w = S.plan.weeks[menuMon()]; if (!w) return [];
  const items = w.days.flatMap((d, i) => !d || i < firstDay() ? [] : Plan.MEALS.flatMap(m => { const e = d.meals[m]; return !e || e.done || (e.left != null && e.left < firstDay()) ? [] : planItems(e); }));
  return Plan.shop(items, S.plan.people, Object.assign(habits(), { khobz: S.settings.khobz })).map(a => ({ aisle: a.aisle, list: a.list.map(x => Object.assign(x, { got: (w.got[x.id] || 0) >= x.g * .98 })) }));
}
function shopSheet() {
  const w = S.plan.weeks[menuMon()]; if (!w) return; const n = S.plan.people;
  const s = openSheet('<div class="shop"></div>', { title: 'Liste de courses', full: true, foot: `<button class="btn wide soft" data-a="send">Envoyer la liste</button>` });
  const draw = () => { $('.shop', s.el).innerHTML = `<p class="sub">Pour ${n} personne${n > 1 ? 's' : ''}, ${menuWeek ? 'toute la semaine' : 'd\'aujourd\'hui à dimanche'}. Poids sans os ni épluchures : prends un peu plus large.</p>` + shopList().map(a => `<h3>${a.aisle}</h3><div class="card list">${a.list.map(x => `<button class="row tick ${x.got ? 'on' : ''}" role="checkbox" aria-checked="${x.got}" data-a="tick" data-id="${esc(x.id)}" data-g="${x.g}"><i class="box">${ICON.check}</i><span><b>${esc(x.name)}</b></span><strong class="num">${x.label}</strong></button>`).join('')}</div>`).join(''); };
  s.onAction = (a, el) => {
    if (a === 'tick') { const id = el.dataset.id, on = !el.classList.contains('on'); if (on) w.got[id] = +el.dataset.g; else delete w.got[id]; el.classList.toggle('on', on); el.setAttribute('aria-checked', on); save(); haptic('light'); return true; }
    if (a === 'send') { sendList(); return true; }
  };
  s.onClose = () => render();
  draw();
}
async function sendList() {
  const l = shopList().map(a => ({ n: a.aisle, l: a.list.filter(x => !x.got) })).filter(a => a.l.length), text = l.map(a => `${a.n}\n${a.l.map(x => `- ${x.name} : ${x.label}`).join('\n')}`).join('\n\n');
  if (!text) { toast('Tout est déjà coché'); return; }
  try { if (navigator.share) { await navigator.share({ title: 'Liste de courses', text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast('Liste copiée'); } catch (e) { toast('Envoi impossible sur cet appareil'); }
}
