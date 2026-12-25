// Installation sur l'écran d'accueil, ouverture hors connexion et mises à jour.
const $ = (id) => document.getElementById(id);
const installee = () => matchMedia('(display-mode:standalone)').matches || navigator.standalone === true;
const pomme = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const android = /Android/.test(navigator.userAgent);
const ETAPES = pomme
  ? ['Ouvre cette page dans Safari.', 'Touche « Partager » (le carré avec une flèche vers le haut). S’il n’est pas visible, il est dans le menu « … ».', 'Descends et touche « Sur l’écran d’accueil », puis « Ajouter ».']
  : android
    ? ['Ouvre cette page dans Chrome, pas dans une autre application.', 'Touche le menu ⋮ en haut à droite.', 'Touche « Ajouter à l’écran d’accueil », puis « Installer ».']
    : ['Ouvre cette page dans Chrome ou Edge.', 'Clique sur l’icône d’installation, à droite de la barre d’adresse.', 'Clique sur « Installer ».'];

export function preparerInstallation({ occupe }) {
  const b = $('b-installer'), d = $('d-installer');
  const maj = () => { b.hidden = installee(); };
  maj(); addEventListener('appinstalled', () => { window.invite = null; b.hidden = true; if (d.open) d.close(); });
  $('n-etapes').replaceChildren(...ETAPES.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  b.onclick = async () => {
    const i = window.invite;
    if (!i) { $('n-etat').textContent = ''; d.showModal(); return; }
    window.invite = null; i.prompt();
    if ((await i.userChoice).outcome === 'accepted') b.hidden = true;
  };
  $('n-copier').onclick = async () => {
    const lien = location.origin + location.pathname;
    try { await navigator.clipboard.writeText(lien); $('n-etat').textContent = 'Lien copié.'; } catch { $('n-etat').textContent = lien; }
  };
  $('n-fermer').onclick = () => d.close();

  if (!('serviceWorker' in navigator)) return;
  // L'application installée peut rester ouverte des jours : on signale une version plus récente que celle affichée.
  const ici = +new URL(import.meta.url).searchParams.get('v');
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data?.version > ici) $('maj').hidden = false; });
  $('b-maj').onclick = () => { if (!occupe()) location.reload(); };
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
    .then((r) => { document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); }); })
    .catch((e) => { $('hors').textContent = `L’ouverture hors connexion n’est pas disponible ici (${e.message}).`; });
}
