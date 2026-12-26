// Pages « Programme » (ce qui va partir, ce qui a raté) et « Série » (plusieurs vidéos créées et programmées à la suite).
import { LOCALE } from './langue.js?v=19';
import { api, comptesRelies, corpsPost, lienDe, nomCompte, quand, reglages, retenir, televerser, GRATUITS, PLUS_D_UNE_MINUTE, Refus, RESEAUX } from './zernio.js?v=19';
import { calendrier, decouperSerie, finsPossibles, heureLocale, jourLocal } from './serie.js?v=19';
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...enfants) => { const e = Object.assign(document.createElement(tag), props); e.append(...enfants.filter(Boolean)); return e; };
const bouton = (t, onclick, classe = '') => el('button', { type: 'button', textContent: t, className: classe, onclick });
const remplir = (parent, ...x) => parent.replaceChildren(...x.filter(Boolean)); // « condition && élément » : on ignore ce qui est faux
const note = (t) => el('p', { className: 'note', textContent: t });
const erreur = (t) => el('p', { className: 'erreur', textContent: t, role: 'alert' });
const pourChamp = (d) => `${jourLocal(d)}T${heureLocale(d)}`;
const s = (n) => (n > 1 ? 's' : ''), court = (d) => d.toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' });
// Une action définitive demande un deuxième appui.
function deuxFois(b, question, action) { const t = b.textContent; b.onclick = () => { if (b.dataset.sur) { action(); return; } b.dataset.sur = 1; b.textContent = question; setTimeout(() => { delete b.dataset.sur; b.textContent = t; }, 3500); }; return b; }

