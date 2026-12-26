// Le mot récité s'allume : heure de chaque mot, pour n'importe quelle voix.
// data/mots/N.json : { f: [fichiers de référence { u, o, k, n, t? }], v: [[fichier, début, fin, fin du mot 1, fin du mot 2…]] } (centièmes de seconde).
import { Sourate } from './source.js?v=18';

const HZ = 16000, reperes = new Map(), fichiers = new Map();
function charger(s) {
  if (!reperes.has(s)) reperes.set(s, fetch(`data/mots/${s}.json`).then((r) => { if (!r.ok) throw new Error(`réponse ${r.status}`); return r.json(); }).catch((e) => { reperes.delete(s); throw e; }));
  return reperes.get(s);
}
// Son mono à 16 kHz entre deux instants (s) d'un tampon à 48 kHz.
function mono({ buf, debut }, a, b) {
  const k = buf.sampleRate / HZ, i0 = Math.max(0, Math.round((a - debut) * buf.sampleRate)), n = Math.max(1, Math.floor(Math.min(buf.length - i0, (b - a) * buf.sampleRate) / k)), res = new Float32Array(n), nb = buf.numberOfChannels;
  for (let c = 0; c < nb; c++) { const x = buf.getChannelData(c); for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < k; j++) s += x[i0 + i * k + j] || 0; res[i] += s / k / nb; } }
  return res;
}
let ouvrier = null, numero = 0; const attentes = new Map();
function calculer(ref, voix, mots) {
  if (ouvrier === null) {
    try {
      ouvrier = new Worker(new URL('./aligner.js?v=18', import.meta.url), { type: 'module' });
      ouvrier.onmessage = ({ data: { n, r, erreur } }) => { const p = attentes.get(n); attentes.delete(n); if (erreur) p?.non(new Error(erreur)); else p?.ok(r); };
      ouvrier.onerror = (e) => { e.preventDefault?.(); ouvrier = false; for (const p of attentes.values()) p.secours(); attentes.clear(); };
    } catch { ouvrier = false; }
  }
  const ici = () => import('./aligner.js?v=18').then((m) => m.reporter(ref, voix, mots)); // navigateur sans « Worker » de type module
  if (!ouvrier) return ici();
  return new Promise((ok, non) => { const n = ++numero; attentes.set(n, { ok, non, secours: () => ici().then(ok, non) }); ouvrier.postMessage({ n, ref, voix, mots }); });
}

/** Fin de chaque mot du verset (secondes, comptées depuis a), ou null si ce verset n'a pas de repère fiable. s = 1 et v = 1 pour une basmala. */
export async function motsRecites({ son, a, b, s, v, nb, signal }) {
  try {
    const d = await charger(s), r = d.v[v - 1]; if (!r || r.length - 3 !== nb) return null;
    if (nb === 1) return [b - a];
    const f = d.f[r[0]], cle = f.u; if (!fichiers.has(cle)) { fichiers.set(cle, new Sourate({ ...f, b: -1, v: [0], f: 0 })); if (fichiers.size > 4) fichiers.delete(fichiers.keys().next().value); }
    const [t0, t1] = [r[1] / 100, r[2] / 100], ref = await fichiers.get(cle).decoder(t0, t1, signal);
    const res = await calculer(mono(ref, t0, t1), mono(son, a, b), r.slice(3).map((x) => x / 100)); if (!res) return null;
    let avant = 0; const fins = res.fins.map((t) => (avant = Math.max(avant + 0.02, Math.min(t, b - a)))); fins[nb - 1] = Math.max(fins[nb - 1], b - a);
    return Object.assign(fins, { cout: res.cout });
  } catch (e) { if (signal?.aborted) throw signal.reason; throw new Error(`Les mots n’ont pas pu être suivis (${e.message}). Réessaie, ou choisis « Non » pour « Mot récité » dans Texte.`); }
}
