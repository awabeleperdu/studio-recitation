// Mise en page et dessin d'une image de la vidéo. Le même code sert à l'aperçu et au MP4.
import { enArabe, nbLettres } from './donnees.js?v=59';

export const FORMATS = { '9:16': [1080, 1920], '16:9': [1920, 1080], '1:1': [1080, 1080], '4:5': [1080, 1350] };
export const POLICES = [['Readex Pro', 'Moderne'], ['EB Garamond', 'Livre'], ['Marcellus', 'Élégante'], ['Cinzel', 'Gravée']];
const ARABE = "'Uthmanic Hafs'";
const FONDU = 0.35;

// Police de la traduction. Les alphabets que les quatre polices du site n'ont pas passent par celles de l'appareil.
export const policeTrad = (st) => (st.sensTrad === 'rtl' ? "'Noto Nastaliq Urdu', 'Uthmanic Hafs', sans-serif" : `'${st.police}', 'Readex Pro', sans-serif`);
const pasTrad = (st) => (st.sensTrad === 'rtl' ? 2.05 : 1.42); // l'écriture ourdoue descend en escalier : il lui faut plus de hauteur
const mesure = (typeof document !== 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(1, 1)).getContext('2d');

export async function chargerPolices(police, texte = '', langue = '') {
  const ech = `${texte} éèêçàûîïœ’«»0123456789`;
  const jeux = await Promise.all([
    document.fonts.load(`72px ${ARABE}`, 'بِسۡمِ ٱللَّهِ ٣٤'),
    document.fonts.load(`34px '${police}'`, ech),
    document.fonts.load(`400 34px 'Readex Pro'`, ech),
    ...(langue === 'ar' || langue === 'ur' ? [document.fonts.load(`400 34px 'Readex Pro'`, 'سورة')] : []),
    ...(langue === 'ur' ? [document.fonts.load(`34px 'Noto Nastaliq Urdu'`, 'سورۃ')] : []),
  ]);
  if (!jeux[0].length) throw new Error('La police du Coran n’a pas pu se charger. Recharge la page.');
}

function lignes(texte, police, max, rtl) {
  mesure.font = police; mesure.direction = rtl ? 'rtl' : 'ltr';
  const res = []; let cours = '';
  for (const mot of texte.split(' ').filter(Boolean)) {
    const essai = cours ? `${cours} ${mot}` : mot;
    if (cours && mesure.measureText(essai).width > max) { res.push(cours); cours = mot; } else cours = essai;
  }
  if (cours) res.push(cours);
  // Évite un mot seul sur la dernière ligne.
  if (res.length > 1) {
    const p = res[res.length - 2].split(' '), d = res[res.length - 1];
    if (!d.includes(' ') && p.length > 2) {
      const mot = p.pop();
      if (mesure.measureText(`${mot} ${d}`).width <= max) { res[res.length - 2] = p.join(' '); res[res.length - 1] = `${mot} ${d}`; }
    }
  }
  return res;
}

// Vidéo verticale plein écran : TikTok pose ses boutons à droite et sa légende en bas. Les textes restent en dehors.
const plein = (W, H) => H / W > 1.5;
const largeur = (W, H) => W * (W > H ? 0.8 : plein(W, H) ? 0.76 : 0.86);
const ARABE_D_ABORD = /^[^A-Za-z\u00c0-\u024f]*[\u0600-\u06ff]/;

