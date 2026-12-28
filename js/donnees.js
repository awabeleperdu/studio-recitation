// Données : sourates, versets, récitateurs, fonds.
// [identifiant, nom, nom arabe, sourates absentes]. Le minutage de chaque voix est dans data/voix/identifiant.json.
export const RECITATEURS = [
  ['maher', 'Maher Al-Muaiqly', 'ماهر المعيقلي'],
  ['maherm', 'Maher Al-Muaiqly, mujawwad', 'ماهر المعيقلي'],
  ['qatami', 'Nasser Al-Qatami', 'ناصر القطامي'],
  ['dossari', 'Yasser Al-Dossari', 'ياسر الدوسري'],
  ['sobhi', 'Islam Sobhi', 'إسلام صبحي', [37, 39, 40, 45, 65]],
  ['afasy', 'Mishary Rashid Al-Afasy', 'مشاري راشد العفاسي'],
  ['abkar', 'Idris Abkar', 'إدريس أبكر'],
  ['luhaidan', 'Muhammad Al-Luhaidan', 'محمد اللحيدان'],
  ['kurdi', 'Raad Al-Kurdi', 'رعد الكردي'],
  ['jalil', 'Khalid Al-Jalil', 'خالد الجليل'],
  ['soudais', 'Abderrahmane As-Soudais', 'عبد الرحمن السديس'],
  ['shuraim', 'Saoud Ash-Shuraim', 'سعود الشريم', [91]],
  ['baleela', 'Bandar Baleela', 'بندر بليلة'],
  ['juhany', 'Abdallah Al-Juhany', 'عبد الله الجهني', [4]],
  ['turki', 'Badr At-Turki', 'بدر التركي'],
  ['salimi', 'Mansour As-Salimi', 'منصور السالمي'],
  ['ghamidi', 'Saad Al-Ghamidi', 'سعد الغامدي'],
  ['ajmi', 'Ahmed Al-Ajmi', 'أحمد العجمي'],
  ['shatri', 'Abou Bakr Ash-Shatri', 'أبو بكر الشاطري'],
  ['abbad', 'Fares Abbad', 'فارس عباد'],
  ['rifai', 'Hani Ar-Rifai', 'هاني الرفاعي'],
  ['yassin', 'Sahl Yassin', 'سهل ياسين'],
  ['jaber', 'Ali Jaber', 'علي جابر'],
  ['ayyoub', 'Muhammad Ayyoub', 'محمد أيوب'],
  ['budair', 'Salah Al-Budair', 'صلاح البدير'],
  ['qasim', 'Abdelmohsen Al-Qasim', 'عبد المحسن القاسم', [9, 10]],
  ['hudhaify', 'Ali Al-Hudhaify', 'علي الحذيفي', [9]],
  ['matroud', 'Abdallah Al-Matroud', 'عبد الله المطرود'],
  ['bukhatir', 'Salah Bukhatir', 'صلاح بوخاطر'],
  ['basfar', 'Abdallah Basfar', 'عبد الله بصفر'],
  ['jibril', 'Muhammad Jibril', 'محمد جبريل'],
  ['kandari', 'Abdallah Al-Kandari', 'عبد الله الكندري'],
  ['basit', 'Abdel Basset, murattal', 'عبد الباسط عبد الصمد', [2]],
  ['basitm', 'Abdel Basset, mujawwad', 'عبد الباسط عبد الصمد'],
  ['minshawi', 'Al-Minshawi, murattal', 'محمد صديق المنشاوي'],
  ['minshawim', 'Al-Minshawi, mujawwad', 'محمد صديق المنشاوي', [53, 93, 96]],
  ['husary', 'Al-Husary, murattal', 'محمود خليل الحصري'],
  ['husarym', 'Al-Husary, mujawwad', 'محمود خليل الحصري'],
  ['tablawi', 'Muhammad At-Tablawi', 'محمد محمود الطبلاوي'],
].map(([id, nom, arabe, sauf = []]) => ({ id, nom, arabe, sauf }));

