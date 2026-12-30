// Dialogue avec Zernio (zernio.com, API v2), directement depuis la page. La clé de la personne reste dans son navigateur.
import { LOCALE } from './langue.js?v=61';
import { avecDroits, droitsDans } from './droits.js?v=61';
const API = 'https://api.zernio.com/v2';
export const RESEAUX = { tiktok: { nom: 'TikTok', max: 600 }, youtube: { nom: 'YouTube', max: 900 } };
// Règle de YouTube (support.google.com/youtube/answer/15424877) : un Short de plus d'une minute avec une réclamation de droits est bloqué partout.
// Au-delà d'une minute, YouTube bloque partout un Short dont la récitation est réclamée (support.google.com/youtube/answer/15424877). Sous une minute, non.
export const BLOQUE = 'Au-dessus d’une minute, YouTube bloque un Short dès que la récitation est réclamée.';
export const risqueShort = (duree) => duree > 60 && duree <= 180, ytCourt = () => reglages().ytCourt !== false; // réglage : garder YouTube pour les vidéos d'une minute au plus
export const limiteCourte = () => (ytCourt() && reglages().yt !== false ? 59 : Infinity); // une seconde de marge. yt : une chaîne YouTube est reliée (inconnu tant qu'on n'a pas lu les comptes)
export const MAX_LEGENDE = 2200, GRATUITS = 2;
export const attendre = (ms, signal) => new Promise((ok, non) => { const t = setTimeout(ok, ms); signal?.addEventListener('abort', () => { clearTimeout(t); non(signal.reason); }, { once: true }); });

// Réglages d'envoi gardés sur l'appareil : clé, comptes choisis, commentaires… (l'entrée s'appelle « tiktok » depuis la première version)
let memoire = (() => { try { return JSON.parse(localStorage.getItem('tiktok')) ?? {}; } catch { return {}; } })();
export const reglages = () => memoire;
export function retenir(x) { memoire = { ...memoire, ...x }; try { localStorage.setItem('tiktok', JSON.stringify(memoire)); } catch { /* stockage indisponible */ } dispatchEvent(new Event('garde')); }

const RELIER = 'Le compte demande à être relié de nouveau.';
export const CAUSES = {
  invalid_credentials: 'Cette clé n’est pas reconnue. Copie-la en entier, ou crées-en une nouvelle.',
  insufficient_permissions: 'Cette clé n’a pas le droit de publier. Crée une clé avec tous les droits (« Read and write »).',
  account_read_only: 'Ce compte a été relié en lecture seule. Relie-le de nouveau en acceptant tout.',
  reconnect_required: RELIER, account_disconnected: RELIER,
  account_restricted: 'Les derniers envois ont échoué à cause du compte lui-même. Ouvre TikTok ou YouTube pour voir s’il y a un avertissement.',
  media_empty_or_corrupt: 'Le fichier est arrivé abîmé. Réessaie.',
  feature_not_available: 'Ton offre Zernio ne donne pas accès aux statistiques. Elles sont comprises dans l’offre gratuite actuelle, regarde sur leur site.',
  post_not_found: 'Cette publication n’existe plus chez Zernio.',
};
export class Refus extends Error { constructor(message, { code = '', status = 0 } = {}) { super(message); Object.assign(this, { code, status }); } }

export async function api(chemin, { corps, methode, idem, signal, cle = memoire.cle } = {}) {
  let r;
  try {
    r = await fetch(API + chemin, { method: methode ?? (corps === undefined ? 'GET' : 'POST'), signal, referrerPolicy: 'no-referrer', cache: 'no-store',
      headers: { Authorization: `Bearer ${cle}`, ...(corps !== undefined && { 'Content-Type': 'application/json' }), ...(idem && { 'Idempotency-Key': idem }) }, body: corps === undefined ? undefined : JSON.stringify(corps) });
  } catch (e) { if (signal?.aborted) throw signal.reason; throw new Refus('Zernio ne répond pas. Vérifie ta connexion, ou coupe ton bloqueur de publicités pour ce site.', { code: 'reseau' }); }
  const d = await r.json().catch(() => null);
  if (r.ok) return d;
  const e = d?.error ?? {}, code = e.code ?? '';
  if (r.status === 429) throw new Refus(`Trop de demandes d’un coup. Réessaie dans ${Math.max(1, +r.headers.get('Retry-After') || 60)} secondes.`, { code, status: 429 });
  if (r.status === 402 && code !== 'feature_not_available') throw new Refus(`Zernio demande un moyen de paiement (${e.message || 'réponse 402'}). L’offre gratuite couvre ${GRATUITS} comptes reliés : vérifie que tu n’en as pas plus avant de donner une carte.`, { code, status: 402 });
  throw new Refus(CAUSES[code] ?? `Zernio a refusé : ${e.message || 'aucune explication'} (réponse ${r.status}${code ? `, ${code}` : ''}).`, { code, status: r.status });
}