// Les textes autour des versets, avec leur cadre : [x, y] est le centre, déplaçable au doigt (st.places, par format).
// Chacun peut avoir sa taille (st.tailles, 1 = normale) et sa couleur (st.couleurs, sinon st.couleur).
export const NOMS = { sourate: 'Nom de la sourate', voix: 'Récitateur', message: 'Message', pseudo: 'Pseudo', arabe: 'Texte arabe', traduction: 'Traduction' };
export const TAILLES = [0.5, 3];
export const couleurDe = (st, cle) => st.couleurs?.[cle] || st.couleur;
// Mot récité (st.mots) : « non », « mot » = le mot change de couleur, « suivi » = les mots s'allument au fur et à mesure.
export const couleurMot = (st) => st.couleurs?.mot || (couleurProche(couleurDe(st, 'arabe'), '#f2c14e') ? '#ffffff' : '#f2c14e');
const couleurProche = (a, b) => [1, 3, 5].reduce((s, i) => s + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0) < 130;
// Pour l'écran d'avertissement, c'est l'heure du compte à rebours : l'image change sans arrêt.
export const motA = (page, t) => { if (page?.avert) return Math.max(0, t); if (!page?.mots) return undefined; let i = -1; while (i + 1 < page.mots.length && page.mots[i + 1] <= t) i++; return i; };
const clarte = (c) => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
const encrer = (ctx, c) => { ctx.fillStyle = c; ctx.shadowColor = clarte(c) < 0.3 ? 'rgba(255,255,255,.75)' : 'rgba(0,0,0,.55)'; }; // un texte sombre garde un halo clair
const facteur = (st, cle) => Math.max(TAILLES[0], Math.min(TAILLES[1], st.tailles?.[cle] || 1));
// Cadre de l'image. « arrondi » : toute l'image, coins ronds sur du noir. « bande » : une image couchée, coins ronds, au milieu d'une vidéo verticale noire.
export const CADRES = [['plein', 'Plein'], ['arrondi', 'Coins ronds'], ['bande', 'Bande au milieu']];
export function cadreDe(st, W, H) {
  if (!['arrondi', 'bande'].includes(st.cadre)) return null; const m = Math.min(W, H) * 0.012;
  if (st.cadre === 'bande' && H >= W) { const w = W - 2 * m, h = (w * 9) / 16; return { x: m, y: H * (H / W > 1.5 ? 0.47 : 0.5) - h / 2, w, h, r: h * 0.2, bande: true }; }
  return { x: m, y: m, w: W - 2 * m, h: H - 2 * m, r: Math.min(W, H) * (W > H ? 0.18 : 0.11) };
}
export const enBande = (st, W, H) => !!cadreDe(st, W, H)?.bande;
// En bande, le fond ne remplit que la carte : [x, y, largeur, hauteur] en pixels de la surface.
export function caseFond(st, W, H, k) { const c = cadreDe(st, W, H); return c?.bande ? [Math.floor(c.x * k), Math.floor(c.y * k), Math.ceil((c.w * k) / 2) * 2 + 2, Math.ceil((c.h * k) / 2) * 2 + 2] : null; }
function masquer(ctx, st, W, H) {
  const c = cadreDe(st, W, H); if (!c) return; const { x, y, w, h, r } = c;
  ctx.beginPath(); ctx.rect(-2, -2, W + 4, H + 4); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); ctx.fillStyle = '#000'; ctx.fill('evenodd');
}
const formatDe = (W, H, st) => `${W}x${H}${enBande(st, W, H) ? 'b' : ''}`;
export const placeDe = (st, cle, W, H) => st.places?.[formatDe(W, H, st)]?.[cle];
export function avecPlace(st, cle, W, H, p) {
  const places = st.places, f = formatDe(W, H, st), l = { ...places?.[f] }; if (p) l[cle] = p; else delete l[cle];
  return { ...places, [f]: l };
}
export function blocs(st, W, H) {
  const u = Math.min(W, H) / 1080, max = W * (plein(W, H) ? 0.74 : 0.8), res = [];
  const mesurer = (t, corps) => { mesure.font = `400 ${corps}px 'Readex Pro'`; return mesure.measureText(t).width; };
  const ajouter = (cle, texte, corps, ligne1, alpha, large, normal) => {
    const pas = corps * 1.45, w = Math.min(large, Math.max(...texte.map((l) => mesurer(l, corps)))), h = (texte.length - 1) * pas + corps * 1.25, p = placeDe(st, cle, W, H);
    let x = W / 2, y = ligne1 - corps * 0.95 + h / 2;
    // Un texte déplacé reste toujours entier dans l'image.
    if (p) { x = Math.max(w / 2 + 16 * u, Math.min(W - w / 2 - 16 * u, p[0] * W)); y = Math.max(h / 2 + 16 * u, Math.min(H - h / 2 - 16 * u, p[1] * H)); }
    res.push({ cle, texte, corps, pas, alpha, large, x, y, w, h, base: y - h / 2 + corps * 0.95, couleur: couleurDe(st, cle), echelle: corps / normal });
  };
  // Texte d'une ligne : on peut l'agrandir jusqu'à toucher les bords.
  const ligne = (cle, t, normal, large) => { const f = facteur(st, cle); return f <= 1 ? [normal * f, large] : [Math.min(normal * f, normal * Math.max(1, (W * 0.92) / mesurer(t, normal))), Math.max(large, W * 0.92)]; };
  const haut = [['sourate', st.titre && st.titreTexte], ['voix', st.voixTexte]].filter(([, t]) => t), ch = (H > W ? 36 : 32) * u;
  const carte = enBande(st, W, H) ? cadreDe(st, W, H) : null;
  let y = carte ? carte.y - 46 * u - (haut.length - 1) * 1.5 * ch : H > W ? H * 0.135 : H * 0.085 - (haut.length - 1) * 0.55 * ch * 1.5, avant = 0;
  for (const [cle, t] of haut) { const [c, large] = ligne(cle, t, ch, W * 0.86); y += avant ? avant * 0.3 + ch * 0.25 + c * 0.95 : (c - ch) * 0.95; ajouter(cle, [t], c, y, 0.85, large, ch); avant = c; }
  const pseudo = st.montrePseudo ? (st.signature || '').trim() : '', message = st.montreMessage ? (st.message || '').trim() : '';
  const pied = carte ? carte.y + carte.h + (message ? 200 : 78) * u : H * (plein(W, H) ? 0.785 : H > W ? 0.86 : 0.94);
  const [cp, lp] = pseudo ? ligne('pseudo', pseudo, 28 * u, max) : [0, 0];
  if (message) {
    const normal = (plein(W, H) ? 34 : 32) * u, f = facteur(st, 'message'), large = f > 1 ? Math.min(W * 0.92, max * f) : max; let corps = normal * f, texte;
    // Un message agrandi grandit d'abord en largeur, puis passe à la ligne ; il ne prend jamais plus de la moitié de l'image.
    for (;;) { texte = message.split('\n').flatMap((l) => lignes(l, `400 ${corps}px 'Readex Pro'`, large, ARABE_D_ABORD.test(l))); if (f <= 1 || corps <= normal || texte.length * corps * 1.45 < H * 0.5) break; corps = Math.max(normal, corps * 0.95); }
    ajouter('message', texte, corps, pied - (pseudo ? 54 * u + (cp - 28 * u) * 0.95 : 0) - (corps - normal) * 0.3 - (texte.length - 1) * corps * 1.45, 0.95, large, normal);
  }
  if (pseudo) ajouter('pseudo', [pseudo], cp, pied, 0.7, lp, 28 * u);
  return res;
}
// Cadres de l'arabe et de la traduction affichés, pour les choisir sur l'aperçu.
export function cadresVersets(page, st, W, H) {
  if (!page || page.avert) return [];
  const z = zone(st, W, H), y = (z.haut + z.bas - page.haut) / 2, large = (l, police) => { mesure.font = police; return Math.max(...l.map((x) => mesure.measureText(x).width)); };
  const res = [{ cle: 'arabe', x: W / 2, y: y + page.ha / 2, w: large(page.ar, `${page.ta}px ${ARABE}`), h: page.ha }];
  if (page.tr.length) res.push({ cle: 'traduction', x: W / 2, y: y + page.ha + page.ta * 0.42 + page.ht / 2, w: large(page.tr, `${page.tt}px ${policeTrad(st)}`), h: page.ht });
  return res;
}
// Place laissée aux versets : entre les textes du dessus et ceux du dessous, pour qu'aucun verset ne passe sur un texte.
export function zone(st, W, H) {
  const u = Math.min(W, H) / 1080, p = placeDe(st, 'versets', W, H), l = blocs(st, W, H);
  const carte = enBande(st, W, H) ? cadreDe(st, W, H) : null; if (carte && !p) return { haut: carte.y + carte.h * 0.08, bas: carte.y + carte.h * 0.92 };
  const limites = (haut, bas, dessus, dessous) => {
    for (const b of l) { if (dessus(b.y)) haut = Math.max(haut, b.y + b.h / 2 + 16 * u); else if (dessous(b.y)) bas = Math.min(bas, b.y - b.h / 2 - 34 * u); }
    return [haut, bas];
  };
  const [haut, bas] = limites(H * (H > W ? 0.2 : 0.13), H * (H > W ? 0.8 : 0.87), (y) => y < H * 0.38, (y) => y > H * 0.62);
  if (!p) return bas - haut < H * 0.3 ? { haut: H * 0.35, bas: H * 0.65 } : { haut, bas };
  if (carte) { const y = p[1] * H, m = carte.h * 0.42; return { haut: y - m, bas: y + m }; }
  const mini = H * 0.16, y = Math.max(mini + 16 * u, Math.min(H - mini - 16 * u, p[1] * H));
  const [a, b] = limites(16 * u, H - 16 * u, (v) => v < y, (v) => v >= y), m = Math.max(mini, Math.min(y - a, b - y, (bas - haut) / 2));
  return { haut: y - m, bas: y + m };
}

