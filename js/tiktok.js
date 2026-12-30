// Chiffres TikTok en direct, par le relais personnel (dossier relais/). Le secret TikTok reste dans le relais ; l'appli n'a qu'une clé de lecture (réglage « relais »).
import { lienDe, reglages, Refus, retenir } from './zernio.js?v=59';
const ATTENTE = 'relais-attente';
export const idTiktok = (p) => (p.platform !== 'tiktok' ? null : /\/(?:video|photo)\/(\d+)/.exec(lienDe(p) ?? '')?.[1] ?? (/^\d{15,}$/.test(p.platformPostId ?? '') ? p.platformPostId : null));

async function demander(chemin, { url, cle }, methode = 'GET') {
  let r; try { r = await fetch(url + chemin, { method: methode, headers: { Authorization: `Bearer ${cle}` }, cache: 'no-store', referrerPolicy: 'no-referrer' }); } catch { throw new Refus('Le relais ne répond pas. Vérifie ta connexion et l’adresse du relais.', { code: 'reseau' }); }
  const d = await r.json().catch(() => null); if (r.ok && d) return d;
  throw new Refus(d?.message ?? `Le relais a refusé (réponse ${r.status}).`, { code: d?.code ?? '', status: r.status });
}
/** Rend { le, valeurs: Map(identifiant → { views, likes, comments, shares, duree }) }. */
export async function lireTiktok(relais) {
  const d = await demander('/videos', relais), n = (x) => (typeof x === 'number' ? x : null);
  return { le: d.le, videos: d.videos.filter((v) => v.date).map((v) => ({ id: v.id, date: new Date(v.date * 1e3).toISOString(), titre: v.titre ?? '', vignette: v.image, lien: v.lien || `https://www.tiktok.com/@_/video/${v.id}` })), valeurs: new Map(d.videos.map((v) => [v.id, { views: n(v.vues), likes: n(v.aime), comments: n(v.commentaires), shares: n(v.partages), duree: n(v.duree) }])) };
}
export function adresseRelais(t) { try { const u = new URL(/^https?:/i.test(t.trim()) ? t.trim() : `https://${t.trim()}`); return u.protocol === 'https:' && u.hostname.includes('.') ? u.origin : ''; } catch { return ''; } }
// Connexion : la page s'en va chez TikTok et revient avec une clé après le #. « n » prouve que c'est bien cette appli qui l'a demandée.
export async function connecter(url) {
  let r; try { r = await fetch(`${url}/videos`, { headers: { Authorization: 'Bearer x' }, cache: 'no-store' }); } catch { r = null; }
  if (r?.status !== 401) throw new Refus('Cette adresse n’est pas celle du relais, ou il n’est pas encore installé. Ouvre-la dans ton navigateur : elle doit dire « Le relais marche ».', { code: 'adresse' });
  const n = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join('');
  localStorage.setItem(ATTENTE, JSON.stringify({ url, n })); location.href = `${url}/connexion?n=${n}`;
}
/** À l'ouverture : range la clé rapportée par le relais. Rend un message d'erreur, ou ''. */
export function recevoir() {
  if (!location.hash.startsWith('#/stats?')) return '';
  const p = new URLSearchParams(location.hash.slice(8)), cle = p.get('relais'); let a = null; try { a = JSON.parse(localStorage.getItem(ATTENTE)); localStorage.removeItem(ATTENTE); } catch { /* stockage indisponible */ }
  history.replaceState(null, '', `${location.pathname}#/stats`); if (!cle) return '';
  if (!a || a.n !== p.get('n') || !/^[0-9a-f]{64}$/.test(cle)) return 'TikTok est relié au relais, mais le retour s’est fait dans un autre navigateur. Recommence depuis cette appli.';
  retenir({ relais: { url: a.url, cle } }); return '';
}
export async function debrancher() { const r = reglages().relais; await demander('/debrancher', r, 'POST'); retenir({ relais: null }); }
