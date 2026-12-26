/* Mida — suivi : tendance du poids et bilan des deux semaines. Aucun affichage ici.
   Le bilan compare ce qui a été mangé à l'évolution du poids : la dépense réelle s'en déduit
   (7 700 kcal par kg). Plus les pesées sont dispersées, plus la correction est prudente. */
window.MidaTrack = (function () {
  'use strict';
  const PERIOD = 14, MAX = 28, KG = 7700, PRIOR = 200, STEADY = 80, STEP = 250, LIMIT = 600, MIN_W = 6, MIN_D = 10;
  const dn = k => { const [y, m, d] = k.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
  const key = n => new Date(n * 864e5).toISOString().slice(0, 10);
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  /** Pesées triées, avec leur tendance : une moyenne qui oublie en une semaine environ. */
  function trend(weights) {
    let t = null, last = 0;
    return Object.keys(weights).filter(k => weights[k].kg != null).sort().map(k => {
      const n = dn(k), kg = weights[k].kg;
      t = t == null ? kg : t + (kg - t) * (1 - Math.exp(-(n - last) / 7)); last = n;
      return { k, n, kg, t };
    });
  }
  /** Droite la plus proche des pesées : pente en kg par jour et son incertitude. */
  function slope(l) {
    const N = l.length; if (N < 3) return null;
    const mx = l.reduce((a, x) => a + x.n, 0) / N, my = l.reduce((a, x) => a + x.kg, 0) / N, sx = l.reduce((a, x) => a + (x.n - mx) ** 2, 0); if (!sx) return null;
    const b = l.reduce((a, x) => a + (x.n - mx) * (x.kg - my), 0) / sx;
    const sd = Math.max(.35, Math.sqrt(l.reduce((a, x) => a + (x.kg - my - b * (x.n - mx)) ** 2, 0) / (N - 2)));
    return { b, se: sd / Math.sqrt(sx) };
  }
  /** Rythme récent, en kg par semaine, ou null s'il y a trop peu de pesées. */
  function pace(weights, today) {
    const n = dn(today), l = trend(weights).filter(x => x.n > n - MAX && x.n <= n);
    if (l.length < 4 || l[l.length - 1].n - l[0].n < 10) return null;
    return slope(l).b * 7;
  }
  /** Une journée compte si elle est assez remplie pour ressembler à une vraie journée. */
  const full = d => !!d && d.kcal > 0 && d.meals >= 2 && d.kcal >= .5 * d.target;

  /** Bilan. o : weights, day(k) → { kcal, meals, target }, target(adj) → kcal, tdee (corrigée), adj, pct,
      checks [{ d }], today, first (premier jour du journal),
      act(k) → calories d'activités notées, back : part rendue à l'objectif. */
  function review(o) {
    const T = dn(o.today), w = trend(o.weights).filter(x => x.n <= T), last = o.checks.length ? dn(o.checks[o.checks.length - 1].d) : null;
    if (!w.length) return { state: 'start' };
    if (o.first == null) return { state: 'data', w: w.filter(x => x.n > T - PERIOD).length, d: 0, needW: MIN_W, needD: MIN_D, due: key(T + PERIOD) };
    const from = Math.max(last == null ? 0 : last, Math.max(w[0].n, dn(o.first))), due = (last != null && last >= w[0].n ? last : from) + PERIOD;
    // la plus longue période assez remplie, entre deux et quatre semaines ; aujourd'hui n'est pas fini
    const span = L => {
      const a = Math.max(T - L, w[0].n, dn(o.first)), l = w.filter(x => x.n >= a), ds = [];
      for (let n = a; n < T; n++) { const d = o.day(key(n)); if (full(d)) ds.push(d); }
      return { a, l, ds, days: T - a, wide: l.length ? l[l.length - 1].n - l[0].n : 0 };
    };
    const ok = s => s.l.length >= MIN_W && s.wide >= 10 && s.ds.length >= MIN_D && s.ds.length >= .6 * s.days;
    const s = [MAX, 21, PERIOD].map(span).find(ok), p = span(PERIOD), have = { w: p.l.length, d: p.ds.length, needW: MIN_W, needD: MIN_D, due: key(due) };
    if (T < due) return { state: 'early', ...have };
    if (!s) return { state: 'data', ...have };
    const r = slope(s.l), avg = f => s.ds.reduce((a, d) => a + f(d), 0) / s.ds.length, intake = avg(d => d.kcal), goal = avg(d => d.target);
    // les activités notées ont déjà relevé l'objectif : elles ne doivent pas compter une seconde fois dans la correction
    let act = 0; if (o.act) { for (let n = s.a; n < T; n++) act += o.act(key(n)); act /= s.days; }
    const obs = intake - r.b * KG, se = r.se * KG;
    // après chaque bilan, l'estimation est mieux assise : les suivants la bougent moins
    const prior = Math.max(110, PRIOR / Math.sqrt(1 + .6 * o.checks.filter(c => dn(c.d) > T - 100).length)), gain = prior ** 2 / (prior ** 2 + se ** 2);
    const adj = Math.round(clamp(o.adj + clamp(gain * (obs - act - o.tdee), -STEP, STEP), -LIMIT, LIMIT) / 10) * 10;
    const kg = w[w.length - 1].t, waist = Object.keys(o.weights).filter(k => o.weights[k].waist != null && dn(k) >= s.a - 7 && dn(k) <= T).sort().map(k => o.weights[k].waist);
    const res = { from: key(s.a), days: s.days, rate: r.b * 7, pct: r.b * 700 / kg, want: (o.tdee * o.pct - act * (1 - (o.back ?? 1))) * 7 / KG, act, intake, goal, obs, adj, before: o.target(o.adj), after: o.target(adj), waist: waist.length > 1 ? waist[waist.length - 1] - waist[0] : null, w: s.l.length, d: s.ds.length, due: key(due) };
    const step = res.after - res.before;
    // le poids stagne mais la taille s'affine : le gras part et le muscle vient, on ne coupe pas
    if (step < 0 && o.pct < 0 && res.waist != null && res.waist <= -1) return { ...res, state: 'keep', why: 'waist', adj: o.adj, after: res.before };
    if (Math.abs(step) < STEADY) return { ...res, state: 'keep', why: 'fine', adj: o.adj, after: res.before };
    return { ...res, state: 'change' };
  }
  /** Lit une sauvegarde Fonte : pesées et tours de taille par jour, jours de séance. Rien d'autre n'est gardé. */
  function fromFonte(d, dkey) {
    if (!d || typeof d !== 'object' || !Array.isArray(d.workouts) || !Array.isArray(d.programs)) return null;
    const lo = Date.UTC(2000, 0, 1), hi = Date.now() + 864e5, okT = t => typeof t === 'number' && t > lo && t < hi, okN = (x, a, b) => typeof x === 'number' && x >= a && x <= b;
    const weights = {}, days = new Set();
    (Array.isArray(d.body) ? d.body : []).slice(0, 5000).filter(b => b && okT(b.t)).sort((a, b) => a.t - b.t).forEach(b => {
      const k = dkey(new Date(b.t)), e = weights[k] || {};
      if (okN(b.kg, 30, 300)) e.kg = Math.round(b.kg * 10) / 10; if (okN(b.waist, 40, 200)) e.waist = Math.round(b.waist * 10) / 10;
      if (e.kg != null || e.waist != null) weights[k] = { ...e, src: 'f' };
    });
    d.workouts.slice(0, 20000).forEach(w => { if (w && okT(w.start)) days.add(dkey(new Date(w.start))); });
    return { weights, days: [...days].sort() };
  }
  return { PERIOD, LIMIT, dn, key, trend, slope, pace, review, full, fromFonte };
})();
