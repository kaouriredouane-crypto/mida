/* Mida — Ramadan : dates, jours jeûnés, noms des repas. Les repas gardent leurs clés :
   shour = matin, ftour = goûter, dîner = soir. */
'use strict';

const FASTING = { matin: ['Shour', 'Shour'], gouter: ['Ftour', 'Ftour'], soir: ['Dîner', 'Dîner'], midi: ['Déjeuner', 'Midi'] };
const span = r => dshift(r.from, r.days - 1);
const fastOf = k => S.fasts.find(r => k >= r.from && k <= span(r)) || null;
/** Jour jeûné : pendant le Ramadan, sauf si l'utilisateur a dit le contraire. */
const fasts = k => !!fastOf(k) && !(S.days[k] || {}).nofast;
const mealName = (m, k = day) => fasts(k) ? FASTING[m][0] : MEALS[m];
/** Repas à montrer ce jour-là. Un déjeuner déjà noté reste visible. */
const mealsOf = k => fasts(k) ? ['matin', ...(dayOf(k).items.some(x => x.m === 'midi') ? ['midi'] : []), 'gouter', 'soir'] : Store.MEALS;

/** Prochain Ramadan selon le calendrier du téléphone (Umm al-Qura), à un jour près. */
let guess;
function nextRamadan() {
  if (guess && guess.k === today()) return guess.r;
  let r = null;
  try {
    const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric' }), is = k => f.formatToParts(dparse(k)).find(p => p.type === 'month').value === '9';
    if (f.resolvedOptions().calendar === 'islamic-umalqura') for (let i = is(today()) ? -30 : 0; i < 390 && !r; i++) { const k = dshift(today(), i); if (is(k) && !is(dshift(k, -1))) { let n = 29; if (is(dshift(k, 29))) n = 30; if (dshift(k, n - 1) >= today()) r = { from: k, days: n }; } }
  } catch (e) { r = null; }
  guess = { k: today(), r }; return r;
}
const current = () => S.fasts.find(r => span(r) >= today()) || null;
const DW = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

function ramadanCard() {
  const r = current(), g = nextRamadan();
  if (!r) return `<h3>Ramadan</h3><section class="card kitchen ram"><p>Les repas deviennent shour, ftour et dîner, dans le journal comme dans les menus. Ton objectif du jour ne change pas. ${g ? `Le prochain est attendu vers le ${DL.format(dparse(g.from))}, à un jour près.` : ''}</p><button class="btn soft wide" data-a="ram-on">Préparer le mode Ramadan</button></section>`;
  const live = r.from <= today(), st = (a, l, i) => `<button data-a="ram-set" data-v="${a}" aria-label="${l}">${i}</button>`;
  return `<h3>Ramadan</h3><section class="card kitchen ram"><p>Du ${DW.format(dparse(r.from))} au ${DW.format(dparse(span(r)))}. La date officielle dépend de l'observation du croissant : corrige-la ici.</p>
    <div class="ln"><span>Premier jour</span><span class="stepper">${st('-1', 'Un jour plus tôt', ICON.minus)}<b class="num">${dshort(r.from)}</b>${st('1', 'Un jour plus tard', ICON.plus)}</span></div>
    <div class="ln"><span>Durée</span><div class="seg">${[29, 30].map(n => `<button class="${r.days === n ? 'on' : ''}" data-a="ram-set" data-v="d${n}" aria-pressed="${r.days === n}">${n} jours</button>`).join('')}</div></div>
    <button class="btn soft wide" data-a="ram-off">${live ? 'Arrêter le mode Ramadan' : 'Ne pas l\'activer'}</button>
    <p>En cas de diabète, de grossesse, de maladie ou de traitement, parle du jeûne à ton médecin avant.</p></section>`;
}
/** Sous l'en-tête du journal : jour du Ramadan, jeûne ou non, dîner d'après minuit. */
function ramadanNote() {
  const r = fastOf(day), g = nextRamadan(), t = today();
  if (r) {
    const n = Track.dn(day) - Track.dn(r.from) + 1, f = fasts(day), y = dshift(t, -1), late = day === t && new Date().getHours() < 3 && fasts(y);
    return `<div class="card note ramn"><p><b>Ramadan, jour ${n}</b>${f ? 'Shour, ftour et dîner' : 'Jour sans jeûne'}</p><button class="btn sm soft" data-a="ram-day" aria-pressed="${!f}">${f ? 'Je ne jeûne pas' : 'Je jeûne'}</button></div>
      ${late ? `<button class="card wgh" data-a="day" data-d="${y}">${ICON.back}<span>Noter le dîner sur la journée d'hier</span></button>` : ''}`;
  }
  if (day !== t || !g || current() || g.from > dshift(t, 14) || g.from <= t || S.meta.hideRam === g.from.slice(0, 4)) return '';
  return `<div class="card note ramq"><p><b>Ramadan approche.</b> Vers le ${dshort(g.from)}, tes repas peuvent devenir shour, ftour et dîner.</p><span><button class="btn sm" data-a="ram-on">Préparer</button><button class="link" data-a="ram-hide">Non merci</button></span></div>`;
}
function setFasts(l, msg) { const old = S.fasts; S.fasts = l; save(); haptic('success'); const y = window.scrollY; render(); window.scrollTo(0, y); if (msg) toast(msg, () => { S.fasts = old; save(); render(); }); }
const ramadanActions = {
  'ram-on': () => { const r = nextRamadan() || { from: today(), days: 30 }; setFasts([...S.fasts.filter(x => span(x) < r.from), r], `Mode Ramadan prêt pour le ${dshort(r.from)}`); if (tab !== 'profil') setTab('profil'); const c = $('.ram'); if (c) c.scrollIntoView({ block: 'center' }); },
  'ram-off': () => { const r = current(); if (!r) return; const n = Track.dn(today()) - Track.dn(r.from); setFasts(S.fasts.flatMap(x => x !== r ? [x] : n > 0 ? [{ from: r.from, days: Math.min(30, n) }] : []), 'Mode Ramadan arrêté'); },
  'ram-set': el => { const r = current(), v = el.dataset.v; if (!r) return; const n = v[0] === 'd' ? { ...r, days: +v.slice(1) } : { ...r, from: dshift(r.from, +v) }; setFasts(S.fasts.map(x => x === r ? n : x)); const b = $(`[data-a="ram-set"][data-v="${v}"]`); if (b) b.focus({ preventScroll: true }); },
  'ram-day': () => { const d = editDay(day); if (d.nofast) delete d.nofast; else d.nofast = true; save(); haptic('light'); render(); },
  'ram-hide': () => { S.meta.hideRam = nextRamadan().from.slice(0, 4); save(); render(); },
};
