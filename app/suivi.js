/* Mida — suivi : pesées, tendance, bilan des deux semaines, échange avec Fonte. */
'use strict';

const RANGES = { '1m': ['1 mois', 31], '3m': ['3 mois', 92], '1y': ['1 an', 366] };
let trackRange = '1m';
const DS = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const dshort = k => DS.format(dparse(k));
const signed = (n, f = f1) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${f(Math.abs(n))}`;
const lastKg = () => { const l = Track.trend(S.weights); return l.length ? l[l.length - 1] : null; };
/** Le poids du profil suit la tendance, pas la pesée du matin : l'objectif ne saute pas d'un jour à l'autre. */
const syncWeight = () => { const l = lastKg(); if (l) S.profile.weight = Math.round(l.t * 10) / 10; };

const dayFacts = k => { const d = S.days[k]; if (!d || !d.items.length) return null; const t = targetOf(k); return t ? { kcal: Calc.sum(d.items).kcal, meals: new Set(d.items.map(x => x.m)).size, target: t.kcal } : null; };
function review() {
  const now = today(), t = target(false); if (!t) return { state: 'profile' };
  const first = Object.keys(S.days).filter(k => k < now && k >= dshift(now, -60)).sort().find(k => Track.full(dayFacts(k))) || null;
  return Track.review({ weights: S.weights, day: dayFacts, target: a => Calc.target(S.profile, false, new Date(), a).kcal, tdee: t.tdee, adj: adjAt(now), pct: t.pct, checks: S.checks, today: now, first, act: actKcal, back: Calc.backShare(S.profile) });
}
/** Rappel au journal, seulement pour qui se pèse déjà : la pesée du jour, ou un bilan prêt. */
function reviewNote() {
  if (day !== today() || !lastKg()) return '';
  const st = review().state;
  if (st === 'change' || st === 'keep') return '<div class="card note"><p><b>Ton bilan est prêt.</b> Deux semaines comparées à ton poids.</p><button class="btn sm" data-a="go-track">Voir</button></div>';
  return (S.weights[today()] || {}).kg != null ? '' : `<button class="card wgh" data-a="weigh">${ICON.scale}<span>Me peser</span>${ICON.plus}</button>`;
}

/* ---------------- Écran ---------------- */
function viewTrack() {
  const l = Track.trend(S.weights), last = l[l.length - 1], p = Track.pace(S.weights, today());
  const fonte = `<h3>Échange avec Fonte</h3><section class="card menu"><p>Dans Fonte, exporte une sauvegarde, puis choisis ce fichier ici. Mida y prend tes pesées, ton tour de taille et tes jours de séance. ${S.meta.fonte ? `Dernier échange le ${DL.format(new Date(S.meta.fonte))}.` : 'Rien ne passe par Internet.'}</p><button data-a="tr-fonte">${ICON.load}Importer depuis Fonte</button></section><input type="file" id="imp-f" accept="application/json,.json" hidden>`;
  if (!last) return `<header class="head"><h1>Suivi</h1></header><section class="card goal"><h2>Pèse-toi, Mida lit la tendance</h2><p>Le poids bouge d'un jour à l'autre à cause de l'eau et du sel. Mida lisse ces écarts, puis compare tous les quinze jours ton poids à ce que tu as mangé pour corriger tes calories.</p><p>Vise au moins trois pesées par semaine, le matin, avant de manger.</p><button class="btn wide" data-a="weigh">Noter mon poids</button></section>${fonte}`;
  const ws = Object.keys(S.weights).filter(k => S.weights[k].waist != null).sort(), w1 = ws[ws.length - 1], w0 = ws.find(k => k >= dshift(w1 || today(), -92));
  const pct = p == null ? null : p / last.t * 100;
  return `<header class="head"><h1>Suivi</h1><button class="btn sm" data-a="weigh">Me peser</button></header>
    <section class="card trk"><div class="hero"><b class="num">${f1(last.t)}<i> kg</i></b><span>Tendance ${last.k === today() ? 'du jour' : `au ${dshort(last.k)}`}</span></div>
      <div class="tiles"><div><b class="num">${p == null ? '–' : signed(p)}</b><span>${p == null ? 'Rythme : encore quelques pesées' : 'kg par semaine'}</span></div><div><b class="num">${f1(last.kg)}</b><span>kg, dernière pesée</span></div>${w1 ? `<div><b class="num">${f1(S.weights[w1].waist)}</b><span>cm de taille${w0 && w0 !== w1 ? ` (${signed(S.weights[w1].waist - S.weights[w0].waist)} depuis le ${dshort(w0)})` : ''}</span></div>` : ''}</div>
      ${pct != null && pct < -1 ? '<p class="warn">Tu perds plus de 1 % de ton poids par semaine : au-delà, le risque de perdre du muscle augmente.</p>' : ''}
      ${weightChart(l)}
      <div class="seg" role="group" aria-label="Période">${Object.entries(RANGES).map(([k, [n]]) => `<button class="${k === trackRange ? 'on' : ''}" data-a="tr-range" data-v="${k}" aria-pressed="${k === trackRange}">${n}</button>`).join('')}</div>
      <button class="more" data-a="tr-list"><span>Toutes les mesures</span>${ICON.chev}</button></section>
    ${reviewCard()}${kcalCard()}${fonte}`;
}

