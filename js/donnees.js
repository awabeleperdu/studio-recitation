// Données : sourates, versets, récitateurs, fonds.
export const RECITATEURS = [
  ['maher', 'Maher Al-Muaiqly', 'MaherAlMuaiqly128kbps'],
  ['qatami', 'Nasser Al-Qatami', 'Nasser_Alqatami_128kbps'],
  ['dossari', 'Yasser Al-Dossari', 'Yasser_Ad-Dussary_128kbps'],
  ['afasy', 'Mishary Rashid Al-Afasy', 'Alafasy_128kbps'],
  ['soudais', 'Abderrahmane As-Soudais', 'Abdurrahmaan_As-Sudais_192kbps'],
  ['shuraim', 'Saoud Ash-Shuraim', 'Saood_ash-Shuraym_128kbps'],
  ['juhany', 'Abdallah Al-Juhany', 'Abdullaah_3awwaad_Al-Juhaynee_128kbps'],
  ['ghamidi', 'Saad Al-Ghamidi', 'Ghamadi_40kbps'],
  ['ajmi', 'Ahmed Al-Ajmi', 'ahmed_ibn_ali_al_ajamy_128kbps'],
  ['shatri', 'Abou Bakr Ash-Shatri', 'Abu_Bakr_Ash-Shaatree_128kbps'],
  ['abbad', 'Fares Abbad', 'Fares_Abbad_64kbps'],
  ['rifai', 'Hani Ar-Rifai', 'Hani_Rifai_192kbps'],
  ['yassin', 'Sahl Yassin', 'Sahl_Yassin_128kbps'],
  ['jaber', 'Ali Jaber', 'Ali_Jaber_64kbps'],
  ['ayyoub', 'Muhammad Ayyoub', 'Muhammad_Ayyoub_128kbps'],
  ['budair', 'Salah Al-Budair', 'Salah_Al_Budair_128kbps'],
  ['qasim', 'Abdelmohsen Al-Qasim', 'Muhsin_Al_Qasim_192kbps'],
  ['hudhaify', 'Ali Al-Hudhaify', 'Hudhaify_128kbps'],
  ['matroud', 'Abdallah Al-Matroud', 'Abdullah_Matroud_128kbps'],
  ['bukhatir', 'Salah Bukhatir', 'Salaah_AbdulRahman_Bukhatir_128kbps'],
  ['qahtani', 'Khalid Al-Qahtani', 'Khaalid_Abdullaah_al-Qahtaanee_192kbps'],
  ['basfar', 'Abdallah Basfar', 'Abdullah_Basfar_192kbps'],
  ['jibril', 'Muhammad Jibril', 'Muhammad_Jibreel_128kbps'],
  ['basit', 'Abdel Basset, murattal', 'Abdul_Basit_Murattal_192kbps'],
  ['basitm', 'Abdel Basset, mujawwad', 'Abdul_Basit_Mujawwad_128kbps'],
  ['minshawi', 'Al-Minshawi, murattal', 'Minshawy_Murattal_128kbps'],
  ['minshawim', 'Al-Minshawi, mujawwad', 'Minshawy_Mujawwad_192kbps'],
  ['husary', 'Al-Husary, murattal', 'Husary_128kbps'],
  ['husarym', 'Al-Husary, mujawwad', 'Husary_128kbps_Mujawwad'],
  ['tablawi', 'Muhammad At-Tablawi', 'Mohammad_al_Tablaway_128kbps'],
].map(([id, nom, dossier]) => ({ id, nom, dossier }));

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
