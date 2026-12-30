// Les relevés de Zernio arrivent avec des heures de retard. La liste des vidéos se complète donc avec trois sources immédiates :
// les envois de Zernio (« published »), la liste de la chaîne YouTube et celle du compte TikTok.
import { idYoutube } from './youtube.js?v=60';
import { idTiktok } from './tiktok.js?v=60';
const MINUTE = 6e4, idDe = (p) => (p.platform === 'youtube' ? idYoutube(p) : idTiktok(p));
const debut = (t) => (t ?? '').normalize('NFKC').split('\n')[0].toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().slice(0, 28);
const memeTitre = (a, b) => { const [x, y] = [debut(a), debut(b)].sort((m, n) => m.length - n.length); return x.length > 7 && y.startsWith(x); }; // les réseaux coupent les titres différemment
const ecart = (a, b) => Math.abs(new Date(a) - new Date(b));

/** posts : lignes de Zernio. envois : publications Zernio. listes : { youtube, tiktok } = [{ id, date, titre, vignette, lien }]. depuis : date la plus ancienne gardée. */
export function completer(posts, envois, listes, comptes, depuis = 0) {
  const l = posts.map((p) => ({ ...p, metrics: { ...p.metrics } })), garde = (d) => +new Date(d) >= depuis;
  const compte = (r) => comptes.find((c) => c.platform === r)?.id ?? null, vide = (x) => ({ externalPostId: null, platformPostId: null, platformPostUrl: '', metrics: {}, syncStatus: 'pending', lastSyncedAt: null, ...x });
  const libre = (postId, r) => !l.some((p) => p.postId === postId && p.platform === r);
  // Les envois ne servent qu'aux tout derniers jours : une vidéo supprimée depuis ne doit pas revenir.
  for (const e of envois) for (const j of e.platforms ?? []) {
    const date = j.publishedAt ?? e.publishedAt ?? e.scheduledFor ?? e.createdAt; if (j.status !== 'published' || !date || !garde(date) || Date.now() - new Date(date) > 3 * 864e5 || !libre(e.id, j.platform)) continue;
    const p = vide({ postId: e.id, platform: j.platform, accountId: j.accountId ?? compte(j.platform), platformPostUrl: j.platformPostUrl ?? '', platformPostId: j.platformPostId ?? null, publishedAt: date, post: { content: e.content || e.title || '' } });
    const meme = (q) => q.platform === p.platform && (idDe(p) && idDe(q) ? idDe(q) === idDe(p) : !q.postId && ecart(q.publishedAt, date) < 20 * MINUTE && memeTitre(q.post?.content, p.post.content));
    if (!l.some(meme)) l.push(p);
  }
  for (const [r, videos] of Object.entries(listes)) for (const v of videos ?? []) {
    if (!v.date || !garde(v.date)) continue;
    const deja = l.find((p) => p.platform === r && idDe(p) === v.id); if (deja) { completerPost(deja, v); continue; }
    // Déjà là sans son adresse (TikTok ne la donne pas tout de suite) : même réseau, même moment.
    const sans = l.filter((p) => p.platform === r && !idDe(p) && p.publishedAt).sort((a, b) => ecart(a.publishedAt, v.date) - ecart(b.publishedAt, v.date)).find((p) => ecart(p.publishedAt, v.date) < 20 * MINUTE || (memeTitre(p.post?.content, v.titre) && ecart(p.publishedAt, v.date) < 180 * MINUTE));
    if (sans) { sans.platformPostId = v.id; sans.platformPostUrl ||= v.lien; if (!idDe(sans)) sans.platformPostUrl = v.lien; completerPost(sans, v); continue; }
    // Vraiment nouvelle : sur la même ligne que sa jumelle de l'autre réseau, si on la reconnaît.
    const jumelle = l.filter((p) => p.platform !== r && (!p.postId || libre(p.postId, r)) && memeTitre(p.post?.content, v.titre) && ecart(p.publishedAt, v.date) < 180 * MINUTE).sort((a, b) => ecart(a.publishedAt, v.date) - ecart(b.publishedAt, v.date))[0];
    if (jumelle) jumelle.postId ??= `paire/${v.id}`;
    l.push(vide({ postId: jumelle?.postId ?? null, platform: r, accountId: compte(r), platformPostId: v.id, platformPostUrl: v.lien, publishedAt: v.date, post: { content: v.titre ?? '', thumbnailUrl: v.vignette } }));
  }
  return l;
}
function completerPost(p, v) { if (v.vignette && !p.post?.thumbnailUrl) p.post = { ...p.post, content: p.post?.content || v.titre, thumbnailUrl: v.vignette }; }
export const cleVideo = (p) => p.postId ?? `${p.platform}/${p.externalPostId ?? p.platformPostId}`;
