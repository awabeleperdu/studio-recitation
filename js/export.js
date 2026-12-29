// Fabrique le MP4 dans le navigateur (H.264 + AAC), sans serveur.
import {
  Output, Mp4OutputFormat, BufferTarget, StreamTarget, CanvasSource, AudioBufferSource, Input, BlobSource, VideoSampleSink,
  ALL_FORMATS, canEncodeVideo, canEncodeAudio, Quality, registerAacEncoder,
} from '../lib/video.js?v=55';
import { FREQ, extrait } from './audio.js?v=55';
import { Peintre, opacite, couvrir, motA, caseFond, FORMATS } from './rendu.js?v=55';
import { melange } from './plans.js?v=55';
import { disquePossible, ouvrirFichier, placeLibre } from './disque.js?v=55';

export const navigateurCompatible = () => typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';

// Environ 5 Mbit/s en 1080p, un peu moins au-delà de 3 minutes pour garder un fichier partageable.
const debit = (w, h, fps, duree) => Math.round((w * h * Math.min(fps, 45) * (duree > 180 ? 0.06 : 0.085)) / 1e5) * 1e5;

const SON = 192000;
// Une photo ou une couleur se compresse mieux qu'une vidéo de fond (mesuré : 0,4 et 0,2 ; on garde de la marge).
export const tailleEstimee = (r, duree, type = 'video') => ((r.bitrate * ({ photo: 0.6, uni: 0.35 }[type] ?? 1) + SON) / 8) * duree;
export const MAX_MEMOIRE = 1.9e9; // au-delà, seul le disque convient
// Le disque convient-il ? Oui s'il est accessible et s'il reste de la place (peu en navigation privée). Sinon on passe par la mémoire, jusqu'à MAX_MEMOIRE.
export async function placeSuffit(taille) { if (!(await disquePossible())) return false; const libre = await placeLibre(); return libre === null || libre > taille * 1.05; }
export const surDisque = (r, duree, type) => duree > 660 || tailleEstimee(r, duree, type) > 3.5e8;
// Laisse la page respirer. Contrairement à un minuteur, ce message n'est pas ralenti quand l'onglet passe derrière un autre.
const canal = new MessageChannel(), file = []; canal.port1.onmessage = () => file.shift()?.();
const respirer = () => new Promise((ok) => { file.push(ok); canal.port2.postMessage(0); });

export async function choisirReglage(format, qualite, fps, duree = 0) {
  if (!navigateurCompatible()) throw new Error('Ce navigateur ne sait pas créer de vidéo. Ouvre le site dans Chrome, Edge ou Safari à jour.');
  const [W, H] = FORMATS[format];
  const essais = [qualite, 1080, 720, 540].filter((q, i, t) => q <= qualite && t.indexOf(q) === i);
  for (const q of essais) {
    const e = q / 1080, w = Math.round((W * e) / 2) * 2, h = Math.round((H * e) / 2) * 2;
    const bitrate = debit(w, h, fps, duree);
    if (await canEncodeVideo('avc', { width: w, height: h, quality: new Quality({ bitrate }), frameRate: fps })) return { W, H, w, h, fps, bitrate, qualite: q };
  }
  throw new Error('Cet appareil refuse l’encodage vidéo H.264. Essaie avec Chrome à jour, ou depuis un ordinateur.');
}

