/* Mida — plats maison. Chaque plat est calculé à partir de ses ingrédients crus (grammes) et du poids
   du plat une fois cuit : l'eau ajoutée ou évaporée change le poids, pas les calories.
   Les recettes sont des versions courantes : une autre main sur l'huile change le résultat.
   Ingrédients : codes de foods.js. Portions : [nom, grammes]. */
window.MIDA_DISHES = (function () {
  'use strict';
  // ingrédients fréquents
  const I = { huile: 17270, tournesol: 17440, beurre: 16400, oignon: 20034, tomate: 20385, concentre: 20068, ail: 11000, persil: 11014, coriandre: 11094, sucre: 31016, miel: 31008, farine: 9436, farineC: 9415, orge: 9550, semoule: 9610, graine: 9683, levure: 11045, oeuf: 22000, carotte: 20009, courgette: 20020, navet: 20064, courge: 20166, chou: 20069, pdt: 4008, poischiche: 20507, olive: 13033, citron: 13009, agneau: 21504, boeuf: 6231, hache: 6254, cuisse: 36024, filet: 36017, amande: 15000, sesame: 15010, lentille: 20587 };
  const bol = g => ['bol', g], assiette = g => ['assiette', g], louche = ['louche', 120], cs = g => ['cuillère à soupe', g];
  const D = [
    // soupes et légumineuses
    ['harira', 'Harira', 'hrira soupe ramadan', 'soupe', 2600, { boeuf: 200, tomate: 800, concentre: 60, oignon: 150, 20023: 100, persil: 20, coriandre: 20, poischiche: 200, lentille: 150, 9810: 60, farine: 70, huile: 30 }, [bol(250), louche]],
    ['bissara', 'Bissara', 'bessara feves puree', 'soupe', 1200, { 20518: 300, ail: 15, huile: 45, 11042: 3 }, [bol(250), louche]],
    ['loubia', 'Loubia (haricots blancs)', 'haricots loubya', 'legumineuse', 1100, { 20502: 700, tomate: 300, oignon: 120, concentre: 30, ail: 10, huile: 45, persil: 10 }, [assiette(250), louche]],
    ['aadess', 'Lentilles à la marocaine', 'aadess adess 3dess', 'legumineuse', 1100, { lentille: 750, tomate: 250, oignon: 120, concentre: 20, ail: 10, huile: 45, coriandre: 10 }, [assiette(250), louche]],
    // salades et légumes
    ['salade-marocaine', 'Salade marocaine', 'tomate concombre oignon', 'salade', 540, { tomate: 300, 20019: 150, oignon: 50, persil: 10, huile: 20, citron: 15 }, [['petite assiette', 150], cs(25)]],
    ['zaalouk', 'Zaalouk', 'zaalouk aubergine zalouk', 'salade', 650, { 20053: 600, tomate: 350, ail: 12, huile: 75, coriandre: 10, 11042: 2 }, [['petite assiette', 120], cs(30)]],
    ['taktouka', 'Taktouka', 'poivron tomate chakchouka', 'salade', 600, { 20085: 450, tomate: 450, ail: 10, huile: 65, coriandre: 8 }, [['petite assiette', 120], cs(30)]],
    ['carottes-chermoula', 'Carottes à la chermoula', 'khizou', 'salade', 540, { 20352: 500, ail: 8, huile: 25, citron: 10, coriandre: 8 }, [['petite assiette', 120], cs(25)]],
    // tajines
    ['tajine-poulet-olives', 'Tajine de poulet, olives et citron', 'djaj mhammer mqualli', 'tajine', 1150, { cuisse: 800, oignon: 350, olive: 100, citron: 40, ail: 12, huile: 45, coriandre: 15 }, [assiette(300)]],
    ['tajine-poulet-legumes', 'Tajine de poulet aux légumes', 'djaj khodra', 'tajine', 1500, { cuisse: 600, pdt: 350, carotte: 250, courgette: 250, tomate: 200, oignon: 150, huile: 45 }, [assiette(350)]],
    ['tajine-viande-legumes', 'Tajine de viande aux légumes', 'lham khodra boeuf agneau', 'tajine', 1500, { boeuf: 600, pdt: 350, carotte: 250, courgette: 250, tomate: 200, oignon: 150, huile: 45 }, [assiette(350)]],
    ['tajine-viande-pruneaux', 'Tajine de viande aux pruneaux', 'lham barkouk', 'tajine', 1000, { agneau: 700, oignon: 300, 13042: 180, miel: 40, amande: 40, huile: 40 }, [assiette(280)]],
    ['tajine-viande-olives', 'Tajine de viande aux olives', 'lham zitoun', 'tajine', 1050, { boeuf: 700, oignon: 300, olive: 150, ail: 12, huile: 40, coriandre: 10 }, [assiette(300)]],
    ['tajine-kefta', 'Tajine de kefta aux œufs', 'kefta mkaouara boulettes', 'tajine', 1050, { hache: 500, tomate: 700, oignon: 120, oeuf: 200, ail: 10, huile: 25, coriandre: 10 }, [assiette(300)]],
    ['tajine-poisson', 'Tajine de poisson', 'hout chermoula', 'tajine', 1300, { 26044: 700, pdt: 300, tomate: 300, 20085: 150, carotte: 150, huile: 50, coriandre: 15, ail: 12 }, [assiette(350)]],
    // couscous et plats de fête
    ['couscous-poulet', 'Couscous poulet, sept légumes', 'seksu ksksou', 'couscous', 2900, { graine: 1300, cuisse: 600, carotte: 250, courgette: 250, navet: 200, courge: 250, chou: 200, poischiche: 150, oignon: 150, huile: 40, beurre: 25 }, [assiette(450)]],
    ['couscous-viande', 'Couscous viande, sept légumes', 'seksu ksksou lham', 'couscous', 2900, { graine: 1300, boeuf: 600, carotte: 250, courgette: 250, navet: 200, courge: 250, chou: 200, poischiche: 150, oignon: 150, huile: 40, beurre: 25 }, [assiette(450)]],
    ['couscous-legumes', 'Couscous aux légumes, sans viande', 'seksu ksksou khodra', 'couscous', 2600, { graine: 1300, carotte: 300, courgette: 300, navet: 200, courge: 300, chou: 250, poischiche: 200, oignon: 150, huile: 40, beurre: 20 }, [assiette(450)]],
    ['rfissa', 'Rfissa', 'trid poulet lentilles fenugrec msemen', 'couscous', 2000, { cuisse: 700, lentille: 300, oignon: 400, semoule: 200, farine: 300, huile: 110, beurre: 30, 11077: 10 }, [assiette(400)]],
    // grillades et poisson
    ['brochettes-kefta', 'Brochettes de kefta', 'viande hachee grillee', 'grillade', 390, { hache: 500, oignon: 60, persil: 10, coriandre: 10 }, [['brochette', 65]]],
    ['brochettes-poulet', 'Brochettes de poulet', 'djaj blanc grille', 'grillade', 400, { filet: 550, huile: 15, ail: 5, citron: 10 }, [['brochette', 70]]],
    ['sardines-grillees', 'Sardines grillées à la chermoula', 'hout serdine', 'grillade', 420, { 26065: 500, huile: 15, ail: 8, coriandre: 10, citron: 10 }, [['sardine', 45]]],
    ['oeufs-tomate', 'Œufs à la tomate', 'bid maticha chakchouka omelette', 'oeuf', 430, { oeuf: 200, tomate: 350, ail: 5, huile: 15 }, [assiette(215)]],
    // pains et galettes
    ['khobz', 'Khobz blanc', 'pain marocain rond khoubz', 'pain', 720, { farine: 500, levure: 6, huile: 5 }, [['quart de pain', 60], ['demi-pain', 120], ['pain entier', 240]]],
    ['khobz-complet', 'Khobz complet', 'pain rond khoubz', 'pain', 740, { farineC: 500, levure: 6, huile: 5 }, [['quart de pain', 60], ['demi-pain', 120], ['pain entier', 240]]],
    ['khobz-orge', 'Khobz d\'orge', 'pain chair', 'pain', 750, { orge: 350, farine: 150, levure: 6, huile: 5 }, [['quart de pain', 60], ['demi-pain', 120], ['pain entier', 240]]],
    ['msemen', 'Msemen', 'crepe feuilletee rghaif meloui', 'galette', 850, { farine: 350, semoule: 200, tournesol: 60, beurre: 50 }, [['msemen', 85]]],
    ['harcha', 'Harcha', 'galette semoule', 'galette', 640, { semoule: 400, beurre: 90, sucre: 20, 19041: 180, 11046: 8 }, [['part', 80]]],
    ['baghrir', 'Baghrir', 'crepe mille trous', 'galette', 850, { semoule: 300, farine: 80, levure: 6, 11046: 6 }, [['baghrir', 55]]],
    // boissons et douceurs
    ['the-menthe', 'Thé à la menthe sucré', 'atay the', 'boisson', 1000, { 18155: 930, sucre: 70 }, [['verre', 120]]],
    ['the-menthe-peu', 'Thé à la menthe peu sucré', 'atay the', 'boisson', 1000, { 18155: 970, sucre: 30 }, [['verre', 120]]],
    ['jus-avocat', 'Jus d\'avocat au lait', 'panache smoothie', 'boisson', 700, { 13004: 200, 19041: 460, sucre: 40 }, [['verre', 250]]],
    ['amlou', 'Amlou', 'amande argan miel tartiner', 'douceur', 480, { 15000: 250, 17900: 150, miel: 80 }, [cs(18), ['cuillère à café', 7]]],
    ['chebakia', 'Chebakia', 'griouech ramadan miel sesame', 'douceur', 900, { farine: 400, sesame: 100, beurre: 50, huile: 30, oeuf: 50, tournesol: 90, miel: 280 }, [['pièce', 30]]],
    ['sellou', 'Sellou', 'sfouf zmita', 'douceur', 1150, { farine: 400, amande: 250, sesame: 200, beurre: 150, miel: 80, sucre: 80 }, [cs(20)]],
  ];
  return D.map(([id, name, alias, kind, weight, parts, portions]) => ({ id: 'd-' + id, name, alias, kind, weight, portions, parts: Object.entries(parts).map(([k, g]) => [String(I[k] || k), g]) }));
})();
