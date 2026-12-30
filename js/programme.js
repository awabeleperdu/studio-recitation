// Pages « Programme » (ce qui va partir, ce qui a raté) et « Série » (plusieurs vidéos créées et programmées à la suite).
import { LOCALE } from './langue.js?v=61';
import { api, comptesCorriges, comptesRelies, corpsPost, lienDe, nomCompte, quand, reglages, retenir, televerser, limiteCourte, risqueShort, ytCourt, BLOQUE, GRATUITS, Refus, RESEAUX } from './zernio.js?v=61';
import { droitsDans } from './droits.js?v=61';
import { enRamadan } from './idees.js?v=61';
import { defiler } from './defile.js?v=61';
import { boutonsPriere, estPriere, nomPriere } from './priere.js?v=61';
import { calendrier, decouperSerie, finsPossibles, heureLibre, heureLocale, jourLocal, momentDe } from './serie.js?v=61';
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...enfants) => { const e = Object.assign(document.createElement(tag), props); e.append(...enfants.filter(Boolean)); return e; };
const bouton = (t, onclick, classe = '') => el('button', { type: 'button', textContent: t, className: classe, onclick });
const remplir = (parent, ...x) => parent.replaceChildren(...x.filter(Boolean)); // « condition && élément » : on ignore ce qui est faux
const note = (t) => el('p', { className: 'note', textContent: t });
const erreur = (t) => el('p', { className: 'erreur', textContent: t, role: 'alert' });
const MAX_JOUR = 15; // limite de TikTok par compte et par 24 h
const pourChamp = (d) => `${jourLocal(d)}T${heureLocale(d)}`;
const s = (n) => (n > 1 ? 's' : ''), court = (d) => d.toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' });
// Une action définitive demande un deuxième appui.
function deuxFois(b, question, action) { const t = b.textContent; b.onclick = () => { if (b.dataset.sur) { action(); return; } b.dataset.sur = 1; b.textContent = question; setTimeout(() => { delete b.dataset.sur; b.textContent = t; }, 3500); }; return b; }

