/* Mida — profil, objectif, sauvegarde. */
'use strict';

const seg = (k, opts, v) => `<div class="seg" role="group">${opts.map(([o, l]) => `<button class="${o === v ? 'on' : ''}" data-a="set" data-k="${k}" data-v="${o}" aria-pressed="${o === v}">${l}</button>`).join('')}</div>`;
const picks = (k, map, v) => `<div class="picks">${Object.entries(map).map(([o, x]) => `<button class="${o === v ? 'on' : ''}" data-a="set" data-k="${k}" data-v="${o}" aria-pressed="${o === v}"><b>${x.name}</b>${x.hint ? `<em>${x.hint}</em>` : ''}</button>`).join('')}</div>`;
function goalCard() {
  const p = S.profile, t = target(false), n = p.sessions;
  if (!t) return '<div class="card goal"><p class="muted">Remplis les quatre premières lignes : ton objectif s\'affiche ici.</p></div>';
  const tr = target(true), split = n > 0 && n < 7;
  return `<div class="card goal"><h2>${Calc.GOALS[p.goal].short}</h2>
    <div class="gk"><div><b class="num">${f0(t.kcal)}</b><span>kcal ${split ? 'jour de repos' : 'par jour'}</span></div>${split ? `<div><b class="num">${f0(tr.kcal)}</b><span>kcal jour de séance</span></div>` : ''}</div>
    <p>Chaque jour : <b class="p">${t.p} g de protéines</b> et environ <b class="l">${t.l} g de lipides</b>. Le reste en glucides : <b class="g">${t.g} g</b>${split ? `, ou ${tr.g} g les jours de séance` : ''}.</p>
    ${t.notes.map(x => `<p class="warn">${esc(x)}</p>`).join('')}
    <details><summary>D'où viennent ces chiffres ?</summary><p>Ton corps au repos dépense environ ${f0(t.bmr)} kcal (formule de Mifflin-St Jeor), et environ ${f0(t.tdee)} avec ton activité. ${t.pct ? `L'objectif applique ${t.pct < 0 ? 'un déficit' : 'un surplus'} de ${Math.abs(t.pct * 100)} %.` : 'L\'objectif reste à ce niveau.'} C'est un point de départ, juste à 10 % près pour la plupart des gens. ${adjAt(today()) ? `Tes bilans l'ont corrigé de ${adjAt(today()) > 0 ? '+' : '−'}${f0(Math.abs(adjAt(today())))} kcal de dépense.` : 'Tous les quinze jours, le bilan du suivi propose de l\'ajuster à ton poids réel.'}</p></details></div>`;
}
function viewProfile() {
  const p = S.profile, inp = (k, l, u, ph) => `<label class="ln"><span>${l}</span><span><input data-f="pf" data-k="${k}" inputmode="decimal" placeholder="${ph}" value="${p[k] == null ? '' : String(p[k]).replace('.', ',')}" maxlength="5"><i>${u}</i></span></label>`;
  return `<header class="head"><h1>Profil</h1></header><div id="goal">${goalCard()}</div>
    <section class="card form2"><div class="ln"><span>Sexe</span>${seg('sex', [['f', 'Femme'], ['m', 'Homme']], p.sex)}</div>
      ${inp('birth', 'Année de naissance', '', '1990')}${inp('height', 'Taille', 'cm', '175')}${lastKg() == null ? inp('weight', 'Poids', 'kg', '78') : `<button class="ln wt" data-a="weigh"><span>Poids</span><em>${f1(p.weight)} kg, selon ta tendance</em></button>`}</section>
    <h3>Ton but</h3>${picks('goal', Calc.GOALS, p.goal)}
    <h3>Tes journées, hors sport</h3>${picks('activity', Calc.ACTIVITY, p.activity)}
    <h3>Séances de musculation par semaine</h3>${seg('sessions', [0, 1, 2, 3, 4, 5, 6].map(n => [n, n]), p.sessions)}
    <h3>Ta cuisine</h3><section class="card kitchen"><p>Appliqué d'office aux plats de Mida. Tu peux changer plat par plat.</p>
      <div><span>Huile et beurre</span>${seg('oil', Object.entries(OIL), S.settings.oil)}</div>
      <div><span>Sucre dans le thé et les jus</span>${seg('sugar', Object.entries(SWEET), S.settings.sugar)}</div>
      <div><span>Ton pain habituel</span>${seg('bread', [['d-khobz', 'Blanc'], ['d-khobz-complet', 'Complet'], ['d-khobz-orge', 'Orge']], S.settings.bread)}</div>
      <label class="ln"><span>Poids d'un pain rond entier</span><span><input data-f="khobz" inputmode="numeric" maxlength="4" value="${S.settings.khobz}"><i>g</i></span></label></section>
    ${ramadanCard()}
    <p class="src">Mida donne des repères, pas un avis médical. En cas de grossesse, de diabète, de maladie ou de traitement, parles-en d'abord à un professionnel de santé.</p>
    <h3>Tes données</h3><section class="card menu"><p>Tout reste sur ce téléphone. ${S.meta.lastExport ? `Dernière sauvegarde le ${DL.format(new Date(S.meta.lastExport))}.` : 'Aucune sauvegarde pour l\'instant.'}</p>
      <button data-a="export">${ICON.share}Exporter une sauvegarde</button><button data-a="import">${ICON.load}Importer une sauvegarde</button><button data-a="set" data-k="haptics" aria-pressed="${S.settings.haptics}">${ICON.bolt}Vibrations : ${S.settings.haptics ? 'oui' : 'non'}</button><button class="danger" data-a="reset">${ICON.trash}Tout effacer</button></section>
    <input type="file" id="imp" accept="application/json,.json" hidden>
    <p class="src">Mida ${esc(Diag.version)}${Diag.list().length ? ` · <button class="link" data-a="diag">${Diag.list().length} erreur${Diag.list().length > 1 ? 's' : ''} au journal</button>` : ''}</p>`;
}
const LIMITS = () => ({ birth: [new Date().getFullYear() - 100, new Date().getFullYear() - 12], height: [120, 230], weight: [30, 300] });
/** Saisie d'un nombre du profil : hors bornes, la valeur est ignorée tant qu'elle n'est pas complète. */
function setNumber(el) {
  const k = el.dataset.k, v = num(el.value), [lo, hi] = LIMITS()[k], ok = v != null && v >= lo && v <= hi;
  S.profile[k] = ok ? (k === 'weight' ? Math.round(v * 10) / 10 : Math.round(v)) : null;
  el.setAttribute('aria-invalid', el.value !== '' && !ok); save(); $('#goal').innerHTML = goalCard();
}

