# Studio de récitation

Crée des vidéos de récitation du Coran (texte arabe, traduction, audio synchronisé) directement dans le navigateur.
Il n'y a pas de serveur : le site est composé de fichiers statiques, l'hébergement gratuit suffit.

## Mettre en ligne

GitHub Pages : **Settings > Pages > Deploy from a branch > main > / (root)**.
Le dossier marche aussi tel quel sur Cloudflare Pages ou Vercel (aucune commande de build).

## Fichiers

- `index.html`, `style.css`, `polices.css` : la page
- `js/app.js` : écrans et réglages
- `js/donnees.js` : récitateurs, traductions, fonds, raccourcis
- `js/source.js` : lecture des sourates enregistrées d'une seule traite (seul le passage utile est téléchargé)
- `js/audio.js` : décodage, respirations, calage du texte sur la voix
- `js/rendu.js` : mise en page, découpage des longs versets, dessin
- `js/export.js` : création du MP4 (H.264 + AAC)
- `lib/video.js` : Mediabunny 1.66.8 (licence MPL 2.0) et son encodeur AAC
- `data/coran/` : texte et traductions, `data/voix/` : début de chaque verset pour chaque récitateur (en millisecondes), `fonds/` : boucles vidéo en `-p` (vertical) et `-l` (paysage)

Pour ajouter un fond : mettre `nom-p.mp4`, `nom-l.mp4`, `nom-p.jpg`, `nom-l.jpg` dans `fonds/`, puis ajouter `['nom', 'Titre']` à `FONDS` dans `js/donnees.js`.

## Minutage d'une voix

`data/voix/maher.json` : pour chaque sourate, `u` adresse du fichier, `o` premier octet du son, `k` débit (kbit/s), `n` taille, `b` début de la basmala (-1 si absente), `v` début de chaque verset, `f` fin. Pour corriger un décalage, changer le nombre du verset dans `v`.

## Sources

- Texte arabe et police Uthmanic Hafs : Complexe du Roi Fahd pour l'impression du Noble Coran, Médine
- Traductions : QuranEnc.com (french_hameedullah, french_rashid 1.0.6, french_montada 1.0.0, english_saheeh), sans les notes de bas de page
- Récitations et minutage : mp3quran.net, QuranicAudio.com, Quran.com
- Vidéos de fond : Pexels (13382270, 10378519, 1918465, 3859452, 10660958, 17929832, 33516525, 8774553, 33110126, 4926491, 30149712, 16546157, 6062828)
