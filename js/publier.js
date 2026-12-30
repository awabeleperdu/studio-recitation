// Écran « Publier » : TikTok et YouTube en même temps, tout de suite ou à une date choisie, sans serveur.
import { api, attendre, comptesRelies, corpsPost, lienDe, nomCompte, quand, reglages, retenir, televerser, CAUSES, GRATUITS, risqueShort, ytCourt, BLOQUE, MAX_LEGENDE, Refus, RESEAUX } from './zernio.js?v=61';
import { boutonsPriere } from './priere.js?v=61';
import { heureLocale, jourLocal, momentDe } from './serie.js?v=61';
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...enfants) => { const e = Object.assign(document.createElement(tag), props); e.append(...enfants.filter(Boolean)); return e; };
const lien = (texte, href, classe = '') => el('a', { href, target: '_blank', rel: 'noopener', textContent: texte, className: classe });
const pourChamp = (d) => `${jourLocal(d)}T${heureLocale(d)}`;

/** video() → { fichier, url, duree, titre, court } ; legende = champ de la légende, partagé avec l'écran de fin. */
export function preparerPublication({ video, noterFond, legende, copier, mots, voirProgramme, synchro }) {
  const d = $('d-tiktok'), corps = $('k-corps');
  let limites = null, controle = null, envoi = null, veille = null, ensuite = null, auRetour = null;
  const montrer = (...x) => { corps.replaceChildren(...x.filter(Boolean)); d.scrollTop = 0; };
  const note = (t) => el('p', { className: 'note', textContent: t });
  const erreur = (t) => el('p', { className: 'erreur', textContent: t, role: 'alert' });
  const bouton = (t, onclick, principal = false) => el('button', { type: 'button', textContent: t, className: principal ? 'principal' : '', onclick });
  // Au retour sur la page (compte relié, vidéo déposée ailleurs), on reprend tout seul.
  document.addEventListener('visibilitychange', () => { if (!document.hidden && d.open) auRetour?.(); });
  try { new BroadcastChannel('compte').onmessage = () => { if (d.open) auRetour?.(); }; } catch { /* sinon, au retour sur l'onglet */ } // envoyé par retour.html

  async function ouvrir() {
    d.showModal(); auRetour = ensuite = null; $('k-titre').textContent = 'Publier';
    if (envoi?.etat && (controle || envoi.fichier === video().fichier)) { envoi.etat(); return; } // envoi en cours, ou déjà fait pour cette vidéo
    if (!reglages().cle) { demanderCle(); return; }
    await suite();
  }
  // Depuis le programme : seulement la clé et les comptes, puis « apres ».
  async function configurer(apres, reseau = '') { d.showModal(); auRetour = null; ensuite = apres; $('k-titre').textContent = 'Tes comptes'; if (!reglages().cle) demanderCle(); else if (reseau) await relier(reseau); else await suite(); }

  // Depuis Réglages : voir les comptes reliés, en ajouter un ou retirer la clé.
  const gerer = (apres) => { d.addEventListener('close', apres, { once: true }); return configurer(() => voirComptes(apres)); };
  async function voirComptes(apres) {
    d.showModal(); d.addEventListener('close', apres, { once: true }); $('k-titre').textContent = 'Tes comptes'; montrer(note('Recherche de tes comptes…'));
    try {
      const { comptes } = await comptesRelies();
      montrer(el('ul', { className: 'prevues' }, ...comptes.map((c) => el('li', {}, el('div', { className: 'ligne' }, el('b', { textContent: RESEAUX[c.platform]?.nom ?? c.platform, translate: false }), el('small', { textContent: nomCompte(c), translate: false }))))),
        ...['tiktok', 'youtube'].filter((r) => !comptes.some((c) => c.platform === r)).map((r) => bouton(`Relier ${RESEAUX[r].nom}`, () => relier(r))), oublier());
    } catch (e) { montrer(erreur(e.message), bouton('Réessayer', () => { d.close(); voirComptes(apres); }, true), oublier()); }
  }
  function demanderCle(cause = '') {
    const champ = el('input', { type: 'password', placeholder: 'sk_…', autocomplete: 'off', autocapitalize: 'off', spellcheck: false });
    const b = bouton('Vérifier la clé', async () => {
      const cle = champ.value.trim();
      if (!/^\S{12,}$/.test(cle)) { demanderCle('Colle ta clé dans le champ. Elle commence par « sk_ ».'); return; }
      b.disabled = true; b.textContent = 'Vérification…';
      try { await comptesRelies(cle); retenir({ cle }); await suite(); } catch (e) { demanderCle(e.message); corps.querySelector('input').value = cle; }
    }, true);
    montrer(note(`TikTok et YouTube refusent les envois venant d’une appli non validée. On passe donc par Zernio, un service gratuit pour ${GRATUITS} comptes, sans carte bancaire. À faire une seule fois.`),
      el('ol', { className: 'etapes' }, el('li', {}, lien('Crée ton compte Zernio', 'https://zernio.com/signup'), '.'),
        el('li', {}, 'Ouvre ', lien('la page des clés', 'https://zernio.com/dashboard/api-keys'), ', touche « Create API key » et copie la clé. Elle ne s’affiche qu’une fois.'),
        el('li', {}, 'Colle-la ici.')),
      el('label', {}, 'Ta clé Zernio', champ), cause && erreur(cause), b,
      note(`${synchro()?.etat() ? 'La clé reste sur tes appareils synchronisés, et elle est chiffrée ailleurs.' : 'La clé reste sur cet appareil.'} Celui qui l’a peut poster sur tes comptes : ne l’envoie à personne.`),
      synchro()?.possible && !synchro().etat() && bouton('J’ai déjà ma clé sur un autre appareil', () => synchro().ouvrir(() => (reglages().cle ? suite() : demanderCle('Ton compte ne contient pas encore de clé.')))));
  }
  const oublier = () => bouton('Retirer ma clé de cet appareil', () => { retenir({ cle: '', compte: '', vers: [] }); demanderCle(); });
  async function suite() {
    montrer(note('Recherche de tes comptes…'));
    try {
      const { comptes, total } = await comptesRelies();
      if (!comptes.length) { montrer(el('p', { textContent: 'Ta clé marche. Relie le compte où tu veux publier :' }), bouton('Relier TikTok', () => relier('tiktok'), true), bouton('Relier YouTube', () => relier('youtube')), oublier()); return; }
      if (ensuite) { d.close(); ensuite(); return; }
      await preparer(comptes, total);
    } catch (e) {
      if (e.code === 'invalid_credentials') { demanderCle(e.message); return; }
      montrer(erreur(e.message), bouton('Réessayer', suite, true), oublier());
    }
  }

  // Le lien est préparé d'avance pour s'ouvrir au premier appui (sinon le navigateur bloque la fenêtre).
  async function relier(reseau, cause = '') {
    const nom = RESEAUX[reseau].nom; montrer(note(`Préparation du lien ${nom}…`));
    try {
      const { data: profils = [] } = await api('/profiles?limit=100'), p = profils.find((x) => x.isDefault) ?? profils[0];
      const c = await api('/connections', { corps: { platform: reseau, redirectUrl: new URL('retour.html', location.href.split('#')[0]).href, ...(p && { profileId: p.id }) }, idem: crypto.randomUUID() });
      if (!/^https:\/\//.test(c.authUrl ?? '')) throw new Refus(`Zernio n’a pas donné de lien ${nom}.`);
      const etat = el('p', { className: 'note', ariaLive: 'polite' });
      const verifier = async () => {
        etat.textContent = 'Vérification…';
        try {
          const x = await api(`/connections/${encodeURIComponent(c.id)}`);
          if (x.status === 'connected') { auRetour = null; retenir({ vers: [...new Set([...(reglages().vers ?? [reglages().compte]), ...(x.accountIds ?? [])])].filter(Boolean) }); await suite(); return; }
          if (x.status === 'failed' || x.status === 'expired') { auRetour = null; await relier(reseau, x.error?.message ? `${nom} n’a pas été relié : ${x.error.message}` : 'Le lien a expiré, en voici un nouveau.'); return; }
          etat.textContent = `Pas encore relié. Termine dans la fenêtre ${nom}, puis reviens ici.`;
        } catch (e) { etat.textContent = e.message; }
      };
      montrer(cause && erreur(cause), lien(`Relier mon ${nom}`, c.authUrl, 'principal'),
        note(reseau === 'youtube' ? 'Google s’ouvre : choisis le compte de ta chaîne et accepte tout, puis reviens ici. Il te faut déjà une chaîne YouTube.' : 'TikTok s’ouvre et te demande d’accepter. Accepte tout, puis reviens ici.'),
        bouton('C’est fait', verifier), etat, bouton('Revenir', suite));
      auRetour = verifier;
    } catch (e) { montrer(erreur(e.message), bouton('Réessayer', () => relier(reseau), true), lien('Relier depuis le site de Zernio', 'https://zernio.com/dashboard'), bouton('Revenir', suite)); }
  }

  async function preparer(comptes, total) {
    retenir({ yt: comptes.some((c) => c.platform === 'youtube') });
    // Trop longue pour un Short sûr : YouTube est décoché pour cette vidéo, sans toucher au choix habituel.
    const v = video(), r = reglages, long = v.court && risqueShort(v.duree); let force = !ytCourt(); const retenu = (c) => long && !force && c.platform === 'youtube', choisi = (c) => r().vers.includes(c.id) && !retenu(c);
    if (!(r().vers ?? []).some((id) => comptes.some((c) => c.id === id))) retenir({ vers: [(comptes.find((c) => c.id === r().compte) ?? comptes.find((c) => c.platform === 'tiktok') ?? comptes[0]).id] });
    const tt = comptes.find((c) => c.platform === 'tiktok' && choisi(c)) ?? comptes.find((c) => c.platform === 'tiktok'); let cause = ''; limites = null;
    if (tt) try { limites = await api(`/accounts/${encodeURIComponent(tt.id)}/publishing-limits?mediaType=video`); }
    catch (e) { if (/reconnect|disconnected/.test(e.code) && choisi(tt)) { await relier('tiktok', e.message); return; } cause = e.message; }
    const maxi = { tiktok: limites?.postingLimits?.maxVideoDurationSec || RESEAUX.tiktok.max, youtube: RESEAUX.youtube.max }, inter = limites?.postingLimits?.interactionSettings ?? {};

    const texte = el('textarea', { rows: 6, value: legende.value, maxLength: MAX_LEGENDE }); texte.oninput = () => { legende.value = texte.value; legende.dispatchEvent(new Event('input')); };
    const titre = el('input', { type: 'text', maxLength: 100, value: v.titre }), blocTitre = el('label', {}, 'Titre sur YouTube', titre), ajoutYt = note(`Ajouté à la fin sur YouTube : ${v.droits}`);
    const interrupteur = (nom, coche, change, coupe) => { const c = el('input', { type: 'checkbox', checked: coche && !coupe, disabled: !!coupe }); c.onchange = () => { change(c.checked); voir(); }; return el('label', { className: 'bascule' }, coupe ? `${nom} (coupé dans ton TikTok)` : nom, c); };
    const ou = comptes.map((c) => interrupteur(`${RESEAUX[c.platform].nom}, ${nomCompte(c)}`, choisi(c), (oui) => { if (long && c.platform === 'youtube') { force = oui; if (!oui) return; } retenir({ vers: oui ? [...new Set([...r().vers, c.id])] : r().vers.filter((x) => x !== c.id) }); }));
    const manque = ['tiktok', 'youtube'].filter((x) => !comptes.some((c) => c.platform === x));
    const ajout = manque.map((x) => (total >= GRATUITS ? note(`Tu as déjà ${total} comptes reliés à Zernio. Pour ajouter ${RESEAUX[x].nom} gratuitement, retire d’abord un compte sur leur site.`) : bouton(`Relier ${RESEAUX[x].nom}`, () => relier(x))));
    const permis = el('div', { className: 'options' }, ...[['Autoriser les commentaires', 'comment', 'allow_comment'], ['Autoriser les duos', 'duet', 'allow_duet'], ['Autoriser les collages', 'stitch', 'allow_stitch']].map(([n, k, a]) => interrupteur(n, !!r()[k], (oui) => retenir({ [k]: oui }), inter[a]?.enabled === false)));
    const brouillon = interrupteur('Envoyer en brouillon dans TikTok', r().mode === 'brouillon', (oui) => retenir({ mode: oui ? 'brouillon' : 'public' }));

    let plusTard = false; const [h, m] = (r().heure ?? '18:00').split(':').map(Number), demain = new Date(); demain.setDate(demain.getDate() + 1); demain.setHours(h, m, 0, 0);
    const date = el('input', { type: 'datetime-local', value: pourChamp(demain) }); date.onchange = () => voir(); const prieres = el('div');
    const moments = [[false, 'Maintenant'], [true, 'Programmer']].map(([k, t]) => { const b = bouton(t, async () => { plusTard = k; voir(); if (k && !date.dataset.vu) { date.dataset.vu = 1; const libre = await jourLibre(demain); if (libre && date.value === pourChamp(demain)) { date.value = pourChamp(libre); voir(); } } }); b.dataset.plustard = k; return b; });
    const blocDate = el('label', {}, 'Date et heure', date), infoDate = note('Tu peux éteindre ton téléphone : elle partira toute seule.');
    const alerte = erreur(''), infos = note(''), publier = bouton('', () => envoyer({ texte: texte.value, titre: titre.value, comptes: comptes.filter(choisi), date: plusTard ? new Date(date.value) : null }), true);
    function voir() {
      const vers = comptes.filter(choisi), a = (x) => vers.some((c) => c.platform === x), quandVa = plusTard ? new Date(date.value) : null;
      for (const b of moments) b.ariaPressed = String(b.dataset.plustard === String(plusTard));
      blocDate.hidden = infoDate.hidden = prieres.hidden = !plusTard;
      if (quandVa > 0) prieres.replaceChildren(boutonsPriere({ jour: quandVa, reglage: r().priere, allumee: (k, q) => +q === +quandVa, change: (k, q) => { const d = new Date(quandVa.getFullYear(), quandVa.getMonth(), quandVa.getDate()); while (q - Date.now() < 6 * 60000) { d.setDate(d.getDate() + 1); q = momentDe(k, d, r().priere); } date.dataset.vu = 1; date.value = pourChamp(q); voir(); } }));
      const surYoutube = long && comptes.some((c) => c.platform === 'youtube'); blocLong.hidden = !surYoutube; if (surYoutube) blocLong.firstChild.textContent = a('youtube') ? `Ta vidéo dure ${mots(v.duree)}. ${BLOQUE}` : `YouTube est décoché, ta vidéo dure ${mots(v.duree)}. ${BLOQUE} Pour l’avoir aussi sur YouTube, choisis moins de versets.`; blocTitre.hidden = !a('youtube'); ajoutYt.hidden = !a('youtube') || !v.droits || texte.value.includes(v.droits); permis.hidden = !a('tiktok') || r().mode === 'brouillon'; brouillon.hidden = !a('tiktok');
      const trop = vers.find((c) => v.duree > maxi[c.platform]);
      alerte.textContent = !vers.length ? 'Choisis au moins un compte.'
        : trop ? `Ta vidéo dure ${mots(v.duree)} et ${RESEAUX[trop.platform].nom} s’arrête à ${mots(maxi[trop.platform])} par cette voie. Décoche-le, ou choisis moins de versets.`
          : v.duree < 3 ? 'Il faut une vidéo d’au moins 3 secondes.' : a('tiktok') && limites?.canPostMore === false ? 'TikTok bloque les publications de ce compte pour le moment. Réessaie plus tard.'
            : plusTard && !(quandVa - Date.now() > 5 * 60000) ? 'Choisis une date dans plus de 5 minutes.' : '';
      alerte.hidden = !alerte.textContent; publier.disabled = !!alerte.textContent;
      infos.textContent = [a('tiktok') && r().mode === 'brouillon' ? 'TikTok : la vidéo arrive dans ta boîte de réception. La légende sera copiée, il restera à la coller et à poster.' : '', a('youtube') && !v.court ? 'YouTube : plus de 3 minutes ou format large, ce sera une vidéo normale, pas un Short.' : ''].filter(Boolean).join(' '); infos.hidden = !infos.textContent;
      publier.textContent = plusTard && quandVa > 0 ? `Programmer pour ${quand(quandVa)}` : `Publier maintenant sur ${[...new Set(vers.map((c) => RESEAUX[c.platform].nom))].join(' et ') || '…'}`;
    }
    const blocLong = el('div', { className: 'fiable' }, el('p')); blocLong.dataset.genre = 'doute'; voir();
    const doute = v.doute ? el('div', { className: 'fiable' }, el('p', { textContent: v.doute })) : null; if (doute) doute.dataset.genre = 'doute';
    montrer(doute, el('div', { className: 'envoi' }, el('video', { src: v.url, controls: true, playsInline: true, preload: 'metadata' }), el('div', {}, el('b', { textContent: mots(v.duree) }), note(`${(v.fichier.size / 1e6).toFixed(1).replace('.', ',')} Mo`))),
      el('div', { className: 'options' }, ...ou), blocLong, ...ajout, el('div', { className: 'segments' }, ...moments), blocDate, prieres, infoDate, el('label', {}, 'Légende', texte), ajoutYt, blocTitre, brouillon, permis, infos, alerte, cause && erreur(cause), publier,
      tt && el('p', { className: 'note' }, 'En publiant sur TikTok, tu acceptes sa ', lien('confirmation d’utilisation de la musique', 'https://www.tiktok.com/legal/page/global/music-usage-confirmation/en'), '. Limite : 15 vidéos par 24 h.'), oublier());
  }
  // Prochain moment sans rien de prévu, parmi les heures habituelles.
  async function jourLibre(d0) {
    try { const { data = [] } = await api('/posts?status=scheduled&limit=100&fields=scheduledFor'), pris = data.map((p) => +new Date(p.scheduledFor)), { heures: fixes = [], prieres: pri = [], priere } = reglages(), heures = fixes.length + pri.length > 1 || pri.length ? [...fixes, ...pri] : null;
      for (let k = 0; k < 400; k++) for (const x of (heures ?? [heureLocale(d0)]).map((h) => momentDe(h, new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + k), priere)).sort((a, b) => a - b)) {
        if (heures ? !pris.some((p) => Math.abs(p - x) < 20 * 60000) : !pris.some((p) => jourLocal(new Date(p)) === jourLocal(x))) return x;
      }
      return null; } catch { return null; }
  }

  async function envoyer(x) {
    if (controle) return; // déjà parti
    const v = video(), r = reglages(), brouillon = r.mode === 'brouillon' && x.comptes.some((c) => c.platform === 'tiktok'), permis = { comment: r.comment, duet: r.duet, stitch: r.stitch };
    if (brouillon) copier(); if (x.date) retenir({ heure: heureLocale(x.date) });
    // Même vidéo, mêmes choix : même numéro de demande. Un deuxième appui ne poste jamais deux fois.
    const empreinte = JSON.stringify([x.comptes.map((c) => c.id), brouillon, x.texte, x.titre, x.date, permis]);
    envoi = envoi?.fichier === v.fichier ? envoi : { fichier: v.fichier, media: null }; envoi.demande = false; if (envoi.empreinte !== empreinte) { envoi.empreinte = empreinte; envoi.idem = crypto.randomUUID(); }
    controle = new AbortController(); const { signal } = controle, barre = el('progress', { max: 1, value: 0 }), dit = el('p', { ariaLive: 'polite', textContent: 'Préparation de l’envoi…' });
    const annuler = bouton('Annuler', () => controle?.abort(new DOMException('Annulé', 'AbortError')));
    const enCours = () => montrer(barre, dit, !envoi.demande && annuler, note('Garde cette page ouverte pendant l’envoi.')); envoi.etat = enCours; enCours();
    try { veille = await navigator.wakeLock?.request('screen'); } catch { /* facultatif */ }
    try {
      if (!envoi.media) {
        try { envoi.media = await televerser(v.fichier, { signal, progres: (p) => { barre.value = p; dit.textContent = `Envoi de la vidéo : ${Math.floor(p * 100)} %`; }, recue: () => { dit.textContent = 'Vidéo reçue, vérification…'; } }); }
        catch (e) { if (e.code !== 'bloque') throw e; envoi.media = await deposerAilleurs(v, signal); enCours(); }
      }
      // À partir d'ici, la publication est demandée : on ne propose plus d'annuler.
      barre.value = 1; dit.textContent = x.date ? 'Enregistrement de la date…' : 'Publication…'; envoi.demande = true; annuler.remove();
      const post = await api('/posts', { idem: envoi.idem, corps: corpsPost({ ...x, media: envoi.media, permis, brouillon, couverture: v.couverture, droits: v.droits }) }); envoi.post = post.id; noterFond(post.id, v.genre);
      if (x.date) terminer('C’est programmé', `Elle partira ${quand(x.date)}, même téléphone éteint.`, [], x.comptes, true); else await suivre(post, brouillon, x, dit);
    } catch (e) {
      envoi.etat = null; if (signal.aborted) { await suite(); return; }
      if (e.code === 'media_empty_or_corrupt') envoi.media = null;
      const relie = /reconnect|disconnected|read_only/.test(e.code), incertain = e.code === 'reseau' && envoi.media;
      montrer(erreur(e.message), incertain && note('La demande est peut-être passée. Regarde tes comptes avant de réessayer ; réessayer ici ne la poste pas deux fois.'),
        relie ? bouton('Relier de nouveau', () => relier(e.reseau ?? x.comptes[0].platform), true) : bouton('Réessayer', () => envoyer({ ...x, comptes: e.rates ?? x.comptes }), true), bouton('Revenir', suite));
    } finally { controle = null; veille?.release().catch(() => {}); }
  }
  // Un réseau peut réussir et l'autre échouer : on attend les deux et on dit le résultat de chacun.
  async function suivre(post, brouillon, x, dit) {
    const fin = Date.now() + 6 * 60000, nom = (j) => RESEAUX[j.platform]?.nom ?? j.platform;
    for (;;) {
      const l = post?.platforms ?? [], rate = l.filter((j) => j.status === 'failed' || j.status === 'cancelled'), finis = l.length && l.every((j) => ['published', 'failed', 'cancelled'].includes(j.status) || j.deferral);
      const pause = l.find((j) => j.hold); if (pause) throw Object.assign(new Refus(CAUSES.reconnect_required, { code: 'reconnect_required' }), { reseau: pause.platform });
      if (finis) {
        if (rate.length) { envoi.empreinte = ''; const ok = l.filter((j) => !rate.includes(j)); throw Object.assign(new Refus(`${ok.length ? `${ok.map(nom).join(' et ')} : c’est bon. ` : ''}${rate.map((j) => `${nom(j)} a refusé la vidéo : ${j.error?.message || 'aucune explication'}`).join('. ')}.`, { code: 'refus' }), { rates: x.comptes.filter((c) => rate.some((j) => j.accountId === c.id || j.platform === c.platform)) }); }
        const tard = l.find((j) => j.deferral);
        if (tard) terminer('En attente', `Tu as atteint la limite de ${nom(tard)} pour le moment. Elle partira toute seule${tard.deferral.estimatedPublishAt ? ` ${quand(tard.deferral.estimatedPublishAt)}` : ''}, même si tu fermes l’appli.`, l, x.comptes);
        else if (brouillon) terminer('Brouillon envoyé', 'Ouvre TikTok, puis Boîte de réception et Notifications système. La légende est copiée : colle-la, puis poste.', l, x.comptes);
        else terminer('C’est publié', 'Il faut parfois quelques minutes avant de la voir sur ton profil.', l, x.comptes);
        return;
      }
      if (Date.now() > fin) { terminer('Le traitement continue', 'C’est long mais la demande est bien passée. Tu peux fermer, la vidéo arrivera toute seule sur ton compte.', l, x.comptes); return; }
      if (l.some((j) => j.status === 'uploading' || j.status === 'processing')) dit.textContent = `${l.filter((j) => j.status !== 'published').map(nom).join(' et ')} traite${l.filter((j) => j.status !== 'published').length > 1 ? 'nt' : ''} la vidéo. Tu peux fermer l’appli, ça continue tout seul.`;
      await attendre(4000); try { post = await api(`/posts/${encodeURIComponent(envoi.post)}`); } catch (e) { if (e.status && e.status !== 429 && e.status < 500) throw e; }
    }
  }
  function terminer(titre, texte, jambes, comptes, prevu = false) {
    const liens = prevu ? [] : comptes.map((c, i) => { const url = lienDe(jambes.find((j) => j.platform === c.platform)), a = c.platform === 'tiktok' ? `https://www.tiktok.com/@${encodeURIComponent(nomCompte(c))}` : 'https://studio.youtube.com/'; return lien(url ? `Voir sur ${RESEAUX[c.platform].nom}` : c.platform === 'tiktok' ? 'Ouvrir mon profil TikTok' : 'Ouvrir ma chaîne YouTube', url ?? a, i ? 'second' : 'principal'); });
    envoi.etat = () => montrer(el('h3', { textContent: titre }), el('p', { textContent: texte }), ...liens, prevu && bouton('Voir le programme', () => { d.close(); voirProgramme(); }, true), bouton('Envoyer autrement', () => { envoi.etat = null; suite(); }), bouton('Fermer', () => d.close()));
    envoi.etat();
  }
  // Si le navigateur bloque l'envoi direct du fichier, Zernio donne une page où le déposer ; la suite reprend ici.
  async function deposerAilleurs(v, signal) {
    const u = await api('/media/upload-links', { corps: {}, idem: crypto.randomUUID(), signal });
    if (!/^https:\/\//.test(u.uploadUrl ?? '')) throw new Refus('Zernio n’a pas donné de page d’envoi.');
    const etat = note('J’attends la vidéo…');
    const vue = () => montrer(el('p', { textContent: 'Ton navigateur bloque l’envoi direct. Il reste deux gestes :' }),
      el('ol', { className: 'etapes' }, el('li', {}, el('a', { href: v.url, download: v.fichier.name, textContent: 'Télécharge la vidéo' }), '.'), el('li', {}, 'Ouvre ', lien('la page d’envoi', u.uploadUrl), ' et choisis-la.')),
      note('Reviens ici ensuite : la publication reprend toute seule.'), etat, bouton('Annuler', () => controle?.abort(new DOMException('Annulé', 'AbortError'))));
    envoi.etat = vue; vue();
    for (;;) {
      await attendre(4000, signal); if (document.hidden) continue;
      let x; try { x = await api(`/media/upload-links/${encodeURIComponent(u.id)}`, { signal }); } catch (e) { if (signal.aborted) throw e; if (e.status === 404 && Date.now() > Date.parse(u.expiresAt)) throw new Refus('La page d’envoi a expiré (30 minutes). Réessaie.'); continue; }
      const f = x.status === 'completed' && x.files.find((y) => y.type === 'video'); if (f) return f.url;
      if (x.status === 'completed') throw new Refus('Le fichier déposé n’est pas une vidéo. Réessaie.');
      if (x.status === 'expired') throw new Refus('La page d’envoi a expiré (30 minutes). Réessaie.');
    }
  }
  $('k-fermer').onclick = () => d.close();
  return { ouvrir, configurer, gerer, occupe: () => !!controle };
}
