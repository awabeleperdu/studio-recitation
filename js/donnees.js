// Données : sourates, versets, récitateurs, fonds.
// [identifiant, nom, sourates absentes]. Le minutage de chaque voix est dans data/voix/identifiant.json.
export const RECITATEURS = [
  ['maher', 'Maher Al-Muaiqly'],
  ['maherm', 'Maher Al-Muaiqly, mujawwad'],
  ['qatami', 'Nasser Al-Qatami'],
  ['dossari', 'Yasser Al-Dossari'],
  ['sobhi', 'Islam Sobhi', [37, 39, 40, 45, 65]],
  ['afasy', 'Mishary Rashid Al-Afasy'],
  ['abkar', 'Idris Abkar'],
  ['luhaidan', 'Muhammad Al-Luhaidan'],
  ['kurdi', 'Raad Al-Kurdi'],
  ['jalil', 'Khalid Al-Jalil'],
  ['soudais', 'Abderrahmane As-Soudais'],
  ['shuraim', 'Saoud Ash-Shuraim', [91]],
  ['baleela', 'Bandar Baleela'],
  ['juhany', 'Abdallah Al-Juhany'],
  ['turki', 'Badr At-Turki'],
  ['salimi', 'Mansour As-Salimi'],
  ['ghamidi', 'Saad Al-Ghamidi'],
  ['ajmi', 'Ahmed Al-Ajmi'],
  ['shatri', 'Abou Bakr Ash-Shatri'],
  ['abbad', 'Fares Abbad'],
  ['rifai', 'Hani Ar-Rifai'],
  ['yassin', 'Sahl Yassin'],
  ['jaber', 'Ali Jaber'],
  ['ayyoub', 'Muhammad Ayyoub'],
  ['budair', 'Salah Al-Budair'],
  ['qasim', 'Abdelmohsen Al-Qasim'],
  ['hudhaify', 'Ali Al-Hudhaify', [9]],
  ['matroud', 'Abdallah Al-Matroud'],
  ['bukhatir', 'Salah Bukhatir'],
  ['basfar', 'Abdallah Basfar'],
  ['jibril', 'Muhammad Jibril'],
  ['kandari', 'Abdallah Al-Kandari'],
  ['basit', 'Abdel Basset, murattal', [2]],
  ['basitm', 'Abdel Basset, mujawwad'],
  ['minshawi', 'Al-Minshawi, murattal'],
  ['minshawim', 'Al-Minshawi, mujawwad', [53, 93, 96]],
  ['husary', 'Al-Husary, murattal'],
  ['husarym', 'Al-Husary, mujawwad'],
  ['tablawi', 'Muhammad At-Tablawi'],
].map(([id, nom, sauf = []]) => ({ id, nom, sauf }));

export const TRADUCTIONS = [
  ['hamidullah', 'Hamidullah'],
  ['maash', 'Rachid Maach'],
  ['montada', 'Noor International'],
  ['saheeh', 'Anglais (Saheeh)'],
];

export const FONDS = [
  ['aube', 'Lever du soleil'], ['nuages', 'Mer de nuages'], ['voie-lactee', 'Voie lactée'],
  ['nuit', 'Nuit étoilée'], ['vagues', 'Vagues'], ['rivage', 'Rivage'],
  ['dunes', 'Dunes'], ['brume', 'Montagnes'], ['foret', 'Forêt'], ['vallee', 'Vallée'],
].map(([id, nom]) => ({ id, nom }));

export const COULEURS = ['#000000', '#172b54', '#0f3b3a', '#3a1f2e', '#3b2c1a', '#33363d'];

export const RACCOURCIS = [
  ['Ayat al-Kursi', 2, 255, 255], ['Fin d’Al-Baqarah', 2, 285, 286], ['Fin d’Al-Hashr', 59, 22, 24],
  ['Al-Mulk, début', 67, 1, 5], ['Ar-Rahman, début', 55, 1, 13], ['Ad-Duha', 93, 1, 11],
  ['Ash-Sharh', 94, 1, 8], ['Al-Ikhlas', 112, 1, 4],
];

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
  .map(([n, nom, arabe, sens, total, medine]) => ({ n, nom, arabe, sens, total, medine: !!medine }));
export const chargerTextes = (n) => json(`data/coran/${n}.json`);

const CHIFFRES = '٠١٢٣٤٥٦٧٨٩';
export const enArabe = (n) => String(n).replace(/\d/g, (d) => CHIFFRES[d]);
export const nbLettres = (s) => (s.match(/[\u0621-\u064A\u0671]/g) || []).length || 1;
