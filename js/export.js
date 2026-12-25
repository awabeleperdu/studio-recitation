// Fabrique le MP4 dans le navigateur (H.264 + AAC), sans serveur.
import {
  Output, Mp4OutputFormat, BufferTarget, CanvasSource, AudioBufferSource, Input, BlobSource, CanvasSink,
  ALL_FORMATS, canEncodeVideo, canEncodeAudio, Quality, registerAacEncoder,
} from '../lib/video.js?v=11';
import { FREQ, extrait } from './audio.js?v=11';
import { Peintre, opacite, couvrir, FORMATS } from './rendu.js?v=11';

export const navigateurCompatible = () => typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';

// Environ 5 Mbit/s en 1080p, un peu moins au-delà de 3 minutes pour garder un fichier partageable.
const debit = (w, h, fps, duree) => Math.round((w * h * Math.min(fps, 45) * (duree > 180 ? 0.06 : 0.085)) / 1e5) * 1e5;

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

// Lecture image par image d'une vidéo de fond, en boucle.
class FondVideo {
  constructor(blob, w, h, sansCoupure) { Object.assign(this, { blob, w, h, sansCoupure }); }
  async ouvrir() {
    this.entree = new Input({ source: new BlobSource(this.blob), formats: ALL_FORMATS });
    const piste = await this.entree.getPrimaryVideoTrack();
    if (!piste) throw new Error('Ce fichier de fond ne contient pas de vidéo.');
    if (!(await piste.canDecode())) throw new Error('Ce navigateur ne sait pas lire la vidéo de fond. Convertis-la en MP4 (H.264) ou choisis un autre fond.');
    this.sink = new CanvasSink(piste, { width: this.w, height: this.h, fit: 'cover', poolSize: 4 });
    this.base = await piste.getFirstTimestamp();
    this.duree = (await piste.computeDuration()) - this.base;
    this.decalage = 0; this.demarrer();
    this.actuelle = (await this.it.next()).value; this.suivante = (await this.it.next()).value;
    if (!this.actuelle) throw new Error('La vidéo de fond est vide ou abîmée.');
  }
  demarrer() { this.it = this.sink.canvases(this.base); }
  async image(t) {
    while (t - this.decalage >= this.duree) {
      if (!this.sansCoupure) {
        this.fantome ||= document.createElement('canvas'); this.fantome.width = this.w; this.fantome.height = this.h;
        this.fantome.getContext('2d').drawImage(this.actuelle.canvas, 0, 0); this.fondu = this.decalage + this.duree;
      }
      this.decalage += this.duree; await this.it.return(); this.demarrer();
      this.actuelle = (await this.it.next()).value; this.suivante = (await this.it.next()).value;
    }
    const local = t - this.decalage + this.base;
    while (this.suivante && this.suivante.timestamp <= local + 1e-4) {
      this.actuelle = this.suivante; this.suivante = (await this.it.next()).value;
    }
    const c = this.actuelle.canvas, f = this.fondu !== undefined ? 1 - (t - this.fondu) / 0.8 : 0;
    return (ctx, w, h) => {
      ctx.drawImage(c, 0, 0, w, h);
      if (f > 0 && this.fantome) { ctx.globalAlpha = f; ctx.drawImage(this.fantome, 0, 0, w, h); ctx.globalAlpha = 1; }
    };
  }
  async fermer() { try { await this.it?.return(); this.entree?.dispose(); } catch { /* déjà fermé */ } }
}
class FondPhoto {
  constructor(img, sujet) { this.img = img; this.sujet = sujet; }
  async ouvrir() {}
  async image(t) {
    const z = 1.06 + 0.06 * Math.sin(t / 14 - Math.PI / 2);
    return (ctx, w, h) => couvrir(ctx, this.img, this.img.width, this.img.height, w, h, z, this.sujet);
  }
  async fermer() {}
}
class FondUni {
  constructor(c) { this.c = c; }
  async ouvrir() {}
  async image() { return (ctx, w, h) => { ctx.fillStyle = this.c; ctx.fillRect(0, 0, w, h); }; }
  async fermer() {}
}

