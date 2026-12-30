import { dire as traduit, langue, LANGUES, choisirLangue, traduirePage, ajouterNoms, preparer as preparerTextes, titreVideo, avertissement, arabe } from './langue.js?v=61';
import { RECITATEURS, TRADUCTIONS, AUTRES, langueDe, FONDS, PHOTOS, AMBIANCES, COULEURS, STYLES, chargerSourates, chargerTextes, nbLettres, passageEntier, gene } from './donnees.js?v=61';
import { decoder, enveloppe, bornes, pauses, caler, sonAvert, enWav, extrait } from './audio.js?v=61';
import { ouvrirSourate, chargerVoix, Import } from './source.js?v=61';
import { motsRecites, situerVersets, mono, ACCORD_MINI } from './mots.js?v=61';
import { controler, chargerFiches, etatPassage, retenirCalage } from './controle.js?v=61';
import { FORMATS, POLICES, couleurMot, motA, chargerPolices, paginer, Peintre, opacite, couvrir, blocs, zone, cadresVersets, couleurDe, TAILLES, NOMS, placeDe, avecPlace, CADRES, enBande, caseFond } from './rendu.js?v=61';
import { creerFeuille } from './feuille.js?v=61';
import { THEMES, IDEES, NOUVELLES, enRamadan } from './idees.js?v=61';
import { creerCarrousel } from './carrousel.js?v=61';
import { creerPlacement } from './placer.js?v=61';
import { ecrireLegende, tagsDe, MAX_TAGS } from './legende.js?v=61';
import { creerLecteur } from './lecteur.js?v=61';
import { dessinerSimu } from './simu.js?v=61';
import { chercher } from './chercher.js?v=61';
import { preparerInstallation } from './installer.js?v=61';
import { menage, disquePossible, placeLibre } from './disque.js?v=61';
import { preparerPublication } from './publier.js?v=61';
import { preparerProgramme } from './programme.js?v=61';
import { droitsDe } from './droits.js?v=61';
import { recevoir } from './tiktok.js?v=61';
import { preparerStats } from './stats.js?v=61';
import { preparerSynchro } from './synchro.js?v=61';
import { creerMontage } from './montage.js?v=61';
import { creerScene, nouveau as nouveauPlan, simple as planSimple, situer } from './plans.js?v=61';
import { mettre as mettreFond, prendre as reprendreFond, trier as trierFonds } from './reserve.js?v=61';
import { limiteCourte, retenir, risqueShort } from './zernio.js?v=61';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...enfants) => { const e = Object.assign(document.createElement(tag), props); e.append(...enfants); return e; };
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
const calme = matchMedia('(prefers-reduced-motion:reduce)');
const mots = (x) => { const s = Math.max(1, Math.round(x)); return s >= 3600 ? `${Math.floor(s / 3600)}\u00a0h\u00a0${String(Math.floor(s / 60) % 60).padStart(2, '0')}` : s < 60 ? `${s}\u00a0s` : `${Math.floor(s / 60)}\u00a0min${s % 60 ? `\u00a0${String(s % 60).padStart(2, '0')}` : ''}`; };
const garder = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage indisponible */ } dispatchEvent(new Event('garde')); }; // « garde » : la synchronisation, si elle est activée, regarde ce qui a changé
const relire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };

// ───────── État ─────────
const defaut = {
  sourate: 67, de: 1, a: 5, recitateur: 'maher', format: '9:16', qualite: 1080, fps: 24, v: 2,
  trad: { fr: 'hamidullah', en: 'saheeh', ar: 'aucune' }[langue], tailleArabe: 84, tailleTrad: 38, police: 'Readex Pro', couleur: '#ffffff', voile: 40,
  decouper: true, numero: true, titre: true, nomVoix: true, nomImport: '', signature: '', montrePseudo: true, message: '', montreMessage: true, places: {}, tailles: {}, couleurs: {}, cadre: 'plein', tradGardee: langue === 'fr' ? 'hamidullah' : 'saheeh', styleId: '', partie: null, mots: 'non', basmala: true, pauseSup: 0, avert: false, avertTexte: '', avertDuree: 3, avertBip: true, fond: { type: 'nature', id: 'aube' },
};
const st = { ...defaut, ...relire('studio', {}) };
if (relire('studio', {}).v !== 2) Object.assign(st, { v: 2, fps: 24 }); // avant la version 12, le réglage de départ était 30
const fourni = (f) => f?.type === 'uni' || (f?.type === 'nature' && FONDS.some((x) => x.id === f.id)) || (f?.type === 'photo' && PHOTOS.some((x) => x.id === f.id));
// Réglages venus d'une ancienne version ou d'un autre appareil : ce que l'appli ne connaît pas revient au départ.
function valider(x) {
  if (!RECITATEURS.some((r) => r.id === x.recitateur)) x.recitateur = defaut.recitateur;
  if (!FORMATS[x.format]) x.format = defaut.format;
  if (!CADRES.some(([c]) => c === x.cadre)) x.cadre = 'plein';
  if (x.trad !== 'aucune' && ![...TRADUCTIONS, ...AUTRES].some(([t]) => t === x.trad)) x.trad = defaut.trad;
  if (!fourni(x.fond)) x.fond = { ...defaut.fond };
  return x;
}
valider(st);
// « brouillon » : une idée est affichée. Le projet en cours est mis de côté et rien n'est enregistré tant que l'idée n'est pas prise.
let brouillon = null;
const sauver = () => brouillon || garder('studio', { ...st, fond: fourni(st.fond) ? { type: st.fond.type, id: st.fond.id, couleur: st.fond.couleur } : defaut.fond });
let sourates = [], importe = null, onglet = 'versets';
const S = () => sourates[st.sourate - 1];
const recitateur = () => RECITATEURS.find((r) => r.id === st.recitateur);
const dims = () => FORMATS[st.format];
const langueVideo = (x = st) => langueDe(x.trad, langue); // sourate, versets et légende suivent la langue de la traduction

// ───────── Segments ─────────
let segs = [];
// L'écran d'avertissement est la première portion de la vidéo : sans son, avec sa propre page.
const premier = () => (segs[0]?.avert ? 1 : 0), dureeAvert = () => (st.avert ? st.avertDuree : 0), texteDepart = () => (st.avertDuree === 1 && langueVideo() === 'fr' ? 'Cette vidéo contient du Coran' : avertissement(langueVideo())), texteAvert = () => st.avertTexte.trim() || texteDepart();
async function construire() {
  if (langueVideo() !== 'fr') await preparerTextes();
  const textes = await chargerTextes(st.sourate, st.trad), tr = (i, t = textes) => (st.trad === 'aucune' ? '' : t[st.trad][i]);
  segs = st.avert ? [{ avert: true, texte: texteAvert(), duree: st.avertDuree, bip: st.avertBip }] : [];
  if (!importe && st.basmala && st.de === 1 && st.sourate !== 1 && st.sourate !== 9) {
    const f = await chargerTextes(1, st.trad);
    segs.push({ s: st.sourate, v: 0, num: 0, ar: f.ar[0], tr: tr(0, f) });
  }
  for (let v = st.de; v <= st.a; v++) segs.push({ s: st.sourate, v, num: v, ar: textes.ar[v - 1], tr: tr(v - 1) });
  await chargerPolices(st.police, `${st.message} ${st.signature} ${st.avert ? texteAvert() : ''} ${segs.map((x) => x.tr || '').join(' ').slice(0, 4000)}`, langueVideo());
}
const styleVideo = (x = st, s = sourates[x.sourate - 1]) => ({
  ...x, titreTexte: titreVideo(langueVideo(x), s, x), sensTrad: langueVideo(x) === 'ur' && x.trad === 'ur' ? 'rtl' : 'ltr',
  voixTexte: x.nomVoix ? (importe && x === st ? x.nomImport.trim() : RECITATEURS.find((r) => r.id === x.recitateur)[arabe(langueVideo(x)) ? 'arabe' : 'nom'].split(',')[0]) : '', // sans « murattal » ni « mujawwad »
});

// D'où vient le son de la portion i : { src, k } (k = 0 pour la basmala, sinon le numéro du verset).
async function origine(i) {
  const seg = segs[i];
  if (seg.avert) return { src: null, k: 0 };
  if (importe) return { src: importe.src, k: seg.v - st.de + 1 };
  const src = await ouvrirSourate(recitateur(), seg.s);
  // Quelques enregistrements n'ont pas la basmala : on prend celle d'Al-Fatiha, par le même récitateur.
  if (seg.v === 0 && src.basmala === null) return { src: await ouvrirSourate(recitateur(), 1), k: 1 };
  return { src, k: seg.v };
}
const analyses = new WeakMap(), sansMots = new Set(); // sansMots : versets de la vidéo en cours dont les mots n'ont pas de repère fiable
async function charger(i, { signal, avecSon = false } = {}) {
  const seg = segs[i], { src, k } = await origine(i);
  if (seg.avert) return { son: { buf: sonAvert(seg.duree, seg.bip), debut: 0 }, src, a: 0, b: seg.duree, silence: 0, lie: false, pages: paginer(seg, styleVideo(), ...dims()), taux: null, nbMots: 0, entree: 0, sortie: 0 };
  const suite = i + 1 < segs.length ? await origine(i + 1) : null, avant = i ? await origine(i - 1) : null;
  const lie = !!suite && suite.src === src && suite.k === k + 1, lieAvant = !!avant && avant.src === src && avant.k === k - 1;
  const [a, fin] = await Promise.all([src.bord(k, signal), lie || !src.fermeture ? src.bord(k + 1, signal) : src.fermeture(k, signal)]), b = Math.max(fin, a + 0.3);
  const pages = paginer(seg, styleVideo(), ...dims());
  let son = null, temps = [];
  if (!analyses.has(src)) analyses.set(src, new Map());
  const memo = analyses.get(src);
  const suivre = st.mots !== 'non', cleMots = `mots ${k}`;
  if (avecSon || (pages.length > 1 && !memo.has(k)) || (suivre && !memo.has(cleMots))) son = await src.decoder(a, b, signal);
  if (suivre && !memo.has(cleMots)) memo.set(cleMots, await motsRecites({ son, a, b, s: seg.v ? seg.s : 1, v: seg.v || 1, nb: seg.ar.split(' ').length, signal }));
  const suivi = suivre ? memo.get(cleMots) : null, fins = suivi?.taux >= ACCORD_MINI ? suivi : null; if (suivre && !fins) sansMots.add(seg.v); // suivi douteux : on ne l'affiche pas
  if (pages.length > 1) {
    // Chaque portion entre deux signes de pause est calée sur les respirations du récitateur.
    if (!memo.has(k)) memo.set(k, await src.respirations(a, b, son));
    temps = caler(pages.flatMap((p) => p.atomes), memo.get(k), a, b).map((t) => t - a);
  }
  let n = -1; const coupes = pages.slice(0, -1).map((p) => temps[n += p.atomes.length]);
  // Les heures des mots sont plus sûres que les respirations seules : la page tourne dans la respiration la plus proche de la fin du mot.
  if (fins) pages.slice(1).forEach((p, j) => { const t = fins[p.premier - 1], r = memo.get(k).map((x) => x.t - a).filter((x) => Math.abs(x - t) < 0.5).sort((x, y) => Math.abs(x - t) - Math.abs(y - t))[0] ?? t; coupes[j] = Math.max((coupes[j - 1] ?? 0) + 0.1, Math.min(r, b - a - 0.1)); });
  const silence = !suite ? 0.5 : lie ? st.pauseSup : Math.max(0.3, st.pauseSup);
  pages.forEach((p, j) => { p.t0 = j ? coupes[j - 1] : 0; p.t1 = j < pages.length - 1 ? coupes[j] : b - a + silence * 0.6; });
  if (fins) pages.forEach((p, j) => { const n = p.ar.join(' ').split(' ').length; p.mots = Array.from({ length: n }, (_, i) => (i ? Math.max(p.t0, fins[p.premier + i - 1] - 0.05) : p.t0)); });
  return { son, src, a, b, silence, lie, pages, taux: suivi?.taux ?? null, nbMots: seg.ar.split(' ').length, entree: lieAvant && !st.pauseSup ? 0 : 0.03, sortie: silence ? 0.1 : 0 };
}

// ───────── Aperçu : un seul cadre, déplacé entre l'accueil, le studio et le plein écran ─────────
// Le téléphone lit lui-même la vidéo de fond ; par-dessus, une toile transparente ne porte que les textes.
const cadre = $('cadre'), vid = $('f-video'), photo = $('f-photo'), toile = $('apercu'), pin = toile.getContext('2d');
const portrait = () => { const [w, h] = dims(); return h >= w; };
const fondDebout = () => portrait() && !enBande(st, ...dims()); // en bande, le fond est couché même dans une vidéo verticale
const urlNature = (id) => `fonds/${id}-${fondDebout() ? 'p' : 'l'}.mp4`;
const urlLeger = (id) => urlNature(id).replace('fonds/', 'fonds/leger/');
vid.addEventListener('error', () => { if (vid.getAttribute('src')) montrerErreur('Cette vidéo de fond ne se lit pas ici. Choisis un autre fond.'); });
// Photo fournie avec le site : chargée une seule fois, à la demande.
async function chargerPhoto(f) {
  if (f.img || f.blob) return;
  const r = await fetch(`fonds/photos/${f.id}.jpg`);
  if (!r.ok) throw new Error(`La photo « ${f.id} » est introuvable sur le site (réponse ${r.status}).`);
  f.img = await createImageBitmap(await r.blob()); f.sujet = PHOTOS.find((x) => x.id === f.id).sujet;
}
// ───────── Montage : plusieurs fonds à la suite, gardés pour chaque passage sur cet appareil ─────────
let montages = relire('montages', []); // [{ cle, actif, plans }], le plus récent d'abord
const cleMontage = () => `${importe ? 'voix ' : ''}${st.sourate}:${st.de}-${st.a}`, montageGarde = () => (brouillon ? null : montages.find((m) => m.cle === cleMontage()) ?? null), montage = () => { const m = montageGarde(); return m?.actif ? m : null; };
const ecritFond = (f) => (fourni(f) ? { type: f.type, id: f.id, couleur: f.couleur } : { type: f.type, cle: f.cle, nom: f.nom, credit: f.credit, lien: f.lien, vue: f.vue, idPx: f.idPx });
const garderMontages = () => garder('montages', montages.map((m) => ({ ...m, plans: m.plans.map((p) => ({ ...p, fond: ecritFond(p.fond) })) })));
let lignes = [], portions = [], toursPlans = 0;
async function mesurerPortions() { let t0 = 0; const d = await dureesPortions(); return segs.map((s, i) => { const p = { v: s.v ?? -1, avert: !!s.avert, t0, duree: d[i], texte: s.tr || s.ar || '' }; t0 += d[i]; return p; }); }
// Petite image d'un fond importé, pour la ligne de temps.
async function miniature(f) {
  const c = document.createElement('canvas'); c.width = 72; c.height = 96; const x = c.getContext('2d');
  await new Promise((ok) => { const v = document.createElement('video'); Object.assign(v, { muted: true, playsInline: true, preload: 'auto' }); const fini = () => { try { couvrir(x, v, v.videoWidth, v.videoHeight, 72, 96); } catch { /* image pas prête */ } v.removeAttribute('src'); v.load(); ok(); }; v.onloadeddata = () => { v.onseeked = fini; v.currentTime = Math.min(0.5, v.duration / 2); }; v.onerror = ok; setTimeout(ok, 4000); v.src = f.url; });
  return c.toDataURL('image/jpeg', 0.6);
}
// Un fond importé entre dans un montage : il est rangé sur l'appareil.
async function rangerFond(f) {
  if (fourni(f) || f.cle) return f;
  f.cle = `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`; f.vue ||= await miniature(f).catch(() => '');
  if (f.blob) mettreFond(f.cle, f.blob).then(() => navigator.storage?.persist?.()).catch((e) => montrerErreur(`Ce fond marche maintenant, mais l’appareil n’a pas pu le garder (${e?.message || 'plus de place'}). Il faudra le remettre à la prochaine ouverture.`)); return f;
}
// À l'ouverture de l'appli, les fonds importés sont repris dans la réserve, ou téléchargés à nouveau.
async function ranimer(m) {
  await Promise.all(m.plans.map(async (p, k) => {
    const f = p.fond; if (fourni(f) || f.url || f.absent) return;
    try {
      let b = await reprendreFond(f.cle).catch(() => null); if (!b && f.lien) { const r = await fetch(f.lien); if (r.ok) { b = await r.blob(); mettreFond(f.cle, b).catch(() => {}); } }
      if (!b) throw new Error('absent'); if (f.type === 'photo') Object.assign(f, await ouvrirPhoto(b)); else { f.blob = b; f.url = URL.createObjectURL(b); }
    } catch { f.absent = true; montrerErreur(`Le fond du plan ${k + 1} n’est plus sur cet appareil. Ouvre le montage et choisis-en un autre.`); }
  }));
}
// Les fonds du site sont téléchargés en entier avant de jouer : l'aperçu ne dépend plus de la connexion.
const locaux = new Map(); let tourLocal = 0;
async function precharger(plans) {
  const n = ++tourLocal, adresses = [...new Set(plans.filter((p) => fourni(p.fond) && p.fond.type !== 'uni').map((p) => adresseSite(p.fond)))].filter((u) => !locaux.has(u)); let faits = 0;
  const dire = () => { if (n === tourLocal) ecranMontage?.charge(faits < adresses.length ? `Chargement des fonds : ${faits} sur ${adresses.length}` : ''); }; if (adresses.length) dire();
  const ouvrier = async () => { while (adresses.length > faits && n === tourLocal) { const u = file.shift(); if (!u) return; try { const r = await fetch(u); if (r.ok) locaux.set(u, URL.createObjectURL(await r.blob())); } catch { /* il sera lu en direct */ } faits++; dire(); } }, file = [...adresses];
  await Promise.all([ouvrier(), ouvrier(), ouvrier()]);
  while (locaux.size > 40) { const [k, v] = locaux.entries().next().value; URL.revokeObjectURL(v); locaux.delete(k); }
}
const adresseSite = (f) => (f.type === 'nature' ? urlLeger(f.id) : `fonds/photos/${f.id}${innerWidth > 900 ? '' : '-m'}.jpg`);
const scene = creerScene($('cadre'), { identite: (f) => (fourni(f) ? adresseSite(f) : f.url), adresse: (f) => (fourni(f) && f.type !== 'uni' ? locaux.get(adresseSite(f)) ?? adresseSite(f) : f.url || ''), affiche: (f) => (f.type === 'nature' ? vignetteDe(f) : f.vue), souci: () => montrerErreur('La vidéo d’un plan ne se lit pas ici. Choisis un autre fond pour ce plan.') });
for (const x of document.querySelectorAll('#f-plans video,#f-plans img')) for (const e of ['loadeddata', 'load']) x.addEventListener(e, () => { salir(); ecranMontage?.chargee(); });
const sujets = (plans) => { for (const p of plans) if (p.fond.type === 'photo' && p.fond.id) p.fond.sujet = PHOTOS.find((x) => x.id === p.fond.id)?.sujet ?? 0.5; return plans; };
async function poserPlans(m) { const n = ++toursPlans; try { await ranimer(m); const p = await mesurerPortions(); if (n !== toursPlans || montage() !== m) return; portions = p; lignes = situer(sujets(m.plans), p); scene.poser(lignes); salir(); precharger(m.plans); } catch (e) { if (n === toursPlans) montrerErreur(e.message); } }
const tempsAp = () => Math.max(0, ap.seg && ap.bande ? ap.bande.heure + ap.bande.lecteur.currentTime - ap.seg.a : ap.reste);
function suivreFond() {
  if (cadre.dataset.fond !== 'montage' || !lignes.length || !portions[ap.i]) return; if (ecranMontage?.vise != null) return;
  const t = Math.min(tempsAp(), portions[ap.i].duree); scene.regler(ap.i, t, portions[ap.i].t0 + t, enLecture() && !document.hidden);
}
let ecranMontage = null;
function majFond() {
  const m = montage(); if (m) { cadre.dataset.fond = 'montage'; if (vid.dataset.src) { vid.dataset.src = ''; vid.removeAttribute('src'); vid.removeAttribute('poster'); vid.load(); } poserPlans(m); reveiller(); return; }
  toursPlans++; lignes = []; scene.vider();
  const f = st.fond, genre = f.type === 'uni' ? 'uni' : f.type === 'photo' ? 'photo' : 'video';
  cadre.dataset.fond = genre; cadre.style.setProperty('--uni', f.type === 'uni' ? f.couleur : '');
  if (genre === 'photo') {
    const src = f.id ? `fonds/photos/${f.id}${innerWidth > 900 ? '' : '-m'}.jpg` : f.url; if (photo.dataset.src !== src) { photo.dataset.src = src; photo.src = src; }
    photo.style.objectPosition = `${((f.id ? PHOTOS.find((x) => x.id === f.id).sujet : 0.5) ?? 0.5) * 100}% 50%`;
  }
  const src = f.type === 'nature' ? urlLeger(f.id) : f.type === 'video' ? f.url : '';
  if ((vid.dataset.src || '') !== src) {
    vid.dataset.src = src;
    if (src) { vid.poster = f.type === 'nature' ? urlNature(f.id).replace('.mp4', '.jpg') : ''; vid.src = src; } else { vid.removeAttribute('src'); vid.removeAttribute('poster'); vid.load(); }
  }
  reveiller();
}
// Le fond s'arrête quand on ne touche plus à rien et que le son est coupé, pour ne pas vider la batterie.
let dort = false, sommeil = 0;
const enLecture = () => ap.etat === 'joue' || ap.etat === 'pause-verset';
function animerFond() {
  const bouge = !document.hidden && !$('d-creation').open && hote && (lecteur?.ouvert ? enLecture() : enLecture() || (!dort && !calme.matches && !navigator.connection?.saveData));
  cadre.classList.toggle('fige', !bouge);
  if (cadre.dataset.fond === 'montage' && !bouge) scene.pause();
  if (cadre.dataset.fond !== 'video' || !vid.dataset.src) return;
  if (bouge) { if (vid.paused) vid.play().catch(() => {}); } else vid.pause();
}
function reveiller() { dort = false; clearTimeout(sommeil); sommeil = setTimeout(() => { dort = true; animerFond(); }, 25000); animerFond(); }
addEventListener('pointerdown', reveiller, { passive: true }); document.addEventListener('visibilitychange', animerFond);

