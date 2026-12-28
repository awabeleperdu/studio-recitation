// Lit des portions d'une sourate enregistrée d'une seule traite, sans tout télécharger ni couper entre les versets.
import { FREQ, enveloppe, pauses } from './audio.js?v=43';

const BLOC = 262144; // 256 Ko
const KB = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], KB2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];

// En-tête d'une trame MP3 : longueur en octets, échantillons, fréquence, débit.
function trame(b, i) {
  if (i + 4 > b.length || b[i] !== 255 || (b[i + 1] & 0xe0) !== 0xe0) return null;
  const v = (b[i + 1] >> 3) & 3, l = (b[i + 1] >> 1) & 3, br = b[i + 2] >> 4, sr = (b[i + 2] >> 2) & 3;
  if (l !== 1 || v === 1 || br === 0 || br === 15 || sr === 3) return null;
  const kb = (v === 3 ? KB : KB2)[br], hz = [44100, 48000, 32000][sr] / (v === 3 ? 1 : v === 2 ? 2 : 4), ech = v === 3 ? 1152 : 576;
  return { long: Math.floor((ech / 8) * kb * 1000 / hz) + ((b[i + 2] >> 1) & 1), ech, hz, kb };
}
function premiere(b, i = 0) {
  for (; i < b.length - 4; i++) { const h = trame(b, i); if (h && (i + h.long + 4 > b.length || trame(b, i + h.long))) return i; }
  return -1;
}

const voix = new Map();
export function chargerVoix(id) {
  if (!voix.has(id)) {
    voix.set(id, fetch(`data/voix/${id}.json`).then((r) => { if (!r.ok) throw new Error(`Minutage du récitateur introuvable (réponse ${r.status}).`); return r.json(); })
      .catch((e) => { voix.delete(id); throw e; }));
  }
  return voix.get(id);
}

const ouvertes = new Map();
export async function ouvrirSourate(rec, s) {
  const cle = `${rec.id}/${s}`;
  if (!ouvertes.has(cle)) {
    const d = (await chargerVoix(rec.id)).s[s];
    if (!d) throw new Error(`${rec.nom} n’a pas d’enregistrement fiable pour cette sourate. Choisis une autre voix.`);
    ouvertes.set(cle, new Sourate(d));
    // Garde trois sourates en mémoire au plus.
    if (ouvertes.size > 3) { const k = ouvertes.keys().next().value; ouvertes.get(k).fermer(); ouvertes.delete(k); }
  }
  return ouvertes.get(cle);
}

export class Sourate {
  // d = { u: adresse, o: premier octet du son, k: débit (kbit/s), n: taille, b: début de la basmala ou -1, v: débuts des versets, f: fin, t?: table temps/octets } (temps en ms)
  constructor(d) {
    Object.assign(this, { url: d.u, octet0: d.o, kbps: d.k, taille: d.n, table: d.t, basmala: d.b >= 0 ? d.b / 1000 : null, debuts: d.v.map((x) => x / 1000), finale: d.f / 1000 });
    this.blocs = new Map(); this.bords = new Map(); this.adresses = [];
    this.total = this.table ? this.finale + 3 : ((this.taille - this.octet0) * 8) / this.kbps / 1000;
  }
  fermer() { this.blocs.clear(); this.bords.clear(); this.adresses.forEach((u) => URL.revokeObjectURL(u)); }

  position(t) {
    if (this.table) { let i = 0; while (i + 1 < this.table.length && this.table[i + 1][0] <= t * 1000) i++; return { octet: this.table[i][1], temps: this.table[i][0] / 1000 }; }
    return { octet: this.octet0 + Math.max(0, Math.floor(t * this.kbps * 125)), temps: null };
  }

