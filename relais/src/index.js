// Relais TikTok : garde le secret et les jetons, et donne à l'appli les chiffres des vidéos publiques du compte relié.
// Un seul compte TikTok : le premier qui se connecte. Seules les demandes venant de l'appli, avec la clé reçue à la connexion, ont une réponse.
const AUTORISER = 'https://www.tiktok.com/v2/auth/authorize/', API = 'https://open.tiktokapis.com/v2/';
const DROITS = ['user.info.basic', 'video.list'], CHAMPS = 'id,create_time,duration,title,cover_image_url,share_url,view_count,like_count,comment_count,share_count';
const FRAIS = 100e3, PAGES = 10, CLES = 6; // chiffres gardés 100 s (l'offre gratuite permet 1 000 écritures par jour) ; 200 vidéos ; 6 appareils

class Souci extends Error { constructor(code, message, status = 502) { super(message); this.code = code; this.status = status; } }
const hasard = (n = 32) => [...crypto.getRandomValues(new Uint8Array(n))].map((x) => x.toString(16).padStart(2, '0')).join('');
const empreinte = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((x) => x.toString(16).padStart(2, '0')).join('');
const propre = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const lire = (env, cle) => env.JETONS.get(cle, 'json');
const ecrire = (env, cle, v) => env.JETONS.put(cle, JSON.stringify(v));