/* Échelle ronde : trois à cinq graduations. */
function ticks(lo, hi) { const s = [.5, 1, 2, 5, 10, 20, 50].find(x => (hi - lo) / x <= 4) || 100, a = []; for (let v = Math.floor(lo / s) * s; v < hi + s - 1e-9; v += s) a.push(v); return a; }
const CH = { w: 340, h: 190, l: 34, r: 10, t: 10, b: 22 };
function weightChart(all) {
  const end = Track.dn(today()), from = end - RANGES[trackRange][1] + 1, l = all.filter(x => x.n >= from && x.n <= end);
  if (l.length < 2) return '<p class="nochart">Encore une pesée sur cette période et la courbe apparaît.</p>';
  // une courte histoire occupe toute la largeur, avec une semaine au minimum
  const a = Math.min(Math.max(from, l[0].n), end - 7), v = l.flatMap(x => [x.kg, x.t]), tk = ticks(Math.min(...v), Math.max(...v)), y0 = tk[0], y1 = tk[tk.length - 1];
  const X = n => +(CH.l + (n - a) / (end - a) * (CH.w - CH.l - CH.r)).toFixed(1), Y = k => +(CH.t + (y1 - k) / (y1 - y0) * (CH.h - CH.t - CH.b)).toFixed(1), z = l[l.length - 1];
  return `<figure class="chart" tabindex="0" aria-label="Poids du ${dshort(l[0].k)} au ${dshort(z.k)}. Tendance : de ${f1(l[0].t)} à ${f1(z.t)} kg. Flèches gauche et droite pour lire les pesées."><figcaption><span><i class="kl"></i>Tendance</span><span><i class="kd"></i>Pesées</span></figcaption>
    <svg viewBox="0 0 ${CH.w} ${CH.h}" aria-hidden="true">${tk.map(t => `<line class="grid" x1="${CH.l}" x2="${CH.w - CH.r}" y1="${Y(t)}" y2="${Y(t)}"/><text x="${CH.l - 7}" y="${Y(t) + 4}" text-anchor="end">${f1(t)}</text>`).join('')}
      <text x="${CH.l}" y="${CH.h - 4}">${dshort(Track.key(a))}</text><text x="${CH.w - CH.r}" y="${CH.h - 4}" text-anchor="end">${dshort(today())}</text>
      ${l.map(x => `<circle class="dot" cx="${X(x.n)}" cy="${Y(x.kg)}" r="${l.length > 120 ? 1.6 : 3}"/>`).join('')}
      <path class="tl" d="M${l.map(x => `${X(x.n)} ${Y(x.t)}`).join('L')}"/><circle class="end" cx="${X(z.n)}" cy="${Y(z.t)}" r="5"/>
      <line class="cross" y1="${CH.t}" y2="${CH.h - CH.b}" x1="0" x2="0"/><circle class="end cur" r="5" cx="0" cy="0"/></svg><div class="tip" hidden></div></figure>`;
}
/** Doigt, souris ou flèches : la lecture s'accroche à la pesée la plus proche. */
function bindChart(v) {
  const el = $('.chart', v); if (!el) return;
  const svg = $('svg', el), tip = $('.tip', el), path = $('.tl', el).getAttribute('d').slice(1).split('L').map(p => p.split(' ').map(Number));
  const end = Track.dn(today()), l = Track.trend(S.weights).filter(x => x.n > end - RANGES[trackRange][1] && x.n <= end); let i = l.length;
  const show = k => {
    i = Math.max(0, Math.min(l.length - 1, k)); const [x, y] = path[i], e = l[i];
    const c = $('.cross', el), d = $('.cur', el); c.setAttribute('x1', x); c.setAttribute('x2', x); d.setAttribute('cx', x); d.setAttribute('cy', y); el.classList.add('read');
    tip.hidden = false; tip.innerHTML = `<b>${f1(e.t)} kg</b><span>Pesée : ${f1(e.kg)} kg</span><span>${esc(dshort(e.k))}</span>`;
    const w = el.clientWidth, px = x / CH.w * w; tip.style.left = `${Math.max(0, Math.min(w - tip.offsetWidth, px < w / 2 ? px + 12 : px - tip.offsetWidth - 12))}px`;
  };
  const hide = () => { tip.hidden = true; el.classList.remove('read'); };
  const at = ev => { const r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * CH.w; let b = 0; path.forEach((p, k) => { if (Math.abs(p[0] - x) < Math.abs(path[b][0] - x)) b = k; }); show(b); };
  el.addEventListener('pointerdown', at); el.addEventListener('pointermove', at); el.addEventListener('pointerleave', hide); el.addEventListener('pointercancel', hide); el.addEventListener('blur', hide);
  el.addEventListener('keydown', ev => { const s = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (s) { ev.preventDefault(); show(i + s); } });
}

