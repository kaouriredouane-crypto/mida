"""Fabrique foods.js à partir de la table Ciqual 2025 (Anses), publiée sous licence CC BY 4.0 :
https://zenodo.org/records/17550133
Usage : python3 -I tools/foods.py <dossier contenant les fichiers XML> > foods.js"""
import html, json, re, sys
D = sys.argv[1]
rd = lambda f: open(f'{D}/{f}', encoding='utf-8-sig').read()
def t(b, k):
    m = re.search(f'<{k}[^>]*>([^<]*)<', b)
    return html.unescape(m[1]).strip() if m else ''
WANT = {'328': 'kcal', '25000': 'p', '31000': 'g', '40000': 'l', '34100': 'f'}
GROUPS = ['Divers', 'Plats composés', 'Fruits, légumes et légumineuses', 'Céréales et pain', 'Viandes, œufs et poissons', 'Produits laitiers', 'Boissons', 'Produits sucrés', 'Glaces', 'Matières grasses', 'Aides et condiments']
foods = {}
for b in rd('alim_2025_11_03.xml').split('<ALIM>')[1:]:
    foods[t(b, 'alim_code')] = {'n': re.sub(r'\s+', ' ', t(b, 'alim_nom_fr')).strip(' ,'), 'gr': int(t(b, 'alim_grp_code'))}
for b in rd('compo_2025_11_03.xml').split('<COMPO>')[1:]:
    k, a = WANT.get(t(b, 'const_code')), foods.get(t(b, 'alim_code'))
    if not k or a is None: continue
    v = t(b, 'teneur')
    m = re.search(r'\d+(?:[.,]\d+)?', v)
    # « traces » et « < seuil » comptent pour zéro ; une valeur absente reste absente
    a[k] = 0 if v == 'traces' or v.startswith('<') else float(m[0].replace(',', '.')) if m else None
num = lambda v: '' if v is None else f'{round(v, 1):g}'
rows = []
for c, a in foods.items():
    if a['gr'] == 11 or any(a.get(k) is None for k in ('kcal', 'p', 'g', 'l')): continue  # 11 : aliments pour bébé
    rows.append('\t'.join([c, a['n'], str(a['gr']), str(round(a['kcal'])), num(a['p']), num(a['g']), num(a['l']), num(a.get('f'))]))
rows.sort(key=lambda r: r.split('\t')[1].lower())
print('/* Mida — aliments de la table Ciqual 2025 © Anses, licence CC BY 4.0 (https://zenodo.org/records/17550133).\n   Fichier écrit par tools/foods.py. Valeurs pour 100 g : code, nom, groupe, kcal, protéines, glucides, lipides, fibres. */')
print(f'window.MIDA_FOODS = {{ groups: {json.dumps(GROUPS, ensure_ascii=False)}, rows: {json.dumps(chr(10).join(rows), ensure_ascii=False)} }};')
