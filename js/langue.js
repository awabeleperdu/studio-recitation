// Langues : celle de l'appli (français, anglais, arabe) et celle des textes de la vidéo (celle de la traduction choisie).
// Le code est écrit en français. Dans une autre langue, data/textes.txt donne la traduction de chaque phrase, et un observateur
// remplace les textes au moment où ils arrivent dans la page. Une phrase absente du fichier reste en français.
export const LANGUES = [['fr', 'Français'], ['en', 'English'], ['ar', 'العربية']];
export const langue = globalThis.LANGUE ?? 'fr', LOCALE = { fr: 'fr-FR', en: 'en-GB', ar: 'ar-u-nu-latn' }[langue]; // LANGUE : choisie en tête de index.html
const POS = { en: 1, ar: 2 }, dicos = {};

const net = (t) => t.replace(/[\u00a0\u202f]/g, ' ');
const remplacer = (modele, g) => {
  let i = 0; // {} dans l'ordre, {2} par numéro, {1|un|plusieurs} selon le nombre
  return modele.replace(/\{(\d*)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, n, un, x) => { const v = g[n ? n - 1 : i++] ?? ''; return un === undefined ? v : net(v).trim() === '1' ? un : x; });
};
let lu = null;
export const preparer = () => (lu ||= fetch('data/textes.txt').then((r) => { if (!r.ok) throw new Error(`réponse ${r.status}`); return r.text(); }).then((t) => {
  for (const l of ['en', 'ar']) dicos[l] = { exact: new Map(), motifs: [] };
  for (const ligne of t.split('\n')) {
    if (!ligne || ligne.startsWith('# ')) continue;
    const p = ligne.split(' ¦ '); if (p.length !== 3) continue;
    for (const l of ['en', 'ar']) {
      if (!p[0].includes('{}')) dicos[l].exact.set(net(p[0]), p[POS[l]]);
      else dicos[l].motifs.push([new RegExp(`^${p[0].split('{}').map((x) => net(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.*?)').replace(/(vidéo|programmée|choisi|idée|épisode|hashtag|traite)\(\.\*\?\)/g, '$1([a-z]*)')}$`, 's'), p[POS[l]], p[0].replaceAll('{}', '').length, p[0].endsWith('{}.')]);
    }
  }
  for (const l of ['en', 'ar']) dicos[l].motifs.sort((a, b) => b[2] - a[2]);
}).catch((e) => { lu = null; throw e; }));
/** Noms propres à la langue : sourates (sens anglais, nom arabe) et récitateurs. */
export function ajouterNoms(sourates, recitateurs) {
  for (const s of sourates) { dicos.en?.exact.set(net(s.sens), s.sensEn); dicos.ar?.exact.set(s.nom, s.arabe); }
  for (const r of recitateurs) { const [n, style] = r.nom.split(', '); dicos.ar?.exact.set(n, r.arabe); if (style) dicos.ar?.exact.set(r.nom, `${r.arabe}، ${style === 'mujawwad' ? 'مجوّد' : 'مرتّل'}`); }
}

