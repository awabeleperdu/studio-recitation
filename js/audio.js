// Audio : décodage, détection des respirations, calage des textes, extraits.
export const FREQ = 48000;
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

// Portion [a, b] d'un enregistrement continu. Deux portions voisines se suivent à l'échantillon près :
// aucun fondu ni silence entre elles, sauf si l'on demande une pause ou si la source change.
export function extrait({ son, a, b, silence = 0, entree = 0, sortie = 0 }) {
  const i0 = Math.max(0, Math.round(a * FREQ) - Math.round(son.debut * FREQ)), n = Math.max(1, Math.round(b * FREQ) - Math.round(a * FREQ));
  const res = new AudioBuffer({ length: n + Math.round(silence * FREQ), numberOfChannels: 2, sampleRate: FREQ });
  const e = Math.min(n >> 1, Math.round(entree * FREQ)), f = Math.min(n >> 1, Math.round(sortie * FREQ));
  for (let c = 0; c < 2; c++) {
    const src = son.buf.getChannelData(Math.min(c, son.buf.numberOfChannels - 1)).subarray(i0, i0 + n), dst = res.getChannelData(c);
    dst.set(src);
    for (let i = 0; i < e; i++) dst[i] *= i / e;
    for (let i = 0; i < f && i < src.length; i++) dst[n - 1 - i] *= i / f;
  }
  return res;
}

// Son de l'écran d'avertissement : un bip doux au début de chaque seconde, ou rien.
export function sonAvert(duree, bip) {
  const buf = new AudioBuffer({ length: Math.round(duree * FREQ), numberOfChannels: 1, sampleRate: FREQ }), d = buf.getChannelData(0), long = 0.2 * FREQ;
  if (bip) for (let s = 0; s < duree; s++) for (let i = 0, k = Math.round((s + 0.03) * FREQ); i < long && k + i < d.length; i++) {
    const t = i / FREQ; d[k + i] = 0.2 * Math.min(1, t / 0.005) * (t < 0.07 ? 1 : Math.exp(-(t - 0.07) / 0.03)) * (Math.sin(2 * Math.PI * 880 * t) + 0.15 * Math.sin(2 * Math.PI * 1760 * t));
  }
  return buf;
}
// Le même son en fichier, pour l'aperçu.
export function enWav(buf) {
  const s = buf.getChannelData(0), v = new DataView(new ArrayBuffer(44 + s.length * 2)), ecrire = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  ecrire(0, 'RIFF'); v.setUint32(4, 36 + s.length * 2, true); ecrire(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, FREQ, true); v.setUint32(28, FREQ * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); ecrire(36, 'data'); v.setUint32(40, s.length * 2, true);
  for (let i = 0; i < s.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s[i])) * 32767, true);
  return new Blob([v.buffer], { type: 'audio/wav' });
}
