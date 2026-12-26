/* Mida — calculs : objectif du jour et valeurs d'une quantité. Aucun affichage ici.
   Repères : dépense de repos par la formule de Mifflin-St Jeor (point de départ, à ± 10 % pour la plupart),
   protéines à 2 g/kg, dans la zone de 1,9 à 3,2 g/kg décrite pour les personnes entraînées en déficit. */
window.MidaCalc = (function () {
  'use strict';
  const GOALS = {
    recomp: { name: 'Perdre du gras, gagner du muscle', short: 'Gras en moins, muscle en plus', d: -.15 },
    cut: { name: 'Perdre du gras en priorité', short: 'Perte de gras', d: -.2 },
    keep: { name: 'Rester stable', short: 'Maintien', d: 0 },
    bulk: { name: 'Prendre du muscle', short: 'Prise de muscle', d: .1 },
  };
  const ACTIVITY = {
    sit: { name: 'Assis', hint: 'Bureau, voiture', f: 1.3 },
    light: { name: 'Un peu actif', hint: 'Je marche chaque jour', f: 1.4 },
    active: { name: 'Actif', hint: 'Souvent debout', f: 1.55 },
    hard: { name: 'Physique', hint: 'Métier de force', f: 1.7 },
  };
  const TRAIN_SHIFT = 160; // kcal de glucides (40 g) en plus un jour de séance, repris sur les jours de repos
  /* Activités : [intensité, MET, repère]. Valeurs du Compendium 2024 des activités physiques (adultes) :
     1 MET = le repos, soit environ 1 kcal par kg et par heure. Foot « normal » : entre l'amical (7) et la compétition (9,5). */
  const ACTS = {
    foot: { name: 'Mini-foot', lv: [['Tranquille', 7, 'Entre amis, avec des pauses'], ['Normal', 8, 'Tu cours une bonne partie du match'], ['Intense', 9.5, 'Rythme de compétition']] },
    velo: { name: 'Vélo', lv: [['Tranquille', 6.8, '16 à 19 km/h'], ['Normal', 8, '19 à 22 km/h'], ['Intense', 10, '22 à 26 km/h']] },
    marche: { name: 'Marche', lv: [['Normale', 3.8, '4,5 à 5,5 km/h'], ['Rapide', 4.8, 'Plus de 5,5 km/h']] },
    rando: { name: 'Randonnée', lv: [['Tranquille', 3.8, 'Chemins et collines, sans se presser'], ['Normale', 5.3, 'Chemins et collines, bon pas'], ['Soutenue', 6, 'Terrain varié']] },
    course: { name: 'Course', lv: [['Footing', 7.5, 'À ton rythme'], ['Normale', 9.3, 'Environ 10 km/h'], ['Rapide', 11.8, 'Environ 12 km/h']] },
    nage: { name: 'Natation', lv: [['Tranquille', 5.8, 'Longueurs en crawl, sans forcer'], ['Intense', 9.8, 'Longueurs en crawl, rapides']] },
    basket: { name: 'Basket', lv: [['Tranquille', 6, 'Tirs et jeu libre'], ['Normal', 7.5, ''], ['Match', 8, '']] },
    tennis: { name: 'Tennis', lv: [['Double', 6, ''], ['Normal', 6.8, ''], ['Simple', 8, 'Match en simple']] },
  };
  /** Calories dépensées en plus du repos, déjà compté dans la dépense du jour. */
  const burn = (t, lv, min, kg) => { const a = Object.hasOwn(ACTS, t) ? ACTS[t].lv[lv] : null; return a ? Math.round((a[1] - 1) * kg * min / 60) : 0; };
  /** Part rendue à l'objectif, par prudence car ce sont des estimations : la moitié en perte de gras, davantage sinon. */
  const deficit = (p, year) => { const d = GOALS[p.goal].d; return d < 0 && (year - p.birth < 18 || bmi(p) < 18.5) ? 0 : d; };
  const backShare = (p, now = new Date()) => deficit(p, now.getFullYear()) < 0 ? .5 : .8;
  const bmi = p => p.weight / (p.height / 100) ** 2;

  /** Objectif du jour. `train` : jour de séance. `adj` : correction de la dépense tirée du suivi.
      `act` : calories des activités du jour, dont une partie revient en glucides.
      Renvoie null si le profil est incomplet. */
  function target(p, train, now = new Date(), adj = 0, act = 0) {
    if (!p || !p.sex || !p.birth || !p.height || !p.weight) return null;
    const age = now.getFullYear() - p.birth, b = bmi(p), notes = [];
    const bmr = 10 * p.weight + 6.25 * p.height - 5 * age + (p.sex === 'm' ? 5 : -161);
    const n = Math.min(7, Math.max(0, p.sessions || 0));
    // musculation : environ 4 kcal par kg et par heure au-dessus du repos
    const tdee = bmr * ACTIVITY[p.activity].f + n * 4 * p.weight / 7 + adj;
    let d = GOALS[p.goal].d;
    if (d < 0 && age < 18) { d = 0; notes.push('Avant 18 ans, Mida ne propose pas de déficit : demande conseil à un médecin.'); }
    else if (d < 0 && b < 18.5) { d = 0; notes.push('Ton poids est déjà bas pour ta taille : Mida ne propose pas de déficit.'); }
    let kcal = tdee * (1 + d);
    const floor = Math.min(tdee, Math.max(bmr, p.sex === 'm' ? 1500 : 1200));
    if (kcal < floor) { kcal = floor; notes.push('Déficit réduit pour ne pas descendre sous tes besoins de repos.'); }
    if (n > 0 && n < 7) kcal += train ? TRAIN_SHIFT * (7 - n) / 7 : -TRAIN_SHIFT * n / 7;
    if (act > 0) kcal += act * backShare(p, now);
    // au-delà d'un IMC de 27, les protéines se comptent sur un poids de référence
    const ref = Math.min(p.weight, 27 * (p.height / 100) ** 2);
    const prot = 2 * ref, fat = Math.max(.6 * ref, tdee * (1 + d) * .28 / 9);
    kcal = Math.round(kcal / 10) * 10;
    return { kcal, p: Math.round(prot), l: Math.round(fat), g: Math.max(0, Math.round((kcal - prot * 4 - fat * 9) / 4)), bmr: Math.round(bmr), tdee: Math.round(tdee), pct: d, notes };
  }

  const KEYS = ['kcal', 'p', 'g', 'l', 'f'];
  /** Valeurs de `grams` d'un aliment donné pour 100 g. Une valeur inconnue reste inconnue. */
  const scale = (x, grams) => Object.fromEntries(KEYS.map(k => [k, x[k] == null ? null : x[k] * grams / 100]));
  /** Total d'une liste ; les valeurs inconnues ne sont pas comptées. */
  const sum = list => list.reduce((a, x) => { KEYS.forEach(k => { a[k] += x[k] || 0; }); return a; }, { kcal: 0, p: 0, g: 0, l: 0, f: 0 });
  /** Valeurs pour 100 g d'un plat, depuis ses ingrédients. */
  function dish(d, byId) {
    const t = sum(d.parts.map(([c, g]) => { const x = byId(c); if (!x) throw new Error(`${d.id} : ingrédient ${c} absent`); return scale(x, g); }));
    return Object.fromEntries(KEYS.map(k => [k, t[k] * 100 / d.weight]));
  }
  const FATS = ['17270', '17440', '16400', '17900'], SUGAR = '31016';
  const LEVELS = { h: { peu: .5, normal: 1, fort: 1.6 }, s: { sans: 0, peu: .45, normal: 1, fort: 1.5 } };
  const lv = (k, v) => Object.hasOwn(LEVELS[k], v) ? LEVELS[k][v] : 1;
  /** Réglages possibles d'un plat : matière grasse de cuisson, sucre des boissons. */
  const knobs = d => ({ h: d.dish && !d.mine && !['pain', 'galette', 'douceur', 'boisson'].includes(d.kind) && d.parts.some(p => FATS.includes(p[0])), s: d.dish && !d.mine && d.kind === 'boisson' && d.parts.some(p => p[0] === SUGAR) });
  /** Le même plat avec plus ou moins d'huile (`h`) ou de sucre (`s`). Le poids du plat suit. */
  function tune(d, o, byId) {
    const k = knobs(d), h = k.h ? lv('h', o.h) : 1, s = k.s ? lv('s', o.s) : 1;
    if (h === 1 && s === 1) return d;
    const parts = d.parts.map(([c, g]) => [c, g * (k.h && FATS.includes(c) ? h : k.s && c === SUGAR ? s : 1)]);
    const weight = d.weight + parts.reduce((a, p, i) => a + p[1] - d.parts[i][1], 0);
    const t = { ...d, parts, weight }; return Object.assign(t, dish(t, byId));
  }
  return { ACTS, burn, backShare, LEVELS, knobs, tune, GOALS, ACTIVITY, KEYS, target, scale, sum, dish, bmi };
})();