let aacPret;
async function preparerAac() {
  aacPret ||= (async () => { if (!(await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: FREQ }))) registerAacEncoder(); })();
  return aacPret;
}

/**
 * projet = { style, reglage, fond:{type,blob|img|couleur,sansCoupure}, segments:n, charger(i,signal) → { son, a, b, silence, entree, sortie, pages }, poids:[…] }
 */
export async function creerVideo(projet, { signal, progres, apercu } = {}) {
  const { style, reglage: r } = projet;
  const stop = () => { if (signal?.aborted) throw signal.reason; };
  await preparerAac();
  const canvas = document.createElement('canvas'); canvas.width = r.w; canvas.height = r.h;
  const ctx = canvas.getContext('2d', { alpha: false });
  const peintre = new Peintre(r.W, r.H, r.w / r.W);
  const f = projet.fond;
  const fond = f.type === 'video' ? new FondVideo(f.blob, r.w, r.h, f.sansCoupure) : f.type === 'photo' ? new FondPhoto(f.img, f.sujet) : new FondUni(f.couleur);
  await fond.ouvrir();

  const cible = new BufferTarget();
  const sortie = new Output({ format: new Mp4OutputFormat({ fastStart: projet.dureeEstimee < 480 ? 'in-memory' : false }), target: cible });
  const video = new CanvasSource(canvas, { codec: 'avc', quality: new Quality({ bitrate: r.bitrate }), keyFrameInterval: 2 });
  const audio = new AudioBufferSource({ codec: 'aac', quality: new Quality({ bitrate: 192000 }) });
  sortie.addVideoTrack(video, { frameRate: r.fps });
  sortie.addAudioTrack(audio);
  sortie.setMetadataTags({ title: projet.titre });
  try {
    await sortie.start();
    const total = projet.poids.reduce((x, y) => x + y, 0);
    let echantillons = 0, image = 0, fait = 0, dernier = 0;
    const depart = performance.now();
    for (let i = 0; i < projet.segments; i++) {
      stop();
      const seg = await projet.charger(i, signal);
      const son = extrait(seg);
      const t0 = echantillons / FREQ; echantillons += son.length; const t1 = echantillons / FREQ;
      await audio.add(son);
      const fin = i === projet.segments - 1;
      for (; image / r.fps < t1 - 1e-6; image++) {
        const t = image / r.fps, local = t - t0;
        const page = seg.pages.find((p) => local >= p.t0 && local < p.t1);
        peintre.peindre(ctx, style, page, page ? opacite(local, page) : 0, await fond.image(t));
        if (fin && t1 - t < 0.5) { ctx.fillStyle = `rgba(0,0,0,${1 - (t1 - t) / 0.5})`; ctx.fillRect(0, 0, r.w, r.h); }
        await video.add(t, 1 / r.fps);
        const now = performance.now();
        if (now - dernier > 160) {
          dernier = now; stop();
          const part = Math.min(0.995, (fait + projet.poids[i] * Math.min(1, local / (t1 - t0))) / total);
          progres?.({ part, reste: part > 0.02 ? ((now - depart) / part) * (1 - part) / 1000 : null, verset: i + 1 });
          apercu?.(canvas);
          await new Promise((ok) => setTimeout(ok));
        }
      }
      fait += projet.poids[i];
    }
    progres?.({ part: 0.998, reste: 0, final: true });
    await sortie.finalize();
    return { blob: new Blob([cible.buffer], { type: 'video/mp4' }), duree: echantillons / FREQ };
  } catch (e) {
    try { await sortie.cancel(); } catch { /* déjà arrêté */ }
    throw e;
  } finally { await fond.fermer(); }
}
