# Sawt Al-Qur’an, studio de récitation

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
- `lib/video.js` : Mediabunny 1.66.8 (licence MPL 2.0) et son encodeur AAC, regroupés avec esbuild
- `data/coran/` : texte et traductions, `data/voix/` : début de chaque verset pour chaque récitateur (en millisecondes), `fonds/` : boucles vidéo en `-p` (vertical) et `-l` (paysage)

Pour ajouter une vidéo : mettre `nom-p.mp4`, `nom-l.mp4`, `nom-p.jpg`, `nom-l.jpg` dans `fonds/`, puis une ligne `['nom', 'Titre', 'ambiance']` dans `FONDS` (`js/donnees.js`).
Pour ajouter une photo : `nom.jpg` et sa vignette `nom-v.jpg` dans `fonds/photos/`, puis une ligne `['nom', 'Titre', 'ambiance', 0.5]` dans `PHOTOS`.

## Minutage d'une voix

`data/voix/maher.json` : pour chaque sourate, `u` adresse du fichier, `o` premier octet du son, `k` débit (kbit/s), `n` taille, `b` début de la basmala (-1 si absente), `v` début de chaque verset, `f` fin. Pour corriger un décalage, changer le nombre du verset dans `v`.

## Sources

- Texte arabe et police Uthmanic Hafs : Complexe du Roi Fahd pour l'impression du Noble Coran, Médine
- Traductions : QuranEnc.com (french_hameedullah, french_rashid 1.0.6, french_montada 1.0.0, english_saheeh, spanish_montada_eu 1.0.1, german_bubenheim 1.1.6, portuguese_nasr 1.4.1, turkish_rwwad 1.0.4, indonesian_affairs 1.0.1, urdu_junagarhi 1.1.3, albanian_nahi 1.1.0, bosnian_mihanovich 1.1.1, somali_yacob 1.0.28), sans les notes de bas de page. Hors français et anglais : `data/trad/langue/sourate.json`
- Récitations et minutage : mp3quran.net, QuranicAudio.com, Quran.com (dont l'heure de chaque mot pour les voix de référence)
- Polices ajoutées : Readex Pro (arabe) et Noto Nastaliq Urdu, licence OFL
- Vidéos de fond : Pexels (13382270, 10378519, 1918465, 3859452, 10660958, 17929832, 33516525, 8774553, 33110126, 4926491, 30149712, 16546157, 6062828)
- Autres vidéos de fond (Pexels) : 852435, 854739, 856429, 1409899, 2941521, 3878186, 3987730, 3992452, 4140553, 4364654, 4536559, 4779387, 4828773, 5007874, 5116864, 5451130, 5652687, 5700940, 5736027, 6024994, 6252550, 6877513, 7318087, 7373622, 7378625, 7401029, 7456038, 7492891, 7619849, 7722973, 7949099, 7952682, 8153196, 10090581, 10779949, 10800300, 10996473, 11329137, 11861875, 13830638, 14044691, 14118342, 14575651, 14869897, 15456970, 16003271, 16192402, 16754842, 17966986, 18051870, 18352901, 18468232, 18853626, 18944984, 19181145, 19768258, 20363307, 20682356
- Photos (Pexels) : 33840568, 33583549, 27397439, 30764913, 38498299, 41335265, 17824658, 12393620, 7036091, 13172740, 12302975, 675257, 6942460, 671658, 27771787, 574115, 9196677, 1341279, 27773422, 33175916, 38782180, 35892229, 6317912, 11516769, 30968737
- Ajouts de la version 50 (Pexels) : vidéos 35110839, 35098658, 18775984, 35098709, 29282578, 13288990, 26595709, 10753302, 10221670, 10409075, 11892851, 20082249, 9806390, 12465390, 15007860, 28957350, 29792712, 5721853, 26346980, 28427111, 14057076, 27743078, 4654158 ; photos 38789865, 36954381, 33438958, 34999018, 18300347, 12374587, 19239505, 33773207, 20592568, 39586298, 41639567, 40044202, 35236665, 20875997, 9325745, 16150238, 6268919, 1703316, 19288551, 10479448, 18635129, 14746489, 30204590, 33569396, 5444426, 19562909, 4595999, 11048070, 39192274, 27667695, 33613914

## Publier une modification

Le numéro de version est à trois endroits : les `?v=N` de `index.html` et de `js/*.js`, et `VERSION` dans `sw.js`. Pour passer de 19 à 20 :

    sed -i 's/?v=19/?v=20/g' index.html js/*.js && sed -i 's/VERSION = 19/VERSION = 20/' sw.js

Sans ce changement, les téléphones qui ont installé l'application gardent l'ancienne version.

- `js/feuille.js` : menu du bas qui suit le doigt (trois hauteurs).
- `js/chercher.js` : recherche tolérante aux différentes façons d'écrire un nom.
- `js/installer.js`, `sw.js`, `manifest.webmanifest`, `captures/` : installation sur l'écran d'accueil et ouverture hors connexion.
- `js/idees.js` : les idées de vidéos (thème, titre, sourate, versets, fonds). Avant d'ajouter un passage, le relire avec le verset d'avant et celui d'après.
- `passageEntier` (`js/donnees.js`) repère les phrases coupées : si deux traductions sur quatre ne finissent pas un verset par un point, la phrase continue au verset suivant. C'est une aide, pas un avis religieux.
- Styles prêts : `STYLES` dans `js/donnees.js`. Pseudo, message et styles personnels restent dans le navigateur (`localStorage`).
- `largeur` et `pied` (`js/rendu.js`) gardent les textes en dehors des boutons et de la légende de TikTok en 9:16.
- `js/placer.js` : déplacer, agrandir (coins, pincement, molette) et colorer chaque texte sur l'aperçu. Tailles et couleurs par texte : `st.tailles` et `st.couleurs`, pour tous les formats ; les versets utilisent `tailleArabe` et `tailleTrad`. Les positions sont dans `st.places`, par format ; `blocs` et `zone` (`js/rendu.js`) les lisent pour l'aperçu et pour la vidéo.
- `js/legende.js` : la légende du post (phrases d'accroche et hashtags par thème, noms des récitateurs en hashtag, maximum de 5).
- `js/droits.js` : ayants droit de chaque récitateur, ajoutés à la fin de la description YouTube (jamais sur TikTok, ni pour une récitation importée).
- `fonds/leger/` : les mêmes vidéos en 720p, pour l'aperçu et la création rapide. Après l'ajout d'un fond : `ffmpeg -i fonds/nom-p.mp4 -vf scale=720:1280 -an -c:v libx264 -crf 27 -maxrate 1500k -bufsize 3000k -pix_fmt yuv420p -movflags +faststart fonds/leger/nom-p.mp4` (1280:720 pour `-l`).
- `js/lecteur.js` : lecteur plein écran. Un seul `#cadre` (fond, photo et toile des textes) se déplace entre l'accueil, le studio et le plein écran.
- Création : les fonds en 25 ou 30 images par seconde passent un peu plus lentement en 24, sans image répétée. Une photo est redessinée 8 fois par seconde, une couleur 2 fois, sauf pendant les fondus.
- `js/zernio.js` : dialogue avec Zernio (API v2), directement depuis la page. La clé de la personne reste dans son navigateur (`localStorage`, entrée `tiktok`) : ne jamais en écrire une dans ce dépôt, il est public.
- `js/stats.js` : page « Statistiques ». `js/notes.js` calcule la note sur 100 de chaque vidéo par rapport aux autres du même réseau sur la période affichée (vues 50, j'aime 30, commentaires + partages + enregistrements 20, regardée jusqu'au bout 20 si connu ; 50 = comme d'habitude), et « Ce qui marche chez toi » (groupes d'au moins 3 vidéos de plus de 48 h). Passage, voix et thème sont relus dans la légende : si le format de `js/legende.js` change, adapter `lireLegende`.
- Fonds : `fonds` (navigateur, synchronisé) retient `[identifiant Zernio, genre de fond]` à chaque envoi, car la légende ne le dit pas.
- `js/journee.js` : onglet « Journée ». Zernio rend chaque relevé avec son heure (`/metrics/posts?include=samples`, 10 vidéos par demande) ; la différence entre deux minuits (heure du téléphone) donne les vues gagnées par chaque vidéo.
- `js/neuves.js` : les relevés de Zernio ont des heures de retard, donc la liste des vidéos se complète avec les envois de Zernio (3 derniers jours), la chaîne YouTube et le compte TikTok, sans doublon (identifiant, sinon heure et titre).
- `js/youtube.js` : chiffres YouTube relus toutes les 2 minutes avec la clé YouTube Data API v3 de la personne (`ytCle`, dans son navigateur). Sans clé, ou en cas d'échec, ceux de Zernio restent.
- `js/tiktok.js` et `relais/` : chiffres TikTok relus toutes les 2 minutes. L'API de TikTok demande un secret, qui ne doit jamais être dans l'appli ni dans ce dépôt : chaque personne installe donc son propre relais (Cloudflare Worker et KV, gratuits). Le relais garde le secret et les jetons, n'accepte que le premier compte TikTok connecté, et ne donne à l'appli qu'une clé de lecture. Installation : https://deploy.workers.cloudflare.com/?url=https://github.com/awabeleperdu/studio-recitation/tree/main/relais . Essai : `cd relais && node essai.mjs`.
- `js/publier.js` : écran « Publier » (TikTok et YouTube, tout de suite ou à une date). C'est Zernio qui garde la vidéo et la date : aucun serveur à nous.
- `js/programme.js` : pages « Programme » et « Préparer des vidéos », et création à la chaîne. La file est dans `localStorage` (entrée `file`) : après une coupure, elle reprend à la première vidéo non programmée.
- `js/serie.js` : découpage d'une sourate en épisodes. Une coupure n'est possible qu'à la fin d'une phrase (`phraseContinue`), jamais avant un « sauf » ; couper au milieu d'une parole rapportée coûte plus cher.
- `js/disque.js` : au-delà de 11 minutes ou de 350 Mo, la vidéo s'écrit au fur et à mesure dans le stockage du navigateur (OPFS) au lieu de la mémoire, qui bloque à 2 Go. Les restes d'une page fermée sont effacés à l'ouverture suivante.
- `retour.html` : page où Zernio renvoie la personne après TikTok ou Google. Elle prévient l’appli (`BroadcastChannel`), qui vérifie elle-même.
- Mot récité : `data/mots/N.json` donne l'heure de chaque mot chez une voix de référence (As-Soudais le plus souvent). `js/mots.js` télécharge deux passages de référence et `js/aligner.js` (dans un « Worker ») le compare à la voix choisie, verset par verset, pour en déduire l'heure de chaque mot. Marche avec toutes les voix, même importées. 95 versets sur 6236 n'ont pas deux références : ils s'affichent sans suivi, et l'écran de fin le dit.
- `js/langue.js`, `data/textes.txt` : le code reste écrit en français ; en anglais et en arabe, chaque texte est remplacé à son arrivée dans la page. Après l'ajout ou la modification d'un texte dans le code, ajouter sa ligne dans `data/textes.txt` (sinon il reste en français). Les titres sur la vidéo et la légende suivent la langue de la traduction choisie (`LIBELLES`).
- Fiabilité : `js/controle.js` compare le début de chaque verset à d'autres récitations du même passage. Résultat « ok » ou « flou », jamais de déplacement automatique : une répétition ou une longue pause trompe la comparaison. `data/controle.json` garde le contrôle fait d'avance pour les passages d'Idées avec les 11 voix proposées ; les cas douteux y ont été tranchés par reconnaissance vocale (modèle whisper-base-ar-quran). Ailleurs, le contrôle se fait dans le navigateur et reste dans `localStorage` (entrée `calages`).
- Le suivi des mots prend l'avis de deux voix de référence. Sous 70 % d'accord (`ACCORD_MINI`, `js/mots.js`), il n'est pas affiché pour ce verset.
- Récitation importée : `situerVersets` place les versets d'après une récitation de référence, puis sur la respiration voisine. Hors connexion, seules les respirations servent.