export const TRADUCTIONS = [
  ['hamidullah', 'Hamidullah'],
  ['maash', 'Rachid Maach'],
  ['montada', 'Noor International'],
  ['saheeh', 'Anglais (Saheeh)'],
];

// Autres langues : un fichier par sourate dans data/trad/, chargé seulement si la traduction est choisie.
export const AUTRES = [['es', 'Español', 'Noor International'], ['de', 'Deutsch', 'Bubenheim & Elyas'], ['pt', 'Português', 'Helmi Nasr'], ['tr', 'Türkçe', 'Rowwad'], ['id', 'Bahasa Indonesia', 'Kementerian Agama'], ['ur', 'اردو', 'محمد جوناگڑھی'], ['sq', 'Shqip', 'Hasan Nahi'], ['bs', 'Bosanski', 'Muhamed Mihanović'], ['so', 'Soomaali', 'Cabdullaahi Yacquub']];
export const langueDe = (trad, sinon = 'fr') => (trad === 'aucune' ? sinon : trad === 'saheeh' ? 'en' : AUTRES.some(([x]) => x === trad) ? trad : 'fr');

export const AMBIANCES = [['ciel', 'Ciel et nuit'], ['eau', 'Mer et cascades'], ['montagne', 'Montagnes'], ['foret', 'Forêts et déserts'], ['pluie', 'Pluie et orage'], ['animaux', 'Animaux'], ['mosquee', 'Mosquées']];

