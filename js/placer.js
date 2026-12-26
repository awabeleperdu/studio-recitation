// Déplacer, agrandir et colorer les textes, directement sur l'aperçu. Les positions sont gardées par format (st.places),
// les tailles et les couleurs valent pour tous les formats (st.tailles, st.couleurs, et tailleArabe / tailleTrad pour les versets).
const PAS = 4; // pixels de la vidéo par appui sur une flèche
const TEINTES = [['#ffffff', 'Blanc'], ['#fbf1da', 'Crème'], ['#f3d48a', 'Doré'], ['#f2a65a', 'Orange'], ['#ffb3a3', 'Rose'], ['#b9e6c9', 'Vert clair'], ['#a9d4ff', 'Bleu ciel'], ['#cdbcf5', 'Mauve'], ['#aab2c3', 'Gris'], ['#101418', 'Noir']];
const verset = (cle) => cle === 'arabe' || cle === 'traduction';
const lieu = (cle) => (verset(cle) ? 'versets' : cle); // l'arabe et la traduction se déplacent ensemble

export function creerPlacement({ toile, vue, feuille, barre, nom, dims, blocs, zone, noms, toucher, place, poser, taille, bornes, regler, teinte, colorer, partout, intact, remettre, fini, permis, rafraichir }) {
  const $ = (id) => barre.querySelector(`#${id}`), curseur = $('p-curseur'), sortie = $('p-pourcent'), nuancier = $('p-teintes'), libre = $('p-libre');
  let actif = false, choisi = null, geste = null, avant = 'moyen', guide = false, minuteur = 0, outil = 'taille', prevu = 0, voulue = 0, attente = 0;

  const lesBlocs = () => blocs();
  const ancre = (cle) => { if (!verset(cle)) return lesBlocs().find((b) => b.cle === cle); const [W] = dims(), z = zone(); return { x: W / 2, y: (z.haut + z.bas) / 2 }; };
  const point = (e) => { const r = toile.getBoundingClientRect(), [W, H] = dims(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H, px: W / r.width }; };
  // Le texte sous le doigt, avec une marge pour les petits textes. Les versets passent en dernier.
  function trouver(p) {
    const marge = 16 * p.px, l = lesBlocs().filter((b) => { const m = verset(b.cle) ? 6 * p.px : marge; return Math.abs(p.x - b.x) < b.w / 2 + m && Math.abs(p.y - b.y) < b.h / 2 + m; });
    const proche = (a, b) => Math.abs(p.y - a.y) / a.h - Math.abs(p.y - b.y) / b.h;
    return l.filter((b) => !verset(b.cle)).sort(proche)[0] || l.sort(proche)[0] || null;
  }
  const MX = 18, MY = 10, coins = (b) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => [b.x + i * (b.w / 2 + MX), b.y + j * (b.h / 2 + MY)]);
  // Un coin du texte choisi, pour l'agrandir. Dans le texte lui-même, on déplace : sinon un petit texte ne bougerait plus.
  function coinSous(p) {
    const b = actif && choisi && lesBlocs().find((x) => x.cle === choisi); if (!b) return null;
    const dedans = Math.abs(p.x - b.x) < b.w / 2 && Math.abs(p.y - b.y) < b.h / 2;
    return coins(b).some(([x, y]) => Math.hypot(p.x - x, p.y - y) < (dedans ? 10 : 26) * p.px) ? b : null;
  }
  function chiffres() {
    if (!choisi) { sortie.textContent = ''; return; }
    const [a, b] = bornes(choisi), t = taille(choisi); curseur.min = Math.round(a * 100); curseur.max = Math.round(b * 100); curseur.value = Math.round(t * 100); sortie.textContent = `${Math.round(t * 100)} %`;
  }
  function afficher() {
    rafraichir();
    barre.hidden = !actif; vue.classList.toggle('place', actif);
    nom.textContent = choisi ? noms[choisi] : 'Touche un texte sur la vidéo';
    for (const b of barre.querySelectorAll('[data-outil]')) { b.setAttribute('aria-pressed', b.dataset.outil === outil); $(`p-${b.dataset.outil}`).hidden = b.dataset.outil !== outil; }
    for (const b of barre.querySelectorAll('.outil :is(button,input)')) b.disabled = !choisi || (verset(choisi) && (b.id === 'p-centrer' || /^-?1,0/.test(b.dataset.pas || '')));
    $('p-remettre').disabled = !choisi || (intact(choisi) && !place(lieu(choisi)));
    const c = choisi && teinte(choisi); let connue = false;
    for (const b of nuancier.querySelectorAll('[data-teinte]')) { const oui = b.dataset.teinte === c; connue ||= oui; b.setAttribute('aria-pressed', oui); }
    libre.parentElement.classList.toggle('prise', !!c && !connue); if (c) libre.value = c; libre.parentElement.style.setProperty('--libre', c && !connue ? c : '');
    chiffres();
  }
  function entrer(cle = null) {
    if (!actif) { avant = feuille.cran; feuille.aller('petit'); }
    actif = true; choisi = cle; afficher();
  }
  function quitter(revenir = true) {
    if (!actif) return;
    clearTimeout(attente); actif = false; choisi = null; geste = null; afficher(); if (revenir) feuille.aller(avant === 'petit' ? 'moyen' : avant);
  }
  function mettre(x, y) {
    const [W, H] = dims(); guide = false;
    if (verset(choisi)) x = W / 2; else if (Math.abs(x - W / 2) < W * 0.018) { x = W / 2; guide = true; } // se cale au milieu
    poser(lieu(choisi), [x / W, y / H]); rafraichir();
  }
  // Une seule mise en page par image affichée, même si le doigt envoie plus de points.
  function grossir(t) {
    voulue = t; if (prevu) return;
    prevu = requestAnimationFrame(() => { prevu = 0; if (!choisi) return; const [a, b] = bornes(choisi); let v = Math.max(a, Math.min(b, voulue)); if (Math.abs(v - 1) < 0.02) v = 1; regler(choisi, v); rafraichir(); chiffres(); });
  }
  const finir = () => { fini(); afficher(); };
  const bientot = () => { clearTimeout(attente); attente = setTimeout(finir, 350); }; // molette, clavier : on attend la fin

  const ecart = (g) => Math.max(20, Math.hypot(g.a.clientX - g.b.clientX, g.a.clientY - g.b.clientY));
  toile.addEventListener('pointerdown', (e) => {
    if (e.button || !permis()) return;
    if (geste) { // deuxième doigt : on pince pour agrandir le texte choisi, ou celui sous le premier doigt
      const cle = geste.pince ? null : geste.coin?.cle || (actif && choisi) || geste.b?.cle; if (!cle) return;
      e.preventDefault(); toile.setPointerCapture(e.pointerId); choisi = cle; if (actif) afficher(); geste = { pince: true, ids: [geste.id, e.pointerId], a: geste.e, b: e }; geste.d0 = ecart(geste); geste.t0 = taille(cle); return;
    }
    const p = point(e), coin = coinSous(p), b = vue.classList.contains('compact') && !actif ? null : coin || trouver(p); // tout petit aperçu : on ne vise rien
    geste = { id: e.pointerId, e, p, b, coin, pris: false }; toile.setPointerCapture(e.pointerId);
    if (coin) { geste.t0 = taille(coin.cle); geste.r0 = Math.max(12 * p.px, Math.hypot(p.x - coin.x, p.y - coin.y)); } else if (b) geste.o = ancre(b.cle);
  });
  toile.addEventListener('pointermove', (e) => {
    const g = geste; if (!g) return;
    if (g.pince) { const k = g.ids.indexOf(e.pointerId); if (k < 0) return; g[k ? 'b' : 'a'] = e; grossir((g.t0 * ecart(g)) / g.d0); return; }
    if (e.pointerId !== g.id) return;
    if (!g.b) { g.e = e; return; }
    if (!g.pris) { if (Math.hypot(e.clientX - g.e.clientX, e.clientY - g.e.clientY) < 6) return; g.pris = true; choisi = g.b.cle; if (actif) afficher(); }
    const p = point(e); g.e = e;
    if (g.coin) grossir((g.t0 * Math.hypot(p.x - g.coin.x, p.y - g.coin.y)) / g.r0); else mettre(g.o.x + p.x - g.p.x, g.o.y + p.y - g.p.y);
  });
  // Souris : le pointeur annonce ce qui va se passer.
  toile.addEventListener('pointermove', (e) => { if (geste || e.pointerType !== 'mouse') return; toile.style.cursor = actif ? (coinSous(point(e)) ? 'nwse-resize' : trouver(point(e)) ? 'move' : '') : ''; });
  const lacher = (e) => {
    const g = geste; if (!g) return;
    if (g.pince) { if (!g.ids.includes(e.pointerId)) return; geste = null; fini(); entrer(choisi); return; }
    if (e.pointerId !== g.id) return; geste = null; guide = false;
    if (g.pris) { fini(); entrer(choisi); return; }
    if (e.type === 'pointercancel') return;
    if (actif) { if (g.b) { choisi = g.b.cle; afficher(); } } else if (g.b && !verset(g.b.cle)) entrer(g.b.cle); else toucher();
  };
  toile.addEventListener('pointerup', lacher); toile.addEventListener('pointercancel', lacher);
  toile.addEventListener('wheel', (e) => { if (!actif || !choisi) return; e.preventDefault(); grossir((prevu ? voulue : taille(choisi)) * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.0015)); bientot(); }, { passive: false });

  // Bouton qu'on peut garder appuyé : l'action se répète toute seule.
  function repeter(b, action) {
    const stop = () => { if (!minuteur) return; clearTimeout(minuteur); minuteur = 0; finir(); };
    b.addEventListener('pointerdown', (e) => { if (b.disabled) return; e.preventDefault(); action(); const suite = () => { action(); minuteur = setTimeout(suite, 45); }; minuteur = setTimeout(suite, 350); });
    for (const t of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(t, stop);
    b.addEventListener('click', (e) => { if (e.detail === 0) { action(); bientot(); } }); // clavier
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  const pousser = (dx, dy) => { const b = choisi && ancre(choisi); if (!b) return; const [W, H] = dims(), k = (PAS * Math.min(W, H)) / 1080; poser(lieu(choisi), [(verset(choisi) ? W / 2 : b.x + dx * k) / W, (b.y + dy * k) / H]); rafraichir(); };
  for (const b of barre.querySelectorAll('[data-pas]')) { const [dx, dy] = b.dataset.pas.split(',').map(Number); repeter(b, () => pousser(dx, dy)); }
  for (const b of barre.querySelectorAll('[data-zoom]')) repeter(b, () => grossir((prevu ? voulue : taille(choisi)) + b.dataset.zoom / 100));
  curseur.oninput = () => grossir(curseur.value / 100); curseur.onchange = () => { requestAnimationFrame(finir); };
  for (const b of barre.querySelectorAll('[data-outil]')) b.onclick = () => { outil = b.dataset.outil; afficher(); };
  libre.parentElement.after(...TEINTES.map(([c, n]) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.teinte = c; b.style.background = c; b.setAttribute('aria-label', n); b.onclick = () => { colorer(choisi, c); finir(); }; return b; }));
  libre.oninput = () => { colorer(choisi, libre.value); rafraichir(); }; libre.onchange = finir;
  $('p-partout').onclick = () => { partout(teinte(choisi)); finir(); };
  $('p-centrer').onclick = () => { poser(choisi, [0.5, ancre(choisi).y / dims()[1]]); finir(); };
  $('p-remettre').onclick = () => { poser(lieu(choisi), null); remettre(choisi); finir(); };
  $('p-fini').onclick = () => quitter();

  // Cadres et zones de TikTok, dessinés seulement sur l'aperçu, jamais dans la vidéo.
  function dessiner(ctx) {
    if (!actif && !geste?.pris && !geste?.pince) return;
    const [W, H] = dims(), k = toile.width / W, px = W / toile.getBoundingClientRect().width; ctx.save(); ctx.scale(k, k);
    if (H / W > 1.5) { ctx.fillStyle = 'rgba(226,75,74,.28)'; ctx.fillRect(W - 140, H * 0.42, 140, H * 0.38); ctx.fillRect(0, H * 0.8, W, H * 0.2); ctx.fillStyle = '#fcebeb'; ctx.font = "400 38px 'Readex Pro'"; ctx.textAlign = 'center'; ctx.fillText('En rouge : caché par TikTok', W / 2, H * 0.9); }
    for (const b of lesBlocs()) {
      const moi = b.cle === choisi; ctx.strokeStyle = moi ? '#e3bd6c' : 'rgba(255,255,255,.55)'; ctx.lineWidth = (moi ? 1.6 : 1) * px; ctx.setLineDash(moi ? [] : [5 * px, 4 * px]);
      ctx.strokeRect(b.x - b.w / 2 - MX, b.y - b.h / 2 - MY, b.w + 2 * MX, b.h + 2 * MY);
      if (moi) { ctx.setLineDash([]); ctx.fillStyle = '#e3bd6c'; ctx.strokeStyle = '#191d2b'; for (const [x, y] of coins(b)) { ctx.beginPath(); ctx.arc(x, y, 6.5 * px, 0, 7); ctx.fill(); ctx.stroke(); } }
    }
    if (guide) { ctx.setLineDash([]); ctx.strokeStyle = '#e3bd6c'; ctx.lineWidth = px; ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke(); }
    ctx.restore();
  }
  return { entrer, quitter, dessiner, get actif() { return actif; } };
}
