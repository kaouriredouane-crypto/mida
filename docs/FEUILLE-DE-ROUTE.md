# Feuille de route de Mida

Validée le 22 décembre 2026. Statut : **les cinq lots sont faits**.

| Lot | Contenu |
|---|---|
| **1. Journal** (fait) | Profil et objectif, aliments, premiers plats marocains, portions maison, total du jour |
| **2. Cuisine** (fait) | Davantage de plats marocains et méditerranéens, huile et pain réglables, recettes personnelles |
| **3. Menus** (fait) | Semaine selon l'objectif, remplacement d'un plat, liste de courses |
| **4. Suivi** (fait) | Tendance du poids, ajustement des calories, échange avec Fonte par fichier |
| **5. Extras** (fait) | Mode Ramadan, code-barres (demande Internet) |

## Repères retenus
- Dépense de repos : formule de Mifflin-St Jeor, à 10 % près pour environ 8 personnes sur 10 ([étude](https://pubmed.ncbi.nlm.nih.gov/23631843/)).
- Protéines : 2 g par kg et par jour, dans la zone de 1,9 à 3,2 g décrite pour les personnes entraînées en déficit ([analyse](https://openrepository.aut.ac.nz/items/1aa54baf-6885-4739-aba7-df0087c3eae8/full)).
- Déficit de 15 % pour perdre du gras en gagnant du muscle ; 20 % si la perte de gras est prioritaire. Choix de l'app, à ajuster selon le poids réel.
- Pas de déficit avant 18 ans ni sous un IMC de 18,5.
- Plats maison comparés aux exemples de la table marocaine du HCP : écart de moins de 35 %.
- Menus : 2 repas de poisson par semaine dont un gras, légumes secs au moins 2 fois, viande hors volaille limitée à 500 g ([recommandations](https://www.sante.fr/les-recommandations-sur-lalimentation-lactivite-physique-et-la-sedentarite)). Un reste se mange au plus tard le lendemain.
- Suivi : la dépense réelle se déduit des calories notées et de la pente des pesées sur 2 à 4 semaines (7 700 kcal par kg, ordre de grandeur). La correction est pondérée par la dispersion des pesées, limitée à 250 kcal par bilan, et toujours soumise à l'accord de l'utilisateur. Sous 80 kcal d'écart, rien n'est proposé.
- Alerte au-delà de 1 % du poids perdu par semaine : la zone conseillée aux pratiquants de musculation est de 0,5 à 1 % ([revue](https://pmc.ncbi.nlm.nih.gov/articles/PMC8471721)).
- Simulation (300 personnes, pesées à ± 0,6 kg) : une erreur de départ de 300 kcal tombe vers 60 après cinq bilans avec une pesée par jour, vers 95 avec trois par semaine.
- Ramadan : dates tirées du calendrier Umm al-Qura du téléphone, à corriger d'un jour selon l'annonce officielle. Même objectif du jour, réparti environ 28 % au shour, 37 % au ftour, 35 % au dîner (choix de l'app).
- Codes-barres : EAN-13, UPC-A et EAN-8. Un code n'est accepté que si deux lignes de l'image concordent et si sa clé est juste.
- Compléments (1.4.1) : absents de Ciqual. Wheys en valeurs types, d'après les étiquettes d'Open Food Facts (8 isolates, 47 classiques, et 5 isolates KRC Nutrition pour l'entrée de cette marque). Créatine comptée à 0 kcal, comme sur les étiquettes.
- Whey aux menus (1.5.0) : une dose au goûter des jours de séance, ou au ftour à la place du fromage blanc. Réglable. Le pot scanné remplace les valeurs moyennes.
- Menus sans sucre par défaut (1.5.0) : ni sucre, ni miel, ni pâtisserie, ni fruit sec, thé non sucré. Les fruits frais restent. Réglable.
- Couscous (1.5.0) : jamais par défaut ; au choix le vendredi ou parfois.
- Règle graduée (1.6.0), reprise de Fonte, pour tous les nombres sauf les chiffres d'un code-barres. Toucher le nombre permet encore de le taper.