// Vidéos en boucle : fonds/nom-p.mp4 (vertical) et fonds/nom-l.mp4 (paysage).
export const FONDS = [
  ['aube', 'Lever du soleil', 'ciel'],
  ['nuages', 'Mer de nuages', 'ciel'],
  ['voie-lactee', 'Voie lactée', 'ciel'],
  ['nuit', 'Nuit étoilée', 'ciel'],
  ['aurore', 'Aurore boréale', 'ciel'],
  ['aurore-port', 'Aurore sur le port', 'ciel'],
  ['lune-nuages', 'Lune et nuages', 'ciel'],
  ['pleine-lune', 'Pleine lune', 'ciel'],
  ['etoiles', 'Étoiles et collines', 'ciel'],
  ['ciel-rouge', 'Ciel rouge', 'ciel'],
  ['ciel-bleu', 'Nuages blancs', 'ciel'],
  ['vagues', 'Vagues', 'eau'],
  ['rivage', 'Rivage', 'eau'],
  ['coucher-mer', 'Coucher de soleil en mer', 'eau'],
  ['falaise', 'Falaise et vagues', 'eau'],
  ['cascade', 'Grande cascade', 'eau'],
  ['ruisseau', 'Ruisseau de montagne', 'eau'],
  ['cascade-mousse', 'Cascade et mousse', 'eau'],
  ['sous-marin', 'Sous la surface', 'eau'],
  ['brume', 'Montagnes et brume', 'montagne'],
  ['vallee', 'Vallée au petit matin', 'montagne'],
  ['neige', 'Vallée enneigée', 'montagne'],
  ['cretes', 'Crêtes blanches', 'montagne'],
  ['sommet', 'Sommet dans les nuages', 'montagne'],
  ['vallee-verte', 'Vallée verte', 'montagne'],
  ['nuages-foret', 'Nuages sur la forêt', 'montagne'],
  ['hiver', 'Montagnes en hiver', 'montagne'],
  ['dunes', 'Dunes', 'foret'],
  ['foret', 'Forêt et torrent', 'foret'],
  ['automne', 'Automne', 'foret'],
  ['sous-bois', 'Sous-bois rouge', 'foret'],
  ['canopee', 'Forêt vue du ciel', 'foret'],
  ['clairiere', 'Clairière', 'foret'],
  ['grandes-dunes', 'Grandes dunes', 'foret'],
  ['pluie-feuilles', 'Pluie sur les feuilles', 'pluie'],
  ['averse', 'Averse', 'pluie'],
  ['pluie-etang', 'Pluie sur l’étang', 'pluie'],
  ['pluie-campagne', 'Pluie sur la campagne', 'pluie'],
  ['pluie-toit', 'Gouttes du toit', 'pluie'],
  ['orage', 'Orage violet', 'pluie'],
  ['eclair', 'Éclairs', 'pluie'],
  ['foudre', 'Foudre dans les nuages', 'pluie'],
  ['orage-nuit', 'Orage de nuit', 'pluie'],
  ['tigre', 'Tigre', 'animaux'],
  ['tigre-jungle', 'Tigre dans la jungle', 'animaux'],
  ['tigre-profil', 'Tigre de profil', 'animaux'],
  ['lion', 'Lion', 'animaux'],
  ['lionne', 'Lionne', 'animaux'],
  ['chevaux-galop', 'Chevaux au galop', 'animaux'],
  ['chevaux-sauvages', 'Chevaux sauvages', 'animaux'],
  ['chevaux-riviere', 'Chevaux à la rivière', 'animaux'],
  ['oiseaux', 'Oiseaux dans le ciel', 'animaux'],
  ['mouettes', 'Mouettes', 'animaux'],
  ['poissons', 'Poissons', 'animaux'],
  ['mosquee-cour', 'Cour de mosquée', 'mosquee'],
  ['minaret', 'Minaret et arcades', 'mosquee'],
  ['istanbul', 'Mosquée d’Istanbul', 'mosquee'],
  ['minaret-blanc', 'Minaret blanc', 'mosquee'],
  // Ajoutés en version 50
  ['kaaba', 'La Kaaba', 'mosquee', 1],
  ['kaaba-soir', 'La Kaaba le soir', 'mosquee', 1],
  ['medine-soir', 'Médine le soir', 'mosquee', 1],
  ['coupole-haram', 'Sous la coupole', 'mosquee', 1],
  ['nuages-rouges', 'Nuages rouges', 'ciel', 1],
  ['ciel-rose', 'Ciel rose', 'ciel', 1],
  ['grands-nuages', 'Grands nuages', 'ciel', 1],
  ['nuages-or', 'Nuages d’or', 'ciel', 1],
  ['rayons-soir', 'Rayons du soir', 'ciel', 1],
  ['terre', 'La Terre', 'ciel', 1],
  ['horizon-terre', 'Horizon de la Terre', 'ciel', 1],
  ['mer-emeraude', 'Mer émeraude', 'eau', 1],
  ['ecume', 'Écume', 'eau', 1],
  ['rocher', 'Rocher dans les vagues', 'eau', 1],
  ['lac-crepuscule', 'Lac au crépuscule', 'eau', 1],
  ['lac-brume', 'Lac et brume', 'eau', 1],
  ['foret-brume', 'Forêt dans la brume', 'montagne', 1],
  ['nuages-montagne', 'Nuages sur la montagne', 'montagne', 1],
  ['dune-soir', 'Dune au couchant', 'foret', 1],
  ['desert-infini', 'Désert infini', 'foret', 1],
  ['rayons-foret', 'Rayons dans la forêt', 'foret', 1],
  ['bois-neige', 'Bois sous la neige', 'foret', 1],
  ['champ-soir', 'Champ au couchant', 'foret', 1],
].map(([id, nom, genre, neuf]) => ({ id, nom, genre, neuf }));