// Lecture image par image d'une vidéo de fond, en boucle. Les images décodées sont dessinées directement, sans copie intermédiaire.
// « pas » = nombre d'images de la vidéo pendant lequel ce fond ne change pas de façon visible.
class FondVideo {
  constructor(blob, w, h, sansCoupure, fps, coupe = {}) { Object.assign(this, { blob, w, h, sansCoupure, fps, pas: 1, coupe }); } // coupe : morceau et cadrage, dans un montage
  async ouvrir() {
    this.entree = new Input({ source: new BlobSource(this.blob), formats: ALL_FORMATS });
    const piste = await this.entree.getPrimaryVideoTrack();
    if (!piste) throw new Error('Ce fichier de fond ne contient pas de vidéo.');
    if (!(await piste.canDecode())) throw new Error('Ce navigateur ne sait pas lire la vidéo de fond. Convertis-la en MP4 (H.264) ou choisis un autre fond.');
    this.sink = this.coupe.logiciel ? new VideoSampleSink(piste, { hardwareAcceleration: 'prefer-software' }) : new VideoSampleSink(piste);
    this.base = await piste.getFirstTimestamp();
    this.duree = (await piste.computeDuration()) - this.base;
    const { debut = 0, fin = 0 } = this.coupe;
    if (debut || fin) { const a = Math.min(debut, Math.max(0, this.duree - 0.2)), b = Math.min(fin || this.duree, this.duree); this.sansCoupure = false; this.base += a; this.duree = Math.max(0.2, b - a); }
    // Nos fonds en 25 ou 30 images par seconde passent un peu plus lentement en 24 : chaque image sert une fois, sans saccade.
    const cadence = this.sansCoupure ? (await piste.computePacketStats(60)).averagePacketRate : 0;
    this.allure = cadence > this.fps && cadence < this.fps * 1.3 ? this.fps / cadence : 1;
    this.decalage = 0; this.demarrer();
    this.actuelle = (await this.it.next()).value; this.suivante = (await this.it.next()).value;
    if (!this.actuelle) throw new Error('La vidéo de fond est vide ou abîmée.');
  }
  demarrer() { this.it = this.sink.samples(this.base, this.base + this.duree); }
  dessiner(ctx, w, h) {
    const s = this.actuelle, l = s.displayWidth, m = s.displayHeight, { z = 1, x = 0.5, y = 0.5 } = this.coupe, e = Math.max(w / l, h / m) * z, sw = w / e, sh = h / e;
    s.draw(ctx, (l - sw) * x, (m - sh) * y, sw, sh, 0, 0, w, h);
  }
  async image(t0) {
    const t = t0 * this.allure;
    while (t - this.decalage >= this.duree) {
      if (!this.sansCoupure) {
        this.fantome ||= document.createElement('canvas'); this.fantome.width = this.w; this.fantome.height = this.h;
        this.dessiner(this.fantome.getContext('2d'), this.w, this.h); this.fondu = this.decalage + this.duree;
      }
      this.decalage += this.duree; this.actuelle.close(); this.suivante?.close(); await this.it.return(); this.demarrer();
      this.actuelle = (await this.it.next()).value; this.suivante = (await this.it.next()).value;
    }
    const local = t - this.decalage + this.base;
    while (this.suivante && this.suivante.timestamp <= local + 2e-3) {
      this.actuelle.close(); this.actuelle = this.suivante; this.suivante = (await this.it.next()).value;
    }
    const f = this.fondu !== undefined ? 1 - (t - this.fondu) / 0.8 : 0;
    return (ctx, w, h) => {
      this.dessiner(ctx, w, h);
      if (f > 0 && this.fantome) { ctx.globalAlpha = f; ctx.drawImage(this.fantome, 0, 0, w, h); ctx.globalAlpha = 1; }
    };
  }
  async fermer() { try { this.actuelle?.close(); this.suivante?.close(); await this.it?.return(); this.entree?.dispose(); } catch { /* déjà fermé */ } }
}
// Une photo avance de moins d'un dixième de pixel par image : la redessiner 8 fois par seconde suffit.
class FondPhoto {
  constructor(img, sujet, fps, coupe) { this.img = img; this.sujet = sujet; this.coupe = coupe; this.pas = Math.max(1, Math.round(fps / 8)); }
  // Une photo importée n'est décodée que pendant son plan, à la taille utile : dix photos en grand rempliraient la mémoire d'un téléphone.
  async ouvrir() {
    if (!this.blob) return; let i; try { i = await createImageBitmap(this.blob); } catch { throw new Error('cette photo ne s’ouvre pas. Choisis-en une autre.'); }
    const e = Math.max(this.w / i.width, this.h / i.height) * (this.coupe?.z ?? 1) * 1.15;
    if (e < 0.85) { const p = await createImageBitmap(i, { resizeWidth: Math.round(i.width * e), resizeHeight: Math.round(i.height * e), resizeQuality: 'high' }).catch(() => null); if (p) { i.close(); i = p; } }
    this.img = i;
  }
  async image(t) {
    const z = 1.06 + 0.06 * Math.sin(t / 14 - Math.PI / 2);
    if (this.coupe) return (ctx, w, h) => { const { img, coupe: c } = this, e = Math.max(w / img.width, h / img.height) * c.z * z, l = w / e, m = h / e; ctx.drawImage(img, (img.width - l) * c.x, (img.height - m) * c.y, l, m, 0, 0, w, h); };
    return (ctx, w, h) => couvrir(ctx, this.img, this.img.width, this.img.height, w, h, z, this.sujet);
  }
  async fermer() { if (this.blob) this.img?.close(); }
}
class FondUni {
  constructor(c, fps) { this.c = c; this.pas = Math.max(1, Math.round(fps / 2)); }
  async ouvrir() {}
  async image() { return (ctx, w, h) => { ctx.fillStyle = this.c; ctx.fillRect(0, 0, w, h); }; }
  async fermer() {}
}
const ouvrirFond = (f, r, coupe) => (f.type === 'video' ? new FondVideo(f.blob, r.w, r.h, f.sansCoupure, r.fps, { ...coupe, logiciel: r.logiciel }) : f.type === 'photo' ? Object.assign(new FondPhoto(f.img, f.sujet, r.fps, coupe), { blob: f.blob, w: r.w, h: r.h }) : new FondUni(f.couleur, r.fps));
// Plusieurs plans à la suite. Un téléphone n'ouvre que quelques vidéos à la fois, et reprend celles qui attendent : le plan suivant ne s'ouvre
// qu'une seconde avant son tour. Mode prudent (r.prudent) : une seule vidéo ouverte, l'ancien plan est figé pendant la transition.
// plans : [{ i, d, fond, debut, fin, z, x, y, sombre, trans, f }] ; i = portion où le plan commence, d = secondes après son début, f = durée de la transition, centrée sur la coupe.
class FondMontage {
  constructor(plans, r) { Object.assign(this, { plans, r, ici: -1, ouverts: new Map(), pas: 1 }); }
  prendre(k) {
    const p = this.plans[k]; if (!p) return null;
    if (!this.ouverts.has(k)) { const f = ouvrirFond(p.fond, this.r, p), pret = f.ouvrir().then(() => f, (e) => { throw this.situer(e, k); }); pret.catch(() => {}); this.ouverts.set(k, pret); }
    return this.ouverts.get(k);
  }
  situer(e, k) { if (e.plan) return e; const x = new Error(`Plan ${k + 1} : ${e.message}`); x.name = e.name; x.plan = k + 1; return x; }
  async lacher(k) { const p = this.ouverts.get(k); if (p) { this.ouverts.delete(k); await p.then((f) => f.fermer()).catch(() => {}); } }
  async ouvrir() { await this.prendre(0); }
  // L'heure exacte d'un verset n'est connue qu'une fois son son décodé. s : début visible du plan.
  portion(i, t0, t1) { this.plans.forEach((p, k) => { if (!k) p.s = 0; else if (p.i === i) p.s = t0 + p.d - p.f / 2; else if (p.i === i + 1) p.s = t1 + p.d - p.f / 2; }); }
  // Dessine un plan avec sa place dans la transition. Le flou passe par une petite image agrandie : rapide, et accepté partout.
  couche(ctx, w, h, dessin, p, m) {
    if (m.o <= 0) return; const sombre = 1 - (1 - p.sombre / 100) * (1 - m.noir), voiler = (x, a, b) => { if (sombre > 0) { x.fillStyle = `rgba(0,0,0,${sombre})`; x.fillRect(0, 0, a, b); } };
    ctx.save(); ctx.translate(w * (0.5 + m.x), h / 2); ctx.scale(m.e, m.e); ctx.translate(-w / 2, -h / 2);
    if (m.o >= 1 && m.flou <= 0.02) { dessin(ctx, w, h); ctx.globalAlpha = 1; voiler(ctx, w, h); ctx.restore(); return; }
    const surface = (n) => ((this.surfaces ||= {})[n] ||= document.createElement('canvas')), tailler = (c, a, b) => { if (c.width !== a || c.height !== b) { c.width = a; c.height = b; } const x = c.getContext('2d', { alpha: false }); x.imageSmoothingQuality = 'high'; return x; };
    let c = surface('plein'); dessin(tailler(c, w, h), w, h); voiler(c.getContext('2d'), w, h);
    if (m.flou > 0.02 && typeof ctx.filter === 'string') { // au quart de la taille : le même flou que l'aperçu, bien plus vite
      const d = surface('quart'), x = tailler(d, Math.round(w / 4), Math.round(h / 4)); x.filter = `blur(${(m.flou * d.width * 0.03).toFixed(2)}px)`; x.drawImage(c, -d.width * 0.02, -d.height * 0.02, d.width * 1.04, d.height * 1.04); x.filter = 'none'; c = d;
    } else if (m.flou > 0.02) { // Safari : réduite puis agrandie par étapes
      const r = 1 + m.flou * 1.1, tailles = [1, 2, 3, 4].map((n) => [w, h].map((x) => Math.max(8, Math.round(x / r ** n))));
      tailles.forEach(([a, b], n) => { const d = surface(`flou${n}`); tailler(d, a, b).drawImage(c, 0, 0, a, b); c = d; });
      for (const n of [2, 1, 0]) { const d = surface(`net${n}`); tailler(d, ...tailles[n]).drawImage(c, 0, 0, ...tailles[n]); c = d; }
    }
    ctx.imageSmoothingQuality = 'high'; ctx.globalAlpha = m.o; ctx.drawImage(c, 0, 0, w, h); ctx.restore();
  }
  async image(t) {
    let k = Math.max(0, this.ici); while (this.plans[k + 1]?.s <= t + 1e-6) k++;
    const p = this.plans[k], local = Math.max(0, t - p.s), fondu = k > 0 && local < p.f;
    if (k !== this.ici) {
      if (this.r.prudent && fondu && this.courant) { const c = this.gel ||= document.createElement('canvas'), q = this.plans[k - 1]; c.width = this.r.w; c.height = this.r.h; (await this.courant.image(Math.max(0, t - q.s)))(c.getContext('2d', { alpha: false }), c.width, c.height); }
      const garde = fondu && !this.r.prudent ? k - 1 : k; for (const j of [...this.ouverts.keys()]) if (j < garde) await this.lacher(j);
      this.ici = k; this.courant = await this.prendre(k);
    }
    if (!fondu && this.ouverts.has(k - 1)) await this.lacher(k - 1);
    if (!this.r.prudent && this.plans[k + 1]?.s - t < 1) this.prendre(k + 1);
    const lire = async (f, u, j) => { try { return await f.image(u); } catch (e) { throw this.situer(e, j); } };
    const dessin = await lire(this.courant, local, k); this.pas = fondu ? 1 : this.courant.pas;
    if (!fondu) return (ctx, w, h) => { dessin(ctx, w, h); if (p.sombre) { ctx.fillStyle = `rgba(0,0,0,${p.sombre / 100})`; ctx.fillRect(0, 0, w, h); } };
    const q = this.plans[k - 1], avant = this.r.prudent ? (ctx, w, h) => ctx.drawImage(this.gel, 0, 0, w, h) : await lire(await this.prendre(k - 1), t - q.s, k - 1), m = melange(p.trans, local / p.f);
    return (ctx, w, h) => { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); this.couche(ctx, w, h, avant, q, m.a); this.couche(ctx, w, h, dessin, p, m.n); };
  }
  tient(t) { const s = this.plans[this.ici + 1]; return !(s?.s <= t + 1e-6); } // le même plan est-il encore à l'écran à cet instant ?
  async fermer() { await Promise.all([...this.ouverts.values()].map((p) => p.then((f) => f.fermer()).catch(() => {}))); }
}