/** app : ce que la page principale prête (voir la fin de js/app.js). */
export function preparerProgramme(app) {
  const page = $('a-corps'), form = $('r-corps'), dialogue = $('d-chaine');
  const lireFile = () => app.relire('file', null), garderFile = (f) => app.garder('file', f);
  let tour = 0, controle = null, jourVu = '', toutVoir = false; // jour touché dans la frise

  // ───────── Programme ─────────
  async function ouvrir() {
    const n = ++tour, f = lireFile(), haut = [];
    if (f) { const reste = f.items.filter((x) => x.etat !== 'fait').length; haut.push(el('div', { className: 'sens' }, el('p', { textContent: `${f.nom} : ${f.items.length - reste} vidéo${s(f.items.length - reste)} sur ${f.items.length} programmée${s(f.items.length - reste)}.${f.cause ? ` Arrêt : ${f.cause}` : ''}` }), bouton(`Reprendre, il en reste ${reste}`, lancer), deuxFois(bouton('Abandonner la suite', null, 'discret'), 'Appuie encore pour abandonner', () => { garderFile(null); ouvrir(); }))); }
    const actions = (titre, suite) => el('section', { className: 'heros' }, el('h3', { textContent: titre }), suite && el('p', { textContent: suite }), el('div', { className: 'duo' }, bouton('Remplir ma semaine', () => ouvrirSerie('idees'), 'blanc'), bouton('Une série', () => ouvrirSerie('sourate'))));
    if (!reglages().cle) { remplir(page, ...haut, el('p', { textContent: 'Prépare plusieurs vidéos d’un coup, choisis l’heure, et elles partent toutes seules sur TikTok et YouTube.' }), bouton('Relier mes comptes', () => app.configurer(ouvrir), 'principal'), note('C’est gratuit pour 2 comptes, sans carte bancaire.')); return; }
    if (!page.querySelector('.heros')) remplir(page, ...haut, actions('Ton programme', 'Chargement du programme…'));
    try {
      const lire = (statut, nb) => api(`/posts?status=${statut}&limit=${nb}`).then((x) => x.data ?? []);
      const [prevues, ratees, moitie, faites, relies] = await Promise.all([lire('scheduled', 100), lire('failed', 20), lire('partial', 20), lire('published', 5), comptesRelies().catch(() => null)]); if (n !== tour) return;
      const vieux = Date.now() - 14 * 864e5, mal = [...ratees, ...moitie].filter((p) => new Date(p.scheduledFor ?? p.createdAt) > vieux);
      retenir({ vus: mal.map((p) => p.id) }); signaler(0);
      prevues.sort((a, b) => new Date(a.scheduledFor) - new Date(b.scheduledFor));
      const yt = relies && relies.total < GRATUITS && !relies.comptes.some((c) => c.platform === 'youtube'), nb = prevues.length, zone = el('div', { className: 'pile' });
      const jours = new Map(); for (const p of prevues) { const j = jourLocal(new Date(p.scheduledFor)); jours.set(j, [...(jours.get(j) ?? []), p]); }
      const fin = nb && new Date(prevues.at(-1).scheduledFor).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long' });
      const listeRatees = el('ul', { className: 'prevues', hidden: true }, ...mal.map(ligneRatee));
      remplir(page, ...haut, actions(nb >= 100 ? '100 vidéos ou plus prêtes à partir' : nb ? `${nb} vidéo${s(nb)} prête${s(nb)} à partir` : 'Rien de prévu', nb ? `Tu es tranquille jusqu’au ${fin}` : 'Prépare toute ta semaine en une fois.'),
        mal.length > 0 && alerteRatees(mal, listeRatees), mal.length > 0 && listeRatees, yt && bouton('Relier YouTube', () => app.configurer(ouvrir, 'youtube')),
        nb > 0 && zone, ...(faites.length ? [el('h3', { textContent: 'Dernières publiées' }), el('ul', { className: 'prevues' }, ...faites.map(ligneFaite))] : []));
      if (!jours.has(jourVu)) jourVu = [...jours.keys()][0] ?? '';
      if (nb) frise(zone, jours, nb >= 100);
    } catch (e) { if (n === tour) remplir(page, ...haut, actions('Ton programme'), erreur(e.message), bouton('Réessayer', ouvrir), e.code === 'invalid_credentials' && bouton('Changer de clé', () => { retenir({ cle: '' }); app.configurer(ouvrir); })); }
  }
  function alerteRatees(mal, liste) {
    const reseau = [...new Set(mal.flatMap((p) => (p.platforms ?? []).filter((j) => j.status === 'failed').map((j) => RESEAUX[j.platform]?.nom ?? j.platform)))].join(' et ');
    const b = el('button', { type: 'button', className: 'alerte-ratee', ariaExpanded: 'false', onclick: () => { liste.hidden = !liste.hidden; b.ariaExpanded = String(!liste.hidden); } },
      el('span', {}, el('b', { textContent: `${mal.length} vidéo${s(mal.length)} n’${mal.length > 1 ? 'ont' : 'a'} pas pu partir` }), el('small', { textContent: reseau ? `Refus de ${reseau}. Voir pourquoi.` : 'Touche pour voir pourquoi.' }))); return b;
  }
  // Les jours à venir, avec un point par vidéo. Toucher un jour montre ses vidéos.
  function frise(zone, jours, pleine) {
    const auj = new Date(); auj.setHours(12, 0, 0, 0); const dernier = new Date(`${[...jours.keys()].at(-1)}T12:00`), n = Math.max(7, Math.min(120, Math.round((dernier - auj) / 864e5) + 1));
    const demain = jourLocal(new Date(+auj + 864e5)), titre = (j) => { if (j === jourLocal(auj)) return 'Aujourd’hui'; if (j === demain) return 'Demain'; const t = new Date(`${j}T12:00`).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' }); return t[0].toUpperCase() + t.slice(1); };
    const liste = el('div', { className: 'pile' }), bande = el('div', { className: 'frise' }), changer = bouton('', () => { toutVoir = !toutVoir; montrer(); }, 'discret');
    const montrer = () => {
      for (const b of bande.children) b.ariaPressed = String(!toutVoir && b.dataset.jour === jourVu);
      changer.textContent = toutVoir ? 'Voir un jour à la fois' : 'Voir tout le programme'; changer.hidden = jours.size < 2;
      liste.replaceChildren(...(toutVoir ? [...jours.keys()] : [jourVu]).flatMap((j) => [el('h3', { textContent: titre(j) }), jours.has(j) ? el('ul', { className: 'prevues' }, ...jours.get(j).map((p) => lignePrevue(p, !toutVoir, () => regarder(tous, tous.indexOf(p))))) : el('p', { className: 'vide', textContent: 'Rien ce jour-là.' })]));
    };
    for (let k = 0; k < n; k++) {
      const d = new Date(auj); d.setDate(d.getDate() + k); const j = jourLocal(d), nb = jours.get(j)?.length ?? 0;
      const b = el('button', { type: 'button', ariaLabel: `${titre(j)}, ${nb} vidéo${s(nb)}`, onclick: () => { jourVu = j; toutVoir = false; montrer(); } }, el('small', { textContent: d.toLocaleDateString(LOCALE, { weekday: 'short' }) }), el('b', { textContent: String(d.getDate()) }), el('span', {}, ...Array.from({ length: Math.min(nb, 4) }, () => el('i')))); b.dataset.jour = j; bande.append(b);
    }
    const tous = [...jours.values()].flat(), voir = bouton('Voir mes vidéos à la suite', () => regarder(tous, Math.max(0, tous.findIndex((p) => jourLocal(new Date(p.scheduledFor)) >= jourVu))), 'second voir-suite');
    remplir(zone, bande, voir, liste, changer, pleine && note('Seules 100 vidéos prévues s’affichent ici. Les autres partiront aussi.')); montrer();
    const vu = [...bande.children].find((b) => b.dataset.jour === jourVu); if (vu) bande.scrollLeft = vu.offsetLeft - bande.offsetLeft > bande.clientWidth ? vu.offsetLeft - bande.offsetLeft - 8 : 0;
  }
  // Première image de la vidéo prévue, quand Zernio donne le fichier.
  function vignette(p) {
    const m = p.mediaItems?.find((x) => x.type === 'video'), img = m?.thumbnailUrl ?? p.thumbnailUrl; if (img) return el('img', { src: img, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer', onerror: (e) => e.target.remove() });
    if (!m?.url || navigator.connection?.saveData) return null; return el('video', { src: `${m.url}#t=2`, muted: true, playsInline: true, preload: 'metadata', tabIndex: -1, ariaHidden: 'true', onerror: (e) => e.target.remove() });
  }
  const premiere = (p) => (p.title || p.content || 'Sans légende').split('\n')[0];
  const reseaux = (p) => [...new Set((p.platforms ?? []).map((j) => RESEAUX[j.platform]?.nom ?? j.platform))].join(' et ');
  const entete = (p, h) => [el('b', { textContent: premiere(p), translate: false }), el('small', { textContent: [h, reseaux(p)].filter(Boolean).join(', ') })];
  // La vidéo telle qu'elle partira : Zernio garde le fichier d'une vidéo programmée.
  function apercu(p) {
    const url = p.mediaItems?.find((m) => m.type === 'video' && m.url)?.url; if (!url) return null;
    const v = el('video', { src: `${url}#t=3`, controls: true, playsInline: true, preload: 'metadata', className: 'apercu-prevu' });
    v.onerror = () => v.replaceWith(note('L’aperçu ne se lit pas ici.'), el('a', { href: url, target: '_blank', rel: 'noopener', className: 'note', textContent: 'Ouvrir la vidéo' })); return v;
  }
  // Plein écran, l'une après l'autre. « Modifier » referme et ouvre la fiche de la vidéo.
  const regarder = (l, i) => defiler(l, i, (p) => { jourVu = jourLocal(new Date(p.scheduledFor)); toutVoir = false; page.querySelector(`.frise [data-jour="${jourVu}"]`)?.click(); const li = page.querySelector(`[data-post="${CSS.escape(p.id)}"]`); if (li && li.children.length === 1) li.firstChild.click(); li?.scrollIntoView({ block: 'start' }); });
  function lignePrevue(p, image, voir) {
    const li = el('li'), t = bouton('', (e) => (voir && e.target.matches('img,video,.lire') ? voir() : li.lastChild === t ? li.append(detail()) : li.lastChild.remove())); li.dataset.post = p.id; t.append(...[image && el('span', { className: 'lire' }, vignette(p))].filter(Boolean), el('span', {}, ...entete(p, '')), el('time', { textContent: heureLocale(new Date(p.scheduledFor)) })); li.append(t);
    function detail() {
      const date = el('input', { type: 'datetime-local', value: pourChamp(new Date(p.scheduledFor)) }), texte = el('textarea', { rows: 6, value: p.content ?? '' }), dit = erreur(''), droitsYt = droitsDans(p.platforms?.find((j) => j.platform === 'youtube')?.customContent); dit.hidden = true;
      const faire = (b, action) => async () => { b.disabled = true; dit.hidden = true; try { await action(); await ouvrir(); } catch (e) { dit.textContent = e.message; dit.hidden = false; b.disabled = false; } };
      const zone = el('div'), prieres = () => { const d = new Date(date.value); if (d > 0) zone.replaceChildren(boutonsPriere({ jour: d, reglage: reglages().priere, allumee: (k, q) => +q === +d, change: (k, q) => { date.value = pourChamp(q); prieres(); } })); }; date.onchange = prieres; prieres();
      const ok = bouton('Enregistrer'), vite = bouton('Publier maintenant'), sup = bouton('Supprimer', null, 'discret'), url = `/posts/${encodeURIComponent(p.id)}`;
      ok.onclick = faire(ok, () => { const d = new Date(date.value); if (!(d - Date.now() > 5 * 60000)) throw new Refus('Choisis une date dans plus de 5 minutes.'); return api(url, { methode: 'PATCH', corps: { content: texte.value, scheduledFor: d.toISOString(), ...comptesCorriges(p, texte.value) } }); });
      deuxFois(vite, 'Appuie encore pour publier', faire(vite, () => api(url, { methode: 'PATCH', corps: { publishNow: true } })));
      deuxFois(sup, 'Appuie encore pour supprimer', faire(sup, () => api(url, { methode: 'DELETE' })));
      return el('div', { className: 'detail' }, apercu(p), el('label', {}, 'Date et heure', date), zone, el('label', {}, 'Légende', texte), droitsYt && note(`Ajouté à la fin sur YouTube : ${droitsYt}`), dit, el('div', { className: 'duo' }, ok, vite), sup);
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
  const F = { source: 'sourate', sourate: 67, cible: 60, voix: '', fonds: 'varies', pas: 1, heures: reglages().heures ?? [reglages().heure ?? '18:00'], prieres: (reglages().prieres ?? []).filter(estPriere), auto: true, jour: '', vers: null, l: [], comptes: [], prevus: [], cause: '', rapide: null };
  if (!F.heures.length && !F.prieres.length) F.heures = ['18:00'];
  async function ouvrirSerie(source = F.source, sourate = F.sourate) {
    F.source = source; F.sourate = sourate; F.voix ||= app.maVoix(); F.jour ||= jourLocal(new Date(Date.now() + 864e5)); F.rapide ??= app.qualite() <= 720;
    F.heures.sort(); location.hash = '#/serie'; await calculer();
  }
  async function afficherSerie() {
    if (!F.jour) await ouvrirSerie();
    rendre(); if (!reglages().cle) return;
    try { const { comptes } = await comptesRelies(); F.comptes = comptes; retenir({ yt: comptes.some((c) => c.platform === 'youtube') }); F.cause = ''; F.vers = (F.vers ?? reglages().vers ?? comptes.map((c) => c.id)).filter((x) => comptes.some((c) => c.id === x)); if (!F.vers.length) F.vers = comptes.map((c) => c.id); F.prevus = (await api('/posts?status=scheduled&limit=100&fields=scheduledFor').catch(() => ({}))).data?.map((p) => +new Date(p.scheduledFor)) ?? []; }
    catch (e) { F.cause = e.message; }
    rendre();
  }
  let calcul = 0;
  // « Moins d'1 minute » : tout ce qui est proposé tient dans un Short YouTube. Allumé d'office quand une chaîne YouTube est reliée.
  const enBref = () => reglages().court ?? limiteCourte() < Infinity, maxi = () => (enBref() ? 59 : Infinity);
  // Le vendredi, un passage du vendredi (52 en réserve : un an sans répétition) ; pendant le Ramadan, un passage du Ramadan par jour.
  const special = () => reglages().special !== false, datesDe = (n) => calendrier(n, { jour: jourLocal(leJour()), heures: moments(), pas: F.pas, priere: reglages().priere });
  const themesDe = (dates) => { const vus = {}; return dates.map((d) => { if (!special()) return ''; const k = vus[d.jour] = (vus[d.jour] ?? 0) + 1, j = new Date(`${d.jour}T12:00`), v = j.getDay() === 5, r = enRamadan(j); return v && k === 1 ? 'vendredi' : r && k === (v ? 2 : 1) ? 'ramadan' : ''; }); };
  const plan = () => { const p = { vendredi: 0, ramadan: 0, '': 0 }; for (const t of themesDe(datesDe(parSemaine()))) p[t]++; return p; };
  const groupe = (x) => (special() && ['vendredi', 'ramadan'].includes(x.theme) ? x.theme : '');
  // Après un changement de jour ou de rythme : on garde ce qui convient, on retire le surplus, on complète ce qui manque.
  async function equilibrer() {
    const p = plan(), c = calcul; F.l = F.l.filter((x) => p[groupe(x)]-- > 0); for (const k in p) p[k] = Math.max(0, p[k]); rendre(); if (!Object.values(p).some(Boolean)) return;
    try { const l = await app.idees(p, F.l.map((x) => x.cle), maxi(), special()); if (c === calcul && F.source === 'idees') F.l.push(...l.filter((x) => !F.l.some((y) => y.cle === x.cle)).map((x) => ({ ...x, pris: true }))); } catch (e) { F.cause = e.message; }
    if (c === calcul) rendre();
  }
  async function calculer() {
    const n = ++calcul; F.l = []; F.cause = ''; rendre();
    try {
      let l;
      if (F.source === 'idees') { F.auto = true; l = (await app.idees(plan(), [], maxi(), special())).map((x) => ({ ...x, pris: true })); }
      else {
        const m = await app.minutage(F.voix, F.sourate), t = await app.textes(F.sourate); Object.assign(F, { m, t });
        l = decouperSerie(t, { ...m, cible: F.cible, max: F.cible === 60 ? 59 - app.avert() : Infinity }); const fonds = await app.fonds(l.length);
        let k = 0; l = l.map((x, i) => ({ ...x, sourate: F.sourate, recitateur: F.voix, fond: fonds[i], partie: l.length > 1 ? [i + 1, l.length] : null, faite: app.faite({ sourate: F.sourate, ...x }) })); for (const x of l) x.pris = !x.faite && k++ < parSemaine(); F.auto = true;
      }
      if (n !== calcul) return; F.l = l;
    } catch (e) { if (n !== calcul) return; F.cause = e.message; }
    rendre();
  }
  const dureeDe = (x) => (x.a < F.m.debuts.length ? F.m.debuts[x.a] : F.m.fin) - F.m.debuts[x.de - 1] + (x.de === 1 ? F.m.ouverture : 0);
  const moments = () => [...F.heures, ...F.prieres], parSemaine = () => 7 * moments().length; // de quoi tenir une semaine, au rythme choisi
  const D = (x) => x.duree + app.avert(); // durée de la vidéo entière, écran d'avertissement compris
  // Plus ou moins de vidéos par jour : les heures déjà choisies restent, et la liste s'adapte tant qu'on n'y a pas touché.
  const leJour = () => { const [y, m, d] = (F.jour || jourLocal(new Date())).split('-').map(Number); return new Date(y, m - 1, d); };
  const enPlus = () => { F.heures.push(heureLibre(moments().map((h) => heureLocale(momentDe(h, leJour(), reglages().priere))))); return changerRythme(); };
  const enMoins = () => { if (F.heures.length) F.heures.pop(); else F.prieres.pop(); return changerRythme(); };
  async function changerRythme() {
    retenir({ heures: F.heures, prieres: F.prieres });
    if (F.source === 'sourate') { if (F.auto) { let k = 0; for (const x of F.l) x.pris = !x.faite && k++ < parSemaine(); } rendre(); return; }
    if (F.auto) await equilibrer(); else rendre();
  }
  function segments(l, vaut, change) { return el('div', { className: 'segments' }, ...l.map(([k, t]) => { const b = bouton(t, () => { change(k); }); b.ariaPressed = String(k === vaut); return b; })); }
  function champ(nom, e) { return el('label', {}, nom, e); }
  function choixListe(options, vaut, change) { const x = el('select', {}, ...options.map(([v, t]) => el('option', { value: v, textContent: t, selected: String(v) === String(vaut) }))); x.onchange = () => change(x.value); return x; }

  function rendre() {
    const pris = F.l.filter((x) => x.pris), dates = pris.length && F.jour ? calendrier(pris.length, { jour: F.jour, heures: moments(), pas: F.pas, priere: reglages().priere }) : [], haut = form.scrollTop;
    if (F.source === 'idees' && special()) { // chaque passage du vendredi tombe un vendredi
      const reste = [...pris], ou = pris.map((x) => F.l.indexOf(x)), rang = themesDe(dates).map((t) => { const i = reste.findIndex((x) => groupe(x) === t); return reste.splice(i < 0 ? 0 : i, 1)[0]; });
      rang.forEach((x, i) => { F.l[ou[i]] = x; pris[i] = x; });
    }
    pris.forEach((x, i) => { x.date = dates[i]; });
    const total = pris.reduce((x, y) => x + D(y), 0), vit = app.vitesse(F.rapide ? 720 : app.qualite()), r = reglages(), tt = F.comptes.some((c) => c.platform === 'tiktok' && F.vers?.includes(c.id));
    const deja = dates.filter((d) => F.prevus.some((p) => Math.abs(p - d) < 10 * 60000)).length;
    const jour = el('input', { type: 'date', value: F.jour, min: jourLocal(new Date()) }); jour.onchange = () => { if (jour.value) { F.jour = jour.value; if (F.source === 'idees' && F.auto) equilibrer(); else rendre(); } };
    // L'heure et les minutes se choisissent dans deux listes : on voit tout de suite que chaque heure se règle.
    const deux = (n) => String(n).padStart(2, '0'), liste = (n, vaut, nom, change) => { const x = choixListe(Array.from({ length: n }, (_, i) => [deux(i), deux(i)]), vaut, change); x.ariaLabel = nom; x.translate = false; return x; };
    const heure = (h0, k) => {
      const [h, m] = h0.split(':'), poser = (v) => { F.heures[k] = v; retenir({ heures: F.heures, heure: F.heures[0] }); rendre(); }, ote = bouton('Retirer', () => { F.heures.splice(k, 1); changerRythme(); }, 'discret'); ote.disabled = nh <= 1;
      const reglage = el('div', { className: 'horloge', dir: 'ltr' }, liste(24, h, 'Heures', (v) => poser(`${v}:${m}`)), el('span', { textContent: 'h', translate: false }), liste(60, m, 'Minutes', (v) => poser(`${h}:${v}`))); return el('li', {}, reglage, ote);
    };
    const nh = moments().length, double = new Set(F.heures).size < F.heures.length || dates.some((d, i) => i && +d === +dates[i - 1]);
    const moins = bouton('−', enMoins), plus = bouton('+', enPlus); moins.disabled = nh <= 1; plus.disabled = nh >= MAX_JOUR; moins.ariaLabel = 'Une vidéo de moins par jour'; plus.ariaLabel = 'Une vidéo de plus par jour';
    const inter = (nom, oui, change) => { const c = el('input', { type: 'checkbox', checked: oui }); c.onchange = () => { change(c.checked); rendre(); }; return el('label', { className: 'bascule' }, nom, c); };
    const longs = F.comptes.some((c) => c.platform === 'youtube' && F.vers?.includes(c.id)) ? pris.filter((x) => risqueShort(D(x))).length : 0, nullePart = longs > 0 && ytCourt() && !tt;
    const pri = { angle: 12, decalage: 0, ...r.priere }, reglerPriere = (x) => { retenir({ priere: { ...pri, ...x } }); rendre(); };
    const ce = (k, angle) => heureLocale(momentDe(k, leJour(), { angle }));
    const choisirPriere = (k) => { if (F.prieres.includes(k)) { if (nh <= 1) return; F.prieres = F.prieres.filter((x) => x !== k); } else if (nh < MAX_JOUR) F.prieres = [...F.prieres, k]; changerRythme(); };
    const trop = pris.find((x) => F.comptes.some((c) => F.vers?.includes(c.id) && D(x) > RESEAUX[c.platform].max));
    const go = bouton(pris.length ? `Créer et programmer ${pris.length} vidéo${s(pris.length)}` : 'Coche au moins une vidéo', () => demarrer(pris), 'principal'); go.disabled = !pris.length || !F.vers?.length || !!trop || double || nullePart || !!lireFile();
    const ouvert = F.l.findIndex((x) => x.ouvert);
    remplir(form,
      segments([['sourate', 'Une sourate'], ['idees', 'Idées variées']], F.source, (k) => { F.source = k; calculer(); }),
      ...(F.source === 'sourate' ? [
        el('div', { className: 'duo' }, champ('Sourate', choixListe(app.sourates().map((x) => [x.n, `${x.n}. ${x.nom}`]), F.sourate, (v) => { F.sourate = +v; calculer(); })), champ('Voix', choixListe(app.voix(F.sourate), F.voix, (v) => { F.voix = v; calculer(); }))),
        el('p', { className: 'titre', textContent: 'Durée de chaque épisode' }), segments([[30, '30 s'], [60, '1 min'], [90, '1 min 30'], [180, '3 min']], F.cible, (k) => { F.cible = k; calculer(); })] : [note('Des passages connus, de thèmes différents, chacun avec sa voix et son fond.'),
        el('div', { className: 'options' }, inter('Moins d’1 minute, pour YouTube', enBref(), (oui) => { retenir({ court: oui }); setTimeout(calculer); })),
        el('div', { className: 'options' }, inter('Spécial vendredi et Ramadan', special(), (oui) => { retenir({ special: oui }); setTimeout(calculer); })), special() && note(pris.some((x) => x.theme === 'ramadan') ? 'Pendant le Ramadan : un passage sur le jeûne ou le Coran chaque jour.' : 'Le vendredi : un passage d’Al-Kahf ou d’une sourate liée à ce jour.'),
        enBref() && F.l.length > 0 && F.l.length < parSemaine() && note(`Seulement ${F.l.length} passages tiennent en moins d’une minute. Pour en avoir plus, décoche ce réglage.`)]),
      el('div', { className: 'rang' }, el('h3', { textContent: F.l.length ? (F.source === 'idees' ? `Tes ${F.l.length} vidéos` : `${F.l.length} épisode${s(F.l.length)}, ${pris.length} choisi${s(pris.length)}`) : 'Découpage…' }), F.source === 'idees' ? bouton('Changer tout', calculer, 'discret') : F.l.length > parSemaine() && bouton(pris.length === F.l.length ? `Les ${parSemaine()} prochains` : 'Tout cocher', () => { const tout = pris.length !== F.l.length; let k = 0; for (const x of F.l) x.pris = tout || (!x.faite && k++ < parSemaine()); F.auto = !tout; rendre(); }, 'discret')),
      el('ol', { className: 'episodes' }, ...F.l.map((x, i) => ligne(x, i, i === ouvert))),
      F.source === 'sourate' && F.l.length > 0 && note('Le découpage ne coupe jamais une phrase, d’après les traductions. Touche un épisode pour voir où il commence et finit, et l’ajuster.'),
      el('h3', { textContent: 'Quand' }), el('div', { className: 'duo' }, champ('Premier jour', jour), el('div', { className: 'compteur' }, el('span', { textContent: 'Vidéos par jour' }), el('div', {}, moins, el('output', { textContent: nh }), plus))),
      segments([[1, 'Tous les jours'], [2, '1 jour sur 2']], F.pas, (k) => { F.pas = k; if (F.source === 'idees' && F.auto) equilibrer(); else rendre(); }),
      el('p', { className: 'titre', textContent: 'À l’heure de la prière' }), boutonsPriere({ jour: leJour(), reglage: { angle: +pri.angle }, allumee: (k) => F.prieres.includes(k), change: choisirPriere }),
      note('Heures de Paris, recalculées pour chaque jour. Touche une prière pour publier à ce moment-là.'),
      F.prieres.length > 0 && el('div', { className: 'pile' }, champ('Moment exact', choixListe([[-30, '30 min avant'], [-15, '15 min avant'], [-5, '5 min avant'], [0, 'Pile à l’heure'], [5, '5 min après'], [10, '10 min après'], [15, '15 min après'], [20, '20 min après'], [30, '30 min après'], [45, '45 min après'], [60, '1 h après']], pri.decalage, (v) => reglerPriere({ decalage: +v }))),
        champ('Horaires de quelle mosquée', choixListe([[12, 'Musulmans de France'], [15, 'entre les deux'], [18, 'Ligue islamique mondiale']].map(([a, qui]) => [a, `Fajr ${ce('fajr', a)}, Isha ${ce('isha', a)} (${qui})`]), pri.angle, (v) => reglerPriere({ angle: +v })))),
      F.heures.length > 0 && el('p', { className: 'titre', textContent: F.prieres.length ? 'À l’heure que tu veux' : nh > 1 ? 'Heures de publication' : 'Heure de publication' }), F.heures.length > 0 && el('ul', { className: 'heures' }, ...F.heures.map(heure)), nh < MAX_JOUR && bouton(F.heures.length ? 'Ajouter une autre heure' : 'Ajouter une heure précise', enPlus),
      nh >= MAX_JOUR && note('TikTok accepte 15 vidéos par 24 h, tu es au maximum.'), double && erreur('Deux vidéos sont à la même heure. Change une des heures.'),
      deja > 0 && note(`Tu as déjà ${deja} vidéo${s(deja)} programmée${s(deja)} à ces heures-là. Décale les heures ou le premier jour si tu veux les espacer.`),
      el('h3', { textContent: 'Où' }),
      ...(!r.cle || !F.comptes.length ? [F.cause ? erreur(F.cause) : null, !r.cle ? bouton('Relier mes comptes', () => app.configurer(afficherSerie)) : !F.cause && note('Recherche de tes comptes…')]
        : [el('div', { className: 'options' }, ...F.comptes.map((c) => inter(`${RESEAUX[c.platform].nom}, ${nomCompte(c)}`, F.vers.includes(c.id), (oui) => { F.vers = oui ? [...F.vers, c.id] : F.vers.filter((v) => v !== c.id); })), tt && inter('Autoriser les commentaires sur TikTok', !!r.comment, (oui) => retenir({ comment: oui }))),
          F.comptes.length < GRATUITS && !F.comptes.some((c) => c.platform === 'youtube') && bouton('Relier YouTube', () => app.configurer(() => { F.vers = null; afficherSerie(); }, 'youtube'))]),
      longs > 0 && el('div', { className: 'options' }, inter('YouTube seulement jusqu’à 1 minute', ytCourt(), (oui) => retenir({ ytCourt: oui }))),
      longs > 0 && !nullePart && note(ytCourt() ? `${longs} vidéo${s(longs)} de plus d’une minute : seulement sur TikTok. ${BLOQUE}` : `${longs} vidéo${s(longs)} de plus d’une minute. ${BLOQUE}`),
      nullePart && erreur(`${BLOQUE} Choisis des épisodes plus courts, ou ajoute TikTok.`),
      el('div', { className: 'options' }, app.qualite() > 720 && inter('Création plus rapide, en 720p', F.rapide, (oui) => { F.rapide = oui; }), F.source === 'sourate' && app.fondFixe() && inter('Un fond différent à chaque épisode', F.fonds === 'varies', (oui) => { F.fonds = oui ? 'varies' : 'meme'; }), inter('Écran d’avertissement au début', app.avert() > 0, (oui) => { app.avert(oui); if (F.source === 'idees' ? enBref() : F.cible === 60 && F.auto) setTimeout(calculer); })),
      note(['Ton style, ton pseudo et ton message du moment seront sur chaque vidéo. La légende est écrite pour chacune.', dates.length > 1 && `De ${quand(dates[0])} jusqu’au ${dates.at(-1).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long' })}.`, pris.length > 0 && (vit ? `Environ ${app.mots(total * vit)} de création sur cet appareil, appli ouverte et écran allumé.` : 'Garde l’appli ouverte et l’écran allumé pendant la création.')].filter(Boolean).join(' ')),
      F.cause && F.comptes.length > 0 && erreur(F.cause), trop && erreur(`Une vidéo dure ${app.mots(D(trop))} : c’est trop long pour TikTok par cette voie. Choisis des épisodes plus courts.`), lireFile() && erreur('Une série est déjà en cours. Termine-la ou abandonne-la depuis le Programme.'), go);
    form.scrollTop = haut;
  }
  function ligne(x, i, ouvert) {
    const c = el('input', { type: 'checkbox', checked: x.pris, ariaLabel: 'Choisir cette vidéo' }); c.onchange = () => { x.pris = c.checked; F.auto = false; rendre(); };
    const S = app.sourates()[x.sourate - 1], vers = x.de === x.a ? `verset ${x.de}` : `versets ${x.de} à ${x.a}`;
    const t = bouton('', () => { const o = !x.ouvert; for (const y of F.l) y.ouvert = false; x.ouvert = o; rendre(); }); t.ariaExpanded = String(!!ouvert);
    t.append(el('span', {}, el('b', { textContent: x.titre ?? (x.partie ? `Partie ${x.partie[0]}` : `Sourate ${S.nom}`) }), el('small', { textContent: [x.titre ? `${S.nom}, ${vers}` : vers, x.faite && 'déjà créée', x.pris && x.date && (moments().length > 1 || F.prieres.length ? `${court(x.date)} à ${heureLocale(x.date)}` : court(x.date)), x.pris && x.date && nomPriere(x.date.moment)].filter(Boolean).join(', ') })), el('small', { textContent: app.mots(D(x)) }));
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
    garderFile({ nom: F.source === 'idees' ? 'Ta semaine' : `Série ${S.nom}`, reglages: app.style(F.rapide), comptes: F.comptes.filter((c) => F.vers.includes(c.id)).map((c) => ({ id: c.id, platform: c.platform, username: nomCompte(c) })), permis: { comment: r.comment, duet: r.duet, stitch: r.stitch }, ytCourt: ytCourt(), priere: r.priere,
      items: pris.map((x) => ({ sourate: x.sourate, de: x.de, a: x.a, recitateur: x.recitateur, fond: F.source === 'sourate' && F.fonds === 'meme' && app.fondFixe() ? app.fondFixe() : x.fond, partie: x.partie ?? null, date: x.date.toISOString(), ...(estPriere(x.date.moment) && { moment: x.date.moment, jour: x.date.jour }), duree: D(x), etat: 'attente' })) });
    lancer();
  }
  // Une vidéo déjà passée d'heure (reprise plus tard) : toute la suite est décalée du nombre de jours qu'il faut.
  function recaler(f) {
    const reste = f.items.filter((x) => x.etat !== 'fait'), plus = (x, j) => { if (!x.moment) { const d = new Date(x.date); d.setDate(d.getDate() + j); return d; } const [y, m, d] = x.jour.split('-').map(Number), le = new Date(y, m - 1, d + j); return Object.assign(momentDe(x.moment, le, f.priere), { jour: jourLocal(le) }); };
    let j = 0; while (plus(reste[0], j) - Date.now() < 15 * 60000) j++;
    if (!j) return; for (const x of reste) { const d = plus(x, j); x.date = d.toISOString(); if (x.moment) x.jour = d.jour; x.idem = null; }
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
          Object.assign(x, { mediaLe: Date.now(), texte: v.legende, titre: v.titre, droits: v.droits, doute: v.doute, couverture: v.couverture, duree: v.duree ?? x.duree }); garderFile(f);
        }
        x.idem ||= crypto.randomUUID(); garderFile(f); dire('Enregistrement de la date…');
        const vers = f.ytCourt && risqueShort(x.duree) ? f.comptes.filter((c) => c.platform !== 'youtube') : f.comptes; // trop longue pour un Short : TikTok seulement
        const post = await api('/posts', { idem: x.idem, corps: corpsPost({ texte: x.texte, titre: x.titre, media: x.media, comptes: vers.length ? vers : f.comptes, permis: f.permis, date: new Date(x.date), couverture: x.couverture, droits: x.droits }) });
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
