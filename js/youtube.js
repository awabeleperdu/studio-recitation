// Chiffres YouTube en direct (YouTube Data API v3), avec la clé de la personne : gratuite, facultative, gardée dans son navigateur (réglage « ytCle »).
import { lienDe, Refus } from './zernio.js?v=56';
const CAUSES = {
  API_KEY_INVALID: 'YouTube ne reconnaît pas cette clé. Copie-la en entier depuis Google Cloud.',
  API_KEY_HTTP_REFERRER_BLOCKED: 'Cette clé n’accepte pas ce site. Dans Google Cloud, ouvre la clé et autorise https://awabeleperdu.github.io/*',
  API_KEY_SERVICE_BLOCKED: 'Cette clé n’a pas le droit de lire YouTube. Dans Google Cloud, ouvre la clé et autorise « YouTube Data API v3 ».',
  SERVICE_DISABLED: 'YouTube Data API v3 n’est pas activée pour cette clé. Active-la dans Google Cloud, puis attends 5 minutes.',
  accessNotConfigured: 'YouTube Data API v3 n’est pas activée pour cette clé. Active-la dans Google Cloud, puis attends 5 minutes.',
  quotaExceeded: 'La clé YouTube a atteint sa limite du jour. Les chiffres en direct reviennent demain matin.',
};
export const idYoutube = (p) => (p.platform !== 'youtube' ? null : /^[\w-]{11}$/.test(p.platformPostId ?? '') ? p.platformPostId : /(?:\/shorts\/|[?&]v=|youtu\.be\/)([\w-]{11})/.exec(lienDe(p) ?? '')?.[1] ?? null);
const secondes = (t) => { const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(t ?? ''); return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : null; };
const compte = (x) => (x === undefined ? null : +x);

async function demander(chemin, cle) {
  let r; try { r = await fetch(`https://www.googleapis.com/youtube/v3/${chemin}`, { headers: { 'X-Goog-Api-Key': cle }, cache: 'no-store' }); } catch { throw new Refus('YouTube ne répond pas. Vérifie ta connexion.', { code: 'reseau' }); }
  const d = await r.json().catch(() => null); if (r.ok) return d;
  const e = d?.error ?? {}, code = [...(e.details ?? []).map((x) => x.reason), ...(e.errors ?? []).map((x) => x.reason)].find((x) => CAUSES[x]) ?? ''; throw new Refus(CAUSES[code] ?? `YouTube a refusé : ${e.message || 'aucune explication'} (réponse ${r.status}).`, { code, status: r.status });
}
/** Vidéos publiques de la chaîne, les plus récentes d'abord : [{ id, date, titre, vignette, lien }]. La chaîne se trouve par une de ses vidéos, sinon par son nom. */
export async function lireChaine({ video, nom, chaine }, cle, pages = 1) {
  chaine ||= video && (await demander(`videos?part=snippet&id=${video}`, cle)).items?.[0]?.snippet?.channelId;
  chaine ||= nom && (await demander(`channels?part=id&forHandle=${encodeURIComponent(`@${nom.replace(/^@/, '')}`)}`, cle)).items?.[0]?.id;
  if (!chaine) return { chaine: '', videos: [] }; const videos = []; let suite = '';
  for (let k = 0; k < pages; k++) {
    const d = await demander(`playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=UU${chaine.slice(2)}${suite}`, cle);
    for (const x of d.items ?? []) videos.push({ id: x.contentDetails.videoId, date: x.contentDetails.videoPublishedAt ?? x.snippet.publishedAt, titre: x.snippet.title, vignette: (x.snippet.thumbnails?.medium ?? x.snippet.thumbnails?.default)?.url, lien: `https://www.youtube.com/shorts/${x.contentDetails.videoId}` });
    if (!d.nextPageToken) break; suite = `&pageToken=${encodeURIComponent(d.nextPageToken)}`;
  }
  // Abonnés : un plus, la liste des vidéos ne doit pas en dépendre. YouTube arrondit au-dessus de 1 000.
  const s = (await demander(`channels?part=statistics&id=${chaine}`, cle).catch(() => null))?.items?.[0]?.statistics;
  return { chaine, videos, abonnes: s && !s.hiddenSubscriberCount ? compte(s.subscriberCount) : null };
}

/** Rend Map(identifiant → { views, likes, comments, duree }). 1 unité de quota pour 50 vidéos, sur 10 000 par jour. */
export async function lireYoutube(ids, cle) {
  const res = new Map();
  for (let k = 0; k < ids.length; k += 50) {
    const d = await demander(`videos?part=statistics,contentDetails&maxResults=50&id=${ids.slice(k, k + 50).join(',')}`, cle);
    for (const v of d?.items ?? []) res.set(v.id, { views: compte(v.statistics?.viewCount), likes: compte(v.statistics?.likeCount), comments: compte(v.statistics?.commentCount), duree: secondes(v.contentDetails?.duration) });
  }
  return res;
}
