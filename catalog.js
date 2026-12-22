/* Mida — catalogue : plats maison et aliments Ciqual, recherche et portions usuelles. */
window.MidaCatalog = (function () {
  'use strict';
  const { groups, rows } = window.MIDA_FOODS, C = window.MidaCalc;
  const norm = s => s.toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const n = v => v === '' ? null : Number(v);
  const foods = rows.split('\n').map(r => { const [c, name, gr, kcal, p, g, l, f] = r.split('\t'); return { id: c, name, group: groups[+gr], gr: +gr, kcal: n(kcal), p: n(p), g: n(g), l: n(l), f: n(f), key: norm(name) }; });
  // aliments de tous les jours : un nom simple, et la tête des résultats
  const COMMON = { 13005: 'Banane', 13039: 'Pomme', 13034: 'Orange', 13037: 'Poire', 13024: 'Clémentine', 13012: 'Figue fraîche', 13014: 'Fraises', 13018: 'Grenade', 13021: 'Kiwi', 13025: 'Mangue', 13026: 'Melon', 13036: 'Pastèque', 13011: 'Datte sèche', 13004: 'Avocat', 9104: 'Riz blanc cuit', 9103: 'Riz complet cuit', 9811: 'Pâtes cuites', 9871: 'Pâtes complètes cuites', 9683: 'Semoule de couscous cuite', 9691: 'Boulgour cuit', 9341: 'Quinoa cuit', 32140: 'Flocons d\'avoine', 7001: 'Pain blanc, baguette', 7110: 'Pain complet', 19593: 'Yaourt nature', 19594: 'Yaourt nature 0 %', 19646: 'Fromage blanc nature', 19644: 'Fromage blanc nature 0 %', 19041: 'Lait demi-écrémé', 19023: 'Lait entier', 12115: 'Emmental', 12066: 'Feta', 12736: 'Gouda', 12303: 'Fromage fondu en triangle', 22010: 'Œuf dur', 22000: 'Œuf cru', 22505: 'Œuf au plat sans matière grasse', 36018: 'Poulet, filet grillé', 36006: 'Poulet, cuisse au four sans peau', 36306: 'Dinde, escalope grillée', 28964: 'Jambon de dinde', 6251: 'Bœuf haché 5 % cuit', 6255: 'Bœuf haché 15 % cuit', 26039: 'Thon au naturel en boîte', 26034: 'Sardines à l\'huile en boîte', 26136: 'Sardine grillée', 10101: 'Crevettes cuites', 20587: 'Lentilles cuites', 20507: 'Pois chiches cuits', 20502: 'Haricots blancs cuits', 4003: 'Pomme de terre à l\'eau', 4030: 'Frites au four', 20320: 'Haricots verts cuits', 20351: 'Brocoli cuit', 20276: 'Tomate crue', 20019: 'Concombre', 20352: 'Carottes cuites', 20009: 'Carotte crue', 17270: 'Huile d\'olive', 17440: 'Huile de tournesol', 17900: 'Huile d\'argan', 16400: 'Beurre', 31016: 'Sucre', 31008: 'Miel', 15000: 'Amandes', 15005: 'Noix', 15053: 'Cacahuètes grillées', 15202: 'Beurre de cacahuète', 13033: 'Olives vertes', 13032: 'Olives noires', 18004: 'Café sans sucre', 18155: 'Thé vert sans sucre', 2013: 'Jus d\'orange frais', 31074: 'Chocolat noir 70 %' };
  Object.entries(COMMON).forEach(([c, name]) => { const x = foods.find(f => f.id === c); if (x) Object.assign(x, { full: x.name, name, key: norm(name), more: x.key, common: true }); });
  const map = new Map(foods.map(x => [x.id, x]));
  const dishes = window.MIDA_DISHES.map(d => Object.assign({}, d, C.dish(d, c => map.get(c)), { dish: true, group: 'Plat maison', key: norm(d.name), more: norm(d.alias) }));
  dishes.forEach(d => map.set(d.id, d));
  const all = [...dishes, ...foods];

  // poids moyens d'une portion courante, partie comestible ; la première règle qui convient gagne
  const RULES = [
    [/^oeuf (dur|cru|poche|a la coque|au plat)/, [['œuf', 55]]],
    [/^huile/, [['cuillère à soupe', 13], ['cuillère à café', 4.5]]],
    [/^(beurre|margarine)/, [['noisette', 5], ['cuillère à soupe', 14]]],
    [/^(miel|confiture|sirop|pate a tartiner|tahin)/, [['cuillère à soupe', 20], ['cuillère à café', 8]]],
    [/^sucre/, [['cuillère à café', 5], ['morceau', 6]]],
    [/^banane/, [['banane', 120]]], [/^pomme(?! de terre)/, [['pomme', 150]]], [/^(orange|poire|peche)\b/, [['fruit', 140]]],
    [/^(clementine|mandarine|kiwi|abricot|prune|figue)\b/, [['fruit', 60]]],
    [/^datte/, [['datte', 9]]], [/^(pruneau|figue seche)/, [['pièce', 10]]], [/^avocat/, [['demi-avocat', 80]]],
    [/^tomate (crue|ronde|sans|grappe)/, [['tomate', 120]]], [/^olive/, [['olive', 4], ['poignée', 30]]],
    [/^(amande|noix|noisette|pistache|cacahuetes? |graine|raisin sec)/, [['poignée', 30]]],
    [/^(yaourt|fromage blanc|petit suisse|skyr|creme dessert)/, [['pot', 125], ['bol', 200]]],
    [/^lait (?!en poudre|concentre)/, [['verre', 200], ['bol', 250]]],
    [/^(fromage|camembert|emmental|comte|gouda|mozzarella|feta|chevre)/, [['part', 30]]],
    [/^pain/, [['tranche', 30], ['quart de baguette', 60]]],
    [/^(jambon)/, [['tranche', 40]]],
    [/^(sardine grillee|sardine cuite)/, [['sardine', 45]]],
    [/^chocolat (noir|au lait|blanc)/, [['carré', 10]]],
    [/^(riz|pates|semoule|boulgour|quinoa|polenta).*cuit/, [['assiette', 200], ['cuillère à soupe', 25]]],
    [/^(flocon|muesli|cereales)/, [['bol', 50], ['cuillère à soupe', 10]]],
    [/^(thon|sardines?|maquereau).*(appertise|boite)/, [['petite boîte', 90]]],
    [/^(cafe|the) .*(infuse|pret|sans sucre)/, [['tasse', 150]]],
    [/(whey|proteine).*poudre/, [['dose', 30]]],
  ];
  const BY_GROUP = { 1: [['assiette', 250]], 2: [['portion', 150], ['cuillère à soupe', 25]], 4: [['portion', 120]], 6: [['verre', 200]], 7: [['portion', 30]], 8: [['boule', 50]], 9: [['cuillère à soupe', 12]] };
  /** Portions d'un aliment : [nom, grammes]. Les grammes sont toujours proposés en dernier. */
  function portions(x) {
    const r = x.dish ? x.portions : (RULES.find(([re]) => re.test(x.key)) || [0, BY_GROUP[x.gr] || []])[1];
    return [...r, ['g', 1]];
  }

  const SYN = { batata: 'pomme de terre', btata: 'pomme de terre', djaj: 'poulet', lben: 'lait fermente', tmar: 'datte', zit: 'huile', bid: 'oeuf', whey: 'proteine poudre' };
  /** Recherche : tous les mots doivent être présents ; plats maison et noms courts d'abord. */
  function search(q, { limit = 40, boost = () => 0, only = null } = {}) {
    const words = norm(q).split(' ').filter(Boolean);
    const run = ws => {
      const out = [];
      for (const x of all) {
        if (only && !only(x)) continue;
        let s = 0;
        for (const w of ws) {
          const i = (' ' + x.key).indexOf(' ' + w);
          if (i === 0) s += 30; else if (i > 0) s += 14; else if (x.more && (' ' + x.more).includes(' ' + w)) s += 18; else if (w.length > 3 && x.key.includes(w)) s += 3; else { s = -1; break; }
          if ((' ' + x.key + ' ').includes(' ' + w + ' ')) s += 6;
        }
        if (s < 0) continue;
        out.push([s + (x.dish ? 12 : x.common ? 22 : /preemballe|poudre|surgele|deshydrate|\bcrue?s?$/.test(x.key) ? -8 : 0) + boost(x.id) - x.key.length / 8, x]);
      }
      return out.sort((a, b) => b[0] - a[0] || a[1].name.localeCompare(b[1].name, 'fr')).slice(0, limit).map(a => a[1]);
    };
    const res = run(words);
    if (words.some(w => SYN[w])) { const more = run(words.flatMap(w => (SYN[w] || w).split(' '))); return [...new Set([...res, ...more])].slice(0, limit); }
    return res;
  }
  return { COMMON, all, dishes, foods, groups, get: id => map.get(id) || null, portions, search, norm };
})();
