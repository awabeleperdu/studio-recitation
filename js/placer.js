// Déplacer les textes au doigt, directement sur l'aperçu. Les positions sont gardées par format (st.places).
const PAS = 4; // pixels de la vidéo par appui sur une flèche

export function creerPlacement({ toile, vue, feuille, barre, nom, dims, blocs, zone, noms, toucher, place, poser, fini, permis, rafraichir }) {
  let actif = false, choisi = null, geste = null, avant = 'moyen', guide = false, minuteur = 0;

  const lesBlocs = () => { const [W] = dims(), z = zone(); return [...blocs(), { cle: 'versets', x: W / 2, y: (z.haut + z.bas) / 2, w: W * 0.76, h: z.bas - z.haut }]; };
  const point = (e) => { const r = toile.getBoundingClientRect(), [W, H] = dims(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H, px: W / r.width }; };
  // Le texte sous le doigt, avec une marge pour les petits textes. Les versets passent en dernier.
  function trouver(p) {
    const marge = 16 * p.px, l = lesBlocs().filter((b) => { const m = b.cle === 'versets' ? 0 : marge; return Math.abs(p.x - b.x) < b.w / 2 + m && Math.abs(p.y - b.y) < b.h / 2 + m; });
    return l.filter((b) => b.cle !== 'versets').sort((a, b) => Math.abs(p.y - a.y) - Math.abs(p.y - b.y))[0] || l[0] || null;
  }
  function afficher() {
    rafraichir();
    barre.hidden = !actif; vue.classList.toggle('place', actif);
    nom.textContent = choisi ? `${noms[choisi]} : glisse pour déplacer` : 'Touche un texte sur la vidéo, puis glisse-le';
    for (const b of barre.querySelectorAll(':scope > div button')) b.disabled = !choisi || (choisi === 'versets' && (b.id === 'p-centrer' || /^-?1,0/.test(b.dataset.pas || '')));
    barre.querySelector('#p-remettre').disabled = !choisi || !place(choisi);
  }
  function entrer(cle = null) {
    if (!actif) { avant = feuille.cran; feuille.aller('petit'); }
    actif = true; choisi = cle; afficher();
  }
  function quitter(revenir = true) {
    if (!actif) return;
    actif = false; choisi = null; geste = null; afficher(); if (revenir) feuille.aller(avant === 'petit' ? 'moyen' : avant);
  }
  function mettre(x, y) {
    const [W, H] = dims(); guide = false;
    if (choisi === 'versets') x = W / 2; else if (Math.abs(x - W / 2) < W * 0.018) { x = W / 2; guide = true; } // se cale au milieu
    poser(choisi, [x / W, y / H]); rafraichir();
  }

  toile.addEventListener('pointerdown', (e) => {
    if (e.button || geste || !permis()) return;
    const p = point(e), b = vue.classList.contains('compact') && !actif ? null : trouver(p); // tout petit aperçu : on ne vise rien
    geste = { id: e.pointerId, x: e.clientX, y: e.clientY, p, b, pris: false }; toile.setPointerCapture(e.pointerId);
  });
  toile.addEventListener('pointermove', (e) => {
    if (!geste || e.pointerId !== geste.id || !geste.b) return;
    if (!geste.pris) { if (Math.hypot(e.clientX - geste.x, e.clientY - geste.y) < 6) return; geste.pris = true; choisi = geste.b.cle; if (actif) afficher(); }
    const p = point(e); mettre(geste.b.x + p.x - geste.p.x, geste.b.y + p.y - geste.p.y);
  });
  const lacher = (e) => {
    const g = geste; if (!g || e.pointerId !== g.id) return; geste = null; guide = false;
    if (g.pris) { fini(); entrer(choisi); return; }
    if (e.type === 'pointercancel') return;
    if (actif) { if (g.b) { choisi = g.b.cle; afficher(); } } else if (g.b && g.b.cle !== 'versets') entrer(g.b.cle); else toucher();
  };
  toile.addEventListener('pointerup', lacher); toile.addEventListener('pointercancel', lacher);

  // Flèches : un appui = un tout petit pas ; appui long = le texte avance tout seul.
  const pousser = (dx, dy) => { const b = lesBlocs().find((x) => x.cle === choisi); if (!b) return; const [W] = dims(), k = (PAS * Math.min(...dims())) / 1080; poser(choisi, [(choisi === 'versets' ? W / 2 : b.x + dx * k) / W, (b.y + dy * k) / dims()[1]]); rafraichir(); };
  for (const b of barre.querySelectorAll('[data-pas]')) {
    const [dx, dy] = b.dataset.pas.split(',').map(Number), stop = () => { if (!minuteur) return; clearTimeout(minuteur); minuteur = 0; fini(); afficher(); };
    b.addEventListener('pointerdown', (e) => { if (b.disabled) return; e.preventDefault(); pousser(dx, dy); let attente = 350; const suite = () => { pousser(dx, dy); attente = 45; minuteur = setTimeout(suite, attente); }; minuteur = setTimeout(suite, attente); });
    for (const t of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(t, stop);
    b.addEventListener('click', (e) => { if (e.detail === 0) { pousser(dx, dy); fini(); afficher(); } }); // clavier
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  barre.querySelector('#p-centrer').onclick = () => { const b = lesBlocs().find((x) => x.cle === choisi), [, H] = dims(); poser(choisi, [0.5, b.y / H]); fini(); afficher(); };
  barre.querySelector('#p-remettre').onclick = () => { poser(choisi, null); fini(); afficher(); };
  barre.querySelector('#p-fini').onclick = () => quitter();

  // Cadres et zones de TikTok, dessinés seulement sur l'aperçu, jamais dans la vidéo.
  function dessiner(ctx) {
    if (!actif && !geste?.pris) return;
    const [W, H] = dims(), k = toile.width / W; ctx.save(); ctx.scale(k, k);
    if (H / W > 1.5) { ctx.fillStyle = 'rgba(226,75,74,.28)'; ctx.fillRect(W - 140, H * 0.42, 140, H * 0.38); ctx.fillRect(0, H * 0.8, W, H * 0.2); ctx.fillStyle = '#fcebeb'; ctx.font = "400 38px 'Readex Pro'"; ctx.textAlign = 'center'; ctx.fillText('En rouge : caché par TikTok', W / 2, H * 0.9); }
    for (const b of lesBlocs()) {
      const moi = b.cle === choisi; ctx.strokeStyle = moi ? '#e3bd6c' : 'rgba(255,255,255,.55)'; ctx.lineWidth = (moi ? 2 : 1.2) / k; ctx.setLineDash(moi ? [] : [8 / k, 6 / k]);
      const mx = 18, my = 10; ctx.strokeRect(b.x - b.w / 2 - mx, b.y - b.h / 2 - my, b.w + 2 * mx, b.h + 2 * my);
    }
    if (guide) { ctx.setLineDash([]); ctx.strokeStyle = '#e3bd6c'; ctx.lineWidth = 1.5 / k; ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke(); }
    ctx.restore();
  }
  return { entrer, quitter, dessiner, get actif() { return actif; } };
}
