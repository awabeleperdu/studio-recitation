// Vues d'une journée, vidéo par vidéo. Zernio garde chaque relevé avec son heure (« samples ») : on lit ce qu'avait chaque vidéo
// à minuit, et la différence donne ce qu'elle a gagné. Entre deux relevés, on compte une progression régulière.
import { api } from './zernio.js?v=61';
import { cleVideo } from './neuves.js?v=61';
const HEURE = 36e5, JOUR = 24 * HEURE, CHIFFRES = ['views', 'likes', 'comments', 'shares'], TROU = 30 * HEURE, FLOU = 6 * HEURE, FRAIS = 6e5;
export const MAX_VIDEOS = 200, RECUL = 30;
const jourUtc = (t) => new Date(t).toISOString().slice(0, 10), nul = { views: 0, likes: 0, comments: 0, shares: 0 };
/** Minuit, « n » jours en arrière, à l'heure du téléphone. */
export const minuit = (n = 0) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return +d; };

let cache = { de: Infinity, le: 0, qui: '', m: new Map() };
const ident = (p) => p.externalPostId ?? (p.postId && !p.postId.startsWith('paire/') ? p.postId : null);
/** Rend Map(relevé Zernio de la vidéo → [{ t, views, likes, comments, shares }]), depuis « de ». 10 vidéos par demande. */
export async function lireReleves(posts, de, force) {
  const ids = [...new Set(posts.filter((p) => p.externalPostId).sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? '')).slice(0, MAX_VIDEOS).map(ident))], qui = ids.join();
  if (!force && cache.qui === qui && cache.de <= de && Date.now() - cache.le < FRAIS) return cache.m;
  const m = new Map(), lots = []; for (let k = 0; k < ids.length; k += 10) lots.push(ids.slice(k, k + 10));
  const un = async () => { for (let lot; (lot = lots.shift());) for (const r of (await api(`/metrics/posts?postId=${lot.map(encodeURIComponent).join(',')}&include=samples&metrics=views,likes,comments,shares&fromDate=${jourUtc(de)}&toDate=${jourUtc(Date.now())}&limit=100`)).data ?? []) if (r.externalPostId) m.set(r.externalPostId, (r.samples ?? []).map((x) => ({ ...x, t: +new Date(x.syncedAt) }))); };
  await Promise.all([un(), un(), un()]); cache = { de, le: Date.now(), qui, m }; return m;
}
/** Les points connus d'une vidéo : sa publication (zéro), les relevés, et le chiffre affiché en ce moment. */
export function points(p, releves, vif) {
  const pub = +new Date(p.publishedAt), l = (releves ?? []).filter((x) => x.t > pub).sort((a, b) => a.t - b.t), fin = l.at(-1);
  if (typeof p.metrics?.views === 'number') { const t = vif ? Date.now() : +new Date(p.lastSyncedAt ?? Date.now()); if (!fin || t > fin.t) l.push({ t, ...Object.fromEntries(CHIFFRES.map((k) => [k, Math.max(p.metrics[k] ?? 0, fin?.[k] ?? 0)])) }); }
  return l.length ? [{ t: pub, ...nul }, ...l] : [];
}
/** Chiffres à l'instant « t ». null : aucun relevé assez proche pour le dire. */
export function valeurA(l, t) {
  if (!l.length) return null; if (t <= l[0].t) return { ...nul }; const i = l.findIndex((x) => x.t >= t); if (i < 0) return l.at(-1);
  const a = l[i - 1], b = l[i], trou = b.t - a.t; if (trou > TROU && b.views !== a.views) return null;
  const q = (t - a.t) / (trou || 1); return { ...Object.fromEntries(CHIFFRES.map((k) => [k, Math.round((a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * q)])), flou: trou > FLOU && b.views !== a.views };
}
const moins = (a, b) => Object.fromEntries(CHIFFRES.map((k) => [k, (a[k] ?? 0) - (b[k] ?? 0)]));
const plus = (a, b) => Object.fromEntries(CHIFFRES.map((k) => [k, a[k] + b[k]]));

/** Bilan du jour « n » (0 = aujourd'hui) : { total, veille, lignes, inconnues, flou }. La veille s'arrête à la même heure si le jour n'est pas fini. */
export function bilanDuJour(posts, releves, n, vif) {
  const de = minuit(n), a = Math.min(minuit(n - 1), Date.now()), dv = minuit(n + 1), av = Math.min(dv + (a - de), de), m = new Map(); let total = { ...nul }, veille = { ...nul }, inconnues = 0, flou = false, veilleSure = true;
  for (const p of posts) {
    const pub = +new Date(p.publishedAt); if (!p.publishedAt || pub >= a) continue;
    const l = points(p, releves.get(p.externalPostId), vif(p)), x = valeurA(l, de), y = valeurA(l, a); if (!x || !y) { inconnues++; continue; }
    const g = moins(y, x), hx = valeurA(l, dv), hy = valeurA(l, av), h = hx && hy ? moins(hy, hx) : null; flou ||= !!x.flou; if (!h) veilleSure = false;
    total = plus(total, g); if (h) veille = plus(veille, h);
    const cle = cleVideo(p), v = m.get(cle) ?? { cle, ps: [], gain: { ...nul }, avant: 0, apres: 0, veille: 0, nouvelle: false };
    v.ps.push({ p, gain: g }); v.gain = plus(v.gain, g); v.avant += x.views; v.apres += y.views; v.veille = h && v.veille !== null ? v.veille + h.views : null; v.nouvelle ||= pub >= de; m.set(cle, v);
  }
  const lignes = [...m.values()].sort((a, b) => b.gain.views - a.gain.views || b.gain.likes - a.gain.likes);
  return { total, veille: veilleSure ? veille : null, lignes: lignes.filter((v) => v.gain.views || v.gain.likes || v.gain.comments || v.nouvelle), calmes: lignes.filter((v) => !(v.gain.views || v.gain.likes || v.gain.comments || v.nouvelle)).length, inconnues, flou };
}

/** Vues gagnées chaque jour : [aujourd'hui, hier, …], sur « nb » jours. Même calcul que bilanDuJour, donc même chiffre dans la courbe et dans la journée. */
export function vuesParJour(posts, releves, nb, vif) {
  const T = [Date.now(), ...Array.from({ length: nb }, (_, n) => minuit(n))], v = Array(nb).fill(0);
  for (const p of posts) { if (!p.publishedAt) continue; const pub = +new Date(p.publishedAt), l = points(p, releves.get(p.externalPostId), vif(p)), x = T.map((t) => valeurA(l, t)); for (let n = 0; n < nb; n++) if (pub < T[n] && x[n] && x[n + 1]) v[n] += x[n].views - x[n + 1].views; }
  return v;
}
