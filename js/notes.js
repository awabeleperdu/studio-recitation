// Notes des vidéos publiées, et ce qui marche le mieux. Aucun appel réseau ici : seulement des calculs.
import { IDEES } from './idees.js?v=48';
import { RECITATEURS } from './donnees.js?v=48';
const H = 36e5;
export const AGE_MINI = 6 * H, MINI = 3, MUR = 48 * H; // pas de note avant 6 h ni avec moins de 3 vidéos sur le réseau ; avant 48 h, la note est provisoire
export const POIDS = { vues: 50, aime: 30, echanges: 20, bout: 20 };
const ASSEZ = 30; // sous 30 vues, un seul j'aime changerait tout : on ne juge que les vues
export const mediane = (l) => { const t = [...l].sort((a, b) => a - b), m = t.length >> 1; return !t.length ? 0 : t.length % 2 ? t[m] : (t[m - 1] + t[m]) / 2; };
const contre = (v, repere) => (repere > 0 ? (100 * v) / (v + repere) : v > 0 ? 100 : 0); // 50 = comme d'habitude, 67 = deux fois mieux, 33 = deux fois moins
const echanges = (m) => { const l = [m.comments, m.shares, m.saves].filter((x) => typeof x === 'number'); return l.length ? l.reduce((a, b) => a + b, 0) : null; };
export const age = (p) => Date.now() - new Date(p.publishedAt).getTime();

/** Note chaque publication par rapport aux autres du même réseau. Rend Map(publication → { note, parts, fois, provisoire } ou { attente }). */
export function noter(posts) {
  const res = new Map(), reseaux = new Map();
  for (const p of posts) reseaux.set(p.platform, [...(reseaux.get(p.platform) ?? []), p]);
  for (const l of reseaux.values()) {
    const bons = l.filter((p) => typeof p.metrics?.views === 'number' && age(p) >= AGE_MINI);
    const mures = bons.filter((p) => age(p) >= MUR), repere = mures.length >= MINI ? mures : bons; // les vidéos toutes neuves ne tirent pas l'habitude vers le bas
    const vues = mediane(repere.map((p) => p.metrics.views)), taux = (lire) => { let n = 0, v = 0; for (const p of repere) { const x = lire(p.metrics); if (typeof x === 'number') { n += x; v += p.metrics.views; } } return v ? n / v : 0; };
    const tAime = taux((m) => m.likes), tEch = taux(echanges), bout = mediane(repere.map((p) => p.metrics.completionRate).filter((x) => x > 0));
    for (const p of l) {
      const m = p.metrics ?? {};
      if (typeof m.views !== 'number') { res.set(p, { attente: 'chiffres' }); continue; }
      if (!(age(p) >= AGE_MINI)) { res.set(p, { attente: 'jeune' }); continue; }
      if (bons.length < MINI) { res.set(p, { attente: 'peu' }); continue; }
      // Les taux des petites vidéos sont ramenés vers l'habitude (comme si 50 vues ordinaires s'ajoutaient).
      const part = (n, t) => contre((n + 50 * t) / (m.views + 50), t), parts = { vues: contre(m.views, vues) }, e = echanges(m);
      if (m.views >= ASSEZ) { if (typeof m.likes === 'number' && tAime) parts.aime = part(m.likes, tAime); if (e !== null && tEch) parts.echanges = part(e, tEch); if (m.completionRate > 0) parts.bout = contre(m.completionRate, bout); }
      let n = 0, poids = 0; for (const [k, v] of Object.entries(parts)) { n += v * POIDS[k]; poids += POIDS[k]; }
      res.set(p, { note: Math.round(n / poids), parts, fois: vues ? m.views / vues : null, provisoire: age(p) < MUR });
    }
  }
  return res;
}
export const avis = (n) => (n >= 65 ? ['haut', 'Cartonne'] : n >= 55 ? ['bon', 'Marche bien'] : n >= 40 ? ['moyen', 'Comme d’habitude'] : ['bas', 'En dessous']);

