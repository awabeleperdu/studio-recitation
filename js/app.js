import { RECITATEURS, TRADUCTIONS, FONDS, PHOTOS, AMBIANCES, COULEURS, STYLES, chargerSourates, chargerTextes, nbLettres, passageEntier } from './donnees.js?v=11';
import { decoder, enveloppe, bornes, pauses, caler } from './audio.js?v=11';
import { ouvrirSourate, chargerVoix, Import } from './source.js?v=11';
import { FORMATS, POLICES, chargerPolices, paginer, Peintre, opacite, couvrir, blocs, zone, NOMS, placeDe, avecPlace } from './rendu.js?v=11';
import { creerFeuille } from './feuille.js?v=11';
import { THEMES, IDEES } from './idees.js?v=11';
import { creerPlacement } from './placer.js?v=11';
import { ecrireLegende, tagsDe, MAX_TAGS } from './legende.js?v=11';
import { chercher } from './chercher.js?v=11';
import { preparerInstallation } from './installer.js?v=11';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...enfants) => { const e = Object.assign(document.createElement(tag), props); e.append(...enfants); return e; };
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const mots = (x) => { const s = Math.max(1, Math.round(x)); return s >= 3600 ? `${Math.floor(s / 3600)}\u00a0h\u00a0${String(Math.floor(s / 60) % 60).padStart(2, '0')}` : s < 60 ? `${s}\u00a0s` : `${Math.floor(s / 60)}\u00a0min${s % 60 ? `\u00a0${String(s % 60).padStart(2, '0')}` : ''}`; };
const garder = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage indisponible */ } };
const relire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };

// ───────── État ─────────
const defaut = {
  sourate: 67, de: 1, a: 5, recitateur: 'maher', format: '9:16', qualite: 1080, fps: 30,
  trad: 'hamidullah', tailleArabe: 84, tailleTrad: 38, police: 'Readex Pro', couleur: '#ffffff', voile: 40,
  decouper: true, numero: true, titre: true, nomVoix: true, nomImport: '', signature: '', montrePseudo: true, message: '', montreMessage: true, places: {}, tradGardee: 'hamidullah', styleId: '', basmala: true, pauseSup: 0, fond: { type: 'nature', id: 'aube' },
};
const st = { ...defaut, ...relire('studio', {}) };
if (!RECITATEURS.some((r) => r.id === st.recitateur)) st.recitateur = defaut.recitateur;
if (!FORMATS[st.format]) st.format = defaut.format;
const fourni = (f) => f?.type === 'uni' || (f?.type === 'nature' && FONDS.some((x) => x.id === f.id)) || (f?.type === 'photo' && PHOTOS.some((x) => x.id === f.id));
if (!fourni(st.fond)) st.fond = { ...defaut.fond };
const sauver = () => garder('studio', { ...st, fond: fourni(st.fond) ? { type: st.fond.type, id: st.fond.id, couleur: st.fond.couleur } : defaut.fond });
let sourates = [], importe = null, onglet = 'versets';
const S = () => sourates[st.sourate - 1];
const recitateur = () => RECITATEURS.find((r) => r.id === st.recitateur);
const dims = () => FORMATS[st.format];

// ───────── Segments ─────────
let segs = [];
async function construire() {
  const textes = await chargerTextes(st.sourate), tr = (i, t = textes) => (st.trad === 'aucune' ? '' : t[st.trad][i]);
  segs = [];
  if (!importe && st.basmala && st.de === 1 && st.sourate !== 1 && st.sourate !== 9) {
    const f = await chargerTextes(1);
    segs.push({ s: st.sourate, v: 0, num: 0, ar: f.ar[0], tr: tr(0, f) });
  }
  for (let v = st.de; v <= st.a; v++) segs.push({ s: st.sourate, v, num: v, ar: textes.ar[v - 1], tr: tr(v - 1) });
  await chargerPolices(st.police, `${st.message} ${st.signature} ${segs.map((x) => x.tr).join(' ').slice(0, 4000)}`);
}
const styleVideo = (x = st, s = sourates[x.sourate - 1]) => ({
  ...x, titreTexte: x.de === 1 && x.a === s.total ? `Sourate ${s.nom}` : x.de === x.a ? `Sourate ${s.nom}, verset ${x.de}` : `Sourate ${s.nom}, versets ${x.de} à ${x.a}`,
  voixTexte: x.nomVoix ? (importe && x === st ? x.nomImport.trim() : RECITATEURS.find((r) => r.id === x.recitateur).nom.split(',')[0]) : '', // sans « murattal » ni « mujawwad »
});

// D'où vient le son de la portion i : { src, k } (k = 0 pour la basmala, sinon le numéro du verset).
async function origine(i) {
  const seg = segs[i];
  if (importe) return { src: importe.src, k: seg.v - st.de + 1 };
  const src = await ouvrirSourate(recitateur(), seg.s);
  // Quelques enregistrements n'ont pas la basmala : on prend celle d'Al-Fatiha, par le même récitateur.
  if (seg.v === 0 && src.basmala === null) return { src: await ouvrirSourate(recitateur(), 1), k: 1 };
  return { src, k: seg.v };
}
const analyses = new WeakMap();
async function charger(i, { signal, avecSon = false } = {}) {
  const seg = segs[i], { src, k } = await origine(i);
  const [a, fin] = await Promise.all([src.bord(k, signal), src.bord(k + 1, signal)]), b = Math.max(fin, a + 0.3);
  const suite = i + 1 < segs.length ? await origine(i + 1) : null, avant = i ? await origine(i - 1) : null;
  const lie = !!suite && suite.src === src && suite.k === k + 1, lieAvant = !!avant && avant.src === src && avant.k === k - 1;
  const pages = paginer(seg, styleVideo(), ...dims());
  let son = null, temps = [];
  if (!analyses.has(src)) analyses.set(src, new Map());
  const memo = analyses.get(src);
  if (avecSon || (pages.length > 1 && !memo.has(k))) son = await src.decoder(a, b, signal);
  if (pages.length > 1) {
    // Chaque portion entre deux signes de pause est calée sur les respirations du récitateur.
    if (!memo.has(k)) memo.set(k, await src.respirations(a, b, son));
    temps = caler(pages.flatMap((p) => p.atomes), memo.get(k), a, b).map((t) => t - a);
  }
  let n = -1; const coupes = pages.slice(0, -1).map((p) => temps[n += p.atomes.length]);
  const silence = !suite ? 0.5 : lie ? st.pauseSup : Math.max(0.3, st.pauseSup);
  pages.forEach((p, j) => { p.t0 = j ? coupes[j - 1] : 0; p.t1 = j < pages.length - 1 ? coupes[j] : b - a + silence * 0.6; });
  return { son, src, a, b, silence, lie, pages, entree: lieAvant && !st.pauseSup ? 0 : 0.03, sortie: silence ? 0.1 : 0 };
}

// ───────── Fond ─────────
const portrait = () => { const [w, h] = dims(); return h >= w; };
const urlNature = (id) => `fonds/${id}-${portrait() ? 'p' : 'l'}.mp4`;
const vid = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, crossOrigin: 'anonymous' });
vid.addEventListener('error', () => { if (vid.getAttribute('src')) montrerErreur('Cette vidéo de fond ne se lit pas ici. Choisis un autre fond.'); });
let affiche = null;
// Photo fournie avec le site : chargée une seule fois, à la demande.
async function chargerPhoto(f) {
  if (f.img) return;
  const r = await fetch(`fonds/photos/${f.id}.jpg`);
  if (!r.ok) throw new Error(`La photo « ${f.id} » est introuvable sur le site (réponse ${r.status}).`);
  f.img = await createImageBitmap(await r.blob()); f.sujet = PHOTOS.find((x) => x.id === f.id).sujet;
}
function majFond() {
  const f = st.fond;
  if (f.type === 'photo' && !f.img) chargerPhoto(f).catch((e) => montrerErreur(e.message));
  const src = f.type === 'nature' ? urlNature(f.id) : f.type === 'video' ? f.url : '';
  if (vid.dataset.src !== src) {
    vid.dataset.src = src; affiche = null;
    if (src) {
      vid.src = src; vid.play().catch(() => {});
      if (f.type === 'nature') { const i = new Image(); i.onload = () => { if (vid.dataset.src === src) affiche = i; }; i.src = src.replace('.mp4', '.jpg'); }
    } else { vid.removeAttribute('src'); vid.load(); }
  }
}
function dessinFond(ctx, w, h) {
  const f = st.fond;
  if (f.type === 'uni') { ctx.fillStyle = f.couleur; ctx.fillRect(0, 0, w, h); return; }
  if (f.type === 'photo' && f.img) { couvrir(ctx, f.img, f.img.width, f.img.height, w, h, 1.06 + 0.06 * Math.sin(performance.now() / 14000), f.sujet); return; }
  if (vid.readyState >= 2) couvrir(ctx, vid, vid.videoWidth, vid.videoHeight, w, h);
  else if (affiche) couvrir(ctx, affiche, affiche.width, affiche.height, w, h);
  else { ctx.fillStyle = '#0d1a36'; ctx.fillRect(0, 0, w, h); }
}

// ───────── Aperçu ─────────
const toile = $('apercu'), pin = toile.getContext('2d', { alpha: false });
// Deux lecteurs en alternance : le suivant est prêt avant la fin du premier, sans trou.
const lecteurs = [new Audio(), new Audio()]; lecteurs.forEach((l) => { l.preload = 'auto'; });
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';
const ap = { i: 0, etat: 'arret', seg: null, page: null, jeton: 0, bande: null, suivante: null };
let peintre = null, style = null, feuille = null, ecoute = null; // ecoute : idée de vidéo en cours d'écoute

