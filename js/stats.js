// Page « Statistiques » : vues, j'aime, abonnés et détail de chaque vidéo. Tout vient de Zernio, qui relit TikTok et YouTube toutes les 90 minutes environ.
import { LOCALE } from './langue.js?v=31';
import { api, comptesRelies, lienDe, nomCompte, quand, reglages, retenir, RESEAUX } from './zernio.js?v=31';
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...enfants) => { const e = Object.assign(document.createElement(tag), props); e.append(...enfants.filter((x) => x || x === 0)); return e; };
const bouton = (t, onclick, classe = '') => el('button', { type: 'button', textContent: t, className: classe, onclick });
const note = (t) => el('p', { className: 'note', textContent: t });
const s = (n) => (n === null || n > 1 ? 's' : ''), JOUR = 864e5, iso = (d) => new Date(d).toISOString().slice(0, 10); // Zernio compte les jours en heure universelle
// 1 240 en entier (l'espace évite de confondre milliers et décimales d'une langue à l'autre), 15,4 k au-delà de dix mille ; un tiret quand le réseau ne donne pas le chiffre.
export const nombre = (n) => (n === null || n === undefined ? '–' : Math.abs(n) < 1e4 ? (LOCALE.startsWith('ar') ? String(Math.round(n)) : Math.round(n).toLocaleString('fr-FR')) : n.toLocaleString(LOCALE, { notation: 'compact', maximumSignificantDigits: 3 }));
const somme = (l, cle) => { const v = l.map((x) => x.metrics?.[cle]).filter((x) => typeof x === 'number'); return v.length ? v.reduce((a, b) => a + b, 0) : null; };
const jourDe = (t) => { const [y, m, d] = t.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const PERIODES = [[7, '7 jours'], [30, '30 jours'], [90, '3 mois']], VALEURS = [['views', 'vue'], ['likes', 'j’aime'], ['comments', 'commentaire'], ['shares', 'partage']];

/** app : { mots, configurer } */
export function preparerStats(app) {
  const page = $('t-corps'), E = { jours: 30, reseau: '', tri: 'vues', ouverte: '', montrees: 20 }, memo = new Map(); // memo : réponses gardées 5 minutes, par période
  let tour = 0;

  async function charger(jours, force) {
    const garde = memo.get(jours); if (garde && !force && Date.now() - garde.le < 3e5) return garde;
    const { comptes } = await comptesRelies(); if (!comptes.length) return { comptes, posts: [], le: Date.now() };
    const fenetre = `accountId=${comptes.map((c) => encodeURIComponent(c.id)).join(',')}&fromDate=${iso(Date.now() - (jours - 1) * JOUR)}&toDate=${iso(Date.now())}`;
    const lirePosts = async () => {
      const l = []; let suite = '', demande = false;
      for (let k = 0; k < 4; k++) { const r = await api(`/metrics/posts?${fenetre}&include=post&sort=published-desc&limit=100${suite}`); l.push(...(r.data ?? [])); demande ||= !!r.meta?.syncRequestedAccountIds?.length; if (!r.pagination?.hasMore || !r.pagination.nextCursor) break; suite = `&cursor=${encodeURIComponent(r.pagination.nextCursor)}`; }
      return { l, demande };
    };
    // Les abonnés et les jours sont un plus : s'ils manquent, la liste des vidéos s'affiche quand même.
    // Zernio ne relit les abonnés qu'une fois par jour. TikTok sait les donner sur le moment, pas YouTube : là, on affiche la date du relevé.
    const direct = Promise.all(comptes.filter((c) => c.platform === 'tiktok').map((c) => api(`/metrics/insights?accountId=${encodeURIComponent(c.id)}&metrics=follower_count`).then((r) => [c.id, r.data?.[0]?.metrics?.follower_count]).catch(() => [c.id]))).then((l) => new Map(l));
    const [posts, abonnes, parJour] = await Promise.all([lirePosts(),
      api(`/metrics/accounts?${fenetre}&metrics=followers,followersGrowth&granularity=total&groupBy=account`).then((r) => r.data ?? []).catch(() => []),
      api(`/metrics/accounts?${fenetre}&metrics=${VALEURS.map(([k]) => k)}&granularity=day&groupBy=platform&attribution=received&limit=100`).then(async (r) => { const l = r.data ?? []; for (let c = r.pagination; c?.hasMore && c.nextCursor && l.length < 400;) { const x = await api(`/metrics/accounts?${fenetre}&metrics=${VALEURS.map(([k]) => k)}&granularity=day&groupBy=platform&attribution=received&limit=100&cursor=${encodeURIComponent(c.nextCursor)}`); l.push(...(x.data ?? [])); c = x.pagination; } return l; }).catch(() => [])]);
    const vifs = await direct; for (const a of abonnes) { const n = vifs.get(a.accountId); if (typeof n === 'number' && a.metrics) { a.metrics.followers = n; a.direct = true; } else a.releve = comptes.find((c) => c.id === a.accountId)?.followersLastUpdated; }
    const res = { comptes, posts: posts.l, demande: posts.demande, abonnes, parJour, le: Date.now() }; memo.set(jours, res); return res;
  }

  async function ouvrir(force = false) {
    const n = ++tour;
    if (!reglages().cle) { page.replaceChildren(el('p', { textContent: 'Vois tes vues, tes j’aime et tes abonnés sur TikTok et YouTube, vidéo par vidéo.' }), bouton('Relier mes comptes', () => app.configurer(() => ouvrir()), 'principal'), note('C’est gratuit pour 2 comptes, sans carte bancaire.')); return; }
    if (!memo.get(E.jours) || force) page.replaceChildren(...(memo.get(E.jours) ? [...page.children] : [periodes(), note('Lecture des statistiques…')]));
    page.ariaBusy = 'true';
    try { const d = await charger(E.jours, force); if (n === tour) rendre(d); }
    catch (e) { if (n === tour) page.replaceChildren(periodes(), el('p', { className: 'erreur', textContent: e.message, role: 'alert' }), bouton('Réessayer', () => ouvrir(true)), ...(e.code === 'invalid_credentials' ? [bouton('Changer de clé', () => { retenir({ cle: '' }); app.configurer(() => ouvrir(true)); })] : [])); }
    finally { if (n === tour) page.ariaBusy = 'false'; }
  }
  const segments = (l, vaut, change) => el('div', { className: 'segments' }, ...l.map(([k, t]) => { const b = bouton(t, () => change(k)); b.ariaPressed = String(k === vaut); return b; }));
  const periodes = () => segments(PERIODES, E.jours, (k) => { E.jours = k; E.montrees = 20; ouvrir(); });

  // Une vidéo envoyée sur deux réseaux ne fait qu'une ligne.
  function videos(d) {
    const m = new Map();
    for (const p of d.posts) { if (E.reseau && p.platform !== E.reseau) continue; const cle = p.postId ?? `${p.platform}/${p.externalPostId ?? p.platformPostId}`; m.set(cle, [...(m.get(cle) ?? []), p]); }
    const l = [...m].map(([cle, ps]) => ({ cle, ps, date: ps.map((p) => p.publishedAt).filter(Boolean).sort()[0] ?? '', titre: (ps.map((p) => p.post?.content).find(Boolean) ?? '').split('\n')[0].trim() || 'Vidéo sans légende', vignette: ps.map((p) => p.post?.thumbnailUrl).find(Boolean), ...Object.fromEntries(VALEURS.map(([k]) => [k, somme(ps, k)])) }));
    return l.sort((a, b) => (E.tri === 'vues' ? (b.views ?? -1) - (a.views ?? -1) : 0) || b.date.localeCompare(a.date));
  }

  function rendre(d) {
    if (!d.comptes.length) { page.replaceChildren(el('p', { textContent: 'Aucun compte TikTok ou YouTube n’est relié à cette clé.' }), bouton('Relier mes comptes', () => app.configurer(() => ouvrir(true)), 'principal')); return; }
    const l = videos(d), jours = d.parJour.filter((x) => !E.reseau || x.platform === E.reseau), res = [...new Set(d.comptes.map((c) => c.platform))], encore = () => rendre(d);
    // Le total de la période compte aussi les vues arrivées sur d'anciennes vidéos. Il ne peut pas être sous la somme des vidéos listées.
    const total = Object.fromEntries(VALEURS.map(([k]) => { const a = somme(jours, k), b = somme(l.flatMap((v) => v.ps), k); return [k, a === null ? b : b === null ? a : Math.max(a, b)]; }));
    const maj = d.posts.map((p) => p.lastSyncedAt).filter(Boolean).sort().at(-1);
    const chiffre = ([k, nom]) => el('div', {}, el('b', { textContent: nombre(total[k]) }), el('span', { textContent: `${nom}${nom.startsWith('j') ? '' : s(total[k])}` }));
    page.replaceChildren(periodes(), ...(res.length > 1 ? [segments([['', 'Tout'], ...res.map((r) => [r, RESEAUX[r].nom])], E.reseau, (k) => { E.reseau = k; encore(); })] : []),
      el('section', { className: 'bilan' }, el('div', { className: 'grand' }, el('b', { textContent: nombre(total.views) }), el('span', { textContent: `vue${s(total.views)} sur ${PERIODES.find(([k]) => k === E.jours)[1]}` })), el('div', { className: 'trois' }, ...VALEURS.slice(1).map(chiffre))),
      ...graphique(jours),
      ...(d.abonnes.some((a) => a.metrics?.followers != null && (!E.reseau || a.platform === E.reseau)) ? [el('h3', { textContent: 'Abonnés' }), el('ul', { className: 'prevues abonnes' }, ...d.abonnes.filter((a) => a.metrics?.followers != null && (!E.reseau || a.platform === E.reseau)).map(ligneAbonnes))] : []),
      el('h3', { textContent: `${l.length} vidéo${s(l.length)}` }), ...(l.length > 1 ? [segments([['vues', 'Les plus vues'], ['date', 'Les plus récentes']], E.tri, (k) => { E.tri = k; encore(); })] : []),
      l.length ? el('ul', { className: 'prevues films' }, ...l.slice(0, E.montrees).map((v) => ligneVideo(v, encore))) : el('p', { className: 'vide', textContent: 'Aucune vidéo publiée sur cette période.' }),
      ...(l.length > E.montrees ? [bouton(`Voir les ${Math.min(20, l.length - E.montrees)} suivantes`, () => { E.montrees += 20; encore(); })] : []),
      note([maj ? `Dernière mise à jour ${quand(maj)}.` : 'Les premiers chiffres arrivent en général dans les deux heures.', d.demande ? 'Une mise à jour est en cours, reviens dans quelques minutes.' : 'Les vues sont relues environ toutes les 90 minutes.'].join(' ')), bouton('Actualiser', (e) => { e.currentTarget.textContent = 'Lecture des statistiques…'; e.currentTarget.disabled = true; ouvrir(true); }));
  }
  function ligneAbonnes(a) {
    const g = a.metrics.followersGrowth; return el('li', {}, el('div', { className: 'ligne' }, el('span', {}, el('b', { textContent: RESEAUX[a.platform]?.nom ?? a.platform }), el('small', { textContent: nomCompte(a), translate: false }), a.releve && el('small', { textContent: `Relevé ${quand(a.releve)}, puis une fois par jour` })), el('span', { className: 'valeur' }, el('b', { textContent: nombre(a.metrics.followers) }), g ? el('small', { textContent: `${g > 0 ? '+' : '−'}${nombre(Math.abs(g))}` }) : null)));
  }

  // Vues par jour (par semaine sur trois mois). On touche une barre pour lire son chiffre.
  function graphique(lignes) {
    if (!lignes.some((x) => x.metrics?.views > 0)) return [];
    const parDate = new Map(); for (const x of lignes) parDate.set(x.date, (parDate.get(x.date) ?? 0) + (x.metrics?.views ?? 0));
    const pas = E.jours > 31 ? 7 : 1, barres = []; for (let k = Math.ceil(E.jours / pas) - 1; k >= 0; k--) { let v = 0; const dates = []; for (let i = pas - 1; i >= 0; i--) { const c = iso(Date.now() - (k * pas + i) * JOUR); dates.push(c); v += parDate.get(c) ?? 0; } barres.push({ v, de: dates[0], a: dates.at(-1) }); }
    const court = (t) => jourDe(t).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' }), nom = (b) => (pas === 1 ? jourDe(b.de).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' }) : `Du ${court(b.de)} au ${court(b.a)}`);
    const max = Math.max(...barres.map((b) => b.v)), fort = barres.findIndex((b) => b.v === max), lu = el('p', { className: 'lu', ariaLive: 'polite' });
    const traits = barres.map((b) => { const i = el('i'); i.style.height = b.v ? `${Math.max(3, (b.v / max) * 100)}%` : ''; return el('span', { className: b.v ? '' : 'zero' }, i); });
    const choisir = (i) => { traits.forEach((x, k) => x.classList.toggle('vu', k === i)); const n = nom(barres[i]); lu.replaceChildren(el('span', { textContent: n[0].toUpperCase() + n.slice(1) }), el('b', { textContent: `${nombre(barres[i].v)} vue${s(barres[i].v)}` })); };
    const zone = el('div', { className: 'barres', tabIndex: 0, role: 'slider', ariaLabel: pas === 1 ? 'Vues par jour' : 'Vues par semaine', ariaValueMin: '0', ariaValueMax: String(barres.length - 1) }, ...traits); let ici = fort;
    const aller = (i) => { ici = Math.max(0, Math.min(barres.length - 1, i)); choisir(ici); zone.ariaValueNow = String(ici); zone.ariaValueText = `${nom(barres[ici])} : ${nombre(barres[ici].v)} vue${s(barres[ici].v)}`; };
    const viser = (e) => { const r = zone.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; aller(Math.floor((getComputedStyle(zone).direction === 'rtl' ? 1 - x : x) * barres.length)); };
    zone.onpointerdown = viser; zone.onpointermove = (e) => { if (e.pointerType === 'mouse' || e.pressure > 0) viser(e); };
    zone.onkeydown = (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); aller(ici + d); } }; aller(fort);
    return [el('section', { className: 'courbe' }, el('h3', { textContent: pas === 1 ? 'Vues par jour' : 'Vues par semaine' }), lu, zone, el('div', { className: 'axe' }, el('span', { textContent: court(barres[0].de) }), el('span', { textContent: court(barres.at(-1).a) })))];
  }

  function ligneVideo(v, encore) {
    const ouverte = E.ouverte === v.cle, ou = [...new Set(v.ps.map((p) => RESEAUX[p.platform]?.nom ?? p.platform))].join(' et '), muette = v.views === null;
    const image = v.vignette ? el('img', { src: v.vignette, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer', onerror: (e) => e.target.replaceWith(el('i', { className: 'sans' })) }) : el('i', { className: 'sans' });
    const t = bouton('', () => { E.ouverte = ouverte ? '' : v.cle; const y = scrollY; encore(); scrollTo(0, y); }); t.ariaExpanded = String(ouverte);
    t.append(image, el('span', { className: 'texte' }, el('b', { textContent: v.titre, translate: false }), el('small', { textContent: [v.date && new Date(v.date).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' }), ou].filter(Boolean).join(', ') }), !muette && el('small', { textContent: `${nombre(v.likes)} j’aime, ${nombre(v.comments)} commentaire${s(v.comments)}` })), el('span', { className: 'valeur' }, el('b', { textContent: nombre(v.views) }), el('small', { textContent: muette ? 'en attente' : `vue${s(v.views)}` })));
    return el('li', {}, t, ouverte && el('div', { className: 'detail' }, ...v.ps.flatMap((p) => detail(p, v.ps.length > 1))));
  }
  function detail(p, titre) {
    const m = p.metrics ?? {}, nom = RESEAUX[p.platform]?.nom ?? p.platform, lien = lienDe(p), h = titre ? [el('h4', { textContent: nom })] : [];
    const suite = lien ? [el('a', { href: lien, target: '_blank', rel: 'noopener', className: 'bouton', textContent: `Voir sur ${nom}` })] : [];
    if (p.syncStatus !== 'synced' && m.views == null) return [...h, note(p.syncStatus === 'unavailable' ? `${nom} ne donne pas les chiffres de cette vidéo.${p.syncError?.message ? ` ${p.syncError.message}` : ''}` : 'Les premiers chiffres arrivent en général dans les deux heures.'), ...suite];
    const vues = [['Vues', m.views], ['J’aime', m.likes], ['Commentaires', m.comments], ['Partages', m.shares], ['Enregistrements', m.saves || null], ['Personnes touchées', m.reach || null], ['Abonnés gagnés', m.follows || null], ['Regardée en moyenne', m.averageWatchTime ? app.mots(m.averageWatchTime / 1000) : null], ['Regardée jusqu’au bout', m.completionRate ? `${Math.round(m.completionRate * 100)} %` : null]].filter(([, x]) => x !== null && x !== undefined);
    const jeune = p.platform === 'tiktok' && !m.averageWatchTime && Date.now() - new Date(p.publishedAt) < 3 * JOUR;
    return [...h, el('dl', { className: 'fiche-stats' }, ...vues.map(([t, x]) => el('div', {}, el('dt', { textContent: t }), el('dd', { textContent: typeof x === 'number' ? nombre(x) : x })))), jeune && note('TikTok ajoute le temps regardé 1 à 2 jours après la publication.'), ...suite].filter(Boolean);
  }
  return { ouvrir };
}