/* ---------------- Bilan des deux semaines ---------------- */
const rateText = r => Math.abs(r) < .05 ? 'poids stable' : `${signed(r)} kg par semaine`;
function reviewCard() {
  const r = review(), h = '<h3>Bilan des deux semaines</h3>', meter = (n, max, t) => `<div class="need"><div><span>${t}</span><b class="num">${Math.min(n, max)} / ${max}</b></div><div class="bar"><i style="width:${Math.min(100, n / max * 100)}%"></i></div></div>`;
  if (r.state === 'profile') return `${h}<section class="card goal"><p>Remplis ton profil : le bilan compare ton poids à ton objectif.</p><button class="btn wide" data-a="go-profile">Remplir mon profil</button></section>`;
  if (r.state === 'early' || r.state === 'data') return `${h}<section class="card goal"><h2>${r.state === 'early' ? `Prochain bilan le ${DL.format(dparse(r.due)).replace(/ \d{4}$/, '')}` : r.due > today() ? 'Le bilan se prépare' : 'Il manque un peu de matière'}</h2><p>Mida compare ce que tu manges à ton poids réel, puis te propose, ou non, de corriger tes calories.</p>
    ${meter(r.w, r.needW, 'Pesées en deux semaines')}${meter(r.d, r.needD, 'Journées bien notées')}<p class="hint">Une journée compte à partir de deux repas notés.</p></section>`;
  const why = `<details><summary>D'où vient ce résultat ?</summary><p>Sur ${r.days} jours, tu as noté ${f0(r.intake)} kcal par jour en moyenne et ton poids suit : ${rateText(r.rate)}. Ta dépense réelle serait donc proche de ${f0(r.obs)} kcal${r.act >= 10 ? `, dont ${f0(r.act)} pour tes activités notées` : ''}. Mida ne corrige qu'une partie de l'écart, d'autant moins que tes pesées sont dispersées. Un kilo compte pour 7 700 kcal : c'est un ordre de grandeur.</p></details>`;
  const facts = `<div class="gk"><div><b class="num">${signed(r.rate)}</b><span>kg par semaine${r.want ? `, visé ${signed(r.want)}` : ''}</span></div><div><b class="num">${f0(r.intake)}</b><span>kcal par jour, objectif ${f0(r.goal)}</span></div></div>`;
  const off = r.intake - r.goal, note = Math.abs(off) > r.goal * .08 ? `<p>Tu as mangé environ ${f0(Math.abs(off))} kcal de ${off > 0 ? 'plus' : 'moins'} que l'objectif par jour : c'est compté dans le calcul.</p>` : '';
  if (r.state === 'keep') return `${h}<section class="card goal"><h2>Ne change rien</h2>${facts}<p>${r.why === 'waist' ? `Ton tour de taille a baissé de ${f1(-r.waist)} cm : tu perds du gras même si la balance bouge peu. Couper davantage gênerait le muscle.` : 'Ton objectif colle à ta dépense réelle.'}</p>${note}${why}<button class="btn wide" data-a="tr-no">Compris</button></section>`;
  const diff = r.after - r.before;
  return `${h}<section class="card goal"><h2>${diff > 0 ? 'Tu peux manger un peu plus' : 'Un peu moins pour avancer'}</h2>${facts}<p>Mida propose <b>${signed(diff, f0)} kcal par jour</b> : de ${f0(r.before)} à ${f0(r.after)} kcal les jours de repos. Les protéines ne bougent pas.</p>${note}${why}
    <button class="btn wide" data-a="tr-ok">Passer à ${f0(r.after)} kcal</button><button class="btn wide soft" data-a="tr-no">Garder ${f0(r.before)} kcal</button></section>`;
}
function decide(yes) {
  const r = review(); if (r.state !== 'change' && r.state !== 'keep') return;
  const old = S.checks; S.checks = old.filter(c => c.d !== today()).concat([{ d: today(), adj: yes ? r.adj : adjAt(today()) }]);
  save(true); haptic('success'); render();
  toast(yes ? `Nouvel objectif : ${f0(target(false).kcal)} kcal. Tes prochains menus suivront` : 'Noté, on refait le point dans deux semaines', () => { S.checks = old; save(true); render(); });
}
/** Calories notées des quatorze derniers jours, face à l'objectif moyen. */
function kcalCard() {
  const l = Array.from({ length: 14 }, (_, i) => { const k = dshift(today(), i - 14), d = S.days[k]; return { k, kcal: d ? Calc.sum(d.items).kcal : 0, t: (targetOf(k) || {}).kcal }; }), got = l.filter(x => x.kcal);
  if (got.length < 2 || !got[0].t) return '';
  const goal = got.reduce((a, x) => a + x.t, 0) / got.length, mean = got.reduce((a, x) => a + x.kcal, 0) / got.length, max = Math.max(goal * 1.15, ...l.map(x => x.kcal));
  return `<h3>Calories notées</h3><section class="card kc"><p><b>${f0(mean)} kcal</b> par jour en moyenne sur ${got.length} jour${got.length > 1 ? 's' : ''} noté${got.length > 1 ? 's' : ''}. Objectif, en pointillé : <b>${f0(goal)}</b>.</p>
    <div class="cols"><div class="ref" style="bottom:${(goal / max * 100).toFixed(1)}%"></div>${l.map(x => `<button data-a="day" data-d="${x.k}" data-go="1" aria-label="${esc(cap(DF.format(dparse(x.k))))} : ${x.kcal ? `${f0(x.kcal)} kcal` : 'rien de noté'}"><i style="height:${(x.kcal / max * 100).toFixed(1)}%"></i></button>`).join('')}</div><div class="axis"><span>${dshort(l[0].k)}</span><span>${dshort(l[13].k)}</span></div><p class="hint">Touche une barre pour ouvrir ce jour.</p></section>`;
}

