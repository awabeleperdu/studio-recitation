// Les longues vidéos s'écrivent au fur et à mesure dans le stockage du navigateur (sur le disque), pas en mémoire :
// au-delà d'environ 2 Go, un navigateur refuse de fabriquer le fichier final à partir de la mémoire.
const DOSSIER = 'studio-recitation-videos';
const dossier = async () => (await navigator.storage.getDirectory()).getDirectoryHandle(DOSSIER, { create: true });
let possible;
export function disquePossible() {
  possible ||= (async () => {
    try { return !!(await dossier()) && typeof FileSystemFileHandle !== 'undefined' && 'createWritable' in FileSystemFileHandle.prototype; } catch { return false; } // navigation privée, par exemple
  })();
  return possible;
}
// Place que le navigateur accepte encore de donner au site, en octets (null si inconnue).
export async function placeLibre() { try { const { quota, usage } = await navigator.storage.estimate(); return Math.max(0, quota - usage); } catch { return null; } }

// Un verrou signale aux autres onglets que ce fichier sert encore.
function verrouiller(nom) {
  if (!navigator.locks) return Promise.resolve(() => {});
  return new Promise((ok) => { navigator.locks.request(`video-${nom}`, () => new Promise((fin) => ok(fin))).catch(() => ok(() => {})); });
}
export async function ouvrirFichier() {
  await menage();
  const d = await dossier(), nom = `${Date.now()}.mp4`, relacher = await verrouiller(nom);
  const jeter = async () => { relacher(); await d.removeEntry(nom).catch(() => {}); };
  try { const h = await d.getFileHandle(nom, { create: true }); return { flux: await h.createWritable(), lire: () => h.getFile(), jeter }; }
  catch (e) { await jeter(); throw e; }
}
// Efface les fichiers laissés par une page fermée en cours de route.
export async function menage() {
  try {
    const d = await dossier(), noms = []; for await (const n of d.keys()) noms.push(n);
    for (const n of noms) {
      if (navigator.locks) await navigator.locks.request(`video-${n.replace(/\.crswap$/, '')}`, { ifAvailable: true }, async (libre) => { if (libre) await d.removeEntry(n).catch(() => {}); });
    }
  } catch { /* pas de stockage : rien à effacer */ }
}
