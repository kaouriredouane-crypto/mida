/* Mida — menus de la semaine et liste de courses. Calcul pur, sans affichage ni stockage. */
window.MidaPlanner = (function () {
  'use strict';
  const C = window.MidaCalc, Cat = window.MidaCatalog;
  const MEALS = ['matin', 'midi', 'gouter', 'soir'];
  const SHARE = { matin: .25, midi: .34, gouter: .12, soir: .29 };
  const round = (n, s = 1) => Math.round(n / s) * s;

  /* ---------- Briques d'un repas : [aliment, unité, grammes, quantité, min, max, pas] ---------- */
  const unit = (ref, u, g, c, lo, hi, st) => ({ ref, u, g, c, lo, hi, st });
  const EGG = (c, hi = 4, ref = '22000') => unit(ref, 'œuf', 55, c, 1, hi, 1);
  const FB = (c, lo = 1, hi = 2) => unit('19644', 'pot', 125, c, lo, hi, 1);
  const YOG = c => unit('19593', 'pot', 125, c, 1, 2, 1);
  const OIL = c => unit('17270', 'cuillère à soupe', 13, c, .5, 1.5, .5);
  const TEA = () => unit('d-the-menthe', 'verre', 120, 1, 1, 1, 1);
  const OATS = c => unit('32140', 'cuillère à soupe', 10, c, 3, 10, 1);
  const NUTS = (ref, c = .5) => unit(ref, 'poignée', 30, c, .5, 1, .5);
  const FRUITS = [['13034', 'fruit', 140], ['13039', 'pomme', 150], ['13005', 'banane', 120], ['13037', 'fruit', 140], ['13021', 'fruit', 60, 2], ['13024', 'fruit', 60, 2]];
  const FRUIT = r => { const [ref, u, g, n = 1] = FRUITS[Math.floor(r() * FRUITS.length)]; return unit(ref, u, g, n, n, n, 1); };
  const BREAD = (o, c, lo = 0, hi = 3) => unit(o.bread, 'quart de pain', o.khobz / 4, c, lo, hi, .5);
  const SIDES = ['d-salade-marocaine', 'd-salade-marocaine', 'd-carottes-chermoula', 'd-salade-betterave', 'd-taktouka', 'd-bakoula', 'd-zaalouk'];
  const SIDE = (r, not) => { const l = SIDES.filter(x => x !== not), ref = l[Math.floor(r() * l.length)], p = Cat.get(ref).portions[0]; return unit(ref, p[0], p[1], 1, .5, 1.5, .5); };
  const DISH = (id, n, hi, st = .25, lo = .75) => { const p = Cat.get(id).portions[0]; return unit(id, p[0], p[1], n || 1, n ? Math.max(1, n - 1) : lo, hi || 1.5, st); };

  /* Menus sans sucre (o.dry) : ni sucre, ni miel, ni pâtisserie, ni fruit sec. Un repas « sweet » n'est proposé qu'avec sucre, un repas « dry » que sans. */
  const SWEET = new Set(['31016', '31008', '13011', '13042', '13046', '13001']);
  const sugary = id => { const x = Cat.get(id); return SWEET.has(id) || !!(x && x.dish && x.parts.some(p => SWEET.has(p[0]))); };
  const isCous = id => /^d-couscous/.test(id);
  const keys = (P, o) => Object.keys(P).filter(k => o.dry ? !P[k].sweet : !P[k].dry);
  const cook = (P, k, r, o) => P[k].make(r, o).map(b => o.dry && b.ref === 'd-the-menthe' ? unit('18155', 'verre', 120, 1, 1, 1, 1) : b);

  const BREAKFAST = {
    msemen: { dry: true, name: 'Msemen, œufs et fromage blanc', make: () => [unit('d-msemen', 'msemen', 85, 1, 1, 2, .5), EGG(2), FB(1), TEA()] },
    amande: { dry: true, name: 'Khobz, amandes et fromage blanc', make: (r, o) => [BREAD(o, 1, .5, 2), NUTS('15000', 1), FB(2), EGG(1, 3), TEA()] },
    khobz: { name: 'Khobz, œufs et huile d\'olive', make: (r, o) => [BREAD(o, 1.5, .5, 2.5), EGG(2), OIL(.5), FB(1), TEA()] },
    avoine: { name: 'Avoine, œufs et banane', make: () => [OATS(5), EGG(2, 3, '22010'), FB(2), unit('13005', 'banane', 120, 1, 1, 1, 1), NUTS('15000')] },
    feta: { name: 'Khobz, feta et œufs', make: (r, o) => [BREAD(o, 1.5, .5, 2.5), unit('28964', 'tranche', 40, 1, 1, 3, 1), unit('12066', 'part', 30, 1, 1, 2, .5), EGG(2, 3, '22010'), unit('20385', 'tomate', 120, 1, 1, 1, 1), TEA()] },
    baghrir: { sweet: true, name: 'Baghrir au miel et œufs', make: () => [unit('d-baghrir', 'baghrir', 55, 3, 2, 5, 1), unit('31008', 'cuillère à soupe', 20, .5, .5, 1, .5), EGG(2), FB(1), TEA()] },
    amlou: { sweet: true, name: 'Khobz, amlou et fromage blanc', make: (r, o) => [BREAD(o, 1, .5, 2), unit('d-amlou', 'cuillère à soupe', 18, 1, .5, 1.5, .5), FB(2), EGG(1, 3), TEA()] },
    hssoua: { name: 'Hssoua d\'orge, œufs et fruit', make: r => [DISH('d-hssoua', 0, 1.5, .5, 1), EGG(2, 4, '22010'), FB(1), FRUIT(r)] },
    dinde: { name: 'Omelette, dinde et khobz', make: (r, o) => [EGG(2, 4), unit('28964', 'tranche', 40, 2, 1, 3, 1), BREAD(o, 1, .5, 2), OIL(.5), FRUIT(r)] },
  };
  const SNACK = {
    blanc: { name: 'Fromage blanc et fruit', make: r => [FB(2), FRUIT(r)] },
    'amandes-seules': { dry: true, name: 'Amandes et fromage blanc', make: () => [NUTS('15000'), FB(2)] },
    'noix-fruit': { dry: true, name: 'Fromage blanc, noix et fruit', make: r => [FB(1), NUTS('15005'), FRUIT(r)] },
    amandes: { sweet: true, name: 'Amandes, dattes et fromage blanc', make: () => [NUTS('15000'), unit('13011', 'datte', 9, 3, 2, 4, 1), FB(1)] },
    noix: { sweet: true, name: 'Fromage blanc, noix et miel', make: () => [FB(2), NUTS('15005'), unit('31008', 'cuillère à soupe', 20, .5, .5, 1, .5)] },
    yaourt: { name: 'Yaourt, avoine et fruit', make: r => [YOG(1), OATS(3), FB(1), FRUIT(r)] },
    dinde: { name: 'Pain, dinde et fruit', make: (r, o) => [BREAD(o, 1, .5, 2), unit('28964', 'tranche', 40, 2, 2, 4, 1), FRUIT(r)] },
    oeufs: { name: 'Œufs durs et fruit', make: r => [EGG(2, 3, '22010'), FRUIT(r), FB(1)] },
    thon: { name: 'Pain et thon', make: (r, o) => [BREAD(o, 1, .5, 2), unit('26039', 'petite boîte', 90, 1, 1, 1, 1), FRUIT(r)] },
  };

  // goûters des jours de séance, si l'utilisateur prend de la whey. o.whey : { ref, u, g }, une dose fixe
  const WHEY = o => ({ ...unit(o.whey.ref, o.whey.u, o.whey.g, 1, 1, 1, 1), must: true });
  const SPORT = {
    'w-banane': { name: 'Whey et banane', make: (r, o) => [WHEY(o), unit('13005', 'banane', 120, 1, 1, 2, 1), NUTS('15000', 0)] },
    'w-avoine': { name: 'Whey, avoine et fruit', make: (r, o) => [WHEY(o), OATS(3), FRUIT(r)] },
    'w-amandes': { dry: true, name: 'Whey et amandes', make: (r, o) => [WHEY(o), NUTS('15000'), FB(1, 0, 2)] },
    'w-khobz': { dry: true, name: 'Whey, khobz et œuf', make: (r, o) => [WHEY(o), BREAD(o, 1, .5, 2), EGG(1, 2, '22010')] },
    'w-dattes': { sweet: true, name: 'Whey, dattes et amandes', make: (r, o) => [WHEY(o), DATES(), NUTS('15000')] },
    'w-pain': { sweet: true, name: 'Whey, khobz et miel', make: (r, o) => [WHEY(o), BREAD(o, 1, .5, 2), unit('31008', 'cuillère à soupe', 20, .5, .5, 1, .5)] },
  };
  /** Ftour d'un jour de séance : la whey remplace le fromage blanc. */
  const ftour = (k, r, o, train) => { const l = cook(FTOUR, k, r, o); return train && o.whey ? [...l.filter(b => b.ref !== '19644'), WHEY(o)] : l; };

  /* ---------- Jours de jeûne : le shour remplace le petit-déjeuner, le ftour le goûter, sans déjeuner ---------- */
  const DATES = (c = 3) => unit('13011', 'datte', 9, c, 1, 4, 1), HARIRA = () => DISH('d-harira', 0, 2, .5, 1), TURKEY = c => unit('28964', 'tranche', 40, c, 1, 4, 1);
  // ni feta ni thé au shour : le sel donne soif et le thé gêne le sommeil
  const SHOUR = Object.fromEntries(['khobz', 'avoine', 'amlou', 'amande', 'hssoua', 'dinde'].map(k => [k, { ...BREAKFAST[k], make: (r, o) => [...BREAKFAST[k].make(r, o).filter(b => b.ref !== 'd-the-menthe'), ...(k === 'dinde' ? [FB(1)] : [])] }]));
  const FTOUR = {
    'f-harira': { name: 'Harira, dattes et œufs', make: (r, o) => [HARIRA(), DATES(), EGG(2, 4, '22010'), BREAD(o, 1, 0, 2), FB(1, 0, 2)] },
    'f-msemen': { name: 'Harira, dattes et msemen', make: () => [HARIRA(), DATES(2), unit('d-msemen', 'msemen', 85, 1, 1, 2, .5), EGG(2, 4, '22010'), FB(1, 0, 2)] },
    'f-dinde': { name: 'Harira, dattes et khobz à la dinde', make: (r, o) => [HARIRA(), DATES(), BREAD(o, 1, .5, 2), TURKEY(2), FB(1, 0, 2)] },
    'f-thon': { name: 'Harira, dattes et khobz au thon', make: (r, o) => [HARIRA(), DATES(), BREAD(o, 1, .5, 2), unit('26039', 'petite boîte', 90, 1, 1, 1, 1), FRUIT(r), FB(0, 0, 1)] },
    'f-bissara': { name: 'Bissara, dattes et œufs', make: (r, o) => [DISH('d-bissara', 0, 1.5, .5, 1), DATES(), EGG(2, 4, '22010'), BREAD(o, 1, 0, 2), FB(1, 0, 2)] },
    'f-hssoua': { name: 'Hssoua d\'orge, dattes et œufs', make: (r, o) => [DISH('d-hssoua', 0, 1.5, .5, 1), DATES(), EGG(2, 4, '22010'), BREAD(o, .5, 0, 2), FB(1, 0, 2)] },
    'f-chebakia': { name: 'Harira, dattes et chebakia', make: (r, o) => [HARIRA(), DATES(2), unit('d-chebakia', 'pièce', Cat.get('d-chebakia').portions[0][1], 1, 1, 1, 1), EGG(2, 4, '22010'), BREAD(o, .5, 0, 1.5), FB(1, 0, 2)] },
  };
  // sans sucre : un fruit frais à la place des dattes
  Object.keys(FTOUR).forEach(k => { const f = FTOUR[k]; f.sweet = true; if (k !== 'f-chebakia') FTOUR[k + '-0'] = { dry: true, name: f.name.replace(', dattes et', ' et'), make: (r, o) => [...f.make(r, o).filter(b => b.ref !== '13011' && !/fruit|pomme|banane/.test(b.u)), FRUIT(r)] }; });
  const FAST_SHARE = [.28, .37, .35];

  /* ---------- Plats principaux ---------- */
  // accompagnements : p pain, s salade, r riz, f fromage blanc, d fruit
  const COOKED = { 'tajine-poulet-olives': 'psf', 'tajine-poulet-legumes': 'pf', 'poulet-citron': 'sf', 'poulet-roti': 'psd', 'couscous-poulet': 'f', rfissa: 'f', 'tajine-viande-legumes': 'pd', 'tajine-viande-olives': 'psd', 'tajine-petits-pois': 'pf', 'tajine-kefta': 'psd', 'tajine-viande-pruneaux': 'psd', 'tajine-abricots': 'psd', 'couscous-viande': 'f', moussaka: 'sf', 'pates-bolognaise': 'sf', 'tajine-poisson': 'pf', 'tajine-pil-pil': 'psf', 'poisson-four': 'psf', paella: 'sf', loubia: 'psf', aadess: 'psf', 'couscous-legumes': 'f', 'pastilla-poulet': 'sf' };
  const QUICK = {
    'brochettes-poulet': [2, 4, 'psd'], 'brochettes-kefta': [2, 3, 'psd'], 'sardines-grillees': [4, 7, 'psd'], 'saumon-legumes': [0, 1.5, 'd'], 'salade-nicoise': [0, 1.5, 'pf'], 'salade-poulet': [0, 1.5, 'pf'],
    souvlaki: [0, 1.25, 'd'], 'riz-legumes-poulet': [0, 1.25, 'd'], 'oeufs-tomate': [0, 1.75, 'psf'], omelette: [0, 1, 'psf'], 'bocadillo-thon': [0, 1.25, 'd'], tortilla: [2, 3, 'sf'], harira: [0, 2, 'pef'], bissara: [0, 1.5, 'pef'],
  };
  const set = l => new Set(l.map(String));
  const RED = set([6231, 6254, 6250, 21504, 21514, 6251, 6255]), FISH = set([26044, 26095, 26065, 26088, 26038, 26036, 26039, 26136, 26034, 10001, 10021, 10101]), OILY = set([26065, 26038, 26036, 26136, 26034]), PULSE = set([20507, 20587, 20502, 20516, 20518]);
  const grams = (x, s) => x.dish ? x.parts.reduce((a, p) => a + (s.has(p[0]) ? p[1] : 0), 0) / x.weight : s.has(x.id) ? 1 : 0;
  /** Famille d'un plat d'après ses ingrédients. */
  const family = x => grams(x, FISH) > .12 ? 'poisson' : grams(x, RED) > .1 ? 'viande' : x.dish && x.parts.some(p => /^36/.test(p[0])) ? 'volaille' : grams(x, PULSE) > .15 ? 'legumes' : 'oeufs';
  function main(ref, cooked, r, o) {
    const x = Cat.get(ref), q = QUICK[ref.slice(2)], sides = cooked ? COOKED[ref.slice(2)] || 'psf' : q ? q[2] : 'psf';
    const list = [q ? DISH(ref, q[0], q[1], q[0] ? 1 : .25) : DISH(ref)];
    for (const c of sides) list.push(c === 'p' ? BREAD(o, 1, 0, x.kind === 'soupe' ? 2 : 3) : c === 's' ? SIDE(r) : c === 'e' ? EGG(2, 3, '22010') : c === 'f' ? FB(0, 0, 1) : FRUIT(r));
    return list;
  }

  /* ---------- Quantités ---------- */
  const values = (it, o) => C.scale(Cat.tune(Cat.get(it.ref), o), it.g * it.c);
  /** Ajuste les quantités des repas (`meals` : listes de briques) à l'objectif. Modifie les briques, renvoie l'écart. */
  function fit(meals, target, o, shares) {
    // petit objectif : les à-côtés deviennent facultatifs et le plat peut descendre à une demi-part
    if (o.light) meals.forEach(m => m.forEach((b, i) => { if (!b.must) b.lo = i ? 0 : b.st < 1 ? Math.min(b.lo, .5) : 1; }));
    const L = []; meals.forEach((m, i) => m.forEach(b => { const v = C.scale(Cat.tune(Cat.get(b.ref), o), b.g); L.push({ b, i, c0: b.c, w: b.c || 1, v: [v.kcal, v.p || 0, v.l || 0] }); }));
    const cost = () => {
      const t = [0, 0, 0], k = meals.map(() => 0); let far = 0;
      for (const e of L) { for (let j = 0; j < 3; j++) t[j] += e.v[j] * e.b.c; k[e.i] += e.v[0] * e.b.c; far += ((e.b.c - e.c0) / e.w) ** 2; }
      const dk = (t[0] - target.kcal) / target.kcal, dp = (target.p - t[1]) / Math.max(1, target.p), dl = (t[2] - target.l) / Math.max(1, target.l);
      let s = 60 * dk * dk + 25 * (dp > 0 ? dp * dp : .15 * dp * dp) + 4 * (dl > 0 ? dl * dl : .2 * dl * dl) + .02 * far;
      if (shares) k.forEach((x, i) => { s += 1.2 * (x / target.kcal - shares[i]) ** 2; });
      return s;
    };
    let best = cost();
    const step = (e, d) => { const n = round(e.b.c + d * e.b.st, .25); if (n < e.b.lo - .001 || n > e.b.hi + .001) return false; e.b.c = n; return true; };
    for (let turn = 0; turn < 60; turn++) {
      let move = null;
      for (const e of L) for (const d of [1, -1]) {
        const c = e.b.c; if (!step(e, d)) continue;
        let s = cost(); if (s < best - 1e-9) { best = s; move = [[e, e.b.c]]; }
        else for (const f of L) if (f !== e) { const cf = f.b.c; if (step(f, -d)) { s = cost(); if (s < best - 1e-9) { best = s; move = [[e, e.b.c], [f, f.b.c]]; } f.b.c = cf; } }
        e.b.c = c;
      }
      if (!move) break;
      move.forEach(([e, c]) => { e.b.c = c; });
    }
    return best;
  }
  const save = list => list.filter(b => b.c > 0).map(b => ({ ref: b.ref, u: b.u, c: b.c, q: Math.round(b.g * b.c * 10) / 10 }));
  const total = (items, o) => C.sum(items.filter(i => Cat.get(i.ref)).map(i => C.scale(Cat.tune(Cat.get(i.ref), o), i.q)));

  /* ---------- Semaine ---------- */
  // repas numérotés de 0 (lundi midi) à 13 (dimanche soir) ; [cuisson, reste] : le reste se mange au repas suivant ou le lendemain
  const COOK_FRIDAY = [[8, 10], [1, 2], [5, 6], [11, 12], [3, 4], [13], [7]], COOK_FREE = [[1, 2], [5, 6], [9, 10], [11, 12], [3, 4], [7, 8], [13]], COOK_FAST = [[9, 11], [1, 3], [5, 7], [13]];
  const shuffle = (l, r) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const usable = (id, o) => !o.no.includes(id) && !!Cat.get(id) && !(o.dry && sugary(id)) && !(o.nocous && isCous(id));
  const cookedPool = o => [...Object.keys(COOKED).map(k => 'd-' + k), ...Cat.mine.filter(m => o.favs.includes(m.id) && m.kcal * m.portions[0][1] / 100 >= 250).map(m => m.id)].filter(x => usable(x, o));
  const quickPool = o => Object.keys(QUICK).map(k => 'd-' + k).filter(x => usable(x, o));

  function draft(o, r) {
    const fast = i => o.fast(Math.floor(i / 2)), all = (o.friday ? COOK_FRIDAY : COOK_FREE).filter(e => !e.some(fast)), events = [...COOK_FAST.filter(e => e.every(fast)), ...all].slice(0, o.cooks).filter(e => Math.floor(e[0] / 2) >= o.from), slots = Array(14).fill(null), used = new Set(o.recent);
    const pool = shuffle(cookedPool(o), r).sort((a, b) => used.has(a) - used.has(b)), quick = shuffle(quickPool(o), r), couscous = pool.filter(x => /^d-couscous/.test(x));
    const take = (l, ok = () => true) => { const i = l.findIndex(ok); return i < 0 ? null : l.splice(i, 1)[0]; };
    const n = { viande: 0, volaille: 0, poisson: 0, legumes: 0, oeufs: 0 }, fam = id => family(Cat.get(id));
    for (const [a, b] of events) {
      const fri = o.friday && (a === 8 || (a === 9 && fast(9))) && couscous.length, low = Math.min(...pool.map(x => n[fam(x)])), other = x => !(o.friday && /^d-couscous/.test(x));
      const ref = fri ? take(pool, x => x === couscous[0]) : take(pool, x => other(x) && n[fam(x)] < (fam(x) === 'volaille' ? 2 : 1)) || take(pool, x => other(x) && n[fam(x)] <= low + 1); if (!ref) continue;
      n[fam(ref)]++; slots[a] = { ref, cook: true }; if (b != null) slots[b] = { ref, left: Math.floor(a / 2) };
    }
    let eat = slots.filter(Boolean).map(s => fam(s.ref)), last = null, bag = [...quick];
    for (let i = o.from * 2; i < 14; i++) if (!slots[i] && !(i % 2 === 0 && fast(i))) {
      const want = eat.filter(f => f === 'poisson').length < 2 ? 'poisson' : eat.filter(f => f === 'legumes').length < 2 ? 'legumes' : null;
      if (!bag.length) bag = shuffle(quick, r); if (!bag.length) bag = ['d-omelette'];
      const near = [slots[i - 1], slots[i + 1]].filter(Boolean).map(s => fam(s.ref)), okNear = x => !near.includes(fam(x)) && x !== last;
      const ref = (want && r() < .7 && bag.some(x => fam(x) === want && okNear(x))) ? take(bag, x => fam(x) === want && okNear(x)) : take(bag, okNear) || take(bag);
      slots[i] = { ref }; eat.push(fam(ref)); last = ref;
    }
    return slots;
  }
  /** Repères de santé publique, comptés sur la semaine. `days` : jours du menu. */
  function balance(days, people = 1) {
    let red = 0, fish = 0, oily = 0, pulse = 0;
    days.filter(Boolean).forEach(d => MEALS.forEach(m => { let f = 0, o = 0, l = 0; (d.meals[m] ? d.meals[m].items : []).forEach(i => { const x = Cat.get(i.ref); if (!x) return; red += grams(x, RED) * i.q; f += grams(x, FISH) * i.q; o += grams(x, OILY) * i.q; l += grams(x, PULSE) * i.q; }); fish += f >= 60; oily += o >= 60; pulse += l >= 50; }));
    return { red: Math.round(red), fish, oily, pulse };
  }
  /**
   * Crée une semaine. o : target(i) → objectif du jour i, train [jours], cooks, friday, bread, khobz, h, s, no, favs, recent, whey, dry (sans sucre), nocous (sans couscous), from (premier jour).
   * Renvoie sept jours ; ceux d'avant `from` valent null.
   */
  function week(o, r = Math.random) {
    let best = null; o = { fast: () => false, ...o, light: o.target(o.from).kcal < 1700 };
    const head = x => Object.assign({ t: x.ref }, x.cook ? { cook: true } : {}, x.left != null ? { left: x.left } : {});
    for (let t = 0; t < 24; t++) {
      const slots = draft(o, r), bf = shuffle(keys(BREAKFAST, o), r), sn = shuffle(keys(SNACK, o), r), sp = shuffle(keys(SPORT, o), r), sh = shuffle(keys(SHOUR, o), r), ft = shuffle(keys(FTOUR, o), r); let score = 0;
      const days = [0, 1, 2, 3, 4, 5, 6].map(i => {
        if (i < o.from) return null;
        const T = o.target(i), sunday = o.dry ? 'msemen' : 'baghrir', b = i === 6 ? sunday : bf.filter(x => x !== sunday)[i % (bf.length - 1)], sport = !!o.whey && o.train.includes(i), s = sport ? sp[o.train.indexOf(i) % sp.length] : sn[i % sn.length], a = slots[i * 2], z = slots[i * 2 + 1];
        if (o.fast(i)) {
          const u = sh[i % sh.length], v = ft[i % ft.length], l = [cook(SHOUR, u, r, o), ftour(v, r, o, o.train.includes(i)), main(z.ref, z.cook || z.left != null, r, o)];
          score += fit(l, T, o, FAST_SHARE);
          return { train: o.train.includes(i), fast: true, meals: { matin: { t: u, items: save(l[0]) }, gouter: { t: v, items: save(l[1]) }, soir: { ...head(z), items: save(l[2]) } } };
        }
        const lists = [cook(BREAKFAST, b, r, o), main(a.ref, a.cook || a.left != null, r, o), cook(sport ? SPORT : SNACK, s, r, o), main(z.ref, z.cook || z.left != null, r, o)];
        score += fit(lists, T, o, MEALS.map(m => SHARE[m]));
        return { train: o.train.includes(i), meals: { matin: { t: b, items: save(lists[0]) }, midi: { ...head(a), items: save(lists[1]) }, gouter: { t: s, items: save(lists[2]) }, soir: { ...head(z), items: save(lists[3]) } } };
      });
      const q = balance(days), k = (7 - o.from) / 7;
      score += Math.max(0, q.red - 500) / 25 + Math.max(0, Math.round(2 * k) - q.fish) * 1.5 + (k > .5 && !q.oily ? 3 : 0) + Math.max(0, Math.round(2 * k) - q.pulse) * 1.5;
      if (!best || score < best.score) best = { score, days };
    }
    return best.days;
  }
  /** Autres repas possibles à la place de `m`, du plus proche de l'objectif au plus éloigné. */
  function options(day, m, T, o, r = Math.random) {
    o = { ...o, light: T.kcal < 1700 };
    const others = total(MEALS.filter(x => x !== m).flatMap(x => day.meals[x] ? day.meals[x].items : []), o), now = day.meals[m];
    const want = { kcal: Math.max(150, T.kcal - others.kcal), p: Math.max(5, T.p - others.p), l: Math.max(5, T.l - others.l) };
    const make = (t, list, extra) => { const s = fit([list], want, o); const items = save(list); return { score: s, meal: { t, ...extra, items } }; };
    let l;
    if (m === 'matin' || m === 'gouter') { const P = m === 'matin' ? day.fast ? SHOUR : BREAKFAST : day.fast ? FTOUR : day.train && o.whey ? { ...SPORT, ...SNACK } : SNACK; l = keys(P, o).filter(k => k !== now.t).map(k => make(k, P === FTOUR ? ftour(k, r, o, day.train) : cook(P, k, r, o), {})); }
    else {
      const cook = !!now.cook, pool = cook ? cookedPool({ ...o, favs: Cat.mine.map(x => x.id) }) : quickPool(o);
      l = pool.filter(x => x !== now.t).map(x => make(x, main(x, cook, r, o), cook ? { cook: true } : {}));
    }
    return l.sort((a, b) => a.score - b.score).map(x => x.meal);
  }
  /** Le même repas, quantités ajustées à un autre jour : sert aux restes. */
  function adapt(day, m, ref, left, T, o, r = Math.random) {
    o = { ...o, light: T.kcal < 1700 };
    const others = total(MEALS.filter(x => x !== m).flatMap(x => day.meals[x] ? day.meals[x].items : []), o), list = main(ref, true, r, o);
    fit([list], { kcal: Math.max(150, T.kcal - others.kcal), p: Math.max(5, T.p - others.p), l: Math.max(5, T.l - others.l) }, o);
    return { t: ref, left, items: save(list) };
  }
  const title = (m, t) => { const P = m === 'matin' ? BREAKFAST : m === 'gouter' ? { ...SNACK, ...SPORT, ...FTOUR } : {}; return Object.hasOwn(P, t) ? P[t].name : (Cat.get(t) || { name: 'Repas' }).name; };

  /* ---------- Courses ---------- */
  // aliment cuit → ce qu'on achète, et grammes à acheter pour un gramme cuit
  const BUY = { 9104: [9100, .36], 9811: [9810, .42], 9683: [9610, .42], 9691: [9690, .38], 20507: [20516, .42], 20587: [20359, .4], 20502: [20501, .42], 4003: [4008, 1.05], 36018: [36017, 1.35], 26038: [26036, 1.15], 26136: [26065, 1.3], 20276: [20385, 1], 22010: [22000, 1], 22505: [22000, 1], 10101: [10021, 1.2], 20030: [20061, 1.05], 20320: [20061, 1.05], 20351: [20057, 1.1], 20352: [20009, 1.1], 18155: [18076, .012] };
  const NAMES = { 18076: 'Thé vert en feuilles', 9610: 'Semoule', 9690: 'Boulgour', 20359: 'Lentilles sèches', 20501: 'Haricots blancs secs', 26036: 'Pavé de saumon', 20061: 'Haricots verts', 20057: 'Brocoli', 22000: 'Œufs', 36017: 'Filet de poulet', 36024: 'Cuisses de poulet', 36016: 'Poulet entier ou en morceaux', 20003: 'Betterave cuite', 10001: 'Calmar', 7001: 'Baguette', 31008: 'Miel', 19644: 'Fromage blanc 0 %', 9100: 'Riz blanc', 9810: 'Pâtes', 26039: 'Thon au naturel' };
  const PIECES = { 22000: ['', '', 55], 19593: ['pot', 'pots', 125], 13034: ['', '', 140], 13039: ['', '', 150], 13005: ['', '', 120], 13037: ['', '', 140], 13021: ['', '', 60], 13024: ['', '', 60], 7001: ['baguette', 'baguettes', 250], 26039: ['petite boîte', 'petites boîtes', 90], 13009: ['', '', 100] };
  const PANTRY = set([17270, 17440, 17900, 31016, 31008, 11018, 11042, 11077, 11045, 11046, 18076, 9436, 9415, 9550, 20068, 15010, 15203]);
  const AISLES = ['Fruits et légumes', 'Viandes et poissons', 'Œufs et laitages', 'Épicerie', 'Pain et galettes', 'À vérifier au placard'];
  const DRY = set([20516, 20518, 20359, 20501, 13011, 13001, 13042, 13046, 15000, 15005, 13033, 13032, 26039, 32140]);
  function aisle(x) {
    if (x.dish) return 4; if (x.supp || x.pack || PANTRY.has(x.id)) return 5; if (DRY.has(x.id)) return 3; if (['11000', '11014', '11094'].includes(x.id)) return 0;
    if (x.id === '22000' || x.gr === 5 || x.id === '16400') return 2; if (x.id === '7001' || x.id === '7180') return 4;
    return x.gr === 2 ? 0 : x.gr === 4 ? 1 : 3;
  }
  /** Liste de courses : [{ aisle, list: [{ id, name, g, label }] }]. `items` : éléments des repas à préparer. */
  function shop(items, people, o) {
    const need = new Map(), add = (id, g) => {
      const b = BUY[id]; if (b) { id = String(b[0]); g *= b[1]; }
      const x = Cat.get(id); if (!x || !(g > 0)) return;
      if (x.dish && !['pain', 'galette'].includes(x.kind)) x.parts.forEach(p => add(p[0], p[1] * g / x.weight)); else need.set(id, (need.get(id) || 0) + g);
    };
    items.forEach(i => { const x = Cat.get(i.ref); if (!x) return; const t = Cat.tune(x, o); if (t.dish && !['pain', 'galette'].includes(t.kind)) t.parts.forEach(p => add(p[0], p[1] * i.q * people / t.weight)); else add(i.ref, i.q * (x.supp || x.pack ? 1 : people)); }); // la whey n'est que pour soi
    const rows = [...need].map(([id, g]) => {
      const x = Cat.get(id), pc = x.dish ? (/^d-khobz/.test(id) ? ['pain', 'pains', o.khobz] : ['pièce', 'pièces', x.portions[0][1]]) : PIECES[id], n = pc ? Math.ceil(g / pc[2] - .05) || 1 : 0;
      const w = g < 100 ? Math.max(5, Math.ceil(g / 5) * 5) : Math.ceil(g / 50) * 50;
      return { id, a: aisle(x), g: Math.round(g), name: NAMES[id] || x.name.replace(/,? (cru|crue|crus|crues)$/, ''), label: pc ? `${n}${pc[0] ? ' ' + (n > 1 ? pc[1] : pc[0]) : ''}` : w >= 1000 ? `${(w / 1000).toLocaleString('fr-FR')} kg` : `${w} ${id === '19041' ? 'ml' : 'g'}` };
    });
    return AISLES.map((name, a) => ({ aisle: name, list: rows.filter(x => x.a === a).sort((x, y) => x.name.localeCompare(y.name, 'fr')) })).filter(x => x.list.length);
  }
  return { MEALS, sugary, isCous, week, options, adapt, balance, shop, total, title, family, mains: [...Object.keys(COOKED), ...Object.keys(QUICK)].map(k => 'd-' + k) };
})();