function taille() {
  const [W, H] = dims(), k = Math.min(1, 640 / Math.min(W, H));
  peintre = new Peintre(W, H, k); toile.width = peintre.w; toile.height = peintre.h; feuille?.ajuster();
}
function etat(e) { ap.etat = e; for (const v of [$('v-studio'), $('v-idees')]) { v.classList.toggle('joue', e === 'joue' || e === 'pause-verset'); v.classList.toggle('charge', e === 'charge'); } $('g-ecouter').lastChild.textContent = { joue: 'Pause', 'pause-verset': 'Pause', charge: 'Chargement…', pause: 'Reprendre' }[e] || 'Écouter'; $('t-jouer').setAttribute('aria-label', e === 'joue' ? 'Mettre en pause' : 'Lire l’aperçu'); }
function position() { $('t-pos').textContent = segs.length ? `${ap.i + 1} sur ${segs.length}` : ''; }
function montrer(i) {
  ap.i = Math.max(0, Math.min(segs.length - 1, i)); ap.seg = null;
  ap.page = paginer(segs[ap.i], styleVideo(), ...dims())[0]; position();
}
function arreter() { ap.jeton++; lecteurs.forEach((l) => l.pause()); ap.bande = ap.suivante = null; etat('arret'); }
// Une bande = environ une minute de son d'un seul tenant, à partir de la portion i.
async function preparer(i, libre) {
  const debut = await charger(i); let j = i, dernier = debut;
  while (!st.pauseSup && dernier.lie && j + 1 < segs.length && dernier.b - debut.a < 60) dernier = await charger(++j);
  const { url, debut: heure } = await debut.src.bande(debut.a, dernier.b + 0.1);
  const lecteur = lecteurs[libre];
  if (lecteur.src !== url) lecteur.src = url;
  lecteur.currentTime = Math.max(0, debut.a - heure);
  return { i, j, libre, lecteur, heure, seg: debut };
}
// Safari n'autorise le son que pendant l'appui : on ouvre les deux lecteurs tout de suite.
const debloquer = () => lecteurs.forEach((l) => { if (!l.src) { l.src = SILENCE; l.play().then(() => l.pause()).catch(() => {}); } });
async function jouer(i, prete = null) {
  const jt = ++ap.jeton; debloquer();
  if (!prete) { lecteurs.forEach((l) => l.pause()); if (i !== ap.i || !ap.seg) montrer(i); etat('charge'); }
  try {
    const bande = prete || await preparer(i, 0);
    if (jt !== ap.jeton) return;
    await bande.lecteur.play();
    if (jt !== ap.jeton) { bande.lecteur.pause(); return; }
    if (ap.bande && ap.bande.lecteur !== bande.lecteur) ap.bande.lecteur.pause();
    Object.assign(ap, { bande, seg: bande.seg, i, suivante: null }); position(); etat('joue');
    if (bande.j + 1 < segs.length) preparer(bande.j + 1, 1 - bande.libre).then((b) => { if (jt === ap.jeton) ap.suivante = b; }).catch(() => {});
  } catch (e) {
    if (jt !== ap.jeton) return;
    etat('arret');
    montrerErreur(e.name === 'NotAllowedError' ? 'Le navigateur a bloqué le son. Appuie encore une fois sur lecture.' : e.message);
  }
}
async function avancer() {
  const jt = ap.jeton, i = ap.i + 1, { bande, seg } = ap;
  if (i >= segs.length) { setTimeout(() => { if (jt === ap.jeton) { arreter(); montrer(0); } }, 400); return; }
  if (i <= bande.j) { const s = await charger(i); if (jt === ap.jeton) { ap.seg = s; ap.i = i; position(); etat('joue'); } return; }
  if (seg.silence) { bande.lecteur.pause(); await new Promise((ok) => setTimeout(ok, seg.silence * 1000)); if (jt !== ap.jeton) return; }
  jouer(i, ap.suivante?.i === i ? ap.suivante : null);
}
let derniere = 0;
function boucle(now) {
  requestAnimationFrame(boucle);
  if (($('v-studio').hidden && !ecoute) || !peintre || !style || $('d-creation').open || now - derniere < 30) return;
  derniere = now;
  let page = ap.page, alpha = 1;
  if (ap.seg && ap.bande && (ap.etat === 'joue' || ap.etat === 'pause-verset' || ap.etat === 'pause')) {
    const ici = ap.bande.heure + ap.bande.lecteur.currentTime, t = ici - ap.seg.a;
    page = ap.seg.pages.find((p) => t >= p.t0 && t < p.t1) || (t < 0.05 ? ap.seg.pages[0] : ap.etat === 'pause' ? ap.seg.pages.at(-1) : null);
    alpha = page && ap.etat !== 'pause' ? opacite(t, page) : 1;
    if (ap.etat === 'joue' && (ici >= ap.seg.b - 0.015 || ap.bande.lecteur.ended)) { etat('pause-verset'); avancer(); }
  }
  peintre.peindre(ecoute ? ecoute.pin : pin, style, page, alpha, dessinFond);
  if (!ecoute) placement.dessiner(pin, page);
}
requestAnimationFrame(boucle);

const lirePause = () => {
  if (ap.etat === 'joue' || ap.etat === 'pause-verset') { if (ap.etat === 'joue') { ap.bande.lecteur.pause(); etat('pause'); } else arreter(); }
  else if (ap.etat === 'pause' && ap.seg) { ap.bande.lecteur.play().then(() => etat('joue')).catch((e) => montrerErreur(e.message)); }
  else if (ap.etat === 'charge') arreter(); else jouer(ap.i);
};
$('t-jouer').onclick = lirePause;
const sauter = (d) => { const i = Math.max(0, Math.min(segs.length - 1, ap.i + d)); if (ap.etat === 'joue' || ap.etat === 'pause-verset') jouer(i); else { arreter(); montrer(i); } };
$('t-avant').onclick = () => sauter(-1); $('t-apres').onclick = () => sauter(1);

// Applique un changement. « texte » = les versets changent ; « page » = la mise en page change.
let tour = 0;
async function appliquer(quoi = 'dessin') {
  sauver(); const n = ++tour;
  if (quoi === 'texte' || quoi === 'page') arreter();
  if (quoi === 'texte') { await construire(); if (n !== tour) return; ap.i = 0; }
  if (quoi === 'page') { await construire(); if (n !== tour) return; }
  if (quoi === 'format') { arreter(); taille(); }
  style = styleVideo(); peintre ? peintre.vider() : taille();
  if (quoi !== 'dessin') montrer(ap.i); else if (ap.etat === 'arret') montrer(ap.i);
  majFond();
  majTitre(); marquerStyles();
}
const passage = (s) => `${sourates[s.sourate - 1].nom}, ${s.de === s.a ? `verset ${s.de}` : `versets ${s.de} à ${s.a}`}`;
async function majTitre() {
  $('s-titre').textContent = `${S().nom}, ${st.de === st.a ? st.de : `${st.de} à ${st.a}`}`; // court : la place manque sur téléphone
  const qui = importe ? st.nomImport.trim() || 'Ma récitation' : recitateur().nom, v = $('s-voix'), n = tour;
  v.classList.remove('erreur'); if (!v.textContent.startsWith(qui)) v.textContent = qui;
  try { const d = await dureeTotale(); if (n === tour) v.textContent = `${qui}, ${mots(d)}`; }
  catch (e) { if (n === tour) { v.textContent = e.message; v.classList.add('erreur'); } }
  const c = await coupure().catch(() => null); if (n === tour) $('onglets').firstChild.classList.toggle('attention', !!c);
}

async function dureeTotale() {
  if (importe) return importe.fin - importe.marques[0];
  const d = (await chargerVoix(st.recitateur)).s[st.sourate];
  if (!d) throw new Error(`${recitateur().nom} n’a pas d’enregistrement fiable pour cette sourate. Choisis une autre voix.`);
  return dureeDe(d, st);
}
function dureeDe(d, { sourate, de, a }) {
  const basmala = st.basmala && de === 1 && sourate !== 1 && sourate !== 9;
  const x = basmala && d.b >= 0 ? d.b : d.v[de - 1], y = a < d.v.length ? d.v[a] : d.f;
  return (y - x) / 1000 + (a - de + basmala) * st.pauseSup + (basmala && d.b < 0 ? 4 : 0);
}

// Un passage doit garder un sens complet : renvoie les versets à prendre si celui-ci coupe une phrase.
async function coupure() {
  if (importe) return null;
  const [de, a] = passageEntier(await chargerTextes(st.sourate), st.de, st.a);
  if (de === st.de && a === st.a) return null;
  const debut = de < st.de ? `le verset ${st.de} suit une phrase commencée avant` : '', fin = a > st.a ? `la phrase du verset ${st.a} continue au verset ${st.a + 1}` : '';
  const texte = [debut, fin].filter(Boolean).join(', et '); return { de, a, texte: `${texte[0].toUpperCase()}${texte.slice(1)}.` };
}
const completer = (c) => { lecture.debut = 0; Object.assign(st, { de: c.de, a: c.a }); return appliquer('texte').then(panneau); };

