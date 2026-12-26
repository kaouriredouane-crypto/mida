# Mida

Journal alimentaire pour iPhone, pensé pour la cuisine marocaine et méditerranéenne. Gratuit, hors ligne, données uniquement sur le téléphone.

## Ce que fait l'app
- **Objectif** : calories, protéines, lipides et glucides selon le profil et le but, avec plus de glucides les jours de séance.
- **Journal** : quatre repas par jour, portions maison (bol, louche, quart de pain, assiette), reprise du repas de la veille, ajout rapide.
- **Activités** : foot, vélo, marche, course, natation… durée et intensité, ou calories lues sur une montre. Une partie s'ajoute à l'objectif du jour, et le bilan en tient compte. Dépenses tirées du [Compendium 2024](https://pacompendium.com/).
- **Plats maison** : 65 plats marocains et 21 méditerranéens calculés à partir de leurs ingrédients. Huile, sucre et pain se règlent par plat ou une fois pour toutes dans le profil.
- **Mes recettes** : de zéro ou en adaptant un plat, calculées par part.
- **Menus** : semaine de repas à l'objectif du jour, plats à cuisiner et restes du lendemain, remplacement d'un repas, repas prévu noté en un geste, liste de courses par rayon.
- **Suivi** : pesées et tour de taille, tendance lissée, bilan tous les quinze jours qui propose de corriger les calories, échange avec Fonte par fichier.
- **Ramadan** : shour, ftour et dîner au journal et dans les menus, dates réglables, jours sans jeûne.
- **Produits emballés** : scan du code-barres (lecteur maison, sans dépendance), fiche Open Food Facts ou étiquette recopiée, puis disponible hors ligne.
- **Aliments** : plus de 3 200 aliments de la table Ciqual.
- **Sauvegarde** : export et import par fichier.

Les valeurs des plats maison sont des estimations. Mida ne remplace pas un avis médical.

## Installer
Ouvrir l'adresse de l'app dans Safari, toucher Partager, puis « Sur l'écran d'accueil ».

## Technique
Pages statiques sans étape de construction : `foods.js` (table), `dishes.js` (recettes), `calc.js` (objectif), `catalog.js` (recherche et portions), `planner.js` (menus et courses), `track.js` (tendance et bilan), `barcode.js` (lecture des codes), `store.js` (stockage et contrôle), `app/` (un fichier par écran), `sw.js` (hors ligne et mises à jour).

- `npm run release` après toute modification d'un fichier de l'app, `npm test` pour les tests.
- `python3 -I tools/foods.py <dossier XML>` refait `foods.js`.
- L'adresse GitHub Pages est partagée avec d'autres apps : caches, base et clés de Mida commencent par `mida`.

## Source des aliments
Table de composition nutritionnelle des aliments Ciqual 2025 © Anses, licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.fr), [données](https://zenodo.org/records/17550133). Adaptations : sélection de cinq valeurs, noms simplifiés pour les aliments courants, « traces » comptées pour zéro.

## Réseau
Tout fonctionne hors ligne, sauf la première recherche d'un produit scanné : le code-barres, et rien d'autre, est envoyé à [Open Food Facts](https://world.openfoodfacts.org) ([ODbL](https://opendatacommons.org/licenses/odbl/1-0/)). La politique de sécurité de la page n'autorise que cette adresse.