  async lire(a, b, signal) {
    a = Math.max(0, a); b = Math.min(this.taille, b);
    const p = Math.floor(a / BLOC), d = Math.floor((b - 1) / BLOC), attente = [];
    for (let i = p; i <= d; i++) {
      if (this.blocs.has(i)) continue;
      const tete = i; let j = i; while (j + 1 <= d && !this.blocs.has(j + 1) && j - tete < 7) j++;
      const prise = this.telecharger(tete, j, signal);
      for (let k = tete; k <= j; k++) { const q = prise.then((o) => o.subarray((k - tete) * BLOC, Math.min(o.length, (k - tete + 1) * BLOC))); q.catch(() => this.blocs.delete(k)); this.blocs.set(k, q); }
      i = j;
    }
    for (let i = p; i <= d; i++) attente.push(this.blocs.get(i));
    const morceaux = await Promise.all(attente), res = new Uint8Array(b - a);
    for (const i of this.blocs.keys()) { if (this.blocs.size <= 400) break; if (i < p || i > d) this.blocs.delete(i); } // 100 Mo de récitation gardés au plus
    morceaux.forEach((m, i) => { if (m.length < Math.min(BLOC, this.taille - (p + i) * BLOC)) throw new Error('Un morceau de la récitation manque. Réessaie.'); const deb = (p + i) * BLOC, x = Math.max(a, deb), y = Math.min(b, deb + m.length); if (y > x) res.set(m.subarray(x - deb, y - deb), x - a); });
    return res;
  }

  async telecharger(i, j, signal) {
    const a = i * BLOC, b = Math.min(this.taille, (j + 1) * BLOC) - 1; let cause;
    for (let essai = 0; essai < 3; essai++) {
      const stop = new AbortController(), minuteur = setTimeout(() => stop.abort(new Error('pas de réponse en 30 s')), 30000), relais = () => stop.abort(signal.reason);
      signal?.addEventListener('abort', relais);
      try {
        const r = await fetch(this.url, { headers: { Range: `bytes=${a}-${b}` }, signal: stop.signal });
        if (r.status === 200) { const tout = new Uint8Array(await r.arrayBuffer()); return tout.subarray(a, b + 1); }
        if (r.status !== 206) throw new Error(`réponse ${r.status}`);
        const o = new Uint8Array(await r.arrayBuffer());
        if (o.length !== b - a + 1) throw new Error('téléchargement incomplet');
        return o;
      } catch (e) { if (signal?.aborted) throw signal.reason; cause = e; await new Promise((ok) => setTimeout(ok, 600 * (essai + 1))); }
      finally { clearTimeout(minuteur); signal?.removeEventListener('abort', relais); }
    }
    throw new Error(`La récitation n’a pas pu être téléchargée (${new URL(this.url).host} : ${cause.message}). Vérifie ta connexion ou change de voix.`);
  }

  // Octets MP3 couvrant [t0, t1], coupés au bord d'une trame, avec l'heure exacte de la première trame.
  async mp3(t0, t1, signal) {
    const vise = Math.max(0, t0 - 0.2), p = this.position(vise), q = this.table ? this.position(t1 + 11).octet : this.octet0 + Math.ceil((t1 + 0.3) * this.kbps * 125);
    const b = await this.lire(p.octet, Math.max(q, p.octet + 8000), signal);
    let i = premiere(b); if (i < 0) throw new Error('Ce passage audio est illisible. Change de voix.');
    let h = trame(b, i), temps = p.temps;
    if (temps === null) { const long = (h.ech / 8) * h.kb * 1000 / h.hz; temps = (Math.round((p.octet + i - this.octet0) / long) * h.ech) / h.hz; }
    else while (temps + h.ech / h.hz < vise) { i += h.long; temps += h.ech / h.hz; const s = trame(b, i); if (!s) { i = premiere(b, i + 1); if (i < 0) throw new Error('Ce passage audio est illisible. Change de voix.'); h = trame(b, i); } else h = s; }
    return { octets: b.subarray(i), debut: temps };
  }

  async decoder(t0, t1, signal) {
    const { octets, debut } = await this.mp3(t0, t1, signal);
    const ctx = new OfflineAudioContext(2, FREQ, FREQ);
    try { return { buf: await ctx.decodeAudioData(octets.slice().buffer), debut }; }
    catch (e) { throw new Error(`Le navigateur n’arrive pas à lire cette récitation (${e.message || e.name}).`); }
  }

