// Page « Statistiques » : vues, j'aime, abonnés, note et détail de chaque vidéo. Les chiffres viennent de Zernio, qui relit les comptes au mieux toutes les 90 minutes ;
// avec une clé YouTube ou le relais TikTok, ceux de ces réseaux sont relus en direct toutes les 2 minutes tant que la page est ouverte.
import { LOCALE } from './langue.js?v=61';
import { RECITATEURS } from './donnees.js?v=61';
import { avis, ceQuiMarche, classer, lireLegende, meilleurs, noter } from './notes.js?v=61';
import { bilanDuJour, vuesParJour, lireReleves, minuit, MAX_VIDEOS, RECUL } from './journee.js?v=61';
import { completer, cleVideo } from './neuves.js?v=61';
import { idYoutube, lireChaine, lireYoutube } from './youtube.js?v=61';
import { adresseRelais, connecter, debrancher, idTiktok, lireTiktok } from './tiktok.js?v=61';
import { api, comptesRelies, lienDe, nomCompte, quand, reglages, retenir, RESEAUX } from './zernio.js?v=61';
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...enfants) => { const e = Object.assign(document.createElement(tag), props); e.append(...enfants.filter((x) => x || x === 0)); return e; };
const bouton = (t, onclick, classe = '') => el('button', { type: 'button', textContent: t, className: classe, onclick });
const note = (t) => el('p', { className: 'note', textContent: t });
const s = (n) => (n === null || n > 1 ? 's' : ''), JOUR = 864e5, iso = (d) => new Date(d).toISOString().slice(0, 10); // Zernio compte les jours en heure universelle
// 1 240 en entier (l'espace évite de confondre milliers et décimales d'une langue à l'autre), 15,4 k au-delà de dix mille ; un tiret quand le réseau ne donne pas le chiffre.
export const nombre = (n) => (n === null || n === undefined ? '–' : Math.abs(n) < 1e4 ? (LOCALE.startsWith('ar') ? String(Math.round(n)) : Math.round(n).toLocaleString('fr-FR')) : n.toLocaleString(LOCALE, { notation: 'compact', maximumSignificantDigits: 3 }));
const somme = (l, cle) => { const v = l.map((x) => x.metrics?.[cle]).filter((x) => typeof x === 'number'); return v.length ? v.reduce((a, b) => a + b, 0) : null; };
const jourDe = (t) => { const [y, m, d] = t.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const PERIODES = [[7, '7 jours'], [30, '30 jours'], [90, '3 mois'], [0, 'Depuis toujours']], VALEURS = [['views', 'vue'], ['likes', 'j’aime'], ['comments', 'commentaire'], ['shares', 'partage']];

const surPeriode = (j) => (j ? `sur ${PERIODES.find(([k]) => k === j)[1]}` : 'depuis toujours');
const DIRECT = 12e4, RELECTURE = 9e4, ESSAIS = 5; // chiffres en direct : toutes les 2 minutes. Après une relecture demandée à Zernio : 5 nouveaux essais, espacés de 90 s
/** app : { mots, configurer, sourates, nomTheme, nomFond, fondsPublies, duree(passage), semblable(video) } */
export function preparerStats(app) {
  const page = $('t-corps'), E = { jours: 30, reseau: '', tri: 'vues', ouverte: '', montrees: 20, formulaire: '', vue: 'videos', jour: 0, axe: 'voix', rang: 'aime' }, memo = new Map(); // memo : réponses gardées 5 minutes, par période
  const vide = () => ({ valeurs: new Map(), le: 0, lu: 0, erreur: '' });
  let tour = 0, vu = null, direct = vide(), directTT = vide(), minuterie = 0, essais = 0, prochain = 0;

  async function lireFenetre(qui, de, a, pages) {
    const l = []; let suite = '', demande = false;
    for (let k = 0; k < pages; k++) { const r = await api(`/metrics/posts?${qui}&fromDate=${iso(de)}&toDate=${iso(a)}&include=post&sort=published-desc&limit=100${suite}`); l.push(...(r.data ?? [])); demande ||= !!r.meta?.syncRequestedAccountIds?.length; if (!r.pagination?.hasMore || !r.pagination.nextCursor) break; suite = `&cursor=${encodeURIComponent(r.pagination.nextCursor)}`; }
    return { l, demande };
  }
  // Depuis toujours : Zernio donne un an à la fois. On remonte année par année, jusqu'à deux années vides de suite.
  let tout = null;
  async function lireTout(qui, force) {
    if (tout && tout.qui === qui && !force && Date.now() - tout.le < 6e5) return tout;
    const l = []; let demande = false, vides = 0, fin = Date.now();
    for (let an = 0; an < 12 && vides < 2; an++) { const de = fin - 364 * JOUR, r = await lireFenetre(qui, de, fin, 30); l.push(...r.l); demande ||= r.demande; vides = r.l.length ? 0 : vides + 1; fin = de - JOUR; }
    const vus = new Set(), uniques = l.filter((p) => { const c = p.externalPostId; if (!c) return true; if (vus.has(c)) return false; vus.add(c); return true; });
    return (tout = { qui, le: Date.now(), l: uniques, demande });
  }
  async function charger(jours, force) {
    const garde = memo.get(jours); if (garde && !force && Date.now() - garde.le < 3e5) return garde;
    const { comptes } = await comptesRelies(); if (!comptes.length) return { comptes, posts: [], brut: [], le: Date.now() };
    const qui = `accountId=${comptes.map((c) => encodeURIComponent(c.id)).join(',')}`, fenetre = `${qui}&fromDate=${iso(Date.now() - ((jours || 90) - 1) * JOUR)}&toDate=${iso(Date.now())}`; // abonnés et vues par jour : 90 jours au plus chez Zernio
    const lirePosts = async () => { if (!jours) { const x = await lireTout(qui); return { l: x.l, demande: x.demande }; } return lireFenetre(qui, Date.now() - (jours - 1) * JOUR, Date.now(), 4); };
    // Les abonnés et les jours sont un plus : s'ils manquent, la liste des vidéos s'affiche quand même.
    // Zernio ne relit les abonnés qu'une fois par jour. TikTok sait les donner sur le moment, pas YouTube : là, on affiche la date du relevé.
    const vifsTiktok = Promise.all(comptes.filter((c) => c.platform === 'tiktok').map((c) => api(`/metrics/insights?accountId=${encodeURIComponent(c.id)}&metrics=follower_count`).then((r) => [c.id, r.data?.[0]?.metrics?.follower_count]).catch(() => [c.id]))).then((l) => new Map(l));
    if (force) tout = null;
    const total = lireTout(qui).catch(() => null);
    const [posts, prevues, abonnes, parJour] = await Promise.all([lirePosts(), api('/posts?status=scheduled&limit=100&fields=scheduledFor').then((r) => (r.data ?? []).length).catch(() => null),
      api(`/metrics/accounts?${fenetre}&metrics=followers,followersGrowth&granularity=total&groupBy=account`).then((r) => r.data ?? []).catch(() => []),
      !jours ? [] : api(`/metrics/accounts?${fenetre}&metrics=${VALEURS.map(([k]) => k)}&granularity=day&groupBy=platform&attribution=received&limit=100`).then(async (r) => { const l = r.data ?? []; for (let c = r.pagination; c?.hasMore && c.nextCursor && l.length < 400;) { const x = await api(`/metrics/accounts?${fenetre}&metrics=${VALEURS.map(([k]) => k)}&granularity=day&groupBy=platform&attribution=received&limit=100&cursor=${encodeURIComponent(c.nextCursor)}`); l.push(...(x.data ?? [])); c = x.pagination; } return l; }).catch(() => [])]);
    const vifs = await vifsTiktok; for (const a of abonnes) { const n = vifs.get(a.accountId); if (typeof n === 'number' && a.metrics) { a.metrics.followers = n; a.direct = true; } else a.releve = comptes.find((c) => c.id === a.accountId)?.followersLastUpdated; }
    const T = await total, res = { comptes, posts: posts.l, brut: posts.l, depuis: jours ? new Date(`${iso(Date.now() - (jours - 1) * JOUR)}T00:00`).getTime() : 0, prevues, entier: T?.l, demande: posts.demande, abonnes, parJour, le: Date.now() }; memo.set(jours, res); return res;
  }

  async function ouvrir(force = false) {
    const n = ++tour;
    if (!reglages().cle) { page.replaceChildren(el('p', { textContent: 'Vois tes vues, tes j’aime et tes abonnés sur TikTok et YouTube, vidéo par vidéo.' }), bouton('Relier mes comptes', () => app.configurer(() => ouvrir()), 'principal'), note('C’est gratuit pour 2 comptes, sans carte bancaire.')); return; }
    if (!memo.get(E.jours) || force) page.replaceChildren(...(memo.get(E.jours) ? [...page.children] : [periodes(), note('Lecture des statistiques…')]));
    page.ariaBusy = 'true';
    essais = 0;
    try { const d = await charger(E.jours, force); await Promise.all([lireTous(d, force), mesurer(d)]); if (n === tour) { rendre(d); suivre(); } }
    catch (e) { if (n === tour) page.replaceChildren(periodes(), el('p', { className: 'erreur', textContent: e.message, role: 'alert' }), bouton('Réessayer', () => ouvrir(true)), ...(e.code === 'invalid_credentials' ? [bouton('Changer de clé', () => { retenir({ cle: '' }); app.configurer(() => ouvrir(true)); })] : [])); }
    finally { if (n === tour) page.ariaBusy = 'false'; }
  }
  // En direct : remplace les chiffres de Zernio, vidéo par vidéo. En cas d'échec, ceux de Zernio restent et la cause s'affiche.
  // La liste, elle, se complète avec ce qui vient de sortir : envois de Zernio, chaîne YouTube, compte TikTok.
  let envois = { l: [], le: 0 }, chaine = { videos: [], le: 0, id: '' };
  async function lireEnvois(force) {
    if (!force && Date.now() - envois.le < 6e4) return;
    const l = await Promise.all(['published', 'partial'].map((x) => api(`/posts?status=${x}&limit=100`).then((r) => r.data ?? []).catch(() => null))); if (l[0]) envois = { l: l.flatMap((x) => x ?? []), le: Date.now() };
  }
  async function lireDirect(d, force) {
    if (!d.comptes.length) return;
    await Promise.all([lireEnvois(force), listeYoutube(d, force), listeTiktok(force)]);
    const listes = { youtube: chaine.videos, tiktok: directTT.videos ?? [] };
    abonnesYoutube(d); d.posts = completer(d.brut, envois.l, listes, d.comptes, d.depuis);
    d.toutes = d.posts; if (d.entier) { const l = d.toutes = completer(d.entier, envois.l, listes, d.comptes); d.tout = { nb: new Set(l.map(cleVideo)).size, premiere: l.map((p) => p.publishedAt).filter(Boolean).sort()[0] }; }
    for (const p of new Set([...d.posts, ...d.toutes])) poser(p, directTT.valeurs.get(idTiktok(p)));
    await directYoutube(d, force);
  }
  // Le nombre d'abonnés YouTube vient de la clé ; l'évolution affichée suit le même écart.
  function abonnesYoutube(d) {
    const n = chaine.abonnes, c = d.comptes.find((x) => x.platform === 'youtube'); if (typeof n !== 'number' || !c || !d.abonnes) return;
    let a = d.abonnes.find((x) => x.platform === 'youtube'); if (!a) d.abonnes.push(a = { ...c, accountId: c.id, metrics: {} });
    const avant = a.metrics?.followers; a.metrics = { ...a.metrics, followers: n }; if (typeof avant === 'number' && typeof a.metrics.followersGrowth === 'number') a.metrics.followersGrowth += n - avant; a.releve = null; a.direct = true;
  }
  async function listeYoutube(d, force) {
    const cle = reglages().ytCle, c = d.comptes.find((x) => x.platform === 'youtube'); if (!cle || !c) { chaine = { videos: [], le: 0, id: '' }; return; }
    if (!force && Date.now() - chaine.le < DIRECT - 5e3) return;
    try { const r = await lireChaine({ chaine: chaine.id, video: d.brut.map(idYoutube).find(Boolean), nom: nomCompte(c) }, cle, chaine.videos.length ? 1 : 10), m = new Map([...r.videos, ...chaine.videos].map((v) => [v.id, v])); chaine = { videos: [...m.values()], le: Date.now(), id: r.chaine, abonnes: r.abonnes }; }
    catch (e) { direct = { ...direct, erreur: e.message }; }
  }
  const poser = (p, v) => { if (!v) return; p.metrics = { ...p.metrics, ...Object.fromEntries(['views', 'likes', 'comments', 'shares'].filter((k) => typeof v[k] === 'number').map((k) => [k, v[k]])) }; if (v.views !== null) p.syncStatus = 'synced'; p.duree = v.duree; };
  async function listeTiktok(force) {
    const r = reglages().relais; if (!r?.cle) { directTT = vide(); return; }
    if (force || Date.now() - directTT.lu > DIRECT - 5e3) { try { directTT = { ...await lireTiktok(r), lu: Date.now(), erreur: '' }; } catch (e) { directTT = { ...directTT, lu: Date.now(), erreur: e.message, code: e.code }; } }
  }
  async function directYoutube(d, force) {
    const cle = reglages().ytCle; if (!cle) { direct = vide(); return; }
    const ids = [...new Set([...d.posts, ...d.toutes].map(idYoutube).filter(Boolean))]; if (!ids.length) return;
    if (force || Date.now() - direct.le > DIRECT - 5e3 || ids.some((i) => !direct.valeurs.has(i))) {
      try { direct = { valeurs: new Map([...direct.valeurs, ...await lireYoutube(ids, cle)]), le: Date.now(), erreur: '' }; } catch (e) { direct = { ...direct, erreur: e.message }; }
    }
    for (const p of new Set([...d.posts, ...d.toutes])) poser(p, direct.valeurs.get(idYoutube(p)));
  }
  // Les relevés servent à la courbe et à la journée : un seul calcul, donc un seul chiffre par jour.
  let releves = null; const DEBUT = () => minuit(RECUL + 2);
  const vif = (p) => (p.platform === 'tiktok' ? !directTT.erreur && directTT.valeurs.has(idTiktok(p)) : !direct.erreur && direct.valeurs.has(idYoutube(p)));
  async function lireTous(d, force) {
    await lireDirect(d, force); if (!d.toutes?.length) return;
    try { const de = DEBUT(); releves = { m: await lireReleves(d.toutes, de, force), de }; d.sansReleves = ''; } catch (e) { d.sansReleves = e.message; }
  }
  // Passage, voix, thème et durée de chaque vidéo, une fois par lecture.
  const mesurer = (d) => { const fonds = app.fondsPublies(); for (const p of d.posts) p.fond = fonds.get(p.postId); return Promise.all(d.posts.map(async (p) => { p.vient ??= lireLegende(p.post?.content, app.sourates()); p.estimee ??= await app.duree(p.vient).catch(() => null); })); };
  // Tant que la page est ouverte : les chiffres en direct toutes les 2 minutes, et Zernio de nouveau s'il était en train de relire les comptes.
  function suivre() {
    clearTimeout(minuterie); prochain = Math.min(vu?.demande && essais < ESSAIS ? RELECTURE : Infinity, DIRECT);
    minuterie = setTimeout(async () => {
      if ($('v-stats').hidden) return; // une nouvelle ouverture de la page relance tout
      if (document.hidden || E.formulaire) { suivre(); return; }
      const n = tour, jours = E.jours; let d = vu;
      if (vu?.demande && essais < ESSAIS) { essais++; try { d = await charger(jours, true); } catch { /* la lecture précédente reste affichée ; « Actualiser » montrera la cause */ } }
      if (d) { await Promise.all([lireTous(d, false), mesurer(d)]); if (n === tour && !$('v-stats').hidden) { const y = scrollY; rendre(d); scrollTo(0, y); } }
      if (n === tour) suivre();
    }, prochain);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('v-stats').hidden && vu && !E.formulaire && reglages().cle && Date.now() - Math.max(vu.le, direct.le, directTT.lu) > DIRECT) ouvrir(); });
  const segments = (l, vaut, change) => el('div', { className: 'segments' }, ...l.map(([k, t]) => { const b = bouton(t, () => change(k)); b.ariaPressed = String(k === vaut); return b; }));
  const liste = (nom, l, vaut, change) => { const x = el('select', { ariaLabel: nom, onchange: () => change(x.value) }, ...l.map(([k, t]) => el('option', { value: k, textContent: t, selected: k === vaut }))); return x; };
  const periodes = (...autres) => el('div', { className: 'filtrages' }, liste('Période', PERIODES, E.jours, (k) => { E.jours = +k; E.montrees = 20; ouvrir(); }), ...autres);

  // Une vidéo envoyée sur deux réseaux ne fait qu'une ligne.
  function videos(d) {
    const m = new Map(), notes = noter(d.posts);
    for (const p of d.posts) { if (E.reseau && p.platform !== E.reseau) continue; const cle = cleVideo(p); m.set(cle, [...(m.get(cle) ?? []), p]); }
    const l = [...m].map(([cle, ps]) => ({ cle, ps, date: ps.map((p) => p.publishedAt).filter(Boolean).sort()[0] ?? '', titre: (ps.map((p) => p.post?.content).find(Boolean) ?? '').split('\n')[0].trim() || 'Vidéo sans légende', vignette: ps.map((p) => p.post?.thumbnailUrl).find(Boolean), ...Object.fromEntries(VALEURS.map(([k]) => [k, somme(ps, k)])), ...jugement(ps, notes) }));
    return l.sort((a, b) => (E.tri === 'vues' ? (b.views ?? -1) - (a.views ?? -1) : E.tri === 'note' ? (b.note ?? -1) - (a.note ?? -1) : 0) || b.date.localeCompare(a.date));
  }

  // Sur deux réseaux, la note de la ligne est la moyenne des deux ; le détail donne celle de chacun.
  function jugement(ps, notes) {
    const l = ps.map((p) => notes.get(p)), n = l.filter((x) => typeof x?.note === 'number'), vient = ps.map((p) => p.vient).find((x) => x?.sourate) ?? ps[0].vient ?? {};
    return { notes, ...vient, fond: ps[0].fond, duree: ps.map((p) => p.duree ?? p.estimee).find((x) => x > 0) ?? null, vues: somme(ps, 'views') ?? 0, note: n.length ? Math.round(n.reduce((a, x) => a + x.note, 0) / n.length) : null, provisoire: n.some((x) => x.provisoire), attente: l[0]?.attente };
  }
  const pastille = (n, provisoire) => { const [genre, mot] = provisoire ? ['neuf', 'Provisoire'] : avis(n), x = el('span', { className: 'note-video' }, el('b', { textContent: String(n) }), el('small', { textContent: mot })); x.dataset.genre = genre; x.title = provisoire ? 'Note provisoire' : 'Note sur 100'; return x; };
  function marche(l) {
    const { axes, mures, jeunes } = ceQuiMarche(l, { nomTheme: app.nomTheme, nomFond: app.nomFond }); if (l.length < 3) return [];
    return [el('details', { className: 'marche', open: E.marche !== false, ontoggle: (e) => { E.marche = e.currentTarget.open; } }, el('summary', { textContent: 'Ce qui marche chez toi' }),
      ...(axes.length ? axes.map((a) => el('div', {}, el('h4', { textContent: a.nom }), el('ul', {}, ...a.groupes.map((g) => { const b = el('i'); b.style.width = `${g.note}%`; return el('li', {}, el('span', { textContent: g.nom }), el('b', { textContent: String(g.note) }), el('span', { className: 'jauge', ariaHidden: 'true' }, b), el('small', { textContent: `${g.n} vidéos, ${nombre(Math.round(g.vues))} vue${s(g.vues)} en général` })); }))))
        : [note('Pas encore assez de vidéos pour comparer. Il en faut au moins 3 de chaque sorte, publiées depuis plus de 48 heures.')]),
      (axes.length || jeunes) && note([axes.length ? `Notes moyennes de ${mures} vidéos. C’est une piste, pas une preuve : l’heure, le jour ou le passage ont pu jouer aussi.` : '', jeunes ? `${jeunes} vidéo${s(jeunes)} de moins de 48 heures ne compte${jeunes > 1 ? 'nt' : ''} pas encore.` : ''].filter(Boolean).join(' ')))];
  }
  // Onglet « Journée » : d'où viennent les vues d'un jour, vidéo par vidéo.
  const signe = (n) => `${n < 0 ? '−' : n ? '+' : ''}${nombre(Math.abs(n))}`, nomDuJour = (n) => (n === 0 ? 'Aujourd’hui' : n === 1 ? 'Hier' : ((t) => t[0].toUpperCase() + t.slice(1))(new Date(minuit(n)).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })));
  let demande = 0;
  function journee(d, encore) {
    const n = E.jour, de = minuit(n + 2), aller = (k) => { E.jour = k; E.montrees = 20; encore(); }, avant = bouton('‹', () => aller(n + 1)), apres = bouton('›', () => aller(n - 1)); avant.ariaLabel = 'Jour précédent'; apres.ariaLabel = 'Jour suivant'; avant.disabled = n >= RECUL; apres.disabled = n === 0;
    const zone = el('div', { className: 'journee' }), tete = el('div', { className: 'choix-jour' }, avant, el('b', { textContent: nomDuJour(n) }), apres);
    const peindre = (m) => zone.replaceChildren(tete, ...contenuDuJour(d, m, n, encore));
    if (releves && releves.de <= de) peindre(releves.m); else zone.replaceChildren(tete, note('Lecture des relevés…'));
    const moi = ++demande, large = Math.min(de, DEBUT());
    lireReleves(d.toutes, large).then((m) => { const change = releves?.m !== m; releves = { m, de: large }; if (moi === demande && zone.isConnected && (change || !zone.querySelector('.bilan'))) peindre(m); })
      .catch((e) => { if (moi === demande && zone.isConnected) zone.replaceChildren(tete, el('p', { className: 'erreur', role: 'alert', textContent: e.message }), bouton('Réessayer', encore)); });
    return zone;
  }
  function contenuDuJour(d, m, n, encore) {
    const b = bilanDuJour(d.toutes.filter((p) => !E.reseau || p.platform === E.reseau), m, n, vif), ecart = b.veille && b.total.views - b.veille.views, somme = b.lignes.reduce((a, v) => a + Math.max(0, v.gain.views), 0);
    const contre = n === 0 ? 'par rapport à hier à la même heure' : 'par rapport à la veille';
    return [el('section', { className: 'bilan' }, el('div', { className: 'grand' }, el('b', { textContent: signe(b.total.views) }), el('span', { textContent: `vue${s(b.total.views)} ${n === 0 ? 'depuis minuit' : 'dans la journée'}` })),
      b.veille && el('p', { className: 'ecart' }, el('b', { textContent: `${signe(ecart)} vue${s(Math.abs(ecart))}` }), ' ', el('span', { textContent: contre })),
      el('div', { className: 'trois' }, ...VALEURS.slice(1).map(([k, nom]) => el('div', {}, el('b', { textContent: signe(b.total[k]) }), el('span', { textContent: `${nom}${nom.startsWith('j') ? '' : s(b.total[k])}` }))))),
      el('h3', { textContent: 'D’où viennent ces vues' }),
      b.lignes.length ? el('ul', { className: 'prevues films' }, ...b.lignes.slice(0, E.montrees).map((v) => ligneDuJour(v, n, somme))) : el('p', { className: 'vide', textContent: 'Aucune vidéo n’a gagné de vues ce jour-là.' }),
      ...(b.lignes.length > E.montrees ? [bouton(`Voir les ${Math.min(20, b.lignes.length - E.montrees)} suivantes`, () => { E.montrees += 20; encore(); })] : []),
      ...[b.calmes ? `${b.calmes} autre${s(b.calmes)} vidéo${s(b.calmes)} sans nouvelle vue.` : '', b.inconnues ? `${b.inconnues} publication${s(b.inconnues)} sans relevé assez proche de minuit : pas comptée${s(b.inconnues)}.` : '', d.toutes.length > MAX_VIDEOS ? `Seules les ${MAX_VIDEOS} dernières publications sont relevées.` : '', b.flou ? 'Certains chiffres sont estimés, car les relevés autour de minuit étaient espacés.' : ''].filter(Boolean).map(note)];
  }
  const publiee = (t) => { const x = new Date(t), a = x.getFullYear() !== new Date().getFullYear(); return `Publiée ${x >= minuit(0) ? 'aujourd’hui' : x >= minuit(1) ? 'hier' : `le ${x.toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short', ...(a && { year: 'numeric' }) })}`} à ${heure(t)}`; };
  function ligneDuJour(v, n, somme) {
    const date = v.ps.map((x) => x.p.publishedAt).sort()[0], titre = (v.ps.map((x) => x.p.post?.content).find(Boolean) ?? '').split('\n')[0].trim() || 'Vidéo sans légende', src = v.ps.map((x) => x.p.post?.thumbnailUrl).find(Boolean), part = somme ? Math.round((Math.max(0, v.gain.views) / somme) * 100) : 0, i = el('i'); i.style.width = `${part}%`;
    const image = src ? el('img', { src, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer', onerror: (e) => e.target.replaceWith(el('i', { className: 'sans' })) }) : el('i', { className: 'sans' });
    return el('li', { className: 'du-jour' }, image, el('div', { className: 'texte' }, el('b', { textContent: titre, translate: false }), el('small', { textContent: publiee(date) }), !v.nouvelle && el('small', { textContent: `${nombre(v.avant)} → ${nombre(v.apres)} vues` }),
      !E.reseau && el('span', { className: 'reseaux' }, ...v.ps.map((x) => { const y = el('span', { textContent: `${RESEAUX[x.p.platform]?.nom ?? x.p.platform} ${signe(x.gain.views)}`, translate: false }); y.dataset.reseau = x.p.platform; return y; })),
      (v.gain.likes || v.gain.comments) ? el('small', { textContent: `${signe(v.gain.likes)} j’aime, ${signe(v.gain.comments)} commentaire${s(v.gain.comments)}` }) : null,
      !v.nouvelle && typeof v.veille === 'number' && el('small', { textContent: `${n === 0 ? 'Hier à la même heure' : 'La veille'} : ${signe(v.veille)}` })),
    el('div', { className: 'valeur' }, el('b', { textContent: signe(v.gain.views) }), el('small', { textContent: `vue${s(Math.abs(v.gain.views))}` }), el('small', { textContent: `${part} %` })), el('span', { className: 'jauge', ariaHidden: 'true' }, i));
  }
  // Onglet « Classements » : qui et quoi plaît le plus.
  const AXES = [['voix', 'Récitateurs'], ['sourate', 'Sourates'], ['passage', 'Passages'], ['theme', 'Thèmes'], ['fond', 'Fonds']], RANGS = [['aime', 'J’aime'], ['vues', 'Vues'], ['note', 'Note']];
  const nomDe = (g) => {
    if (E.axe === 'voix') return RECITATEURS.find((r) => r.id === g.cle)?.nom ?? g.cle; if (E.axe === 'theme') return app.nomTheme(g.cle); if (E.axe === 'fond') return app.nomFond(g.cle);
    const { sourate, de, a } = g.vient, nom = app.sourates()[sourate - 1].nom; return E.axe === 'sourate' ? nom : `${nom}, ${de === a ? `verset ${de}` : `versets ${de} à ${a}`}`;
  };
  function classements(d, l, encore) {
    const posts = d.posts.filter((p) => !E.reseau || p.platform === E.reseau), g = classer(posts, noter(d.posts), E.axe, E.rang), max = Math.max(1, ...g.map((x) => x[E.rang] ?? 0)), jeunes = l.filter((v) => Date.now() - new Date(v.date) < 48 * 36e5).length;
    const dit = (x) => (E.rang === 'note' ? String(Math.round(x.note ?? 0)) : nombre(Math.round(x[E.rang] ?? 0))), unite = (x) => (E.rang === 'note' ? 'sur 100' : E.rang === 'vues' ? `vue${s(x.vues ?? 0)}` : 'j’aime');
    const axes = segments(AXES, E.axe, (k) => { E.axe = k; encore(); }); axes.classList.add('cinq');
    return [axes, segments(RANGS, E.rang, (k) => { E.rang = k; encore(); }),
      g.length ? el('ol', { className: 'classement' }, ...g.slice(0, 20).map((x, k) => { const b = el('i'); b.style.width = `${Math.round(((x[E.rang] ?? 0) / max) * 100)}%`; return el('li', {}, el('span', { className: 'rang', textContent: String(k + 1) }), el('span', { className: 'qui' }, el('b', { textContent: nomDe(x) }), el('small', { textContent: `${x.n} vidéo${s(x.n)}${x.n < 3 ? ', à confirmer' : ''}` })), el('span', { className: 'valeur' }, el('b', { textContent: dit(x) }), el('small', { textContent: unite(x) })), el('span', { className: 'jauge', ariaHidden: 'true' }, b)); }))
        : el('p', { className: 'vide', textContent: E.axe === 'passage' ? 'Aucun passage à classer pour l’instant. Les sourates entières sont dans Sourates.' : E.axe === 'fond' ? 'Rien à classer pour l’instant. L’appli retient le fond des vidéos envoyées depuis la version 46.' : 'Rien à classer pour l’instant. Il faut des vidéos de plus de 48 heures.' }),
      note(['Moyenne par publication.', jeunes ? `${jeunes} vidéo${s(jeunes)} de moins de 48 heures ne compte${jeunes > 1 ? 'nt' : ''} pas encore.` : ''].filter(Boolean).join(' ')), ...essayer(l)];
  }
  // « À essayer ensuite » : un passage jamais fait, avec le meilleur récitateur, le meilleur thème et la meilleure durée.
  function essayer(l) {
    const m = meilleurs(l), points = [m.voix && RECITATEURS.find((r) => r.id === m.voix).nom, m.theme && app.nomTheme(m.theme), m.fond && app.nomFond(m.fond), m.tranche].filter(Boolean);
    return [el('section', { className: 'cle-yt pile' }, el('h3', { textContent: 'À essayer ensuite' }), ...(points.length ? [note('Un passage que tu n’as jamais fait, avec ce qui a les meilleures notes chez toi :'), el('ul', { className: 'points' }, ...points.map((t) => el('li', { textContent: t }))), ...lancer('Proposer une vidéo', m)] : [note('Il faut au moins deux groupes de 3 vidéos, par exemple deux récitateurs, pour savoir ce qui marche le mieux.')]))];
  }
  // Clé YouTube : facultative, saisie ici.
  const heure = (t) => new Date(t).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  function enDirect(encore) {
    const cle = reglages().ytCle;
    if (cle) return direct.erreur ? [el('p', { className: 'erreur', role: 'alert', textContent: `YouTube en direct : ${direct.erreur} ${direct.le ? `Les chiffres YouTube affichés datent de ${heure(direct.le)}.` : 'En attendant, ce sont les chiffres de Zernio.'}` })] : [];
    if (E.formulaire !== 'youtube') return [bouton('YouTube en direct', () => { E.formulaire = 'youtube'; encore(); })];
    const i = el('input', { type: 'text', autocomplete: 'off', spellcheck: false, placeholder: 'Colle ta clé YouTube', ariaLabel: 'Clé YouTube' }), dit = el('p', { className: 'erreur', role: 'alert', hidden: true });
    const garder = bouton('Enregistrer la clé', async () => {
      const k = i.value.trim(); if (!k) return; garder.disabled = true; dit.hidden = true;
      try { await lireYoutube([vu?.posts.map(idYoutube).find(Boolean) ?? 'dQw4w9WgXcQ'], k); retenir({ ytCle: k }); E.formulaire = ''; ouvrir(true); } catch (e) { dit.textContent = e.message; dit.hidden = false; garder.disabled = false; }
    }, 'principal');
    return [el('section', { className: 'cle-yt pile' }, el('h3', { textContent: 'YouTube en direct' }), note('Avec une clé gratuite de Google, sans carte bancaire, tes vues YouTube sont relues toutes les 2 minutes. Elle reste dans ton navigateur.'),
      el('ol', {}, ...['Ouvre Google Cloud avec le bouton ci-dessous et choisis un projet, ou crées-en un.', 'Touche « Activer » sur la page YouTube Data API v3.', 'Va dans « Identifiants », puis « Créer des identifiants » et « Clé API ».', 'Limite la clé à YouTube Data API v3 et au site https://awabeleperdu.github.io/*', 'Copie la clé et colle-la ici.'].map((t) => el('li', { textContent: t }))),
      el('a', { href: 'https://console.cloud.google.com/apis/library/youtube.googleapis.com', target: '_blank', rel: 'noopener', className: 'bouton', textContent: 'Ouvrir Google Cloud' }), i, dit, garder, bouton('Annuler', () => { E.formulaire = ''; encore(); }))];
  }
  // Relais TikTok : facultatif, son adresse se colle ici une seule fois.
  function tiktokDirect(encore) {
    const r = reglages().relais, souci = app.retourTiktok(), reconnecter = async (b, url, dit) => { b.disabled = true; dit.hidden = true; try { await connecter(url); } catch (e) { dit.textContent = e.message; dit.hidden = false; b.disabled = false; } }, plainte = (t = '') => el('p', { className: 'erreur', role: 'alert', textContent: t, hidden: !t });
    if (r?.cle) {
      const dit = plainte(), refaire = ['a_relier', 'cle'].includes(directTT.code) && directTT.erreur, b = refaire && bouton('Reconnecter TikTok', () => reconnecter(b, r.url, dit), 'principal');
      return [directTT.erreur ? plainte(`TikTok en direct : ${directTT.erreur} ${directTT.le ? `Les chiffres TikTok affichés datent de ${heure(directTT.le)}.` : 'En attendant, ce sont les chiffres de Zernio.'}`) : null, b, b && dit].filter(Boolean);
    }
    if (E.formulaire !== 'tiktok') return [souci && plainte(souci), bouton('TikTok en direct', () => { E.formulaire = 'tiktok'; encore(); })].filter(Boolean);
    const i = el('input', { type: 'url', autocomplete: 'off', spellcheck: false, placeholder: 'https://relais-tiktok…workers.dev', ariaLabel: 'Adresse du relais' }), dit = plainte();
    const aller = bouton('Connecter TikTok', () => { const u = adresseRelais(i.value); if (!u) { dit.textContent = 'Colle l’adresse complète du relais, qui commence par https://'; dit.hidden = false; return; } reconnecter(aller, u, dit); }, 'principal');
    return [el('section', { className: 'cle-yt pile' }, el('h3', { textContent: 'TikTok en direct' }), note('Il faut ton propre relais, gratuit, chez Cloudflare. Colle son adresse, puis accepte sur l’écran de TikTok.'), i, dit, aller, bouton('Annuler', () => { E.formulaire = ''; encore(); }))];
  }

  function rendre(d) {
    vu = d;
    if (!d.comptes.length) { page.replaceChildren(el('p', { textContent: 'Aucun compte TikTok ou YouTube n’est relié à cette clé.' }), bouton('Relier mes comptes', () => app.configurer(() => ouvrir(true)), 'principal')); return; }
    const l = videos(d), jours = d.parJour.filter((x) => !E.reseau || x.platform === E.reseau), res = [...new Set(d.comptes.map((c) => c.platform))], encore = () => rendre(d);
    // Le total de la période compte aussi les vues arrivées sur d'anciennes vidéos. Il ne peut pas être sous la somme des vidéos listées.
    const total = Object.fromEntries(VALEURS.map(([k]) => { const a = somme(jours, k), b = somme(l.flatMap((v) => v.ps), k); return [k, a === null ? b : b === null ? a : Math.max(a, b)]; }));
    const maj = d.posts.map((p) => p.lastSyncedAt).filter(Boolean).sort().at(-1);
    const chiffre = ([k, nom]) => el('div', {}, el('b', { textContent: nombre(total[k]) }), el('span', { textContent: `${nom}${nom.startsWith('j') ? '' : s(total[k])}` }));
    const pied = () => [note([maj ? '' : 'Les premiers chiffres arrivent en général dans les deux heures.', d.demande ? 'Une mise à jour est en cours, la page se relit toute seule.' : res.length && res.every((r) => (r === 'youtube' ? reglages().ytCle && !direct.erreur : reglages().relais?.cle && !directTT.erreur)) ? 'Les chiffres viennent de TikTok et de YouTube, en direct.' : 'Zernio relit tes comptes toutes les 90 minutes au mieux, parfois après plusieurs heures.'].filter(Boolean).join(' ')), ...(res.includes('youtube') ? enDirect(encore) : []), ...(res.includes('tiktok') ? tiktokDirect(encore) : []), ...(d.sansReleves ? [el('p', { className: 'erreur', role: 'alert', textContent: `Vues par jour en retard : ${d.sansReleves}` })] : []), bouton('Actualiser', (e) => { e.currentTarget.textContent = 'Lecture des statistiques…'; e.currentTarget.disabled = true; ouvrir(true); })];
    const parReseau = res.length > 1 ? [liste('Réseau', [['', 'Tous les réseaux'], ...res.map((r) => [r, RESEAUX[r].nom])], E.reseau, (k) => { E.reseau = k; encore(); })] : [];
    const haut = [segments([['videos', 'Vidéos'], ['jour', 'Journée'], ['classements', 'Classements']], E.vue, (k) => { E.vue = k; E.montrees = 20; if (k === 'jour') E.jour = 0; encore(); scrollTo(0, 0); }), E.vue === 'jour' ? parReseau.length ? el('div', { className: 'filtrages' }, ...parReseau) : '' : periodes(...parReseau)];
    haut.push(fraicheur(d));
    if (E.vue === 'jour') { page.replaceChildren(...haut, journee(d, encore), ...pied()); return; }
    if (E.vue === 'classements') { page.replaceChildren(...haut, ...classements(d, l, encore), ...pied()); return; }
    page.replaceChildren(...haut,
      el('section', { className: 'bilan' }, el('div', { className: 'grand' }, el('b', { textContent: nombre(total.views) }), el('span', { textContent: `vue${s(total.views)} ${surPeriode(E.jours)}` })), ...graphique(jours, d), el('div', { className: 'trois' }, ...VALEURS.slice(1).map(chiffre))),
      publications(d, l),
      ...marche(l),
      ...(d.abonnes.some((a) => a.metrics?.followers != null && (!E.reseau || a.platform === E.reseau)) ? [el('h3', { textContent: 'Abonnés' }), el('ul', { className: 'prevues abonnes' }, ...d.abonnes.filter((a) => a.metrics?.followers != null && (!E.reseau || a.platform === E.reseau)).map(ligneAbonnes))] : []),
      el('h3', { textContent: `${l.length} vidéo${s(l.length)}` }), ...(l.length > 1 ? [segments([['vues', 'Les plus vues'], ['note', 'Les mieux notées'], ['date', 'Les plus récentes']], E.tri, (k) => { E.tri = k; encore(); })] : []),
      l.length ? el('ul', { className: 'prevues films' }, ...l.slice(0, E.montrees).map((v) => ligneVideo(v, encore))) : el('p', { className: 'vide', textContent: 'Aucune vidéo publiée sur cette période.' }),
      ...(l.length > E.montrees ? [bouton(`Voir les ${Math.min(20, l.length - E.montrees)} suivantes`, () => { E.montrees += 20; encore(); })] : []),
      ...pied());
  }
  // Dernière actualisation de chaque réseau : l'heure du direct, sinon celle du dernier relevé de Zernio.
  function fraicheur(d) {
    const vif = { youtube: reglages().ytCle && !direct.erreur && direct.le, tiktok: reglages().relais?.cle && !directTT.erreur && directTT.le };
    return el('dl', { className: 'fraicheur', ariaLabel: 'Dernière actualisation' }, ...[...new Set(d.comptes.map((c) => c.platform))].filter((r) => !E.reseau || r === E.reseau).map((r) => {
      const z = d.posts.filter((p) => p.platform === r).map((p) => p.lastSyncedAt).filter(Boolean).sort().at(-1);
      return el('div', { className: vif[r] ? 'vif' : '' }, el('dt', { textContent: RESEAUX[r]?.nom ?? r, translate: false }), el('dd', { textContent: vif[r] ? `En direct, actualisé à ${heure(vif[r])}` : z ? `Actualisé ${quand(z)}` : 'Pas encore actualisé' }));
    }));
  }
  // Combien de vidéos sont parties : aujourd'hui, cette semaine, sur la période, par réseau, et celles qui attendent.
  function publications(d, l) {
    const jourDeV = (v) => { const x = new Date(v.date); x.setHours(0, 0, 0, 0); return +x; }, auj = new Date().setHours(0, 0, 0, 0), datees = l.filter((v) => v.date), jours = new Set(datees.map(jourDeV)), depuis = (n) => datees.filter((v) => jourDeV(v) > auj - n * JOUR).length;
    let suite = 0; for (let k = jours.has(auj) ? 0 : 1; ; k++) { const x = new Date(auj); x.setDate(x.getDate() - k); if (!jours.has(+x)) break; suite++; }
    const reseaux = [...new Set(d.comptes.map((c) => c.platform))].filter((r) => !E.reseau || r === E.reseau).map((r) => [RESEAUX[r].nom, d.posts.filter((p) => p.platform === r).length]);
    const case_ = (n, t) => el('div', {}, el('b', { textContent: nombre(n) }), el('span', { textContent: t }));
    return el('section', { className: 'publications' }, el('h3', { textContent: 'Vidéos publiées' }), el('div', { className: 'cases' }, case_(depuis(1), 'aujourd’hui'), case_(depuis(7), 'en 7 jours'), ...(E.jours > 7 ? [case_(l.length, surPeriode(E.jours))] : []), ...(d.tout ? [case_(d.tout.nb, 'depuis toujours')] : []), ...(typeof d.prevues === 'number' ? [case_(d.prevues, 'programmées')] : [])),
      el('p', { className: 'note' }, reseaux.map(([n, x]) => `${n} : ${x}`).join(', ')), d.tout?.premiere && note(`Première vidéo : ${new Date(d.tout.premiere).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' })}`), suite > 1 && note(`Tu publies depuis ${suite} jours d’affilée.`));
  }
  function ligneAbonnes(a) {
    const g = a.metrics.followersGrowth; return el('li', {}, el('div', { className: 'ligne' }, el('span', {}, el('b', { textContent: RESEAUX[a.platform]?.nom ?? a.platform }), el('small', { textContent: nomCompte(a), translate: false }), a.releve && el('small', { textContent: `Relevé ${quand(a.releve)}, puis une fois par jour` })), el('span', { className: 'valeur' }, el('b', { textContent: nombre(a.metrics.followers) }), g ? el('small', { textContent: `${g > 0 ? '+' : '−'}${nombre(Math.abs(g))}` }) : null)));
  }

  // Vues par jour (par semaine sur trois mois). On touche une barre pour lire son chiffre.
  // Les 30 derniers jours se calculent comme l'onglet « Journée » ; au-delà, ou sans relevés, ce sont les totaux de Zernio.
  function graphique(lignes, d) {
    if (!E.jours) return []; const miens = releves ? vuesParJour(d.toutes.filter((p) => !E.reseau || p.platform === E.reseau), releves.m, RECUL, vif) : [], cle = (n) => { const x = new Date(minuit(n)); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    if (!lignes.some((x) => x.metrics?.views > 0) && !miens.some((v) => v > 0)) return [];
    const parDate = new Map(); for (const x of lignes) parDate.set(x.date, (parDate.get(x.date) ?? 0) + (x.metrics?.views ?? 0));
    const pas = E.jours > 31 ? 7 : 1, barres = []; for (let k = Math.ceil(E.jours / pas) - 1; k >= 0; k--) { let v = 0; const dates = []; for (let i = pas - 1; i >= 0; i--) { const n = k * pas + i, c = cle(n); dates.push(c); v += miens[n] ?? parDate.get(c) ?? 0; } barres.push({ v: Math.max(0, v), de: dates[0], a: dates.at(-1) }); }
    const court = (t) => jourDe(t).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' }), nom = (b) => (pas === 1 ? jourDe(b.de).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' }) : `Du ${court(b.de)} au ${court(b.a)}`);
    const max = Math.max(...barres.map((b) => b.v)), fort = barres.findIndex((b) => b.v === max), lu = el('p', { className: 'lu', ariaLive: 'polite' });
    const traits = barres.map((b) => { const i = el('i'); i.style.height = b.v ? `${Math.max(3, (b.v / max) * 100)}%` : ''; return el('span', { className: b.v ? '' : 'zero' }, i); });
    const voir = pas === 1 && bouton('Voir d’où viennent ces vues', () => { E.vue = 'jour'; E.jour = Math.max(0, Math.min(RECUL, Math.round((minuit(0) - jourDe(barres[ici].de).setHours(0, 0, 0, 0)) / JOUR))); E.montrees = 20; rendre(vu); scrollTo(0, 0); });
    const choisir = (i) => { traits.forEach((x, k) => x.classList.toggle('vu', k === i)); const n = nom(barres[i]); lu.replaceChildren(el('span', { textContent: n[0].toUpperCase() + n.slice(1) }), el('b', { textContent: `${nombre(barres[i].v)} vue${s(barres[i].v)}` })); };
    const zone = el('div', { className: 'barres', tabIndex: 0, role: 'slider', ariaLabel: pas === 1 ? 'Vues par jour' : 'Vues par semaine', ariaValueMin: '0', ariaValueMax: String(barres.length - 1) }, ...traits); let ici = fort;
    const aller = (i) => { ici = Math.max(0, Math.min(barres.length - 1, i)); choisir(ici); zone.ariaValueNow = String(ici); zone.ariaValueText = `${nom(barres[ici])} : ${nombre(barres[ici].v)} vue${s(barres[ici].v)}`; };
    const viser = (e) => { const r = zone.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; aller(Math.floor((getComputedStyle(zone).direction === 'rtl' ? 1 - x : x) * barres.length)); };
    zone.onpointerdown = viser; zone.onpointermove = (e) => { if (e.pointerType === 'mouse' || e.pressure > 0) viser(e); };
    zone.onkeydown = (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); aller(ici + d); } }; aller(fort);
    return [el('section', { className: 'courbe' }, el('h3', { textContent: pas === 1 ? 'Vues par jour' : 'Vues par semaine' }), lu, zone, el('div', { className: 'axe' }, el('span', { textContent: court(barres[0].de) }), el('span', { textContent: court(barres.at(-1).a) })), voir)];
  }

  function ligneVideo(v, encore) {
    const ouverte = E.ouverte === v.cle, muette = v.views === null;
    const image = v.vignette ? el('img', { src: v.vignette, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer', onerror: (e) => e.target.replaceWith(el('i', { className: 'sans' })) }) : el('i', { className: 'sans' });
    const t = bouton('', () => { E.ouverte = ouverte ? '' : v.cle; const y = scrollY; encore(); scrollTo(0, y); }); t.ariaExpanded = String(ouverte);
    t.append(image, el('span', { className: 'texte' }, el('b', { textContent: v.titre, translate: false }), el('small', { textContent: v.date ? `${new Date(v.date).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', ...(new Date(v.date).getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) })} à ${heure(v.date)}` : '' }), !E.reseau && el('span', { className: 'reseaux' }, ...v.ps.map((p) => { const x = el('span', { textContent: `${RESEAUX[p.platform]?.nom ?? p.platform}${v.ps.length > 1 && typeof p.metrics?.views === 'number' ? ` ${nombre(p.metrics.views)}` : ''}`, translate: false }); x.dataset.reseau = p.platform; return x; })), !muette && el('small', { textContent: `${nombre(v.likes)} j’aime, ${nombre(v.comments)} commentaire${s(v.comments)}` }), v.note !== null && pastille(v.note, v.provisoire)), el('span', { className: 'valeur' }, el('b', { textContent: nombre(v.views) }), el('small', { textContent: muette ? 'en attente' : `vue${s(v.views)}` })));
    return el('li', {}, t, ouverte && el('div', { className: 'detail' }, ...v.ps.flatMap((p) => detail(p, v.ps.length > 1, v.notes.get(p))), ...refaire(v)));
  }
  const lancer = (texte, v) => { const dit = el('p', { className: 'note', role: 'status', hidden: true }), b = bouton(texte, async () => { b.disabled = true; dit.hidden = true; try { await app.semblable({ ...v, deja: vu.posts.map((p) => p.vient).filter((x) => x?.sourate).map((x) => `${x.sourate}:${x.de}-${x.a}`) }); } catch (e) { dit.textContent = e.message; dit.hidden = false; } b.disabled = false; }, 'principal'); return [b, dit]; };
  const refaire = (v) => (v.sourate ? lancer('Faire une vidéo semblable', v) : [note('Le passage n’est pas reconnu dans cette légende, l’appli ne peut pas en proposer un semblable.')]);
  const PARTS = { vues: 'Vues', aime: 'J’aime', echanges: 'Commentaires et partages', bout: 'Regardée jusqu’au bout' };
  function detailNote(x) {
    if (!x) return [];
    if (x.attente) return x.attente === 'chiffres' ? [] : [note(x.attente === 'jeune' ? 'La note arrive 6 heures après la publication.' : 'Il faut au moins 3 vidéos sur ce réseau pour donner une note.')];
    return [el('div', { className: 'detail-note' }, pastille(x.note, x.provisoire), x.fois !== null && el('p', { textContent: x.fois >= 0.95 && x.fois <= 1.05 ? 'Autant de vues que d’habitude' : `${x.fois.toLocaleString(LOCALE, { maximumFractionDigits: 1 })} fois tes vues habituelles` })),
      el('ul', { className: 'parts' }, ...Object.entries(x.parts).map(([k, v]) => { const b = el('i'); b.style.width = `${Math.round(v)}%`; return el('li', {}, el('span', { textContent: PARTS[k] }), el('span', { className: 'jauge', ariaHidden: 'true' }, b), el('b', { textContent: String(Math.round(v)) })); })),
      note(`50 veut dire comme tes autres vidéos.${x.provisoire ? ' Note provisoire : la vidéo a moins de 48 heures.' : ''}`)];
  }
  function detail(p, titre, jugee) {
    const m = p.metrics ?? {}, nom = RESEAUX[p.platform]?.nom ?? p.platform, lien = lienDe(p), h = titre ? [el('h4', { textContent: nom })] : [];
    const suite = lien ? [el('a', { href: lien, target: '_blank', rel: 'noopener', className: 'bouton', textContent: `Voir sur ${nom}` })] : [];
    if (p.syncStatus !== 'synced' && m.views == null) return [...h, note(p.syncStatus === 'unavailable' ? `${nom} ne donne pas les chiffres de cette vidéo.${p.syncError?.message ? ` ${p.syncError.message}` : ''}` : 'Les premiers chiffres arrivent en général dans les deux heures.'), ...suite];
    const vues = [['Vues', m.views], ['J’aime', m.likes], ['Commentaires', m.comments], ['Partages', m.shares], ['Enregistrements', m.saves || null], ['Personnes touchées', m.reach || null], ['Abonnés gagnés', m.follows || null], ['Regardée en moyenne', m.averageWatchTime ? app.mots(m.averageWatchTime / 1000) : null], ['Regardée jusqu’au bout', m.completionRate ? `${Math.round(m.completionRate * 100)} %` : null]].filter(([, x]) => x !== null && x !== undefined);
    const jeune = p.platform === 'tiktok' && !m.averageWatchTime && Date.now() - new Date(p.publishedAt) < 3 * JOUR;
    return [...h, el('dl', { className: 'fiche-stats' }, ...vues.map(([t, x]) => el('div', {}, el('dt', { textContent: t }), el('dd', { textContent: typeof x === 'number' ? nombre(x) : x })))), ...detailNote(jugee), jeune && note('TikTok ajoute le temps regardé 1 à 2 jours après la publication.'), ...suite].filter(Boolean);
  }
  // Depuis Réglages : brancher (le formulaire est ici) et débrancher.
  const estBranche = (r) => (r === 'youtube' ? !!reglages().ytCle : !!reglages().relais?.cle);
  async function couper(r) {
    if (r === 'youtube') { retenir({ ytCle: '' }); direct = vide(); } else { try { await debrancher(); } catch (e) { if (e.code !== 'cle') throw e; retenir({ relais: null }); } directTT = vide(); }
    memo.clear();
  }
  return { ouvrir, estBranche, couper, formulaire: (r) => { E.formulaire = r; E.vue = 'videos'; } };
}
