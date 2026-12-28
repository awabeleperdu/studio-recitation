// Essai du relais avec un faux TikTok : node essai.mjs
import assert from 'node:assert/strict'; import relais from './src/index.js';
const M = new Map(), JETONS = { get: async (k, t) => { const v = M.get(k) ?? null; return v && t === 'json' ? JSON.parse(v) : v; }, put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); } };
const env = { JETONS, APPLI: 'https://awabeleperdu.github.io/studio-recitation/', TIKTOK_CLIENT_KEY: 'k', TIKTOK_CLIENT_SECRET: 'SECRET' }, O = 'https://awabeleperdu.github.io', B = 'https://relais.x.workers.dev';
const T = { compte: 'moi', n: 0, listes: 0, valide: '', renouv: '', panne: '' };
globalThis.fetch = async (u, o) => {
  u = String(u); const j = (d, s = 200) => new Response(JSON.stringify(d), { status: s });
  if (u.includes('/oauth/token/')) { const p = o.body; assert.equal(p.get('client_secret'), 'SECRET'); if (p.get('grant_type') === 'refresh_token' && p.get('refresh_token') !== T.renouv) return j({ error: 'invalid_grant', error_description: 'Refresh token is invalid' }, 400); T.n++; T.valide = `a${T.n}`; T.renouv = `r${T.n}`; return j({ access_token: T.valide, refresh_token: T.renouv, expires_in: 7200, refresh_expires_in: 1e7, open_id: T.compte, scope: 'user.info.basic,video.list' }); }
  if (u.includes('/video/list/')) { T.listes++; if (T.panne) return j({ error: { code: T.panne, message: 'x' } }, 400); if (o.headers.Authorization !== `Bearer ${T.valide}`) return j({ error: { code: 'access_token_invalid' } }, 401); const c = JSON.parse(o.body).cursor; return j({ data: { videos: [{ id: c ? '2' : '7300000000000000001', view_count: 5, like_count: 1, comment_count: 0, share_count: 0 }], has_more: !c, cursor: 99 }, error: { code: 'ok' } }); }
  return j({});
};
const va = (c, o = {}) => relais.fetch(new Request(B + c, { redirect: 'manual', ...o }), env), n = 'a'.repeat(32);
const relier = async () => { const r = await va(`/connexion?n=${n}`), l = new URL(r.headers.get('Location')); assert.equal(l.searchParams.get('redirect_uri'), `${B}/retour`); assert.ok(!l.href.includes('SECRET')); return va(`/retour?code=c&state=${l.searchParams.get('state')}`, { headers: { Cookie: r.headers.get('Set-Cookie').split(';')[0] } }); };
const app = (cle, c = '/videos', o = {}) => va(c, { ...o, headers: { Origin: O, Authorization: `Bearer ${cle}` } });
assert.match(await (await va('/')).text(), /workers\.dev\/retour/);
assert.equal((await va('/connexion')).status, 400);
assert.equal((await va('/retour?code=c&state=faux')).status, 400);
let r = await relier(), l = r.headers.get('Location'), cle = /relais=([0-9a-f]{64})&n=a{32}$/.exec(l)[1]; assert.ok(l.startsWith(`${env.APPLI}#`));
assert.ok(![...M.values()].join().includes(cle)); // seule l'empreinte est gardée
r = await app(cle); assert.equal(r.status, 200); assert.equal(r.headers.get('Access-Control-Allow-Origin'), O); let d = await r.json(); assert.equal(d.videos.length, 2); assert.equal(d.videos[0].id, '7300000000000000001'); assert.ok(!JSON.stringify(d).includes('a1'));
await app(cle); assert.equal(T.listes, 2); // réponse gardée
assert.equal((await app('b'.repeat(64))).status, 401); assert.equal((await va('/videos', { headers: { Origin: 'https://pirate.fr', Authorization: `Bearer ${cle}` } })).status, 403); assert.equal((await va('/videos', { headers: { Authorization: `Bearer ${cle}` } })).status, 403);
M.delete('chiffres'); let j = JSON.parse(M.get('jetons')); M.set('jetons', JSON.stringify({ ...j, fin: 0 })); const deux = await Promise.all([app(cle), app(cle)]); assert.ok(deux.every((x) => x.status === 200)); assert.equal(T.n, 2); assert.equal(JSON.parse(M.get('jetons')).renouvellement, 'r2'); // un seul renouvellement, nouveau jeton gardé
M.delete('chiffres'); T.valide = 'autre'; r = await app(cle); assert.equal(r.status, 200); assert.equal(T.n, 3); // jeton refusé avant l'heure : renouvelé une fois
M.delete('chiffres'); T.panne = 'rate_limit_exceeded'; assert.equal((await app(cle)).status, 429); T.panne = 'scope_not_authorized'; r = await app(cle); assert.equal(r.status, 409); assert.equal((await r.json()).code, 'a_relier'); T.panne = '';
j = JSON.parse(M.get('jetons')); M.set('jetons', JSON.stringify({ ...j, fin: 0, renouvellement: 'vieux' })); assert.equal((await app(cle)).status, 409);
T.compte = 'voisin'; assert.equal((await relier()).status, 403); T.compte = 'moi'; assert.equal((await relier()).status, 302);
assert.equal((await app(cle, '/debrancher', { method: 'POST' })).status, 200); assert.equal(M.size, 0); assert.equal((await app(cle)).status, 401);
env.TIKTOK_CLIENT_SECRET = ''; assert.match(await (await va('/')).text(), /TIKTOK_CLIENT_SECRET/);
console.log('relais : tout passe');
