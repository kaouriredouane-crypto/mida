/* Mida — état, outils et messages.
   Les fichiers de app/ partagent la même portée et se chargent dans l'ordre d'index.html. */
'use strict';

const Diag = window.MidaDiag, Store = window.MidaStore, FX = window.MidaFX, Calc = window.MidaCalc, Cat = window.MidaCatalog, Plan = window.MidaPlanner, Track = window.MidaTrack;
const TABS = ['journal', 'menus', 'suivi', 'aliments', 'profil'];
const MEALS = { matin: 'Petit-déjeuner', midi: 'Déjeuner', gouter: 'Goûter', soir: 'Dîner' };
const MEALS_S = { matin: 'Matin', midi: 'Midi', gouter: 'Goûter', soir: 'Soir' };
const MACROS = [['p', 'Protéines'], ['g', 'Glucides'], ['l', 'Lipides']];

const defaults = () => ({
  v: 1, savedAt: 0, days: {},
  profile: { sex: null, birth: null, height: null, weight: null, activity: 'light', sessions: 3, goal: 'recomp' },
  favs: [], recipes: [], settings: { haptics: true, oil: 'normal', sugar: 'normal', bread: 'd-khobz', khobz: 240 },
  plan: { people: 1, cooks: 4, couscous: 'non', whey: true, sugar: false, train: null, no: [], weeks: {} }, weights: {}, checks: [], fasts: [], products: [],
  meta: { createdAt: Date.now(), lastExport: null, hideInstall: false, fonte: null, hideRam: null },
});
let S = defaults(), dirty = false, saveT = null;
const bc = 'BroadcastChannel' in window ? new BroadcastChannel('mida') : null;
function save(now) { dirty = true; clearTimeout(saveT); if (now) flush(); else saveT = setTimeout(flush, 200); }
async function flush() {
  clearTimeout(saveT); if (!dirty) return;
  dirty = false; S.savedAt = Date.now();
  if (!await Store.save(S)) { Diag.add('enregistrement', 'écriture impossible'); toast('Mémoire pleine : exporte tes données'); }
  else if (bc) bc.postMessage(S.savedAt);
}
async function syncFromStore() {
  if (dirty || stack.length || /INPUT|TEXTAREA/.test((document.activeElement || {}).tagName)) return;
  const d = await Store.load();
  if (d && (d.savedAt || 0) > S.savedAt) { S = Store.sanitize(d, defaults); applySettings(); render(); }
}
if (bc) bc.onmessage = ev => { if (ev.data > S.savedAt) syncFromStore(); };
window.addEventListener('pagehide', flush);
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : null; };
const f0 = n => Math.round(n || 0).toLocaleString('fr-FR');
const f1 = n => n == null ? '–' : (Math.round(n * 10) / 10).toLocaleString('fr-FR');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const haptic = k => FX.haptic(k);

/* Les jours sont repérés par leur date locale : 2026-12-22. */
const dkey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dparse = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const dshift = (k, n) => { const d = dparse(k); d.setDate(d.getDate() + n); return dkey(d); };
const today = () => dkey(new Date());
const DF = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const DL = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const dname = k => k === today() ? 'Aujourd\'hui' : k === dshift(today(), -1) ? 'Hier' : k === dshift(today(), 1) ? 'Demain' : cap(DF.format(dparse(k)));

const monday = k => dshift(k, -((dparse(k).getDay() + 6) % 7));
/** Jour du menu prévu à cette date, s'il existe. */
const planned = k => { const w = S.plan.weeks[monday(k)]; return w ? w.days[(dparse(k).getDay() + 6) % 7] : null; };
/* Un jour jamais ouvert reprend la séance prévue au menu. */
const dayOf = k => S.days[k] || { train: !!(planned(k) || {}).train, items: [] };
const editDay = k => S.days[k] || (S.days[k] = dayOf(k));
/** Correction de la dépense en vigueur ce jour-là, décidée lors des bilans : le passé garde son objectif. */
const adjAt = k => { let a = 0; for (const c of S.checks) if (c.d <= k) a = c.adj; return a; };
const target = (train, k = today(), act = 0) => Calc.target(S.profile, train, dparse(k), adjAt(k), act);
/** Activités notées ce jour-là, et leur dépense. */
const actsOf = k => (S.days[k] || {}).acts || [], actKcal = k => actsOf(k).reduce((a, x) => a + x.kcal, 0);
const targetOf = k => target(dayOf(k).train, k, actKcal(k));

/** Habitudes de cuisine choisies dans le profil. */
const habits = () => ({ h: S.settings.oil, s: S.settings.sugar });
const OIL = { peu: 'Peu', normal: 'Normal', fort: 'Riche' }, SWEET = { sans: 'Sans', peu: 'Peu', normal: 'Normal', fort: 'Très' };
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = {
  plus: svg('M12 5v14M5 12h14'), minus: svg('M5 12h14'), chev: svg('M9 6l6 6-6 6'), back: svg('M15 6l-6 6 6 6'), search: svg('M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0zM20 20l-4-4'),
  heart: svg('M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10z'), trash: svg('M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3'), copy: svg('M8 8h12v12H8zM16 8V4H4v12h4'),
  cart: svg('M3 4h2.500l2.300 11h9.700l2-8H6.500M9 20h.01M16.500 20h.01'), check: svg('M5 12.500l4.500 4.500L19 7'), gear: svg('M4 7h10M18 7h2M4 17h2M10 17h10M14 4.500v5M6 14.500v5'), swap: svg('M4 8h14l-3-3M20 16H6l3 3'), pot: svg('M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM2 12h2M20 12h2M9 6.500V4M15 6.500V4'),
  scale: svg('M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM8 9.500a6 6 0 0 1 8 0l-2 2.500h-4zM12 9l1-2'),
  scan: svg('M4 8V5.500A1.500 1.500 0 0 1 5.500 4H8M16 4h2.500A1.500 1.500 0 0 1 20 5.500V8M20 16v2.500a1.500 1.500 0 0 1-1.500 1.500H16M8 20H5.500A1.500 1.500 0 0 1 4 18.500V16M8 8v8M11 8v8M13.500 8v8M16 8v8'),
  share: svg('M12 3v13M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6'), load: svg('M12 4v11M7 10l5 5 5-5M5 20h14'), bolt: svg('M13 3L5 14h6l-1 7 8-11h-6z'), dumb: svg('M6.500 6.500v11M17.500 6.500v11M3.500 9v6M20.500 9v6M6.500 12h11'),
};

let toastT, undoFn = null;
function toast(msg, undo) {
  const t = $('#toast'); undoFn = undo || null;
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-a="undo">Annuler</button>' : ''}`;
  t.hidden = false; t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; undoFn = null; }, undo ? 5500 : 2200);
}

let tab = 'journal', day = today(), seenToday = day;
function render(anim) {
  const v = $('#view'); if (anim) Ecran.release(v);
  v.innerHTML = { journal: viewJournal, menus: viewMenus, suivi: viewTrack, aliments: viewFoods, profil: viewProfile }[tab]();
  if (tab === 'suivi') bindChart(v);
  if (anim) { v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter'); }
  $('#tabbar').style.setProperty('--i', TABS.indexOf(tab));
  $$('.tab').forEach(t => { const on = t.dataset.tab === tab; t.classList.toggle('on', on); if (on) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
}
function setTab(t) { if (t === tab) { window.scrollTo({ top: 0, behavior: FX.reduced() ? 'auto' : 'smooth' }); return; } tab = t; haptic('light'); render(true); window.scrollTo(0, 0); }