// ───────── Panneau de réglages ─────────
const ONGLETS = [
  ['versets', 'Versets', 'M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zm0 0v13'],
  ['voix', 'Voix', 'M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3'],
  ['fond', 'Fond', 'M3.5 5h17v14h-17zM3.5 16l5-5 4 4 3-3 5 4.5M15.5 8.8v.01'],
  ['texte', 'Texte', 'M5 7V4.5h14V7M12 4.5v15M9 19.5h6'],
  ['format', 'Format', 'M7 2.5V17h14.5M2.5 7H17v14.5'],
];
const icone = (d) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s; };
$('onglets').append(...ONGLETS.map(([id, nom, d]) => {
  const b = el('button', { type: 'button', onclick: () => { placement.quitter(false); onglet = id; panneau(); feuille.ouvrir(); } }, icone(d), nom);
  b.setAttribute('role', 'tab'); b.dataset.id = id; return b;
}));
const titre = (t) => el('p', { className: 'titre', textContent: t });
const bouton = (t, actif, f, classe = '') => { const b = el('button', { type: 'button', textContent: t, className: classe, onclick: f }); b.setAttribute('aria-pressed', !!actif); return b; };
function glisse(nom, cle, min, max, pas, unite, quoi, classe = '') {
  const o = el('output', { textContent: `${String(st[cle]).replace('.', ',')}${unite}` });
  const i = el('input', { type: 'range', min, max, step: pas, value: st[cle], ariaLabel: nom });
  let att;
  i.oninput = () => { st[cle] = +i.value; o.textContent = `${i.value.replace('.', ',')}${unite}`; clearTimeout(att); att = setTimeout(() => appliquer(quoi), 60); };
  return el('div', { className: `glisse ${classe}` }, el('span', { textContent: nom }), o, i);
}
function bascule(nom, cle, quoi) {
  const i = el('input', { type: 'checkbox', checked: st[cle], onchange: () => { st[cle] = i.checked; appliquer(quoi); } });
  return el('label', { className: 'bascule' }, nom, i);
}
const partie = (nom, ...enfants) => el('section', { className: 'partie' }, el('h3', { textContent: nom }), ...enfants);

// Liste des versets à toucher : le premier, puis le dernier.
const lecture = { cle: '', bloc: null, debut: 0 };
function listeVersets() {
  const cle = `${st.sourate} ${st.trad}`;
  if (lecture.cle !== cle) {
    const ol = el('ol', { className: 'versets' });
    Object.assign(lecture, { cle, debut: 0, ol, aide: el('p', { className: 'aide' }) }); lecture.bloc = el('div', {}, lecture.aide, ol);
    chargerTextes(st.sourate).then((t) => {
      ol.append(...t.ar.map((ar, i) => el('li', {}, el('button', { type: 'button', onclick: () => toucher(i + 1) }, el('span', { className: 'n', textContent: i + 1 }),
        el('span', { className: 'ar', lang: 'ar', dir: 'rtl', textContent: ar }), ...(st.trad === 'aucune' ? [] : [el('small', { textContent: t[st.trad][i] })])))));
      marquerVersets();
    }).catch((e) => montrerErreur(e.message));
  }
  marquerVersets(); return lecture.bloc;
}
function toucher(v) {
  if (!lecture.debut) { lecture.debut = st.de = st.a = v; } else { [st.de, st.a] = [Math.min(lecture.debut, v), Math.max(lecture.debut, v)]; lecture.debut = 0; }
  appliquer('texte').then(panneau);
}
function marquerVersets() {
  lecture.aide.textContent = lecture.debut ? `Verset ${lecture.debut} choisi. Touche maintenant le dernier verset.` : 'Touche le premier verset, puis le dernier.';
  [...lecture.ol.children].forEach((li, i) => li.firstChild.setAttribute('aria-pressed', i + 1 >= st.de && i + 1 <= st.a));
}

// Voix préférées, en haut de la liste.
const favoris = new Set(relire('favoris', []));
let motVoix = '';
function ligneVoix(r) {
  const absent = r.sauf.includes(st.sourate);
  const b = bouton('', r.id === st.recitateur, () => {
    if (st.recitateur === r.id && $('v-studio').classList.contains('joue')) { arreter(); montrer(ap.i); return; }
    st.recitateur = r.id; arreter(); appliquer(); document.querySelectorAll('.voix [aria-pressed]').forEach((x) => { if (x.dataset.voix) x.setAttribute('aria-pressed', x.dataset.voix === r.id); }); jouer(ap.i);
  });
  b.dataset.voix = r.id; b.disabled = absent; b.classList.toggle('absent', absent);
  b.append(el('b', { textContent: r.nom }), el('small', { textContent: absent ? 'n’a pas cette sourate' : r.arabe, dir: absent ? 'ltr' : 'rtl', lang: absent ? 'fr' : 'ar' }));
  const e = el('button', { type: 'button', className: 'etoile', onclick: () => { favoris.has(r.id) ? favoris.delete(r.id) : favoris.add(r.id); garder('favoris', [...favoris]); panneau(); } }, icone('m12 4 2.5 5.1 5.6.8-4 4 .9 5.6-5-2.7-5 2.7.9-5.6-4-4 5.6-.8z'));
  e.setAttribute('aria-pressed', favoris.has(r.id)); e.ariaLabel = `${favoris.has(r.id) ? 'Retirer' : 'Mettre'} ${r.nom} ${favoris.has(r.id) ? 'des' : 'dans mes'} voix préférées`;
  return el('div', { className: 'voix' }, b, e);
}
const nombres = (de, a, choisi) => Array.from({ length: a - de + 1 }, (_, k) => el('option', { value: de + k, textContent: de + k, selected: de + k === choisi }));

// ───────── Styles : l'apparence, sans le passage, la voix ni le fond ─────────
const CLES_STYLE = ['police', 'couleur', 'tailleArabe', 'tailleTrad', 'trad', 'decouper', 'numero', 'titre', 'nomVoix', 'montrePseudo', 'places'];
let mesStyles = relire('styles', []), nomme = false; // nomme : le champ « Nom du style » est ouvert
const messageVu = () => (st.montreMessage ? st.message.trim() : '');
const photoStyle = () => ({ ...Object.fromEntries(CLES_STYLE.map((k) => [k, st[k]])), ...(messageVu() ? { message: messageVu() } : {}) });
const vautStyle = (s) => Object.entries(s.v).every(([k, v]) => (k === 'message' ? messageVu() === v : k === 'trad' && typeof v === 'boolean' ? (st.trad !== 'aucune') === v : k === 'places' ? JSON.stringify(st[k]) === JSON.stringify(v) : st[k] === v));
function poserStyle(s) {
  const v = { ...s.v };
  if (typeof v.trad === 'boolean') v.trad = v.trad ? (st.trad === 'aucune' ? st.tradGardee : st.trad) : 'aucune';
  if (v.trad === 'aucune' && st.trad !== 'aucune') st.tradGardee = st.trad;
  if (v.message) v.montreMessage = true;
  Object.assign(st, v, { styleId: s.id }); nomme = false; appliquer('page').then(panneau);
}
const garderStyles = () => { garder('styles', mesStyles); navigator.storage?.persist?.().catch(() => {}); };
function marquerStyles() {
  const l = [...STYLES, ...mesStyles]; document.querySelectorAll('#panneau [data-style]').forEach((b) => b.setAttribute('aria-pressed', vautStyle(l.find((s) => s.id === b.dataset.style))));
  const m = $('style-maj'), s = mesStyles.find((x) => x.id === st.styleId); if (m && s) m.hidden = vautStyle(s);
}
async function dessinerStyles(cartes) {
  const seg = segs[Math.min(1, segs.length - 1)], [W, H] = dims(), base = styleVideo(); if (!seg) return;
  for (const [s, c] of cartes) {
    const v = { ...s.v }; if (typeof v.trad === 'boolean') v.trad = v.trad ? (st.trad === 'aucune' ? st.tradGardee : st.trad) : 'aucune';
    const x = { ...base, ...v, message: '', signature: '' }, textes = await chargerTextes(seg.v ? seg.s : 1); await chargerPolices(x.police, seg.tr);
    const page = paginer({ ...seg, tr: x.trad === 'aucune' ? '' : textes[x.trad][Math.max(0, seg.v - 1)] }, x, W, H)[0], pe = new Peintre(W, H, 260 / Math.min(W, H)), r = 0.72;
    const g = document.createElement('canvas'); g.width = pe.w; g.height = pe.h; pe.peindre(g.getContext('2d', { alpha: false }), x, page, 1, dessinFond);
    // On montre le milieu de l'image : c'est là que se voit le style.
    const l = Math.min(pe.w, pe.h * 1.25), h = l * r; c.width = l; c.height = h; c.getContext('2d').drawImage(g, (pe.w - l) / 2, (pe.h - h) / 2, l, h, 0, 0, l, h);
  }
}
function blocStyles() {
  const cartes = [], carte = (s) => { const b = bouton('', vautStyle(s), () => poserStyle(s)), c = el('canvas', { width: 260, height: 187 }); b.dataset.style = s.id; b.append(c, el('span', { textContent: s.nom })); cartes.push([s, c]); return b; };
  const plus = bouton('', false, () => { nomme = !nomme; panneau(); if (nomme) $('style-nom').select(); }, 'plus'); plus.append(icone('M12 5v14M5 12h14'), el('span', { textContent: 'Enregistrer' }));
  const rang = el('div', { className: 'rangee styles' }, ...mesStyles.map(carte), plus, ...STYLES.map(carte));
  dessinerStyles(cartes).catch((e) => montrerErreur(e.message));
  const actif = mesStyles.find((s) => s.id === st.styleId), bas = [];
  if (nomme) {
    const n = el('input', { type: 'text', id: 'style-nom', maxLength: 24, value: `Mon style ${mesStyles.length + 1}` });
    const ok = () => { const s = { id: `perso-${Date.now()}`, nom: n.value.trim() || 'Mon style', v: photoStyle() }; mesStyles = [s, ...mesStyles]; st.styleId = s.id; sauver(); garderStyles(); nomme = false; panneau(); $('panneau').querySelector('.styles').scrollLeft = 0; };
    n.onkeydown = (e) => { if (e.key === 'Enter') ok(); };
    bas.push(el('label', {}, 'Nom du style', n), bouton('Enregistrer ce style', false, ok));
  } else if (actif) {
    const maj = bouton(`Mettre à jour « ${actif.nom} »`, false, () => { actif.v = photoStyle(); garderStyles(); panneau(); }); maj.id = 'style-maj'; maj.hidden = vautStyle(actif);
    bas.push(el('div', { className: 'choix' }, maj, bouton(`Supprimer « ${actif.nom} »`, false, (e) => { const b = e.currentTarget; if (!b.dataset.sur) { b.dataset.sur = 1; b.textContent = 'Appuie encore pour supprimer'; setTimeout(() => { delete b.dataset.sur; b.textContent = `Supprimer « ${actif.nom} »`; }, 3000); return; } mesStyles = mesStyles.filter((s) => s !== actif); st.styleId = ''; sauver(); garderStyles(); panneau(); })));
  }
  return [rang, ...bas];
}
const PROPOSITIONS = ['Sadaqa jariya pour ', 'Qu’Allah fasse miséricorde à nos défunts', 'Partage, ce sera une sadaqa jariya'];

