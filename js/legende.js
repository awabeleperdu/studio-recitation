// Légende à coller sur TikTok ou Instagram : titre, sourate, récitateur, message, phrase d'accroche et 5 hashtags, différents à chaque fois.
import { TRADUCTIONS } from './donnees.js?v=17';
import { IDEES } from './idees.js?v=17';

export const MAX_TAGS = 5; // au-delà, TikTok refuse
const LARGES = ['coran', 'quran'];
const COMMUNS = ['islam', 'muslim', 'musulman', 'rappelislam', 'quranrecitation', 'recitation', 'tilawa', 'allah', 'deen', 'islamicreminder', 'sourate', 'قرآن'];
const THEMES = {
  espoir: [['misericorde', 'espoir', 'pardon', 'tawba'], ['Ne perds jamais espoir.', 'Pour toi qui en as besoin aujourd’hui.', 'La porte du repentir est ouverte.']],
  invocations: [['invocation', 'dua', 'douaa'], ['Une invocation à apprendre et à répéter.', 'Garde cette invocation près de toi.', 'Pour qui vas-tu invoquer aujourd’hui ?']],
  grandeur: [['tawhid', 'allahuakbar', 'subhanallah'], ['Prends le temps de méditer ces mots.', 'Écoute, et médite.']],
  creation: [['creation', 'nature', 'subhanallah'], ['Regarde autour de toi : les signes sont partout.', 'Prends le temps d’observer la création.']],
  patience: [['patience', 'sabr', 'tawakkul'], ['Pour toi qui traverses une période difficile.', 'Tiens bon, et garde confiance.']],
  paradis: [['paradis', 'jannah'], ['Qu’Allah nous compte parmi les gens du Paradis.', 'Une belle promesse à réécouter.']],
  dernier: [['jourdujugement', 'akhira', 'rappel'], ['Un rappel qui fait réfléchir.', 'Écoute jusqu’au bout, et médite.']],
  conduite: [['rappel', 'comportement', 'islamicreminder'], ['Un conseil à appliquer dès aujourd’hui.', 'Un rappel pour moi d’abord, puis pour vous.']],
  recits: [['prophetes', 'recitsdesprophetes'], ['Une histoire à réécouter.', 'Tu connaissais ce récit ?']],
  petites: [['hifz', 'memorisation', 'apprendrelecoran'], ['Une sourate courte, parfaite à mémoriser.', 'Tu la connais par cœur ?']],
};
const ACCROCHES = ['Mets tes écouteurs et prends un moment pour toi.', 'Enregistre cette vidéo pour la réécouter.', 'Envoie-la à quelqu’un qui en a besoin aujourd’hui.', 'Quels mots t’ont le plus touché ?', 'Quelle sourate veux-tu écouter ensuite ?', 'Quel récitateur aimerais-tu entendre ensuite ?', 'Un rappel pour moi d’abord, puis pour vous.', 'Écoute jusqu’au bout.'];
// Noms tels qu'on les écrit le plus souvent en hashtag.
const VOIX = { maher: 'maheralmuaiqly', maherm: 'maheralmuaiqly', qatami: 'nasseralqatami', dossari: 'yasseraldossari', sobhi: 'islamsobhi', afasy: 'misharyalafasy', abkar: 'idrisabkar', luhaidan: 'muhammadalluhaidan', kurdi: 'raadalkurdi', jalil: 'khalidaljalil', soudais: 'sudais', shuraim: 'shuraim', baleela: 'bandarbaleela', juhany: 'abdullahaljuhany', turki: 'badralturki', salimi: 'mansouralsalimi', ghamidi: 'saadalghamdi', ajmi: 'ahmedalajmi', shatri: 'abubakralshatri', abbad: 'faresabbad', rifai: 'hanirifai', hudhaify: 'alialhudhaify', bukhatir: 'salahbukhatir', jibril: 'muhammadjibreel', basit: 'abdulbasit', basitm: 'abdulbasit', minshawi: 'minshawi', minshawim: 'minshawi', husary: 'alhusary', husarym: 'alhusary', tablawi: 'tablawi' };

const mot = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
export const tagsDe = (t) => t.match(/#[\p{L}\p{N}_]+/gu) || [];
const hasard = (l) => l[Math.floor(Math.random() * l.length)];
let derniers = [], derniere = '';
// Tire au hasard en évitant ce qui vient de servir.
const varier = (l, vus) => { const neufs = l.filter((x) => !vus.includes(x)); return hasard(neufs.length ? neufs : l); };

// x = { sourate: {n, nom, sens, total}, de, a, voix: identifiant ou '', nomVoix, trad, message, plus (à ajouter chaque fois), partie: [k, n] ou null }
export function ecrireLegende(x) {
  const { sourate: s, de, a } = x, exacte = IDEES.find((i) => i.sourate === s.n && i.de === de && i.a === a), proche = exacte || IDEES.find((i) => i.sourate === s.n && i.de <= a && i.a >= de && i.theme !== 'petites');
  const theme = THEMES[proche?.theme], partie = de === 1 && a === s.total ? 'en entier' : de === a ? `verset ${de}` : `versets ${de} à ${a}`;
  const [k, n] = x.partie ?? [];
  const titre = n ? `Sourate ${s.nom}, partie ${k} sur ${n}` : exacte && exacte.theme !== 'petites' ? exacte.titre : `Sourate ${s.nom}${s.sens && mot(s.sens) !== mot(s.nom) ? ` : ${s.sens}` : ''}`;
  const traduction = TRADUCTIONS.find(([id]) => id === x.trad)?.[1].replace('Anglais (Saheeh)', 'Saheeh International (anglais)');
  const infos = [`📖 Sourate ${s.nom} (${s.n}), ${partie}`, x.nomVoix && `🎙️ ${x.nomVoix}`, traduction && `🌍 Traduction : ${traduction}`, x.message && `🤲 ${x.message.replace(/\s*\n\s*/g, ' ')}`].filter(Boolean);
  const accroche = varier(theme ? [...theme[1], ...theme[1], ...ACCROCHES] : ACCROCHES, [derniere]); derniere = accroche;
  const appel = !n ? '' : k < n ? '\nAbonne-toi pour ne pas rater la suite.' : '\nC’était la dernière partie, qu’Allah vous récompense de l’avoir suivie.';

  const plus = (x.plus || '').trim(), pris = new Set(tagsDe(plus).map((t) => t.slice(1).toLowerCase())), tags = [];
  const ajouter = (t) => { if (t && pris.size < MAX_TAGS && !pris.has(t)) { pris.add(t); tags.push(t); } };
  ajouter(varier(LARGES, derniers));
  ajouter(`${hasard(['sourate', 'surah'])}${mot(s.nom)}`);
  if (/sadaqa/i.test(x.message || '')) ajouter('sadaqajariya'); else if (theme) ajouter(varier(theme[0], derniers));
  if (x.voix) ajouter(VOIX[x.voix] || mot(x.nomVoix));
  const reste = [...COMMUNS, ...(new Date().getDay() === 5 ? ['jumua', 'vendredi'] : [])];
  for (let k = 0; k < 20 && pris.size < MAX_TAGS; k++) ajouter(varier(reste.filter((t) => !pris.has(t)), derniers));
  derniers = [...tags];
  return `${titre}\n\n${infos.join('\n')}\n\n${accroche}${appel}\n\n${[...tags.map((t) => `#${t}`), plus].filter(Boolean).join(' ')}`;
}
