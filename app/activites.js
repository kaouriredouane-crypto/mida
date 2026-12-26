/* Mida — activités hors musculation : foot, vélo, marche… Une partie des calories dépensées s'ajoute à l'objectif du jour. */
'use strict';

const actName = a => a.t === 'autre' ? 'Autre activité' : Calc.ACTS[a.t].name;
const actText = a => [a.own || a.t === 'autre' ? '' : Calc.ACTS[a.t].lv[a.lv][0].toLowerCase(), a.own ? '' : `${a.min} min`].filter(Boolean).join(', ');
/** Calories rendues à l'objectif du jour pour cette dépense. */
const actBack = kcal => Math.round(kcal * Calc.backShare(S.profile) / 10) * 10;

/** Activités du jour affiché, sous l'étoile. */
function actRows() {
  return `${actsOf(day).map(a => `<button class="train on act" data-a="act" data-id="${esc(a.id)}">${ICON.bolt}<span><b>${actName(a)}${actText(a) ? ` · ${actText(a)}` : ''}</b><em>${f0(a.kcal)} kcal dépensées, +${f0(actBack(a.kcal))} à ton objectif</em></span></button>`).join('')}
    <button class="train act" data-a="act">${ICON.plus}<span><b>Ajouter une activité</b><em>Foot, vélo, marche, course…</em></span></button>`;
}

/** Saisie ou correction. Une nouvelle activité reprend la dernière notée. */
function actSheet(id) {
  const k = day, old = id ? actsOf(k).find(a => a.id === id) : null; if (id && !old) return;
  const lastDay = Object.keys(S.days).filter(d => actsOf(d).length).sort().pop(), last = old || (lastDay ? actsOf(lastDay).slice(-1)[0] : null);
  const x = { t: last ? last.t : 'foot', lv: last ? last.lv : 1, min: last && last.min ? last.min : 60, own: last ? last.own : false, kcal: old && old.own ? old.kcal : 300 };
  const kg = S.profile.weight;
  const s = openSheet(`<div class="chips wrap" role="group" aria-label="Activité">${[...Object.entries(Calc.ACTS).map(([t, a]) => [t, a.name]), ['autre', 'Autre']].map(([t, n]) => `<button class="chip" data-a="ac-t" data-v="${t}">${n}</button>`).join('')}</div>
      <div id="ac-lv"></div><div class="card rgc" id="ac-min"></div><div class="card rgc" id="ac-kcal"></div>
      <p class="acr" id="ac-res" aria-live="polite"></p><button class="link" data-a="ac-own"></button>
      <p class="src">Dépense en plus du repos, estimée avec ton poids et le <a href="https://pacompendium.com/" target="_blank" rel="noopener">Compendium 2024 des activités physiques</a>. Mida n'en ajoute qu'une partie, en glucides, par prudence. La marche de tous les jours est déjà comptée dans ton profil : note seulement les vraies sorties. La musculation se note avec « Jour de séance ».</p>`,
    { title: old ? 'Corriger l\'activité' : 'Ajouter une activité', foot: `<button class="btn wide" data-a="ac-ok">Enregistrer</button>${old ? '<button class="btn wide danger" data-a="ac-del">Supprimer cette activité</button>' : ''}` });
  const burnt = () => x.own ? x.kcal : Calc.burn(x.t, x.lv, x.min, kg);
  const res = () => { const n = burnt(); $('#ac-res', s.el).innerHTML = `<b class="num">${f0(n)} kcal</b> dépensées, <b class="num">+${f0(actBack(n))}</b> à ton objectif`; };
  const mins = rulerIn($('#ac-min', s.el), 'minutes', x.min, v => { x.min = v; res(); }), kcal = rulerIn($('#ac-kcal', s.el), 'burnt', x.kcal, v => { x.kcal = v; res(); });
  const draw = () => {
    if (x.t === 'autre') x.own = true; else x.lv = Math.min(x.lv, Calc.ACTS[x.t].lv.length - 1);
    $$('[data-a="ac-t"]', s.el).forEach(b => { const on = b.dataset.v === x.t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    $('#ac-lv', s.el).innerHTML = x.own ? '' : `<div class="seg" role="group" aria-label="Intensité">${Calc.ACTS[x.t].lv.map(([n], i) => `<button data-a="ac-lv" data-v="${i}" class="${i === x.lv ? 'on' : ''}" aria-pressed="${i === x.lv}">${n}</button>`).join('')}</div>${Calc.ACTS[x.t].lv[x.lv][2] ? `<p class="hint">${Calc.ACTS[x.t].lv[x.lv][2]}</p>` : ''}`;
    $('#ac-min', s.el).hidden = x.own; $('#ac-kcal', s.el).hidden = !x.own; (x.own ? kcal : mins).align();
    const own = $('[data-a="ac-own"]', s.el); own.hidden = x.t === 'autre'; own.textContent = x.own ? 'Calculer avec la durée' : 'J\'ai les calories de ma montre';
    res();
  };
  draw();
  const put = (list, msg) => {
    const had = S.days[k] ? S.days[k].acts : undefined, d = editDay(k); if (list.length) d.acts = list; else delete d.acts;
    closeSheet(s); save(); haptic('success'); render();
    toast(msg, () => { const e = editDay(k); if (had) e.acts = had; else delete e.acts; save(); render(); });
  };
  s.onAction = (a, el) => {
    if (a === 'ac-t') { const was = x.t; x.t = el.dataset.v; if (was === 'autre' && x.t !== 'autre') x.own = false; haptic('light'); draw(); return true; }
    if (a === 'ac-lv') { x.lv = +el.dataset.v; haptic('light'); draw(); const b = $(`[data-a="ac-lv"][data-v="${x.lv}"]`, s.el); if (b) b.focus({ preventScroll: true }); return true; }
    if (a === 'ac-own') { if (!x.own) x.kcal = Math.max(10, burnt()); x.own = !x.own; kcal.set(x.kcal); draw(); return true; }
    if (a === 'ac-del') { put(actsOf(k).filter(z => z !== old), `${actName(old)} : supprimé`); return true; }
    if (a !== 'ac-ok') return false;
    const n = { id: old ? old.id : uid(), t: x.t, lv: x.t === 'autre' ? 0 : x.lv, min: x.own ? null : x.min, kcal: Math.round(burnt()), own: x.own };
    put(old ? actsOf(k).map(z => z === old ? n : z) : [...actsOf(k), n], `${actName(n)} : ${f0(n.kcal)} kcal notées`); return true;
  };
}