// Photos : fonds/photos/nom.jpg. Dernier nombre : position du sujet, de 0 (gauche) à 1 (droite).
export const PHOTOS = [
  ['voie-lactee-colline', 'Voie lactée et colline', 'ciel', 0.5],
  ['etoiles-violet', 'Ciel étoilé violet', 'ciel', 0.5],
  ['etoiles-bleu', 'Ciel étoilé bleu', 'ciel', 0.4],
  ['etoiles-noir', 'Nuit d’étoiles', 'ciel', 0.6],
  ['nuit-rouge', 'Voie lactée rouge', 'ciel', 0.5],
  ['nuages-braise', 'Nuages de braise', 'ciel', 0.5],
  ['croissant', 'Croissant dans les nuages', 'ciel', 0.5],
  ['alpages', 'Montagne verte', 'montagne', 0.5],
  ['mer-de-brume', 'Mer de brume', 'montagne', 0.5],
  ['colline-doree', 'Collines dorées', 'montagne', 0.45],
  ['silhouettes', 'Montagnes en silhouette', 'montagne', 0.6],
  ['versant-orange', 'Versant orangé', 'montagne', 0.6],
  ['fin-du-jour', 'Fin du jour en montagne', 'montagne', 0.2],
  ['aube-rose', 'Aube rose', 'montagne', 0.65],
  ['foret-mousse', 'Forêt et mousse', 'foret', 0.5],
  ['sentier', 'Sentier en forêt', 'foret', 0.5],
  ['foret-neige', 'Forêt sous la neige', 'foret', 0.5],
  ['sapins', 'Lumière dans les sapins', 'foret', 0.5],
  ['medine', 'Mosquée du Prophète', 'mosquee', 0.5],
  ['mihrab', 'Mihrab bleu', 'mosquee', 0.5],
  ['lustres', 'Lustres de mosquée', 'mosquee', 0.5],
  ['cour-arcades', 'Cour et arcades', 'mosquee', 0.5],
  ['bosphore', 'Mosquée au bord de l’eau', 'mosquee', 0.5],
  ['istanbul-nuit', 'Mosquée le soir', 'mosquee', 0.55],
  ['minaret-pierre', 'Minaret de pierre', 'mosquee', 0.5],
  // Ajoutées en version 50
  ['kaaba-nuit', 'La Kaaba la nuit', 'mosquee', 0.5, 1],
  ['kaaba-lustre', 'La Kaaba et le lustre', 'mosquee', 0.5, 1],
  ['kaaba-minaret', 'La Kaaba et le minaret', 'mosquee', 0.5, 1],
  ['haram', 'Cour du Haram', 'mosquee', 0.5, 1],
  ['grande-coupole', 'Grande coupole', 'mosquee', 0.5, 1],
  ['mosquee-ombre', 'Mosquée dans l’ombre', 'mosquee', 0.5, 1],
  ['plafond-dore', 'Plafond doré', 'mosquee', 0.5, 1],
  ['fenetres', 'Fenêtres de mosquée', 'mosquee', 0.5, 1],
  ['vitraux', 'Vitraux', 'mosquee', 0.5, 1],
  ['coupole-bleue', 'Coupole bleue', 'mosquee', 0.5, 1],
  ['mosaique', 'Mosaïque', 'mosquee', 0.5, 1],
  ['calligraphie', 'Calligraphie dorée', 'mosquee', 0.5, 1],
  ['coupole-jaune', 'Coupole jaune', 'mosquee', 0.5, 1],
  ['coran-lumiere', 'Coran dans la lumière', 'mosquee', 0.5, 1],
  ['coran-mosquee', 'Coran dans la mosquée', 'mosquee', 0.5, 1],
  ['coran-support', 'Coran sur son support', 'mosquee', 0.5, 1],
  ['desert-etoiles', 'Désert et Voie lactée', 'ciel', 0.5, 1],
  ['dune-nuit', 'Dune sous les étoiles', 'ciel', 0.5, 1],
  ['roches-nuit', 'Roches la nuit', 'ciel', 0.5, 1],
  ['desert-rouge', 'Désert rouge', 'ciel', 0.5, 1],
  ['palmier-nuit', 'Palmier la nuit', 'ciel', 0.5, 1],
  ['mer-bleue', 'Mer bleu nuit', 'eau', 0.5, 1],
  ['remous', 'Remous', 'eau', 0.5, 1],
  ['reflets-or', 'Reflets dorés', 'eau', 0.5, 1],
  ['eau-calme', 'Eau calme', 'eau', 0.5, 1],
  ['miroir', 'Lac miroir', 'montagne', 0.5, 1],
  ['sommets-neige', 'Sommets enneigés', 'montagne', 0.5, 1],
  ['lac-dore', 'Lac et collines dorées', 'montagne', 0.5, 1],
  ['lac-sapins', 'Lac et sapins', 'montagne', 0.5, 1],
  ['lac-turquoise', 'Lac turquoise', 'montagne', 0.5, 1],
  ['desert-roches', 'Montagnes du désert', 'ciel', 0.5, 1],
].map(([id, nom, genre, sujet, neuf]) => ({ id, nom, genre, sujet, neuf }));

