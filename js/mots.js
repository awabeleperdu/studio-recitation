// Le mot récité s'allume : heure de chaque mot, pour n'importe quelle voix.
// data/mots/N.json : { f: [fichiers de référence { u, o, k, n, t? }], v: [ pour chaque verset, une à cinq voix de référence :
//   [fichier, début, fin, fin du mot 1, fin du mot 2…] ] } (centièmes de seconde ; seules les deux premières ont leurs mots).
import { Sourate } from './source.js?v=25';

const HZ = 16000, reperes = new Map(), fichiers = new Map();
export function charger(s) {
  if (!reperes.has(s)) reperes.set(s, fetch(`data/mots/${s}.json`).then((r) => { if (!r.ok) throw new Error(`réponse ${r.status}`); return r.json(); }).catch((e) => { reperes.delete(s); throw e; }));
  return reperes.get(s);
}
// Son mono à 16 kHz entre deux instants (s) d'un tampon à 48 kHz.
export function mono({ buf, debut }, a, b) {
  const k = buf.sampleRate / HZ, i0 = Math.max(0, Math.round((a - debut) * buf.sampleRate)), n = Math.max(1, Math.floor(Math.min(buf.length - i0, (b - a) * buf.sampleRate) / k)), res = new Float32Array(n), nb = buf.numberOfChannels;
  for (let c = 0; c < nb; c++) { const x = buf.getChannelData(c); for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < k; j++) s += x[i0 + i * k + j] || 0; res[i] += s / k / nb; } }
  return res;
}
let ouvrier = null, numero = 0; const attentes = new Map();
export function calculer(ref, voix, mots) {
  if (ouvrier === null) {
    try {
      ouvrier = new Worker(new URL('./aligner.js?v=25', import.meta.url), { type: 'module' });
      ouvrier.onmessage = ({ data: { n, r, erreur } }) => { const p = attentes.get(n); attentes.delete(n); if (erreur) p?.non(new Error(erreur)); else p?.ok(r); };
      ouvrier.onerror = (e) => { e.preventDefault?.(); ouvrier = false; for (const p of attentes.values()) p.secours(); attentes.clear(); };
    } catch { ouvrier = false; }
  }
  const ici = () => import('./aligner.js?v=25').then((m) => m.reporter(ref, voix, mots)); // navigateur sans « Worker » de type module
  if (!ouvrier) return ici();
  return new Promise((ok, non) => { const n = ++numero; attentes.set(n, { ok, non, secours: () => ici().then(ok, non) }); ouvrier.postMessage({ n, ref, voix, mots }); });
}

/** Son (mono, 16 kHz) d'un verset chez une voix de référence. */
export async function sonReference(d, r, signal) {
  const f = d.f[r[0]]; if (!fichiers.has(f.u)) { fichiers.set(f.u, new Sourate({ ...f, b: -1, v: [0], f: 0 })); if (fichiers.size > 8) fichiers.delete(fichiers.keys().next().value); }
  const [a, b] = [r[1] / 100, r[2] / 100]; return mono(await fichiers.get(f.u).decoder(a, b, signal), a, b);
}

/** Début de chaque verset (à partir du deuxième) dans un enregistrement entier (son mono 16 kHz). versets : [{ s, v }].
 *  Deux voix de référence donnent leur avis : un instant n'est rendu que si elles sont d'accord, sinon null à cette place. */
export async function situerVersets(son, versets, signal) {
  const avis = async (rang) => {
    const refs = await Promise.all(versets.map(async ({ s, v }) => { const d = await charger(s), l = d.v[v - 1], r = l[rang] ?? l[0]; return r ? sonReference(d, r, signal) : null; })); if (refs.some((r) => !r)) return null;
    const j = new Float32Array(refs.reduce((n, r) => n + r.length, 0)), fins = []; let n = 0; for (const r of refs) { j.set(r, n); n += r.length; fins.push(n / HZ); }
    return (await calculer(j, son, fins.slice(0, -1)))?.fins ?? null;
  };
  const [p, q] = await Promise.all([avis(0), avis(1)]); return p && q ? p.map((t, i) => (Math.abs(t - q[i]) < 1 ? (t + q[i]) / 2 : null)) : null;
}

// Sous ce taux d'accord entre deux références, le suivi d'un verset est jugé douteux et n'est pas affiché.
export const ACCORD_MINI = 0.7;
/** Fin de chaque mot du verset (secondes, comptées depuis a) avec « taux » (0 à 1) ; null si le verset n'a pas de repère. s = 1 et v = 1 pour une basmala.
 *  Deux voix de référence donnent chacune leur avis : quand elles tombent d'accord, le mot est juste dans 97 % des cas ; sinon c'est une fois sur deux. */
export async function motsRecites({ son, a, b, s, v, nb, signal }) {
  try {
    const d = await charger(s), avis = d.v[v - 1].filter((r) => r.length - 3 === nb).slice(0, 2); if (avis.length < 2) return null;
    if (nb === 1) return Object.assign([b - a], { taux: 1 });
    const voix = mono(son, a, b), [p, q] = await Promise.all(avis.map(async (r) => calculer(await sonReference(d, r, signal), voix, r.slice(3).map((x) => x / 100)))); if (!p || !q) return null;
    const proche = p.fins.map((t, i) => Math.abs(t - q.fins[i]) < 0.4), taux = proche.slice(0, -1).filter(Boolean).length / (nb - 1);
    let avant = 0; const fins = p.fins.map((t, i) => (avant = Math.max(avant + 0.02, Math.min(proche[i] ? (t + q.fins[i]) / 2 : t, b - a)))); fins[nb - 1] = Math.max(fins[nb - 1], b - a);
    return Object.assign(fins, { taux });
  } catch (e) { if (signal?.aborted) throw signal.reason; throw new Error(`Les mots n’ont pas pu être suivis (${e.message}). Réessaie, ou choisis « Non » pour « Mot récité » dans Texte.`); }
}
