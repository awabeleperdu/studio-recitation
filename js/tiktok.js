// Publier sur TikTok depuis la page, sans serveur. TikTok n'accepte que les applications qu'il a validées :
// on passe par Zernio (zernio.com), avec la clé de la personne. Elle ne quitte cet appareil que pour aller chez Zernio.
const API = 'https://api.zernio.com/v2', MAX_DUREE = 600, MAX_LEGENDE = 2200;
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...enfants) => { const e = Object.assign(document.createElement(tag), props); e.append(...enfants); return e; };
const lien = (texte, href, classe = '') => el('a', { href, target: '_blank', rel: 'noopener', textContent: texte, className: classe });
const attendre = (ms, signal) => new Promise((ok, non) => { const t = setTimeout(ok, ms); signal?.addEventListener('abort', () => { clearTimeout(t); non(signal.reason); }, { once: true }); });
const relire = () => { try { return JSON.parse(localStorage.getItem('tiktok')) ?? {}; } catch { return {}; } };
const heure = (iso) => new Date(iso).toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' });

const CAUSES = {
  invalid_credentials: 'Cette clé n’est pas reconnue. Copie-la en entier, ou crées-en une nouvelle.',
  insufficient_permissions: 'Cette clé n’a pas le droit de publier. Crée une clé avec tous les droits (« Read and write »).',
  account_read_only: 'Ce compte TikTok a été relié en lecture seule. Relie-le de nouveau en acceptant tout.',
  reconnect_required: 'TikTok demande de relier ton compte de nouveau.', account_disconnected: 'TikTok demande de relier ton compte de nouveau.',
  account_restricted: 'Les derniers envois ont échoué à cause du compte TikTok lui-même. Ouvre TikTok pour voir s’il y a un avertissement.',
  media_empty_or_corrupt: 'Le fichier est arrivé abîmé. Réessaie.',
};
class Refus extends Error { constructor(message, { code = '', status = 0 } = {}) { super(message); Object.assign(this, { code, status }); } }

async function api(cle, chemin, { corps, idem, signal } = {}) {
  let r;
  try {
    r = await fetch(API + chemin, { method: corps === undefined ? 'GET' : 'POST', signal, referrerPolicy: 'no-referrer', cache: 'no-store',
      headers: { Authorization: `Bearer ${cle}`, ...(corps !== undefined && { 'Content-Type': 'application/json' }), ...(idem && { 'Idempotency-Key': idem }) }, body: corps === undefined ? undefined : JSON.stringify(corps) });
  } catch (e) { if (signal?.aborted) throw signal.reason; throw new Refus('Zernio ne répond pas. Vérifie ta connexion, ou coupe ton bloqueur de publicités pour ce site.', { code: 'reseau' }); }
  const d = await r.json().catch(() => null);
  if (r.ok) return d;
  const e = d?.error ?? {}, code = e.code ?? '';
  if (r.status === 429) throw new Refus(`Trop de demandes d’un coup. Réessaie dans ${Math.max(1, +r.headers.get('Retry-After') || 60)} secondes.`, { code, status: 429 });
  if (r.status === 402) throw new Refus(`Zernio demande un moyen de paiement (${e.message || 'réponse 402'}). L’offre gratuite couvre 2 comptes reliés : vérifie que tu n’en as pas plus avant de donner une carte.`, { code, status: 402 });
  throw new Refus(CAUSES[code] ?? `Zernio a refusé : ${e.message || 'aucune explication'} (réponse ${r.status}${code ? `, ${code}` : ''}).`, { code, status: r.status });
}
// Envoi du fichier avec sa progression. « parti » dit si au moins un octet est passé : sinon, c'est le navigateur qui a bloqué l'envoi.
const deposer = (url, fichier, progres, signal) => new Promise((ok, non) => {
  const x = new XMLHttpRequest(); let parti = false;
  x.open('PUT', url); x.setRequestHeader('Content-Type', 'video/mp4');
  x.upload.onprogress = (e) => { if (e.loaded) parti = true; if (e.lengthComputable) progres(e.loaded / e.total); };
  x.onload = () => (x.status >= 200 && x.status < 300 ? ok() : non(new Refus(`L’envoi de la vidéo a été refusé (réponse ${x.status}).`, { code: 'depot', status: x.status })));
  x.onerror = () => non(parti || !navigator.onLine ? new Refus('L’envoi s’est coupé. Vérifie ta connexion et réessaie.', { code: 'coupure' }) : new Refus('Envoi direct bloqué', { code: 'bloque' }));
  const stop = () => { x.abort(); non(signal.reason); }; signal?.addEventListener('abort', stop, { once: true });
  x.send(fichier);
});

