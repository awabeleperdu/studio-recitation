// Heure de chaque mot récité (calcul seul, exécuté dans un « Worker » pour ne pas bloquer l'écran ; voir js/mots.js).
// La même phrase est lue par une voix de référence dont chaque mot est déjà minuté. On compare les deux sons, verset par verset,
// et on reporte les heures (déformation temporelle dynamique, sur des coefficients cepstraux).
const HZ = 16000, PAS = 320, FEN = 400, N = 512, MEL = 26, C = 12, D = 2 * (C + 1);

const hann = Float32Array.from({ length: FEN }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (FEN - 1)));
const filtres = (() => {
  const m = (f) => 1127 * Math.log(1 + f / 700), h = (x) => 700 * (Math.exp(x / 1127) - 1), a = m(120), b = m(6800), pts = Array.from({ length: MEL + 2 }, (_, i) => (h(a + ((b - a) * i) / (MEL + 1)) * N) / HZ);
  return Array.from({ length: MEL }, (_, k) => { const l = []; for (let j = Math.ceil(pts[k]); j < pts[k + 2]; j++) l.push([j, j < pts[k + 1] ? (j - pts[k]) / (pts[k + 1] - pts[k]) : (pts[k + 2] - j) / (pts[k + 2] - pts[k + 1])]); return l; });
})();
const dct = Array.from({ length: C + 1 }, (_, c) => Float32Array.from({ length: MEL }, (_, k) => Math.cos((Math.PI * c * (k + 0.5)) / MEL)));
const cosinus = Float32Array.from({ length: N / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / N)), sinus = Float32Array.from({ length: N / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / N));
const inverse = Uint16Array.from({ length: N }, (_, i) => { let r = 0; for (let b = 0; b < 9; b++) r |= ((i >> b) & 1) << (8 - b); return r; });
function fft(re, im) {
  for (let t = 2; t <= N; t <<= 1) for (let i = 0, p = N / t; i < N; i += t) for (let j = 0; j < t / 2; j++) {
    const a = i + j, b = a + t / 2, c = cosinus[j * p], s = sinus[j * p], x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c;
    re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
  }
}

/** Son mono à 16 kHz → { n, v } : n tranches de 20 ms, D nombres chacune, centrés et réduits sur le passage. */
export function traits(son) {
  const n = Math.max(1, Math.floor((son.length - FEN) / PAS) + 1), v = new Float32Array(n * D), re = new Float32Array(N), im = new Float32Array(N), log = new Float32Array(MEL);
  for (let t = 0; t < n; t++) {
    re.fill(0); im.fill(0); const d = t * PAS;
    for (let i = 0; i < FEN; i++) { const x = son[d + i] ?? 0; re[inverse[i]] = (x - 0.97 * (son[d + i - 1] ?? x)) * hann[i]; }
    fft(re, im);
    for (let k = 0; k < MEL; k++) { let s = 1e-7; for (const [j, p] of filtres[k]) s += p * (re[j] * re[j] + im[j] * im[j]); log[k] = Math.log(s); }
    for (let c = 0; c <= C; c++) { let s = 0; const l = dct[c]; for (let k = 0; k < MEL; k++) s += l[k] * log[k]; v[t * D + c] = s; }
  }
  for (let t = 0; t < n; t++) for (let c = 0; c <= C; c++) { const g = (k) => v[Math.max(0, Math.min(n - 1, t + k)) * D + c]; v[t * D + C + 1 + c] = 2 * (g(2) - g(-2)) + g(1) - g(-1); }
  for (let c = 0; c < D; c++) {
    let m = 0, e = 0; for (let t = 0; t < n; t++) m += v[t * D + c]; m /= n; for (let t = 0; t < n; t++) e += (v[t * D + c] - m) ** 2;
    const f = (c > C ? 0.7 : c === 0 ? 1.2 : 1) / (Math.sqrt(e / n) + 1e-3); for (let t = 0; t < n; t++) v[t * D + c] = (v[t * D + c] - m) * f;
  }
  return { n, v };
}
const reduire = (a, k) => { const n = Math.max(1, Math.floor(a.n / k)), v = new Float32Array(n * D); for (let t = 0; t < n; t++) for (let c = 0; c < D; c++) { let s = 0; for (let j = 0; j < k; j++) s += a.v[Math.min(a.n - 1, t * k + j) * D + c]; v[t * D + c] = s / k; } return { n, v }; };

