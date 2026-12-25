// Audio : téléchargement, décodage, détection des silences, calage des textes.
export const FREQ = 48000;
const pad = (n) => String(n).padStart(3, '0');
export const sourcesAudio = (dossier, s, v) => [
  `https://everyayah.com/data/${dossier}/${pad(s)}${pad(v)}.mp3`,
  `https://mirrors.quranicaudio.com/everyayah/${dossier}/${pad(s)}${pad(v)}.mp3`,
];

const cache = new Map();
async function telecharger(url, signal) {
  const stop = new AbortController();
  const minuteur = setTimeout(() => stop.abort(new Error('pas de réponse en 25 s')), 25000);
  const relais = () => stop.abort(signal.reason);
  signal?.addEventListener('abort', relais);
  try {
    const r = await fetch(url, { signal: stop.signal });
    if (!r.ok) throw new Error(`réponse ${r.status}`);
    return await r.blob();
  } finally { clearTimeout(minuteur); signal?.removeEventListener('abort', relais); }
}

export async function audioVerset(dossier, s, v, signal) {
  const cle = `${dossier}/${s}/${v}`;
  if (cache.has(cle)) return cache.get(cle);
  const causes = [];
  for (let essai = 0; essai < 2; essai++) {
    for (const url of sourcesAudio(dossier, s, v)) {
      try {
        const blob = await telecharger(url, signal);
        cache.set(cle, blob);
        if (cache.size > 400) cache.delete(cache.keys().next().value);
        return blob;
      } catch (e) {
        if (signal?.aborted) throw signal.reason;
        causes.push(`${new URL(url).host} : ${e.message}`);
      }
    }
  }
  throw new Error(`Audio du verset ${s}:${v} introuvable (${[...new Set(causes)].join(' ; ')}). Vérifie ta connexion ou change de récitateur.`);
}

export async function decoder(blob) {
  // Le navigateur convertit lui-même vers 48 kHz : la voix garde sa hauteur et sa vitesse.
  const ctx = new OfflineAudioContext(2, FREQ, FREQ);
  try { return await ctx.decodeAudioData(await blob.arrayBuffer()); }
  catch (e) { throw new Error(`Le navigateur n’arrive pas à lire cet audio (${e.message || e.name}).`); }
}

// Volume par tranche de 10 ms.
export function enveloppe(buf, debut = 0, fin = buf.duration) {
  const pas = Math.round(buf.sampleRate / 100);
  const a = Math.floor(debut * buf.sampleRate), b = Math.min(buf.length, Math.floor(fin * buf.sampleRate));
  const n = Math.max(1, Math.floor((b - a) / pas));
  const env = new Float32Array(n);
  const c = buf.getChannelData(0);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = a + i * pas, k = j + pas; j < k; j += 2) s += c[j] * c[j];
    env[i] = Math.sqrt(s / (pas / 2));
  }
  for (let i = 1; i < n - 1; i++) env[i] = Math.max(env[i], (env[i - 1] + env[i] + env[i + 1]) / 3);
  const tri = Float32Array.from(env).sort();
  return { env, fort: tri[Math.floor(n * 0.95)] || 1e-4, debut };
}

// Début et fin utiles, sans le blanc du fichier.
export function bornes({ env, fort }, duree) {
  const seuil = fort * 0.012;
  let a = 0, b = env.length - 1;
  while (a < b && env[a] < seuil) a++;
  while (b > a && env[b] < seuil) b--;
  return [Math.max(0, a / 100 - 0.08), Math.min(duree, b / 100 + 0.2)];
}

// Respirations : { t, duree }.
export function pauses({ env, fort, debut }, mini = 0.12) {
  const seuil = fort * 0.21, res = [];
  let d = -1;
  for (let i = 0; i <= env.length; i++) {
    const calme = i < env.length && env[i] < seuil;
    if (calme && d < 0) d = i;
    if (!calme && d >= 0) {
      const duree = (i - d) / 100;
      if (duree >= mini && d > 0 && i < env.length) res.push({ t: debut + d / 100 + duree * 0.6, duree });
      d = -1;
    }
  }
  return res;
}

// Place les coupures entre des blocs de texte (poids = nombre de lettres) sur les respirations.
export function caler(poids, resp, a, b) {
  const n = poids.length;
  if (n < 2) return [];
  const total = poids.reduce((x, y) => x + y, 0), long = b - a;
  const attendu = poids.map((p) => (p / total) * long);
  const cand = resp.filter((p) => p.t > a + 0.15 && p.t < b - 0.15).map((p) => ({ t: p.t, bonus: 0.1 + Math.min(p.duree, 1) * 0.9 }));
  let cumul = a;
  for (let i = 0; i < n - 1; i++) { cumul += attendu[i]; cand.push({ t: cumul, bonus: -0.35 }); }
  cand.sort((x, y) => x.t - y.t);
  const m = cand.length;
  const ecart = (d, e) => { const r = (d - e) / (e + 0.6); return r * r * 1.6; };
  let cout = cand.map((c) => ecart(c.t - a, attendu[0]) - c.bonus);
  const avant = [];
  for (let k = 1; k < n - 1; k++) {
    const nv = new Array(m).fill(Infinity), de = new Array(m).fill(-1);
    for (let j = 0; j < m; j++) {
      for (let i = 0; i < j; i++) {
        const d = cand[j].t - cand[i].t;
        if (d < 0.25 || cout[i] === Infinity) continue;
        const c = cout[i] + ecart(d, attendu[k]) - cand[j].bonus;
        if (c < nv[j]) { nv[j] = c; de[j] = i; }
      }
    }
    avant.push(de); cout = nv;
  }
  let fin = -1, mieux = Infinity;
  for (let j = 0; j < m; j++) {
    const c = cout[j] + ecart(b - cand[j].t, attendu[n - 1]);
    if (c < mieux) { mieux = c; fin = j; }
  }
  if (fin < 0) { let t = a; return attendu.slice(0, -1).map((e) => (t += e)); }
  const res = [cand[fin].t];
  for (let k = avant.length - 1; k >= 0; k--) { fin = avant[k][fin]; res.unshift(cand[fin].t); }
  return res;
}

// Extrait [a, b] suivi d'un silence, fondu de 8 ms aux bords pour éviter tout « clic ».
export function extrait(buf, a, b, silence, lisser = true) {
  const i0 = Math.round(a * FREQ), n = Math.max(1, Math.min(buf.length, Math.round(b * FREQ)) - i0);
  const total = n + Math.round(silence * FREQ);
  const sortie = new AudioBuffer({ length: total, numberOfChannels: 2, sampleRate: FREQ });
  const bord = Math.min(384, n >> 1);
  for (let c = 0; c < 2; c++) {
    const src = buf.getChannelData(Math.min(c, buf.numberOfChannels - 1)).subarray(i0, i0 + n);
    const dst = sortie.getChannelData(c);
    dst.set(src);
    if (lisser) for (let i = 0; i < bord; i++) { dst[i] *= i / bord; dst[n - 1 - i] *= i / bord; }
  }
  return sortie;
}
