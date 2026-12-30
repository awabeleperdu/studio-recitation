// Accueil : trois cartes en relief. Celle du milieu suit le doigt, ses voisines tournent et grandissent avec elle, puis tout se pose en douceur.
// Seules des transformations bougent (rien n'est remis en page), pour rester fluide sur un petit téléphone.
const TOUR = 34, PETIT = 0.14, POSE = 'cubic-bezier(.2,.9,.25,1)';

/** etal : la zone ; carte : la vidéo ; avant, apres : les voisines (un bouton avec une image chacune).
 *  peut(sens) dit s'il y a une carte de ce côté ; avancer(sens) la choisit tout de suite et rend { ancienne: image de la carte quittée, montrer() } ; toucher() : simple appui sur la vidéo. */
export function creerCarrousel({ etal, carte, avant, apres, calme, peut, avancer, toucher }) {
  let D = 260, occupe = false, attente = 0, geste = null, avaler = false;
  const trois = [[avant, -1], [carte, 0], [apres, 1]];
  // o : place d'une carte, 0 au milieu, -1 et 1 de chaque côté.
  const place = (o) => { const a = Math.min(Math.abs(o), 2), k = Math.min(a, 1); return { transform: `translateX(${(o * D).toFixed(1)}px) rotateY(${(-Math.max(-1, Math.min(1, o)) * TOUR).toFixed(2)}deg) scale(${(1 - PETIT * k).toFixed(4)})`, opacity: String(a > 1 ? 0.62 * Math.max(0, 2 - a) : 1 - 0.38 * k) }; };
  const poser = (e, o) => Object.assign(e.style, place(o));
  const glisser = (p) => { for (const [e, o] of trois) poser(e, o - p); };
  const aller = (e, o, duree = 340) => {
    if (calme.matches) { poser(e, o); return Promise.resolve(); }
    const de = getComputedStyle(e), a = e.animate([{ transform: e.style.transform || de.transform, opacity: e.style.opacity || de.opacity }, place(o)], { duration: duree, easing: POSE }); poser(e, o); return a.finished.catch(() => {});
  };
  const image = (e, url) => { const i = e.firstElementChild; if (i.getAttribute('src') !== url) i.src = url; };

  async function passer(sens) {
    if (occupe) { attente = sens; return; } if (!peut(sens)) { for (const [e, o] of trois) aller(e, o, 260); return; }
    occupe = true; const [vient, reste] = sens > 0 ? [apres, avant] : [avant, apres];
    let ghost = null;
    try {
      const { ancienne, montrer } = avancer(sens); vient.style.zIndex = 3; if (navigator.vibrate && geste === null && navigator.userActivation?.hasBeenActive) navigator.vibrate(6);
      await Promise.all(trois.map(([e, o]) => aller(e, o - sens)));
      // La voisine arrivée au milieu cache la vraie vidéo pendant qu'elle se prépare, puis s'efface.
      ghost = vient.cloneNode(true); ghost.removeAttribute('id'); ghost.inert = true; ghost.classList.add('passage'); poser(ghost, 0); etal.append(ghost);
      if (ancienne) image(reste, ancienne); poser(reste, -sens); poser(carte, 0); vient.style.zIndex = ''; vient.firstElementChild.removeAttribute('src'); poser(vient, sens * 2);
      await montrer(); await new Promise((ok) => { requestAnimationFrame(() => requestAnimationFrame(ok)); setTimeout(ok, 150); }); // le texte est peint avant que la voisine s'efface
    } finally {
      const g = ghost; if (g) { if (calme.matches) g.remove(); else g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {}).then(() => g.remove()); }
      occupe = false; const s = attente; attente = 0; if (s) passer(s); else ranger();
    }
  }
  // Après une rafale : une voisine dont l'image est arrivée entre-temps reprend sa place.
  const ranger = () => { for (const [e, o] of trois) if (o && e.firstElementChild.getAttribute('src') && e.style.transform !== place(o).transform) aller(e, o, 420); };
  /** Image d'une voisine ; elle entre par le côté si sa place était vide. */
  function voisine(cote, url) {
    const e = cote < 0 ? avant : apres, i = e.firstElementChild, vide = !i.getAttribute('src'); image(e, url); if (!vide || occupe) { if (!occupe && !geste) poser(e, cote); return; }
    poser(e, cote * 1.7); (i.decode?.() ?? Promise.resolve()).catch(() => {}).then(() => { if (!occupe && !geste) aller(e, cote, 420); });
  }
  const mesurer = () => { const ancien = D; D = (carte.offsetWidth || 260) * 0.93 + 14; if (D === ancien && trois[0][0].style.transform) return; if (!occupe && !geste) for (const [e, o] of trois) if (e === carte || e.firstElementChild.getAttribute('src')) poser(e, o); };

  // ───────── Doigt, souris, clavier ─────────
  etal.addEventListener('pointerdown', (e) => { avaler = false; if (occupe || !e.isPrimary || e.button) return; geste = { x: e.clientX, y: e.clientY, d: 0, v: 0, t: e.timeStamp, dx: e.clientX, tire: false, bouton: !!e.target.closest('button') }; });
  addEventListener('pointermove', (e) => {
    const g = geste; if (!g || !e.isPrimary) return; g.d = e.clientX - g.x; const dy = e.clientY - g.y;
    if (!g.tire) { if (Math.abs(g.d) < 7 || Math.abs(g.d) < Math.abs(dy)) return; g.tire = true; etal.classList.add('au-doigt'); }
    const dt = e.timeStamp - g.t; if (dt > 0) { g.v = 0.6 * g.v + 0.4 * ((e.clientX - g.dx) / dt); g.t = e.timeStamp; g.dx = e.clientX; }
    let p = -g.d / D; if (!peut(Math.sign(p))) p *= 0.25; glisser(Math.max(-1, Math.min(1, p)));
  }, { passive: true });
  const lacher = (e) => {
    const g = geste; if (!g || !e.isPrimary) return; geste = null; etal.classList.remove('au-doigt'); const dy = e.clientY - g.y, fini = e.type === 'pointerup';
    if (g.tire) { avaler = true; setTimeout(() => { avaler = false; }, 60); const vif = e.timeStamp - g.t < 80 ? g.v : 0; if (fini && (Math.abs(g.d) > D * 0.24 || (Math.abs(vif) > 0.35 && vif * g.d > 0))) passer(g.d < 0 ? 1 : -1); else for (const [x, o] of trois) aller(x, o, 300); return; }
    if (!fini) return;
    if (Math.abs(dy) > 45) { avaler = true; setTimeout(() => { avaler = false; }, 60); passer(dy < 0 ? 1 : -1); } else if (!g.bouton && Math.hypot(g.d, dy) < 10 && e.target.closest?.('.carte')) toucher();
  };
  addEventListener('pointerup', lacher); addEventListener('pointercancel', lacher);
  etal.addEventListener('click', (e) => { if (avaler) { avaler = false; e.stopPropagation(); e.preventDefault(); } }, true); // après un glissement, le bouton sous le doigt ne se déclenche pas
  etal.addEventListener('dragstart', (e) => e.preventDefault());
  let roule = 0, repos = 0;
  etal.addEventListener('wheel', (e) => { const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY, t = e.timeStamp; if (t - repos < 420) { if (t - repos > 120 && Math.abs(d) < 12) return; roule = 0; return; } roule += d; if (Math.abs(roule) > 40) { repos = t; passer(roule > 0 ? 1 : -1); roule = 0; } }, { passive: true });
  addEventListener('keydown', (e) => { if (!etal.offsetParent || document.querySelector('dialog[open]') || e.target.closest?.('input,textarea,select')) return; const s = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (s) passer(s); });
  avant.addEventListener('click', () => passer(-1)); apres.addEventListener('click', () => passer(1));
  poser(avant, -2); poser(apres, 2); poser(carte, 0);
  return { passer, voisine, mesurer };
}
