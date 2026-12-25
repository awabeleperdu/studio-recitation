// Recherche tolérante : « soudaïs », « sudais » et « السديس » trouvent la même personne.
const plat = (t) => t.normalize('NFD').replace(/[\u0300-\u036f\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed]/g, '').toLowerCase()
  .replace(/[\u0622\u0623\u0625\u0671]/g, 'ا').replace(/\u0629/g, 'ه').replace(/\u0649/g, 'ي').replace(/[^a-z0-9\u0621-\u064a]+/g, ' ').trim();
const colle = (t) => plat(t).replaceAll(' ', '');
// « Squelette » d'un mot : seulement ses consonnes, car les voyelles changent selon la façon de l'écrire.
const os = (mot) => mot.replace(/sh|ch/g, 'x').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/dj/g, 'j').replace(/([dtkg])h/g, '$1').replace(/q/g, 'k').replace(/z/g, 's').replace(/[aeiouyw]/g, '').replace(/(.)\1+/g, '$1');
const ARTICLE = /^(al|el|ar|as|ash|ach|at|az|ad|adh|an|cheikh|sheikh)$/;

export function chercher(liste, question, champs) {
  const q = plat(question); if (!q) return liste;
  const mots = q.split(' '), serre = q.replaceAll(' ', '');
  const exact = liste.filter((x) => { const t = champs(x).map(colle); return t.some((c) => c.includes(serre)) || mots.every((m) => t.some((c) => c.includes(m))); });
  if (exact.length) return exact;
  const cles = mots.filter((m) => !ARTICLE.test(m)).map((m) => [os(m), m.length > 4 && /^[ae]l/.test(m) ? os(m.slice(2)) : '']).filter(([a]) => a.length > 1);
  if (!cles.length) return [];
  return liste.filter((x) => { const t = champs(x).flatMap((c) => plat(c).split(' ')).filter((m) => !ARTICLE.test(m)).map(os); return cles.every(([a, b]) => t.some((o) => o.startsWith(a) || (b.length > 1 && o.startsWith(b)))); });
}
