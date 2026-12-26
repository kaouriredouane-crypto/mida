/* Mida — plats maison. Chaque plat est calculé à partir de ses ingrédients crus (grammes) et du poids
   du plat une fois cuit : l'eau ajoutée ou évaporée change le poids, pas les calories.
   Les recettes sont des versions courantes : une autre main sur l'huile change le résultat.
   Ingrédients : codes de foods.js. Portions : [nom, grammes]. */
window.MIDA_DISHES = (function () {
  'use strict';
  // ingrédients fréquents
  const I = { huile: 17270, tournesol: 17440, beurre: 16400, oignon: 20034, tomate: 20385, concentre: 20068, ail: 11000, persil: 11014, coriandre: 11094, sucre: 31016, miel: 31008, farine: 9436, farineC: 9415, orge: 9550, semoule: 9610, graine: 9683, levure: 11045, oeuf: 22000, carotte: 20009, courgette: 20020, navet: 20064, courge: 20166, chou: 20069, pdt: 4008, poischiche: 20507, olive: 13033, citron: 13009, agneau: 21504, boeuf: 6231, hache: 6254, cuisse: 36024, filet: 36017, amande: 15000, sesame: 15010, lentille: 20587, concombre: 20019, laitue: 20171, feta: 12066, grec: 19860, tahin: 15203, riz: 9104, pates: 9811, filo: 23445, epinard: 20059, poivron: 20087, pois: 20072, lait: 19041, thon: 26039, noix: 15005, crevette: 10021, aubergine: 20053, parmesan: 12120, vinaigre: 11018 };
  const bol = g => ['bol', g], assiette = g => ['assiette', g], louche = ['louche', 120], cs = g => ['cuillère à soupe', g];
  const D = [
    // soupes et légumineuses
    ['harira', 'Harira', 'hrira soupe ramadan', 'soupe', 2600, { boeuf: 200, tomate: 800, concentre: 60, oignon: 150, 20023: 100, persil: 20, coriandre: 20, poischiche: 200, lentille: 150, 9810: 60, farine: 70, huile: 30 }, [bol(250), louche]],
    ['bissara', 'Bissara', 'bessara feves puree', 'soupe', 1200, { 20518: 300, ail: 15, huile: 45, 11042: 3 }, [bol(250), louche]],
    ['loubia', 'Loubia (haricots blancs)', 'haricots loubya', 'legumineuse', 1100, { 20502: 700, tomate: 300, oignon: 120, concentre: 30, ail: 10, huile: 45, persil: 10 }, [assiette(250), louche]],
    ['frites-patate-douce-four', 'Frites de patate douce au four', 'pomme de terre douce', 'legumineuse', 400, { 4101: 600, huile: 25 }, [['portion', 150], ['grande portion', 250]]],
    ['frites-patate-douce', 'Frites de patate douce à la friteuse', 'pomme de terre douce frite', 'legumineuse', 360, { 4101: 600, tournesol: 45 }, [['portion', 150], ['grande portion', 250]]],
    ['aadess', 'Lentilles à la marocaine', 'aadess adess 3dess', 'legumineuse', 1100, { lentille: 750, tomate: 250, oignon: 120, concentre: 20, ail: 10, huile: 45, coriandre: 10 }, [assiette(250), louche]],
    ['chorba', 'Chorba aux légumes et vermicelles', 'soupe chaaria', 'soupe', 2000, { carotte: 250, courgette: 250, pdt: 200, tomate: 250, oignon: 100, 9810: 80, concentre: 30, huile: 35, coriandre: 10 }, [bol(250), louche]],
    ['hssoua', 'Hssoua d\'orge au lait', 'hsoua belboula tchicha soupe', 'soupe', 1300, { 9321: 130, lait: 500, huile: 15 }, [bol(250), louche]],
    // salades et légumes
    ['salade-marocaine', 'Salade marocaine', 'tomate concombre oignon', 'salade', 540, { tomate: 300, 20019: 150, oignon: 50, persil: 10, huile: 20, citron: 15 }, [['petite assiette', 150], cs(25)]],
    ['zaalouk', 'Zaalouk', 'zaalouk aubergine zalouk', 'salade', 650, { 20053: 600, tomate: 350, ail: 12, huile: 75, coriandre: 10, 11042: 2 }, [['petite assiette', 120], cs(30)]],
    ['taktouka', 'Taktouka', 'poivron tomate chakchouka', 'salade', 600, { 20085: 450, tomate: 450, ail: 10, huile: 65, coriandre: 8 }, [['petite assiette', 120], cs(30)]],
    ['carottes-chermoula', 'Carottes à la chermoula', 'khizou', 'salade', 540, { 20352: 500, ail: 8, huile: 25, citron: 10, coriandre: 8 }, [['petite assiette', 120], cs(25)]],
    ['bakoula', 'Bakoula (épinards ou mauve)', 'khoubiza blette', 'salade', 600, { epinard: 800, ail: 12, huile: 50, olive: 50, citron: 20, coriandre: 15 }, [['petite assiette', 120], cs(30)]],
    ['salade-betterave', 'Salade de betterave', 'barba', 'salade', 540, { 20003: 480, oignon: 30, huile: 20, vinaigre: 15, persil: 5 }, [['petite assiette', 130]]],
    ['salade-pdt', 'Salade de pommes de terre', 'batata mchermla', 'salade', 640, { 4003: 550, oignon: 40, huile: 35, vinaigre: 15, persil: 10 }, [['petite assiette', 150]]],
    ['maakouda', 'Maakouda', 'galette pomme de terre beignet', 'salade', 680, { 4003: 500, oeuf: 50, farine: 60, tournesol: 70, ail: 6, coriandre: 8 }, [['pièce', 60]]],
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
    ['seffa', 'Seffa (semoule ou vermicelle sucrés)', 'medfouna amande cannelle', 'couscous', 1450, { graine: 1200, beurre: 80, sucre: 70, amande: 80, 13046: 50 }, [assiette(300)]],
    ['pastilla-poulet', 'Pastilla au poulet', 'bastilla bestila amande', 'couscous', 1550, { filo: 250, cuisse: 600, oignon: 400, oeuf: 250, amande: 150, beurre: 80, huile: 40, sucre: 50 }, [['part', 190]]],
    ['pastilla-poisson', 'Pastilla aux fruits de mer', 'bastilla hout crevette', 'couscous', 1500, { filo: 250, crevette: 300, 26044: 350, 10001: 200, 9900: 100, beurre: 70, huile: 40, persil: 20 }, [['part', 190]]],
    ['tajine-pil-pil', 'Tajine pil-pil aux crevettes', 'pilpil pile gambas ail piment', 'tajine', 850, { crevette: 600, tomate: 400, concentre: 20, ail: 25, 20151: 10, huile: 55, citron: 15, persil: 10, coriandre: 10 }, [assiette(210), ['petite assiette', 140]]],
    ['tanjia', 'Tanjia marrakchia', 'tangia lham', 'tajine', 950, { 21514: 1000, ail: 40, citron: 40, huile: 40, beurre: 15 }, [assiette(250)]],
    ['tajine-legumes', 'Tajine de légumes, sans viande', 'khodra vegetarien', 'tajine', 1250, { pdt: 400, carotte: 300, courgette: 300, tomate: 250, oignon: 150, poischiche: 100, huile: 45 }, [assiette(350)]],
    ['tajine-petits-pois', 'Tajine de viande, petits pois et artichauts', 'jelbana qoq lham', 'tajine', 1300, { boeuf: 550, pois: 400, 20052: 300, oignon: 150, huile: 45, coriandre: 10 }, [assiette(330)]],
    ['tajine-abricots', 'Tajine de viande aux abricots secs', 'lham mechmach', 'tajine', 1000, { agneau: 700, oignon: 300, 13001: 150, miel: 35, amande: 30, huile: 40 }, [assiette(280)]],
    // grillades et poisson
    ['brochettes-kefta', 'Brochettes de kefta', 'viande hachee grillee', 'grillade', 390, { hache: 500, oignon: 60, persil: 10, coriandre: 10 }, [['brochette', 65]]],
    ['brochettes-poulet', 'Brochettes de poulet', 'djaj blanc grille', 'grillade', 400, { filet: 550, huile: 15, ail: 5, citron: 10 }, [['brochette', 70]]],
    ['sardines-grillees', 'Sardines grillées à la chermoula', 'hout serdine', 'grillade', 420, { 26065: 500, huile: 15, ail: 8, coriandre: 10, citron: 10 }, [['sardine', 45]]],
    ['oeufs-tomate', 'Œufs à la tomate', 'bid maticha chakchouka omelette', 'oeuf', 430, { oeuf: 200, tomate: 350, ail: 5, huile: 15 }, [assiette(215)]],
    ['poulet-roti', 'Poulet rôti mhammer', 'djaj mhamer four', 'grillade', 900, { 36016: 1100, oignon: 100, ail: 10, beurre: 25, huile: 25 }, [['cuisse ou aile', 160], assiette(250)]],
    ['poisson-frit', 'Friture de poisson', 'hout mqli calamar merlan', 'grillade', 480, { 26095: 350, 10001: 150, farine: 45, tournesol: 60 }, [assiette(200)]],
    ['poisson-four', 'Dorade au four à la chermoula', 'hout ferran', 'grillade', 620, { 26088: 500, tomate: 150, pdt: 100, huile: 25, ail: 8, coriandre: 10, citron: 10 }, [assiette(250)]],
    ['omelette', 'Omelette nature', 'bid oeufs', 'oeuf', 165, { oeuf: 165, huile: 8 }, [['omelette de 3 œufs', 165], ['omelette de 2 œufs', 110]]],
    ['bocadillo-kefta', 'Sandwich à la kefta', 'bocadillo snack', 'plat', 330, { 7001: 120, hache: 140, tomate: 50, oignon: 30, laitue: 15, huile: 5 }, [['sandwich', 330]]],
    ['bocadillo-thon', 'Sandwich au thon', 'bocadillo snack', 'plat', 330, { 7001: 120, thon: 80, tomate: 50, olive: 15, oeuf: 50, laitue: 15, huile: 10 }, [['sandwich', 330]]],
    // pains et galettes
    ['khobz', 'Khobz blanc', 'pain marocain rond khoubz', 'pain', 720, { farine: 500, levure: 6, huile: 5 }, [['quart de pain', 60], ['demi-pain', 120], ['pain entier', 240]]],
    ['khobz-complet', 'Khobz complet', 'pain rond khoubz', 'pain', 740, { farineC: 500, levure: 6, huile: 5 }, [['quart de pain', 60], ['demi-pain', 120], ['pain entier', 240]]],
    ['khobz-orge', 'Khobz d\'orge', 'pain chair', 'pain', 750, { orge: 350, farine: 150, levure: 6, huile: 5 }, [['quart de pain', 60], ['demi-pain', 120], ['pain entier', 240]]],
    ['msemen', 'Msemen', 'crepe feuilletee rghaif meloui', 'galette', 850, { farine: 350, semoule: 200, tournesol: 60, beurre: 50 }, [['msemen', 85]]],
    ['harcha', 'Harcha', 'galette semoule', 'galette', 640, { semoule: 400, beurre: 90, sucre: 20, 19041: 180, 11046: 8 }, [['part', 80]]],
    ['baghrir', 'Baghrir', 'crepe mille trous', 'galette', 850, { semoule: 300, farine: 80, levure: 6, 11046: 6 }, [['baghrir', 55]]],
    // boissons et douceurs
    ['the-menthe', 'Thé à la menthe', 'atay the sucre', 'boisson', 1000, { 18155: 930, sucre: 70 }, [['verre', 120]]],
    ['the-menthe-peu', 'Thé à la menthe peu sucré', 'atay the', 'boisson', 1000, { 18155: 970, sucre: 30 }, [['verre', 120]]],
    ['jus-avocat', 'Jus d\'avocat au lait', 'panache smoothie', 'boisson', 700, { 13004: 200, 19041: 460, sucre: 40 }, [['verre', 250]]],
    ['raib', 'Raïb (lait caillé sucré)', 'rayeb yaourt dessert', 'boisson', 1000, { lait: 940, sucre: 60 }, [['verre', 150]]],
    ['amlou', 'Amlou', 'amande argan miel tartiner', 'douceur', 480, { 15000: 250, 17900: 150, miel: 80 }, [cs(18), ['cuillère à café', 7]]],
    ['jawhara', 'Jawhara', 'jouhara jowhara ktefa pastilla au lait amande creme feuilles', 'douceur', 780, { 19023: 500, 9510: 40, sucre: 80, 51550: 100, amande: 80, beurre: 30, tournesol: 30 }, [['part', 150], ['petite part', 80]]],
    ['chebakia', 'Chebakia', 'griouech ramadan miel sesame', 'douceur', 900, { farine: 400, sesame: 100, beurre: 50, huile: 30, oeuf: 50, tournesol: 90, miel: 280 }, [['pièce', 30]]],
    ['briouates-amande', 'Briouates aux amandes', 'briwat miel', 'douceur', 620, { filo: 200, amande: 200, sucre: 60, beurre: 40, tournesol: 40, miel: 100 }, [['pièce', 30]]],
    ['kaab-ghzal', 'Kaab el ghzal (corne de gazelle)', 'cornes amande patisserie', 'douceur', 620, { farine: 200, amande: 250, sucre: 120, beurre: 60, oeuf: 50 }, [['pièce', 25]]],
    ['ghriba', 'Ghriba aux amandes', 'ghoriba biscuit', 'douceur', 560, { amande: 350, sucre: 130, oeuf: 100, farine: 30, 11046: 6 }, [['pièce', 25]]],
    ['fekkas', 'Fekkas', 'biscuit amande', 'douceur', 620, { farine: 350, sucre: 100, oeuf: 100, amande: 100, tournesol: 50, 11046: 6 }, [['pièce', 8], ['poignée', 40]]],
    ['makrout', 'Makrout aux dattes', 'maqrout semoule', 'douceur', 1050, { semoule: 400, beurre: 90, 13011: 300, miel: 130, tournesol: 60 }, [['pièce', 35]]],
    ['sfenj', 'Sfenj', 'beignet churro', 'galette', 820, { farine: 500, levure: 7, tournesol: 80 }, [['sfenj', 70]]],
    ['batbout', 'Batbout', 'matloue mkhamer pain poele', 'pain', 740, { farine: 300, semoule: 200, levure: 6, huile: 10 }, [['batbout', 80], ['petit batbout', 40]]],
    ['sellou', 'Sellou', 'sfouf zmita', 'douceur', 1150, { farine: 400, amande: 250, sesame: 200, beurre: 150, miel: 80, sucre: 80 }, [cs(20)]],
  ];
  // Méditerranée
  const M = [
    ['salade-grecque', 'Salade grecque', 'horiatiki', 'salade', 580, { tomate: 250, concombre: 150, feta: 100, 20238: 40, olive: 40, huile: 25 }, [assiette(290)]],
    ['tzatziki', 'Tzatziki', 'concombre yaourt', 'salade', 420, { grec: 300, concombre: 130, ail: 5, huile: 10 }, [cs(30), ['petite assiette', 100]]],
    ['houmous', 'Houmous', 'hommos pois chiche tahin', 'salade', 480, { poischiche: 300, tahin: 80, citron: 30, huile: 30, ail: 5 }, [cs(30), ['petite assiette', 100]]],
    ['caviar-aubergine', 'Baba ganoush', 'caviar aubergine mutabal', 'salade', 480, { aubergine: 600, tahin: 60, citron: 30, huile: 25, ail: 6 }, [cs(30), ['petite assiette', 120]]],
    ['taboule-libanais', 'Taboulé libanais', 'persil boulgour', 'salade', 540, { persil: 150, tomate: 200, 9691: 100, oignon: 40, citron: 30, huile: 40 }, [['petite assiette', 150]]],
    ['fattouche', 'Fattouche', 'salade pain libanais', 'salade', 560, { laitue: 150, tomate: 150, concombre: 120, 20045: 40, 7180: 60, huile: 35, citron: 20 }, [assiette(280)]],
    ['salade-nicoise', 'Salade niçoise', 'thon oeuf', 'salade', 700, { laitue: 100, tomate: 200, thon: 120, oeuf: 100, 20030: 100, olive: 40, huile: 30 }, [assiette(350)]],
    ['salade-poulet', 'Salade composée au poulet', 'bowl', 'salade', 700, { laitue: 120, 36018: 260, tomate: 150, concombre: 100, huile: 25, vinaigre: 10, noix: 20 }, [assiette(350)]],
    ['gaspacho', 'Gaspacho', 'soupe froide tomate', 'soupe', 1000, { tomate: 600, concombre: 150, poivron: 100, 7001: 50, huile: 40, vinaigre: 15, ail: 5 }, [bol(250)]],
    ['minestrone', 'Minestrone', 'soupe legumes italienne', 'soupe', 1900, { carotte: 200, courgette: 200, tomate: 300, 20502: 250, 9810: 80, oignon: 100, 20023: 80, parmesan: 30, huile: 35 }, [bol(300), louche]],
    ['ratatouille', 'Ratatouille', 'legumes provence', 'legumineuse', 1050, { aubergine: 300, courgette: 300, poivron: 200, tomate: 400, oignon: 150, huile: 50 }, [assiette(250)]],
    ['falafel', 'Falafel', 'pois chiche beignet', 'legumineuse', 480, { 20516: 200, oignon: 60, persil: 20, coriandre: 15, farine: 15, tournesol: 50 }, [['pièce', 25]]],
    ['moussaka', 'Moussaka', 'aubergine viande gratin', 'tajine', 1500, { aubergine: 700, hache: 400, tomate: 350, oignon: 120, lait: 300, farine: 25, beurre: 25, parmesan: 30, huile: 60 }, [['part', 300]]],
    ['tortilla', 'Tortilla espagnole', 'omelette pomme de terre', 'oeuf', 780, { oeuf: 300, pdt: 450, oignon: 100, huile: 45 }, [['part', 130]]],
    ['poulet-citron', 'Poulet au citron et pommes de terre', 'four grec', 'grillade', 1150, { cuisse: 700, pdt: 600, citron: 40, huile: 45, ail: 10 }, [assiette(330)]],
    ['souvlaki', 'Souvlaki de poulet et riz', 'brochette riz salade', 'plat', 480, { 36018: 160, riz: 180, tomate: 70, concombre: 40, huile: 10, grec: 30 }, [assiette(480)]],
    ['pates-tomate', 'Pâtes à la sauce tomate', 'spaghetti', 'plat', 700, { pates: 440, tomate: 300, oignon: 50, huile: 20, ail: 5 }, [assiette(350)]],
    ['pates-bolognaise', 'Pâtes à la bolognaise', 'spaghetti viande', 'plat', 850, { pates: 440, 6250: 220, tomate: 280, oignon: 60, carotte: 40, huile: 15, parmesan: 15 }, [assiette(400)]],
    ['paella', 'Paella', 'riz crevette poulet', 'plat', 1700, { riz: 900, cuisse: 300, crevette: 200, 10001: 150, poivron: 120, tomate: 150, pois: 80, huile: 50 }, [assiette(420)]],
    ['riz-legumes-poulet', 'Riz, poulet et légumes', 'gamelle meal prep', 'plat', 480, { riz: 200, 36018: 150, 20351: 120, huile: 10 }, [assiette(480)]],
    ['saumon-legumes', 'Saumon, lentilles et légumes', 'poisson gamelle', 'plat', 450, { 26038: 150, lentille: 150, carotte: 80, courgette: 80, huile: 8 }, [assiette(450)]],
  ];
  const row = med => ([id, name, alias, kind, weight, parts, portions]) => ({ id: 'd-' + id, name, alias, med, hidden: id === 'the-menthe-peu', kind, weight, portions, parts: Object.entries(parts).map(([k, g]) => [String(I[k] || k), g]) });
  return [...D.map(row(false)), ...M.map(row(true))];
})();