// Styles prêts : seulement l'apparence. « trad: false » cache la traduction.
export const STYLES = [
  ['classique', 'Classique', { police: 'Readex Pro', couleur: '#ffffff', tailleArabe: 84, tailleTrad: 38, titre: true, nomVoix: true, trad: true }],
  ['livre', 'Livre', { police: 'EB Garamond', couleur: '#fbf1da', tailleArabe: 88, tailleTrad: 46, titre: true, nomVoix: true, trad: true }],
  ['dore', 'Doré', { police: 'Marcellus', couleur: '#f3d48a', tailleArabe: 88, tailleTrad: 40, titre: true, nomVoix: true, trad: true }],
  ['grand', 'Grand arabe', { police: 'Readex Pro', couleur: '#ffffff', tailleArabe: 112, tailleTrad: 32, titre: false, nomVoix: true, trad: true }],
  ['arabe', 'Arabe seul', { police: 'Readex Pro', couleur: '#ffffff', tailleArabe: 112, tailleTrad: 38, titre: true, nomVoix: true, trad: false }],
].map(([id, nom, v]) => ({ id, nom, v: { ...v, couleurs: {} } })); // un style prêt remplace aussi les couleurs mises texte par texte

export const COULEURS = ['#000000', '#172b54', '#0f3b3a', '#3a1f2e', '#3b2c1a', '#33363d'];

// La phrase du verset v continue-t-elle dans le verset suivant ?
// Oui si au moins deux traductions sur quatre ne la terminent pas par un point.
const FIN = /[.!?…]["”»'’)\]\s]*$/;
export const phraseContinue = (t, v) => v >= 1 && v < t.ar.length && TRADUCTIONS.filter(([id]) => !FIN.test(t[id][v - 1].trim())).length > 1;
// data/sens.json dit pour chaque verset s'il peut ouvrir (0) et fermer (1) un passage : un point si oui, sinon une lettre pour la raison. Établi verset par verset
// d'après le texte arabe, quatre traductions et le découpage du Coran en rukūʿ (sections de sens). « libres » : passages relus un par un, ou versets connus qui se citent seuls.
export const gene = (t, v, fin) => { const r = t.sens?.[fin ? 1 : 0][v - 1]; return r && r !== '.' ? r : phraseContinue(t, fin ? v : v - 1) ? 'p' : ''; };
// Agrandit un passage jusqu'à ce qu'il commence et finisse là où le sens le permet.
export function passageEntier(t, de, a) {
  if (t.libres?.some(([d, f]) => d === de && f === a)) return [de, a];
  while (de > 1 && gene(t, de, false)) de--;
  while (a < t.ar.length && gene(t, a, true)) a++;
  return [de, a];
}

const cache = new Map();
async function json(url) {
  if (!cache.has(url)) {
    cache.set(url, fetch(url).then((r) => {
      if (!r.ok) throw new Error(`${url} : réponse ${r.status}`);
      return r.json();
    }).catch((e) => { cache.delete(url); throw e; }));
  }
  return cache.get(url);
}
export const chargerSourates = async () => (await json('data/sourates.json'))
  .map(([n, nom, arabe, sens, total, medine, sensEn]) => ({ n, nom, arabe, sens, sensEn, total, medine: !!medine }));
export async function chargerTextes(n, trad = '') {
  const [t, x] = await Promise.all([json(`data/coran/${n}.json`), json('data/sens.json')]); t.sens = x.sens[n]; t.libres = x.libres.filter(([s]) => s === n).map(([, d, f]) => [d, f]);
  if (!t[trad] && AUTRES.some(([x]) => x === trad)) t[trad] = await json(`data/trad/${trad}/${n}.json`);
  return t;
}

const CHIFFRES = '٠١٢٣٤٥٦٧٨٩';
export const enArabe = (n) => String(n).replace(/\d/g, (d) => CHIFFRES[d]);
export const nbLettres = (s) => (s.match(/[\u0621-\u064A\u0671]/g) || []).length || 1;
