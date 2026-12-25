// Mise en page et dessin d'une image de la vidéo. Le même code sert à l'aperçu et au MP4.
import { enArabe, nbLettres } from './donnees.js?v=8';

export const FORMATS = { '9:16': [1080, 1920], '16:9': [1920, 1080], '1:1': [1080, 1080], '4:5': [1080, 1350] };
export const POLICES = [['Readex Pro', 'Moderne'], ['EB Garamond', 'Livre'], ['Marcellus', 'Élégante'], ['Cinzel', 'Gravée']];
const ARABE = "'Uthmanic Hafs'";
const FONDU = 0.35;

const mesure = (typeof document !== 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(1, 1)).getContext('2d');

export async function chargerPolices(police, texte = '') {
  const ech = `${texte} éèêçàûîïœ’«»0123456789`;
  const jeux = await Promise.all([
    document.fonts.load(`72px ${ARABE}`, 'بِسۡمِ ٱللَّهِ ٣٤'),
    document.fonts.load(`34px '${police}'`, ech),
    document.fonts.load(`400 34px 'Readex Pro'`, ech),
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

// Bas de la vidéo : le message, puis le pseudo. « bas » est la limite que les versets ne dépassent pas.
function pied(st, W, H) {
  const u = Math.min(W, H) / 1080, base = H * (plein(W, H) ? 0.785 : H > W ? 0.86 : 0.94), corps = (plein(W, H) ? 34 : 32) * u, pas = corps * 1.45;
  const pseudo = st.montrePseudo ? (st.signature || '').trim() : '', message = st.montreMessage ? (st.message || '').trim() : '', max = W * (plein(W, H) ? 0.74 : 0.8);
  const texte = message ? message.split('\n').flatMap((l) => lignes(l, `400 ${corps}px 'Readex Pro'`, max, ARABE_D_ABORD.test(l))) : [];
  const fin = pseudo ? base - 54 * u : base, debut = fin - (texte.length - 1) * pas, limite = H * (H > W ? 0.8 : 0.87);
  return { u, base, corps, pas, max, pseudo, texte, debut, bas: Math.min(limite, texte.length ? debut - corps - 34 * u : pseudo ? base - 60 * u : limite) };
}
export const zone = (st, W, H) => ({ haut: H * (H > W ? 0.2 : 0.13), bas: pied(st, W, H).bas });

function composer(bloc, st, W, H, ech) {
  const large = largeur(W, H);
  const ta = st.tailleArabe * ech, tt = st.tailleTrad * ech;
  const ar = lignes(bloc.ar, `${ta}px ${ARABE}`, large, true);
  const tr = st.trad !== 'aucune' && bloc.tr ? lignes(bloc.tr, `${tt}px '${st.police}'`, large * 0.96, false) : [];
  const ha = ar.length * ta * 1.72, ht = tr.length * tt * 1.42;
  return { ar, tr, ta, tt, ha, ht, haut: ha + (tr.length ? ta * 0.42 : 0) + ht };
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
  const ar = seg.num ? `${seg.ar}\u00a0${enArabe(seg.num)}` : seg.ar;
  const tr = seg.num && st.numero ? `${seg.num}. ${seg.tr}` : seg.tr;
  const z = zone(st, W, H), max = z.bas - z.haut, nbMax = st.decouper ? (H >= W ? 3 : 2) : 99;
  const entier = (ech) => ({ ...composer({ ar, tr }, st, W, H, ech), atomes: [1] });
  for (const ech of st.decouper ? [1, 0.9] : [1, 0.92, 0.84, 0.76, 0.68, 0.6]) {
    const c = entier(ech);
    if (c.haut <= max && c.ar.length <= nbMax) return [c];
  }
  const mots = ar.split(' '), taille = `${st.tailleArabe * 0.9}px ${ARABE}`, large = largeur(W, H);
  const nbLignes = (i, j) => lignes(mots.slice(i, j).join(' '), taille, large, true).length;
  const limite = st.decouper ? nbMax : H >= W ? 6 : 4;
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
    pages = textes.map((t, k) => ({ ...composer({ ar: t, tr: pt[k] }, st, W, H, ech), atomes: atomes[k] }));
    if (pages.every((p) => p.haut <= max)) break;
  }
  return pages;
}

function dessinerPage(ctx, page, st, W, H) {
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = st.couleur;
  ctx.shadowColor = 'rgba(0,0,0,.55)';
  const z = zone(st, W, H); let y = (z.haut + z.bas - page.haut) / 2;
  ctx.direction = 'rtl'; ctx.font = `${page.ta}px ${ARABE}`; ctx.shadowBlur = page.ta * 0.22;
  for (const l of page.ar) { ctx.fillText(l, W / 2, y + page.ta * 1.16); y += page.ta * 1.72; }
  if (page.tr.length) {
    y += page.ta * 0.42;
    ctx.direction = 'ltr'; ctx.font = `${page.tt}px '${st.police}'`; ctx.shadowBlur = page.tt * 0.35; ctx.globalAlpha = 0.94;
    for (const l of page.tr) { ctx.fillText(l, W / 2, y + page.tt); y += page.tt * 1.42; }
  }
  ctx.restore();
}

function dessinerFixe(ctx, st, W, H) {
  ctx.save();
  ctx.textAlign = 'center'; ctx.fillStyle = st.couleur; ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 10;
  const u = Math.min(W, H) / 1080;
  // En haut : la sourate, puis le récitateur dessous.
  const haut = [st.titre && st.titreTexte, st.voixTexte].filter(Boolean);
  const corps = (H > W ? 36 : 32) * u;
  haut.forEach((t, i) => {
    ctx.globalAlpha = 0.85; ctx.font = `400 ${corps}px 'Readex Pro'`;
    ctx.fillText(t, W / 2, (H > W ? H * 0.135 : H * 0.085) + (i - (H > W ? 0 : haut.length - 1) * 0.55) * corps * 1.5, W * 0.86);
  });
  const p = pied(st, W, H);
  ctx.globalAlpha = 0.95; ctx.font = `400 ${p.corps}px 'Readex Pro'`;
  p.texte.forEach((l, i) => { ctx.direction = ARABE_D_ABORD.test(l) ? 'rtl' : 'ltr'; ctx.fillText(l, W / 2, p.debut + i * p.pas, p.max); });
  if (p.pseudo) { ctx.direction = 'ltr'; ctx.globalAlpha = 0.7; ctx.font = `400 ${28 * u}px 'Readex Pro'`; ctx.fillText(p.pseudo, W / 2, p.base, p.max); }
  ctx.restore();
}

// Garde les calques de texte déjà dessinés : seules les images de fond changent à chaque image.
export class Peintre {
  constructor(W, H, echelle = 1) {
    this.W = W; this.H = H; this.k = echelle;
    this.w = Math.round(W * echelle); this.h = Math.round(H * echelle);
    this.calques = new Map(); this.fixe = null;
  }
  calque(dessin) {
    const c = document.createElement('canvas'); c.width = this.w; c.height = this.h;
    const x = c.getContext('2d'); x.scale(this.k, this.k); dessin(x); return c;
  }
  vider() { this.calques.clear(); this.fixe = null; }
  peindre(ctx, st, page, alpha, fond) {
    ctx.globalAlpha = 1;
    fond(ctx, this.w, this.h);
    if (st.voile) { ctx.fillStyle = `rgba(0,0,0,${st.voile / 100})`; ctx.fillRect(0, 0, this.w, this.h); }
    this.fixe ||= this.calque((x) => dessinerFixe(x, st, this.W, this.H));
    ctx.drawImage(this.fixe, 0, 0);
    if (page && alpha > 0) {
      let c = this.calques.get(page);
      if (!c) {
        c = this.calque((x) => dessinerPage(x, page, st, this.W, this.H));
        this.calques.set(page, c);
        if (this.calques.size > 3) this.calques.delete(this.calques.keys().next().value);
      }
      ctx.globalAlpha = alpha; ctx.drawImage(c, 0, 0); ctx.globalAlpha = 1;
    }
  }
}

export function opacite(t, page) {
  const f = Math.min(FONDU, (page.t1 - page.t0) / 4);
  return Math.max(0, Math.min(1, (t - page.t0) / f, (page.t1 - t) / f));
}

// Remplit la surface sans déformer l'image.
export function couvrir(ctx, src, sw, sh, w, h, zoom = 1, sujet = 0.5) {
  const e = Math.max(w / sw, h / sh) * zoom;
  ctx.drawImage(src, Math.min(0, Math.max(w - sw * e, w / 2 - sw * e * sujet)), (h - sh * e) / 2, sw * e, sh * e);
}