let hote = null, carrousel = null;
function loger(nom) { hote = nom ? document.querySelector(`[data-hote=${nom}]`) : null; (hote || $('reserve')).append(cadre); if (hote) { taille(); placerCadre(); } animerFond(); }
function placerCadre() {
  if (!hote) return;
  const l = hote.clientWidth, h = hote.clientHeight; if (!l || !h) return;
  const [W, H] = dims(), r = W / H, poser = (x, y, gauche, haut) => Object.assign(cadre.style, { width: `${Math.round(x)}px`, height: `${Math.round(y)}px`, left: `${Math.round(gauche)}px`, top: `${Math.round(haut)}px` });
  if (hote.dataset.hote !== 'idees') { const y = Math.min(h, l / r); poser(y * r, y, (l - y * r) / 2, 0 + (h - y) / 2); return; }
  // Accueil : une carte au milieu. Le bas d'une vidéo verticale (réservé aux boutons de TikTok) peut dépasser de la carte ; le plein écran montre tout.
  const etal = document.querySelector('.etal'), L = etal.clientWidth, dispo = etal.clientHeight, haute = H / W > 1.5, y = Math.min(dispo / (haute ? 0.78 : 1), ((haute ? 0.7 : 0.84) * L) / r), carte = [y * r, Math.min(dispo, y)].map(Math.round);
  etal.style.setProperty('--l', `${carte[0]}px`); etal.style.setProperty('--h', `${carte[1]}px`); poser(y * r, y, 0, 0); etal.style.setProperty('--y', `${Math.round(y)}px`); carrousel?.mesurer();
}
const guetteur = new ResizeObserver(placerCadre); for (const x of document.querySelectorAll('.hote,.etal')) guetteur.observe(x);

// Image fixe du fond, pour les petites cartes de style.
const vues = new Map();
function chargerImage(url) {
  if (!vues.has(url)) { vues.set(url, new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { vues.delete(url); non(new Error('L’image du fond ne se charge pas. Vérifie ta connexion.')); }; i.src = url; })); if (vues.size > 12) vues.delete(vues.keys().next().value); }
  return vues.get(url);
}
const vignetteDe = (f) => (f.type === 'photo' ? (f.id ? `fonds/photos/${f.id}-v.jpg` : f.url) : f.type === 'nature' ? urlNature(f.id).replace('.mp4', '.jpg') : '');

// Deux lecteurs en alternance : le suivant est prêt avant la fin du premier, sans trou.
const lecteurs = [new Audio(), new Audio()]; lecteurs.forEach((l) => { l.preload = 'auto'; });
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';
const ap = { i: 0, etat: 'arret', seg: null, page: null, jeton: 0, bande: null, suivante: null, reste: 0 }; // reste : où reprendre dans la portion
let peintre = null, style = null, feuille = null, lecteur = null;

function taille() {
  const [W, H] = dims(), k = hote?.dataset.hote === 'lecteur' ? 1 : devicePixelRatio <= 2 && innerWidth < 900 ? 1 / 2 : 2 / 3;
  if (peintre?.W !== W || peintre.H !== H || peintre.k !== k) { peintre = new Peintre(W, H, k); toile.width = peintre.w; toile.height = peintre.h; }
  const f = $('t-format'); f.lastElementChild.textContent = st.format; f.firstElementChild.style.aspectRatio = `${W}/${H}`; f.firstElementChild.style[W > H ? 'width' : 'height'] = '20px'; f.firstElementChild.style[W > H ? 'height' : 'width'] = 'auto';
  poserCase(); salir(); if (!$('v-studio').hidden) feuille?.ajuster();
}
// Place du fond dans l'aperçu : tout le cadre, ou seulement la bande du milieu. Les coins ronds sont dessinés avec les textes.
function poserCase() { const [W, H] = dims(), c = caseFond(st, W, H, 1); cadre.classList.toggle('bande', !!c); if (c) for (const [k, v] of [['--bx', c[0] / W], ['--by', c[1] / H], ['--bl', c[2] / W], ['--bh', c[3] / H]]) cadre.style.setProperty(k, `${v * 100}%`); }
function blocCadre() {
  return [titre('Cadre de l’image'), el('div', { className: 'segments' }, ...CADRES.filter(([c]) => c !== 'bande' || dims()[1] >= dims()[0]).map(([c, nom]) => bouton(nom, st.cadre === c || (c === 'arrondi' && st.cadre === 'bande' && dims()[1] < dims()[0]), () => { st.cadre = c; appliquer('format').then(() => { panneau(); ecranMontage?.redire(); }); })))];
}
function etat(e) {
  ap.etat = e; document.body.classList.toggle('joue', enLecture()); document.body.classList.toggle('charge', e === 'charge');
  $('g-ecouter').lastElementChild.textContent = { joue: 'Pause', 'pause-verset': 'Pause', charge: 'Un instant', pause: 'Reprendre' }[e] || 'Écouter';
  for (const b of [$('t-jouer'), $('x-jouer'), $('mo-jouer')]) b.setAttribute('aria-label', enLecture() ? 'Mettre en pause' : 'Lire'); animerFond(); lecteur?.etat(); demander();
}
function montrer(i) {
  ap.i = Math.max(0, Math.min(segs.length - 1, i)); ap.seg = null; ap.reste = 0;
  ap.page = paginer(segs[ap.i], styleVideo(), ...dims())[0]; salir();
}
function arreter() { ap.jeton++; lecteurs.forEach((l) => l.pause()); ap.bande = ap.suivante = null; etat('arret'); }
// Une bande = environ une minute de son d'un seul tenant, à partir de la portion i.
// Son de l'écran d'avertissement pour l'aperçu : un petit fichier, refait quand la durée ou le bip change.
const bipUrl = { cle: '', url: '' };
function urlAvert(duree, bip) { const cle = `${duree}/${bip}`; if (bipUrl.cle !== cle) { if (bipUrl.url) URL.revokeObjectURL(bipUrl.url); Object.assign(bipUrl, { cle, url: URL.createObjectURL(enWav(sonAvert(duree, bip))) }); } return bipUrl.url; }
let basmalaUrl = '';
async function preparer(i, libre, reste = 0) {
  if (segs[i].avert) {
    const { duree, bip } = segs[i], url = urlAvert(duree, bip), son = lecteurs[libre]; if (son.src !== url) son.src = url;
    son.currentTime = Math.min(reste, duree - 0.05); return { i, j: i, libre, lecteur: son, heure: 0, seg: await charger(i) };
  }
  // Basmala empruntée à Al-Fatiha : le verset suivant arrive très vite, et un lecteur s'arrête toujours un peu tard. On joue donc le son déjà coupé, celui de la vidéo.
  if (!importe && segs[i].v === 0 && (await origine(i)).k === 1) {
    const s = await charger(i, { avecSon: true }), son = lecteurs[libre]; if (basmalaUrl) URL.revokeObjectURL(basmalaUrl); basmalaUrl = URL.createObjectURL(enWav(extrait({ ...s, silence: 0 })));
    son.src = basmalaUrl; son.currentTime = Math.min(reste, s.b - s.a - 0.05); return { i, j: i, libre, lecteur: son, heure: s.a, seg: s };
  }
  const debut = await charger(i); let j = i, dernier = debut;
  while (!st.pauseSup && dernier.lie && j + 1 < segs.length && dernier.b - debut.a < 60) dernier = await charger(++j);
  const { url, debut: heure } = await debut.src.bande(debut.a, dernier.b + 0.1);
  const son = lecteurs[libre];
  if (son.src !== url) son.src = url;
  son.currentTime = Math.max(0, debut.a - heure + Math.min(reste, debut.b - debut.a - 0.05));
  return { i, j, libre, lecteur: son, heure, seg: debut };
}
// Safari n'autorise le son que pendant l'appui : on ouvre les deux lecteurs tout de suite.
const debloquer = () => lecteurs.forEach((l) => { if (!l.src) { l.src = SILENCE; l.play().then(() => l.pause()).catch(() => {}); } });
async function jouer(i, prete = null, reste = 0) {
  const jt = ++ap.jeton; debloquer();
  if (!prete) { lecteurs.forEach((l) => l.pause()); if (i !== ap.i || (!ap.seg && !reste)) montrer(i); etat('charge'); }
  try {
    const bande = prete || await preparer(i, 0, reste);
    if (jt !== ap.jeton) return;
    await bande.lecteur.play();
    if (jt !== ap.jeton) { bande.lecteur.pause(); return; }
    if (ap.bande && ap.bande.lecteur !== bande.lecteur) ap.bande.lecteur.pause();
    Object.assign(ap, { bande, seg: bande.seg, i, suivante: null }); etat('joue');
    if (bande.j + 1 < segs.length) preparer(bande.j + 1, 1 - bande.libre).then((b) => { if (jt === ap.jeton) ap.suivante = b; }).catch(() => {});
  } catch (e) {
    if (jt !== ap.jeton) return;
    etat('arret');
    montrerErreur(e.name === 'NotAllowedError' ? 'Le navigateur a bloqué le son. Appuie encore une fois sur lecture.' : e.message);
  }
}
async function avancer() {
  const jt = ap.jeton, i = ap.i + 1, { bande, seg } = ap;
  if (i >= segs.length) { setTimeout(() => { if (jt === ap.jeton) { arreter(); montrer(premier()); } }, 400); return; }
  if (i <= bande.j) { const s = await charger(i); if (jt === ap.jeton) { ap.seg = s; ap.i = i; etat('joue'); } return; }
  if (seg.silence) { bande.lecteur.pause(); await new Promise((ok) => setTimeout(ok, seg.silence * 1000)); if (jt !== ap.jeton) return; }
  jouer(i, ap.suivante?.i === i ? ap.suivante : null);
}
// On ne dessine que si quelque chose a changé : en pause, l'appli ne fait plus rien.
let prevu = 0, sale = true, vu = {}, cadence = 0;
function demander() { if (!prevu) prevu = requestAnimationFrame(boucle); }
function salir() { sale = true; demander(); }
function boucle() {
  prevu = 0; if (!peintre || !style || !hote || $('d-creation').open) return;
  let page = ap.page, alpha = 1, mot;
  if (ap.seg && ap.bande && (enLecture() || ap.etat === 'pause')) {
    const ici = ap.bande.heure + ap.bande.lecteur.currentTime, t = ici - ap.seg.a;
    page = ap.seg.pages.find((p) => t >= p.t0 && t < p.t1) || (t < 0.05 ? ap.seg.pages[0] : ap.etat === 'pause' ? ap.seg.pages.at(-1) : null);
    alpha = page && ap.etat !== 'pause' ? opacite(t, page) : 1; mot = motA(page, t);
    if (ap.etat === 'joue' && (ici >= ap.seg.b - (ap.seg.lie ? 0.015 : 0.06) || ap.bande.lecteur.ended)) { etat('pause-verset'); avancer(); }
  }
  if (sale || page !== vu.page || alpha !== vu.alpha || mot !== vu.mot) { peintre.peindre(pin, style, page, alpha, null, mot); vu = { page, alpha, mot }; placement.dessiner(pin); sale = false; }
  suivreFond(); ecranMontage?.suivre(); lecteur.mettreAJour();
  if (enLecture()) { clearTimeout(cadence); if (scene.mouvant) demander(); else cadence = setTimeout(demander, 24); } // une trentaine de vérifications par seconde suffit
}
// Déplacement dans la vidéo, depuis la barre du plein écran.
let visee = 0, reprendre = false;
async function allerA(i, reste, fini) {
  const n = ++visee;
  try {
    if (ap.bande && ap.seg && i >= ap.bande.i && i <= ap.bande.j) {
      const jt = ap.jeton, s = await charger(i); if (n !== visee || jt !== ap.jeton) return;
      ap.seg = s; ap.i = i; ap.bande.lecteur.currentTime = s.a - ap.bande.heure + Math.min(reste, s.b - s.a - 0.05); if (ap.etat === 'pause-verset') etat('joue'); salir(); return;
    }
    if (enLecture() || ap.etat === 'charge') { reprendre = true; }
    arreter(); if (!fini) await attendre(120); if (n !== visee) return;
    if (fini && reprendre) { reprendre = false; ap.i = i; jouer(i, null, reste); return; }
    const s = await charger(i); if (n !== visee) return;
    Object.assign(ap, { i, seg: null, reste, page: s.pages.find((p) => reste >= p.t0 && reste < p.t1) || s.pages.at(-1) }); salir();
  } catch (e) { if (n === visee) montrerErreur(e.message); }
}
async function dureesPortions() {
  const ou = await Promise.all(segs.map((_, i) => origine(i)));
  return ou.map(({ src, k }, i) => {
    if (!src) return segs[i].duree;
    const d = src.debuts || src.marques, f = k ? d[k] ?? src.finale : d[0], suite = ou[i + 1], lie = suite?.src === src && suite.k === k + 1;
    return Math.max(0.5, f - (k ? d[k - 1] : src.basmala)) + (!suite ? 0.5 : lie ? st.pauseSup : Math.max(0.3, st.pauseSup));
  });
}

// À l'arrêt, l'aperçu montre le premier verset. La lecture part de l'avertissement, sauf sur l'accueil où l'on écoute des idées.
const lancer = () => { const debut = premier() && ap.i === 1 && !ap.reste && hote?.dataset.hote !== 'idees'; jouer(debut ? 0 : ap.i, null, ap.reste); };
const lirePause = () => {
  if (enLecture()) { if (ap.etat === 'joue') { ap.bande.lecteur.pause(); etat('pause'); } else arreter(); }
  else if (ap.etat === 'pause' && ap.seg) { ap.bande.lecteur.play().then(() => etat('joue')).catch((e) => montrerErreur(e.message)); }
  else if (ap.etat === 'charge') arreter(); else lancer();
};
$('t-jouer').onclick = lirePause;
const sauter = (d) => { const i = Math.max(0, Math.min(segs.length - 1, ap.i + d)); if (enLecture()) jouer(i); else { arreter(); montrer(i); } };
$('t-plein').onclick = $('g-plein').onclick = () => lecteur.ouvrir(); $('t-tiktok').onclick = () => lecteur.ouvrir(true); $('t-avant').onclick = () => sauter(-1); $('t-apres').onclick = () => sauter(1);