const HEURE = { en: 'at', ar: 'الساعة' }, UNITES = { en: { Go: 'GB', Mo: 'MB' }, ar: { Go: 'غ.ب', Mo: 'م.ب' } };
function regles(t, l, f) {
  let m;
  if (l === 'ar') {
    if ((m = /^(\d+) s$/.exec(t))) return `${m[1]} ث`;
    if ((m = /^(\d+) min(?: (\d\d))?$/.exec(t))) return `${m[1]} د${m[2] ? ` ${+m[2]} ث` : ''}`;
    if ((m = /^(\d+) h (\d\d)$/.exec(t))) return `${m[1]} س ${+m[2]} د`;
  }
  if ((m = /^([\d,]+) (Go|Mo)$/.exec(t))) return `${m[1].replace(',', '.')} ${UNITES[l][m[2]]}`;
  if ((m = /^(\d+) à (\d+)$/.exec(t))) return l === 'ar' ? `${m[1]} إلى ${m[2]}` : `${m[1]} to ${m[2]}`;
  if ((m = /^(\d+),(\d+)( \D*)?$/.exec(t))) return `${m[1]}.${m[2]}${m[3] ? ` ${f(m[3].trim())}` : ''}`;
  if ((m = /^([^.:;]+) à (\d{1,2}:\d\d)$/.exec(t))) return `${f(m[1])} ${HEURE[l]} ${m[2]}`;
  if ((m = /^(.+) \((\d+)\)$/.exec(t))) { const a = f(m[1]); return a === m[1] ? null : `${a} (${m[2]})`; }
  return null;
}
/** Traduit un texte de l'appli (rend le texte d'origine s'il n'est pas connu). */
export function dire(texte, l = langue) {
  const d = dicos[l]; if (l === 'fr' || !d || !/[A-Za-zÀ-ÿ\d]/.test(texte)) return texte;
  const f = (t) => dire(t, l), t = net(texte).trim(), autour = (r) => texte.match(/^\s*/)[0] + r + texte.match(/\s*$/)[0];
  const connu = (x) => {
    if (d.exact.has(x)) return d.exact.get(x);
    const r = regles(x, l, f); if (r !== null) return r;
    // Un motif très court (« {} et {} »), ou qui finit par « {}. », ne doit pas avaler plusieurs phrases.
    for (const [re, modele, long, point] of d.motifs) { const m = re.exec(x), g = m?.slice(1); if (m && (long >= 8 || !g.some((y) => /[.!?…] /.test(y))) && !(point && /[.!?…] /.test(g.at(-1)))) return remplacer(modele, m.slice(1).map(f)); }
    return null;
  };
  const r = connu(t); if (r !== null) return autour(r);
  // Plusieurs phrases, ou plusieurs éléments séparés par des virgules : on prend chaque fois le plus long morceau connu.
  for (const [coupe, joint, colle] of [[/(?<=[.!?…]) +/, ' ', ' '], [/, /, ', ', l === 'ar' ? '، ' : ', ']]) {
    const p = t.split(coupe), res = []; let vu = false; if (p.length < 2) continue;
    for (let i = 0; i < p.length;) { let j = Math.min(p.length, i ? p.length : p.length - 1), q = null; for (; j > i; j--) { q = connu(p.slice(i, j).join(joint)); if (q !== null) break; } if (q === null) { res.push(f(p[i])); i++; } else { vu = true; res.push(q); i = j; } }
    if (vu) return autour(res.join(colle));
  }
  return texte;
}

// ───────── La page ─────────
const ATTRIBUTS = ['aria-label', 'placeholder', 'title'], fait = new WeakMap(), exclu = (n) => (n.nodeType === 1 ? n : n.parentElement)?.closest('[translate=no],[lang=ar]:not(html),script,style,noscript');
function texte(n) { const v = n.data; if (fait.get(n) === v || exclu(n)) return; const r = dire(v); fait.set(n, r); if (r !== v) n.data = r; }
function attributs(e) { if (exclu(e)) return; for (const a of ATTRIBUTS) { const v = e.getAttribute(a); if (!v) continue; const r = dire(v); if (r !== v && e.dataset[`l${a[0]}`] !== v) { e.dataset[`l${a[0]}`] = r; e.setAttribute(a, r); } } }
function parcourir(n) {
  if (n.nodeType === 3) { texte(n); return; } if (n.nodeType !== 1) return; attributs(n);
  const w = document.createTreeWalker(n, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT); while (w.nextNode()) (w.currentNode.nodeType === 3 ? texte : attributs)(w.currentNode);
}
export async function traduirePage(noms) {
  const racine = document.documentElement;
  try {
    if (langue !== 'fr') {
      await preparer(); noms();
      new MutationObserver((l) => { for (const m of l) { if (m.type === 'childList') m.addedNodes.forEach(parcourir); else if (m.type === 'characterData') texte(m.target); else attributs(m.target); } })
        .observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTS });
      parcourir(racine);
    }
  } finally { racine.classList.remove('attente'); }
}
export function choisirLangue(l) { try { localStorage.setItem('langue', JSON.stringify(l)); } catch { /* stockage indisponible */ } location.reload(); }

