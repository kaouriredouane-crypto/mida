/* Mida — saisie des nombres : une règle à la place du clavier. Toucher un champ marqué data-rule ouvre la règle ;
   toucher le nombre, sur la règle, permet encore de le taper. */
'use strict';

const Ruler = window.MidaRuler;
/** Réglages d'une règle : [titre, unité, min, max affiché, limite, pas, crans entre deux nombres, écart, valeur de départ]. `opt` : peut rester vide. */
const RULES = {
  birth: () => ['Année de naissance', '', new Date().getFullYear() - 100, new Date().getFullYear() - 12, 0, 1, 5, 14, 1990],
  height: () => ['Taille', 'cm', 120, 230, 0, 1, 10, 11, 175],
  weight: () => ['Poids', 'kg', 30, 200, 300, .1, 10, 10, 75],
  waist: () => ['Tour de taille', 'cm', 40, 160, 200, .5, 10, 10, lastWaist() || 90, 'opt'],
  khobz: () => ['Pain rond entier', 'g', 60, 600, 1000, 10, 5, 14, 240],
  servings: () => ['Nombre de parts', '', 1, 20, 100, .5, 2, 22, 4],
  cooked: () => ['Poids cuit', 'g', 0, 4000, 100000, 50, 10, 11, 1000, 'opt'],
  grams: () => ['Poids', 'g', 0, 1000, 20000, 5, 10, 11, 100],
  kcal: () => ['Calories', 'kcal', 0, 1500, 5000, 10, 10, 11, 300],
  macro: () => ['', 'g', 0, 100, 500, 1, 10, 11, 20, 'opt'],
  kcal100: () => ['Calories pour 100 g', 'kcal', 0, 900, 902, 5, 10, 11, 250],
  macro100: () => ['', 'g', 0, 100, 100, .5, 10, 10, 10, 'opt'],
  minutes: () => ['Durée', 'min', 5, 240, 720, 5, 6, 11, 60],
  burnt: () => ['Calories de ta montre', 'kcal', 10, 1500, 5000, 10, 10, 11, 300],
  srv: () => ['Une portion', 'g', 0, 500, 2000, 5, 10, 11, 30, 'opt'],
};
const lastWaist = () => { const k = Object.keys(S.weights).sort().reverse().find(d => S.weights[d].waist != null); return k ? S.weights[k].waist : null; };
/** Pose une règle dans `host`. */
function rulerIn(host, key, value, onChange, over = {}) {
  const [label, unit, min, max, limit, step, major, gap, def] = RULES[key]();
  return Ruler.create(host, Object.assign({ label, unit, min, max, limit: limit || max, step, major, gap, value: value == null ? def : value, integer: step >= 1 && Number.isInteger(step) && ['birth', 'height'].includes(key), onChange, onTick: () => haptic('light') }, over));
}
/** Champ qui s'ouvre en règle : attributs à mettre sur un <input>. */
const ruled = (key, title = '') => `readonly data-rule="${key}" ${title ? `data-title="${esc(title)}"` : ''} aria-haspopup="dialog"`;
function openRule(el) {
  const key = el.dataset.rule, cfg = RULES[key](), title = el.dataset.title || cfg[0], opt = cfg[9] === 'opt';
  const s = openSheet('<div class="card rgc"></div>', { title: esc(title), foot: `<button class="btn wide" data-a="n-ok">Valider</button>${opt && el.value ? '<button class="btn wide danger" data-a="n-none">Laisser vide</button>' : ''}` });
  const r = rulerIn($('.rgc', s.el), key, num(el.value), () => { }, { label: title });
  const put = v => { closeSheet(s); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); haptic('success'); if (document.contains(el)) el.focus({ preventScroll: true }); };
  s.onAction = a => { if (a === 'n-ok') { put(Ruler.fmt(r.get())); return true; } if (a === 'n-none') { put(''); return true; } return false; };
}
document.addEventListener('click', e => { const el = e.target.closest && e.target.closest('input[data-rule]'); if (el) openRule(el); });
document.addEventListener('keydown', e => { const el = e.target.closest && e.target.closest('input[data-rule]'); if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openRule(el); } });