// Passage, voix et thème relus dans la légende écrite par l'appli (« 📖 Al-Ikhlas (112), en entier », « 🎙️ Maher… »). Une légende réécrite à la main donne moins, ou rien.
const lisse = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export function lireLegende(texte, sourates) {
  const t = texte ?? '', l = /📖[^\n(]*\((\d{1,3})\)([^\n]*)/u.exec(t), r = {};
  if (l && sourates[l[1] - 1]) {
    const total = sourates[l[1] - 1].total, n = (l[2].replace(/[٠-٩]/g, (c) => c.charCodeAt(0) - 1632).match(/\d+/g) ?? []).map(Number);
    r.sourate = +l[1]; r.de = n[0] ?? 1; r.a = n[1] ?? n[0] ?? total;
    if (r.de < 1 || r.a < r.de || r.a > total) { delete r.sourate; delete r.de; delete r.a; }
  }
  const premiere = lisse(t.split('\n')[0].split(' | ')[0]);
  if (!r.sourate) { const i = IDEES.find((x) => x.theme !== 'petites' && lisse(x.titre) === premiere); if (i) Object.assign(r, { sourate: i.sourate, de: i.de, a: i.a }); }
  if (r.sourate) {
    r.entiere = r.de === 1 && r.a === sourates[r.sourate - 1].total;
    r.theme = (IDEES.find((i) => i.sourate === r.sourate && i.de === r.de && i.a === r.a) ?? IDEES.find((i) => i.sourate === r.sourate && i.de <= r.a && i.a >= r.de && i.theme !== 'petites') ?? (r.entiere && IDEES.find((i) => i.sourate === r.sourate)))?.theme;
  }
  const nom = /🎙️?\s*([^\n]+)/u.exec(t)?.[1] ?? t.split('\n')[0].split(' | ')[1];
  if (nom) r.voix = RECITATEURS.find((v) => [v.nom, v.arabe].some((x) => lisse(x.split(',')[0]) === lisse(nom)))?.id;
  return r;
}

const DUREES = [[0, 20, 'Moins de 20 s'], [20, 30, '20 à 30 s'], [30, 45, '30 à 45 s'], [45, 60, '45 s à 1 min'], [60, 1e9, 'Plus d’1 min']];
const HEURES = [[0, 6, 'La nuit (0 h à 6 h)'], [6, 12, 'Le matin (6 h à 12 h)'], [12, 17, 'L’après-midi (12 h à 17 h)'], [17, 21, 'Le soir (17 h à 21 h)'], [21, 24, 'Tard le soir (21 h à 0 h)']];
const tranche = (l, x) => (x === undefined || x === null ? null : l.find(([a, b]) => x >= a && x < b)?.[2] ?? null);
/** l : vidéos { note, provisoire, vues, duree, voix, theme, entiere, date }. Ne garde que les comparaisons où deux groupes au moins ont 3 vidéos de plus de 48 h. */
export function ceQuiMarche(l, { nomTheme, nomFond }) {
  const mures = l.filter((v) => typeof v.note === 'number' && !v.provisoire);
  const axes = [['Durée', (v) => tranche(DUREES, v.duree)], ['Voix', (v) => v.voix && RECITATEURS.find((r) => r.id === v.voix)?.nom], ['Thème', (v) => v.theme && nomTheme(v.theme)], ['Fond', (v) => v.fond && nomFond(v.fond)], ['Passage', (v) => (v.entiere === undefined ? null : v.entiere ? 'Sourate entière' : 'Quelques versets')], ['Heure de publication', (v) => tranche(HEURES, new Date(v.date).getHours())]];
  const res = axes.map(([nom, cle]) => {
    const m = new Map(); for (const v of mures) { const k = cle(v); if (k) m.set(k, [...(m.get(k) ?? []), v]); }
    return { nom, groupes: [...m].filter(([, x]) => x.length >= MINI).map(([k, x]) => ({ nom: k, n: x.length, note: Math.round(x.reduce((a, v) => a + v.note, 0) / x.length), vues: mediane(x.map((v) => v.vues)) })).sort((a, b) => b.note - a.note) };
  }).filter((x) => x.groupes.length > 1);
  return { axes: res, mures: mures.length, jeunes: l.filter((v) => Date.now() - new Date(v.date) < MUR).length };
}

/** Classement des publications de plus de 48 h par récitateur, sourate, passage ou thème. Moyennes par publication, pour qu'une vidéo sortie sur deux réseaux ne compte pas double. */
export function classer(posts, notes, axe, tri) {
  const m = new Map(), moyenne = (l) => { const t = l.filter((x) => typeof x === 'number'); return t.length ? t.reduce((a, b) => a + b, 0) / t.length : null; };
  for (const p of posts) {
    const v = p.vient ?? {}, k = axe === 'voix' ? v.voix : axe === 'theme' ? v.theme : axe === 'fond' ? p.fond : !v.sourate ? null : axe === 'sourate' ? v.sourate : v.entiere ? null : `${v.sourate}:${v.de}-${v.a}`;
    if (!k || !(age(p) >= MUR) || typeof p.metrics?.views !== 'number') continue;
    m.set(k, [...(m.get(k) ?? []), p]);
  }
  return [...m].map(([cle, l]) => ({ cle, vient: l[0].vient, n: new Set(l.map((p) => p.postId ?? p)).size, vues: moyenne(l.map((p) => p.metrics.views)), aime: moyenne(l.map((p) => p.metrics.likes)), note: moyenne(l.map((p) => notes.get(p)?.note)) }))
    .sort((a, b) => (b[tri] ?? -1) - (a[tri] ?? -1) || b.n - a.n);
}
/** Le meilleur récitateur, thème et durée, quand au moins deux groupes de 3 vidéos se comparent. */
export function meilleurs(l) {
  const { axes } = ceQuiMarche(l, { nomTheme: (k) => k, nomFond: (k) => k }), premier = (nom) => axes.find((a) => a.nom === nom)?.groupes[0]?.nom, d = DUREES.find(([, , n]) => n === premier('Durée'));
  return { voix: RECITATEURS.find((r) => r.nom === premier('Voix'))?.id, theme: premier('Thème'), fond: premier('Fond'), duree: d ? (d[1] > 1e6 ? 75 : (d[0] + d[1]) / 2) : undefined, tranche: d?.[2] };
}