// ───────── Textes écrits sur la vidéo et dans la légende ─────────
const LIBELLES = { // sourate, un verset, plusieurs versets, partie, « Traduction »
  fr: ['Sourate {}', 'verset {}', 'versets {} à {}', 'partie {} sur {}', 'Traduction'], en: ['Surah {}', 'verse {}', 'verses {} to {}', 'part {} of {}', 'Translation'],
  ar: ['سورة {}', 'الآية {}', 'الآيات {} إلى {}', 'الجزء {} من {}', 'الترجمة'], es: ['Sura {}', 'aleya {}', 'aleyas {} a {}', 'parte {} de {}', 'Traducción'],
  de: ['Sure {}', 'Vers {}', 'Verse {} bis {}', 'Teil {} von {}', 'Übersetzung'], pt: ['Surata {}', 'versículo {}', 'versículos {} a {}', 'parte {} de {}', 'Tradução'],
  tr: ['{} Suresi', '{}. ayet', '{}-{}. ayetler', 'bölüm {}/{}', 'Meal'], id: ['Surah {}', 'ayat {}', 'ayat {}-{}', 'bagian {} dari {}', 'Terjemahan'],
  ur: ['سورۃ {}', 'آیت {}', 'آیات {} تا {}', 'حصہ {} از {}', 'ترجمہ'], sq: ['Surja {}', 'ajeti {}', 'ajetet {}-{}', 'pjesa {} nga {}', 'Përkthimi'],
  bs: ['Sura {}', 'ajet {}', 'ajeti {}-{}', 'dio {} od {}', 'Prijevod'], so: ['Suuradda {}', 'aayadda {}', 'aayadaha {}-{}', 'qaybta {} ee {}', 'Tarjumaad'],
};
// Texte de départ de l'écran d'avertissement : ce que contient la vidéo, puis comment l'écouter.
const AVERTISSEMENT = {
  fr: ['Cette vidéo contient une récitation du Coran.', 'À écouter avec attention et respect.'], en: ['This video contains a recitation of the Quran.', 'Please listen with attention and respect.'],
  ar: ['يحتوي هذا الفيديو على تلاوة من القرآن الكريم', 'يُرجى الاستماع والإنصات'], es: ['Este vídeo contiene una recitación del Corán.', 'Escúchala con atención y respeto.'],
  de: ['Dieses Video enthält eine Koranrezitation.', 'Bitte aufmerksam und respektvoll zuhören.'], pt: ['Este vídeo contém uma recitação do Alcorão.', 'Ouça com atenção e respeito.'],
  tr: ['Bu videoda Kur’an tilaveti vardır.', 'Lütfen dikkatle ve saygıyla dinleyin.'], id: ['Video ini berisi bacaan Al-Qur’an.', 'Mohon dengarkan dengan saksama dan penuh hormat.'],
  ur: ['اس ویڈیو میں قرآنِ کریم کی تلاوت ہے۔', 'براہِ کرم توجہ اور ادب سے سنیں۔'], sq: ['Kjo video përmban recitim të Kuranit.', 'Dëgjojeni me vëmendje dhe respekt.'],
  bs: ['Ovaj video sadrži učenje Kur’ana.', 'Slušajte pažljivo i s poštovanjem.'], so: ['Muuqaalkan waxaa ku jira akhris Qur’aan ah.', 'Fadlan si fiican oo ixtiraam leh u dhegeyso.'],
};
export const avertissement = (l) => AVERTISSEMENT[l].join('\n');
export const arabe = (l) => l === 'ar' || l === 'ur';
const libelle = (l, i, ...g) => remplacer(LIBELLES[l][i], g.map(String)), virgule = (l) => (arabe(l) ? '، ' : ', ');
export const nomSourate = (l, s) => libelle(l, 0, arabe(l) ? s.arabe : s.nom);
export const versetsDe = (l, de, a) => (de === a ? libelle(l, 1, de) : libelle(l, 2, de, a));
export const motTraduction = (l) => LIBELLES[l][4];
/** « Sourate X, versets 1 à 5 » dans la langue de la vidéo. */
export const titreVideo = (l, s, { de, a, partie }) => [nomSourate(l, s), partie ? libelle(l, 3, ...partie) : de === 1 && a === s.total ? '' : versetsDe(l, de, a)].filter(Boolean).join(virgule(l));