/* ---------------- Saisie ---------------- */
function weighSheet(k0) {
  const ref = lastKg(), edit = k0 && S.weights[k0];
  // une mesure sans poids reste possible : seul le tour de taille est alors gardé
  let withKg = !edit || edit.kg != null, kg = edit && edit.kg != null ? edit.kg : ref ? ref.kg : S.profile.weight || 75;
  const s = openSheet(`<div class="wform"><div class="card rgc" id="w-rule"></div>
      <p class="hint" id="w-hint" aria-live="polite"></p>
      <div class="card"><label class="ln"><span>Jour</span><input id="w-day" type="date" max="${today()}" value="${k0 || today()}"></label><label class="ln"><span>Tour de taille</span><span><input id="w-waist" ${ruled('waist')} placeholder="–" value="${edit && edit.waist != null ? f1(edit.waist) : ''}"><i>cm</i></span></label></div><button class="link" data-a="w-only"></button>
      <p class="src">Le tour de taille est facultatif, une fois toutes les deux semaines suffit. S'il baisse alors que ton poids stagne, tu perds du gras et tu prends du muscle.</p></div>`,
    { title: edit ? 'Corriger la mesure' : 'Me peser', foot: `<button class="btn btn-block" data-a="w-ok">Enregistrer</button>${edit ? '<button class="btn btn-ghost btn-block" data-a="w-del">Supprimer cette mesure</button>' : ''}` });
  const waist = $('#w-waist', s.el), dayI = $('#w-day', s.el), hint = $('#w-hint', s.el);
  const check = () => { const v = kg, far = withKg && ref && Math.abs(v - ref.t) > ref.t * .05; hint.textContent = far ? `${f1(Math.abs(v - ref.t))} kg d'écart avec ta tendance : vérifie le chiffre.` : ''; };
  const rul = rulerIn($('#w-rule', s.el), 'weight', kg, v => { kg = v; check(); }), only = $('[data-a="w-only"]', s.el); rul.input.id = 'w-kg';
  const mode = () => { $('#w-rule', s.el).hidden = !withKg; only.textContent = withKg ? 'Noter seulement le tour de taille' : 'Noter aussi le poids'; if (withKg) rul.align(); check(); }; mode();
  s.onAction = a => {
    if (a === 'w-only') { withKg = !withKg; mode(); return true; }
    if (a === 'w-del') { const old = { ...S.weights }; delete S.weights[k0]; saved(old, 'Mesure supprimée', s); return true; }
    if (a !== 'w-ok') return false;
    const v = withKg ? kg : null, w = num(waist.value), k = dayI.value;
    const bad = (withKg && !(v > 30 && v < 300)) ? 'Poids attendu entre 30 et 300 kg' : (waist.value.trim() && !(w >= 40 && w <= 200)) ? 'Tour de taille attendu entre 40 et 200 cm' : !/^20\d\d-\d\d-\d\d$/.test(k) || k > today() ? 'Choisis un jour passé ou aujourd\'hui' : v == null && w == null ? 'Indique ton tour de taille' : '';
    if (bad) { hint.textContent = bad; haptic('warn'); return true; }
    const old = { ...S.weights }, e = k0 === k || !S.weights[k] ? {} : { ...S.weights[k] }; delete e.src;
    if (k0 && k0 !== k) delete S.weights[k0];
    if (v != null) e.kg = Math.round(v * 10) / 10; if (w != null) e.waist = Math.round(w * 10) / 10;
    S.weights[k] = e; saved(old, v != null ? `${f1(e.kg)} kg noté` : 'Tour de taille noté', s); return true;
  };
}
function saved(old, msg, s) {
  const pw = S.profile.weight; syncWeight(); save(true); while (stack.length) closeSheet(s && stack.includes(s) ? s : undefined);
  haptic('success'); render(); toast(msg, () => { S.weights = old; S.profile.weight = pw; save(true); render(); });
}
function measuresSheet() {
  const T = Object.fromEntries(Track.trend(S.weights).map(x => [x.k, x.t])), ks = Object.keys(S.weights).sort().reverse(), n = 60;
  const rows = l => l.map(k => { const e = S.weights[k]; return `<button class="row" data-a="weigh" data-d="${k}"><span><b>${esc(cap(DL.format(dparse(k))))}</b><em>${[T[k] != null ? `Tendance ${f1(T[k])} kg` : '', e.waist != null ? `Taille ${f1(e.waist)} cm` : '', e.src === 'f' ? 'Fonte' : ''].filter(Boolean).join(' · ')}</em></span><strong class="num">${e.kg != null ? `${f1(e.kg)} kg` : ''}</strong></button>`; }).join('');
  const s = openSheet(`<div class="card list">${rows(ks.slice(0, n))}</div>${ks.length > n ? `<button class="btn soft wide" data-a="all">Voir les ${ks.length - n} plus anciennes</button>` : ''}`, { title: 'Toutes les mesures', full: true });
  s.onAction = (a, el) => { if (a !== 'all') return false; $('.list', s.el).insertAdjacentHTML('beforeend', rows(ks.slice(n))); el.remove(); return true; };
}