// Applique un changement. « texte » = les versets changent ; « page » = la mise en page change.
let tour = 0;
async function appliquer(quoi = 'dessin') {
  sauver(); const n = ++tour;
  if (quoi === 'texte' || quoi === 'page') arreter();
  if (quoi === 'texte') { await construire(); if (n !== tour) return; ap.i = premier(); }
  if (quoi === 'page') { await construire(); if (n !== tour) return; }
  if (quoi === 'format') { arreter(); taille(); placerCadre(); }
  style = styleVideo(); if (!peintre) taille(); peintre.vider(); salir();
  if (quoi !== 'dessin') montrer(ap.i); else if (ap.etat === 'arret') montrer(ap.i);
  majFond();
  majTitre(); marquerStyles(); suivreFiable();
}
const passage = (s) => `${sourates[s.sourate - 1].nom}, ${s.de === s.a ? `verset ${s.de}` : `versets ${s.de} à ${s.a}`}`;
async function majTitre() {
  $('s-titre').textContent = `${S().nom}, ${st.de === st.a ? st.de : `${st.de} à ${st.a}`}`; // court : la place manque sur téléphone
  const qui = importe ? st.nomImport.trim() || 'Ma récitation' : recitateur().nom, v = $('s-voix'), n = tour;
  v.classList.remove('erreur'); if (!v.textContent.startsWith(qui)) v.textContent = qui;
  try { const d = await dureeTotale(); if (n === tour) v.textContent = `${qui}, ${mots(d)}${tropLong(d)}`; }
  catch (e) { if (n === tour) { v.textContent = e.message; v.classList.add('erreur'); } }
  const c = await coupure().catch(() => null); if (n === tour) $('onglets').firstChild.classList.toggle('attention', !!c);
}

const tropLong = (d) => (limiteCourte() < Infinity && risqueShort(d) && relire('tiktok', {}).yt && st.format === '9:16' ? ', trop long pour un Short YouTube' : '');
async function dureeTotale() {
  if (importe) return importe.fin - importe.marques[0] + dureeAvert();
  const d = (await chargerVoix(st.recitateur)).s[st.sourate];
  if (!d) throw new Error(`${recitateur().nom} n’a pas d’enregistrement fiable pour cette sourate. Choisis une autre voix.`);
  return dureeDe(d, st) + dureeAvert();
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
  const t = await chargerTextes(st.sourate);
  const debut = de < st.de ? `Le verset ${st.de} ${POURQUOI[gene(t, st.de, false)]}.` : '', fin = a > st.a ? `Le verset ${st.a} ${POURQUOI_FIN[gene(t, st.a, true)]}.` : '';
  return { de, a, texte: [debut, fin].filter(Boolean).join(' ') };
}
const POURQUOI = { p: 'continue une phrase commencée avant', d: 'répond à une parole, ou en fait partie', n: 'parle de quelqu’un ou de quelque chose nommé avant', l: 'est la suite directe du verset d’avant' };
const POURQUOI_FIN = { p: 'ne termine pas sa phrase', d: 'laisse une parole en suspens', l: 'a sa suite juste après', q: 'pose une question, la réponse vient après', s: 'est un serment, ce qu’il annonce vient après', x: 'a une exception juste après' };
// Un passage choisi à la main est recalé tout de suite, au début comme à la fin, et on dit pourquoi.
let recale = null;
async function tenirLeSens() {
  recale = null; const c = await coupure().catch((e) => { montrerErreur(e.message); return null; }); if (!c) return;
  Object.assign(st, { de: c.de, a: c.a }); recale = { cle: cleDe(st), texte: `${c.texte} ${c.de === c.a ? `J’ai pris le verset ${c.de} en entier.` : `J’ai donc pris les versets ${c.de} à ${c.a}.`}` };
}

// ───────── Fiabilité : les versets sont-ils bien placés avec cette voix ? ─────────
const etatVersets = (x = st) => etatPassage(x.recitateur, x.sourate, x.de, x.a, sourates[x.sourate - 1].total);
async function verifierVersets({ signal, progres, x = st } = {}) {
  const rec = RECITATEURS.find((r) => r.id === x.recitateur), src = await ouvrirSourate(rec, x.sourate), S = sourates[x.sourate - 1], d = src.debuts, der = Math.min(x.a + 1, S.total);
  const portions = x.de > 1 ? [{ s: x.sourate, v: x.de - 1, t: d[x.de - 2] }] : src.basmala !== null && x.sourate !== 1 && x.sourate !== 9 ? [{ s: 1, v: 1, t: src.basmala }] : [];
  for (let v = x.de; v <= der; v++) portions.push({ s: x.sourate, v, t: d[v - 1] });
  const premier = portions[0].v === x.de && portions[0].s === x.sourate ? [{ v: x.de, etat: 'ok' }] : []; // rien avant lui : il commence avec l'enregistrement
  const res = [...premier, ...(await controler({ portions, fin: d[der] ?? src.finale, lire: (a, b) => src.decoder(a, b, signal), signal, progres, seulement: etatVersets(x).inconnus }))];
  retenirCalage(rec.id, x.sourate, res);
  return etatVersets(x);
}
const liste = (l) => (l.length < 2 ? `${l[0] ?? ''}` : `${l.slice(0, -1).join(', ')} et ${l.at(-1)}`);
// { genre: 'ok' | 'doute' | 'inconnu', texte }
function direVersets(x = st) {
  const e = etatVersets(x), S = sourates[x.sourate - 1], nb = x.a - x.de + 1, flous = e.flous.map((v) => (v > x.a ? x.a : v)).filter((v, i, l) => l.indexOf(v) === i);
  const bien = nb - flous.length;
  if (flous.length) return { genre: 'doute', texte: `À écouter avant de publier : ${bien} sur ${nb} confirmés, pas sûr pour ${liste(flous)}. Le récitateur répète peut-être un passage, ou le texte est décalé.`, flous };
  if (e.inconnus.length) return { genre: 'inconnu', texte: 'Placement des versets pas encore vérifié avec cette voix.', flous };
  return { genre: 'ok', texte: nb > 1 ? `Fiable : ${nb} versets sur ${nb} bien placés.` : 'Fiable : verset bien placé.', flous };
}
let verif = null; // { cle, texte } : vérification en cours dans le studio
const cleVerif = () => `${st.recitateur}/${st.sourate}/${st.de}-${st.a}`;
function marquerFiable() {
  const x = importe ? null : direVersets(), enCours = verif?.cle === cleVerif();
  $('s-voix').dataset.fiable = x ? (enCours ? 'inconnu' : x.genre) : '';
  for (const d of document.querySelectorAll('.fiable.placement')) {
    d.hidden = !x; if (!x) continue; d.dataset.genre = enCours ? 'inconnu' : x.genre;
    d.replaceChildren(el('p', { textContent: enCours ? verif.texte : x.texte }), ...(!enCours && x.genre === 'inconnu' ? [bouton('Vérifier', false, () => lancerVerif())] : []));
  }
}
async function lancerVerif() {
  const cle = cleVerif(), x = { sourate: st.sourate, de: st.de, a: st.a, recitateur: st.recitateur }, c = new AbortController(); verif?.stop.abort(new DOMException('Autre passage', 'AbortError')); const moi = verif = { cle, texte: 'Vérification…', stop: c }; marquerFiable();
  try { await verifierVersets({ x, signal: c.signal, progres: (i, n) => { moi.texte = `Vérification : ${i} sur ${n}`; if (verif === moi) marquerFiable(); } }); }
  catch (e) { if (!c.signal.aborted) montrerErreur(`La vérification n’a pas abouti (${e.message}).`); }
  finally { if (verif === moi) { verif = null; marquerFiable(); } }
}
// Un passage court se vérifie tout seul, un peu après le dernier changement ; un long, à la demande ou à la création.
let attenteVerif = 0;
function suivreFiable() {
  clearTimeout(attenteVerif); if (verif && verif.cle !== cleVerif()) { verif.stop.abort(new DOMException('Autre passage', 'AbortError')); verif = null; } marquerFiable();
  if (importe || brouillon || $('v-studio').hidden || navigator.connection?.saveData) return;
  attenteVerif = setTimeout(async () => { if (!verif && !controle && direVersets().genre === 'inconnu' && (await dureeTotale().catch(() => 1e9)) <= 150) lancerVerif(); }, 1800);
}
// Le mot récité : part des mots sûrs sur le passage.
async function fiabiliteMots(d) {
  const cle = `${cleVerif()}/${st.mots}`; d.dataset.cle = cle; d.dataset.genre = 'inconnu'; const dire = (t, g = 'inconnu', ...x) => { if (d.dataset.cle !== cle) return false; d.dataset.genre = g; d.replaceChildren(el('p', { textContent: t }), ...x); return true; };
  const calculer = async () => {
    try {
      let mots = 0, surs = 0; const caches = [], n = segs.length; for (let i = premier(); i < n; i++) { if (!d.isConnected && i > 1) return; if (!dire(`Calcul de la fiabilité : ${i + 1} sur ${n}`)) return; const s = await charger(i); mots += s.nbMots; if (s.taux >= ACCORD_MINI) surs += s.nbMots * s.taux; else if (segs[i].v) caches.push(segs[i].v); }
      const p = Math.round((100 * surs) / mots), fin = caches.length ? ` Pas affiché, trop douteux : ${liste(caches)}.` : '';
      dire(p >= 85 ? `Fiable à ${p} %.${fin}` : p >= 60 ? `Fiable à ${p} % : écoute avant de publier.${fin}` : `Fiable à ${p} % seulement : choisis « Non » ou une autre voix.${fin}`, p >= 85 && !caches.length ? 'ok' : 'doute');
    } catch (e) { dire(e.message, 'doute'); }
  };
  if ((await dureeTotale().catch(() => 1e9)) <= 150) calculer(); else dire('Fiabilité pas encore calculée.', 'inconnu', bouton('Calculer', false, calculer));
}
const completer = (c) => { lecture.debut = 0; Object.assign(st, { de: c.de, a: c.a }); return appliquer('texte').then(panneau); };

// ───────── Panneau de réglages ─────────
const ONGLETS = [
  ['versets', 'Versets', 'M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zm0 0v13'],
  ['voix', 'Voix', 'M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3'],
  ['fond', 'Fond', 'M3.5 5h17v14h-17zM3.5 16l5-5 4 4 3-3 5 4.5M15.5 8.8v.01'],
  ['texte', 'Texte', 'M5 7V4.5h14V7M12 4.5v15M9 19.5h6'],
];
const icone = (d) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s; };
$('onglets').append(...ONGLETS.map(([id, nom, d]) => {
  const b = el('button', { type: 'button', onclick: () => { placement.quitter(false); quitterAvert(); onglet = id; panneau(); feuille.ouvrir(); } }, icone(d), nom);
  b.setAttribute('role', 'tab'); b.dataset.id = id; return b;
}));
const quitterAvert = () => { if (premier() && ap.i === 0) { if (ap.etat !== 'arret') arreter(); montrer(1); } }; // on règle les textes de la vidéo sur un verset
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
// Réglages moins courants, repliés. On retient ceux que la personne a ouverts.
const deplies = new Set();
function plus(cle, nom, ...enfants) {
  const d = el('details', { className: 'plus-tard', open: deplies.has(cle) }, el('summary', { textContent: nom }), el('div', {}, ...enfants));
  d.addEventListener('toggle', () => { d.open ? deplies.add(cle) : deplies.delete(cle); }); return d;
}
const partie = (nom, ...enfants) => el('section', { className: 'partie' }, el('h3', { textContent: nom }), ...enfants);