const PANNEAUX = {
  versets() {
    if (importe) return [el('p', { textContent: `Récitation importée : ${importe.nom}` }), el('p', { className: 'note', textContent: `${S().nom}, versets ${st.de} à ${st.a}.` }),
      bouton('Corriger le calage', false, () => { location.hash = '#/import'; }), bouton('Revenir aux récitateurs', false, () => { importe = null; appliquer('texte').then(panneau); })];
    if (lecture.debut && lecture.debut !== st.de) lecture.debut = 0;
    const de = el('select', {}, ...nombres(1, S().total, st.de)), a = el('select', {}, ...nombres(st.de, S().total, st.a));
    de.onchange = () => { lecture.debut = 0; const ecart = st.a - st.de; st.de = +de.value; if (st.a < st.de) st.a = Math.min(S().total, st.de + ecart); appliquer('texte').then(panneau); };
    a.onchange = () => { lecture.debut = 0; st.a = +a.value; appliquer('texte').then(panneau); };
    const long = el('p', { className: 'note', hidden: true, textContent: 'C’est long : sur téléphone, fais plutôt plusieurs vidéos.' });
    dureeTotale().then((d) => { long.hidden = d <= 1200; }).catch(() => {}); // la cause est déjà affichée sous le titre
    const sens = el('div', { className: 'sens', hidden: true });
    coupure().then((c) => { if (c) { sens.hidden = false; sens.replaceChildren(el('p', { textContent: c.texte }), bouton(`Compléter : versets ${c.de} à ${c.a}`, false, () => completer(c))); } }).catch((e) => montrerErreur(e.message));
    return [
      el('div', { className: 'duo' }, el('label', {}, 'Du verset', de), el('label', {}, 'Au verset', a)),
      el('div', { className: 'choix' }, bouton(`Toute la sourate (${S().total} versets)`, st.de === 1 && st.a === S().total, () => { lecture.debut = 0; st.de = 1; st.a = S().total; appliquer('texte').then(panneau); })),
      sens, long,
      ...(st.sourate !== 1 && st.sourate !== 9 ? [bascule('Commencer par la basmala', 'basmala', 'texte')] : []),
      glisse('Silence ajouté entre les versets', 'pauseSup', 0, 2, 0.1, ' s', 'page'),
      partie('Choisir en lisant', listeVersets()),
    ];
  },
  voix() {
    const nom = bascule('Afficher le nom sur la vidéo', 'nomVoix', 'dessin');
    if (importe) {
      const n = el('input', { type: 'text', value: st.nomImport, maxLength: 40, placeholder: 'Ton nom, ou celui du récitateur' });
      n.oninput = () => { st.nomImport = n.value; appliquer(); };
      return [el('p', { textContent: 'La vidéo utilise ta propre récitation.' }), el('label', {}, 'Nom du récitateur', n), nom];
    }
    const q = el('input', { type: 'search', value: motVoix, placeholder: 'Chercher un récitateur', ariaLabel: 'Chercher un récitateur', autocomplete: 'off', enterKeyHint: 'search' });
    const liste = el('div', { className: 'liste' });
    const remplir = () => {
      const vus = chercher(RECITATEURS, motVoix, (r) => [r.nom, r.arabe]), pref = vus.filter((r) => favoris.has(r.id)), reste = vus.filter((r) => !favoris.has(r.id));
      liste.replaceChildren(...(pref.length ? [titre('Mes voix préférées'), ...pref.map(ligneVoix), ...(reste.length ? [titre('Toutes les voix')] : [])] : []), ...reste.map(ligneVoix),
        ...(vus.length ? [] : [el('p', { className: 'note', textContent: `Aucun récitateur ne correspond à « ${motVoix} ». Essaie avec une partie du nom.` })]));
    };
    q.oninput = () => { motVoix = q.value; remplir(); $('panneau').scrollTop = 0; }; q.onkeydown = (e) => { if (e.key === 'Enter') q.blur(); };
    remplir();
    return [el('div', { className: 'colle' }, q), nom, liste];
  },
  fond() {
    const f = st.fond, quel = PANNEAUX.sousFond || ({ uni: 'uni', photo: f.id ? 'photos' : 'fichier', video: 'fichier' }[f.credit ? 'x' : f.type] || (f.credit ? 'pexels' : 'nature'));
    const aller = (x) => () => { PANNEAUX.sousFond = x; panneau(); };
    const haut = el('div', { className: 'rangee sortes' }, ...[['nature', 'Vidéos'], ['photos', 'Photos'], ['uni', 'Couleur'], ['fichier', 'Mon fichier'], ['pexels', 'Chercher']].map(([id, nom]) => bouton(nom, quel === id, aller(id))));
    const galerie = (liste, type, vignette) => () => {
      const la = AMBIANCES.filter(([id]) => liste.some((x) => x.genre === id));
      if (!la.some(([id]) => id === PANNEAUX.ambiance)) PANNEAUX.ambiance = '';
      const filtre = (id) => () => { PANNEAUX.ambiance = id; panneau(); };
      return [
        el('div', { className: 'rangee filtres' }, bouton('Tout', !PANNEAUX.ambiance, filtre('')), ...la.map(([id, nom]) => bouton(nom, PANNEAUX.ambiance === id, filtre(id)))),
        el('div', { className: 'vignettes' }, ...liste.filter((x) => !PANNEAUX.ambiance || x.genre === PANNEAUX.ambiance).map((x) => {
          const b = bouton('', f.type === type && f.id === x.id, () => { st.fond = { type, id: x.id }; appliquer().then(panneau); });
          b.append(el('img', { src: vignette(x.id), alt: '', loading: 'lazy' }), el('span', { textContent: x.nom })); return b;
        })),
      ];
    };
    const corps = {
      nature: galerie(FONDS, 'nature', (id) => `fonds/${id}-p.jpg`),
      photos: galerie(PHOTOS, 'photo', (id) => `fonds/photos/${id}-v.jpg`),
      uni: () => {
        const libre = el('input', { type: 'color', value: f.type === 'uni' ? f.couleur : '#172b54', ariaLabel: 'Autre couleur' });
        libre.oninput = () => { st.fond = { type: 'uni', couleur: libre.value }; appliquer(); };
        return [el('div', { className: 'choix pastilles' }, ...COULEURS.map((c) => { const b = bouton('', f.type === 'uni' && f.couleur === c, () => { st.fond = { type: 'uni', couleur: c }; appliquer().then(panneau); }); b.style.background = c; b.ariaLabel = `Fond ${c}`; return b; }), libre)];
      },
      fichier: () => {
        const i = el('input', { type: 'file', accept: 'video/*,image/*', className: 'vh', onchange: () => i.files[0] && fondFichier(i.files[0]) });
        return [el('label', { className: 'depot' }, el('b', { textContent: f.nom && !f.credit ? f.nom : 'Choisir une vidéo ou une photo' }), el('span', { textContent: 'Le fichier reste sur ton appareil. Une vidéo courte tourne en boucle.' }), i)];
      },
      pexels: panneauPexels,
    }[quel]();
    return [haut, glisse('Assombrir', 'voile', 0, 90, 5, ' %', 'dessin', 'ligne'), ...corps];
  },
  texte() {
    const c = el('input', { type: 'color', value: st.couleur, ariaLabel: 'Couleur du texte' });
    c.oninput = () => { st.couleur = c.value; appliquer(); };
    let att; const ecrit = (cle, montre) => (e) => { const i = e.target; st[cle] = i.value; if (i.value) st[montre] = true; sauver(); clearTimeout(att); att = setTimeout(() => appliquer('page'), 250); const b = $(`voir-${cle}`); if (b) b.checked = st[montre]; };
    const sig = el('input', { type: 'text', value: st.signature, maxLength: 40, placeholder: '@tonpseudo', autocapitalize: 'off', spellcheck: false });
    sig.oninput = ecrit('signature', 'montrePseudo'); sig.onchange = () => navigator.storage?.persist?.().catch(() => {});
    const msg = el('textarea', { value: st.message, maxLength: 140, rows: 2, placeholder: 'Sadaqa jariya pour…' }); msg.oninput = ecrit('message', 'montreMessage');
    const voir = (nom, cle, id) => { const b = bascule(nom, cle, 'page'); b.lastChild.id = id; return b; };
    const deja = relire('messages', []), idees = [...deja, ...PROPOSITIONS.filter((p) => !deja.includes(p))];
    const choisir = (cle, v) => () => { st[cle] = v; appliquer('page').then(panneau); };
    return [
      ...blocStyles(),
      bouton('Déplacer les textes sur la vidéo', false, () => placement.entrer(), 'deplacer'),
      bouton('Voir la légende du post', false, voirLegende),
      partie('Pseudo et message',
        el('label', {}, 'Ton pseudo', sig),
        el('label', {}, 'Un message', msg),
        el('div', { className: 'rangee filtres' }, ...idees.map((t) => bouton(t.trim().replace(/pour$/, 'pour…'), false, () => { msg.value = t; msg.dispatchEvent(new Event('input')); if (t.endsWith(' ')) { msg.focus(); msg.setSelectionRange(t.length, t.length); } }))),
        voir('Afficher le pseudo', 'montrePseudo', 'voir-signature'), voir('Afficher le message', 'montreMessage', 'voir-message'),
        el('p', { className: 'note', textContent: 'Ils restent enregistrés sur cet appareil pour tes prochaines vidéos.' })),
      partie('Taille', glisse('Arabe', 'tailleArabe', 44, 120, 2, '', 'page'),
        ...(st.trad === 'aucune' ? [] : [glisse('Traduction', 'tailleTrad', 22, 60, 1, '', 'page')])),
      partie('Afficher aussi',
        bascule('Nom de la sourate', 'titre', 'dessin'), bascule('Nom du récitateur', 'nomVoix', 'dessin'),
        ...(st.trad === 'aucune' ? [] : [bascule('Numéro du verset dans la traduction', 'numero', 'page')])),
      partie('Traduction', el('div', { className: 'choix' }, ...TRADUCTIONS.map(([id, nom]) => bouton(nom, st.trad === id, choisir('trad', id))), bouton('Aucune', st.trad === 'aucune', choisir('trad', 'aucune')))),
      partie('Police et couleur',
        ...(st.trad === 'aucune' ? [] : [el('div', { className: 'choix' }, ...POLICES.map(([f, nom]) => { const b = bouton(nom, st.police === f, choisir('police', f)); b.style.fontFamily = `'${f}'`; return b; }))]),
        el('label', { className: 'bascule' }, 'Couleur du texte', c), bascule('Découper les longs versets', 'decouper', 'page')),
    ];
  },
  format() {
    const usage = { '9:16': 'TikTok', '16:9': 'YouTube', '1:1': 'Carré', '4:5': 'Instagram' };
    return [
      el('div', { className: 'choix formes' }, ...Object.entries(FORMATS).map(([id, [w, h]]) => {
        const b = bouton('', st.format === id, () => { st.format = id; appliquer('format').then(panneau); });
        const i = el('i'); i.style.width = `${(w / 1920) * 34}px`; i.style.height = `${(h / 1920) * 34}px`;
        b.append(i, el('span', { textContent: id }), el('small', { textContent: usage[id] })); return b;
      })),
      el('div', {}, titre('Qualité'), el('div', { className: 'choix' }, ...[[1080, '1080p'], [720, '720p, plus rapide']].map(([q, n]) => bouton(n, st.qualite === q, () => { st.qualite = q; sauver(); panneau(); })))),
      el('div', {}, titre('Images par seconde'), el('div', { className: 'choix' }, ...[24, 30, 60].map((q) => bouton(String(q), st.fps === q, () => { st.fps = q; sauver(); panneau(); })))),
    ];
  },
};
function panneau() {
  for (const b of $('onglets').children) b.setAttribute('aria-selected', b.dataset.id === onglet);
  const p = $('panneau'), memeOnglet = p.dataset.id === onglet, haut = p.scrollTop, cotes = [...p.querySelectorAll('.rangee')].map((r) => r.scrollLeft);
  p.replaceChildren(...PANNEAUX[onglet]()); p.dataset.id = onglet; p.scrollTop = memeOnglet ? haut : 0; if (memeOnglet) p.querySelectorAll('.rangee').forEach((r, i) => { r.scrollLeft = cotes[i] || 0; });
}