function page(titre, texte, { lien, status = 200, entetes = {} } = {}) {
  return new Response(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>${propre(titre)}</title><style>body{font:17px/1.5 system-ui;background:#0b1736;color:#f6f2e8;margin:0;padding:2.5rem 1.4rem;max-width:34rem}a{display:block;margin-top:1.4rem;padding:.9rem;border-radius:14px;background:#e3bd6d;color:#141d33;text-align:center;text-decoration:none;font-weight:600}code{word-break:break-all}</style><h1>${propre(titre)}</h1>${texte.map((t) => `<p>${propre(t)}</p>`).join('')}${lien ? `<a href="${propre(lien[1])}">${propre(lien[0])}</a>` : ''}</html>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'", 'X-Frame-Options': 'DENY', ...entetes } });
}

async function demanderJeton(env, champs) {
  let r; try { r = await fetch(`${API}oauth/token/`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Cache-Control': 'no-cache' }, body: new URLSearchParams({ client_key: env.TIKTOK_CLIENT_KEY.trim(), client_secret: env.TIKTOK_CLIENT_SECRET.trim(), ...champs }) }); } catch { throw new Souci('tiktok_muet', 'TikTok ne répond pas au relais.'); }
  const d = await r.json().catch(() => ({}));
  if (!d.access_token) throw new Souci(d.error || 'jeton', `TikTok a refusé la connexion : ${d.error_description || d.error || `réponse ${r.status}`}`);
  return { acces: d.access_token, fin: Date.now() + (d.expires_in ?? 3600) * 1e3, renouvellement: d.refresh_token, finRenouvellement: Date.now() + (d.refresh_expires_in ?? 86400) * 1e3, compte: d.open_id, droits: String(d.scope ?? '') };
}
let enCours = null; // deux demandes en même temps ne doivent pas utiliser deux fois le même jeton de renouvellement
async function jetonValable(env, force = false) {
  const j = await lire(env, 'jetons'); if (!j) throw new Souci('a_relier', 'Aucun compte TikTok n’est relié au relais.', 409);
  if (!force && j.fin - Date.now() > 3e5) return j.acces;
  enCours ||= (async () => {
    if (j.finRenouvellement < Date.now()) throw new Souci('a_relier', 'La connexion à TikTok a expiré.', 409);
    try { const n = await demanderJeton(env, { grant_type: 'refresh_token', refresh_token: j.renouvellement }); await ecrire(env, 'jetons', { ...n, renouvellement: n.renouvellement || j.renouvellement, compte: j.compte, droits: n.droits || j.droits }); return n.acces; }
    catch (e) {
      const autre = await lire(env, 'jetons'); if (autre && autre.acces !== j.acces) return autre.acces; // renouvelé entre-temps ailleurs
      throw e.code === 'invalid_grant' ? new Souci('a_relier', `${e.message}. Il faut se reconnecter.`, 409) : e;
    }
  })().finally(() => { enCours = null; });
  return enCours;
}

async function lireVideos(env) {
  let acces = await jetonValable(env), refait = false; const l = []; let curseur;
  for (let k = 0; k < PAGES;) {
    let r; try { r = await fetch(`${API}video/list/?fields=${CHAMPS}`, { method: 'POST', headers: { Authorization: `Bearer ${acces}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ max_count: 20, ...(curseur ? { cursor: curseur } : {}) }) }); } catch { throw new Souci('tiktok_muet', 'TikTok ne répond pas au relais.'); }
    const d = await r.json().catch(() => null), code = d?.error?.code ?? (r.ok ? 'ok' : `http_${r.status}`);
    if (code === 'access_token_invalid' && !refait) { refait = true; acces = await jetonValable(env, true); continue; }
    if (code === 'scope_not_authorized' || code === 'access_token_invalid') throw new Souci('a_relier', code === 'scope_not_authorized' ? 'Le droit « video.list » n’a pas été accepté. Reconnecte-toi en acceptant tout.' : 'TikTok ne reconnaît plus la connexion.', 409);
    if (code === 'rate_limit_exceeded') throw new Souci(code, 'TikTok a reçu trop de demandes. Réessaie dans une minute.', 429);
    if (code !== 'ok') throw new Souci(code, `TikTok a refusé : ${d?.error?.message || code}`);
    l.push(...(d.data?.videos ?? []).map((v) => ({ id: String(v.id), date: v.create_time, duree: v.duration, lien: v.share_url, titre: String(v.title ?? '').slice(0, 300), image: v.cover_image_url, vues: v.view_count, aime: v.like_count, commentaires: v.comment_count, partages: v.share_count })));
    k++; if (!d.data?.has_more || !d.data.cursor) break; curseur = d.data.cursor;
  }
  return l;
}
let lecture = null;
async function chiffres(env) {
  const c = await lire(env, 'chiffres'); if (c && Date.now() - c.le < FRAIS) return c;
  lecture ||= (async () => { const n = { le: Date.now(), videos: await lireVideos(env) }; await ecrire(env, 'chiffres', n).catch(() => {}); return n; })().finally(() => { lecture = null; });
  return lecture;
}

const temoins = (r) => Object.fromEntries((r.headers.get('Cookie') ?? '').split(/;\s*/).map((x) => { const i = x.indexOf('='); return [x.slice(0, i), x.slice(i + 1)]; }));
const TEMOIN = '__Host-etat', oublier = { 'Set-Cookie': `${TEMOIN}=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0` };

async function traiter(req, env) {
  const u = new URL(req.url), appli = new URL(env.APPLI), retour = `${u.origin}/retour`, manque = ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'].filter((k) => !env[k]?.trim());
  const venu = req.headers.get('Origin') === appli.origin, cors = venu ? { 'Access-Control-Allow-Origin': appli.origin, 'Access-Control-Allow-Headers': 'Authorization', 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '86400' } : {};
  const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin', ...cors } });

  // Contrôle d'adresse demandé par TikTok : un fichier tiktokXXXX.txt, dont le texte est mis dans la variable VERIFICATION.
  if (/^\/tiktok[\w-]+\.txt$/.test(u.pathname) && env.VERIFICATION) return new Response(env.VERIFICATION.trim(), { headers: { 'Content-Type': 'text/plain' } });
  if (u.pathname === '/' && req.method === 'GET') {
    if (manque.length) return page('Il manque une clé', [`Le relais est installé, mais il n’a pas reçu : ${manque.join(' et ')}.`, 'Dans Cloudflare, ouvre ce Worker, puis Settings, Variables and Secrets, et ajoute-la.']);
    return page('Le relais marche', ['Adresse de retour à donner à TikTok (Login Kit, Redirect URI) :', retour, 'Ensuite, colle l’adresse de cette page dans l’appli : Statistiques, TikTok en direct.'], { lien: ['Ouvrir l’appli', `${env.APPLI}#/stats`] });
  }
  if (u.pathname === '/connexion' && req.method === 'GET') {
    if (manque.length) return page('Il manque une clé', [`Le relais n’a pas reçu : ${manque.join(' et ')}.`], { status: 500 });
    const n = u.searchParams.get('n') ?? ''; if (!/^[0-9a-f]{32}$/.test(n)) return page('Lien incomplet', ['Lance la connexion depuis l’appli : Statistiques, TikTok en direct.'], { status: 400, lien: ['Ouvrir l’appli', `${env.APPLI}#/stats`] });
    const etat = hasard(16), va = new URL(AUTORISER); va.search = new URLSearchParams({ client_key: env.TIKTOK_CLIENT_KEY.trim(), scope: DROITS.join(','), response_type: 'code', redirect_uri: retour, state: etat });
    return new Response(null, { status: 302, headers: { Location: va, 'Cache-Control': 'no-store', 'Set-Cookie': `${TEMOIN}=${etat}.${n}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=900` } });
  }
  if (u.pathname === '/retour' && req.method === 'GET') {
    const p = u.searchParams, [etat, n] = (temoins(req)[TEMOIN] ?? '').split('.'), encore = { lien: ['Revenir à l’appli', `${env.APPLI}#/stats`], entetes: oublier };
    if (p.get('error')) return page('TikTok a refusé', [p.get('error_description') || p.get('error'), 'Vérifie que ton compte est bien dans « Target users », dans l’onglet Sandbox.'], { status: 400, ...encore });
    if (!etat || etat !== p.get('state')) return page('Connexion interrompue', ['Le retour ne correspond pas à la demande. Recommence depuis l’appli, dans le même navigateur, sans passer par l’application TikTok.'], { status: 400, ...encore });
    let j; try { j = await demanderJeton(env, { grant_type: 'authorization_code', code: p.get('code') ?? '', redirect_uri: retour }); } catch (e) { return page('La connexion n’a pas marché', [e.message, `Adresse de retour utilisée : ${retour}`], { status: 502, ...encore }); }
    const proprio = await env.JETONS.get('proprietaire');
    if (!j.compte || (proprio && proprio !== j.compte)) return page('Ce n’est pas le bon compte', ['Ce relais est déjà lié à un autre compte TikTok. Pour en changer, ouvre l’appli reliée et touche « Débrancher TikTok ».'], { status: 403, ...encore });
    if (!j.droits.includes('video.list')) return page('Il manque un droit', ['Accepte l’accès à tes vidéos publiques (video.list) sur l’écran de TikTok.'], { status: 400, ...encore });
    const cle = hasard(), cles = (await lire(env, 'cles')) ?? [];
    await env.JETONS.put('proprietaire', j.compte); await ecrire(env, 'jetons', j); await ecrire(env, 'cles', [await empreinte(cle), ...cles].slice(0, CLES)); await env.JETONS.delete('chiffres');
    return new Response(null, { status: 302, headers: { Location: `${env.APPLI}#/stats?relais=${cle}&n=${n}`, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', ...oublier } }); // après le # : la clé ne part pas sur le réseau
  }
  if (u.pathname === '/videos' || u.pathname === '/debrancher') {
    if (!venu) return json({ code: 'origine', message: 'Le relais ne répond qu’à l’appli.' }, 403);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const cle = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get('Authorization') ?? '')?.[1];
    if (!cle || !((await lire(env, 'cles')) ?? []).includes(await empreinte(cle))) return json({ code: 'cle', message: 'Cet appareil n’est plus relié au relais. Reconnecte TikTok.' }, 401);
    if (manque.length) return json({ code: 'reglage', message: `Il manque ${manque.join(' et ')} dans Cloudflare.` }, 500);
    if (u.pathname === '/videos' && req.method === 'GET') return json(await chiffres(env));
    if (u.pathname === '/debrancher' && req.method === 'POST') {
      const j = await lire(env, 'jetons'); if (j) await fetch(`${API}oauth/revoke/`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_key: env.TIKTOK_CLIENT_KEY.trim(), client_secret: env.TIKTOK_CLIENT_SECRET.trim(), token: j.acces }) }).catch(() => {});
      await Promise.all(['jetons', 'cles', 'chiffres', 'proprietaire'].map((k) => env.JETONS.delete(k))); return json({ ok: true });
    }
  }
  return page('Page introuvable', ['Cette adresse n’existe pas sur le relais.'], { status: 404 });
}
export default {
  async fetch(req, env) {
    try { return await traiter(req, env); }
    catch (e) {
      const o = new URL(env.APPLI).origin; if (!(e instanceof Souci)) console.error(e);
      return new Response(JSON.stringify({ code: e.code ?? 'relais', message: e instanceof Souci ? e.message : `Le relais a eu un souci : ${e.message}` }), { status: e.status ?? 500, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin', ...(req.headers.get('Origin') === o && { 'Access-Control-Allow-Origin': o }) } });
    }
  },
};
