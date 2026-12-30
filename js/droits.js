// Ayants droit des récitations, ajoutés à la fin de la description YouTube (pas sur TikTok). Citer n'est pas une autorisation.
// maher, qatami, abkar, jalil : revendications lues dans YouTube Studio (30 déc. 2026). Les autres : listes publiques de Salam et d'Injaz.
const SALAM = 'Salam Network', INJAZ = 'Injaz Teqani';
const DROITS = {
  maher: [SALAM, INJAZ], maherm: [SALAM, INJAZ],
  ...Object.fromEntries(['qatami', 'abkar', 'jalil', 'dossari', 'kurdi', 'turki', 'salimi', 'ghamidi', 'abbad', 'bukhatir'].map((v) => [v, [SALAM]])),
  ...Object.fromEntries(['basit', 'basitm', 'minshawi', 'minshawim', 'husary', 'husarym', 'tablawi', 'jaber'].map((v) => [v, [INJAZ]])),
};
const PHRASES = {
  fr: [(l) => `© Récitation : droits gérés par ${l.join(' et ')}.`, '© Récitation : droits réservés au récitateur et à ses ayants droit.'],
  en: [(l) => `© Recitation: rights managed by ${l.join(' and ')}.`, '© Recitation: all rights belong to the reciter and their rights holders.'],
  ar: [(l) => `© التلاوة: الحقوق تديرها ${l.join(' و ')}.`, '© التلاوة: جميع الحقوق محفوظة للقارئ ولأصحاب الحقوق.'],
};
/** voix : identifiant du récitateur, ou '' pour une récitation importée (rien n'est ajouté). langue : celle de la vidéo. */
export function droitsDe(voix, langue = 'fr') { if (!voix) return ''; const [gere, reserve] = PHRASES[langue] ?? PHRASES.en, l = DROITS[voix]; return l ? gere(l) : reserve; }
export const avecDroits = (texte, droits) => (!droits || texte.includes(droits) ? texte : `${texte.trimEnd()}\n\n${droits}`);
/** La mention déjà présente à la fin d'une description, ou ''. */
export const droitsDans = (texte) => /(?:^|\n)(© [^\n]+)\s*$/.exec(texte ?? '')?.[1].trim() ?? '';