async function fondFichier(fichier, credit) {
  const url = URL.createObjectURL(fichier);
  if (fichier.type.startsWith('image/')) {
    try { st.fond = { type: 'photo', img: await createImageBitmap(fichier), nom: fichier.name, credit }; }
    catch { montrerErreur('Cette image ne s’ouvre pas ici. Essaie en JPG ou PNG.'); return; }
  } else st.fond = { type: 'video', blob: fichier, url, nom: fichier.name, credit };
  await appliquer(); panneau();
}

// ───────── Pexels (clé gratuite de l’utilisateur, gardée dans son navigateur) ─────────
const px = { q: 'nature', genre: 'videos', res: null, etat: '' };
function panneauPexels() {
  const cle = relire('pexels', '');
  if (!cle) {
    const i = el('input', { type: 'password', placeholder: 'Colle ta clé ici', autocomplete: 'off' });
    const lien = el('a', { href: 'https://www.pexels.com/api/', target: '_blank', rel: 'noopener', textContent: 'pexels.com/api' });
    return [el('p', { className: 'note' }, 'Pour chercher parmi toutes les vidéos Pexels, il faut une clé gratuite, à créer sur ', lien, '. Elle reste dans ce navigateur.'), el('label', {}, 'Clé Pexels', i),
      bouton('Enregistrer la clé', false, () => { if (i.value.trim()) { garder('pexels', i.value.trim()); chercherPexels(); } })];
  }
  const q = el('input', { type: 'text', value: px.q, ariaLabel: 'Recherche', enterKeyHint: 'search' });
  q.onkeydown = (e) => { if (e.key === 'Enter') { px.q = q.value; chercherPexels(); } };
  return [
    el('div', { className: 'choix' }, ...[['videos', 'Vidéos'], ['photos', 'Photos']].map(([g, n]) => bouton(n, px.genre === g, () => { px.genre = g; px.q = q.value; chercherPexels(); })), bouton('Chercher', false, () => { px.q = q.value; chercherPexels(); })), q,
    ...(px.etat ? [el('p', { className: 'note', textContent: px.etat })] : []),
    el('div', { className: 'vignettes' }, ...(px.res || []).map((r) => {
      const b = bouton('', st.fond.credit === r.auteur && st.fond.idPx === r.id, () => prendrePexels(r)); b.style.backgroundImage = `url(${r.vignette})`; b.append(el('span', { textContent: r.auteur })); return b;
    })),
    el('p', { className: 'note' }, 'Vidéos et photos fournies par ', el('a', { href: 'https://www.pexels.com', target: '_blank', rel: 'noopener', textContent: 'Pexels' }), '. '),
    bouton('Changer de clé', false, () => { garder('pexels', ''); px.res = null; px.etat = ''; panneau(); }),
  ];
}
async function chercherPexels() {
  px.etat = 'Recherche…'; px.res = null; panneau();
  try {
    const base = px.genre === 'videos' ? 'https://api.pexels.com/videos/search' : 'https://api.pexels.com/v1/search';
    const r = await fetch(`${base}?${new URLSearchParams({ query: px.q || 'nature', per_page: 24, orientation: portrait() ? 'portrait' : 'landscape', locale: 'fr-FR' })}`, { headers: { Authorization: relire('pexels', '') } });
    if (r.status === 401 || r.status === 403) { garder('pexels', ''); throw new Error('Pexels refuse cette clé. Vérifie-la et colle-la à nouveau.'); }
    if (r.status === 429) throw new Error('La limite de recherches de ta clé Pexels est atteinte. Réessaie dans une heure.');
    if (!r.ok) throw new Error(`Pexels a répondu ${r.status}.`);
    const d = await r.json();
    px.res = px.genre === 'videos' ? d.videos.map((v) => ({ id: v.id, vignette: v.image, auteur: v.user.name, fichiers: v.video_files })) : d.photos.map((p) => ({ id: p.id, vignette: p.src.medium, auteur: p.photographer, photo: p.src.large2x }));
    px.etat = px.res.length ? '' : `Aucun résultat pour « ${px.q} ». Essaie un mot plus simple.`;
  } catch (e) { px.etat = ''; montrerErreur(e.message === 'Failed to fetch' ? 'Pexels ne répond pas. Vérifie ta connexion.' : e.message); }
  if (onglet === 'fond') panneau();
}
async function prendrePexels(r) {
  px.etat = 'Téléchargement du fond…'; panneau();
  try {
    const cote = (f) => Math.min(f.width, f.height);
    const url = r.photo || [...r.fichiers].filter((f) => f.file_type === 'video/mp4').sort((a, b) => (cote(a) >= 1080 ? cote(a) : 9e4 - cote(a)) - (cote(b) >= 1080 ? cote(b) : 9e4 - cote(b)))[0].link;
    const rep = await fetch(url); if (!rep.ok) throw new Error(`réponse ${rep.status}`);
    const blob = await rep.blob(); px.etat = '';
    await fondFichier(new File([blob], `pexels-${r.id}`, { type: r.photo ? 'image/jpeg' : 'video/mp4' }), r.auteur); st.fond.idPx = r.id; panneau();
  } catch (e) { px.etat = ''; panneau(); montrerErreur(`Le fond n’a pas pu être téléchargé (${e.message}).`); }
}