// Liste des versets à toucher : le premier, puis le dernier.
const lecture = { cle: '', bloc: null, debut: 0 };
function listeVersets() {
  const cle = `${st.sourate} ${st.trad}`;
  if (lecture.cle !== cle) {
    const ol = el('ol', { className: 'versets' });
    Object.assign(lecture, { cle, debut: 0, ol, aide: el('p', { className: 'aide' }) }); lecture.bloc = el('div', {}, lecture.aide, ol);
    chargerTextes(st.sourate, st.trad).then((t) => {
      ol.append(...t.ar.map((ar, i) => el('li', {}, el('button', { type: 'button', onclick: () => toucher(i + 1) }, el('span', { className: 'n', textContent: i + 1 }),
        el('span', { className: 'ar', lang: 'ar', dir: 'rtl', textContent: ar }), ...(st.trad === 'aucune' ? [] : [el('small', { textContent: t[st.trad][i], dir: 'auto', translate: false })])))));
      marquerVersets(); allerAuVerset();
    }).catch((e) => montrerErreur(e.message));
  }
  marquerVersets(); return lecture.bloc;
}
// Passage loin dans la sourate : la liste s'ouvre dessus.
function allerAuVerset() { const li = lecture.ol?.children[st.de - 1]; if (li && st.de > 6 && onglet === 'versets') $('panneau').scrollTop = li.offsetTop - lecture.aide.offsetHeight - 12; }
function toucher(v) {
  if (!lecture.debut) { lecture.debut = st.de = st.a = v; } else { [st.de, st.a] = [Math.min(lecture.debut, v), Math.max(lecture.debut, v)]; lecture.debut = 0; }
  (lecture.debut ? Promise.resolve() : tenirLeSens()).then(() => appliquer('texte')).then(panneau);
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
    if (st.recitateur === r.id && enLecture()) { arreter(); montrer(ap.i); return; }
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
const CLES_STYLE = ['police', 'couleur', 'tailleArabe', 'tailleTrad', 'trad', 'decouper', 'numero', 'titre', 'nomVoix', 'montrePseudo', 'places', 'tailles', 'couleurs', 'mots', 'cadre'];
let mesStyles = relire('styles', []), nomme = false; // nomme : le champ « Nom du style » est ouvert
const messageVu = () => (st.montreMessage ? st.message.trim() : '');
const photoStyle = () => ({ ...Object.fromEntries(CLES_STYLE.map((k) => [k, st[k]])), ...(messageVu() ? { message: messageVu() } : {}) });
const trie = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, trie(v[k])])) : v), pareil = (a, b) => JSON.stringify(trie(a)) === JSON.stringify(trie(b));
const vautStyle = (s) => Object.entries(s.v).every(([k, v]) => (k === 'message' ? messageVu() === v : k === 'trad' && typeof v === 'boolean' ? (st.trad !== 'aucune') === v : pareil(st[k], v)));
function poserStyle(s) {
  const v = STYLES.includes(s) ? { ...s.v } : { tailles: {}, couleurs: {}, ...s.v }; // styles enregistrés avant les tailles et couleurs par texte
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
  const l0 = segs.filter((x) => !x.avert), seg = l0[Math.min(1, l0.length - 1)], [W, H] = dims(), base = styleVideo(); if (!seg) return;
  const f = st.fond, url = vignetteDe(f), img = url ? await chargerImage(url) : null;
  const dessinFond = (ctx, w, h) => { if (img) couvrir(ctx, img, img.width, img.height, w, h, 1, PHOTOS.find((x) => x.id === f.id)?.sujet); else { ctx.fillStyle = f.couleur || '#22365f'; ctx.fillRect(0, 0, w, h); } };
  for (const [s, c] of cartes) {
    const v = { ...s.v }; if (typeof v.trad === 'boolean') v.trad = v.trad ? (st.trad === 'aucune' ? st.tradGardee : st.trad) : 'aucune';
    const x = { ...base, sensTrad: v.trad === 'ur' ? 'rtl' : 'ltr', ...(STYLES.includes(s) ? {} : { tailles: {}, couleurs: {} }), ...v, message: '', signature: '' }, textes = await chargerTextes(seg.v ? seg.s : 1, x.trad); await chargerPolices(x.police, seg.tr, langueVideo(x));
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
// Écran d'avertissement : un interrupteur, puis son texte et sa durée. Tant qu'on le règle, l'aperçu le montre.
function blocAvert() {
  const voir = () => appliquer('page').then(() => montrer(0)), i = el('input', { type: 'checkbox', checked: st.avert, id: 'voir-avert' });
  i.onchange = () => { st.avert = i.checked; appliquer('page').then(() => { montrer(0); panneau(); }); };
  const inter = el('label', { className: 'bascule' }, 'Écran d’avertissement au début', i); if (!st.avert) return [inter];
  const depart = texteDepart(), t = el('textarea', { value: st.avertTexte || depart, placeholder: depart, maxLength: 220, rows: 3, dir: 'auto', id: 'avert-texte' }); let att;
  t.oninput = () => { st.avertTexte = t.value.trim() === depart ? '' : t.value; sauver(); clearTimeout(att); att = setTimeout(voir, 250); }; t.onfocus = () => { if (ap.i || ap.etat !== 'arret') { arreter(); montrer(0); } };
  const durees = el('div', { className: 'segments' }, ...[1, 2, 3, 4, 5].map((d) => bouton(`${d} s`, st.avertDuree === d, () => { st.avertDuree = d; voir().then(panneau); })));
  return [inter, el('label', {}, 'Texte de l’avertissement', t), titre('Durée'), durees, el('p', { className: 'note', textContent: st.avertDuree === 1 ? 'Un triangle doré et la première ligne du texte, puis la récitation démarre.' : 'Un compte à rebours doré, puis la récitation démarre.' }), bascule(st.avertDuree === 1 ? 'Bip' : 'Bip à chaque seconde', 'avertBip', 'page'), bouton('Voir l’écran', false, () => jouer(0))];
}
const propositions = () => ['Sadaqa jariya pour ', 'Qu’Allah fasse miséricorde à nos défunts', 'Partage, ce sera une sadaqa jariya'].map((t) => traduit(t));

const PANNEAUX = {
  versets() {
    if (importe) return [el('p', { textContent: `Récitation importée : ${importe.nom}` }), el('p', { className: 'note', textContent: `${S().nom}, versets ${st.de} à ${st.a}.` }),
      bouton('Corriger le calage', false, () => { location.hash = '#/import'; }), bouton('Revenir aux récitateurs', false, () => { importe = null; appliquer('texte').then(panneau); })];
    if (lecture.debut && lecture.debut !== st.de) lecture.debut = 0;
    const de = el('select', {}, ...nombres(1, S().total, st.de)), a = el('select', {}, ...nombres(st.de, S().total, st.a));
    de.onchange = () => { lecture.debut = 0; const ecart = st.a - st.de; st.de = +de.value; if (st.a < st.de) st.a = Math.min(S().total, st.de + ecart); tenirLeSens().then(() => appliquer('texte')).then(panneau); };
    a.onchange = () => { lecture.debut = 0; st.a = +a.value; tenirLeSens().then(() => appliquer('texte')).then(panneau); };
    const long = el('p', { className: 'note', hidden: true, textContent: 'C’est long : sur téléphone, fais plutôt plusieurs vidéos.' });
    dureeTotale().then((d) => { long.hidden = d <= 1200; }).catch(() => {}); // la cause est déjà affichée sous le titre
    const sens = el('div', { className: 'sens', hidden: true });
    if (recale?.cle === cleDe(st)) { sens.hidden = false; sens.replaceChildren(el('p', { textContent: recale.texte })); }
    else if (!lecture.debut) coupure().then((c) => { if (c) { sens.hidden = false; sens.replaceChildren(el('p', { textContent: c.texte }), bouton(`Compléter : versets ${c.de} à ${c.a}`, false, () => completer(c))); } }).catch((e) => montrerErreur(e.message));
    return [
      el('div', { className: 'plage' }, el('label', {}, 'Du verset', de), el('label', {}, 'au verset', a), bouton('Tout', st.de === 1 && st.a === S().total, () => { lecture.debut = 0; st.de = 1; st.a = S().total; appliquer('texte').then(panneau); })),
      sens, long, el('div', { className: 'fiable placement' }),
      ...(st.a - st.de >= 5 ? [bouton('En faire une série', false, () => programme.ouvrirSerie('sourate', st.sourate))] : []),
      plus('versets', 'Basmala et silences', ...(st.sourate !== 1 && st.sourate !== 9 ? [bascule('Commencer par la basmala', 'basmala', 'texte')] : []), glisse('Silence entre les versets', 'pauseSup', 0, 2, 0.1, ' s', 'page')),
      listeVersets(),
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
    return [el('div', { className: 'colle' }, q), el('div', { className: 'fiable placement' }), liste];
  },
  fond() {
    const f = viseFond ? viseFond.fond ?? {} : st.fond, m = viseFond ? null : montageGarde();
    if (m?.actif) return [el('div', { className: 'carte-montage' }, el('b', { textContent: `Montage de ${m.plans.length} plan${m.plans.length > 1 ? 's' : ''}` }), el('div', { className: 'bande' }, ...m.plans.slice(0, 8).map((p) => { const i = el('i'), v = vignetteFond(p.fond); if (v) i.style.backgroundImage = `url("${v}")`; else i.style.background = p.fond.couleur || ''; return i; })), bouton('Ouvrir le montage', false, ouvrirMontage, 'principal'), bouton('Revenir à un seul fond', false, () => { m.actif = false; garderMontages(); appliquer().then(panneau); })), glisse('Assombrir', 'voile', 0, 90, 5, ' %', 'dessin', 'ligne'), ...blocCadre()];
    const quel = PANNEAUX.sousFond || ({ uni: 'uni', photo: f.id ? 'photos' : 'fichier', video: 'fichier' }[f.credit ? 'x' : f.type] || (f.credit ? 'pexels' : 'nature'));
    const aller = (x) => () => { PANNEAUX.sousFond = x; panneau(); };
    const haut = el('div', { className: 'segments' }, ...[['nature', 'Vidéos'], ['photos', 'Photos'], ['uni', 'Couleur'], ['fichier', 'Importer']].map(([id, nom]) => bouton(nom, quel === id || (id === 'fichier' && quel === 'pexels'), aller(id))));
    const galerie = (liste, type, vignette) => () => {
      const la = [...(liste.some((x) => x.neuf) ? [['neuf', 'Nouveaux']] : []), ...AMBIANCES.filter(([id]) => liste.some((x) => x.genre === id))];
      if (!la.some(([id]) => id === PANNEAUX.ambiance)) PANNEAUX.ambiance = '';
      const filtre = (id) => () => { PANNEAUX.ambiance = id; panneau(); };
      return [
        el('div', { className: 'rangee filtres' }, bouton('Tout', !PANNEAUX.ambiance, filtre('')), ...la.map(([id, nom]) => bouton(nom, PANNEAUX.ambiance === id, filtre(id)))),
        el('div', { className: 'vignettes' }, ...liste.filter((x) => !PANNEAUX.ambiance || (PANNEAUX.ambiance === 'neuf' ? x.neuf : x.genre === PANNEAUX.ambiance)).map((x) => {
          const b = bouton('', f.type === type && f.id === x.id, () => poserFond({ type, id: x.id }).then(panneau));
          b.append(el('img', { src: vignette(x.id), alt: '', loading: 'lazy' }), el('span', { textContent: x.nom })); return b;
        })),
      ];
    };
    const corps = {
      nature: galerie(FONDS, 'nature', (id) => `fonds/${id}-p.jpg`),
      photos: galerie(PHOTOS, 'photo', (id) => `fonds/photos/${id}-v.jpg`),
      uni: () => {
        const libre = el('input', { type: 'color', value: f.type === 'uni' ? f.couleur : '#172b54', ariaLabel: 'Autre couleur' });
        libre[viseFond ? 'onchange' : 'oninput'] = () => poserFond({ type: 'uni', couleur: libre.value });
        return [el('div', { className: 'choix pastilles' }, ...COULEURS.map((c) => { const b = bouton('', f.type === 'uni' && f.couleur === c, () => poserFond({ type: 'uni', couleur: c }).then(panneau)); b.style.background = c; b.ariaLabel = `Fond ${c}`; return b; }), libre)];
      },
      fichier: () => {
        const i = el('input', { type: 'file', accept: 'video/*,image/*', className: 'vh', onchange: () => i.files[0] && fondFichier(i.files[0]) });
        return [el('label', { className: 'depot' }, el('b', { textContent: f.nom && !f.credit ? f.nom : 'Choisir une vidéo ou une photo' }), el('span', { textContent: 'Le fichier reste sur ton appareil. Une vidéo courte tourne en boucle.' }), i), bouton('Chercher d’autres fonds', false, aller('pexels'))];
      },
      pexels: panneauPexels,
    }[quel]();
    return [...(viseFond ? [] : [bouton(m ? 'Reprendre mon montage' : 'Faire un montage', false, () => { if (m) { m.actif = true; garderMontages(); } ouvrirMontage(); }, 'vers-montage')]), haut, ...corps.slice(0, -1), ...(viseFond ? [] : [glisse('Assombrir', 'voile', 0, 90, 5, ' %', 'dessin', 'ligne'), ...blocCadre()]), ...corps.slice(-1)];
  },
  texte() {
    const c = el('input', { type: 'color', value: st.couleur, ariaLabel: 'Couleur du texte' });
    c.oninput = () => { st.couleur = c.value; appliquer(); };
    let att; const ecrit = (cle, montre) => (e) => { const i = e.target; st[cle] = i.value; if (i.value) st[montre] = true; sauver(); clearTimeout(att); att = setTimeout(() => appliquer('page'), 250); const b = $(`voir-${cle}`); if (b) b.checked = st[montre]; };
    const sig = el('input', { type: 'text', value: st.signature, maxLength: 40, placeholder: '@tonpseudo', autocapitalize: 'off', spellcheck: false });
    sig.oninput = ecrit('signature', 'montrePseudo'); sig.onchange = () => navigator.storage?.persist?.().catch(() => {});
    const msg = el('textarea', { value: st.message, maxLength: 140, rows: 2, placeholder: 'Sadaqa jariya pour…' }); msg.oninput = ecrit('message', 'montreMessage');
    const voir = (nom, cle, id) => { const b = bascule(nom, cle, 'page'); b.lastChild.id = id; return b; };
    const blocMots = () => { const d = el('div', { className: 'fiable mots' }); setTimeout(() => fiabiliteMots(d)); return d; };
    const couleurDuMot = () => { const x = el('input', { type: 'color', value: couleurMot(st), ariaLabel: 'Couleur du mot récité' }); x.oninput = () => { st.couleurs = { ...st.couleurs, mot: x.value }; appliquer(); }; return x; };
    const deja = relire('messages', []), idees = [...deja, ...propositions().filter((p) => !deja.includes(p))];
    const choisir = (cle, v) => () => { st[cle] = v; appliquer('page').then(panneau); };
    return [
      ...blocStyles(),
      titre('Mot récité'), el('div', { className: 'segments' }, ...[['non', 'Non'], ['mot', 'Mot coloré'], ['suivi', 'Peu à peu']].map(([id, nom]) => bouton(nom, st.mots === id, choisir('mots', id)))),
      ...(st.mots === 'mot' ? [el('label', { className: 'bascule' }, 'Couleur du mot récité', couleurDuMot())] : []), ...(st.mots !== 'non' ? [blocMots()] : []),
      el('label', {}, 'Ton pseudo', sig),
      el('label', {}, 'Un message', msg),
      el('div', { className: 'rangee filtres' }, ...idees.map((t) => bouton(t.endsWith(' ') ? `${t.trim()}…` : t, false, () => { msg.value = t; msg.dispatchEvent(new Event('input')); if (t.endsWith(' ')) { msg.focus(); msg.setSelectionRange(t.length, t.length); } }))),
      el('div', { className: 'duo' }, bouton('Modifier les textes', false, () => { quitterAvert(); placement.entrer(); }, 'deplacer'), bouton('Légende du post', false, voirLegende)),
      ...blocAvert(),
      plus('afficher', 'Ce qui s’affiche',
        voir('Pseudo', 'montrePseudo', 'voir-signature'), voir('Message', 'montreMessage', 'voir-message'), bascule('Nom de la sourate', 'titre', 'dessin'), bascule('Nom du récitateur', 'nomVoix', 'dessin'),
        ...(st.trad === 'aucune' ? [] : [bascule('Numéro du verset dans la traduction', 'numero', 'page')])),
      plus('taille', 'Taille, police et couleur', glisse('Arabe', 'tailleArabe', 40, 160, 2, '', 'page'),
        ...(st.trad === 'aucune' ? [] : [glisse('Traduction', 'tailleTrad', 20, 84, 1, '', 'page'), el('div', { className: 'choix' }, ...POLICES.map(([f, nom]) => { const b = bouton(nom, st.police === f, choisir('police', f)); b.style.fontFamily = `'${f}'`; return b; }))]),
        el('label', { className: 'bascule' }, 'Couleur du texte', c), ...(Object.keys(st.couleurs).length ? [bouton('Mettre tous les textes de cette couleur', false, () => { st.couleurs = {}; appliquer().then(panneau); })] : []), bascule('Découper les longs versets', 'decouper', 'page')),
      plus('trad', 'Traduction', titre('Traductions en français'), el('div', { className: 'choix' }, ...TRADUCTIONS.filter(([id]) => id !== 'saheeh').map(([id, nom]) => bouton(nom, st.trad === id, choisir('trad', id)))),
        titre('Autres langues'), el('div', { className: 'choix' }, bouton('English', st.trad === 'saheeh', choisir('trad', 'saheeh')), ...AUTRES.map(([id, nom]) => bouton(nom, st.trad === id, choisir('trad', id))), bouton('Aucune', st.trad === 'aucune', choisir('trad', 'aucune')))),
    ];
  },
  format() {
    const usage = { '9:16': 'TikTok', '16:9': 'YouTube', '1:1': 'Carré', '4:5': 'Instagram' };
    return [
      el('div', { className: 'choix formes' }, ...Object.entries(FORMATS).map(([id, [w, h]]) => {
        const b = bouton('', st.format === id, () => { st.format = id; appliquer('format').then(panneau); });
        const i = el('i'); i.style.width = `${(w / 1920) * 34}px`; i.style.height = `${(h / 1920) * 34}px`;
        b.append(i, el('span', { textContent: id }), el('small', { textContent: usage[id] })); return b;
      })), ...blocCadre(),
      el('div', { className: 'choix deux' }, ...[[1080, 'Meilleure qualité', '1080p'], [720, 'Création rapide', '720p, environ deux fois plus vite']].map(([q, n, d]) => { const b = bouton('', st.qualite === q, () => { st.qualite = q; sauver(); panneau(); }); b.append(el('b', { textContent: n }), el('small', { textContent: d })); return b; })),
      plus('fps', 'Images par seconde', el('div', { className: 'choix' }, ...[24, 30, 60].map((q) => bouton(String(q), st.fps === q, () => { st.fps = q; sauver(); panneau(); }))), el('p', { className: 'note', textContent: '24 suffit pour ces vidéos et se crée plus vite.' })),
    ];
  },
};
$('t-format').onclick = () => { $('m-corps').replaceChildren(...PANNEAUX.format()); $('d-format').showModal(); };
$('m-fermer').onclick = () => $('d-format').close(); $('q-fermer').onclick = () => $('d-idees').close();
// Un appui à côté d'un tiroir le ferme.
for (const d of document.querySelectorAll('dialog.tiroir')) d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
function panneau() {
  if ($('d-fond').open) { const c = $('z-corps'), h = $('d-fond').scrollTop; c.replaceChildren(...PANNEAUX.fond()); $('d-fond').scrollTop = h; return; }
  if ($('d-format').open) { $('m-corps').replaceChildren(...PANNEAUX.format()); return; }
  for (const b of $('onglets').children) b.setAttribute('aria-selected', b.dataset.id === onglet);
  const p = $('panneau'), memeOnglet = p.dataset.id === onglet, haut = p.scrollTop, cotes = [...p.querySelectorAll('.rangee')].map((r) => r.scrollLeft);
  p.replaceChildren(...PANNEAUX[onglet]()); p.dataset.id = onglet; marquerFiable(); p.scrollTop = memeOnglet ? haut : 0; if (!memeOnglet && onglet === 'versets') allerAuVerset(); if (memeOnglet) p.querySelectorAll('.rangee').forEach((r, i) => { r.scrollLeft = cotes[i] || 0; });
}

// Le fond choisi va à toute la vidéo, ou au plan qu'on règle dans le montage.
let viseFond = null;
async function poserFond(f) {
  if (viseFond) { const v = viseFond; await rangerFond(f); $('d-fond').close(); v.poser(f); return; }
  st.fond = f; await appliquer();
}
// Une photo de téléphone est bien plus grande que la vidéo : on la réduit une fois pour toutes, sinon l'aperçu se fige à chaque passage.
async function reduire(img, max) { const e = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * e); c.height = Math.round(img.height * e); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height); return new Promise((ok, non) => c.toBlob((b) => (b ? ok(b) : non(new Error('image illisible'))), 'image/jpeg', 0.9)); }
async function ouvrirPhoto(blob) {
  const img = await createImageBitmap(blob), grand = Math.max(img.width, img.height), c = document.createElement('canvas'); c.width = 72; c.height = 96; couvrir(c.getContext('2d'), img, img.width, img.height, 72, 96);
  const url = URL.createObjectURL(grand > 1500 ? await reduire(img, 1500) : blob); if (grand > 2800) blob = await reduire(img, 2800); img.close(); // rien ne reste décodé en mémoire
  return { blob, url, vue: c.toDataURL('image/jpeg', 0.6) };
}
const vignetteFond = (f) => (fourni(f) ? vignetteDe(f) : f.vue || '');
async function fondFichier(fichier, credit, plus = {}) {
  if (fichier.type.startsWith('image/')) {
    let p; try { p = await ouvrirPhoto(fichier); }
    catch { montrerErreur('Cette image ne s’ouvre pas ici. Essaie en JPG ou PNG.'); return; }
    await poserFond({ type: 'photo', ...p, nom: fichier.name, credit, ...plus });
  } else await poserFond({ type: 'video', blob: fichier, url: URL.createObjectURL(fichier), nom: fichier.name, credit, ...plus });
  panneau();
}

// ───────── Pexels (clé gratuite de l’utilisateur, gardée dans son navigateur) ─────────
// Recherche dans une banque de vidéos et de photos. genre : « tout », « videos » ou « photos ». montres : nombre de vignettes affichées, le reste arrive avec « En voir plus ».
const px = { q: 'nature', genre: 'tout', res: null, montres: 24, pages: {}, etat: '', tour: 0 };
const banque = () => (relire('pixabay', '') ? 'pixabay' : relire('pexels', '') ? 'pexels' : '');
function panneauPexels() {
  const source = banque();
  if (!source) {
    // Pexels ne crée plus de clés depuis fin septembre 2026 : Pixabay par défaut, une ancienne clé Pexels marche toujours. On reconnaît la clé à sa forme.
    const i = el('input', { type: 'password', placeholder: 'Colle ta clé ici', autocomplete: 'off', autocapitalize: 'off', spellcheck: false });
    const lien = el('a', { href: 'https://pixabay.com/api/docs/#api_search_images', target: '_blank', rel: 'noopener', textContent: 'la page de Pixabay' });
    return [el('p', { className: 'note' }, 'Pour chercher parmi des millions de vidéos et de photos libres, il faut une clé gratuite de Pixabay.'),
      el('ol', { className: 'etapes' }, el('li', {}, 'Ouvre ', lien, ' et connecte-toi, ou crée un compte.'), el('li', {}, 'Dans le tableau « Parameters », ta clé est écrite sur la ligne « key ».'), el('li', {}, 'Copie-la et colle-la ici.')), el('label', {}, 'Ta clé', i),
      bouton('Enregistrer la clé', false, () => { const k = i.value.trim(); if (k) { garder(/^\d+-[0-9a-z]+$/i.test(k) ? 'pixabay' : 'pexels', k); chercherPexels(); } }), el('p', { className: 'note', textContent: 'Pexels ne donne plus de nouvelles clés. Si tu en as déjà une, elle marche aussi ici.' })];
  }
  if (!px.res && !px.etat) setTimeout(() => { if (!px.res && !px.etat && (onglet === 'fond' || viseFond)) chercherPexels(); }); // première ouverture : on montre tout de suite quelque chose
  const q = el('input', { type: 'text', value: px.q, ariaLabel: 'Recherche', enterKeyHint: 'search' }), lancer = () => { px.q = q.value.trim(); chercherPexels(); };
  q.onkeydown = (e) => { if (e.key === 'Enter') lancer(); };
  const grille = el('div', { className: 'vignettes' }), vus = px.res ?? [];
  const vignette = (r) => {
    const b = bouton('', (viseFond ? viseFond.fond : st.fond)?.idPx === r.id, () => prendrePexels(r)); b.style.backgroundImage = `url(${r.vignette})`;
    b.append(el('b', { textContent: r.photo ? 'Photo' : r.duree ? `Vidéo, ${mots(r.duree)}` : 'Vidéo' }), el('span', { textContent: r.auteur, translate: false })); return b;
  };
  grille.append(...vus.slice(0, px.montres).map(vignette));
  const reste = () => vus.length > px.montres || Object.values(px.pages).some((x) => !x.fin);
  const plus = bouton('En voir plus', false, async () => {
    const avant = px.montres, n = px.tour; plus.disabled = true; plus.textContent = 'Recherche…';
    try { if (vus.length < avant + 24) await suitePexels(); } catch (e) { montrerErreur(e.message); }
    if (n !== px.tour) return; px.montres = Math.min(avant + 24, vus.length); grille.append(...vus.slice(avant, px.montres).map(vignette)); // ajoutées à la suite, sans refaire la page
    plus.disabled = false; plus.textContent = 'En voir plus'; plus.hidden = !reste();
  });
  plus.hidden = !vus.length || !reste();
  return [
    el('div', { className: 'cherche' }, q, bouton('Chercher', false, lancer)),
    el('div', { className: 'choix' }, ...[['tout', 'Tout'], ['videos', 'Vidéos'], ['photos', 'Photos']].map(([g, n]) => bouton(n, px.genre === g, () => { px.genre = g; lancer(); }))),
    ...(px.etat ? [el('p', { className: 'note', textContent: px.etat })] : []), grille, plus,
    el('p', { className: 'note' }, 'Vidéos et photos fournies par ', el('a', { href: source === 'pixabay' ? 'https://pixabay.com' : 'https://www.pexels.com', target: '_blank', rel: 'noopener', textContent: source === 'pixabay' ? 'Pixabay' : 'Pexels' }), '. '),
    bouton('Changer de clé', false, () => { garder(source, ''); px.res = null; px.etat = ''; panneau(); }),
  ];
}
// Une page de résultats : { res, fin }. Pixabay demande de garder chaque réponse 24 heures.
async function pagePixabay(video, page) {
  const debout = fondDebout(), q = (px.q || 'nature').slice(0, 100), nb = video ? 200 : 100, cle = `${video}/${debout}/${langue}/${q}/${page}`, vu = relire('pixabay-pages', []).find((x) => x.cle === cle && Date.now() - x.t < 864e5); if (vu) return vu;
  let r; try { r = await fetch(`https://pixabay.com/api/${video ? 'videos/' : ''}?${new URLSearchParams({ key: relire('pixabay', ''), q, page, per_page: nb, safesearch: 'true', lang: langue === 'fr' ? 'fr' : 'en', ...(video ? {} : { image_type: 'photo', orientation: debout ? 'vertical' : 'horizontal' }) })}`); }
  catch { throw new Error(navigator.onLine ? 'Pixabay refuse cette clé ou ne répond pas. Vérifie-la avec « Changer de clé ».' : 'Pas de connexion.'); }
  if (r.status === 429) throw new Error('Trop de recherches d’un coup. Réessaie dans une minute.');
  if (!r.ok) throw new Error(`Pixabay a répondu ${r.status}. Vérifie ta clé avec « Changer de clé ».`);
  // La recherche de vidéos ne filtre pas l'orientation : celles qui ont la bonne passent devant.
  const { hits, totalHits } = await r.json(), bon = (v) => (v.videos.medium.height > v.videos.medium.width) === debout, taille = (f) => ({ link: f.url, width: f.width, height: f.height, file_type: 'video/mp4' });
  const res = video ? hits.sort((a, b) => bon(b) - bon(a)).map((v) => ({ id: `v${v.id}`, vignette: v.videos.small.thumbnail || v.videos.tiny.thumbnail, auteur: v.user, duree: v.duration, fichiers: [v.videos.large, v.videos.medium, v.videos.small].filter((f) => f?.url).map(taille) })) : hits.map((p) => ({ id: `p${p.id}`, vignette: p.webformatURL, auteur: p.user, photo: p.largeImageURL }));
  const x = { cle, t: Date.now(), res, fin: page * nb >= totalHits }; garder('pixabay-pages', [x, ...relire('pixabay-pages', []).filter((y) => y.cle !== cle && Date.now() - y.t < 864e5)].slice(0, 6)); return x;
}
async function pagePexels(video, page) {
  let r; try { r = await fetch(`https://api.pexels.com/${video ? 'videos' : 'v1'}/search?${new URLSearchParams({ query: px.q || 'nature', page, per_page: 80, orientation: fondDebout() ? 'portrait' : 'landscape', locale: langue === 'fr' ? 'fr-FR' : 'en-US' })}`, { headers: { Authorization: relire('pexels', '') } }); } catch { throw new Error('Pexels ne répond pas. Vérifie ta connexion.'); }
  if (r.status === 401 || r.status === 403) { garder('pexels', ''); throw new Error('Pexels refuse cette clé. Vérifie-la et colle-la à nouveau.'); }
  if (r.status === 429) throw new Error('La limite de recherches de ta clé Pexels est atteinte. Réessaie dans une heure.');
  if (!r.ok) throw new Error(`Pexels a répondu ${r.status}.`);
  const d = await r.json();
  return { fin: !d.next_page, res: video ? d.videos.map((v) => ({ id: `v${v.id}`, vignette: v.image, auteur: v.user.name, duree: v.duration, fichiers: v.video_files })) : d.photos.map((p) => ({ id: `p${p.id}`, vignette: p.src.medium, auteur: p.photographer, photo: p.src.large2x })) };
}
// Page suivante de chaque genre demandé. Vidéos et photos alternent, sans doublon.
async function suitePexels() {
  const n = px.tour, lire = banque() === 'pixabay' ? pagePixabay : pagePexels, genres = Object.keys(px.pages).filter((g) => !px.pages[g].fin);
  const lots = await Promise.all(genres.map(async (g) => { const p = px.pages[g], x = await lire(g === 'videos', p.page + 1); if (n === px.tour) { p.page++; p.fin = x.fin; } return x.res; })); if (n !== px.tour) return;
  const deja = new Set(px.res.map((x) => x.id)); for (let k = 0; k < Math.max(0, ...lots.map((l) => l.length)); k++) for (const l of lots) if (l[k] && !deja.has(l[k].id)) { deja.add(l[k].id); px.res.push(l[k]); }
}
async function chercherPexels() {
  const n = ++px.tour; $('alerte').hidden = true; Object.assign(px, { etat: 'Recherche…', res: [], montres: 24, pages: Object.fromEntries((px.genre === 'tout' ? ['videos', 'photos'] : [px.genre]).map((g) => [g, { page: 0, fin: false }])) }); panneau();
  try { await suitePexels(); if (n !== px.tour) return; px.etat = px.res.length ? '' : `Aucun résultat pour « ${px.q || 'nature'} ». Essaie un mot plus simple.`; }
  catch (e) { if (n !== px.tour) return; px.etat = 'La recherche n’a pas marché.'; montrerErreur(e.message); }
  if (onglet === 'fond' || viseFond) panneau();
}
async function prendrePexels(r) {
  px.etat = 'Téléchargement du fond…'; panneau();
  try {
    const cote = (f) => Math.min(f.width, f.height);
    const url = r.photo || [...r.fichiers].filter((f) => f.file_type === 'video/mp4').sort((a, b) => (cote(a) >= 1080 ? cote(a) : 9e4 - cote(a)) - (cote(b) >= 1080 ? cote(b) : 9e4 - cote(b)))[0].link;
    const rep = await fetch(url); if (!rep.ok) throw new Error(`réponse ${rep.status}`);
    const blob = await rep.blob(); px.etat = '';
    await fondFichier(new File([blob], `pexels-${r.id}`, { type: r.photo ? 'image/jpeg' : 'video/mp4' }), r.auteur, { idPx: r.id, lien: url });
  } catch (e) { px.etat = ''; panneau(); montrerErreur(`Le fond n’a pas pu être téléchargé (${e.message}).`); }
}

// ───────── Création ─────────
let controle = null, resultat = null;
const etape = (x) => { for (const k of ['encours', 'long', 'fini', 'rate']) $(`c-${k}`).hidden = k !== x; };
let venuDesIdees = false;
const blobs = new Map(); // derniers fonds téléchargés : une deuxième création ne les redemande pas
async function fondBlob(url, signal) {
  if (!blobs.has(url)) {
    const r = await fetch(url, { signal }); if (!r.ok) throw new Error(`Le fond ${url.split('/').pop()} est introuvable sur le site (réponse ${r.status}).`);
    blobs.set(url, await r.blob()); if (blobs.size > 12) blobs.delete(blobs.keys().next().value);
  }
  return blobs.get(url);
}
const go = (o) => (o >= 1e9 ? `${(o / 1e9).toFixed(1).replace('.', ',')} Go` : `${Math.max(1, Math.round(o / 1e6))} Mo`);
// Une vidéo de plus d'une demi-heure : on dit la taille, on vérifie la place, et la personne confirme.
async function confirmerLongue(moteur, duree, reglage, type, signal) {
  const taille = moteur.tailleEstimee(reglage, duree, type), petite = reglage.qualite > 720 ? moteur.tailleEstimee(await moteur.choisirReglage(st.format, 720, st.fps, duree), duree, type) : null;
  const [disque, libre] = await Promise.all([disquePossible(), placeLibre()]);
  const manque = async (t) => (t <= moteur.MAX_MEMOIRE || (await moteur.placeSuffit(t)) ? '' : !disque ? 'Ce navigateur ne peut pas enregistrer un fichier de plus de 2 Go. Ouvre le site dans Chrome ou Edge à jour, hors navigation privée.' : `Il faut ${go(t)} de libre et le navigateur n’en laisse que ${go(libre)}. Fais de la place, sors de la navigation privée ou choisis moins de versets.`);
  $('c-titre').textContent = 'Longue vidéo';
  $('v-texte').textContent = `Elle durera ${mots(duree)} et pèsera jusqu’à ${go(taille)}. Laisse cette page ouverte et affichée jusqu’à la fin.`;
  $('v-mobile').hidden = !/Android|iPhone|iPad|Mobile/.test(navigator.userAgent);
  const m = await manque(taille); $('v-place').textContent = m; $('v-place').hidden = !m; $('v-lancer').disabled = !!m;
  $('v-720').hidden = petite === null || !!(await manque(petite)); if (petite !== null) $('v-720').textContent = `Lancer en 720p : plus rapide, jusqu’à ${go(petite)}`;
  etape('long');
  const choix = await new Promise((ok, non) => { $('v-lancer').onclick = () => ok(0); $('v-720').onclick = () => ok(720); signal.addEventListener('abort', () => non(signal.reason), { once: true }); });
  $('c-titre').textContent = 'Création de la vidéo'; etape('encours');
  return choix;
}
function libererApercu() { scene.vider(); toursPlans++; tourLocal++; lignes = []; vid.dataset.src = ''; vid.removeAttribute('src'); vid.load(); }
let vite = false; // la personne a demandé la création rapide en cours de route
// Fabrique la vidéo décrite par « st ». Sert à une vidéo seule et aux séries. longue(…) : confirmation des très longues vidéos.
async function fabriquerVideo({ signal, dire, barre, image, progres, longue }) {
  dire('Préparation…'); sansMots.clear();
  const moteur = await import('./export.js?v=61');
  await moteur.choisirReglage(st.format, st.qualite, st.fps); // échoue tout de suite si l’appareil ne peut pas
  await construire();
  // 1. Audio : l'extrait est téléchargé avant de commencer (sauf s'il est très long, alors au fur et à mesure).
  const n = segs.length, [ou, poids] = await Promise.all([Promise.all(segs.map((_, i) => origine(i))), dureesPortions()]);
  const dureeEstimee = poids.reduce((x, y) => x + y, 0); let reglage = await moteur.choisirReglage(st.format, st.qualite, st.fps, dureeEstimee);
  const plans = montage(), typeFond = plans ? 'video' : { nature: 'video', video: 'video', photo: 'photo', uni: 'uni' }[st.fond.type] ?? 'video';
  if (longue && dureeEstimee >= 1800 && (await longue(moteur, dureeEstimee, reglage, typeFond, signal)) === 720) { st.qualite = 720; sauver(); reglage = await moteur.choisirReglage(st.format, 720, st.fps, dureeEstimee); }
  // Versets jamais vérifiés avec cette voix : on le fait maintenant (sauf très longue vidéo). Une panne du contrôle n'empêche pas de créer.
  let doute = '';
  if (!importe) {
    if (etatVersets().inconnus.length && dureeEstimee < 900) { verif?.stop.abort(new DOMException('Création', 'AbortError')); verif = null; try { await verifierVersets({ signal, progres: (i, t) => dire(`Vérification des versets : ${i} sur ${t}`) }); } catch (e) { if (signal.aborted) throw signal.reason; console.warn(e); } }
    const x = direVersets(); doute = x.genre === 'ok' ? '' : x.texte;
  }
  // Le fond se télécharge en même temps que la récitation. En 720p, la version légère suffit.
  let fond = st.fond;
  const preparerFond = async (f) => {
    if (f.type === 'nature') return { type: 'video', sansCoupure: true, blob: await fondBlob(reglage.qualite > 720 ? urlNature(f.id) : urlLeger(f.id), signal) };
    if (f.type === 'photo') return { type: 'photo', sujet: f.sujet, blob: f.blob ?? (await fondBlob(`fonds/photos/${f.id}.jpg`, signal)) }; return f;
  };
  const preparerPlans = async () => {
    await ranimer(plans); const l = situer(sujets(plans.plans), await mesurerPortions()).filter((x) => x.t1 - x.t0 > 0.02), absent = l.findIndex((x) => x.plan.fond.absent); if (absent >= 0) throw new Error(`Le fond du plan ${absent + 1} n’est plus sur cet appareil. Ouvre le montage et choisis-en un autre.`);
    return { type: 'montage', plans: await Promise.all(l.map(async ({ plan: p, i, d, f }) => ({ i, d, f, trans: p.trans, debut: p.debut, fin: p.fin, z: p.z, x: p.x ?? p.fond.sujet ?? 0.5, y: p.y, sombre: p.sombre, fond: await preparerFond(p.fond) }))) };
  };
  const pretFond = plans ? preparerPlans() : fond.type === 'nature' ? fondBlob(reglage.qualite > 720 ? urlNature(fond.id) : urlLeger(fond.id), signal).then((blob) => ({ type: 'video', blob, sansCoupure: true })) : fond.type === 'photo' ? chargerPhoto(fond).then(() => fond) : Promise.resolve(fond);
  pretFond.catch(() => {});
  if (!importe && dureeEstimee < 2400) {
    let k = 0, ok = 0;
    const ouvrier = async () => { while (k < n) { const i = k++; if (ou[i].src) await Promise.all([ou[i].src.bord(ou[i].k, signal), ou[i].src.bord(ou[i].k + 1, signal)]); ok++; dire(`Récitation : ${ok} sur ${n}`); barre(0.05 * (ok / n)); } };
    await Promise.all(Array.from({ length: Math.min(4, n) }, ouvrier));
  }
  fond = await pretFond;
  if (resultat) { URL.revokeObjectURL(resultat.url); $('c-video').removeAttribute('src'); await resultat.jeter?.(); resultat = null; }
  // 2. Images et son.
  const depart = performance.now();
  // Un téléphone partage ses décodeurs vidéo entre l'aperçu et la création : on libère l'aperçu, il revient à la fermeture.
  libererApercu();
  const essayer = (reg, f) => moteur.creerVideo({
    style: styleVideo(), reglage: reg, fond: f, segments: segs.length, poids, dureeEstimee, titre: styleVideo().titreTexte,
    charger: (i, s) => charger(i, { signal: s, avecSon: true }),
  }, {
    signal, apercu: (c) => image(c, Math.round(reglage.w / 3), Math.round(reglage.h / 3)),
    progres: ({ part, reste, final }) => { barre(0.05 + part * 0.95); dire(final ? 'Finalisation du fichier…' : `${Math.floor(part * 100)} %${reste ? `, encore ${mots(reste)} environ` : ''}`); progres?.(reste, reglage.qualite); },
  });
  // Si l'appareil cale (« decoding error », « encoding error »), on recommence plus prudemment, puis en 720p avec les fonds légers.
  const cale = (e) => !signal.aborted && (['EncodingError', 'OperationError', 'InvalidStateError', 'QuotaExceededError'].includes(e?.name) || /codec|decod|encod|reclaim/i.test(e?.message ?? '')); let res, ennui = null;
  for (const n of [0, 1, 2]) {
    if (n === 2 && reglage.qualite > 720) { reglage = await moteur.choisirReglage(st.format, 720, st.fps, dureeEstimee); fond = plans ? await preparerPlans() : st.fond.type === 'nature' ? await preparerFond(st.fond) : fond; }
    try { res = await essayer(n ? { ...reglage, prudent: true, logiciel: n === 1 } : reglage, fond); break; }
    catch (e) { console.warn(e); ennui = e; if (!cale(e) || n === 2) { if (cale(e)) throw new Error(`${e.message} (${e.name}, après 3 essais). Ferme les autres applis et réessaie, ou envoie-moi une capture de ce message.`); throw e; } barre(0.05); dire(n ? 'Toujours bloqué : nouvel essai en 720p…' : 'Ton appareil a eu du mal : nouvel essai, une vidéo à la fois…'); await attendre(1200); }
  }
  const { blob, duree, mesures, jeter } = res; if (ennui) mesures.reprise = `${ennui.name} : ${ennui.message}`;
  window.__mesures = mesures; const mis = (performance.now() - depart) / 1000;
  garder('vitesse', { ...relire('vitesse', {}), [reglage.qualite]: +(mis / duree).toFixed(3) }); // sert à annoncer la durée d'une série
  const qui = importe ? st.nomImport.trim() || 'ma-recitation' : recitateur().nom;
  const nom = `${S().nom} ${st.partie ? `partie ${st.partie[0]} ` : ''}${st.de}-${st.a} ${qui} ${st.format.replace(':', 'x')}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-').toLowerCase() + '.mp4';
  return { fichier: new File([blob], nom, { type: 'video/mp4' }), blob, duree, mesures, jeter, mis, reglage, doute, couverture: st.avert ? Math.round((st.avertDuree + 1.5) * 1000) : null };
}
const legendeDe = () => ecrireLegende({ langue: langueVideo(), sourate: S(), de: st.de, a: st.a, partie: st.partie, voix: importe ? '' : st.recitateur, nomVoix: importe ? st.nomImport.trim() : recitateur()[arabe(langueVideo()) ? 'arabe' : 'nom'].split(',')[0], trad: st.trad, message: messageVu(), plus: $('l-plus').value });
const titreYoutube = (legende) => { const voix = importe ? st.nomImport.trim() : recitateur()[arabe(langueVideo()) ? 'arabe' : 'nom'].split(',')[0], t = legende.split('\n')[0]; return voix && t.length + voix.length < 97 ? `${t} | ${voix}` : t; };
async function creer(idees = false) {
  arreter(); venuDesIdees = idees; placement.quitter(false); vite = false; $('c-vite').hidden = true;
  $('c-fermer').textContent = idees ? 'Une autre idée' : 'Revenir au studio'; $('c-fermer2').textContent = idees ? 'Revenir aux idées' : 'Revenir au studio';
  $('d-creation').open || $('d-creation').showModal(); animerFond();
  etape('encours'); $('c-titre').textContent = 'Création de la vidéo'; $('c-barre').value = 0;
  controle = new AbortController(); const { signal } = controle, img = $('c-image'), x = img.getContext('2d');
  let veille = null;
  try { veille = await navigator.wakeLock?.request('screen'); } catch { /* facultatif */ }
  try {
    const v = await fabriquerVideo({ signal, dire: (t) => { $('c-etat').textContent = t; }, barre: (p) => { $('c-barre').value = p; }, longue: confirmerLongue, progres: proposerVite,
      image: (c, w, h) => { if (img.width !== w || img.height !== h) { img.width = w; img.height = h; } x.drawImage(c, 0, 0, w, h); } });
    const { fichier, blob, duree, mesures, jeter, mis, reglage, doute, couverture } = v, [W, H] = dims();
    resultat = { genre: genreFond(montage() ? { type: 'montage' } : st.fond), url: URL.createObjectURL(blob), fichier, duree, jeter, doute, couverture, droits: droitsDe(importe ? '' : st.recitateur, langueVideo()), court: duree <= 180 && H >= W };
    $('c-titre').textContent = 'Ta vidéo est prête'; $('c-video').src = resultat.url;
    Object.assign($('c-telecharger'), { href: resultat.url, download: fichier.name });
    $('c-infos').textContent = `${reglage.w} × ${reglage.h}, ${mots(duree)}, ${blob.size >= 1e9 ? go(blob.size) : `${(blob.size / 1e6).toFixed(1).replace('.', ',')} Mo`}. Créée en ${mots(mis)}.${reglage.qualite < st.qualite ? ` Ton appareil ne gère pas le ${st.qualite}p, la vidéo est en ${reglage.qualite}p.` : ''}${[...sansMots].some(Boolean) ? ` Mot récité pas affiché, trop douteux : ${liste([...sansMots].filter(Boolean))}.` : ''}`;
    const fi = $('c-fiable'); fi.hidden = !!importe; fi.dataset.genre = doute ? 'doute' : 'ok'; fi.firstElementChild.textContent = importe ? '' : doute || direVersets().texte;
    // Si c'était long, on dit où le temps est passé : c'est ce qui permet de l'améliorer.
    $('c-detail').hidden = mis < 45 && !mesures.reprise; $('c-detail').textContent = `${mesures.reprise ? `Il a fallu recommencer (${mesures.reprise}). ` : ''}Temps passé : son ${mots(mesures.son / 1000)}, lecture du fond ${mots(mesures.fond / 1000)}, dessin ${mots(mesures.dessin / 1000)}, encodage ${mots(mesures.encodage / 1000)}.`;
    $('c-partager').hidden = !navigator.canShare?.({ files: [resultat.fichier] });
    if (st.montreMessage && st.message.trim()) garder('messages', [st.message.trim(), ...relire('messages', []).filter((m) => m !== st.message.trim())].slice(0, 4));
    $('c-fermer').before(document.querySelector('.legende')); nouvelleLegende(); resultat.titre = titreYoutube($('l-texte').value); etape('fini'); if (!importe) { faites.add(cleDe(st)); garder('faites', [...faites]); }
  } catch (e) {
    if (signal.aborted) { if (!vite) $('d-creation').close(); } else {
      console.error(e); $('c-titre').textContent = 'La vidéo n’a pas pu être créée';
      $('c-cause').textContent = /memory|allocation/i.test(e.message) ? 'Mémoire insuffisante. Choisis moins de versets ou la qualité 720p.' : `${e.message || e}`; etape('rate');
    }
  } finally { controle = null; veille?.release().catch(() => {}); }
  if (vite) creer(idees);
}
// Quand c'est long, on propose de passer en 720p, avec le temps qu'on y gagne.
function proposerVite(reste, qualite) {
  const b = $('c-vite'); if (!b.hidden || qualite <= 720 || !(reste > 30)) return;
  b.textContent = `Aller plus vite : environ ${mots(reste * 0.5)} en 720p`; b.hidden = false;
  b.onclick = () => { if (!controle) return; vite = true; st.qualite = 720; sauver(); controle.abort(new DOMException('Plus vite', 'AbortError')); };
}
$('b-creer').onclick = async () => {
  const c = await coupure().catch(() => null);
  if (!c) { creer(); return; }
  arreter(); $('o-texte').textContent = c.texte; $('o-completer').textContent = `Compléter : versets ${c.de} à ${c.a}`; $('d-coupe').showModal();
  $('o-completer').onclick = async () => { $('d-coupe').close(); await completer(c); creer(); };
};
$('o-fermer').onclick = () => $('d-coupe').close();
$('c-retenter').onclick = () => creer(venuDesIdees);
$('c-annuler').onclick = $('v-annuler').onclick = () => controle?.abort(new DOMException('Annulé', 'AbortError'));
const fermer = () => { $('c-video').pause(); $('d-creation').close(); };
$('c-fermer').onclick = () => { fermer(); if (venuDesIdees) suivante(); }; $('c-fermer2').onclick = fermer;
$('d-creation').addEventListener('cancel', (e) => { if (controle) e.preventDefault(); });
$('d-creation').addEventListener('close', () => { $('c-video').pause(); if (hote) majFond(); salir(); reveiller(); });
// ───────── Légende ─────────
$('l-plus').value = relire('legende-plus', '');
function compterTags(info = '') {
  const n = tagsDe($('l-texte').value).length, trop = n > MAX_TAGS;
  $('l-note').textContent = info || (trop ? `${n} hashtags : TikTok n’en accepte que ${MAX_TAGS}, enlèves-en ${n - MAX_TAGS}.` : `${n} hashtag${n > 1 ? 's' : ''} sur ${MAX_TAGS} possibles sur TikTok.`); $('l-note').classList.toggle('erreur', trop && !info);
}
function nouvelleLegende() {
  $('l-texte').value = legendeDe();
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
const publication = preparerPublication({ video: () => resultat, legende: $('l-texte'), noterFond, copier: () => copierLegende(), mots, synchro: () => synchro, voirProgramme: () => { $('d-creation').close(); if (location.hash === '#/programme') programme.ouvrir(); else location.hash = '#/programme'; } });
$('c-tiktok').onclick = () => { $('c-video').pause(); publication.ouvrir(); };
window.addEventListener('beforeunload', (e) => { if (controle || publication.occupe() || programme.occupe()) e.preventDefault(); });
menage(); // vidéos longues laissées par une page fermée en cours de route

// ───────── Bibliothèque ─────────
async function ouvrir(s, de, a) {
  try { [de, a] = passageEntier(await chargerTextes(s), de, a); } catch (e) { montrerErreur(e.message); return; }
  importe = null; Object.assign(st, { sourate: s, de, a }); onglet = 'versets'; location.hash = '#/studio';
}
let volet = 'idees';
const placeIdee = (x) => { const s = sourates[x.sourate - 1]; return `${s.nom}, ${x.de === x.a ? `verset ${x.de}` : `${x.de} à ${x.a}`}${faites.has(x.cle) ? ', déjà créée' : ''}`; };
const ligneIdee = (x) => { const d = id.durees.get(x.cle); return el('li', {}, el('button', { type: 'button', onclick: () => choisirIdee(x) }, el('span', {}, el('b', { textContent: x.titre }), el('small', { textContent: placeIdee(x) })), el('small', { textContent: d ? mots(d) : '' }))); };
// Sans recherche : les thèmes en images, ou les 114 sourates. Avec une recherche : les idées et les sourates qui correspondent, ensemble.
function lister() {
  const q = $('recherche').value.trim(), nb = /^\d+$/.test(q) ? +q : 0;
  const idees = !q ? [] : IDEES.filter((x) => (nb ? x.sourate === nb : true)), nomTheme = (x) => { const t = THEMES.find((y) => y.id === x.theme).nom; return `${t} ${traduit(t)}`; };
  const vuesIdees = nb || !q ? idees : chercher(idees, q, (x) => [traduit(x.titre), x.titre, nomTheme(x), sourates[x.sourate - 1].nom]);
  const vus = nb ? sourates.filter((s) => s.n === nb) : q || volet === 'sourates' ? chercher(sourates, q, (s) => [s.nom, s.sens, s.sensEn, s.arabe]) : [];
  $('sourates').replaceChildren(...vus.map((s) => {
    const b = el('button', { type: 'button', onclick: () => ouvrir(s.n, 1, Math.min(s.total, s.total <= 12 ? s.total : 5)) },
      el('span', { className: 'n', textContent: s.n }), el('span', {}, el('b', { textContent: s.nom }), el('small', { textContent: langue === 'ar' ? `${s.total} versets` : `${s.sens}, ${s.total} versets` })), el('span', { className: 'ar', lang: 'ar', dir: 'rtl', textContent: s.arabe }));
    return el('li', {}, b);
  }));
  $('b-idees').replaceChildren(...vuesIdees.slice(0, 12).map(ligneIdee));
  $('tuiles').hidden = $('b-total').hidden = !!q || volet !== 'idees'; $('b-volets').hidden = !!q; $('b-t-idees').hidden = !vuesIdees.length; $('b-t-sourates').hidden = !q || !vus.length;
  for (const b of $('b-volets').children) b.ariaPressed = String(b.dataset.volet === volet);
  $('vide').hidden = !q || !!vus.length || !!vuesIdees.length;
}
function montrerTuiles() {
  $('b-total').textContent = `${IDEES.length} idées au total, dont ${NOUVELLES} nouvelles`;
  $('tuiles').replaceChildren(...[{ id: 'neuf', nom: 'Nouveaux passages', fonds: ['aurore'] }, ...THEMES].map((t) => { const n = t.id === 'neuf' ? NOUVELLES : IDEES.filter((x) => x.theme === t.id).length; return el('li', {}, el('button', { type: 'button', onclick: () => { id.theme = t.id; id.plage = ''; id.apres = id.avant = null; ouvrirListe(); } }, el('img', { src: vignetteDe(fondDe({ ramadan: 'lustres', invocations: 'mosquee-cour', recits: 'grandes-dunes' }[t.id] ?? t.fonds[0])), alt: '', loading: 'lazy' }), el('span', {}, el('b', { textContent: t.nom }), el('small', { textContent: `${n} idées` })))); }));
}
for (const b of $('b-volets').children) b.onclick = () => { if (b.dataset.volet === 'voix') { location.hash = '#/import'; return; } volet = b.dataset.volet; lister(); };
$('recherche').oninput = lister;
// ───────── Idées de vidéos : passage, voix et fond choisis tout seuls ─────────
const cleDe = (x) => `${x.sourate}:${x.de}-${x.a}`, auHasard = (l) => l[Math.floor(Math.random() * l.length)];
const faites = new Set(relire('faites', [])); // vidéos déjà créées
const ATTITREES = ['qatami', 'dossari', 'maher', 'afasy', 'sobhi', 'luhaidan', 'kurdi', 'juhany', 'baleela', 'ghamidi', 'jalil'];
const PLAGES = [['', 'Toutes durées', 0, 1e9], ['s', 'Moins d’1 min', 0, 60], ['a', 'Moins de 30 s', 0, 30], ['b', '30 s à 1 min', 30, 60], ['c', '1 à 2 min', 60, 120], ['d', 'Plus de 2 min', 120, 1e9]];
const id = { theme: '', plage: '', prop: null, vues: [], histo: [], rang: -1, durees: new Map(), jeton: 0, avant: null, apres: null }; // avant, apres : idées déjà tirées, montrées de chaque côté de la carte
const dansPlage = (d, plage = id.plage) => { const [, , min, max] = PLAGES.find(([k]) => k === plage), s = Math.round(d); return s >= min && s < max; };
const tient = (d) => (id.plage && id.plage !== 's' ? dansPlage(d) : d + dureeAvert() <= (id.plage ? 59 : limiteCourte()));
const choisies = (plage = id.plage) => IDEES.filter((x) => (!id.theme || (id.theme === 'neuf' ? x.neuf : x.theme === id.theme)) && dansPlage(id.durees.get(x.cle) ?? 0, plage));
const sure = (v, x) => !etatPassage(v, x.sourate, x.de, x.a, sourates[x.sourate - 1].total).flous.length; // voix sans verset douteux sur ce passage
const voixPour = (x) => { const s = x.sourate, ok = (l) => l.filter((v) => !RECITATEURS.find((r) => r.id === v)?.sauf.includes(s) && sure(v, x)); const f = ok([...favoris]); const g = f.length ? f : ok([...new Set([maVoix().id, ...ATTITREES])]); return g.length ? g : [refDe(s)]; };
const maVoix = () => RECITATEURS.find((r) => r.id === (brouillon?.reglages.recitateur ?? st.recitateur)); // la voix du projet, pas celle de l'idée affichée
const autre = (l, sauf) => auHasard(l.length > 1 ? l.filter((x) => x !== sauf) : l);
const fondDe = (nom) => ({ type: PHOTOS.some((x) => x.id === nom) ? 'photo' : 'nature', id: nom });

async function tirer(idee = null) {
  if (!idee) {
    let l = choisies(); if (!l.length) l = IDEES; if (!id.theme && !enRamadan()) { const c = l.filter((x) => x.theme !== 'ramadan'); if (c.length) l = c; } if (!id.plage) { const c = l.filter((x) => tient(id.durees.get(x.cle) ?? 0)); if (c.length) l = c; } // d'office : ce qui passe aussi en Short
    const neuves = l.filter((x) => !id.vues.includes(x.cle)), jamais = neuves.filter((x) => !faites.has(x.cle));
    if (!neuves.length) id.vues = [];
    idee = auHasard(jamais.length ? jamais : neuves.length ? neuves : l);
  }
  id.vues.push(idee.cle);
  let voix = auHasard(voixPour(idee));
  if ((id.plage || limiteCourte() < Infinity) && tient(id.durees.get(idee.cle))) { // la durée dépend de la voix : on en cherche une qui respecte la durée choisie
    const l = [...voixPour(idee)].sort(() => Math.random() - 0.5).slice(0, 6); voix = refDe(idee.sourate); for (const v of l.slice(0, 2)) chargerVoix(v).catch(() => {});
    for (const v of l) { const d = await chargerVoix(v).catch(() => null); if (d?.s[idee.sourate] && tient(dureeDe(d.s[idee.sourate], idee))) { voix = v; break; } }
  }
  return { idee, recitateur: voix, fond: fondDe(auHasard(idee.fonds)) };
}
const retenirIdee = (p) => { id.prop = p; id.histo = [...id.histo.slice(0, id.rang + 1), p].slice(-30); id.rang = id.histo.length - 1; };
async function proposer(idee = null) {
  const jt = ++id.jeton, p = await tirer(idee); if (jt !== id.jeton) return;
  retenirIdee(p); await montrerIdee(jt);
}
// Depuis l'accueil ou depuis « Choisir ».
async function choisirIdee(x) { $('d-idees').close(); if (!$('v-idees').hidden) { await proposer(x); return; } try { const jt = ++id.jeton, p = await tirer(x); if (jt !== id.jeton) return; retenirIdee(p); location.hash = '#/'; } catch (e) { montrerErreur(e.message); } }
async function montrerVoisines() {
  const jt = id.jeton;
  for (const [cle, cote] of [['apres', 1], ['avant', -1]]) {
    const deja = id.histo[id.rang + cote]; if (!deja && !id[cle]) { const p = await tirer(); if (jt !== id.jeton) return; id[cle] = p; }
    const p = deja ?? id[cle]; carrousel.voisine(cote, vignetteDe(p.fond)); chargerImage(vignetteDe(p.fond)).catch(() => {}); chargerTextes(p.idee.sourate, st.trad).catch(() => {}); // prêts avant qu'on glisse
  }
}
// Fond clair : on l'assombrit juste assez pour que le texte blanc reste lisible.
function voilePour(img) {
  const c = el('canvas', { width: 24, height: 24 }), x = c.getContext('2d', { willReadFrequently: true }); couvrir(x, img, img.width, img.height, 24, 24);
  const d = x.getImageData(2, 5, 20, 14).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += 0.21 * d[i] + 0.72 * d[i + 1] + 0.07 * d[i + 2];
  return Math.round(Math.max(20, Math.min(65, 100 * (1 - 72 / (s / (d.length / 4))))) / 5) * 5;
}
const refIdee = ({ idee }) => { const s = sourates[idee.sourate - 1]; return idee.de === 1 && idee.a === s.total ? `Sourate ${s.nom}, en entier` : `${s.nom}, ${idee.de === idee.a ? `verset ${idee.de}` : `versets ${idee.de} à ${idee.a}`}`; };
function ecrireFiche(p) {
  const r = RECITATEURS.find((x) => x.id === p.recitateur); $('g-titre').textContent = p.idee.titre; $('g-ref').textContent = refIdee(p); $('g-num').textContent = p.idee.sourate; $('g-voix').textContent = r.nom; direSemblable(p); return r;
}
async function montrerIdee(jt = ++id.jeton) {
  const p = id.prop, r = ecrireFiche(p); placerCadre();
  try {
    const img = await chargerImage(vignetteDe(p.fond)); if (jt !== id.jeton) return;
    p.voile = voilePour(img);
    brouillon ||= { importe, reglages: Object.fromEntries(['sourate', 'de', 'a', 'recitateur', 'fond', 'voile'].map((k) => [k, st[k]])) };
    importe = null; Object.assign(st, reglagesIdee(p)); await appliquer('texte'); if (jt !== id.jeton) return;
    document.body.classList.add('pret'); direDuree(p, r).then(() => (jt === id.jeton ? montrerVoisines() : null)).catch((e) => { if (jt === id.jeton) montrerErreur(e.message); }); // sans retenir l'affichage
  } catch (e) { if (jt === id.jeton) montrerErreur(e.message); }
}
async function direDuree(p, r) { const v = await chargerVoix(r.id); if (p !== id.prop) return; const d = dureeDe(v.s[p.idee.sourate], p.idee) + dureeAvert(); $('g-ref').textContent = `${refIdee(p)}, ${mots(d)}${tropLong(d)}`; direSemblable(p, d); }
// Vidéo semblable : dit de quelle vidéo elle part, ce qui est pareil et ce qui change. Suit « Autre voix ».
function direSemblable(p, d) {
  const s = p.source, boite = $('g-dit'); boite.hidden = !s; if (!s) { boite.replaceChildren(); return; }
  if (d) s.d = d; else d = s.d;
  const l = [], point = (pareil, t) => l.push(el('li', { className: pareil ? 'pareil' : 'autre', textContent: t }));
  if (s.voix) point(s.voix === p.recitateur, s.voix === p.recitateur ? (s.titre ? 'Même récitateur' : 'Ton meilleur récitateur') : 'Autre récitateur');
  if (s.theme) point(s.theme === p.idee.theme, `${s.theme === p.idee.theme ? (s.titre ? 'Même thème' : 'Ton meilleur thème') : 'Autre thème'} : ${traduit(THEMES.find((t) => t.id === p.idee.theme)?.nom ?? '')}`);
  if (s.duree && d) point(Math.abs(d - s.duree) <= Math.max(8, s.duree * 0.25), !s.titre ? `Durée : ${Math.round(d)} s` : Math.round(d) === Math.round(s.duree) ? `Même durée : ${Math.round(d)} s` : `${Math.round(d)} s au lieu de ${Math.round(s.duree)} s`);
  if (s.fond) { const g = genreFond(p.fond); point(g === s.fond, `${g === s.fond ? (s.titre ? 'Même genre de fond' : 'Ton meilleur genre de fond') : 'Autre genre de fond'} : ${traduit(nomFond(g))}`); }
  point(false, 'Nouveau passage');
  const nb = Math.round(s.vues ?? 0);
  boite.replaceChildren(s.titre ? el('p', {}, 'Semblable à ', el('b', { textContent: s.titre, translate: false })) : el('p', { textContent: 'D’après ce qui marche le mieux chez toi' }), ...(s.titre ? [el('p', { textContent: `${nb.toLocaleString('fr-FR')} vue${nb > 1 ? 's' : ''}${typeof s.note === 'number' ? `, note ${s.note} sur 100` : ''}` })] : []), el('ul', {}, ...l), ...(s.dit && s.avec === p.recitateur ? [el('p', { textContent: s.dit })] : []));
}
const reglagesIdee = (p) => ({ sourate: p.idee.sourate, de: p.idee.de, a: p.idee.a, recitateur: p.recitateur, fond: { ...p.fond }, voile: p.voile ?? st.voile });
// Quitter les idées remet le projet en cours comme il était.
function rangerBrouillon() { if (!brouillon) return; arreter(); id.jeton++; Object.assign(st, brouillon.reglages); importe = brouillon.importe; brouillon = null; }
const refDe = (s) => (maVoix().sauf.includes(s) ? 'maher' : maVoix().id); // voix qui sert à estimer les durées
const prendreIdee = () => { arreter(); importe = null; PANNEAUX.sousFond = null; Object.assign(st, reglagesIdee(id.prop)); brouillon = null; const m = montage(); if (m) { m.actif = false; garderMontages(); } // l'idée garde son propre fond ; le montage se reprend dans Fond
  $('n-projet').hidden = false; sauver(); };

// Passer d'une idée à l'autre : les cartes glissent (js/carrousel.js) et le titre suit.
function animerFiche(sens) {
  if (calme.matches) return; const f = document.querySelector('.sujet'), t = { duration: 340, easing: 'cubic-bezier(.2,.9,.25,1)' };
  f.lastElementChild.animate([{ transform: `translateX(${sens * 36}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], t);
  f.firstElementChild.firstElementChild.animate([{ transform: `rotate(${sens * -90}deg)` }, { transform: 'none' }], { ...t, duration: 620 });
}
carrousel = creerCarrousel({
  etal: document.querySelector('.etal'), carte: document.querySelector('.carte'), avant: $('g-avant'), apres: $('g-autre'), calme, toucher: () => lirePause(),
  peut: (sens) => !!id.prop && (sens > 0 || id.rang > 0 || !!id.avant),
  avancer(sens) {
    const ancienne = vignetteDe(id.prop.fond); let pret = true; arreter(); id.jeton++;
    if (sens < 0) { if (id.rang > 0) id.prop = id.histo[--id.rang]; else { id.prop = id.avant; id.avant = null; id.histo.unshift(id.prop); } }
    else if (id.rang < id.histo.length - 1) id.prop = id.histo[++id.rang]; else if (id.apres) { const p = id.apres; id.apres = null; retenirIdee(p); } else pret = false;
    if (pret) { ecrireFiche(id.prop); animerFiche(sens); chargerImage(vignetteDe(id.prop.fond)).catch(() => {}); }
    return { ancienne, montrer: () => (pret ? montrerIdee() : proposer()) };
  },
});
const suivante = () => carrousel.passer(1);
$('g-ecouter').onclick = lirePause;
$('g-creer').onclick = () => { prendreIdee(); creer(true); };
$('g-modifier').onclick = () => { prendreIdee(); onglet = 'versets'; location.hash = '#/studio'; };
$('g-b-voix').onclick = async () => {
  const p = id.prop, suite = enLecture() || ap.etat === 'charge', l = voixPour(p.idee);
  p.recitateur = autre(l.length > 1 ? l : ATTITREES.filter((v) => !RECITATEURS.find((r) => r.id === v).sauf.includes(p.idee.sourate)), p.recitateur);
  const r = RECITATEURS.find((x) => x.id === p.recitateur), i = ap.i; st.recitateur = r.id; $('g-voix').textContent = r.nom;
  if (suite) debloquer(); arreter(); await appliquer(); if (suite && p === id.prop) jouer(i); else montrer(premier());
  direDuree(p, r).catch((e) => montrerErreur(e.message));
};
$('g-b-fond').onclick = async () => {
  const p = id.prop, tous = [...new Set([...p.idee.fonds, ...THEMES.find((t) => t.id === p.idee.theme).fonds])];
  p.fond = fondDe(autre(tous, p.fond.id)); direSemblable(p);
  try { p.voile = voilePour(await chargerImage(vignetteDe(p.fond))); if (p !== id.prop) return; Object.assign(st, { fond: { ...p.fond }, voile: p.voile }); await appliquer(); } // le son continue
  catch (e) { montrerErreur(e.message); }
};
const ouvrirListe = () => { listerIdees(); $('d-idees').showModal(); };
$('g-filtrer').onclick = ouvrirListe;
function listerIdees() {
  const refaire = () => { listerIdees(); id.apres = id.avant = null; if ($('v-idees').hidden) id.prop = null; else proposer(); };
  const filtre = (k) => () => { id.theme = k; if (!choisies().length) id.plage = ''; refaire(); }, r = $('g-themes'), cote = r.scrollLeft;
  r.replaceChildren(bouton('Tout', !id.theme, filtre('')), bouton('Nouveaux passages', id.theme === 'neuf', filtre('neuf')), ...THEMES.map((t) => bouton(t.nom, id.theme === t.id, filtre(t.id)))); r.scrollLeft = cote;
  const q = $('g-durees'), cote2 = q.scrollLeft;
  q.replaceChildren(...PLAGES.map(([k, nom]) => { const n = choisies(k).length, b = bouton(k ? `${nom} (${n})` : nom, id.plage === k, () => { id.plage = k; refaire(); }); b.disabled = !n; return b; })); q.scrollLeft = cote2;
  const l = choisies(); $('g-nombre').textContent = `${l.length} idée${l.length > 1 ? 's' : ''}, durées avec la voix de ${maVoix().nom.split(',')[0]}`;
  const filtree = [id.theme === 'neuf' ? 'Nouveaux passages' : THEMES.find((t) => t.id === id.theme)?.nom, id.plage && PLAGES.find(([k]) => k === id.plage)[1]].filter(Boolean).join(', '); $('g-filtrer').lastElementChild.textContent = filtree; $('g-filtrer').toggleAttribute('data-actif', !!filtree);
  $('g-liste').replaceChildren(...l.map(ligneIdee));
}
async function chargerDurees() {
  if (id.durees.size) return; await chargerFiches();
  try { for (const x of IDEES) { const d = (await chargerVoix(refDe(x.sourate))).s[x.sourate]; if (d) id.durees.set(x.cle, dureeDe(d, x)); } } catch (e) { montrerErreur(e.message); }
}
async function ouvrirIdees() { await chargerDurees(); if (id.prop) await montrerIdee(); else await proposer(); }

