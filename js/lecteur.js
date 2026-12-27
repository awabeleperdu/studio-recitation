// Lecteur plein écran : on regarde la vidéo comme elle sera, on avance, on recule, avant de la créer.
const $ = (id) => document.getElementById(id);
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// durees() → secondes de chaque portion ; temps() → { i, t } ; aller(t, fini) déplace la lecture ; enLecture() → vrai si le son joue.
export function creerLecteur({ installer, retirer, durees, temps, aller, lirePause, enLecture, titre, etiquette, creer, paysage, simuler }) {
  const boite = $('lecteur'), barre = $('x-barre');
  let ouvert = false, simu = false, direct = false, liste = [], total = 1, glisse = false, minuteur = 0, dernierAppui = { t: 0, x: 0 }, sautMin = 0;

  const montrer = (v) => { boite.classList.toggle('nu', !v); clearTimeout(minuteur); if (v && enLecture()) minuteur = setTimeout(() => { if (!glisse && enLecture()) montrer(false); }, 2600); };
  const colorer = () => barre.style.setProperty('--part', `${(barre.value / total) * 100}%`);
  const debut = (i) => liste.slice(0, i).reduce((a, b) => a + b, 0);

  // Vue TikTok : l'habillage de TikTok remplace les commandes ; un appui sur la vidéo la met en pause, comme là-bas.
  function voirSimu(oui) { simu = oui; $('tiktok').hidden = !oui; boite.classList.toggle('tk', oui); $('x-fermer').ariaLabel = oui ? 'Quitter la vue TikTok' : 'Fermer le plein écran'; if (oui) simuler($('tiktok')); montrer(true); }
  async function ouvrir(tk = false) {
    ouvert = true; direct = tk === true; boite.classList.toggle('tk', direct); boite.hidden = false; $('x-titre').textContent = titre(); installer(); voirSimu(direct); mettreAJour();
    try { await boite.requestFullscreen?.({ navigationUI: 'hide' }); if (paysage()) await screen.orientation?.lock?.('landscape'); } catch { /* sur iPhone, la page couvre déjà tout l'écran */ }
    await recalculer();
  }
  async function recalculer() {
    try { liste = await durees(); } catch { liste = [1]; } // la cause est déjà affichée dans le studio
    total = Math.max(1, debut(liste.length)); barre.max = total; $('x-duree').textContent = mmss(total);
    $('x-reperes').replaceChildren(...liste.slice(1).map((_, i) => { const r = document.createElement('i'); r.style.left = `${(debut(i + 1) / total) * 100}%`; return r; }));
    mettreAJour();
  }
  function fermer() {
    if (!ouvert) return;
    ouvert = false; boite.hidden = true; clearTimeout(minuteur); simu = false; $('tiktok').hidden = true; boite.classList.remove('tk');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    retirer();
  }
  function mettreAJour() {
    if (!ouvert) return;
    const { i, t } = temps(); $('x-verset').textContent = etiquette(i);
    if (glisse) return;
    const s = Math.min(total, debut(i) + Math.min(t, liste[i] ?? t)); barre.value = s; colorer(); $('x-temps').textContent = mmss(s); if (simu) $('tiktok').style.setProperty('--part', `${(s / total) * 100}%`);
  }
  const deplacer = (s, fini) => {
    s = Math.max(0, Math.min(total - 0.05, s)); let i = 0, reste = s;
    while (i < liste.length - 1 && reste >= liste[i]) reste -= liste[i++];
    $('x-temps').textContent = mmss(s); $('x-verset').textContent = etiquette(i); aller(i, reste, fini);
  };
  function sauter(d) {
    deplacer(+barre.value + d, true); const p = $('x-saut'); p.textContent = d < 0 ? '−5 s' : '+5 s'; p.className = d < 0 ? 'gauche vu' : 'droite vu';
    clearTimeout(sautMin); sautMin = setTimeout(() => p.classList.remove('vu'), 450);
  }
  // Un appui montre ou cache les commandes, deux appuis d'un côté avancent ou reculent de 5 secondes.
  function appui(x) {
    if (simu) { lirePause(); return; }
    const l = innerWidth, maintenant = performance.now(), cote = x < l * 0.35 ? -5 : x > l * 0.65 ? 5 : 0;
    if (cote && maintenant - dernierAppui.t < 320 && Math.abs(x - dernierAppui.x) < 90) { dernierAppui.t = maintenant; sauter(cote); return; }
    dernierAppui = { t: maintenant, x }; montrer(boite.classList.contains('nu'));
  }

  barre.addEventListener('input', () => { glisse = true; colorer(); deplacer(+barre.value, false); clearTimeout(minuteur); });
  barre.addEventListener('change', () => { glisse = false; deplacer(+barre.value, true); montrer(true); });
  $('x-jouer').onclick = () => { lirePause(); montrer(true); };
  $('x-fermer').onclick = () => { if (simu && !direct) voirSimu(false); else fermer(); };
  $('x-creer').onclick = () => { fermer(); creer(); };
  $('x-tiktok').onclick = () => voirSimu(true);
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && ouvert) fermer(); });
  document.addEventListener('keydown', (e) => {
    if (!ouvert) return;
    if (e.key === 'Escape') fermer(); else if (e.key === ' ' && e.target === document.body) { e.preventDefault(); lirePause(); } else if (e.key === 'ArrowLeft' && e.target !== barre) sauter(-5); else if (e.key === 'ArrowRight' && e.target !== barre) sauter(5);
  });
  boite.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') montrer(true); });
  return { ouvrir, fermer, mettreAJour, appui, etat: () => { if (ouvert) montrer(true); }, get ouvert() { return ouvert; } };
}