// ───────── Création ─────────
let controle = null, resultat = null;
const etape = (x) => { for (const k of ['encours', 'fini', 'rate']) $(`c-${k}`).hidden = k !== x; };
let venuDesIdees = false;
async function creer(idees = false) {
  arreter(); vid.pause(); venuDesIdees = idees; placement.quitter(false);
  $('c-fermer').textContent = idees ? 'Une autre idée' : 'Revenir au studio'; $('c-fermer2').textContent = idees ? 'Revenir aux idées' : 'Revenir au studio';
  $('d-creation').open || $('d-creation').showModal();
  etape('encours'); $('c-titre').textContent = 'Création de la vidéo'; $('c-barre').value = 0;
  controle = new AbortController(); const { signal } = controle;
  let veille = null;
  try { veille = await navigator.wakeLock?.request('screen'); } catch { /* facultatif */ }
  const dire = (t) => { $('c-etat').textContent = t; };
  try {
    dire('Préparation…');
    const moteur = await import('./export.js?v=11');
    await moteur.choisirReglage(st.format, st.qualite, st.fps); // échoue tout de suite si l’appareil ne peut pas
    await construire();
    // 1. Audio : l'extrait est téléchargé avant de commencer (sauf s'il est très long, alors au fur et à mesure).
    const n = segs.length, ou = await Promise.all(segs.map((_, i) => origine(i)));
    const poids = ou.map(({ src, k }) => { const d = src.debuts || src.marques, f = k ? d[k] ?? src.finale : d[0]; return Math.max(0.5, f - (k ? d[k - 1] : src.basmala)); });
    const dureeEstimee = poids.reduce((x, y) => x + y, 0) + n * st.pauseSup;
    if (!importe && dureeEstimee < 2400) {
      let k = 0, ok = 0;
      const ouvrier = async () => { while (k < n) { const i = k++; await Promise.all([ou[i].src.bord(ou[i].k, signal), ou[i].src.bord(ou[i].k + 1, signal)]); ok++; dire(`Récitation : ${ok} sur ${n}`); $('c-barre').value = 0.05 * (ok / n); } };
      await Promise.all(Array.from({ length: Math.min(4, n) }, ouvrier));
    }
    const reglage = await moteur.choisirReglage(st.format, st.qualite, st.fps, dureeEstimee);
    // 2. Fond.
    let fond = st.fond;
    if (fond.type === 'nature') {
      dire('Fond vidéo…');
      const r = await fetch(urlNature(fond.id), { signal }); if (!r.ok) throw new Error(`Le fond « ${fond.id} » est introuvable sur le site (réponse ${r.status}).`);
      fond = { type: 'video', blob: await r.blob(), sansCoupure: true };
    }
    if (fond.type === 'photo') await chargerPhoto(fond);
    // 3. Images et son.
    const img = $('c-image'); img.width = reglage.w / 3; img.height = reglage.h / 3; const x = img.getContext('2d');
    const depart = performance.now();
    const { blob, duree } = await moteur.creerVideo({
      style: styleVideo(), reglage, fond, segments: segs.length, poids, dureeEstimee, titre: styleVideo().titreTexte,
      charger: (i, s) => charger(i, { signal: s, avecSon: true }),
    }, {
      signal, apercu: (c) => x.drawImage(c, 0, 0, img.width, img.height),
      progres: ({ part, reste, final }) => { $('c-barre').value = 0.05 + part * 0.95; dire(final ? 'Finalisation du fichier…' : `${Math.floor(part * 100)} %${reste ? `, encore ${mots(reste)} environ` : ''}`); },
    });
    if (resultat) URL.revokeObjectURL(resultat.url);
    const qui = importe ? st.nomImport.trim() || 'ma-recitation' : recitateur().nom;
    const nom = `${S().nom} ${st.de}-${st.a} ${qui} ${st.format.replace(':', 'x')}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-').toLowerCase() + '.mp4';
    resultat = { url: URL.createObjectURL(blob), fichier: new File([blob], nom, { type: 'video/mp4' }) };
    $('c-titre').textContent = 'Ta vidéo est prête'; $('c-video').src = resultat.url;
    Object.assign($('c-telecharger'), { href: resultat.url, download: nom });
    $('c-infos').textContent = `${reglage.w} × ${reglage.h}, ${mots(duree)}, ${(blob.size / 1e6).toFixed(1).replace('.', ',')} Mo. Créée en ${mots((performance.now() - depart) / 1000)}.${reglage.qualite < st.qualite ? ` Ton appareil ne gère pas le ${st.qualite}p, la vidéo est en ${reglage.qualite}p.` : ''}`;
    $('c-partager').hidden = !navigator.canShare?.({ files: [resultat.fichier] });
    if (st.montreMessage && st.message.trim()) garder('messages', [st.message.trim(), ...relire('messages', []).filter((m) => m !== st.message.trim())].slice(0, 4));
    $('c-fermer').before(document.querySelector('.legende')); nouvelleLegende(); etape('fini'); if (!importe) { faites.add(cleDe(st)); garder('faites', [...faites]); }
  } catch (e) {
    if (signal.aborted) { $('d-creation').close(); } else {
      console.error(e); $('c-titre').textContent = 'La vidéo n’a pas pu être créée';
      $('c-cause').textContent = /memory|allocation/i.test(e.message) ? 'Mémoire insuffisante. Choisis moins de versets ou la qualité 720p.' : `${e.message || e}`; etape('rate');
    }
  } finally { controle = null; veille?.release().catch(() => {}); }
}
$('b-creer').onclick = async () => {
  const c = await coupure().catch(() => null), cle = cleDe(st);
  if (!c || gardes.has(cle)) { creer(); return; }
  arreter(); $('o-texte').textContent = c.texte; $('o-completer').textContent = `Compléter : versets ${c.de} à ${c.a}`; $('d-coupe').showModal();
  $('o-completer').onclick = async () => { $('d-coupe').close(); await completer(c); creer(); };
  $('o-garder').onclick = () => { gardes.add(cle); $('d-coupe').close(); creer(); };
};
$('o-fermer').onclick = () => $('d-coupe').close();
$('c-retenter').onclick = () => creer(venuDesIdees);
$('c-annuler').onclick = () => controle?.abort(new DOMException('Annulé', 'AbortError'));
const fermer = () => { $('c-video').pause(); $('d-creation').close(); };
$('c-fermer').onclick = () => { fermer(); if (venuDesIdees) { proposer(); listerIdees(); } }; $('c-fermer2').onclick = fermer;
$('d-creation').addEventListener('cancel', (e) => { if (controle) e.preventDefault(); });
$('d-creation').addEventListener('close', () => { $('c-video').pause(); if (vid.dataset.src && !$('v-studio').hidden) vid.play().catch(() => {}); });
// ───────── Légende ─────────
$('l-plus').value = relire('legende-plus', '');
function compterTags(info = '') {
  const n = tagsDe($('l-texte').value).length, trop = n > MAX_TAGS;
  $('l-note').textContent = info || (trop ? `${n} hashtags : TikTok n’en accepte que ${MAX_TAGS}, enlèves-en ${n - MAX_TAGS}.` : `${n} hashtag${n > 1 ? 's' : ''} sur ${MAX_TAGS} possibles sur TikTok.`); $('l-note').classList.toggle('erreur', trop && !info);
}
function nouvelleLegende() {
  $('l-texte').value = ecrireLegende({ sourate: S(), de: st.de, a: st.a, voix: importe ? '' : st.recitateur, nomVoix: importe ? st.nomImport.trim() : recitateur().nom.split(',')[0], trad: st.trad, message: messageVu(), plus: $('l-plus').value });
  compterTags();
}
async function copierLegende() {
  const t = $('l-texte');
  try { await navigator.clipboard.writeText(t.value); compterTags('Légende copiée. Colle-la dans ton post.'); return true; }
  catch { t.focus(); t.select(); compterTags('La copie automatique est bloquée ici : le texte est sélectionné, choisis « Copier ».'); return false; }
}
// La légende se retrouve aussi à tout moment depuis l'onglet Texte.
function voirLegende() { $('e-fermer').before(document.querySelector('.legende')); nouvelleLegende(); $('d-legende').showModal(); $('e-fermer').focus(); }
$('e-fermer').onclick = () => $('d-legende').close();
$('l-texte').oninput = () => compterTags(); $('l-copier').onclick = copierLegende; $('l-autre').onclick = nouvelleLegende;
$('l-plus').onchange = () => { garder('legende-plus', $('l-plus').value.trim()); nouvelleLegende(); };
// Partager copie aussi la légende : TikTok n'accepte que la vidéo, il reste à coller le texte.
$('c-partager').onclick = () => { navigator.clipboard?.writeText($('l-texte').value).then(() => compterTags('Légende copiée. Colle-la dans ton post.')).catch(() => {}); return partager(); };
const partager = () => navigator.share({ files: [resultat.fichier] }).catch((e) => { if (e.name !== 'AbortError') montrerErreur(`Le partage a échoué (${e.message}). Utilise « Télécharger ».`); });
window.addEventListener('beforeunload', (e) => { if (controle) e.preventDefault(); });

// ───────── Bibliothèque ─────────
async function ouvrir(s, de, a) {
  try { [de, a] = passageEntier(await chargerTextes(s), de, a); } catch (e) { montrerErreur(e.message); return; }
  importe = null; Object.assign(st, { sourate: s, de, a }); onglet = 'versets'; location.hash = '#/studio';
}
function lister() {
  const q = $('recherche').value.trim(), nb = /^\d+$/.test(q) ? +q : 0;
  const vus = nb ? sourates.filter((s) => s.n === nb) : chercher(sourates, q, (s) => [s.nom, s.sens, s.arabe]);
  $('sourates').replaceChildren(...vus.map((s) => {
    const b = el('button', { type: 'button', onclick: () => ouvrir(s.n, 1, Math.min(s.total, s.total <= 12 ? s.total : 5)) },
      el('span', { className: 'n', textContent: s.n }), el('span', {}, el('b', { textContent: s.nom }), el('small', { textContent: `${s.sens}, ${s.total} versets` })), el('span', { className: 'ar', lang: 'ar', dir: 'rtl', textContent: s.arabe }));
    return el('li', {}, b);
  }));
  $('vide').hidden = !!vus.length;
}
$('recherche').oninput = lister;
$('b-idees').onclick = () => { location.hash = '#/idees'; };
$('b-reprendre').onclick = () => { location.hash = '#/studio'; };
function majReprise() {
  const vu = relire('studio', null); $('b-reprendre').hidden = !vu;
  if (vu) $('b-reprendre').lastElementChild.textContent = `${passage(st)}, ${importe ? 'ma récitation' : recitateur().nom}`;
}
$('b-importer').onclick = () => { location.hash = '#/import'; };

// ───────── Idées de vidéos : passage, voix et fond choisis tout seuls ─────────
const cleDe = (x) => `${x.sourate}:${x.de}-${x.a}`, auHasard = (l) => l[Math.floor(Math.random() * l.length)];
const faites = new Set(relire('faites', [])), gardes = new Set(); // vidéos déjà créées ; passages gardés malgré l'alerte
const ATTITREES = ['qatami', 'dossari', 'maher', 'afasy', 'sobhi', 'luhaidan', 'kurdi', 'juhany', 'baleela', 'ghamidi', 'jalil'];
const PLAGES = [['', 'Toutes durées', 0, 1e9], ['a', 'Moins de 30 s', 0, 30], ['b', '30 s à 1 min', 30, 60], ['c', '1 à 2 min', 60, 120], ['d', 'Plus de 2 min', 120, 1e9]];
const id = { theme: '', plage: '', prop: null, vues: [], durees: new Map(), jeton: 0 };
const dansPlage = (d, plage = id.plage) => { const [, , min, max] = PLAGES.find(([k]) => k === plage), s = Math.round(d); return s >= min && s < max; };
const choisies = (plage = id.plage) => IDEES.filter((x) => (!id.theme || x.theme === id.theme) && dansPlage(id.durees.get(x.cle) ?? 0, plage));
const voixPour = (s) => { const ok = (l) => l.filter((v) => !RECITATEURS.find((r) => r.id === v)?.sauf.includes(s)); const f = ok([...favoris]); return f.length ? f : ok([...new Set([st.recitateur, ...ATTITREES])]); };
const autre = (l, sauf) => auHasard(l.length > 1 ? l.filter((x) => x !== sauf) : l);
const fondDe = (nom) => ({ type: PHOTOS.some((x) => x.id === nom) ? 'photo' : 'nature', id: nom });
const vignetteDe = (f) => (f.type === 'photo' ? `fonds/photos/${f.id}.jpg` : urlNature(f.id).replace('.mp4', '.jpg'));

async function proposer(idee = null) {
  finEcoute(); const jt = ++id.jeton;
  if (!idee) {
    let l = choisies(); if (!l.length) l = IDEES;
    const neuves = l.filter((x) => !id.vues.includes(x.cle)), jamais = neuves.filter((x) => !faites.has(x.cle));
    if (!neuves.length) id.vues = [];
    idee = auHasard(jamais.length ? jamais : neuves.length ? neuves : l);
  }
  id.vues.push(idee.cle);
  let voix = auHasard(voixPour(idee.sourate));
  if (id.plage && dansPlage(id.durees.get(idee.cle))) { // la durée dépend de la voix : on en cherche une qui respecte la durée choisie
    const l = [...voixPour(idee.sourate)].sort(() => Math.random() - 0.5).slice(0, 6); voix = refDe(idee.sourate);
    for (const v of l) { const d = await chargerVoix(v).catch(() => null); if (d?.s[idee.sourate] && dansPlage(dureeDe(d.s[idee.sourate], idee))) { voix = v; break; } }
    if (jt !== id.jeton) return;
  }
  id.prop = { idee, recitateur: voix, fond: fondDe(auHasard(idee.fonds)) };
  await montrerIdee(jt);
}
// Fond clair : on l'assombrit juste assez pour que le texte blanc reste lisible.
function voilePour(img) {
  const c = el('canvas', { width: 24, height: 24 }), x = c.getContext('2d', { willReadFrequently: true }); couvrir(x, img, img.width, img.height, 24, 24);
  const d = x.getImageData(2, 5, 20, 14).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += 0.21 * d[i] + 0.72 * d[i + 1] + 0.07 * d[i + 2];
  return Math.round(Math.max(20, Math.min(65, 100 * (1 - 72 / (s / (d.length / 4))))) / 5) * 5;
}
async function montrerIdee(jt = ++id.jeton) {
  const p = id.prop, { idee } = p, r = RECITATEURS.find((x) => x.id === p.recitateur), s = sourates[idee.sourate - 1];
  $('g-titre').textContent = idee.titre;
  $('g-ref').textContent = idee.de === 1 && idee.a === s.total ? `Sourate ${s.nom}, en entier` : `${s.nom}, ${idee.de === idee.a ? `verset ${idee.de}` : `versets ${idee.de} à ${idee.a}`}`;
  $('g-voix').textContent = r.nom;
  try {
    const [t, voix, img] = await Promise.all([chargerTextes(idee.sourate), chargerVoix(p.recitateur), new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => non(new Error('L’image du fond ne se charge pas. Vérifie ta connexion.')); i.src = vignetteDe(p.fond); })]);
    if (jt !== id.jeton) return;
    p.voile = voilePour(img);
    if (ecoute) { Object.assign(st, { fond: { ...p.fond }, voile: p.voile }); style = styleVideo(); majFond(); return; } // le fond change sans couper le son
    $('g-voix').textContent = `${r.nom}, ${mots(dureeDe(voix.s[idee.sourate], idee))}`;
    const x = { ...st, ...reglagesIdee(p) }, [W, H] = dims(), tr = st.trad === 'aucune' ? '' : t[st.trad][idee.de - 1];
    await chargerPolices(st.police, `${tr} ${st.message} ${st.signature}`); if (jt !== id.jeton) return;
    const page = paginer({ s: idee.sourate, v: idee.de, num: idee.de, ar: t.ar[idee.de - 1], tr }, styleVideo(x), W, H)[0], pe = new Peintre(W, H, 400 / Math.min(W, H)), c = $('g-image');
    c.width = pe.w; c.height = pe.h; const sujet = PHOTOS.find((f) => f.id === p.fond.id)?.sujet;
    pe.peindre(c.getContext('2d', { alpha: false }), styleVideo(x), page, 1, (ctx, w, h) => couvrir(ctx, img, img.width, img.height, w, h, 1, sujet));
  } catch (e) { if (jt === id.jeton) montrerErreur(e.message); }
}
const reglagesIdee = (p) => ({ sourate: p.idee.sourate, de: p.idee.de, a: p.idee.a, recitateur: p.recitateur, fond: { ...p.fond }, voile: p.voile ?? st.voile });
// Écouter une idée : le lecteur du studio joue l'idée dans sa petite image, puis on remet le projet en cours comme il était.
async function ecouter() {
  if (ecoute) { lirePause(); return; }
  debloquer(); arreter(); const p = id.prop, c = $('g-image'), { sourate, de, a, recitateur: r, fond, voile } = st;
  ecoute = { avant: { sourate, de, a, recitateur: r, fond, voile }, importe, pin: c.getContext('2d', { alpha: false }) }; const moi = ecoute;
  importe = null; Object.assign(st, reglagesIdee(p)); etat('charge');
  try {
    peintre = null; await construire(); if (ecoute !== moi) return;
    ap.i = 0; montrer(0); style = styleVideo(); taille(); c.width = peintre.w; c.height = peintre.h; majFond();
    if (vid.dataset.src) vid.play().catch(() => {});
    await jouer(0);
  } catch (e) { if (ecoute === moi) { finEcoute(); montrerErreur(e.message); } }
}
function finEcoute() {
  if (!ecoute) return;
  arreter(); Object.assign(st, ecoute.avant); importe = ecoute.importe; ecoute = null; peintre = null; vid.pause();
}
$('g-ecouter').onclick = ecouter; $('g-image').onclick = ecouter;
const refDe = (s) => (recitateur().sauf.includes(s) ? 'maher' : st.recitateur); // voix qui sert à estimer les durées
const prendreIdee = () => { finEcoute(); importe = null; PANNEAUX.sousFond = null; Object.assign(st, reglagesIdee(id.prop)); sauver(); };
$('g-creer').onclick = () => { prendreIdee(); creer(true); };
$('g-modifier').onclick = () => { prendreIdee(); onglet = 'versets'; location.hash = '#/studio'; };
$('g-autre').onclick = () => proposer();
$('g-b-voix').onclick = async () => { const suite = ecoute && ap.etat !== 'arret' && ap.etat !== 'pause'; if (suite) debloquer(); finEcoute(); id.prop.recitateur = autre(voixPour(id.prop.idee.sourate).length > 1 ? voixPour(id.prop.idee.sourate) : ATTITREES.filter((v) => !RECITATEURS.find((r) => r.id === v).sauf.includes(id.prop.idee.sourate)), id.prop.recitateur); const p = id.prop; await montrerIdee(); if (suite && p === id.prop && !$('v-idees').hidden) ecouter(); };
$('g-b-fond').onclick = () => { const { idee, fond } = id.prop, tous = [...new Set([...idee.fonds, ...THEMES.find((t) => t.id === idee.theme).fonds])]; id.prop.fond = fondDe(autre(tous, fond.id)); montrerIdee(); };
function listerIdees() {
  const filtre = (k) => () => { id.theme = k; if (!choisies().length) id.plage = ''; listerIdees(); proposer(); }, r = $('g-themes'), cote = r.scrollLeft;
  r.replaceChildren(bouton('Tout', !id.theme, filtre('')), ...THEMES.map((t) => bouton(t.nom, id.theme === t.id, filtre(t.id)))); r.scrollLeft = cote;
  const q = $('g-durees'), cote2 = q.scrollLeft;
  q.replaceChildren(...PLAGES.map(([k, nom]) => { const n = choisies(k).length, b = bouton(k ? `${nom} (${n})` : nom, id.plage === k, () => { id.plage = k; listerIdees(); proposer(); }); b.disabled = !n; return b; })); q.scrollLeft = cote2;
  const l = choisies(); $('g-nombre').textContent = `${l.length} idée${l.length > 1 ? 's' : ''}`; $('g-ref-voix').textContent = `Durées avec la voix de ${recitateur().nom.split(',')[0]}. Elles changent un peu selon le récitateur.`;
  $('g-liste').replaceChildren(...l.map((x) => {
    const d = id.durees.get(x.cle), s = sourates[x.sourate - 1];
    return el('li', {}, el('button', { type: 'button', onclick: () => { proposer(x); scrollTo({ top: 0, behavior: 'smooth' }); } },
      el('span', {}, el('b', { textContent: x.titre }), el('small', { textContent: `${s.nom}, ${x.de === x.a ? `verset ${x.de}` : `${x.de} à ${x.a}`}${faites.has(x.cle) ? ', déjà créée' : ''}` })), el('small', { textContent: d ? mots(d) : '' })));
  }));
}
async function ouvrirIdees() {
  try { for (const x of IDEES) { const d = (await chargerVoix(refDe(x.sourate))).s[x.sourate]; if (d) id.durees.set(x.cle, dureeDe(d, x)); } } catch (e) { montrerErreur(e.message); }
  listerIdees(); if (id.prop) await montrerIdee(); else await proposer();
}

// ───────── Import d’une récitation ─────────
const im = { nom: '', audio: null, env: null, url: '', marques: [], n: 0 };
const iaud = $('i-audio');
function optionsImport() {
  const s = +$('i-sourate').value, t = sourates[s - 1].total;
  $('i-de').replaceChildren(...nombres(1, t, 1)); $('i-a').replaceChildren(...nombres(1, t, Math.min(t, 7)));
}
async function recaler(auto = true) {
  if (!im.audio) return;
  const s = +$('i-sourate').value, de = +$('i-de').value; let a = +$('i-a').value;
  if (a < de) { a = de; $('i-a').value = a; }
  const t = await chargerTextes(s); im.textes = t.ar.slice(de - 1, a); im.de = de; im.n = im.textes.length;
  im.marques = auto ? [im.debut, ...caler(im.textes.map(nbLettres), im.pauses, im.debut, im.fin)] : [];
  $('calage').hidden = false; afficherMarques();
}
function afficherMarques() {
  $('i-marques').replaceChildren(...im.textes.map((_, i) => {
    const m = im.marques[i], li = el('li', {}, `Verset ${im.de + i}`);
    if (m === undefined) { li.append(el('output', { textContent: 'à placer' })); return li; }
    const bouge = (d) => () => { im.marques[i] = Math.max(i ? im.marques[i - 1] + 0.1 : 0, Math.min((im.marques[i + 1] ?? im.fin) - 0.1, im.marques[i] + d)); afficherMarques(); iaud.currentTime = im.marques[i]; iaud.play().catch(() => {}); };
    li.append(el('button', { type: 'button', textContent: '−', ariaLabel: `Verset ${im.de + i} plus tôt`, onclick: bouge(-0.2) }), el('output', { textContent: `${mmss(m)},${Math.floor((m % 1) * 10)}` }),
      el('button', { type: 'button', textContent: '+', ariaLabel: `Verset ${im.de + i} plus tard`, onclick: bouge(0.2) }), el('button', { type: 'button', textContent: 'Écouter', onclick: () => { iaud.currentTime = m; iaud.play(); } }));
    return li;
  }));
  $('i-ok').disabled = im.marques.length !== im.n;
  $('i-marquer').disabled = im.marques.length >= im.n;
  suivre();
}
function suivre() {
  if (!im.textes) return;
  const libre = im.marques.length < im.n;
  const i = libre ? im.marques.length : Math.max(0, im.marques.findLastIndex((m) => iaud.currentTime >= m - 0.02));
  $('i-ar').textContent = im.textes[i] || '';
  $('i-marquer').textContent = libre ? `Le verset ${im.de + i} commence` : `Verset ${im.de + i} en cours`;
}
iaud.ontimeupdate = suivre;
$('i-marquer').onclick = () => { const t = im.marques.length ? Math.max(iaud.currentTime, im.marques.at(-1) + 0.1) : iaud.currentTime; im.marques.push(t); afficherMarques(); };
$('i-auto').onclick = () => recaler(true);
$('i-zero').onclick = () => { recaler(false); iaud.currentTime = 0; iaud.play().catch(() => {}); };
$('i-sourate').onchange = () => { optionsImport(); recaler(); }; $('i-de').onchange = () => recaler(); $('i-a').onchange = () => recaler();
$('f-audio').onchange = async (e) => {
  const f = e.target.files[0]; if (!f) return;
  $('i-nom').textContent = 'Lecture du fichier…';
  try {
    const url = URL.createObjectURL(f);
    const duree = await new Promise((ok) => { const x = new Audio(); x.onloadedmetadata = () => ok(x.duration); x.onerror = () => ok(0); x.src = url; });
    if (duree > 1200) throw new Error(`Ce fichier dure ${mots(duree)}. Coupe-le en parties de 20 minutes maximum.`);
    const audio = await decoder(f), env = enveloppe(audio), [a, b] = bornes(env, audio.duration);
    Object.assign(im, { nom: f.name, audio, url, debut: a, fin: b, pauses: pauses(env, 0.18) });
    iaud.src = url; $('i-nom').textContent = f.name; await recaler();
  } catch (err) { $('i-nom').textContent = 'Choisir un fichier audio'; montrerErreur(err.message); }
};
$('i-ok').onclick = () => {
  importe = { nom: im.nom, marques: [...im.marques], fin: im.fin };
  importe.src = new Import({ audio: im.audio, url: im.url, pauses: im.pauses, marques: importe.marques, fin: im.fin });
  Object.assign(st, { sourate: +$('i-sourate').value, de: im.de, a: im.de + im.n - 1 }); onglet = 'fond'; location.hash = '#/studio';
};

// ───────── Navigation ─────────
async function router() {
  finEcoute(); placement.quitter(false);
  const vue = { '#/studio': 'studio', '#/import': 'import', '#/idees': 'idees' }[location.hash] || 'biblio';
  arreter(); iaud.pause();
  for (const v of ['biblio', 'studio', 'import', 'idees']) $(`v-${v}`).hidden = v !== vue;
  const hero = document.querySelector('.ouverture video');
  if (vue === 'biblio') { majReprise(); if (!navigator.connection?.saveData && !matchMedia('(prefers-reduced-motion:reduce)').matches) { if (!hero.src) hero.src = 'fonds/aube-l.mp4'; hero.play().catch(() => {}); } } else hero.pause();
  if (vue === 'studio') { st.de = Math.min(st.de, S().total); st.a = Math.min(Math.max(st.a, st.de), S().total); ap.i = 0; taille(); lecture.debut = 0; await appliquer('texte'); panneau(); vid.dataset.src && vid.play().catch(() => {}); } else vid.pause();
  scrollTo(0, 0);
  if (vue === 'idees') await ouvrirIdees();
}
feuille = creerFeuille({ vue: $('v-studio'), entete: document.querySelector('.barre'), feuille: document.querySelector('.reglages'), poignee: $('poignee'), onglets: $('onglets'), contenu: $('panneau'), rapport: () => dims()[0] / dims()[1] });
const placement = creerPlacement({
  toile, vue: $('v-studio'), feuille, barre: $('placer'), nom: $('p-nom'), dims, blocs: () => blocs(style, ...dims()), zone: () => zone(style, ...dims()), noms: NOMS,
  toucher: lirePause, place: (cle) => placeDe(st, cle, ...dims()),
  poser: (cle, p) => { st.places = avecPlace(st.places, cle, ...dims(), p); style = styleVideo(); peintre.vider(); },
  fini: () => { sauver(); marquerStyles(); const joue = ap.etat === 'joue' || ap.etat === 'pause-verset'; if (!joue) appliquer('page'); }, // en lecture, la mise en page est refaite au verset suivant
});
$('version').textContent = `Version ${new URL(import.meta.url).searchParams.get('v')}`;
preparerInstallation({ occupe: () => !!controle });
sourates = await chargerSourates();
$('i-sourate').append(...sourates.map((s) => el('option', { value: s.n, textContent: `${s.n}. ${s.nom}` }))); optionsImport();
lister(); addEventListener('hashchange', router); await router();
window.__studio = { st, appliquer, creer, charger, get segs() { return segs; }, get lecture() { return { etat: ap.etat, portion: ap.i, temps: ap.bande ? +ap.bande.lecteur.currentTime.toFixed(1) : null }; } }; // accès depuis la console