function setKhobz(el) { const v = num(el.value), ok = v != null && v >= 60 && v <= 1000; el.setAttribute('aria-invalid', !ok); if (ok) { S.settings.khobz = Math.round(v); Cat.setKhobz(S.settings.khobz); save(); } }

async function exportData() {
  const file = new File([JSON.stringify(Object.assign({ app: 'mida', exportedAt: new Date().toISOString() }, S))], `mida-sauvegarde-${today()}.json`, { type: 'application/json' });
  const done = msg => { S.meta.lastExport = Date.now(); save(true); render(); toast(msg); };
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Sauvegarde Mida' }); done('Sauvegarde enregistrée'); return; } }
  catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); done('Sauvegarde téléchargée');
}
async function importFile(file) {
  let d = null;
  try { if (file.size < 8e7) d = JSON.parse(await file.text()); } catch (e) { d = null; }
  if (d && (d.fonte === 'chiffre' || (Array.isArray(d.workouts) && Array.isArray(d.programs)))) { fonteData(d); return; }
  if (!d || d.app !== 'mida' || !d.days) { toast('Ce fichier n\'est pas une sauvegarde Mida'); return; }
  const n = Store.sanitize(d, defaults), k = Object.keys(n.days).length;
  confirmSheet('Importer cette sauvegarde ?', `Elle contient ${k} jour${k > 1 ? 's' : ''} de journal et ${Object.keys(n.weights).length} mesure${Object.keys(n.weights).length > 1 ? 's' : ''}. Elle remplacera ce qui est sur ce téléphone.`, 'Remplacer mes données', () => { const old = S; S = n; applySettings(); save(true); render(); toast('Sauvegarde importée', () => { S = old; applySettings(); save(true); render(); }); });
}
const applySettings = () => { FX.setHaptics(S.settings.haptics); Cat.setKhobz(S.settings.khobz); Cat.setPacks(S.products); Cat.setMine(S.recipes); };
