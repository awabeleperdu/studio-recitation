// Garde l'application sur l'appareil pour qu'elle s'ouvre vite, même sans connexion.
// À chaque publication, augmenter VERSION en même temps que les « ?v= » (voir README).
const VERSION = 61, PREFIXE = 'studio-recitation-', CACHE = PREFIXE + VERSION;
const BASE = ['./', `style.css?v=${VERSION}`, 'polices.css', 'manifest.webmanifest', 'icone.svg', 'icone-192.png', 'data/sourates.json', 'data/sens.json', 'fonts/UthmanicHafs.woff2',
  'fonts/readex-pro-latin-wght-normal.woff2', ...[400, 500, 600].map((g) => `fonts/ibm-plex-sans-arabic-latin-${g}-normal.woff2`), 'fonts/readex-pro-latin-ext-wght-normal.woff2', `lib/video.js?v=${VERSION}`,
  ...['aligner', 'app', 'audio', 'carrousel', 'chercher', 'controle', 'defile', 'disque', 'donnees', 'droits', 'export', 'feuille', 'idees', 'installer', 'journee', 'langue', 'lecteur', 'legende', 'montage', 'mots', 'neuves', 'notes', 'placer', 'plans', 'priere', 'programme', 'publier', 'rendu', 'reserve', 'serie', 'simu', 'source', 'stats', 'synchro', 'tiktok', 'youtube', 'compte', 'zernio'].map((n) => `js/${n}.js?v=${VERSION}`)];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE.map((u) => new Request(u, { cache: 'no-cache' })))).then(() => self.skipWaiting())));
// D'autres applications partagent ce domaine : on n'efface que nos anciennes versions.
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((n) => n.startsWith(PREFIXE) && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())
  .then(() => self.clients.matchAll()).then((l) => l.forEach((c) => c.postMessage({ version: VERSION })))));

async function page(r) {
  const accueil = /\/(index\.html)?$/.test(new URL(r.url).pathname), c = await caches.open(CACHE);
  try {
    const rep = await fetch(r.url, { cache: 'no-cache', signal: AbortSignal.timeout(2500) });
    if (rep.ok && accueil) await c.put('./', rep.clone());
    return rep;
  } catch (e) { return (await c.match('./')) || Promise.reject(e); }
}
async function fichier(r) {
  const c = await caches.open(CACHE), vu = await c.match(r); if (vu) return vu;
  const rep = await fetch(r); if (rep.status === 200) c.put(r, rep.clone()).catch(() => {});
  return rep;
}
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || r.headers.has('range') || u.pathname.endsWith('.mp4')) return; // vidéos et sons : directement
  e.respondWith(r.mode === 'navigate' ? page(r) : fichier(r));
});