// ───────── Programme et séries ─────────
const melanger = (l) => l.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
const programme = preparerProgramme({
  relire, garder, mots, configurer: (...x) => publication.configurer(...x), sourates: () => sourates, maVoix: () => maVoix().id, qualite: () => st.qualite, vitesse: (q) => relire('vitesse', {})[q],
  textes: (n) => chargerTextes(n, st.trad), traduction: (t) => t[st.trad === 'aucune' ? defaut.tradGardee : st.trad], voix: (s) => RECITATEURS.filter((r) => !r.sauf.includes(s)).map((r) => [r.id, r.nom]),
  async minutage(voix, s) {
    const d = (await chargerVoix(voix)).s[s]; if (!d) throw new Error('Cette voix n’a pas d’enregistrement fiable pour cette sourate. Choisis-en une autre.');
    return { debuts: d.v.map((x) => x / 1000), fin: d.f / 1000, ouverture: !st.basmala || s === 1 || s === 9 ? 0 : d.b >= 0 ? (d.v[0] - d.b) / 1000 : 4 };
  },
  // Fonds variés, sans animaux, chacun servant une fois avant de revenir.
  fonds: (n) => { const l = melanger([...FONDS.map((x) => ['nature', x]), ...PHOTOS.map((x) => ['photo', x])].filter(([, x]) => x.genre !== 'animaux').map(([type, x]) => ({ type, id: x.id }))); return Array.from({ length: n }, (_, i) => ({ ...l[i % l.length] })); },
  fondFixe: () => (fourni(st.fond) ? { type: st.fond.type, id: st.fond.id, couleur: st.fond.couleur } : null),
  faite: (x) => faites.has(cleDe(x)), marquerFaite: (x) => { faites.add(cleDe(x)); garder('faites', [...faites]); noterFond(x.post, genreFond(x.fond)); },
  // n idées jamais créées, de thèmes différents, de 20 s à 3 min.
  // max : durée à ne jamais dépasser, écran d'avertissement compris (Short YouTube). Il peut alors y en avoir moins que demandé.
  // plan : combien de passages « vendredi », « ramadan » et ordinaires ('').
  async idees(plan, sauf = [], max = Infinity, special = true) {
    const res = []; for (const [t, n] of Object.entries(plan)) if (n > 0) res.push(...await this._idees(t, n, [...sauf, ...res.map((x) => x.cle)], max, special)); return res;
  },
  async _idees(theme, n, sauf, max, special) {
    const bon = (x) => (theme ? x.theme === theme : special ? !['vendredi', 'ramadan'].includes(x.theme) : x.theme !== 'ramadan' || enRamadan());
    const res = [], neuves = melanger(IDEES.filter((x) => bon(x) && !sauf.includes(x.cle))).sort((a, b) => faites.has(a.cle) - faites.has(b.cle));
    for (const [passe, plafond] of max < Infinity ? [[1, max], [2, max]] : [[1, Infinity], [2, Infinity]]) for (const x of neuves) {
      if (res.length >= n) break; if (res.some((y) => y.cle === x.cle || (passe === 1 && y.theme === x.theme))) continue;
      let v = null, duree = 0; for (const y of melanger(voixPour(x)).slice(0, plafond < Infinity ? 6 : 1)) { const d = (await chargerVoix(y)).s[x.sourate], z = d ? dureeDe(d, x) : 0; if (z >= 20 && z <= 175 && z + dureeAvert() <= plafond) { v = y; duree = z; break; } } if (!v) continue;
      res.push({ cle: x.cle, theme: x.theme, titre: x.titre, sourate: x.sourate, de: x.de, a: x.a, recitateur: v, fond: fondDe(auHasard(x.fonds)), duree, faite: faites.has(x.cle) });
    }
    return res;
  },
  // Le style du moment, en vertical (TikTok et YouTube Shorts).
  style(rapide) { const { sourate, de, a, recitateur: q, fond, voile, partie, ...x } = st; return { ...x, voileFixe: voile, format: '9:16', qualite: rapide ? 720 : st.qualite }; },
  async fabriquer(x, reglages, outils) {
    brouillon ||= { importe, reglages: { ...st } }; importe = null; arreter();
    const fond = { ...x.fond }, voile = fond.type === 'uni' ? reglages.voileFixe : voilePour(await chargerImage(vignetteDe(fond)));
    Object.assign(st, reglages, { sourate: x.sourate, de: x.de, a: x.a, recitateur: x.recitateur, partie: x.partie, fond, voile });
    const v = await fabriquerVideo(outils), legende = legendeDe(); return { fichier: v.fichier, jeter: v.jeter, legende, titre: titreYoutube(legende), droits: droitsDe(importe ? '' : st.recitateur, langueVideo()), doute: v.doute, couverture: v.couverture, duree: v.duree };
  },
  ranger: () => rangerBrouillon(),
  avert: (oui) => { if (oui !== undefined) { st.avert = oui; sauver(); } return dureeAvert(); }, // secondes ajoutées au début de chaque vidéo
});