// Chemin le moins coûteux entre deux suites. bande(i) → [premier j, dernier j] à regarder. Rend, pour chaque tranche de A, la tranche de B, et le coût moyen.
const ARRET = 0.35; // prix d'une attente d'un des deux côtés (allongement, respiration)
function chemin(A, B, bande) {
  const { n } = A, m = B.n, deb = new Int32Array(n), pos = new Float64Array(n + 1); let total = 0;
  const fins = new Int32Array(n); for (let i = 0; i < n; i++) { const [a, b] = bande ? bande(i) : [0, m - 1]; deb[i] = Math.max(0, a); fins[i] = Math.min(m - 1, b); pos[i] = total; total += fins[i] - deb[i] + 1; }
  const de = new Uint8Array(total); let av = new Float32Array(m + 1).fill(Infinity), co = new Float32Array(m + 1).fill(Infinity);
  for (let i = 0; i < n; i++) {
    const a = deb[i], b = fins[i]; co.fill(Infinity, Math.max(0, a - 1), b + 2);
    for (let j = a; j <= b; j++) {
      let s = 0; for (let c = 0, x = i * D, y = j * D; c < D; c++) { const e = A.v[x + c] - B.v[y + c]; s += e * e; } const d = Math.sqrt(s);
      let q = i === 0 && j === 0 ? 0 : Infinity, k = 0;
      if (i && j && j - 1 >= deb[i - 1] && j - 1 <= fins[i - 1] && av[j - 1] < q) { q = av[j - 1]; k = 0; }
      if (i && j >= deb[i - 1] && j <= fins[i - 1] && av[j] + ARRET < q) { q = av[j] + ARRET; k = 1; }
      if (j > a && co[j - 1] + ARRET < q) { q = co[j - 1] + ARRET; k = 2; }
      co[j] = q + d; de[pos[i] + j - a] = k;
    }
    [av, co] = [co, av];
  }
  const cout = av[m - 1], vers = new Int32Array(n), tard = new Int32Array(n).fill(-1); let i = n - 1, j = m - 1, pas = 0;
  for (;;) { vers[i] = j; if (tard[i] < 0) tard[i] = j; pas++; const k = de[pos[i] + j - deb[i]]; if (!i && !j) break; if (k === 0) { i--; j--; } else if (k === 1) i--; else j--; if (i < 0 || j < 0) return null; }
  return { vers, tard, cout: cout / pas };
}
/** ref et voix : sons mono 16 kHz du même verset ; mots : fins des mots dans ref (s). Rend les fins des mots dans voix (s) et le coût moyen. */
export function reporter(ref, voix, mots) {
  const A = traits(ref), B = traits(voix), K = 4; let c;
  if (A.n * B.n > 1.5e6) {
    const g = chemin(reduire(A, K), reduire(B, K)); if (!g) return null; const L = 50, max = g.vers.length - 1;
    c = chemin(A, B, (i) => { const k = Math.min(max, Math.floor(i / K)); return i === 0 ? [0, L * 2] : i === A.n - 1 ? [Math.min(g.vers[max] * K - L, B.n - 2), B.n - 1] : [Math.max(0, g.vers[Math.max(0, k - 1)] * K - L), g.tard[Math.min(max, k + 1)] * K + L]; });
  } else c = chemin(A, B);
  if (!c) return null;
  const s = PAS / HZ, fins = mots.map((t) => { const i = Math.max(0, Math.min(A.n - 1, Math.round(t / s))); return ((c.vers[i] + c.tard[i]) / 2) * s; });
  return { fins, cout: c.cout };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = ({ data: { n, ref, voix, mots } }) => { try { self.postMessage({ n, r: reporter(ref, voix, mots) }); } catch (e) { self.postMessage({ n, erreur: e.message }); } };
}