// Envoi du fichier avec sa progression. « parti » dit si au moins un octet est passé : sinon, c'est le navigateur qui a bloqué l'envoi.
const deposer = (url, fichier, progres, signal) => new Promise((ok, non) => {
  const x = new XMLHttpRequest(); let parti = false;
  x.open('PUT', url); x.setRequestHeader('Content-Type', 'video/mp4');
  x.upload.onprogress = (e) => { if (e.loaded) parti = true; if (e.lengthComputable) progres?.(e.loaded / e.total); };
  x.onload = () => (x.status >= 200 && x.status < 300 ? ok() : non(new Refus(`L’envoi de la vidéo a été refusé (réponse ${x.status}).`, { code: 'depot', status: x.status })));
  x.onerror = () => non(parti || !navigator.onLine ? new Refus('L’envoi s’est coupé. Vérifie ta connexion et réessaie.', { code: 'coupure' }) : new Refus('Ton navigateur bloque l’envoi direct de la vidéo.', { code: 'bloque' }));
  signal?.addEventListener('abort', () => { x.abort(); non(signal.reason); }, { once: true });
  x.send(fichier);
});
export async function televerser(fichier, { signal, progres, recue } = {}) {
  const u = await api('/media/uploads', { corps: { filename: fichier.name, contentType: 'video/mp4', size: fichier.size }, idem: crypto.randomUUID(), signal });
  await deposer(u.uploadUrl, fichier, progres, signal); recue?.();
  for (let i = 0; ; i++) { try { return (await api(`/media/uploads/${encodeURIComponent(u.id)}/complete`, { corps: {}, signal })).url; } catch (e) { if (e.status !== 404 || i > 4) throw e; await attendre(1500, signal); } }
}

// Comptes reliés que l'appli sait utiliser, et nombre total (l'offre gratuite s'arrête à deux).
export async function comptesRelies(cle) {
  const { data = [] } = await api('/accounts?limit=100', { cle });
  const tt = data.find((c) => c.platform === 'tiktok')?.username; if (tt && !cle && tt !== reglages().pseudo) retenir({ pseudo: tt }); // affiché dans la vue TikTok
  return { comptes: data.filter((c) => RESEAUX[c.platform]).sort((a, b) => a.platform.localeCompare(b.platform)), total: data.length };
}
export const nomCompte = (c) => c.username || c.displayName || 'ton compte';

// droits : ligne des ayants droit, ajoutée au texte de YouTube seulement (customContent remplace content pour ce compte).
/** comptes choisis, permis = { comment, duet, stitch }, date = Date ou null pour publier tout de suite */
// couverture : instant (ms) de l'image de couverture sur TikTok ; par défaut Zernio prend 1 s, ce serait l'écran d'avertissement.
export const corpsPost = ({ texte, media, comptes, permis = {}, brouillon = false, titre = '', date = null, couverture = null, droits = '' }) => ({
  content: texte, mediaItems: [{ type: 'video', url: media }],
  ...(date ? { scheduledFor: date.toISOString(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } : { publishNow: true }),
  platforms: comptes.map((c) => ({ platform: c.platform, accountId: c.id, ...(c.platform === 'youtube' && droits ? { customContent: avecDroits(texte, droits) } : {}), platformOptions: c.platform === 'youtube'
    ? { title: [...titre].slice(0, 100).join('').replace(/[<>]/g, '').trim() || 'Récitation du Coran', visibility: 'public', madeForKids: false }
    : { ...(brouillon ? { draft: true } : { privacyLevel: 'PUBLIC_TO_EVERYONE', allowComment: !!permis.comment, allowDuet: !!permis.duet, allowStitch: !!permis.stitch, ...(couverture ? { videoCoverTimestampMs: couverture } : {}) }), contentPreviewConfirmed: true, expressConsentGiven: true } })),
});
// Légende corrigée dans le programme : le texte propre à YouTube doit suivre. Zernio ne dit pas si une liste partielle retire les autres comptes : on renvoie donc chaque compte en entier.
const OPTIONS = { youtube: ['title', 'visibility', 'madeForKids'], tiktok: ['draft', 'privacyLevel', 'allowComment', 'allowDuet', 'allowStitch', 'videoCoverTimestampMs'] };
export function comptesCorriges(p, texte) {
  const l = p.platforms ?? []; if (texte === (p.content ?? '') || !l.some((j) => j.platform === 'youtube' && j.customContent)) return {};
  return { platforms: l.map((j) => ({ platform: j.platform, accountId: j.accountId, ...(j.customContent ? { customContent: avecDroits(texte, droitsDans(j.customContent)) } : {}),
    platformOptions: { ...Object.fromEntries((OPTIONS[j.platform] ?? []).filter((k) => j.platformOptions?.[k] != null).map((k) => [k, j.platformOptions[k]])), ...(j.platform === 'tiktok' ? { contentPreviewConfirmed: true, expressConsentGiven: true } : {}) } })) };
}
// YouTube : Zernio donne un lien « watch » (lecteur classique). L'adresse « shorts » ouvre le lecteur Shorts, et YouTube la renvoie lui-même vers « watch » si la vidéo n'en est pas un.
export function lienDe(j) {
  const u = j?.platformPostUrl ?? ''; if (!/^https:\/\/([a-z]+\.)?(tiktok\.com|youtube\.com|youtu\.be)\//.test(u)) return null;
  const id = /[?&]v=([\w-]{11})/.exec(u)?.[1] ?? /youtu\.be\/([\w-]{11})/.exec(u)?.[1];
  return id ? `https://www.youtube.com/shorts/${id}` : u;
}
export const quand = (d) => { const x = new Date(d), jours = Math.round((new Date(x.getFullYear(), x.getMonth(), x.getDate()) - new Date(new Date().setHours(0, 0, 0, 0))) / 864e5), h = x.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); return `${jours === 0 ? 'aujourd’hui' : jours === 1 ? 'demain' : x.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })} à ${h}`; };