/** app : ce que la page principale prête (voir la fin de js/app.js). */
export function preparerProgramme(app) {
  const page = $('a-corps'), form = $('r-corps'), dialogue = $('d-chaine');
  const lireFile = () => app.relire('file', null), garderFile = (f) => app.garder('file', f);
  let tour = 0, controle = null;

  // ───────── Programme ─────────
  async function ouvrir() {
    const n = ++tour, f = lireFile(), haut = [];
    if (f) { const reste = f.items.filter((x) => x.etat !== 'fait').length; haut.push(el('div', { className: 'sens' }, el('p', { textContent: `${f.nom} : ${f.items.length - reste} vidéo${s(f.items.length - reste)} sur ${f.items.length} programmée${s(f.items.length - reste)}.${f.cause ? ` Arrêt : ${f.cause}` : ''}` }), bouton(`Reprendre, il en reste ${reste}`, lancer), deuxFois(bouton('Abandonner la suite', null, 'discret'), 'Appuie encore pour abandonner', () => { garderFile(null); ouvrir(); }))); }
    const actions = el('div', { className: 'duo' }, bouton('Nouvelle série', () => ouvrirSerie('sourate')), bouton('Remplir ma semaine', () => ouvrirSerie('idees')));
    if (!reglages().cle) { remplir(page, ...haut, el('p', { textContent: 'Prépare plusieurs vidéos d’un coup, choisis l’heure, et elles partent toutes seules sur TikTok et YouTube.' }), bouton('Relier mes comptes', () => app.configurer(ouvrir), 'principal'), note('C’est gratuit pour 2 comptes, sans carte bancaire.')); return; }
    remplir(page, ...haut, actions, note('Chargement du programme…'));
    try {
      const lire = (statut, nb) => api(`/posts?status=${statut}&limit=${nb}`).then((x) => x.data ?? []);
      const [prevues, ratees, moitie, faites, relies] = await Promise.all([lire('scheduled', 100), lire('failed', 20), lire('partial', 20), lire('published', 5), comptesRelies().catch(() => null)]); if (n !== tour) return;
      const vieux = Date.now() - 14 * 864e5, mal = [...ratees, ...moitie].filter((p) => new Date(p.scheduledFor ?? p.createdAt) > vieux);
      retenir({ vus: mal.map((p) => p.id) }); signaler(0);
      const jours = new Map(); for (const p of prevues.sort((a, b) => new Date(a.scheduledFor) - new Date(b.scheduledFor))) { const j = quand(p.scheduledFor).split(' à ')[0]; jours.set(j, [...(jours.get(j) ?? []), p]); }
      const yt = relies && relies.total < GRATUITS && !relies.comptes.some((c) => c.platform === 'youtube');
      remplir(page, ...haut, actions, relies?.comptes.length > 0 && note(`Relié${s(relies.comptes.length)} : ${relies.comptes.map((c) => `${RESEAUX[c.platform].nom} (${nomCompte(c)})`).join(' et ')}.`), yt && bouton('Relier YouTube', () => app.configurer(ouvrir, 'youtube')),
        ...(mal.length ? [el('h3', { textContent: 'N’a pas pu partir' }), el('ul', { className: 'prevues' }, ...mal.map(ligneRatee))] : []),
        ...(prevues.length ? [...jours].flatMap(([j, l]) => [el('h3', { textContent: j[0].toUpperCase() + j.slice(1) }), el('ul', { className: 'prevues' }, ...l.map(lignePrevue))]) : [el('p', { className: 'vide', textContent: 'Rien de prévu pour l’instant.' })]),
        ...(faites.length ? [el('h3', { textContent: 'Dernières publiées' }), el('ul', { className: 'prevues' }, ...faites.map(ligneFaite))] : []));
    } catch (e) { if (n === tour) remplir(page, ...haut, actions, erreur(e.message), bouton('Réessayer', ouvrir), e.code === 'invalid_credentials' && bouton('Changer de clé', () => { retenir({ cle: '' }); app.configurer(ouvrir); })); }
  }
  const premiere = (p) => (p.title || p.content || 'Sans légende').split('\n')[0];
  const reseaux = (p) => [...new Set((p.platforms ?? []).map((j) => RESEAUX[j.platform]?.nom ?? j.platform))].join(' et ');
  const entete = (p, h) => [el('b', { textContent: premiere(p), translate: false }), el('small', { textContent: [h, reseaux(p)].filter(Boolean).join(', ') })];
  function lignePrevue(p) {
    const li = el('li'), t = bouton('', () => (li.lastChild === t ? li.append(detail()) : li.lastChild.remove())); t.append(el('span', {}, ...entete(p, '')), el('time', { textContent: heureLocale(new Date(p.scheduledFor)) })); li.append(t);
    function detail() {
      const date = el('input', { type: 'datetime-local', value: pourChamp(new Date(p.scheduledFor)) }), texte = el('textarea', { rows: 6, value: p.content ?? '' }), dit = erreur(''); dit.hidden = true;
      const faire = (b, action) => async () => { b.disabled = true; dit.hidden = true; try { await action(); await ouvrir(); } catch (e) { dit.textContent = e.message; dit.hidden = false; b.disabled = false; } };
      const ok = bouton('Enregistrer'), vite = bouton('Publier maintenant'), sup = bouton('Supprimer', null, 'discret'), url = `/posts/${encodeURIComponent(p.id)}`;
      ok.onclick = faire(ok, () => { const d = new Date(date.value); if (!(d - Date.now() > 5 * 60000)) throw new Refus('Choisis une date dans plus de 5 minutes.'); return api(url, { methode: 'PATCH', corps: { content: texte.value, scheduledFor: d.toISOString() } }); });
      deuxFois(vite, 'Appuie encore pour publier', faire(vite, () => api(url, { methode: 'PATCH', corps: { publishNow: true } })));
      deuxFois(sup, 'Appuie encore pour supprimer', faire(sup, () => api(url, { methode: 'DELETE' })));
      return el('div', { className: 'detail' }, el('label', {}, 'Date et heure', date), el('label', {}, 'Légende', texte), dit, el('div', { className: 'duo' }, ok, vite), sup);
    }
    return li;
  }
  function ligneRatee(p) {
    const causes = (p.platforms ?? []).filter((j) => j.status === 'failed').map((j) => `${RESEAUX[j.platform]?.nom ?? j.platform} : ${j.error?.message || 'aucune explication'}`).join(' '), dit = erreur(causes || 'Zernio n’a pas donné la raison.'), url = `/posts/${encodeURIComponent(p.id)}`;
    const re = bouton('Réessayer'), sup = bouton('Effacer de la liste', null, 'discret');
    re.onclick = async () => { re.disabled = true; try { await api(`${url}/retries`, { corps: {}, idem: crypto.randomUUID() }); await ouvrir(); } catch (e) { dit.textContent = e.message; re.disabled = false; } };
    deuxFois(sup, 'Appuie encore pour effacer', async () => { try { await api(url, { methode: 'DELETE' }); await ouvrir(); } catch (e) { dit.textContent = e.message; } });
    return el('li', {}, el('div', { className: 'detail' }, el('span', {}, ...entete(p, p.scheduledFor ? quand(p.scheduledFor) : '')), dit, el('div', { className: 'duo' }, re, sup)));
  }
  function ligneFaite(p) { const l = (p.platforms ?? []).map((j) => [j, lienDe(j)]).filter(([, u]) => u); return el('li', {}, el('div', { className: 'detail' }, el('span', {}, ...entete(p, quand(p.scheduledFor ?? p.createdAt))), l.length > 0 && el('p', { className: 'note' }, ...l.map(([j, u]) => el('a', { href: u, target: '_blank', rel: 'noopener', textContent: `Voir sur ${RESEAUX[j.platform]?.nom ?? j.platform}` }))))); }
  const signaler = (n) => { $('n-programme').classList.toggle('attention', n > 0); };
  // À l'ouverture de l'appli : un point rouge si une publication a raté depuis la dernière visite.
  async function verifier() {
    if (!reglages().cle) return; if (lireFile()) { signaler(1); return; }
    try { const l = (await Promise.all(['failed', 'partial'].map((x) => api(`/posts?status=${x}&limit=20&fields=scheduledFor,createdAt`)))).flatMap((x) => x.data ?? []); signaler(l.filter((p) => !(reglages().vus ?? []).includes(p.id) && new Date(p.scheduledFor ?? p.createdAt) > Date.now() - 14 * 864e5).length); } catch { /* la page Programme dira pourquoi */ }
  }

  // ───────── Série ─────────
  const F = { source: 'sourate', sourate: 67, cible: 60, voix: '', fonds: 'varies', pas: 1, fois: 1, heure: reglages().heure ?? '18:00', heure2: '12:30', jour: '', vers: null, l: [], comptes: [], cause: '', rapide: null };
  async function ouvrirSerie(source = F.source, sourate = F.sourate) {
    F.source = source; F.sourate = sourate; F.voix ||= app.maVoix(); F.jour ||= jourLocal(new Date(Date.now() + 864e5)); F.rapide ??= app.qualite() <= 720;
    location.hash = '#/serie'; await calculer();
  }
  async function afficherSerie() {
    if (!F.jour) { await ouvrirSerie(); return; }
    rendre(); if (!reglages().cle) return;
    try { const { comptes } = await comptesRelies(); F.comptes = comptes; F.cause = ''; F.vers = (F.vers ?? reglages().vers ?? comptes.map((c) => c.id)).filter((x) => comptes.some((c) => c.id === x)); if (!F.vers.length) F.vers = comptes.map((c) => c.id); }
    catch (e) { F.cause = e.message; }
    rendre();
  }
  let calcul = 0;
  async function calculer() {
    const n = ++calcul; F.l = []; F.cause = ''; rendre();
    try {
      let l;
      if (F.source === 'idees') l = (await app.idees(7)).map((x) => ({ ...x, pris: true }));
      else {
        const m = await app.minutage(F.voix, F.sourate), t = await app.textes(F.sourate); Object.assign(F, { m, t });
        l = decouperSerie(t, { ...m, cible: F.cible }); const fonds = await app.fonds(l.length);
        let k = 0; l = l.map((x, i) => ({ ...x, sourate: F.sourate, recitateur: F.voix, fond: fonds[i], partie: l.length > 1 ? [i + 1, l.length] : null, faite: app.faite({ sourate: F.sourate, ...x }) })); for (const x of l) x.pris = !x.faite && k++ < 7;
      }
      if (n !== calcul) return; F.l = l;
    } catch (e) { if (n !== calcul) return; F.cause = e.message; }
    rendre();
  }
  const dureeDe = (x) => (x.a < F.m.debuts.length ? F.m.debuts[x.a] : F.m.fin) - F.m.debuts[x.de - 1] + (x.de === 1 ? F.m.ouverture : 0);
  const heures = () => (F.fois === 2 ? [F.heure2, F.heure] : [F.heure]);
  function segments(l, vaut, change) { return el('div', { className: 'segments' }, ...l.map(([k, t]) => { const b = bouton(t, () => { change(k); }); b.ariaPressed = String(k === vaut); return b; })); }
  function champ(nom, e) { return el('label', {}, nom, e); }
  function choixListe(options, vaut, change) { const x = el('select', {}, ...options.map(([v, t]) => el('option', { value: v, textContent: t, selected: String(v) === String(vaut) }))); x.onchange = () => change(x.value); return x; }

  function rendre() {
    const pris = F.l.filter((x) => x.pris), dates = pris.length && F.jour ? calendrier(pris.length, { jour: F.jour, heures: heures(), pas: F.pas }) : [], haut = form.scrollTop;
    pris.forEach((x, i) => { x.date = dates[i]; });
    const total = pris.reduce((x, y) => x + y.duree, 0), vit = app.vitesse(F.rapide ? 720 : app.qualite()), r = reglages(), tt = F.comptes.some((c) => c.platform === 'tiktok' && F.vers?.includes(c.id));
    const jour = el('input', { type: 'date', value: F.jour, min: jourLocal(new Date()) }); jour.onchange = () => { if (jour.value) { F.jour = jour.value; rendre(); } };
    const heure = (k) => { const h = el('input', { type: 'time', value: F[k] }); h.onchange = () => { if (h.value) { F[k] = h.value; if (k === 'heure') retenir({ heure: h.value }); rendre(); } }; return h; };
    const inter = (nom, oui, change) => { const c = el('input', { type: 'checkbox', checked: oui }); c.onchange = () => { change(c.checked); rendre(); }; return el('label', { className: 'bascule' }, nom, c); };
    const longs = F.comptes.some((c) => c.platform === 'youtube' && F.vers?.includes(c.id)) ? pris.filter((x) => x.duree > 60 && x.duree <= 180).length : 0;
    const trop = pris.find((x) => F.comptes.some((c) => F.vers?.includes(c.id) && x.duree > RESEAUX[c.platform].max));
    const go = bouton(pris.length ? `Créer et programmer ${pris.length} vidéo${s(pris.length)}` : 'Coche au moins une vidéo', () => demarrer(pris), 'principal'); go.disabled = !pris.length || !F.vers?.length || !!trop || !!lireFile();
    const ouvert = F.l.findIndex((x) => x.ouvert);
    remplir(form,
      segments([['sourate', 'Une sourate'], ['idees', '7 idées variées']], F.source, (k) => { F.source = k; calculer(); }),
      ...(F.source === 'sourate' ? [
        el('div', { className: 'duo' }, champ('Sourate', choixListe(app.sourates().map((x) => [x.n, `${x.n}. ${x.nom}`]), F.sourate, (v) => { F.sourate = +v; calculer(); })), champ('Voix', choixListe(app.voix(F.sourate), F.voix, (v) => { F.voix = v; calculer(); }))),
        el('p', { className: 'titre', textContent: 'Durée de chaque épisode' }), segments([[30, '30 s'], [60, '1 min'], [90, '1 min 30'], [180, '3 min']], F.cible, (k) => { F.cible = k; calculer(); })] : [note('Sept passages connus, de thèmes différents, chacun avec sa voix et son fond.')]),
      el('div', { className: 'rang' }, el('h3', { textContent: F.l.length ? (F.source === 'idees' ? 'Tes 7 vidéos' : `${F.l.length} épisode${s(F.l.length)}, ${pris.length} choisi${s(pris.length)}`) : 'Découpage…' }), F.source === 'idees' ? bouton('Changer tout', calculer, 'discret') : F.l.length > 7 && bouton(pris.length === F.l.length ? 'Les 7 prochains' : 'Tout cocher', () => { const tout = pris.length !== F.l.length; let k = 0; for (const x of F.l) x.pris = tout || (!x.faite && k++ < 7); rendre(); }, 'discret')),
      el('ol', { className: 'episodes' }, ...F.l.map((x, i) => ligne(x, i, i === ouvert))),
      F.source === 'sourate' && F.l.length > 0 && note('Le découpage ne coupe jamais une phrase, d’après les traductions. Touche un épisode pour voir où il commence et finit, et l’ajuster.'),
      el('h3', { textContent: 'Quand' }), el('div', { className: 'duo' }, champ('Premier jour', jour), champ(F.fois === 2 ? 'Heure du soir' : 'Heure', heure('heure'))),
      segments([['1-1', '1 par jour'], ['1-2', '2 par jour'], ['2-1', '1 jour sur 2']], `${F.pas}-${F.fois}`, (k) => { [F.pas, F.fois] = k.split('-').map(Number); rendre(); }), F.fois === 2 && champ('Heure du midi', heure('heure2')),
      el('h3', { textContent: 'Où' }),
      ...(!r.cle || !F.comptes.length ? [F.cause ? erreur(F.cause) : null, !r.cle ? bouton('Relier mes comptes', () => app.configurer(afficherSerie)) : !F.cause && note('Recherche de tes comptes…')]
        : [el('div', { className: 'options' }, ...F.comptes.map((c) => inter(`${RESEAUX[c.platform].nom}, ${nomCompte(c)}`, F.vers.includes(c.id), (oui) => { F.vers = oui ? [...F.vers, c.id] : F.vers.filter((v) => v !== c.id); })), tt && inter('Autoriser les commentaires sur TikTok', !!r.comment, (oui) => retenir({ comment: oui }))),
          F.comptes.length < GRATUITS && !F.comptes.some((c) => c.platform === 'youtube') && bouton('Relier YouTube', () => app.configurer(() => { F.vers = null; afficherSerie(); }, 'youtube'))]),
      longs > 0 && note(`${longs} vidéo${s(longs)} de plus d’une minute. ${PLUS_D_UNE_MINUTE}`),
      el('div', { className: 'options' }, app.qualite() > 720 && inter('Création plus rapide, en 720p', F.rapide, (oui) => { F.rapide = oui; }), F.source === 'sourate' && app.fondFixe() && inter('Un fond différent à chaque épisode', F.fonds === 'varies', (oui) => { F.fonds = oui ? 'varies' : 'meme'; })),
      note(['Ton style, ton pseudo et ton message du moment seront sur chaque vidéo. La légende est écrite pour chacune.', dates.length > 1 && `De ${quand(dates[0])} jusqu’au ${dates.at(-1).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long' })}.`, pris.length > 0 && (vit ? `Environ ${app.mots(total * vit)} de création sur cet appareil, appli ouverte et écran allumé.` : 'Garde l’appli ouverte et l’écran allumé pendant la création.')].filter(Boolean).join(' ')),
      F.cause && F.comptes.length > 0 && erreur(F.cause), trop && erreur(`Une vidéo dure ${app.mots(trop.duree)} : c’est trop long pour TikTok par cette voie. Choisis des épisodes plus courts.`), lireFile() && erreur('Une série est déjà en cours. Termine-la ou abandonne-la depuis le Programme.'), go);
    form.scrollTop = haut;
  }
  function ligne(x, i, ouvert) {
    const c = el('input', { type: 'checkbox', checked: x.pris, ariaLabel: 'Choisir cette vidéo' }); c.onchange = () => { x.pris = c.checked; rendre(); };
    const S = app.sourates()[x.sourate - 1], vers = x.de === x.a ? `verset ${x.de}` : `versets ${x.de} à ${x.a}`;
    const t = bouton('', () => { const o = !x.ouvert; for (const y of F.l) y.ouvert = false; x.ouvert = o; rendre(); }); t.ariaExpanded = String(!!ouvert);
    t.append(el('span', {}, el('b', { textContent: x.titre ?? (x.partie ? `Partie ${x.partie[0]}` : `Sourate ${S.nom}`) }), el('small', { textContent: [x.titre ? `${S.nom}, ${vers}` : vers, x.faite && 'déjà créée', x.pris && x.date && (F.fois === 2 ? `${court(x.date)} à ${heureLocale(x.date)}` : court(x.date))].filter(Boolean).join(', ') })), el('small', { textContent: app.mots(x.duree) }));
    const li = el('li', {}, c, t); if (!ouvert) return li;
    const zone = el('div', { className: 'detail' }); li.append(zone);
    app.textes(x.sourate).then((tx) => {
      const extrait = (v) => { const z = app.traduction(tx)[v - 1]; return `${v}. ${z.length > 190 ? `${z.slice(0, 90)} […] ${z.slice(-90)}` : z}`; };
      zone.append(el('p', { textContent: extrait(x.de), dir: 'auto', translate: false }), x.a > x.de && el('p', { textContent: extrait(x.a), dir: 'auto', translate: false }));
      if (F.source === 'idees') { zone.append(bouton('Une autre idée', async () => { try { const [y] = await app.idees(1, F.l.map((z) => z.cle)); F.l[i] = { ...y, pris: true, ouvert: true }; } catch (e) { F.cause = e.message; } rendre(); })); return; }
      const suiv = F.l[i + 1]; if (!suiv) return;
      const fins = finsPossibles(tx, x.de, suiv.a - 1), k = fins.indexOf(x.a), aller = (v) => { x.a = v; suiv.de = v + 1; for (const z of [x, suiv]) { z.duree = dureeDe(z); z.faite = app.faite(z); } rendre(); };
      const moins = bouton('Finir plus tôt', () => aller(fins[k - 1])), plus = bouton('Finir plus tard', () => aller(fins[k + 1])); moins.disabled = k <= 0; plus.disabled = k < 0 || k >= fins.length - 1; zone.append(el('div', { className: 'duo' }, moins, plus));
    }).catch((e) => zone.append(erreur(e.message)));
    return li;
  }

  // ───────── Création à la chaîne ─────────
  function demarrer(pris) {
    const S = app.sourates()[F.sourate - 1], r = reglages(); retenir({ vers: F.vers });
    garderFile({ nom: F.source === 'idees' ? 'Ta semaine' : `Série ${S.nom}`, reglages: app.style(F.rapide), comptes: F.comptes.filter((c) => F.vers.includes(c.id)).map((c) => ({ id: c.id, platform: c.platform, username: nomCompte(c) })), permis: { comment: r.comment, duet: r.duet, stitch: r.stitch },
      items: pris.map((x) => ({ sourate: x.sourate, de: x.de, a: x.a, recitateur: x.recitateur, fond: F.source === 'sourate' && F.fonds === 'meme' && app.fondFixe() ? app.fondFixe() : x.fond, partie: x.partie ?? null, date: x.date.toISOString(), duree: x.duree, etat: 'attente' })) });
    lancer();
  }
  // Une vidéo déjà passée d'heure (reprise plus tard) : toute la suite est décalée du nombre de jours qu'il faut.
  function recaler(f) {
    const reste = f.items.filter((x) => x.etat !== 'fait'), t0 = new Date(reste[0].date); let j = 0; while (new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + j, t0.getHours(), t0.getMinutes()) - Date.now() < 15 * 60000) j++;
    if (!j) return; for (const x of reste) { const d = new Date(x.date); d.setDate(d.getDate() + j); x.date = d.toISOString(); x.idem = null; }
  }
  async function lancer() {
    if (controle) return; const f = lireFile(); if (!f) { ouvrir(); return; }
    controle = new AbortController(); const { signal } = controle, c = $('h-image'), ctx = c.getContext('2d'), n = f.items.length; let veille = null, cause = '';
    const veiller = async () => { try { veille = await navigator.wakeLock?.request('screen'); } catch { /* facultatif */ } }, retour = () => { if (!document.hidden) veiller(); };
    delete f.cause; $('h-fin').hidden = true; $('h-encours').hidden = false; dialogue.showModal(); await veiller(); document.addEventListener('visibilitychange', retour);
    try {
      for (const [i, x] of f.items.entries()) {
        if (x.etat === 'fait') continue;
        recaler(f); garderFile(f); $('h-titre').textContent = `Vidéo ${i + 1} sur ${n}`; const dire = (t) => { $('h-etat').textContent = t; }, barre = (p) => { $('h-barre').value = p; $('h-total').value = (i + p) / n; }; barre(0);
        // Une vidéo déjà envoyée chez Zernio (il garde les fichiers 7 jours) n'est pas refaite après une coupure.
        if (!x.media || Date.now() - x.mediaLe > 6 * 864e5) {
          const v = await app.fabriquer(x, f.reglages, { signal, dire, barre: (p) => barre(p * 0.85), image: (src, w, h) => { if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } ctx.drawImage(src, 0, 0, w, h); } });
          try { dire('Envoi…'); x.media = await televerser(v.fichier, { signal, progres: (p) => { barre(0.85 + p * 0.14); dire(`Envoi : ${Math.floor(p * 100)} %`); } }); } finally { await v.jeter?.(); }
          Object.assign(x, { mediaLe: Date.now(), texte: v.legende, titre: v.titre, doute: v.doute }); garderFile(f);
        }
        x.idem ||= crypto.randomUUID(); garderFile(f); dire('Enregistrement de la date…');
        const post = await api('/posts', { idem: x.idem, corps: corpsPost({ texte: x.texte, titre: x.titre, media: x.media, comptes: f.comptes, permis: f.permis, date: new Date(x.date) }) });
        Object.assign(x, { etat: 'fait', post: post.id }); garderFile(f); app.marquerFaite(x); barre(1);
      }
    } catch (e) { if (!signal.aborted) { console.error(e); cause = e.message || String(e); f.cause = cause; } garderFile(f); }
    finally { app.ranger(); controle = null; document.removeEventListener('visibilitychange', retour); veille?.release().catch(() => {}); }
    const faits = f.items.filter((x) => x.etat === 'fait'), fini = faits.length === n; if (fini) garderFile(null); signaler(fini ? 0 : 1);
    if (!fini && !cause) { dialogue.close(); location.hash = '#/programme'; ouvrir(); return; }
    $('h-encours').hidden = true; $('h-fin').hidden = false; $('h-titre').textContent = fini ? `${n} vidéo${s(n)} programmée${s(n)}` : 'Arrêt en cours de route';
    remplir($('h-bilan'), ...(fini ? [el('p', { textContent: `La première part ${quand(f.items[0].date)}${n > 1 ? `, la dernière ${quand(f.items.at(-1).date)}` : ''}. Tu peux éteindre ton téléphone.` }), ...douteuses(f)] : [erreur(cause), note(`${faits.length} sur ${n} programmée${s(faits.length)}. Rien n’est perdu : la suite reprend là où elle s’est arrêtée.`), bouton('Reprendre', () => { dialogue.close(); lancer(); }, 'principal')]));
  }
  // Vidéos dont un verset est peut-être mal placé : à écouter avant qu'elles partent.
  const douteuses = (f) => f.items.filter((x) => x.doute).map((x) => el('div', { className: 'fiable', }, el('p', { textContent: `${x.texte.split('\n')[0]}. ${x.doute}` })));
  $('h-arreter').onclick = () => { $('h-etat').textContent = 'Arrêt…'; controle?.abort(new DOMException('Arrêté', 'AbortError')); };
  $('h-programme').onclick = () => { dialogue.close(); if (location.hash === '#/programme') ouvrir(); else location.hash = '#/programme'; };
  dialogue.addEventListener('cancel', (e) => { if (controle) e.preventDefault(); });
  return { ouvrir, ouvrirSerie, afficherSerie, verifier, occupe: () => !!controle };
}