let aacPret;
async function preparerAac() {
  aacPret ||= (async () => { if (!(await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: FREQ }))) registerAacEncoder(); })();
  return aacPret;
}

/**
 * projet = { style, reglage, fond:{type,blob|img|couleur,sansCoupure}, segments:n, charger(i,signal) → { son, a, b, silence, entree, sortie, pages }, poids:[…] }
 */
export async function creerVideo(projet, options = {}) {
  try { return await fabriquer(projet, options); }
  catch (e) {
    // Le navigateur annonce parfois plus de place qu'il n'en donne (navigation privée) : si la vidéo tient en mémoire, on recommence ainsi.
    if (e?.name !== 'QuotaExceededError') throw e;
    if (tailleEstimee(projet.reglage, projet.dureeEstimee, projet.fond.type) <= MAX_MEMOIRE) return fabriquer({ ...projet, enMemoire: true }, options);
    throw new Error('Le navigateur n’a plus assez de place pour cette vidéo. Sors de la navigation privée, libère de l’espace, ou choisis moins de versets ou la qualité 720p.');
  }
}
async function fabriquer(projet, { signal, progres, apercu } = {}) {
  const { style, reglage: r } = projet;
  const stop = () => { if (signal?.aborted) throw signal.reason; };
  await preparerAac();
  const canvas = document.createElement('canvas'); canvas.width = r.w; canvas.height = r.h;
  const ctx = canvas.getContext('2d', { alpha: false });
  const peintre = new Peintre(r.W, r.H, r.w / r.W);
  const f = projet.fond;
  const carte = caseFond(style, r.W, r.H, r.w / r.W), rf = carte ? { ...r, w: carte[2], h: carte[3] } : r; // en bande, le fond ne remplit que la carte
  const fond = f.type === 'montage' ? new FondMontage(f.plans, rf) : ouvrirFond(f, rf);
  const mesures = { son: 0, fond: 0, dessin: 0, encodage: 0, images: 0 };
  const chrono = async (cle, promesse) => { const d = performance.now(); try { return await promesse; } finally { mesures[cle] += performance.now() - d; } };
  await fond.ouvrir();

  let disque = null;
  const taille = tailleEstimee(r, projet.dureeEstimee, f.type);
  if (!projet.enMemoire && surDisque(r, projet.dureeEstimee, f.type) && (await placeSuffit(taille))) {
    try { disque = await ouvrirFichier(); } catch (e) { if (taille > MAX_MEMOIRE) { await fond.fermer(); throw new Error(`L’espace de stockage du navigateur n’est pas accessible (${e.message || e.name}). Choisis moins de versets ou la qualité 720p.`); } }
  }
  const cible = disque ? new StreamTarget(disque.flux, { chunked: true, chunkSize: 2 ** 23 }) : new BufferTarget();
  // L'index au début du fichier (jusqu'à 11 minutes) : la vidéo démarre tout de suite, et TikTok l'exige pour ses brouillons.
  const sortie = new Output({ format: new Mp4OutputFormat({ fastStart: disque ? false : projet.dureeEstimee < 660 ? 'in-memory' : false }), target: cible });
  const video = new CanvasSource(canvas, { codec: 'avc', quality: new Quality({ bitrate: r.bitrate }), keyFrameInterval: 2 });
  const audio = new AudioBufferSource({ codec: 'aac', quality: new Quality({ bitrate: SON }) });
  sortie.addVideoTrack(video, { frameRate: r.fps });
  sortie.addAudioTrack(audio);
  sortie.setMetadataTags({ title: projet.titre });
  try {
    await sortie.start();
    const total = projet.poids.reduce((x, y) => x + y, 0);
    let echantillons = 0, image = 0, fait = 0, dernier = 0, vue = 0;
    const depart = performance.now();
    // La portion suivante se prépare pendant qu'on fabrique les images de la précédente.
    const demander = (i) => { const p = projet.charger(i, signal); p.catch(() => {}); return p; };
    let prochain = demander(0);
    for (let i = 0; i < projet.segments; i++) {
      stop();
      const seg = await chrono('son', prochain);
      if (i + 1 < projet.segments) prochain = demander(i + 1);
      const son = extrait(seg);
      const t0 = echantillons / FREQ; echantillons += son.length; const t1 = echantillons / FREQ;
      await chrono('son', audio.add(son));
      const fin = i === projet.segments - 1; fond.portion?.(i, t0, t1);
      const etat = (n) => { const l = n / r.fps - t0, page = seg.pages.find((p) => l >= p.t0 && l < p.t1); return { page, alpha: page ? opacite(l, page) : 0, mot: motA(page, l) }; };
      for (let tenue = 1; image / r.fps < t1 - 1e-6; image += tenue) {
        const t = image / r.fps, local = t - t0, { page, alpha, mot } = etat(image);
        const dessin = await chrono('fond', fond.image(t)), d0 = performance.now();
        // Tant que rien ne bouge à l'écran, une seule image couvre plusieurs instants : c'est autant de travail en moins.
        tenue = 1;
        if (fond.pas > 1 && (alpha === 0 || alpha === 1) && !(fin && t1 - t < 0.6)) {
          while (tenue < fond.pas && (image + tenue) / r.fps < t1 - (fin ? 0.6 : 1e-6)) { if (fond.tient && !fond.tient((image + tenue) / r.fps)) break; const s = etat(image + tenue); if (s.page !== page || s.alpha !== alpha || s.mot !== mot) break; tenue++; }
        }
        peintre.peindre(ctx, style, page, alpha, dessin, mot);
        if (fin && t1 - t < 0.5) { ctx.fillStyle = `rgba(0,0,0,${1 - (t1 - t) / 0.5})`; ctx.fillRect(0, 0, r.w, r.h); }
        mesures.dessin += performance.now() - d0; mesures.images++;
        await chrono('encodage', video.add(t, tenue / r.fps));
        const now = performance.now();
        if (now - dernier > 250) {
          dernier = now; stop();
          const part = Math.min(0.995, (fait + projet.poids[i] * Math.min(1, local / (t1 - t0))) / total);
          progres?.({ part, reste: part > 0.02 ? ((now - depart) / part) * (1 - part) / 1000 : null, verset: i + 1 });
          if (now - vue > 900) { vue = now; apercu?.(canvas); } // l'aperçu coûte cher : une image par seconde suffit
          await respirer();
        }
      }
      fait += projet.poids[i];
    }
    progres?.({ part: 0.998, reste: 0, final: true });
    await chrono('encodage', sortie.finalize());
    const blob = disque ? await disque.lire() : new Blob([cible.buffer], { type: 'video/mp4' });
    return { blob, duree: echantillons / FREQ, mesures, jeter: disque?.jeter };
  } catch (e) {
    try { await sortie.cancel(); } catch { /* déjà arrêté */ }
    if (disque) { await disque.flux.abort().catch(() => {}); await disque.jeter(); }
    throw e;
  } finally { await fond.fermer(); }
}
