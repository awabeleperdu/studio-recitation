// Découpe une sourate en épisodes d'une durée voisine, sans jamais couper une phrase.
import { gene, phraseContinue } from './donnees.js?v=47';
import { estPriere, heurePriere } from './priere.js?v=47';

// Mots qui rattachent un verset au précédent : on n'ouvre jamais un épisode sur « sauf… », et on évite les autres.
const nu = (t) => t.replace(/۞\s*/, '').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/ٱ/g, 'ا');
const LIES = [[/^إلا( |$)/, Infinity], [/^(ولكن|لكن|بل|أو|أم) /, 0.4], [/^(ثم) /, 0.25], [/^(ف)?قال(وا|ت|ا)?( |$)/, 0.35], [/^(ذلك|أولئك|وأولئك|ذلكم) /, 0.3], [/^ف/, 0.15]];

// « a » et « b » : versets possibles de fin. Renvoie pour chaque verset le prix d'une coupure juste après lui.
export function prixDesCoupures(t) {
  let ouvert = 0; const n = t.ar.length, prix = [0];
  for (let v = 1; v <= n; v++) {
    const f = t.maash[v - 1]; ouvert = Math.max(0, ouvert + (f.match(/«/g) || []).length - (f.match(/»/g) || []).length);
    if (v === n) { prix.push(0); break; }
    if (phraseContinue(t, v) || gene(t, v, true)) { prix.push(Infinity); continue; }
    const suite = nu(t.ar[v]); let p = ouvert ? 0.6 : 0; // une parole rapportée n'est pas finie
    for (const [mot, x] of LIES) if (mot.test(suite)) { p += x; break; }
    if (gene(t, v + 1, false)) p = Math.max(p, 1.2); // l'épisode suivant s'ouvrirait sur un verset qui dépend du précédent
    if (t.ar[v].includes('۞')) p -= 0.25; // le Coran marque lui-même un nouveau quart
    prix.push(p);
  }
  return prix;
}

/** debuts : heure de début de chaque verset (s), fin : fin de la récitation, ouverture : durée de la basmala. Renvoie [{ de, a, duree }]. */
// max : durée à ne pas dépasser si le texte le permet.
export function decouperSerie(t, { debuts, fin, ouverture = 0, cible, max = Infinity, de = 1, a = t.ar.length }) {
  const prix = prixDesCoupures(t), heure = (v) => (v < debuts.length ? debuts[v] : fin); // heure(v) = fin du verset v
  const duree = (x, y) => heure(y) - debuts[x - 1] + (x === 1 ? ouverture : 0);
  const cout = new Map([[de - 1, 0]]), avant = new Map();
  for (let y = de; y <= a; y++) {
    if (y < a && prix[y] === Infinity) continue;
    let mieux = Infinity, choix = null;
    for (const [x, c] of cout) {
      const d = duree(x + 1, y), r = d / cible;
      const p = c + (r < 1 ? (1 - r) ** 2 * 1.6 : (r - 1) ** 2) + (r < 0.4 ? 0.8 : 0) + (r > 1.8 ? 0.6 : 0) + (d > max ? 0.9 : 0) + (y < a ? prix[y] : 0) + 0.02;
      if (p < mieux) { mieux = p; choix = x; }
    }
    if (choix !== null) { cout.set(y, mieux); avant.set(y, choix); }
  }
  const res = []; for (let y = a; y >= de; y = avant.get(y)) res.unshift({ de: avant.get(y) + 1, a: y, duree: duree(avant.get(y) + 1, y) });
  return res;
}
// Versets où un épisode peut finir, pour l'ajuster à la main.
export const finsPossibles = (t, de, a) => { const p = prixDesCoupures(t), l = []; for (let v = de; v <= a; v++) if (v === a || p[v] < 0.9) l.push(v); return l; };

/** Instant d'un moment (« 18:00 » ou « fajr ») pour un jour donné. L'heure d'une prière est donc recalculée chaque jour. */
export function momentDe(h, jour, priere) {
  if (estPriere(h)) return heurePriere(h, jour.getFullYear(), jour.getMonth(), jour.getDate(), priere);
  const [hh, mm] = h.split(':').map(Number); return new Date(jour.getFullYear(), jour.getMonth(), jour.getDate(), hh, mm); // heure locale : l'heure d'été est prise en compte
}
// Dates de publication : pas = jours entre deux publications, heures = moments de la journée. Chaque date retient son moment et son jour.
export function calendrier(n, { jour, heures, pas = 1, priere }, maintenant = new Date()) {
  const res = [], [y, m, d] = jour.split('-').map(Number);
  for (let k = 0; heures.length && res.length < n && k < 1000; k++) {
    const j = new Date(y, m - 1, d + k * pas);
    for (const x of heures.map((h) => Object.assign(momentDe(h, j, priere), { moment: h, jour: jourLocal(j) })).sort((a, b) => a - b)) if (x - maintenant > 10 * 60000 && res.length < n) res.push(x);
  }
  return res;
}
// Heures proposées quand on ajoute des vidéos dans la journée : celle qui s'éloigne assez de celles déjà choisies.
const HEURES = ['18:00', '12:30', '21:00', '08:00', '15:30', '10:15', '19:30', '14:00', '22:30', '16:45', '11:20', '09:00', '20:15', '07:00', '13:15', '17:20', '23:15', '06:00'];
const enMinutes = (h) => { const [x, y] = h.split(':').map(Number); return x * 60 + y; };
export function heureLibre(prises) { const ecart = (h) => Math.min(...prises.map((p) => Math.abs(enMinutes(p) - enMinutes(h))), 1440); return HEURES.find((h) => ecart(h) >= 40) ?? [...HEURES].sort((a, b) => ecart(b) - ecart(a))[0]; }
export const jourLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const heureLocale = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