function composer(bloc, st, W, H, ech) {
  const large = largeur(W, H), k = enBande(st, W, H) ? 0.62 : 1;
  const ta = st.tailleArabe * ech * k, tt = st.tailleTrad * ech * k;
  const ar = lignes(bloc.ar, `${ta}px ${ARABE}`, large, true);
  const tr = st.trad !== 'aucune' && bloc.tr ? lignes(bloc.tr, `${tt}px ${policeTrad(st)}`, large * 0.96, st.sensTrad === 'rtl') : [];
  const ha = ar.length * ta * 1.72, ht = tr.length * tt * pasTrad(st);
  return { ar, tr, ta, tt, ha, ht, haut: ha + (tr.length ? ta * 0.42 : 0) + ht };
}

// Écran d'avertissement, avant la récitation : la première ligne en grand, les suivantes plus petites.
function composerAvert({ texte, duree }, st, W, H) {
  const u = Math.min(W, H) / 1080, large = largeur(W, H), t = texte.split('\n').map((x) => x.trim()).filter(Boolean), eclair = duree <= 1; if (eclair) t.length = Math.min(t.length, 1); // en une seconde, on ne lit que la première ligne
  const carte = enBande(st, W, H) ? cadreDe(st, W, H) : null; // en bande, tout tient dans la carte
  for (let k = carte ? 0.8 : 1; ; k *= 0.92) {
    const l = []; let y = (eclair ? 300 : 218) * u * k; // place du triangle ou du compte à rebours
    t.forEach((x, i) => { const corps = (i ? 38 : eclair ? 70 : 58) * u * k, rtl = ARABE_D_ABORD.test(x); if (i) y += corps * 0.75; for (const ligne of lignes(x, `${corps}px ${policeTrad(st)}`, large, rtl)) { y += corps * (rtl && st.sensTrad === 'rtl' ? 1.9 : 1.42); l.push({ t: ligne, corps, y, rtl, alpha: i ? 0.85 : 1 }); } });
    if (y < (carte ? carte.h * 0.82 : H * 0.62) || k < 0.4) return { avert: true, eclair, lignes: l, haut: y, rayon: 78 * u * k, ar: [], tr: [], atomes: [1], premier: 0, t0: 0, t1: duree };
  }
}
function dessinerAvert(ctx, page, st, W, H) {
  ctx.save(); const sombre = clarte(st.couleur) < 0.3, haut = (enBande(st, W, H) ? cadreDe(st, W, H).y + (cadreDe(st, W, H).h - page.haut) / 2 : (H - page.haut) / 2);
  ctx.fillStyle = sombre ? 'rgba(255,255,255,.4)' : 'rgba(0,0,0,.42)'; ctx.fillRect(0, 0, W, H); // le fond s'efface derrière le texte
  ctx.textAlign = 'center';
  encrer(ctx, st.couleur);
  for (const l of page.lignes) { ctx.globalAlpha = l.alpha; ctx.direction = l.rtl ? 'rtl' : 'ltr'; ctx.font = `${l.corps}px ${policeTrad(st)}`; ctx.shadowBlur = l.corps * 0.3; ctx.fillText(l.t, W / 2, haut + l.y); }
  ctx.restore();
}