const soucisTiktok = recevoir(); // retour de la connexion TikTok
// Une vidéo semblable à une vidéo publiée : passage jamais fait, même thème, même durée, même voix si possible.
// Genre de fond de chaque publication, pour comparer les fonds dans Statistiques : [identifiant, genre], les plus récentes à la fin.
const genreFond = (f) => (['uni', 'montage'].includes(f?.type) ? f.type : [...FONDS, ...PHOTOS].find((x) => x.id === f?.id && ['nature', 'photo'].includes(f.type))?.genre ?? (f?.type ? 'perso' : null));
const nomFond = (g) => (g === 'uni' ? 'Couleur unie' : g === 'montage' ? 'Montage' : g === 'perso' ? 'Autres fonds' : AMBIANCES.find(([k]) => k === g)?.[1] ?? g);
function noterFond(post, genre) { if (!post || !genre) return; const l = relire('fonds', []); if (l.some(([k]) => k === post)) return; garder('fonds', [...l, [post, genre]].slice(-800)); }
async function semblable({ theme, voix, duree, fond, titre, vues, note, deja = [] }) {
  await chargerFiches();
  const pris = new Set(deja), libres = IDEES.filter((x) => !faites.has(x.cle) && !pris.has(`${x.sourate}:${x.de}-${x.a}`)), but = duree || 40, max = limiteCourte();
  const chercher = async (l, v) => { const d = await chargerVoix(v).catch(() => null); return !d ? [] : l.filter((x) => d.s[x.sourate] && !RECITATEURS.find((r) => r.id === v)?.sauf.includes(x.sourate) && sure(v, x)).map((x) => ({ x, v, d: dureeDe(d.s[x.sourate], x) + dureeAvert() })).filter((c) => (duree > max || c.d <= max) && Math.abs(c.d - but) <= Math.max(8, but * 0.25)); };
  const memes = theme ? libres.filter((x) => x.theme === theme) : libres, autres = melanger(ATTITREES.filter((v) => v !== voix)).slice(0, 4);
  let l = voix ? await chercher(memes, voix) : [], dit = '';
  if (!l.length) { l = (await Promise.all(autres.map((v) => chercher(memes, v)))).flat(); if (l.length && voix) dit = 'Avec une autre voix : aucun passage de cette durée ne reste avec la même.'; }
  if (!l.length && theme) { l = voix ? await chercher(libres, voix) : (await Promise.all(autres.map((v) => chercher(libres, v)))).flat(); dit = 'Dans un autre thème : tu as déjà fait tous ceux de cette durée.'; }
  if (!l.length) throw new Error('Aucun passage semblable ne reste. Choisis-en un dans Idées.');
  const c = auHasard(l.sort((a, b) => Math.abs(a.d - but) - Math.abs(b.d - but)).slice(0, 5));
  const memesFonds = fond ? c.x.fonds.filter((n) => genreFond(fondDe(n)) === fond) : [];
  id.prop = { idee: c.x, recitateur: c.v, fond: fondDe(auHasard(memesFonds.length ? memesFonds : c.x.fonds)), source: { theme, voix, duree, fond, titre, vues, note, dit, avec: c.v } }; id.vues.push(c.x.cle); id.histo = [...id.histo.slice(0, id.rang + 1), id.prop].slice(-30); id.rang = id.histo.length - 1;
  location.hash = '#/';
}
const stats = preparerStats({ mots, configurer: (...x) => publication.configurer(...x), sourates: () => sourates, retourTiktok: () => soucisTiktok, nomTheme: (k) => THEMES.find((t) => t.id === k)?.nom ?? k, nomFond, semblable,
  // Les vidéos d'une série encore en cours ont gardé leur fond : on le note aussi.
  fondsPublies() { for (const x of relire('file', null)?.items ?? []) if (x.etat === 'fait') noterFond(x.post, genreFond(x.fond)); return new Map(relire('fonds', [])); },
  async duree({ sourate, de, a, voix }) { if (!sourate || !voix) return null; const d = (await chargerVoix(voix)).s[sourate]; return d ? dureeDe(d, { sourate, de, a }) : null; } });

