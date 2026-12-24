/* Mida — produits emballés : scan du code-barres, fiche Open Food Facts, étiquette recopiée à la main.
   Seule requête externe de l'app : le code du produit, à la demande de l'utilisateur. */
'use strict';

const Bar = window.MidaBarcode, OFF = 'https://world.openfoodfacts.org';
const scanBtn = `<button class="same quick" data-a="scan">${ICON.scan}<span>Scanner un code-barres</span></button>`;

/** Fiche reçue → produit pour 100 g, ou null s'il manque le nom ou les calories. */
function fromOff(code, j) {
  const p = j && j.product, n = p && p.nutriments; if (!n || typeof n !== 'object') return null;
  const v = k => { const x = num(n[k + '_100g']); return x != null && x >= 0 ? x : null; }, kj = v('energy-kj') ?? v('energy'), kcal = v('energy-kcal') ?? (kj != null ? kj / 4.184 : null);
  const t = x => typeof x === 'string' ? x : '', brand = t(p.brands).split(',')[0].trim(), name = (t(p.product_name_fr) || t(p.product_name)).trim();
  return Store.product({ id: 'b-' + code, name: name && brand && !Cat.norm(name).includes(Cat.norm(brand)) ? `${name}, ${brand}` : name || brand, kcal, p: v('proteins'), g: v('carbohydrates'), l: v('fat'), f: v('fiber'), srv: num(p.serving_quantity) });
}
async function lookup(code) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 12000);
  try {
    const r = await fetch(`${OFF}/api/v2/product/${code}.json?fields=product_name,product_name_fr,brands,nutriments,serving_quantity`, { signal: c.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (r.status === 404) return { state: 'unknown' }; if (!r.ok) return { state: 'offline' };
    const j = await r.json(), x = fromOff(code, j); return x ? { state: 'ok', x } : { state: j && j.product ? 'partial' : 'unknown', name: j && j.product && typeof j.product.product_name === 'string' ? j.product.product_name : '' };
  } catch (e) { return { state: 'offline' }; } finally { clearTimeout(t); }
}
function saveProduct(x) { S.products = [x, ...S.products.filter(p => p.id !== x.id)].slice(0, 1000); applySettings(); save(); if (!stack.length) render(); else refreshSearch(); }

/** Produit déjà scanné : aucun réseau. Sinon, une seule demande. */
async function openCode(code, done) {
  const id = 'b-' + code; if (S.products.some(p => p.id === id)) { done(id); return; }
  const s = openSheet('<p class="wait" role="status">Recherche du produit…</p>', { title: code });
  const r = await lookup(code); if (!stack.includes(s)) return; closeSheet(s);
  if (r.state === 'ok') { saveProduct(r.x); done(id); return; }
  labelSheet(code, done, { unknown: 'Ce produit n\'est pas dans la base. Recopie son étiquette : Mida le retiendra.', partial: 'Il manque des valeurs dans la base. Complète avec l\'étiquette : Mida le retiendra.', offline: 'Pas de réponse d\'Internet. Recopie l\'étiquette, ou rescanne plus tard.' }[r.state], { name: r.name });
}
/** Étiquette recopiée, ou correction d'un produit. */
function labelSheet(code, done, why, x = {}) {
  const F = [['kcal', 'Calories (kcal)', '250'], ['p', 'Protéines (g)', '10'], ['g', 'Glucides (g)', '30'], ['l', 'Lipides (g)', '8'], ['f', 'Fibres (g)', '–'], ['srv', 'Une portion (g)', '–']], old = !!x.id;
  const s = openSheet(`${why ? `<p class="muted">${why}</p>` : ''}<h3>Valeurs pour 100 g ou 100 ml</h3><div class="form"><label class="full"><span>Nom</span><input data-k="name" maxlength="120" value="${esc(x.name || '')}" placeholder="Biscuits au sésame"></label>${F.map(([k, l, ph]) => `<label><span>${l}</span><input data-k="${k}" ${ruled(k === 'kcal' ? 'kcal100' : k === 'srv' ? 'srv' : 'macro100', l.replace(/ \(.*/, ''))} placeholder="${ph}" value="${x[k] != null ? f1(x[k]).replace(/\s/g, '') : ''}"></label>`).join('')}</div><p class="err" role="alert"></p>`,
    { title: old ? 'Corriger l\'étiquette' : 'Nouveau produit', foot: `<button class="btn wide" data-a="ok">Enregistrer le produit</button>${old ? '<button class="btn wide danger" data-a="del">Supprimer ce produit</button>' : ''}` });
  s.onAction = a => {
    if (a === 'del') { const l = S.products, fav = S.favs; S.products = l.filter(p => p.id !== x.id); S.favs = fav.filter(f => f !== x.id); const redo = () => { applySettings(); save(); render(); refreshSearch(); }; closeSheet(s); redo(); toast('Produit supprimé, ton journal ne change pas', () => { S.products = l; S.favs = fav; redo(); }); return true; }
    if (a !== 'ok') return false;
    const v = Object.fromEntries(['kcal', 'p', 'g', 'l', 'f', 'srv'].map(k => [k, num($(`[data-k="${k}"]`, s.el).value)])), name = $('[data-k="name"]', s.el).value.trim(), y = Store.product({ id: 'b-' + code, name, ...v });
    const err = !name ? 'Donne un nom au produit.' : !y ? 'Indique les calories pour 100 g, entre 0 et 902.' : (v.p || 0) + (v.g || 0) + (v.l || 0) > 105 ? 'Le total dépasse 100 g : vérifie que ce sont les valeurs pour 100 g.' : '';
    if (err) { $('.err', s.el).textContent = err; return true; }
    closeSheet(s); saveProduct(y); haptic('success'); done(y.id); return true;
  };
}

/** Caméra, photo ou code tapé. `m` : repas où ajouter. */
function scanSheet(m) {
  let stream = null, timer = null, over = false;
  const s = openSheet(`<div class="cam"><video playsinline muted autoplay aria-label="Vue de la caméra"></video><i></i><p role="status">Ouverture de la caméra…</p></div>
      <div class="form code"><label class="full"><span>Ou tape les chiffres sous le code</span><input data-k="code" inputmode="numeric" maxlength="16" placeholder="3 017620 422003" autocomplete="off"></label></div><p class="err" role="alert"></p>
      <label class="btn soft wide pic">Lire une photo<input type="file" accept="image/*" capture="environment"></label>
      <p class="src">Le code, et lui seul, est envoyé à <a href="${OFF}" target="_blank" rel="noopener">Open Food Facts</a>, une base libre et collaborative (<a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL</a>). Vérifie les valeurs avec l'étiquette. Un produit déjà scanné reste disponible hors ligne.</p>`,
    { title: 'Scanner un produit', foot: '<button class="btn wide" data-a="go">Chercher ce code</button>', onClose: () => { over = true; clearTimeout(timer); if (stream) stream.getTracks().forEach(t => t.stop()); document.removeEventListener('visibilitychange', hide); } });
  const video = $('video', s.el), say = t => { const p = $('.cam p', s.el); if (p.textContent !== t) p.textContent = t; }, err = t => { $('.err', s.el).textContent = t; };
  const hide = () => { if (document.hidden) closeSheet(s); }; document.addEventListener('visibilitychange', hide);
  const found = code => { if (over) return; haptic('success'); closeSheet(s); openCode(code, id => foodSheet(id, { m })); };
  const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  const scan = (src, W, H, w) => { cv.width = w; cv.height = Math.round(w * H / W); cx.drawImage(src, 0, 0, cv.width, cv.height); return Bar.decode(Bar.gray(cx.getImageData(0, 0, cv.width, cv.height).data), cv.width, cv.height); };
  let n = 0;
  const loop = () => {
    if (over) return;
    if (video.videoWidth) { const c = scan(video, video.videoWidth, video.videoHeight, Math.min(video.videoWidth, [960, 1280, 640][n % 3])); if (c) { found(c); return; } if (++n === 40) say('Rien encore : recule un peu, à la lumière, code bien à plat.'); }
    timer = setTimeout(loop, 110);
  };
  (async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('absent');
      const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      if (over) { st.getTracks().forEach(t => t.stop()); return; }
      stream = st; video.srcObject = st; await video.play().catch(() => { }); say('Place le code-barres dans le cadre'); loop();
    } catch (e) { if (!over) { $('.cam', s.el).classList.add('off'); say('Caméra indisponible. Autorise-la dans les réglages de Safari, prends une photo ou tape le code.'); } }
  })();
  $('.pic input', s.el).addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return; let u = null;
    try { u = URL.createObjectURL(f); const im = new Image(); im.src = u; await im.decode(); const c = [1280, 800, 1920].reduce((a, w) => a || scan(im, im.naturalWidth, im.naturalHeight, Math.min(im.naturalWidth, w)), null); if (c) found(c); else err('Aucun code lu sur cette photo. Rapproche-toi, ou tape les chiffres.'); }
    catch (x) { err('Photo illisible.'); } finally { if (u) URL.revokeObjectURL(u); }
  });
  $('[data-k="code"]', s.el).addEventListener('input', () => err(''));
  s.onAction = a => { if (a !== 'go') return false; const c = Bar.clean($('[data-k="code"]', s.el).value); if (c) found(c); else { err('Ce code est incomplet ou mal recopié : il a 8 ou 13 chiffres.'); haptic('warn'); } return true; };
}