/** video() → { fichier, url, duree } ; legende = champ de la légende, partagé avec l'écran de fin. */
export function preparerTiktok({ video, legende, copier, mots }) {
  const d = $('d-tiktok'), corps = $('k-corps');
  let r = relire(), compte = null, limites = null, controle = null, envoi = null, veille = null;
  const garder = (x) => { r = { ...r, ...x }; try { localStorage.setItem('tiktok', JSON.stringify(r)); } catch { /* stockage indisponible */ } };
  const montrer = (...x) => { corps.replaceChildren(...x.filter(Boolean)); corps.parentElement.scrollTop = 0; };
  const note = (t) => el('p', { className: 'note', textContent: t });
  const erreur = (t) => el('p', { className: 'erreur', textContent: t, role: 'alert' });
  const bouton = (t, onclick, principal = false) => el('button', { type: 'button', textContent: t, className: principal ? 'principal' : '', onclick });
  const nomDe = (c) => c.username || c.displayName || 'ton compte';
  // Au retour sur la page (compte relié, vidéo déposée ailleurs), on reprend tout seul.
  let auRetour = null; document.addEventListener('visibilitychange', () => { if (!document.hidden && d.open) auRetour?.(); });

  async function ouvrir() {
    d.showModal(); auRetour = null;
    if (envoi?.etat && (controle || envoi.fichier === video().fichier)) { envoi.etat(); return; } // envoi en cours, ou déjà fait pour cette vidéo
    if (!r.cle) { demanderCle(); return; }
    await chargerComptes();
  }
  function demanderCle(cause = '') {
    const champ = el('input', { type: 'password', placeholder: 'sk_…', autocomplete: 'off', autocapitalize: 'off', spellcheck: false });
    const b = bouton('Vérifier la clé', async () => {
      const cle = champ.value.trim();
      if (!/^\S{12,}$/.test(cle)) { demanderCle('Colle ta clé dans le champ. Elle commence par « sk_ ».'); return; }
      b.disabled = true; b.textContent = 'Vérification…';
      try { await api(cle, '/accounts?platform=tiktok&limit=1'); garder({ cle }); await chargerComptes(); }
      catch (e) { demanderCle(e.message); $('k-corps').querySelector('input').value = cle; }
    }, true);
    montrer(note('TikTok refuse les envois venant d’une appli non validée. On passe donc par Zernio, un service gratuit pour 2 comptes, sans carte bancaire. À faire une seule fois.'),
      el('ol', { className: 'etapes' }, el('li', {}, lien('Crée ton compte Zernio', 'https://zernio.com/signup'), '.'),
        el('li', {}, 'Ouvre ', lien('la page des clés', 'https://zernio.com/dashboard/api-keys'), ', touche « Create API key » et copie la clé. Elle ne s’affiche qu’une fois.'),
        el('li', {}, 'Colle-la ici.')),
      el('label', {}, 'Ta clé Zernio', champ), cause && erreur(cause), b,
      note('La clé reste sur cet appareil. Celui qui l’a peut poster sur tes comptes : ne l’envoie à personne.'));
  }
  async function chargerComptes() {
    montrer(note('Recherche de ton compte TikTok…'));
    try {
      const { data = [] } = await api(r.cle, '/accounts?platform=tiktok&limit=100');
      if (!data.length) { await relier(); return; }
      compte = data.find((c) => c.id === r.compte) ?? data[0]; await preparer(data);
    } catch (e) {
      if (e.code === 'invalid_credentials') { demanderCle(e.message); return; }
      montrer(erreur(e.message), bouton('Réessayer', chargerComptes, true), oublier());
    }
  }
  const oublier = () => bouton('Retirer ma clé de cet appareil', () => { garder({ cle: '', compte: '' }); compte = null; demanderCle(); });

  // Relier TikTok : le lien est préparé d'avance pour s'ouvrir au premier appui (sinon le navigateur bloque la fenêtre).
  async function relier(cause = '') {
    montrer(note('Préparation du lien TikTok…'));
    try {
      const { data: profils = [] } = await api(r.cle, '/profiles?limit=100'), p = profils.find((x) => x.isDefault) ?? profils[0];
      const c = await api(r.cle, '/connections', { corps: { platform: 'tiktok', ...(p && { profileId: p.id }) }, idem: crypto.randomUUID() });
      if (!/^https:\/\//.test(c.authUrl ?? '')) throw new Refus('Zernio n’a pas donné de lien TikTok.');
      const etat = el('p', { className: 'note', ariaLive: 'polite' });
      const verifier = async () => {
        etat.textContent = 'Vérification…';
        try {
          const x = await api(r.cle, `/connections/${encodeURIComponent(c.id)}`);
          if (x.status === 'connected') { garder({ compte: x.accountIds?.[0] ?? '' }); auRetour = null; await chargerComptes(); return; }
          if (x.status === 'failed' || x.status === 'expired') { auRetour = null; await relier(x.error?.message ? `TikTok n’a pas été relié : ${x.error.message}` : 'Le lien a expiré, en voici un nouveau.'); return; }
          etat.textContent = 'Pas encore relié. Termine dans la fenêtre TikTok, puis reviens ici.';
        } catch (e) { etat.textContent = e.message; }
      };
      montrer(cause && erreur(cause), el('p', { textContent: 'Ta clé marche. Il reste à relier ton compte TikTok.' }),
        lien('Relier mon TikTok', c.authUrl, 'principal'), note('TikTok s’ouvre et te demande d’accepter. Accepte tout, puis reviens ici.'), bouton('C’est fait', verifier), etat, oublier());
      auRetour = verifier;
    } catch (e) { montrer(erreur(e.message), bouton('Réessayer', () => relier(), true), lien('Relier depuis le site de Zernio', 'https://zernio.com/dashboard'), oublier()); }
  }

  async function preparer(comptes) {
    const v = video(); limites = null; let cause = '';
    try { limites = await api(r.cle, `/accounts/${encodeURIComponent(compte.id)}/publishing-limits?mediaType=video`); }
    catch (e) { if (/reconnect|disconnected/.test(e.code)) { await relier(e.message); return; } cause = e.message; }
    const max = limites?.postingLimits?.maxVideoDurationSec || MAX_DUREE, reglages = limites?.postingLimits?.interactionSettings ?? {};
    const blocage = v.duree > max ? `Ta vidéo dure ${mots(v.duree)} et TikTok s’arrête à ${mots(max)} par cette voie. Choisis moins de versets, ou passe par « Partager ».`
      : v.duree < 3 ? 'TikTok demande une vidéo d’au moins 3 secondes.' : limites?.canPostMore === false ? 'TikTok bloque les publications de ce compte pour le moment. Réessaie plus tard.' : '';
    const texte = el('textarea', { rows: 7, value: legende.value, maxLength: MAX_LEGENDE }); texte.oninput = () => { legende.value = texte.value; legende.dispatchEvent(new Event('input')); };
    const choix = {};
    const bascule = (nom, cle, info) => { const c = el('input', { type: 'checkbox', checked: info?.enabled !== false && !!r[cle], disabled: info?.enabled === false }); choix[cle] = c; c.onchange = () => garder({ [cle]: c.checked }); return el('label', { className: 'bascule' }, info?.enabled === false ? `${nom} (coupé dans ton TikTok)` : nom, c); };
    const publier = bouton('', () => envoyer(texte.value, { comment: choix.comment.checked, duet: choix.duet.checked, stitch: choix.stitch.checked }), true); publier.disabled = !!blocage;
    const modes = [['public', 'Publier'], ['brouillon', 'En brouillon']].map(([m, t]) => { const b = bouton(t, () => { garder({ mode: m }); voirMode(); }); b.dataset.mode = m; return b; });
    const infoMode = note(''), options = el('div', { className: 'options' }, bascule('Autoriser les commentaires', 'comment', reglages.allow_comment), bascule('Autoriser les duos', 'duet', reglages.allow_duet), bascule('Autoriser les collages', 'stitch', reglages.allow_stitch));
    const voirMode = () => {
      const b = r.mode === 'brouillon'; for (const x of modes) x.ariaPressed = String(x.dataset.mode === (b ? 'brouillon' : 'public'));
      infoMode.textContent = b ? 'La vidéo arrive dans la boîte de réception de ton TikTok. Tu la termines et tu la postes là-bas. La légende sera copiée, il restera à la coller.' : 'La vidéo sera visible par tout le monde dès que TikTok l’aura traitée.';
      options.hidden = b; publier.textContent = b ? `Envoyer en brouillon à @${nomDe(compte)}` : `Publier en public sur @${nomDe(compte)}`;
    };
    voirMode();
    const quel = comptes.length > 1 && el('label', {}, 'Compte', (() => { const s = el('select', {}, ...comptes.map((c) => el('option', { value: c.id, textContent: `@${nomDe(c)}`, selected: c.id === compte.id }))); s.onchange = () => { compte = comptes.find((c) => c.id === s.value); garder({ compte: compte.id }); preparer(comptes); }; return s; })());
    montrer(el('div', { className: 'envoi' }, el('video', { src: v.url, controls: true, playsInline: true, preload: 'metadata' }), el('div', {}, el('b', { textContent: `@${nomDe(compte)}` }), note(`${mots(v.duree)}, ${(v.fichier.size / 1e6).toFixed(1).replace('.', ',')} Mo`))),
      quel, el('div', { className: 'segments' }, ...modes), infoMode, el('label', {}, 'Légende', texte), options, r.comment === undefined && r.mode !== 'brouillon' && note('Tout est coupé au départ : TikTok veut que tu choisisses toi-même. Ton choix sera retenu.'), blocage && erreur(blocage), cause && erreur(cause), publier,
      el('p', { className: 'note' }, 'En publiant, tu acceptes la ', lien('confirmation d’utilisation de la musique de TikTok', 'https://www.tiktok.com/legal/page/global/music-usage-confirmation/en'), '. Limite : 15 vidéos par 24 h.'), oublier());
  }

  async function envoyer(texte, permis) {
    if (controle) return; // déjà parti
    const v = video(), brouillon = r.mode === 'brouillon', nom = nomDe(compte), cible = compte.id;
    if (brouillon) copier();
    // Même vidéo, même compte, même texte : même numéro de demande. Un deuxième appui ne poste jamais deux fois.
    const empreinte = JSON.stringify([cible, brouillon, texte, permis]);
    envoi = envoi?.fichier === v.fichier ? envoi : { fichier: v.fichier, media: null }; envoi.demande = false; if (envoi.empreinte !== empreinte) { envoi.empreinte = empreinte; envoi.idem = crypto.randomUUID(); }
    controle = new AbortController(); const { signal } = controle, barre = el('progress', { max: 1, value: 0 }), dit = el('p', { ariaLive: 'polite', textContent: 'Préparation de l’envoi…' });
    const annuler = bouton('Annuler', () => controle?.abort(new DOMException('Annulé', 'AbortError')));
    const enCours = () => montrer(barre, dit, !envoi.demande && annuler, note('Garde cette page ouverte pendant l’envoi.')); envoi.etat = enCours; enCours();
    try { veille = await navigator.wakeLock?.request('screen'); } catch { /* facultatif */ }
    try {
      if (!envoi.media) {
        const u = await api(r.cle, '/media/uploads', { corps: { filename: v.fichier.name, contentType: 'video/mp4', size: v.fichier.size }, idem: crypto.randomUUID(), signal });
        try {
          await deposer(u.uploadUrl, v.fichier, (p) => { barre.value = p; dit.textContent = `Envoi de la vidéo : ${Math.floor(p * 100)} %`; }, signal);
          dit.textContent = 'Vidéo reçue, vérification…';
          for (let i = 0; ; i++) { try { envoi.media = (await api(r.cle, `/media/uploads/${encodeURIComponent(u.id)}/complete`, { corps: {}, signal })).url; break; } catch (e) { if (e.status !== 404 || i > 4) throw e; await attendre(1500, signal); } }
        } catch (e) { if (e.code !== 'bloque') throw e; envoi.media = await deposerAilleurs(v, signal); enCours(); }
      }
      // À partir d'ici, la publication est demandée : on ne propose plus d'annuler.
      barre.value = 1; dit.textContent = brouillon ? 'Envoi du brouillon à TikTok…' : 'Publication sur TikTok…'; envoi.demande = true; annuler.remove();
      const post = await api(r.cle, '/posts', { idem: envoi.idem, corps: { content: texte, mediaItems: [{ type: 'video', url: envoi.media }], publishNow: true,
        platforms: [{ platform: 'tiktok', accountId: cible, platformOptions: { ...(brouillon ? { draft: true } : { privacyLevel: 'PUBLIC_TO_EVERYONE', allowComment: permis.comment, allowDuet: permis.duet, allowStitch: permis.stitch }), contentPreviewConfirmed: true, expressConsentGiven: true } }] } });
      envoi.post = post.id; await suivre(post, brouillon, nom, dit);
    } catch (e) {
      envoi.etat = null; if (signal.aborted) { await chargerComptes(); return; }
      if (e.code === 'media_empty_or_corrupt') envoi.media = null;
      const relie = /reconnect|disconnected|read_only/.test(e.code), incertain = e.code === 'reseau' && envoi.media;
      montrer(erreur(e.message), incertain && note('La demande est peut-être passée. Regarde ton TikTok avant de réessayer ; réessayer ici ne la poste pas deux fois.'), relie ? bouton('Relier de nouveau', () => relier(), true) : bouton('Réessayer', () => envoyer(texte, permis), true), bouton('Revenir', chargerComptes));
    } finally { controle = null; veille?.release().catch(() => {}); }
  }
  async function suivre(post, brouillon, nom, dit) {
    const fin = Date.now() + 6 * 60000;
    for (;;) {
      const j = post?.platforms?.find((x) => x.platform === 'tiktok') ?? post?.platforms?.[0];
      if (j?.status === 'published') { terminer(brouillon ? 'Brouillon envoyé' : 'C’est publié', brouillon ? `Ouvre TikTok, puis Boîte de réception et Notifications système. La légende est copiée : colle-la, puis poste.` : 'TikTok peut mettre quelques minutes avant de l’afficher sur ton profil.', j.platformPostUrl, nom); return; }
      if (j?.status === 'failed' || j?.status === 'cancelled') { envoi.idem = crypto.randomUUID(); throw new Refus(`TikTok a refusé la vidéo : ${j.error?.message || 'aucune explication'}.`, { code: 'tiktok' }); }
      if (j?.deferral) { terminer('En attente', `Tu as atteint la limite de TikTok pour le moment. Elle partira toute seule${j.deferral.estimatedPublishAt ? ` vers ${heure(j.deferral.estimatedPublishAt)}` : ''}, même si tu fermes l’appli.`, null, nom); return; }
      if (j?.hold) throw new Refus(CAUSES.reconnect_required, { code: 'reconnect_required' });
      if (Date.now() > fin) { terminer('TikTok y travaille encore', 'C’est long mais la demande est bien passée. Tu peux fermer, la vidéo arrivera toute seule sur ton compte.', null, nom); return; }
      if (j?.status === 'uploading' || j?.status === 'processing') dit.textContent = 'TikTok traite la vidéo. Tu peux fermer l’appli, ça continue tout seul.';
      await attendre(4000); try { post = await api(r.cle, `/posts/${encodeURIComponent(envoi.post)}`); } catch (e) { if (e.status && e.status !== 429 && e.status < 500) throw e; }
    }
  }
  function terminer(titre, texte, url, nom) {
    const sur = /^https:\/\/([a-z]+\.)?tiktok\.com\//.test(url ?? '');
    envoi.etat = () => montrer(el('h3', { textContent: titre }), el('p', { textContent: texte }), lien(sur ? 'Voir la vidéo' : 'Ouvrir mon profil TikTok', sur ? url : `https://www.tiktok.com/@${encodeURIComponent(nom)}`, 'principal'), bouton('Envoyer autrement', () => { envoi.etat = null; chargerComptes(); }), bouton('Fermer', () => d.close()));
    envoi.etat();
  }
  // Si le navigateur bloque l'envoi direct du fichier, Zernio donne une page où le déposer ; la suite reprend ici.
  async function deposerAilleurs(v, signal) {
    const u = await api(r.cle, '/media/upload-links', { corps: {}, idem: crypto.randomUUID(), signal });
    if (!/^https:\/\//.test(u.uploadUrl ?? '')) throw new Refus('Zernio n’a pas donné de page d’envoi.');
    const etat = note('J’attends la vidéo…');
    const vue = () => montrer(el('p', { textContent: 'Ton navigateur bloque l’envoi direct. Il reste deux gestes :' }),
      el('ol', { className: 'etapes' }, el('li', {}, el('a', { href: v.url, download: v.fichier.name, textContent: 'Télécharge la vidéo' }), '.'), el('li', {}, 'Ouvre ', lien('la page d’envoi', u.uploadUrl), ' et choisis-la.')),
      note('Reviens ici ensuite : la publication reprend toute seule.'), etat, bouton('Annuler', () => controle?.abort(new DOMException('Annulé', 'AbortError'))));
    envoi.etat = vue; vue();
    for (;;) {
      await attendre(4000, signal); if (document.hidden) continue;
      let x; try { x = await api(r.cle, `/media/upload-links/${encodeURIComponent(u.id)}`, { signal }); } catch (e) { if (signal.aborted) throw e; if (e.status === 404 && Date.now() > Date.parse(u.expiresAt)) throw new Refus('La page d’envoi a expiré (30 minutes). Réessaie.'); continue; }
      const f = x.status === 'completed' && x.files.find((y) => y.type === 'video'); if (f) return f.url;
      if (x.status === 'completed') throw new Refus('Le fichier déposé n’est pas une vidéo. Réessaie.');
      if (x.status === 'expired') throw new Refus('La page d’envoi a expiré (30 minutes). Réessaie.');
    }
  }
  $('k-fermer').onclick = () => d.close();
  return { ouvrir, occupe: () => !!controle };
}