// Avertissement d'une seconde : un triangle « attention » doré, sans compte à rebours.
function dessinerTriangle(ctx, page, st, W, H) {
  const or = clarte(st.couleur) < 0.3 ? st.couleur : '#f2c14e', c = page.rayon * 1.5, x = W / 2, y = (enBande(st, W, H) ? cadreDe(st, W, H).y + (cadreDe(st, W, H).h - page.haut) / 2 : (H - page.haut) / 2) + c * 1.02;
  ctx.save(); encrer(ctx, or); ctx.strokeStyle = or; ctx.shadowBlur = c * 0.1; ctx.lineWidth = c * 0.13; ctx.lineJoin = ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y - c * 0.9); ctx.lineTo(x + c * 1.02, y + c * 0.85); ctx.lineTo(x - c * 1.02, y + c * 0.85); ctx.closePath(); ctx.stroke();
  ctx.lineWidth = c * 0.17; ctx.beginPath(); ctx.moveTo(x, y - c * 0.28); ctx.lineTo(x, y + c * 0.24); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y + c * 0.56, c * 0.105, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}

// Compte à rebours au-dessus du texte : un chiffre par seconde, dans un anneau qui se vide. t : secondes écoulées.
function dessinerChrono(ctx, page, st, W, H, t) {
  if (page.eclair) { dessinerTriangle(ctx, page, st, W, H); return; }
  const or = clarte(st.couleur) < 0.3 ? st.couleur : '#f2c14e', r = page.rayon, x = W / 2, y = (enBande(st, W, H) ? cadreDe(st, W, H).y + (cadreDe(st, W, H).h - page.haut) / 2 : (H - page.haut) / 2) + r * 1.08, reste = Math.max(0, page.t1 - t), n = Math.max(1, Math.ceil(reste - 1e-6)), passe = n - reste;
  ctx.save(); encrer(ctx, or); ctx.strokeStyle = or; ctx.shadowBlur = r * 0.12; ctx.lineWidth = r * 0.075; ctx.lineCap = 'round';
  const alpha = ctx.globalAlpha; ctx.globalAlpha = alpha * 0.24; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = alpha;
  if (reste > 0.02) { ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2 + Math.PI * 2 * (1 - reste / page.t1), Math.PI * 1.5); ctx.stroke(); }
  const saut = n < Math.ceil(page.t1) ? 1 + 0.16 * Math.max(0, 1 - passe / 0.28) ** 2 : 1; // le chiffre qui arrive est un peu plus grand, puis se pose
  ctx.translate(x, y); ctx.scale(saut, saut); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.direction = 'ltr'; ctx.font = `400 ${r * 1.12}px 'Readex Pro'`;
  const m = ctx.measureText(String(n)); ctx.fillText(String(n), 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); ctx.restore();
}

