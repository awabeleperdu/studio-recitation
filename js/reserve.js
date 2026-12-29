// Range les vidéos et photos importées sur l'appareil : un montage se retrouve après la fermeture de l'appli.
const ouvrir = () => new Promise((ok, non) => {
  const o = indexedDB.open('studio-recitation-fonds', 1);
  o.onupgradeneeded = () => o.result.createObjectStore('fonds'); o.onsuccess = () => ok(o.result); o.onerror = () => non(o.error);
});
async function agir(mode, f) {
  const b = await ouvrir();
  try { return await new Promise((ok, non) => { const t = b.transaction('fonds', mode), r = f(t.objectStore('fonds')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => non(t.error); }); }
  finally { b.close(); }
}
export const mettre = (cle, blob) => agir('readwrite', (s) => s.put(blob, cle));
export const prendre = (cle) => agir('readonly', (s) => s.get(cle));
// Ne garde que les fonds encore utilisés par un montage.
export async function trier(utiles) {
  const cles = await agir('readonly', (s) => s.getAllKeys()), vieux = cles.filter((c) => !utiles.has(c));
  if (vieux.length) await agir('readwrite', (s) => { vieux.forEach((c) => s.delete(c)); });
}
