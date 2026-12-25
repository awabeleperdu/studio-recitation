// Recherche tolérante : « soudaïs », « sudais » et « السديس » trouvent la même personne.
const plat = (t) => t.normalize('NFD').replace(/[\u0300-\u036f\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed'’‘ʿʾ]/g, '').toLowerCase()
  .replace(/[\u0622\u0623\u0625\u0671]/g, 'ا').replace(/\u0629/g, 'ه').replace(/\u0649/g, 'ي').replace(/[^a-z0-9\u0621-\u064a]+/g, ' ').trim();
const colle = (t) => plat(t).replaceAll(' ', '');
// Même son, même écriture : ou = u, ch = sh, q = k, lettres doublées…
const son = (mot) => mot.replace(/sh|ch/g, 'x').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/dj/g, 'j').replace(/([dtkg])h/g, '$1').replace(/q/g, 'k').replace(/ou|oo/g, 'u').replace(/ee|y/g, 'i').replace(/(.)\1+/g, '$1');
// Seulement les consonnes, car les voyelles changent selon la façon de l'écrire.
const os = (mot) => son(mot).replace(/z/g, 's').replace(/[aeiouw]/g, '').replace(/(.)\1+/g, '$1');
const ARTICLE = /^(al|el|ar|as|ash|ach|at|az|ad|adh|an|cheikh|sheikh)$/;
const sansArticle = (t) => { const m = plat(t).split(' '), r = m.filter((x) => !ARTICLE.test(x)); return r.length ? r : m; };

// Nombre de lettres à changer pour passer d'un mot à l'autre.
function ecart(a, b) {
  let l = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(l[j] + 1, n[j - 1] + 1, l[j - 1] + (a[i - 1] !== b[j - 1])); l = n; }
  return l[b.length];
}

// champs(x) donne les textes où chercher ; le premier est le nom, seul comparé « à l'oreille ».
export function chercher(liste, question, champs) {
  const q = plat(question); if (!q) return liste;
  const mots = sansArticle(q), serre = q.replaceAll(' ', ''), noms = new Map(liste.map((x) => [x, sansArticle(champs(x)[0])]));
  const loin = (x) => mots.reduce((s, m) => s + Math.min(...noms.get(x).map((n) => ecart(son(m), son(n)))), 0);
  const ranger = (l) => (serre.length < 3 ? l : l.map((x) => [loin(x), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x));
  const exact = liste.filter((x) => { const t = champs(x).map(colle); return t.some((c) => c.includes(serre)) || mots.every((m) => t.some((c) => c.includes(m))); });
  const oreille = liste.filter((x) => mots.every((m) => {
    const cles = [os(m), m.length > 4 && /^[ae]l/.test(m) ? os(m.slice(2)) : ''].filter((c) => c.length > 1);
    return noms.get(x).some((n) => cles.some((c) => os(n).startsWith(c)) || (m.length > 3 && ecart(son(m), son(n)) < 2));
  }));
  // Un nom identique « à l'oreille » passe aussi devant une simple suite de lettres trouvée ailleurs.
  return ranger([...new Set([...exact, ...(exact.length && exact.some((x) => loin(x) < 2) ? [] : oreille)])]);
}
