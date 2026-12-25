// Menu du bas sur téléphone : il suit le doigt et s'arrête sur trois hauteurs (petit, moyen, grand).
// Sur grand écran il devient une colonne à droite et ce fichier ne fait plus rien.
const large = matchMedia('(min-width:900px),(orientation:landscape) and (max-height:520px)');
const calme = matchMedia('(prefers-reduced-motion:reduce)');

export function creerFeuille({ vue, entete, feuille, poignee, onglets, contenu, rapport }) {
  let cran = 'moyen', hauteur = 0, anim = 0, geste = null, m = null, glisseSouris = false;

  function mesurer() {
    const H = vue.clientHeight, haut = entete.offsetHeight, petit = poignee.offsetHeight + onglets.offsetHeight;
    const grand = Math.max(petit + 120, H - haut - Math.min(160, Math.max(104, H * 0.18)));
    return { H, L: vue.clientWidth, haut, petit, grand, moyen: Math.min(grand, Math.max(300, H * 0.48)) };
  }
  function poser(h) {
    hauteur = h;
    const reste = m.H - m.haut - h, compact = reste < 215;
    vue.style.setProperty('--feuille', `${Math.round(h)}px`);
    vue.classList.toggle('compact', compact);
    if (compact) vue.style.setProperty('--mini', `${Math.round(Math.min((reste - 12) * rapport(), m.L * 0.46))}px`);
  }
  function marquer() {
    vue.dataset.menu = cran; contenu.inert = !large.matches && cran === 'petit';
    poignee.setAttribute('aria-expanded', cran === 'grand');
    poignee.setAttribute('aria-label', cran === 'grand' ? 'Réduire le menu' : 'Agrandir le menu');
  }
  function aller(vers, doux = true) {
    cran = vers; marquer(); cancelAnimationFrame(anim);
    if (large.matches || !vue.clientHeight) return;
    m = mesurer(); const de = hauteur, a = m[vers];
    if (!doux || calme.matches || Math.abs(a - de) < 2) { poser(a); return; }
    const t0 = performance.now(), duree = 260;
    const pas = (t) => { const x = Math.min(1, Math.max(0, (t - t0) / duree)); poser(de + (a - de) * (1 - (1 - x) ** 3)); if (x < 1) anim = requestAnimationFrame(pas); };
    anim = requestAnimationFrame(pas);
  }
  function ajuster() {
    if (large.matches) { cancelAnimationFrame(anim); vue.style.removeProperty('--feuille'); vue.classList.remove('compact'); marquer(); return; }
    if (vue.clientHeight) aller(cran, false);
  }

  // ── Gestes : la poignée et les onglets tirent toujours le menu ; le contenu le tire seulement
  //    vers le haut tant qu'il n'est pas grand, ou vers le bas quand il est déjà tout en haut.
  const commencer = (x, y, cible) => { cancelAnimationFrame(anim); m = mesurer(); geste = { x, y, h: hauteur, dedans: contenu.contains(cible), pris: false, trace: [[performance.now(), y]] }; };
  function bouger(x, y) {
    const dx = x - geste.x, dy = y - geste.y;
    if (!geste.pris) {
      if (!dx && !dy) return false;
      const vertical = Math.abs(dy) > Math.abs(dx);
      const pour = !geste.dedans || (dy < 0 ? hauteur < m.grand - 2 && contenu.scrollHeight > contenu.clientHeight + 2 : contenu.scrollTop <= 0);
      if (!vertical || !pour) { geste = null; return false; }
      geste.pris = true;
    }
    geste.trace.push([performance.now(), y]); if (geste.trace.length > 6) geste.trace.shift();
    poser(Math.max(m.petit, Math.min(m.grand, geste.h - dy)));
    return true;
  }
  function finir() {
    const g = geste; geste = null;
    if (!g?.pris) { if (Math.abs(hauteur - m[cran]) > 2) aller(cran); return false; }
    const [t0, y0] = g.trace[0], [t1, y1] = g.trace.at(-1), vite = performance.now() - t1 < 80 && t1 > t0 ? (y0 - y1) / (t1 - t0) : 0;
    const vise = hauteur + vite * 180;
    aller(['petit', 'moyen', 'grand'].reduce((a, b) => (Math.abs(m[b] - vise) < Math.abs(m[a] - vise) ? b : a)));
    return true;
  }
  feuille.addEventListener('touchstart', (e) => {
    if (large.matches || e.touches.length > 1 || e.target.closest('input[type=range],select')) { geste = null; return; }
    commencer(e.touches[0].clientX, e.touches[0].clientY, e.target);
  }, { passive: true });
  feuille.addEventListener('touchmove', (e) => { if (geste && bouger(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault(); }, { passive: false });
  feuille.addEventListener('touchend', () => geste && finir()); feuille.addEventListener('touchcancel', () => geste && finir());
  // À la souris (petite fenêtre sur ordinateur), seule la poignée se tire.
  poignee.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && !large.matches) { poignee.setPointerCapture(e.pointerId); commencer(e.clientX, e.clientY, poignee); } });
  poignee.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && geste) bouger(e.clientX, e.clientY); });
  poignee.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse' && geste) glisseSouris = finir(); });
  poignee.addEventListener('click', () => { if (glisseSouris) { glisseSouris = false; return; } aller(cran === 'grand' ? 'moyen' : 'grand'); });

  // Écrire dans un champ : le menu s'agrandit pour rester au-dessus du clavier.
  contenu.addEventListener('focusin', (e) => { if (e.target.matches('input[type=text],input[type=search],input[type=password],textarea') && cran !== 'grand') aller('grand'); });
  new ResizeObserver(ajuster).observe(vue); large.addEventListener('change', ajuster); marquer();
  return { ajuster, ouvrir: () => { if (cran === 'petit') aller('moyen'); }, aller, get cran() { return cran; } };
}