const ARRET = /[\u06D6\u06D7\u06D8\u06DA\u06DB]/;
// Durée de lecture relative : lettres, allongements (maddah) et arrêt final.
const poidsLecture = (t) => nbLettres(t) + 2.5 * (t.match(/\u0653/g) || []).length + 3;

// Répartit la traduction sur les pages, en préférant les fins de phrase.
function repartir(texte, parts) {
  const mots = texte.split(' '), n = parts.length, long = texte.length + 1, res = [];
  const cumul = []; let s = 0; for (const m of mots) { s += m.length + 1; cumul.push(s / long); }
  let d = 0, cible = 0;
  for (let k = 0; k < n; k++) {
    cible += parts[k]; let choix = mots.length;
    if (k < n - 1) {
      let mieux = Infinity;
      for (let i = d + 1; i <= mots.length - (n - k - 1); i++) {
        const m = mots[i - 1], c = Math.abs(cumul[i - 1] - cible) - (/[.;:!?]["»)]*$/.test(m) ? 0.4 : /,$/.test(m) ? 0.15 : 0) / n;
        if (c < mieux) { mieux = c; choix = i; }
      }
    }
    res.push(mots.slice(d, choix).join(' ')); d = choix;
  }
  return res;
}

// Aligne les phrases de la traduction sur les portions du verset (méthode de Gale et Church) :
// on cherche la suite d'associations dont les longueurs se correspondent le mieux.
function aligner(portions, texte, limites) {
  const mots = texte.split(' '), fins = [];
  mots.forEach((m, i) => { if (/[.;:!?…]["”»)\]]*$/.test(m) && i < mots.length - 1 && !/^\d+\.$/.test(m)) fins.push(i + 1); });
  fins.push(mots.length);
  const F = fins.map((f, i) => mots.slice(i ? fins[i - 1] : 0, f).join(' ').length + 1);
  const n = portions.length, m = F.length, c = F.reduce((x, y) => x + y, 0) / portions.reduce((x, y) => x + y, 0);
  const types = [[1, 1, 0], [1, 2, 1.8], [2, 1, 1.8], [1, 3, 3.4], [3, 1, 3.4], [2, 2, 3.6], [2, 3, 5], [3, 2, 5], [4, 1, 5.5], [1, 4, 5.5], [1, 0, 7], [0, 1, 7]];
  const D = Array.from({ length: n + 1 }, () => Array(m + 1).fill(Infinity)), P = D.map((l) => l.map(() => null)); D[0][0] = 0;
  const som = (t, i, k) => { let x = 0; for (let j = i; j < i + k; j++) x += t[j]; return x; };
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    if (D[i][j] === Infinity) continue;
    for (const [x, y, prix] of types) {
      if (i + x > n || j + y > m) continue;
      const A = som(portions, i, x) * c, B = som(F, j, y), e = D[i][j] + prix + ((B - A) ** 2) / (2 * 9 * (A + 8));
      if (e < D[i + x][j + y]) { D[i + x][j + y] = e; P[i + x][j + y] = [i, j]; }
    }
  }
  if (D[n][m] === Infinity) return null;
  const bornes = new Map(); let i = n, j = m;
  while (i || j) { bornes.set(i, j); [i, j] = P[i][j]; } bornes.set(0, 0);
  const coupe = (k) => {
    if (bornes.has(k)) { const f = bornes.get(k); return f ? fins[f - 1] : 0; }
    // La coupure tombe au milieu d'une association : au prorata, si possible sur une virgule.
    let g = k, d = k; while (!bornes.has(g)) g--; while (!bornes.has(d)) d++;
    const m0 = bornes.get(g) ? fins[bornes.get(g) - 1] : 0, m1 = fins[bornes.get(d) - 1];
    const vise = som(portions, g, k - g) / som(portions, g, d - g), long = mots.slice(m0, m1).join(' ').length;
    let choix = m0 + 1, mieux = Infinity, x = 0;
    for (let w = m0 + 1; w < m1; w++) { x += mots[w - 1].length + 1; const e = Math.abs(x / long - vise) - (/[,.;:!?]["»)]*$/.test(mots[w - 1]) ? 0.12 : 0); if (e < mieux) { mieux = e; choix = w; } }
    return choix;
  };
  const pts = limites.map(coupe), res = [0, ...pts, mots.length];
  const morceaux = res.slice(1).map((f, k) => mots.slice(res[k], f).join(' '));
  return morceaux.every(Boolean) ? morceaux : null;
}

// Un verset court tient sur une page. Un verset long est découpé aux signes de pause du Coran.
export function paginer(seg, st, W, H) {
  if (seg.avert) return [composerAvert(seg, st, W, H)];
  const ar = seg.num ? `${seg.ar}\u00a0${enArabe(seg.num)}` : seg.ar;
  const tr = seg.num && st.numero ? `${seg.num}${st.sensTrad === 'rtl' ? '\u06d4' : '.'} ${seg.tr}` : seg.tr;
  const z = zone(st, W, H), max = z.bas - z.haut, debout = H >= W && !enBande(st, W, H), nbMax = st.decouper ? (debout ? 3 : 2) : 99;
  const entier = (ech) => ({ ...composer({ ar, tr }, st, W, H, ech), atomes: [1] });
  for (const ech of st.decouper ? [1, 0.9] : [1, 0.92, 0.84, 0.76, 0.68, 0.6]) {
    const c = entier(ech);
    if (c.haut <= max && c.ar.length <= nbMax) return [{ ...c, premier: 0 }];
  }
  const mots = ar.split(' '), taille = `${st.tailleArabe * 0.9 * (enBande(st, W, H) ? 0.62 : 1)}px ${ARABE}`, large = largeur(W, H);
  const nbLignes = (i, j) => lignes(mots.slice(i, j).join(' '), taille, large, true).length;
  const limite = st.decouper ? nbMax : debout ? 6 : 4;
  // Points de coupe : signes de pause, puis (phrases trop longues) avant une conjonction.
  let points = [0]; mots.forEach((m, i) => { if (ARRET.test(m) && i < mots.length - 1) points.push(i + 1); }); points.push(mots.length);
  const fins = new Set(points);
  for (let k = 1; k < points.length; k++) {
    const i = points[k - 1], j = points[k];
    if (nbLignes(i, j) > limite + 1) {
      const milieu = (i + j) / 2; let choix = Math.round(milieu), mieux = Infinity;
      for (let x = i + 2; x < j - 1; x++) { const c = Math.abs(x - milieu) / (j - i) - (/^[وف]/.test(mots[x]) ? 0.15 : 0); if (c < mieux) { mieux = c; choix = x; } }
      if (choix > i && choix < j) { points.splice(k, 0, choix); k--; }
    }
  }
  const m = points.length, lettres = points.slice(1).map((p, k) => poidsLecture(mots.slice(points[k], p).join(' ')) - (fins.has(p) ? 0 : 3));
  const total = lettres.reduce((x, y) => x + y, 0), cible = total / Math.max(1, Math.ceil(nbLignes(0, mots.length) / limite));
  const cout = Array(m).fill(Infinity), de = Array(m).fill(0); cout[0] = 0;
  for (let j = 1; j < m; j++) {
    let l = 0;
    for (let i = j - 1; i >= 0; i--) {
      l += lettres[i]; const nl = nbLignes(points[i], points[j]);
      if (nl > limite + 1 && i < j - 1) break;
      const c = cout[i] + (nl > limite ? 0.5 : 0) + ((l - cible) / cible) ** 2 + 0.15 + (fins.has(points[j]) ? 0 : 0.8);
      if (c < cout[j]) { cout[j] = c; de[j] = i; }
    }
  }
  const coupes = []; for (let j = m - 1; j > 0; j = de[j]) coupes.unshift([de[j], j]);
  const atomes = coupes.map(([i, j]) => lettres.slice(i, j));
  const longueurs = points.slice(1).map((p, k) => nbLettres(mots.slice(points[k], p).join(' ')));
  const pt = (tr && aligner(longueurs, tr, coupes.slice(1).map(([i]) => i))) || repartir(tr, atomes.map((a) => a.reduce((x, y) => x + y, 0) / total));
  const textes = coupes.map(([i, j]) => mots.slice(points[i], points[j]).join(' '));
  let pages;
  for (const ech of [0.9, 0.82, 0.74, 0.66, 0.58]) {
    pages = textes.map((t, k) => ({ ...composer({ ar: t, tr: pt[k] }, st, W, H, ech), atomes: atomes[k], premier: points[coupes[k][0]] }));
    if (pages.every((p) => p.haut <= max)) break;
  }
  return pages;
}

// Une ligne d'arabe mot par mot (les lettres ne se lient pas d'un mot à l'autre) : etat(i) → [couleur, opacité].
function dessinerMots(ctx, ligne, x, y, i0, etat) {
  const nets = [], l = ligne.split(' '), droite = x + ctx.measureText(ligne).width / 2; ctx.textAlign = 'right';
  l.forEach((mot, i) => {
    const [m, num] = mot.split('\u00a0'), d = droite - (i ? ctx.measureText(`${l.slice(0, i).join(' ')} `).width : 0), [couleur, alpha, num0] = etat(i0 + i);
    const tracer = () => { ctx.fillStyle = couleur; ctx.fillText(m, d, y); if (num) { ctx.fillStyle = num0; ctx.fillText(num, d - ctx.measureText(`${m}\u00a0`).width, y); } };
    encrer(ctx, couleur); ctx.globalAlpha = alpha; tracer(); if (alpha === 1) nets.push(tracer);
  });
  ctx.shadowColor = 'transparent'; ctx.globalAlpha = 1; for (const f of nets) f(); // l'ombre d'un mot ne doit pas ternir son voisin
  ctx.textAlign = 'center'; ctx.globalAlpha = 1; return i0 + l.length;
}
// mot : indice du mot récité dans la page (-1 avant le premier), ou undefined. quoi : « ar », « tr », ou les deux.
function dessinerPage(ctx, page, st, W, H, mot, quoi) {
  ctx.save();
  const normal = couleurDe(st, 'arabe'), fort = couleurMot(st);
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; encrer(ctx, normal);
  const z = zone(st, W, H); let y = (z.haut + z.bas - page.haut) / 2, n = 0;
  if (quoi !== 'tr') {
    ctx.direction = 'rtl'; ctx.font = `${page.ta}px ${ARABE}`; ctx.shadowBlur = page.ta * 0.22;
    const etat = st.mots === 'suivi' ? (i) => [normal, i <= mot ? 1 : 0.36, normal] : (i) => [i === mot ? fort : normal, 1, normal];
    for (const l of page.ar) { if (mot === undefined) ctx.fillText(l, W / 2, y + page.ta * 1.16); else n = dessinerMots(ctx, l, W / 2, y + page.ta * 1.16, n, etat); y += page.ta * 1.72; }
  } else y += page.ha;
  if (page.tr.length && quoi !== 'ar') {
    y += page.ta * 0.42; encrer(ctx, couleurDe(st, 'traduction'));
    ctx.direction = st.sensTrad ?? 'ltr'; ctx.font = `${page.tt}px ${policeTrad(st)}`; ctx.shadowBlur = page.tt * 0.35; ctx.globalAlpha = 0.94;
    for (const l of page.tr) { ctx.fillText(l, W / 2, y + page.tt * (st.sensTrad === 'rtl' ? 1.3 : 1)); y += page.tt * pasTrad(st); }
  }
  ctx.restore();
}

function dessinerFixe(ctx, st, W, H) {
  ctx.save();
  ctx.textAlign = 'center'; ctx.shadowBlur = 10;
  const u = Math.min(W, H) / 1080;
  for (const b of blocs(st, W, H)) {
    encrer(ctx, b.couleur); ctx.globalAlpha = b.alpha; ctx.font = `400 ${b.corps}px 'Readex Pro'`;
    b.texte.forEach((l, i) => { ctx.direction = ARABE_D_ABORD.test(l) ? 'rtl' : 'ltr'; ctx.fillText(l, b.x, b.base + i * b.pas, b.large); });
  }
  ctx.restore();
}

// Garde les calques de texte déjà dessinés : seules les images de fond changent à chaque image.
export class Peintre {
  constructor(W, H, echelle = 1) {
    this.W = W; this.H = H; this.k = echelle;
    this.w = Math.round(W * echelle); this.h = Math.round(H * echelle);
    this.calques = new Map(); this.socle = null; this.tout = null; this.libres = []; // libres : surfaces à réutiliser, pour ne pas en créer à chaque passage
  }
  calque(dessin) {
    const c = this.libres.pop() ?? document.createElement('canvas'); c.width = this.w; c.height = this.h; // redonner la taille efface tout
    const x = c.getContext('2d'); x.scale(this.k, this.k); dessin(x); return c;
  }
  vider() { const a = this.annonce; for (const c of new Set([...this.calques.values(), this.socle, this.tout?.c, this.anime?.c, a?.voile, a?.fixe, a?.texte])) if (c && this.libres.length < 5) this.libres.push(c); this.calques.clear(); this.vue = this.socle = this.tout = this.anime = this.annonce = null; }
  // Assombrissement et textes sont réunis d'avance en un seul calque : deux dessins par image au lieu de quatre.
  // mot : indice du mot récité (undefined si le réglage est coupé). Seul l'arabe est redessiné quand il change.
  peindre(ctx, st, page, alpha, fond, mot) {
    ctx.globalAlpha = 1;
    if (fond) { const c = caseFond(st, this.W, this.H, this.k); if (c) { ctx.save(); ctx.translate(c[0], c[1]); fond(ctx, c[2], c[3]); ctx.restore(); ctx.globalAlpha = 1; } else fond(ctx, this.w, this.h); } else ctx.clearRect(0, 0, this.w, this.h); // aperçu : le fond est affiché derrière la toile
    const voiler = (x) => { if (st.voile) { x.fillStyle = `rgba(0,0,0,${st.voile / 100})`; x.fillRect(0, 0, this.W, this.H); } masquer(x, st, this.W, this.H); };
    if (page?.avert) { // les textes de la vidéo n'apparaissent qu'au moment où l'avertissement s'efface
      if (this.annonce?.page !== page) this.annonce = { page, voile: this.calque(voiler), fixe: this.calque((x) => dessinerFixe(x, st, this.W, this.H)), texte: this.calque((x) => dessinerAvert(x, page, st, this.W, this.H)) };
      const a = this.annonce; ctx.drawImage(a.voile, 0, 0); if (alpha < 1) { ctx.globalAlpha = 1 - alpha; ctx.drawImage(a.fixe, 0, 0); } if (alpha > 0) { ctx.globalAlpha = alpha; ctx.drawImage(a.texte, 0, 0); ctx.save(); ctx.scale(this.k, this.k); dessinerChrono(ctx, page, st, this.W, this.H, mot ?? 0); ctx.restore(); } ctx.globalAlpha = 1; return;
    }
    this.socle ||= this.calque((x) => { voiler(x); dessinerFixe(x, st, this.W, this.H); });
    if (!page || alpha <= 0) { ctx.drawImage(this.socle, 0, 0); return; }
    if (alpha >= 1) {
      if (!fond && (this.vue?.page !== page || this.vue.mot !== mot)) { this.vue = { page, mot }; ctx.drawImage(this.socle, 0, 0); ctx.drawImage(this.texte(page, st, mot), 0, 0); return; } // aperçu : dessiné une seule fois, inutile de réunir les calques
      if (this.tout?.page !== page || this.tout.mot !== mot) {
        const c = this.tout?.c || this.calque(() => {}), x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.w, this.h);
        x.drawImage(this.socle, 0, 0); x.drawImage(this.texte(page, st, mot), 0, 0); this.tout = { page, mot, c };
      }
      ctx.drawImage(this.tout.c, 0, 0); return;
    }
    ctx.drawImage(this.socle, 0, 0); ctx.globalAlpha = alpha; ctx.drawImage(this.texte(page, st, mot), 0, 0); ctx.globalAlpha = 1;
  }
  texte(page, st, mot) {
    let c = this.calques.get(page);
    if (!c) {
      c = this.calque((x) => dessinerPage(x, page, st, this.W, this.H, undefined, page.mots ? 'tr' : ''));
      this.calques.set(page, c);
      if (this.calques.size > 2) this.calques.delete(this.calques.keys().next().value);
    }
    if (!page.mots) return c;
    if (this.anime?.page !== page || this.anime.mot !== mot) {
      const a = this.anime?.c || this.calque(() => {}), x = a.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.w, this.h); x.drawImage(c, 0, 0); x.scale(this.k, this.k);
      dessinerPage(x, page, st, this.W, this.H, mot ?? -1, 'ar'); this.anime = { page, mot, c: a };
    }
    return this.anime.c;
  }
}
export function opacite(t, page) {
  const f = Math.min(FONDU, (page.t1 - page.t0) / 4);
  if (page.avert) return Math.max(0, Math.min(1, (page.t1 - t) / f)); // lisible dès la première image
  return Math.max(0, Math.min(1, (t - page.t0) / f, (page.t1 - t) / f));
}

// Remplit la surface sans déformer l'image.
export function couvrir(ctx, src, sw, sh, w, h, zoom = 1, sujet = 0.5) {
  const e = Math.max(w / sw, h / sh) * zoom;
  ctx.drawImage(src, Math.min(0, Math.max(w - sw * e, w / 2 - sw * e * sujet)), (h - sh * e) / 2, sw * e, sh * e);
}
