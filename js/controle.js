// Contrôle du placement des versets : le début de chaque verset est comparé à celui d'autres récitations du même passage.
// Un début est « ok » (confirmé) ou « flou » (à écouter). Il n'est jamais déplacé automatiquement : quand un récitateur répète un verset ou fait
// une longue pause, la comparaison peut se tromper alors que le minutage est bon.
// Résultats déjà connus : data/controle.json (fait d'avance pour les idées, cas douteux tranchés par reconnaissance vocale) et, sur l'appareil, l'entrée « calages » de localStorage.
import { charger, mono, calculer, sonReference } from './mots.js?v=22';

const ECART = 0.6; // secondes
// Secondes de voix entre deux instants : un écart qui tombe dans un silence ne gêne pas.
function voixEntre(son, a, b) {
  const env = []; for (let k = 0; k + 160 <= son.length; k += 160) { let s = 0; for (let i = k; i < k + 160; i++) s += son[i] * son[i]; env.push(Math.sqrt(s / 160)); }
  const seuil = [...env].sort((x, y) => x - y)[Math.floor(env.length * 0.95)] * 0.15; let n = 0;
  for (let k = Math.max(0, Math.round(Math.min(a, b) * 100)); k < Math.min(env.length, Math.round(Math.max(a, b) * 100)); k++) if (env[k] > seuil) n++;
  return n / 100;
}
/** portions : versets qui se suivent [{ s, v, t }] (t = début en secondes ; s = 1, v = 1 pour une basmala), fin : fin du dernier.
 *  lire(a, b) → son décodé { buf, debut } ; seulement : versets à contrôler. Rend { v, etat } pour chaque début, à partir de la deuxième portion. */
export async function controler({ portions, fin, lire, signal, progres, seulement = null }) {
  const res = [], sons = new Map(), file = portions.map((_, i) => i).filter((i) => i && (!seulement || seulement.includes(portions[i].v))), n = file.length; let fait = 0;
  const dossier = (d, r) => d.f[r[0]].u.split('/').slice(0, -1).join('/');
  const reference = (p, u) => { const c = `${p.s}:${p.v}:${u}`; if (!sons.has(c)) sons.set(c, charger(p.s).then((d) => { const r = d.v[p.v - 1].find((x) => dossier(d, x) === u); return r ? sonReference(d, r, signal) : null; })); return sons.get(c); };
  const un = async () => {
    while (file.length) {
      const i = file.shift(), x = portions[i - 1], y = portions[i], a = x.t, b = portions[i + 1]?.t ?? fin, m = y.t; signal?.throwIfAborted(); let etat = 'flou';
      if (b - a < 240 && b - a > 0.8) {
        const son = mono(await lire(a, b), a, b), d = await charger(y.s); let avis = 0, bons = 0;
        for (const u of new Set(d.v[y.v - 1].map((r) => dossier(d, r)))) {
          const [A, B] = await Promise.all([reference(x, u), reference(y, u)]); if (!A || !B) continue;
          const j = new Float32Array(A.length + B.length); j.set(A); j.set(B, A.length);
          const r = await calculer(j, son, [A.length / 16000]); if (!r) continue;
          avis++; if (Math.abs(r.fins[0] - (m - a)) <= ECART || voixEntre(son, r.fins[0], m - a) <= 0.3) bons++;
          if ((avis === 1 && bons) || bons >= 2) { etat = 'ok'; break; }
        }
      }
      res[i] = { v: y.v, etat }; progres?.(++fait, n);
    }
  };
  await Promise.all([un(), un(), un()]); return res.filter(Boolean);
}

// ───────── Résultats connus ─────────
let fiches = null, garde = (() => { try { return JSON.parse(localStorage.getItem('calages')) ?? {}; } catch { return {}; } })();
// { voix: { sourate: { ok: [[de, a]…], flou: [versets] } } }
export const chargerFiches = () => (fiches ? Promise.resolve() : fetch('data/controle.json').then((r) => { if (!r.ok) throw new Error(`réponse ${r.status}`); return r.json(); }).then((d) => { fiches = d; }).catch(() => {})); // sans ce fichier, tout est simplement « pas encore vérifié »
/** Débuts à contrôler pour un passage : du premier verset à celui qui suit le dernier. */
const debuts = (de, a, total) => Array.from({ length: Math.min(a + 1, total) - de + 1 }, (_, i) => de + i);
/** { inconnus: [versets], flous: [versets], total } */
export function etatPassage(voix, s, de, a, total) {
  const f = fiches?.[voix]?.[s], g = garde[`${voix}/${s}`] ?? {}, l = debuts(de, a, total), etat = (v) => (f?.flou?.includes(v) ? 'flou' : f?.ok?.some(([x, y]) => v >= x && v <= y) ? 'ok' : g[v] ?? ''); // le contrôle fait d'avance, tranché à l'écoute, passe en premier
  return { total: l.length, inconnus: l.filter((v) => !etat(v)), flous: l.filter((v) => etat(v) === 'flou') };
}
export function retenirCalage(voix, s, res) {
  const c = `${voix}/${s}`, g = { ...garde[c] }; for (const r of res) g[r.v] = r.etat;
  delete garde[c]; garde = { ...garde, [c]: g }; const cles = Object.keys(garde); if (cles.length > 150) delete garde[cles[0]]; // les plus anciens partent
  try { localStorage.setItem('calages', JSON.stringify(garde)); } catch { /* stockage indisponible */ }
}