/* ---------------- Échange avec Fonte ---------------- */
async function decryptFonte(o, pw) {
  const iter = Math.round(Number(o.iter)), raw = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
  if (!(iter >= 1e5 && iter <= 5e6) || ![o.salt, o.iv, o.data].every(x => typeof x === 'string')) throw new Error('format');
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: raw(o.salt), iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw(o.iv) }, key, raw(o.data))));
}
function fonteData(d) {
  if (d && d.fonte === 'chiffre') { fontePassword(d); return; }
  const f = Track.fromFonte(d, dkey); if (!f) { toast('Ce fichier n\'est pas une sauvegarde Fonte'); return; }
  const fresh = Object.keys(f.weights).filter(k => k <= today() && (!S.weights[k] || S.weights[k].src === 'f')), lo = dshift(today(), -59);
  const train = f.days.filter(k => k >= lo && k <= today() && !dayOf(k).train && !(S.days[k] || {}).set), per = f.days.filter(k => k > dshift(today(), -28) && k <= today()).length / 4;
  if (!fresh.length && !train.length) { toast('Rien de nouveau dans ce fichier'); return; }
  const li = (n, t) => `<li><b class="num">${f0(n)}</b> ${t}</li>`;
  const s = openSheet(`<ul class="fsum">${li(fresh.length, `jour${fresh.length > 1 ? 's' : ''} de mesures`)}${li(train.length, `séance${train.length > 1 ? 's' : ''} des deux derniers mois à marquer au journal`)}</ul>
      <p class="muted">Ce que tu as noté toi-même dans Mida ne change pas.${per ? ` Ces quatre dernières semaines : ${f1(per)} séance${per >= 2 ? 's' : ''} par semaine, ton profil en indique ${S.profile.sessions}.` : ''}</p>`,
    { title: 'Importer depuis Fonte', foot: '<button class="btn btn-block" data-a="f-ok">Importer</button>' });
  s.onAction = a => {
    if (a !== 'f-ok') return false;
    const old = JSON.stringify({ w: S.weights, d: S.days, p: S.profile, f: S.meta.fonte });
    fresh.forEach(k => { S.weights[k] = f.weights[k]; }); train.forEach(k => { editDay(k).train = true; }); S.meta.fonte = Date.now();
    syncWeight(); save(true); closeSheet(s); haptic('success'); render();
    toast('Données de Fonte importées', () => { const o = JSON.parse(old); S.weights = o.w; S.days = o.d; S.profile = o.p; S.meta.fonte = o.f; save(true); render(); }); return true;
  };
}
function fontePassword(o) {
  const s = openSheet('<p class="muted">Cette sauvegarde est chiffrée. Entre le mot de passe choisi dans Fonte.</p><div class="card pw"><input id="f-pw" type="password" autocomplete="off" aria-label="Mot de passe"></div><p class="hint" aria-live="polite"></p>', { title: 'Sauvegarde chiffrée', foot: '<button class="btn btn-block" data-a="f-dec">Déchiffrer</button>' });
  let busy = false;
  s.onAction = a => {
    if (a !== 'f-dec') return false; if (busy) return true; busy = true;
    decryptFonte(o, $('#f-pw', s.el).value).then(d => { closeSheet(s); if (d && d.fonte) throw new Error('format'); fonteData(d); }).catch(() => { $('.hint', s.el).textContent = 'Mot de passe incorrect, ou fichier illisible.'; haptic('warn'); }).finally(() => { busy = false; });
    return true;
  };
}
