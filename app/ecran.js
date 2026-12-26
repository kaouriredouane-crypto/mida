/* Mida — hauteur d'écran sur iPhone, reprise de Fonte.
   Depuis iOS 26, une app installée peut garder la hauteur réduite par le clavier une fois celui-ci fermé : tout ce qui
   est fixé en bas flotte alors au milieu de l'écran. On fait remesurer la page ; si cela ne suffit pas, on décale d'autant. */
'use strict';

const Ecran = (() => {
  const vv = window.visualViewport, root = document.documentElement, tall = {}; // plus grande hauteur vue, par largeur
  const on = /iP(hone|ad|od)/.test(navigator.userAgent) && (navigator.standalone === true || matchMedia('(display-mode: standalone)').matches);
  let timer = 0, tries = 0;
  // un champ à règle est en lecture seule : il peut rester actif sans clavier
  const typing = () => { const a = document.activeElement; return !!a && (/^(TEXTAREA|SELECT)$/.test(a.tagName) || (a.tagName === 'INPUT' && !a.readOnly && !/^(button|checkbox|radio|file|range)$/.test(a.type))); };
  const missing = () => (tall[innerWidth] || 0) - innerHeight;
  const stuck = () => missing() > 4 || (!!vv && Math.abs(vv.scale - 1) < .01 && (vv.offsetTop > 1 || innerHeight - vv.height > 4));
  // la feuille de style compare cette hauteur à la hauteur réelle : le décalage s'annule seul dès qu'elle redevient bonne
  const shift = yes => { if (yes) root.style.setProperty('--vtall', tall[innerWidth] + 'px'); else root.style.removeProperty('--vtall'); };
  /** Oblige iOS à remesurer : on retire la page un instant, puis on la remet où elle était. */
  function remeasure() {
    const v = $('#view'), x = scrollX, y = scrollY, step = y > 0 ? -1 : 1, rows = $$('.chips', v).map(c => [c, c.scrollLeft]);
    v.classList.remove('enter');
    v.style.display = 'none'; void document.body.offsetHeight; v.style.display = '';
    rows.forEach(([c, l]) => { c.scrollLeft = l; });
    scrollTo(x, y); scrollBy(0, step); setTimeout(() => { if (!typing()) scrollBy(0, -step); }, 50);
  }
  function check() {
    if (typing()) { shift(false); tries = 0; return; }
    tall[innerWidth] = Math.max(tall[innerWidth] || 0, innerHeight);
    if (!stuck()) { shift(false); tries = 0; return; }
    if (tries < 3) { tries++; remeasure(); clearTimeout(timer); timer = setTimeout(check, 250 * tries); return; }
    shift(missing() > 100); // un clavier, pas une petite différence de barre
  }
  const soon = () => { if (!on) return; clearTimeout(timer); timer = setTimeout(check, 180); };
  if (on) {
    tall[innerWidth] = innerHeight;
    addEventListener('resize', () => { if (!(missing() > 100) || typing()) shift(false); }); // retour à la normale : sans attendre
    document.addEventListener('focusin', () => { if (typing()) shift(false); });
    ['resize', 'scroll', 'pageshow'].forEach(e => addEventListener(e, soon, { passive: true }));
    ['focusin', 'focusout', 'change', 'visibilitychange'].forEach(e => document.addEventListener(e, soon));
    if (vv) ['resize', 'scroll'].forEach(e => vv.addEventListener(e, soon));
  }
  /** Ferme le clavier avant de retirer un champ : sinon Safari n'est pas prévenu que la saisie est finie. */
  const release = el => { const a = document.activeElement; if (a && el.contains(a) && typing()) a.blur(); soon(); };
  return { release };
})();