  // Instant de passage vers la portion k (0 = basmala, 1 = verset 1, … n+1 = fin de sourate) : le creux le plus calme, juste avant la voix.
  bord(k, signal) {
    if (!this.bords.has(k)) { const p = this.chercherBord(k, signal); p.catch(() => this.bords.delete(k)); this.bords.set(k, p); }
    return this.bords.get(k);
  }
  async chercherBord(k, signal) {
    const n = this.debuts.length;
    if (k === 0) { const t = this.basmala; if (t < 0.3) return this.attaque(0, Math.min(4, this.debuts[0]), signal); return this.creux(t, signal); }
    if (k <= n) { const t = this.debuts[k - 1], avant = k > 1 ? t - this.debuts[k - 2] : 2; return t < 0.3 ? this.attaque(0, Math.min(4, this.debuts[1] ?? this.finale), signal) : this.creux(t, signal, Math.min(0.7, avant * 0.35)); }
    // Fin de sourate : laisse mourir la dernière note.
    const t = this.finale, { buf, debut } = await this.decoder(Math.max(0, t - 2.5), Math.min(this.total, t + 3), signal), { env, fort } = enveloppe(buf);
    let i = env.length - 1; while (i > 0 && env[i] < fort * 0.02) i--;
    return Math.min(this.total - 0.02, debut + buf.duration, Math.max(t - 0.4, debut + i / 100 + 0.3));
  }
  async attaque(a, b, signal) {
    const { buf, debut } = await this.decoder(a, b, signal), { env, fort } = enveloppe(buf); let i = 0;
    while (i < env.length - 1 && env[i] < fort * 0.13) i++; // au-dessus du souffle qui précède la voix
    return Math.max(0, debut + i / 100 - 0.15);
  }
  async creux(t, signal, marge = 0.7) {
    const { buf, debut } = await this.decoder(Math.max(0, t - 1.6), Math.min(this.total, t + 1.3), signal), { env, fort } = enveloppe(buf);
    const a = Math.max(0, Math.round((t - marge - debut) * 100)), b = Math.min(env.length - 1, Math.round((t + 0.35 - debut) * 100));
    let m = a, mieux = Infinity;
    for (let i = a; i <= b; i++) { const e = env[i] / fort + 0.2 * Math.abs(debut + i / 100 - t); if (e < mieux) { mieux = e; m = i; } }
    const seuil = Math.max(env[m] * 1.7, env[m] + fort * 0.035); let j = m;
    while (j < b && env[j + 1] < seuil) j++;
    return debut + Math.max(m, j - 4) / 100;
  }
  // Où s'arrêter après la portion k quand la suivante n'est pas jouée : dès que la voix s'est tue, sans attendre la fin du silence.
  // Sinon le moindre retard du lecteur laisse passer le début du verset d'après.
  async fermeture(k, signal) {
    const t = await this.bord(k + 1, signal); if (k + 1 > this.debuts.length) return t; // fin de sourate : rien après
    const { buf, debut } = await this.decoder(Math.max(0, t - 1.6), Math.min(this.total, t + 0.4), signal), { env, fort } = enveloppe(buf), calme = fort * 0.045;
    const i = Math.min(env.length - 1, Math.round((t - debut) * 100)); let j = i; while (j > 0 && env[j] > calme && i - j < 12) j--;
    if (env[j] > calme) return t; // pas de silence à cet endroit
    while (j > 0 && env[j - 1] <= calme) j--;
    return Math.min(t, debut + j / 100 + 0.04);
  }
  async respirations(a, b, son) { const e = enveloppe(son.buf, a - son.debut, b - son.debut); return pauses(e).map((p) => ({ ...p, t: p.t + son.debut })); }

  // Morceau à écouter dans l'aperçu : même son que l'original, sans décodage.
  async bande(t0, t1, signal) {
    const { octets, debut } = await this.mp3(t0, t1, signal), url = URL.createObjectURL(new Blob([octets], { type: 'audio/mpeg' }));
    this.adresses.push(url); if (this.adresses.length > 6) URL.revokeObjectURL(this.adresses.shift());
    return { url, debut };
  }
}

// Récitation importée : même interface, tout est déjà en mémoire.
export class Import {
  constructor({ audio, url, pauses: p, marques, fin }) { Object.assign(this, { audio, url, liste: p, marques, finale: fin }); }
  async bord(k) { return k <= this.marques.length ? this.marques[k - 1] : this.finale; }
  async decoder() { return { buf: this.audio, debut: 0 }; }
  async respirations(a, b) { return this.liste.filter((p) => p.t > a && p.t < b); }
  async bande() { return { url: this.url, debut: 0 }; }
}