// ───────── Réglages ─────────
const COULEURS_APPLI = [['bleu', 'Bleu et or', '#0c1833'], ['clair', 'Vert clair', '#f3f6f4'], ['nuit', 'Nuit', '#0e1613']], themeDe = (t) => (COULEURS_APPLI.some(([k]) => k === t) ? t : 'bleu');
function poserTheme(t) {
  t = themeDe(t); document.documentElement.dataset.theme = t; document.querySelector('meta[name=theme-color]').content = COULEURS_APPLI.find(([k]) => k === t)[2];
  for (const b of $('r-themes').children) b.ariaPressed = String(b.dataset.theme === t);
}
$('r-themes').append(...COULEURS_APPLI.map(([k, nom]) => { const b = el('button', { type: 'button', onclick: () => { garder('theme', k); if (document.startViewTransition && !calme.matches) document.startViewTransition(() => poserTheme(k)); else poserTheme(k); } }, el('i', { ariaHidden: 'true' }, el('u'), el('s'), el('s')), el('span', { textContent: nom })); b.dataset.theme = k; return b; }));
poserTheme(relire('theme', 'bleu'));
function direComptes() { $('r-e-comptes').textContent = relire('tiktok', {}).cle ? 'Reliés pour publier et programmer' : 'À relier pour publier et programmer'; }
$('r-comptes').onclick = () => publication.gerer(direComptes);
// Chiffres en direct : on branche dans Résultats, on débranche ici en recopiant une phrase, pour ne pas le faire par erreur.
const DIRECTS = [['youtube', 'YouTube', 'débrancher youtube'], ['tiktok', 'TikTok', 'débrancher tiktok']], simple = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
function direDirects() {
  for (const [k, nom] of DIRECTS) { const b = $(`r-${k}`), oui = stats.estBranche(k); b.querySelector('small').textContent = oui ? 'Branché. Touche pour débrancher.' : 'Pas branché. Touche pour brancher.'; b.onclick = () => { if (oui) demanderCoupure(k, nom); else { stats.formulaire(k); location.hash = '#/stats'; setTimeout(() => document.querySelector('.cle-yt input')?.scrollIntoView({ block: 'center' }), 2500); } }; }
}
function demanderCoupure(k, nom) {
  const phrase = traduit(DIRECTS.find(([x]) => x === k)[2]), champ = $('w-champ'), ok = $('w-ok'), dit = $('w-dit'); $('w-titre').textContent = `Débrancher ${nom}`;
  $('w-texte').textContent = k === 'tiktok' ? 'Les vues TikTok ne seront plus en direct, sur tous tes appareils. Pour revenir, il faudra te reconnecter à TikTok.' : 'Les vues YouTube ne seront plus en direct. Pour revenir, il faudra recoller ta clé.';
  $('w-phrase').textContent = phrase; champ.value = ''; ok.disabled = true; dit.hidden = true; ok.textContent = `Débrancher ${nom}`; champ.oninput = () => { ok.disabled = simple(champ.value) !== simple(phrase); };
  ok.onclick = async () => { ok.disabled = true; dit.hidden = true; try { await stats.couper(k); $('d-debrancher').close(); direDirects(); } catch (e) { dit.textContent = e.message; dit.hidden = false; ok.disabled = false; } };
  champ.onkeydown = (e) => { if (e.key !== 'Enter') return; e.preventDefault(); if (!ok.disabled) ok.click(); }; $('d-debrancher').showModal(); champ.focus();
}
$('w-annuler').onclick = () => $('d-debrancher').close();
let avantReglages = '#/', avantStudio = '#/'; $('r-retour').onclick = () => { location.hash = avantReglages; };

