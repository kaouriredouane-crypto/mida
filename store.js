/* Mida — stockage sur l'appareil et contrôle des données.
   IndexedDB en principal, localStorage en copie de secours. Tout ce qui est lu (stockage, sauvegarde
   importée) passe par sanitize() : types, bornes et formats vérifiés. */
window.MidaStore = (function () {
  'use strict';
  const LS_KEY = 'mida.v1', DB = 'mida', OS = 'kv', K = 'state';
  const C = window.MidaCalc;
  const MEALS = ['matin', 'midi', 'gouter', 'soir'];
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error('no idb'));
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(OS);
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked'));
    }).catch(e => { dbp = null; throw e; });
    return dbp;
  }
  const idb = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const tx = d.transaction(OS, mode), q = fn(tx.objectStore(OS)); tx.oncomplete = () => res(q.result || null); tx.onerror = tx.onabort = () => rej(tx.error); }); };
  function lsGet() { try { return JSON.parse(localStorage.getItem(LS_KEY)); } catch (e) { return null; } }
  /** État le plus récent entre IndexedDB et la copie localStorage. */
  async function load() {
    const b = lsGet(); let a = null;
    try { a = await idb('readonly', s => s.get(K)); } catch (e) { a = null; }
    if (a && b) return (b.savedAt || 0) > (a.savedAt || 0) ? b : a;
    return a || b;
  }
  /** Écrit l'état. Renvoie false si rien n'a pu être écrit. */
  async function save(state) {
    let ls = false, ok = false; // copie synchrone d'abord : elle aboutit même si l'app est fermée juste après
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); ls = true; } catch (e) { /* plein */ }
    try { await idb('readwrite', s => s.put(state, K)); ok = true; } catch (e) { /* indisponible */ }
    if (!ls && ok) try { localStorage.removeItem(LS_KEY); } catch (e) { }
    return ls || ok;
  }

  const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const str = (x, max, def = '') => typeof x === 'string' ? x.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : def;
  const id = x => typeof x === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(x) ? x : null;
  const nb = (x, lo, hi) => typeof x === 'number' && isFinite(x) ? Math.min(hi, Math.max(lo, x)) : null;
  const oneOf = (x, list, def) => list.includes(x) ? x : def;
  const ts = x => nb(x, Date.UTC(2000, 0, 1), Date.UTC(2100, 0, 1));
  const DAY_RE = /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

  function item(x) {
    if (!isObj(x)) return null;
    const n = str(x.n, 120), kcal = nb(x.kcal, 0, 20000);
    if (!n || kcal == null) return null;
    const o = { id: id(x.id) || Math.random().toString(36).slice(2, 12), m: oneOf(x.m, MEALS, 'midi'), ref: id(x.ref), n, q: nb(x.q, 0, 10000), u: str(x.u, 40), c: nb(x.c, 0, 10000), kcal };
    ['p', 'g', 'l', 'f'].forEach(k => { o[k] = nb(x[k], 0, 5000); });
    if (Object.keys(C.LEVELS.h).includes(x.h)) o.h = x.h; if (Object.keys(C.LEVELS.s).includes(x.s)) o.s = x.s;
    return o;
  }
  /** Recette personnelle : ingrédients de la table ou plats de Mida, jamais une autre recette personnelle. */
  function recipe(x) {
    if (!isObj(x) || !/^r-[A-Za-z0-9]{1,40}$/.test(x.id)) return null;
    const name = str(x.name, 80), parts = (Array.isArray(x.parts) ? x.parts : []).slice(0, 60).filter(p => Array.isArray(p) && id(p[0]) && !/^r-/.test(p[0]) && nb(p[1], .1, 20000) != null).map(p => [p[0], nb(p[1], .1, 20000)]);
    return name && parts.length ? { id: x.id, name, parts, servings: nb(x.servings, 1, 100) || 1, weight: nb(x.weight, 1, 100000) } : null;
  }
  /** Menus : réglages et semaines (clé : le lundi). Les douze dernières semaines sont gardées. */
  function plan(x) {
    x = isObj(x) ? x : {};
    const weeks = {}, w = isObj(x.weeks) ? x.weeks : {};
    Object.keys(w).filter(k => DAY_RE.test(k) && isObj(w[k])).sort().slice(-12).forEach(k => {
      const got = {}; if (isObj(w[k].got)) Object.keys(w[k].got).filter(id).slice(0, 400).forEach(g => { const v = nb(w[k].got[g], 0, 1e6); if (v != null) got[g] = v; });
      const days = Array.from({ length: 7 }, (_, i) => {
        const d = Array.isArray(w[k].days) ? w[k].days[i] : null; if (!isObj(d) || !isObj(d.meals)) return null;
        const meals = {};
        MEALS.forEach(m => {
          const e = d.meals[m]; if (!isObj(e) || !id(e.t)) return;
          const items = (Array.isArray(e.items) ? e.items : []).slice(0, 30).filter(z => isObj(z) && id(z.ref) && nb(z.q, .1, 10000) != null).map(z => ({ ref: z.ref, u: str(z.u, 40), c: nb(z.c, 0, 10000) || 1, q: nb(z.q, .1, 10000) }));
          const o = { t: e.t, items }; if (e.cook === true) o.cook = true; if (Number.isInteger(e.left) && e.left >= 0 && e.left < 7) o.left = e.left; if (e.done === true) o.done = true;
          if (items.length) meals[m] = o;
        });
        return Object.assign({ train: d.train === true, meals }, d.fast === true ? { fast: true } : {});
      });
      if (days.some(Boolean)) weeks[k] = { days, got };
    });
    return {
      people: Math.round(nb(x.people, 1, 8) || 1), cooks: Math.round(nb(x.cooks, 2, 7) || 4), couscous: oneOf(x.couscous, ['non', 'ven', 'oui'], 'non'), whey: x.whey !== false, sugar: x.sugar === true,
      train: Array.isArray(x.train) ? [...new Set(x.train.filter(n => Number.isInteger(n) && n >= 0 && n < 7))].sort() : null,
      no: [...new Set((Array.isArray(x.no) ? x.no : []).map(id).filter(Boolean))].slice(0, 200), weeks,
    };
  }
  /** Suivi : une mesure par jour. `src: 'f'` : elle vient de Fonte. */
  function weights(x) {
    const out = {};
    if (isObj(x)) Object.keys(x).filter(k => DAY_RE.test(k) && isObj(x[k])).sort().slice(-5000).forEach(k => {
      const e = x[k], o = {}, ok = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi; // hors bornes : écarté, jamais tronqué
      if (ok(e.kg, 30, 300)) o.kg = Math.round(e.kg * 10) / 10; if (ok(e.waist, 40, 200)) o.waist = Math.round(e.waist * 10) / 10;
      if (o.kg == null && o.waist == null) return;
      if (e.src === 'f') o.src = 'f'; out[k] = o;
    });
    return out;
  }
  const checks = x => (Array.isArray(x) ? x : []).filter(c => isObj(c) && DAY_RE.test(c.d) && nb(c.adj, -600, 600) != null).map(c => ({ d: c.d, adj: Math.round(nb(c.adj, -600, 600)) })).sort((a, b) => a.d < b.d ? -1 : 1).slice(-300);
  /** Produit emballé, pour 100 g. Une valeur hors bornes est écartée. */
  function product(x) {
    if (!isObj(x) || !/^b-\d{8,14}$/.test(x.id)) return null;
    const v = (n, hi) => typeof n === 'number' && n >= 0 && n <= hi ? Math.round(n * 100) / 100 : null, name = str(x.name, 120), kcal = v(x.kcal, 902);
    if (!name || kcal == null) return null;
    const srv = v(x.srv, 2000); return { id: x.id, name, kcal, p: v(x.p, 100), g: v(x.g, 100), l: v(x.l, 100), f: v(x.f, 100), srv: srv >= 1 ? srv : null };
  }
  /** Activités d'un jour. Hors bornes ou inconnue : écartée. */
  const acts = x => (Array.isArray(x) ? x : []).slice(0, 20).map(a => {
    if (!isObj(a) || !(a.t === 'autre' || Object.hasOwn(C.ACTS, a.t)) || typeof a.kcal !== 'number' || !(a.kcal > 0 && a.kcal <= 20000)) return null;
    const own = a.own === true || a.t === 'autre', min = typeof a.min === 'number' && a.min >= 1 && a.min <= 720 ? Math.round(a.min) : null; if (!own && min == null) return null;
    return { id: id(a.id) || uid(), t: a.t, lv: Number.isInteger(a.lv) && a.t !== 'autre' && C.ACTS[a.t].lv[a.lv] ? a.lv : 0, min: own ? null : min, kcal: Math.round(a.kcal), own };
  }).filter(Boolean);
  const isDay = k => typeof k === 'string' && DAY_RE.test(k);
  const fasts = x => (Array.isArray(x) ? x : []).filter(r => isObj(r) && isDay(r.from) && Number.isInteger(r.days) && r.days >= 1 && r.days <= 30).map(r => ({ from: r.from, days: r.days })).sort((a, b) => a.from < b.from ? -1 : 1).slice(-50);
  function sanitize(d, defaults) {
    const b = defaults(); if (!isObj(d)) return b;
    const p = isObj(d.profile) ? d.profile : {}, s = isObj(d.settings) ? d.settings : {}, m = isObj(d.meta) ? d.meta : {};
    const days = {};
    if (isObj(d.days)) Object.keys(d.days).filter(k => DAY_RE.test(k)).slice(0, 8000).forEach(k => {
      const x = d.days[k]; if (!isObj(x)) return;
      const items = (Array.isArray(x.items) ? x.items : []).slice(0, 200).map(item).filter(Boolean), ac = acts(x.acts);
      if (items.length || ac.length || x.train === true || x.set === true || x.nofast === true) { days[k] = { train: x.train === true, items }; if (ac.length) days[k].acts = ac; if (x.set === true) days[k].set = true; if (x.nofast === true) days[k].nofast = true; }
    });
    const year = new Date().getFullYear();
    return {
      v: 1, savedAt: ts(d.savedAt) || 0, days,
      profile: { sex: oneOf(p.sex, ['m', 'f'], null), birth: nb(p.birth, year - 100, year - 12), height: nb(p.height, 120, 230), weight: nb(p.weight, 30, 300), activity: oneOf(p.activity, Object.keys(C.ACTIVITY), 'light'), sessions: Math.round(nb(p.sessions, 0, 7) ?? 3), goal: oneOf(p.goal, Object.keys(C.GOALS), 'recomp') },
      favs: [...new Set((Array.isArray(d.favs) ? d.favs : []).map(id).filter(Boolean))].slice(0, 500),
      recipes: [...new Map((Array.isArray(d.recipes) ? d.recipes : []).slice(0, 500).map(recipe).filter(Boolean).map(r => [r.id, r])).values()],
      plan: plan(d.plan), weights: weights(d.weights), checks: checks(d.checks), fasts: fasts(d.fasts),
      products: [...new Map((Array.isArray(d.products) ? d.products : []).slice(0, 1000).map(product).filter(Boolean).map(p => [p.id, p])).values()],
      settings: { haptics: s.haptics !== false, oil: oneOf(s.oil, Object.keys(C.LEVELS.h), 'normal'), sugar: oneOf(s.sugar, Object.keys(C.LEVELS.s), 'normal'), bread: oneOf(s.bread, ['d-khobz', 'd-khobz-complet', 'd-khobz-orge'], 'd-khobz'), khobz: Math.round(nb(s.khobz, 60, 1000) || 240) },
      meta: { createdAt: ts(m.createdAt) || Date.now(), lastExport: ts(m.lastExport), hideInstall: m.hideInstall === true, fonte: ts(m.fonte), hideRam: /^20\d\d$/.test(m.hideRam) ? String(m.hideRam) : null },
    };
  }
  return { MEALS, load, save, sanitize, product };
})();