// ───────── Import d’une récitation ─────────
const im = { nom: '', audio: null, env: null, url: '', marques: [], n: 0, tour: 0, flous: new Set() };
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
  im.marques = auto ? [im.debut, ...caler(im.textes.map(nbLettres), im.pauses, im.debut, im.fin)] : []; im.flous = new Set();
  $('calage').hidden = false; afficherMarques();
  // Plus sûr que les respirations seules : comparer à une récitation du même passage, puis se poser sur la respiration voisine.
  if (!auto || im.n < 2 || im.fin - im.debut > 420) return;
  const n = ++im.tour, bouton = $('i-auto'); bouton.disabled = true; bouton.textContent = 'Comparaison…';
  try {
    const t = await situerVersets(mono({ buf: im.audio, debut: 0 }, im.debut, im.fin), im.textes.map((_, i) => ({ s, v: de + i }))); if (n !== im.tour || !t) return;
    const resp = pauses(im.env, 0.12), souffle = im.marques; let avant = im.debut; im.flous = new Set(t.flatMap((x, i) => (x === null ? [i + 1] : []))); im.marques = [im.debut, ...t.map((x, i) => { const y = x + im.debut; if (x === null || Math.abs(souffle[i + 1] - y) < 1.5) return (avant = Math.max(avant + 0.1, souffle[i + 1])); const p = resp.filter((r) => Math.abs(r.t - y) < 0.8).sort((p, q) => (Math.abs(p.t - y) - p.duree) - (Math.abs(q.t - y) - q.duree))[0]; return (avant = Math.max(avant + 0.1, p ? p.t : y)); })]; afficherMarques();
  } catch { /* hors connexion : le calage sur les respirations reste */ } finally { if (n === im.tour) { bouton.disabled = false; bouton.textContent = 'Proposer un calage'; } }
}
function afficherMarques() {
  $('i-marques').replaceChildren(...im.textes.map((_, i) => {
    const m = im.marques[i], flou = im.flous.has(i), li = el('li', { className: flou ? 'flou' : '' }, flou ? `Verset ${im.de + i}, pas sûr` : `Verset ${im.de + i}`);
    if (m === undefined) { li.append(el('output', { textContent: 'à placer' })); return li; }
    const bouge = (d) => () => { im.flous.delete(i); im.marques[i] = Math.max(i ? im.marques[i - 1] + 0.1 : 0, Math.min((im.marques[i + 1] ?? im.fin) - 0.1, im.marques[i] + d)); afficherMarques(); iaud.currentTime = im.marques[i]; iaud.play().catch(() => {}); };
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
    Object.assign(im, { env, nom: f.name, audio, url, debut: a, fin: b, pauses: pauses(env, 0.18) });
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
  const vue = { '#/studio': 'studio', '#/import': 'import', '#/sourates': 'biblio', '#/programme': 'programme', '#/stats': 'stats', '#/serie': 'serie', '#/reglages': 'reglages', '#/montage': 'montage' }[location.hash] || 'idees';
  if (programme.occupe()) { if (vue !== 'programme') location.hash = '#/programme'; return; } // une série est en cours de création
  placement.quitter(false); lecteur.fermer(); arreter(); iaud.pause(); ecranMontage.fermer();
  if (vue !== 'idees') rangerBrouillon();
  for (const v of ['biblio', 'studio', 'import', 'idees', 'programme', 'stats', 'serie', 'reglages', 'montage']) $(`v-${v}`).hidden = v !== vue;
  if (vue === 'studio') $('s-retour').href = avantStudio; else if (vue !== 'montage') { if (['idees', 'biblio', 'import'].includes(vue)) avantStudio = location.hash || '#/'; if (vue !== 'reglages') avantReglages = location.hash || '#/'; }
  $('nav').hidden = vue === 'studio' || vue === 'montage'; $('n-projet').hidden = !relire('studio', null);
  for (const a of $('nav').children) a.toggleAttribute('data-ici', a.getAttribute('href') === { idees: '#/', biblio: '#/', import: '#/', programme: '#/programme', stats: '#/stats', serie: '#/programme' }[vue]);
  scrollTo(0, 0); loger(['studio', 'idees', 'montage'].includes(vue) ? vue : null);
  if (vue === 'montage') { st.de = Math.min(st.de, S().total); st.a = Math.min(Math.max(st.a, st.de), S().total); onglet = 'fond'; try { await appliquer('texte'); await ecranMontage.ouvrir(); } catch (e) { montrerErreur(e.message); } }
  if (vue === 'studio') { st.de = Math.min(st.de, S().total); st.a = Math.min(Math.max(st.a, st.de), S().total); lecture.debut = 0; await appliquer('texte'); $('panneau').dataset.id = ''; panneau(); }
  if (vue === 'idees') await ouvrirIdees();
  if (vue === 'biblio') { if (!$('tuiles').children.length) montrerTuiles(); await chargerDurees(); lister(); }
  if (vue === 'reglages') { direComptes(); direDirects(); }
  if (vue === 'programme') await programme.ouvrir();
  if (vue === 'stats') await stats.ouvrir();
  if (vue === 'serie') await programme.afficherSerie();
}
feuille = creerFeuille({ vue: $('v-studio'), entete: document.querySelector('.barre'), feuille: document.querySelector('.reglages'), poignee: $('poignee'), onglets: $('onglets'), contenu: $('panneau'), rapport: () => dims()[0] / dims()[1] });
// Taille d'un texte, 1 = normale. Pour les versets, on refait la page affichée : un verset long peut se découper autrement.
const VERSETS = { arabe: ['tailleArabe', defaut.tailleArabe, 40, 160], traduction: ['tailleTrad', defaut.tailleTrad, 20, 84] };
let rang = 0; // où l'on en était dans un verset découpé en plusieurs pages (0 = début, 1 = fin)
const pageVue = () => (ap.etat === 'arret' || !ap.seg ? ap.page : vu.page);
const redessiner = () => { style = styleVideo(); peintre.vider(); };
function reglerTaille(cle, t) {
  if (!VERSETS[cle]) {
    const l = { ...st.tailles }; if (t === 1) delete l[cle]; else l[cle] = +t.toFixed(3); st.tailles = l; redessiner();
    const b = blocs(style, ...dims()).find((x) => x.cle === cle); // le texte touche les bords : inutile de retenir plus
    if (b && t > 1 && b.echelle < t - 0.005) { st.tailles = { ...l, [cle]: +b.echelle.toFixed(3) }; redessiner(); }
    return;
  }
  const seg = segs[ap.i], p = pageVue(), avant = ap.seg?.pages ?? paginer(seg, style, ...dims());
  if (ap.etat !== 'arret') { const k = avant.indexOf(p); rang = avant.length > 1 && k > 0 ? k / (avant.length - 1) : 0; arreter(); }
  else if (avant.length > 1 && p) { const k = avant.findIndex((x) => x.ar.join() === p.ar.join()); if (k >= 0) rang = k / (avant.length - 1); }
  st[VERSETS[cle][0]] = Math.round(t * VERSETS[cle][1]); redessiner(); ap.seg = null;
  const pages = paginer(seg, style, ...dims()); ap.page = pages[Math.round(rang * (pages.length - 1))];
}
const placement = creerPlacement({
  toile, vue: $('v-studio'), feuille, barre: $('placer'), nom: $('p-nom'), dims, zone: () => zone(style, ...dims()), noms: NOMS,
  blocs: () => (pageVue()?.avert ? [] : [...blocs(style, ...dims()), ...cadresVersets(pageVue(), style, ...dims())]),
  permis: () => !$('v-studio').hidden && !lecteur.ouvert, rafraichir: salir, toucher: lirePause, place: (cle) => placeDe(st, cle, ...dims()),
  poser: (cle, p) => { st.places = avecPlace(st, cle, ...dims(), p); style = styleVideo(); peintre.vider(); },
  taille: (cle) => (VERSETS[cle] ? st[VERSETS[cle][0]] / VERSETS[cle][1] : st.tailles[cle] || 1), bornes: (cle) => (VERSETS[cle] ? [VERSETS[cle][2] / VERSETS[cle][1], VERSETS[cle][3] / VERSETS[cle][1]] : TAILLES),
  regler: reglerTaille, teinte: (cle) => couleurDe(st, cle), colorer: (cle, c) => { st.couleurs = { ...st.couleurs, [cle]: c }; redessiner(); }, partout: (c) => { st.couleur = c; st.couleurs = {}; redessiner(); },
  intact: (cle) => !st.couleurs[cle] && (VERSETS[cle] ? st[VERSETS[cle][0]] === VERSETS[cle][1] : !st.tailles[cle]),
  remettre: (cle) => { const c = { ...st.couleurs }; delete c[cle]; st.couleurs = c; reglerTaille(cle, 1); },
  fini: () => { sauver(); marquerStyles(); if (!enLecture()) { const r = rang; appliquer('page').then(() => { if (r) { const p = paginer(segs[ap.i], style, ...dims()); ap.page = p[Math.round(r * (p.length - 1))]; salir(); } }); } rang = 0; }, // en lecture, la mise en page est refaite au verset suivant
});
// ───────── Écran de montage ─────────
const ouvrirMontage = () => { location.hash = '#/montage'; };
$('t-montage').onclick = ouvrirMontage; $('mo-creer').onclick = () => $('b-creer').click();
function choisirFond(fond, poser) { viseFond = { fond, poser }; PANNEAUX.sousFond = null; $('d-fond').showModal(); panneau(); $('d-fond').scrollTop = 0; }
$('z-fermer').onclick = () => $('d-fond').close(); $('d-fond').addEventListener('close', () => { viseFond = null; PANNEAUX.sousFond = null; });
ecranMontage = creerMontage({
  icone, vignette: vignetteFond, choisirFond, lirePause, enLecture, portions: mesurerPortions, cle: cleMontage, plans: () => montage()?.plans.map((p) => ({ ...p })) ?? null,
  nomFond: (f) => (f.type === 'uni' ? 'Couleur' : [...FONDS, ...PHOTOS].find((x) => x.id === f.id)?.nom ?? (f.credit ? 'Pexels' : f.nom || 'Importé')), fondDepart: () => rangerFond(st.fond),
  position: () => [ap.i, tempsAp()], pause: () => { if (enLecture()) lirePause(); else if (ap.etat === 'charge') arreter(); },
  // Un seul plan sans réglage : c'est un fond ordinaire.
  ecrire(P) {
    const cle = cleMontage(), reste = montages.filter((m) => m.cle !== cle);
    if (P.length === 1 && planSimple(P[0])) { st.fond = P[0].fond; montages = reste; sauver(); } else montages = [{ cle, actif: true, plans: P }, ...reste].slice(0, 12);
    garderMontages(); majFond();
  },
  redessiner: salir, montrer: (i, t, T) => { if (lignes.length) scene.regler(i, t, T, false); }, aller: (i, t) => allerA(i, t, true), figer: (s) => { scene.figer(s); if (s !== null) salir(); }, dureeFond: () => (lignes.length ? scene.duree() : vid.duration || 0),
  tailleFond: () => (lignes.length ? scene.taille() : cadre.dataset.fond === 'photo' ? [photo.naturalWidth, photo.naturalHeight] : [vid.videoWidth, vid.videoHeight]), cadre: () => { const [W, H] = dims(), c = caseFond(st, W, H, cadre.clientWidth / W); return c ? [c[2], c[3]] : [cadre.clientWidth, cadre.clientHeight]; }, blocCadre,
  // n fonds du même genre que le premier, sans répétition tant que possible.
  varies(f, n) { const tous = f.type === 'photo' ? PHOTOS : FONDS, type = f.type === 'photo' ? 'photo' : 'nature', g = tous.find((x) => x.id === f.id)?.genre, l = melanger(tous.filter((x) => x.id !== f.id && (g ? x.genre === g : x.genre !== 'animaux'))); return [f, ...Array.from({ length: n - 1 }, (_, i) => ({ type, id: l[i % l.length].id }))]; },
});
trierFonds(new Set(montages.flatMap((m) => m.plans.map((p) => p.fond.cle)).filter(Boolean))).catch(() => {}); // réserve indisponible (navigation privée) : rien à trier
$('version').textContent = `Version ${new URL(import.meta.url).searchParams.get('v')}`;
lecteur = creerLecteur({
  installer: () => { loger('lecteur'); if (!enLecture() && ap.etat !== 'charge') { if (ap.etat === 'pause') lirePause(); else lancer(); } },
  retirer: () => { loger($('v-studio').hidden ? 'idees' : 'studio'); }, durees: dureesPortions, aller: allerA, lirePause, enLecture,
  temps: () => ({ i: ap.i, t: tempsAp() }),
  titre: () => passage(st), etiquette: (i) => (segs[i]?.avert ? 'Avertissement' : segs[i]?.v ? `Verset ${segs[i].v}` : 'Basmala'), paysage: () => !portrait(), simuler: (boite) => dessinerSimu(boite, { pseudo: relire('tiktok', {}).pseudo || st.signature.trim(), legende: legendeDe() }),
  creer: () => ($('v-studio').hidden ? $('g-creer') : $('b-creer')).click(),
});
toile.addEventListener('pointerup', (e) => { if (lecteur.ouvert) lecteur.appui(e.clientX); });
// ───────── Synchronisation entre appareils (facultative) ─────────
let aRafraichir = false;
function rafraichirVue() { // après l'arrivée de réglages : la page affichée est refaite, sauf si on est en train de s'en servir
  if (!aRafraichir || document.querySelector('dialog[open]') || enLecture() || document.activeElement?.matches('input,textarea,select') || !$('v-import').hidden || !$('v-serie').hidden) return;
  aRafraichir = false; router();
}
const majSynchro = () => { const e = synchro.etat(); for (const b of document.querySelectorAll('.engrenage')) b.classList.toggle('attention', !!e?.souci); for (const b of document.querySelectorAll('[data-synchro]')) { b.hidden = !synchro.possible; b.classList.toggle('souci', !!e?.souci); b.querySelector('b').textContent = e ? 'Synchronisation' : 'Synchroniser mes appareils'; b.querySelector('small').textContent = e ? e.texte : 'Retrouve tes réglages et tes clés sur ton téléphone et ton ordinateur.'; } };
const synchro = preparerSynchro({
  importe: () => !!importe, occupe: () => !!controle || publication.occupe() || programme.occupe(),
  defaut: (cle, v) => { const [g, k] = cle.split(':'); return g === 'studio' ? (k === 'projet' ? Object.entries(v).every(([a, b]) => pareil(b, defaut[a] ?? null)) : pareil(v, defaut[k])) : Array.isArray(v) ? !v.length : v === ''; },
  poser(valeurs) {
    const projet = { ...defaut, ...relire('studio', {}) }; let studio = false, langueNeuve = false;
    for (const [cle, v] of Object.entries(valeurs)) {
      const [g, k] = cle.split(':');
      if (g === 'studio') { studio = true; for (const [a, b] of Object.entries(k === 'projet' ? v : { [k]: v })) { const x = b ?? defaut[a] ?? null; projet[a] = x; (brouillon && a in brouillon.reglages ? brouillon.reglages : st)[a] = x; } } else if (g === 'tiktok') retenir({ [k]: v });
      else { garder(cle, v); if (cle === 'favoris') { favoris.clear(); v.forEach((x) => favoris.add(x)); } else if (cle === 'faites') v.forEach((x) => faites.add(x)); else if (cle === 'styles') mesStyles = v; else if (cle === 'theme') poserTheme(v); else if (cle === 'legende-plus') $('l-plus').value = v; else if (cle === 'langue') langueNeuve = v !== langue; }
    }
    if (studio) { valider(st); if (brouillon) valider(Object.assign(brouillon.reglages, { format: st.format, trad: st.trad })); garder('studio', valider(projet)); $('n-projet').hidden = false; }
    if (langueNeuve) { setTimeout(() => location.reload(), 700); return; }
    aRafraichir = true; setTimeout(rafraichirVue);
  },
  change: () => majSynchro(),
});
$('d-synchro').addEventListener('close', () => setTimeout(rafraichirVue));
preparerInstallation({ occupe: () => !!controle || publication.occupe() || programme.occupe() });
for (const x of [chargerFiches(), chargerVoix(maVoix().id), chargerVoix('maher'), chargerTextes(1)]) x.catch(() => {}); // en même temps que le reste ; une erreur se verra au moment de s'en servir
sourates = await chargerSourates();
await traduirePage(() => ajouterNoms(sourates, RECITATEURS)).catch((e) => montrerErreur(`Translations could not be loaded (${e.message}). Reload the page.`));
$('langue').append(...LANGUES.map(([x, nom]) => el('option', { value: x, textContent: nom, selected: x === langue }))); $('langue').onchange = () => { sauver(); choisirLangue($('langue').value); };
$('i-sourate').append(...sourates.map((s) => el('option', { value: s.n, textContent: `${s.n}. ${s.nom}` }))); optionsImport();
lister(); addEventListener('hashchange', router); await chargerFiches(); await router(); programme.verifier();
for (const b of document.querySelectorAll('[data-synchro]')) b.onclick = () => synchro.ouvrir();
majSynchro();
window.__studio = { st, style: () => style, page: () => pageVue(), appliquer, creer, charger, lecteur, vid, get segs() { return segs; }, get lecture() { return { etat: ap.etat, portion: ap.i, temps: ap.bande ? +ap.bande.lecteur.currentTime.toFixed(1) : null }; } }; // accès depuis la console
