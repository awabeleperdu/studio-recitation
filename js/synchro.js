// Synchronisation facultative entre appareils. Sans compte, rien de ce fichier ne tourne et aucune adresse de Google n'est appelée.
// Tout est chiffré ici avec la phrase secrète de la personne : le serveur ne garde qu'une fiche illisible par compte.
import { COMPTE } from './compte.js?v=53';
import { langue, LOCALE } from './langue.js?v=53';
const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/', FIRESTORE = 'https://firestore.googleapis.com/v1/', TOURS = 600000, MIN_PHRASE = 12;
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...enfants) => { const e = Object.assign(document.createElement(tag), props); e.append(...enfants.filter(Boolean)); return e; };
const lire = (k) => { try { return JSON.parse(localStorage.getItem(k)) ?? undefined; } catch { return undefined; } };
class Souci extends Error { constructor(message, code) { super(message); this.code = code; } }

// ───────── Ce qui se synchronise ─────────
// Une entrée par réglage, avec la date de son dernier changement : le plus récent gagne, réglage par réglage.
const PROJET = ['sourate', 'de', 'a', 'recitateur', 'partie', 'fond', 'voile'], ICI = ['qualite', 'fps', 'v']; // ICI : dépend de l'appareil
const SEULS = ['favoris', 'styles', 'messages', 'legende-plus', 'faites', 'fonds', 'pexels', 'pixabay', 'langue', 'theme'];
export function entrees({ importe = false } = {}) {
  const l = new Map(), st = lire('studio'), tk = lire('tiktok') ?? {};
  if (st) { if (!importe) l.set('studio:projet', Object.fromEntries(PROJET.map((k) => [k, st[k] ?? null]))); for (const [k, v] of Object.entries(st)) if (!PROJET.includes(k) && !ICI.includes(k)) l.set(`studio:${k}`, v); }
  for (const [k, v] of Object.entries(tk)) if (k !== 'vus' && (tk.cle || !['cle', 'vers', 'compte'].includes(k))) l.set(`tiktok:${k}`, v); // clé retirée d'un appareil : les autres la gardent
  for (const k of SEULS) { const v = lire(k); if (v !== undefined && !(['pexels', 'pixabay'].includes(k) && !v)) l.set(k, v); }
  return l;
}
const trie = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, trie(v[k])])) : v);
function empreinte(v) { // courte, pour savoir si un réglage a changé depuis la dernière synchronisation
  const t = JSON.stringify(trie(v)) ?? ''; let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
const unique = (l, cle = (x) => x) => [...new Map(l.map((x) => [cle(x), x])).values()];
// Au premier lien d'un appareil, les listes s'additionnent au lieu de se remplacer. Les vidéos déjà créées s'additionnent toujours.
const UNIR = { favoris: (a, b) => unique([...a, ...b]), faites: (a, b) => unique([...a, ...b]), fonds: (a, b) => unique([...a, ...b], (x) => x[0]).slice(-800), styles: (a, b) => unique([...b, ...a], (x) => x.id), messages: (a, b) => unique([...a, ...b]).slice(0, 4) };

/** Mélange les réglages de l'appareil et ceux du compte. distant : { cle: [date, valeur] }. Rend ce qu'il faut envoyer et poser. */
export function melanger({ local, distant, base, dates, defaut, premier, maintenant = Date.now() }) {
  const fiche = { ...distant }, poser = {}; let envoyer = false;
  const garder = (k, v, t) => { fiche[k] = [t, v]; envoyer = true; };
  for (const k of new Set([...local.keys(), ...Object.keys(distant)])) {
    const L = local.get(k), R = distant[k], hl = L === undefined ? null : empreinte(L), hr = R ? empreinte(R[1]) : null;
    if (L === undefined) { if (!(k in base) || base[k] !== hr) poser[k] = R[1]; continue; }
    if (!R) { garder(k, L, defaut(k, L) ? 0 : dates[k] ?? maintenant); continue; }
    if (hl === hr) continue;
    if (UNIR[k] && Array.isArray(L) && Array.isArray(R[1]) && (premier || k === 'faites' || k === 'fonds')) {
      const u = UNIR[k](R[1], L), hu = empreinte(u); if (hu !== hr) garder(k, u, maintenant); if (hu !== hl) poser[k] = u; continue;
    }
    // Premier lien : le compte gagne, sauf s'il n'a que le réglage de départ. Ensuite : le dernier changement gagne.
    const ici = premier ? R[0] === 0 && !defaut(k, L) : base[k] === hr || (base[k] !== hl && (dates[k] ?? maintenant) >= R[0]);
    if (ici) garder(k, L, Math.max(dates[k] ?? maintenant, R[0] + 1)); else poser[k] = R[1];
  }
  return { fiche, poser, envoyer };
}

// ───────── Chiffrement ─────────
const b64 = (o) => { let t = ''; const u = new Uint8Array(o); for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(t); }, deB64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
const propre = (phrase) => phrase.normalize('NFKC').trim().replace(/\s+/g, ' ');
async function cleDe(phrase, sel) {
  const m = await crypto.subtle.importKey('raw', new TextEncoder().encode(propre(phrase)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: deB64(sel), iterations: TOURS }, m, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); // clé non extractible
}
const lie = (uid) => new TextEncoder().encode(`studio-recitation/1/${uid}`);
async function fermer(objet, cle, uid) { const iv = crypto.getRandomValues(new Uint8Array(12)); return { iv: b64(iv), coffre: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: lie(uid) }, cle, new TextEncoder().encode(JSON.stringify(objet)))) }; }
async function ouvrirCoffre({ iv, coffre }, cle, uid) {
  try { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(iv), additionalData: lie(uid) }, cle, deB64(coffre)))); } catch { throw new Souci('Cette phrase n’est pas la bonne.', 'phrase'); }
}
// La clé reste dans la base du navigateur : la phrase n'est ni gardée ni redemandée.
const base = (faire) => new Promise((ok, non) => {
  const o = indexedDB.open('studio-recitation-synchro', 1); o.onupgradeneeded = () => o.result.createObjectStore('cles'); o.onerror = () => non(o.error);
  o.onsuccess = () => { const db = o.result, t = db.transaction('cles', 'readwrite'), r = faire(t.objectStore('cles')); t.oncomplete = () => { db.close(); ok(r?.result); }; t.onerror = t.onabort = () => { db.close(); non(t.error); }; };
});

// ───────── Google et Firestore ─────────
const HORS = 'Pas de connexion. Tes réglages partiront dès que tu seras en ligne.';
const CAUSES = {
  'auth/popup-blocked': 'Ton navigateur a bloqué la fenêtre de Google. Autorise les fenêtres pour ce site, puis réessaie.', 'auth/popup-closed-by-user': 'La fenêtre de Google a été fermée avant la fin.', 'auth/cancelled-popup-request': 'La fenêtre de Google a été fermée avant la fin.',
  'auth/network-request-failed': HORS, 'auth/unauthorized-domain': 'Ce site n’est pas encore autorisé dans Firebase (Authentication, Paramètres, Domaines autorisés).', 'auth/operation-not-allowed': 'La connexion Google n’est pas activée dans Firebase (Authentication, Mode de connexion).',
  'auth/configuration-not-found': 'La connexion Google n’est pas activée dans Firebase (Authentication, Mode de connexion).', 'auth/user-disabled': 'Ce compte a été désactivé.', 'auth/user-token-expired': 'Reconnecte-toi pour continuer la synchronisation.', 'auth/user-not-found': 'Reconnecte-toi pour continuer la synchronisation.',
};
const clair = (e) => (e instanceof Souci ? e : CAUSES[e?.code] ? new Souci(CAUSES[e.code], e.code) : /import|fetch|load/i.test(e?.message ?? '') && !e.code ? new Souci(navigator.onLine ? 'Impossible de charger la connexion Google. Vérifie ta connexion ou ton bloqueur de publicités.' : HORS, 'reseau') : new Souci(`La synchronisation a échoué (${e?.code ?? e?.message ?? e}).`, e?.code));
let fb = null;
const google = () => (fb ||= (async () => {
  const [{ initializeApp }, A] = await Promise.all([import(`${SDK}firebase-app.js`), import(`${SDK}firebase-auth.js`)]);
  const auth = A.getAuth(initializeApp(COMPTE)); auth.languageCode = langue; await auth.authStateReady(); return { A, auth };
})().catch((e) => { fb = null; throw e; }));
async function appel(chemin, methode = 'GET', corps, keepalive = false) {
  const { auth } = await google(); if (!auth.currentUser) throw new Souci('Reconnecte-toi pour continuer la synchronisation.', 'connexion');
  const jeton = await auth.currentUser.getIdToken(); let r;
  try { r = await fetch(FIRESTORE + chemin, { method: methode, headers: { authorization: `Bearer ${jeton}`, ...(corps && { 'content-type': 'application/json' }) }, body: corps && JSON.stringify(corps), keepalive }); } catch { throw new Souci(HORS, 'reseau'); }
  if (r.ok) return r.json(); const e = (await r.json().catch(() => null))?.error, etat = [].concat(e ?? [])[0]?.status ?? e?.status;
  if (r.status === 404 && methode !== 'POST') return null;
  if (['FAILED_PRECONDITION', 'ALREADY_EXISTS', 'ABORTED', 'NOT_FOUND'].includes(etat) && methode === 'POST') throw new Souci('Un autre appareil vient d’écrire.', 'conflit');
  if (r.status === 401 || r.status === 403) throw new Souci('Firebase refuse l’accès à ta fiche. Les règles de Firestore sont peut-être incomplètes.', 'refus');
  if (r.status === 429) throw new Souci('La limite gratuite du jour est atteinte. La synchronisation reprendra demain.', 'limite');
  throw new Souci(`Firebase ne répond pas comme prévu (${r.status}${etat ? `, ${etat}` : ''}).`, 'serveur');
}
const racine = () => `projects/${COMPTE.projectId}/databases/(default)/documents`;
async function lireFiche(uid) { const d = await appel(`${racine()}/fiches/${uid}`); return d && { sel: d.fields.sel.stringValue, iv: d.fields.iv.stringValue, coffre: d.fields.coffre.stringValue, version: d.updateTime }; }
async function ecrireFiche(uid, { sel, iv, coffre }, version, keepalive) {
  const texte = (stringValue) => ({ stringValue });
  const r = await appel(`${racine()}:commit`, 'POST', { writes: [{ update: { name: `${racine()}/fiches/${uid}`, fields: { v: { integerValue: '1' }, sel: texte(sel), iv: texte(iv), coffre: texte(coffre) } }, updateTransforms: [{ fieldPath: 'maj', setToServerValue: 'REQUEST_TIME' }], ...(version === undefined ? {} : { currentDocument: version ? { updateTime: version } : { exists: false } }) }] }, keepalive && coffre.length < 50000);
  return r.writeResults[0].updateTime;
}

// ───────── Moteur et écran ─────────
/** app : { importe(), occupe(), defaut(cle, valeur), poser(valeurs), change() }. poser met à jour l'appli ouverte, change est appelé quand l'état affiché change. */
export function preparerSynchro(app) {
  const possible = !!COMPTE && !!globalThis.crypto?.subtle && 'indexedDB' in globalThis;
  let E = lire('synchro') ?? null, cle = null, cause = '', enCours = null, encore = false, attente = 0, silence = false, reprise = 0;
  const garderEtat = () => { try { if (E) localStorage.setItem('synchro', JSON.stringify(E)); else localStorage.removeItem('synchro'); } catch { /* stockage indisponible */ } };
  const dire = (c) => { cause = c; app.change(); if ($('d-synchro').open && ecran === 'etat') montrerEtat(); };

  // Retient la date de chaque changement au moment où il est fait.
  function noter() { if (!E || silence) return false; let neuf = false; for (const [k, v] of entrees({ importe: app.importe() })) { const h = empreinte(v); if (h !== E.base[k]) { if (E.vu?.[k] !== h) { E.dates[k] = Date.now(); (E.vu ??= {})[k] = h; neuf = true; } } else if (E.dates[k]) { delete E.dates[k]; delete E.vu?.[k]; } } if (neuf) garderEtat(); return neuf; }
  addEventListener('garde', () => { if (!E || silence) return; clearTimeout(attente); attente = setTimeout(() => { if (noter() || Object.keys(E?.dates ?? {}).length) { clearTimeout(attente); attente = setTimeout(() => synchroniser(), 2200); } }, 300); });

  async function tour(adieu) {
    if (!E) return; if (app.occupe()) { reprise = setTimeout(() => synchroniser(), 15000); return; } // on ne touche à rien pendant une création ou un envoi
    cle ||= await base((s) => s.get(E.uid)); if (!cle) throw new Souci('Retape ta phrase secrète pour continuer la synchronisation.', 'phrase');
    noter();
    for (let essai = 0; essai < 5; essai++) {
      const d = await lireFiche(E.uid); if (!E) return;
      if (!d) { await oublier(); throw new Souci('La synchronisation a été supprimée depuis un autre appareil. Tes réglages restent ici.', 'supprimee'); }
      if (d.sel !== E.sel) throw new Souci('Ta phrase secrète a changé sur un autre appareil. Tape la nouvelle.', 'phrase');
      const local = entrees({ importe: app.importe() }), distant = (await ouvrirCoffre(d, cle, E.uid)).e, m = melanger({ local, distant, base: E.base, dates: E.dates, defaut: app.defaut, premier: E.premier });
      if (app.importe()) delete m.poser['studio:projet'];
      if (m.envoyer) { try { await ecrireFiche(E.uid, { sel: E.sel, ...(await fermer({ e: m.fiche }, cle, E.uid)) }, d.version, adieu); } catch (e) { if (e.code === 'conflit') { await new Promise((ok) => setTimeout(ok, 150 + Math.random() * 400)); continue; } throw e; } }
      if (!E) return;
      // Ce qui a changé ici pendant l'échange n'est pas écrasé : il repartira au tour suivant.
      const apres = entrees({ importe: app.importe() }); for (const k of Object.keys(m.poser)) if (empreinte(apres.get(k)) !== empreinte(local.get(k))) delete m.poser[k];
      silence = true; try { if (Object.keys(m.poser).length) await app.poser(m.poser); } finally { silence = false; }
      for (const [k, [, v]] of Object.entries(m.fiche)) { const h = empreinte(v); if (!(k === 'studio:projet' && app.importe())) E.base[k] = h; if (E.vu?.[k] === h || k in m.poser) { delete E.dates[k]; delete E.vu?.[k]; } }
      E.premier = false; E.le = Date.now(); delete E.arret; garderEtat(); if (noter()) encore = true; return;
    }
    throw new Souci('Tes deux appareils écrivent en même temps. Nouvel essai dans un instant.', 'conflit');
  }
  function synchroniser(adieu = false) {
    if (!possible || !E) return Promise.resolve(); if (enCours) { encore = true; return enCours; }
    clearTimeout(reprise); app.change();
    enCours = tour(adieu).then(() => { cause = ''; }, (e) => { const x = clair(e); if (x.code !== 'reseau' || $('d-synchro').open) console.warn('synchro', x.code, x.message); cause = x.message; if (E) { E.arret = x.code; garderEtat(); } if (['conflit', 'reseau', 'serveur'].includes(x.code)) reprise = setTimeout(() => synchroniser(), 45000); })
      .finally(() => { enCours = null; dire(cause); if (encore) { encore = false; if (!cause) synchroniser(); } });
    return enCours;
  }
  async function oublier() { const uid = E?.uid; clearTimeout(attente); clearTimeout(reprise); E = null; cle = null; garderEtat(); if (uid) await base((s) => s.delete(uid)).catch(() => {}); }

  // ── Écran
  const d = $('d-synchro'), corps = $('y-corps'); let ecran = '', apres = null;
  const montrer = (nom, ...x) => { ecran = nom; corps.replaceChildren(...x.filter(Boolean)); d.scrollTop = 0; };
  const note = (t) => el('p', { className: 'note', textContent: t }), erreur = (t) => t && el('p', { className: 'erreur', textContent: t, role: 'alert' });
  const bouton = (t, onclick, classe = '') => el('button', { type: 'button', textContent: t, className: classe, onclick });
  const vie = () => el('a', { href: 'confidentialite.html', target: '_blank', rel: 'noopener', textContent: 'Ce qui est enregistré, et comment l’effacer' });
  const deuxFois = (b, texte, faire) => { let t = 0; b.onclick = () => { if (t) { clearTimeout(t); faire(b); return; } const avant = b.textContent; b.textContent = texte; t = setTimeout(() => { t = 0; b.textContent = avant; }, 4000); }; return b; };
  function ouvrir(ensuite = null) { apres = typeof ensuite === 'function' ? ensuite : null; if (!d.open) d.showModal(); if (E && !['phrase', 'connexion'].includes(E.arret)) { montrerEtat(); synchroniser(); } else accueil(E ? cause : ''); }

  function accueil(c = '', info = '') {
    const b = bouton('Connexion à Google…', connecter, 'principal'); b.disabled = true;
    montrer('accueil', el('p', { textContent: 'Retrouve tes réglages, tes styles et tes clés sur ton téléphone et ton ordinateur.' }), note('C’est facultatif et gratuit : l’appli marche pareil sans compte. Tout est chiffré avant de quitter ton appareil.'), info && el('p', { textContent: info }), erreur(c), b, el('p', { className: 'note' }, vie()));
    // Google se charge avant l'appui, sinon le navigateur bloque sa fenêtre.
    google().then(({ auth }) => { if (ecran !== 'accueil') return; b.disabled = false; b.textContent = 'Continuer avec Google'; if (auth.currentUser) suite(auth.currentUser); }, (e) => { if (ecran === 'accueil') montrer('accueil', erreur(clair(e).message), bouton('Réessayer', () => accueil(), 'principal')); });
  }
  async function connecter() {
    try { const { A, auth } = await google(), g = new A.GoogleAuthProvider(); g.setCustomParameters({ prompt: 'select_account' }); await suite((await A.signInWithPopup(auth, g)).user); } catch (e) { accueil(clair(e).message); }
  }
  async function suite(user) {
    montrer('attente', note('Recherche de ta fiche…'));
    try { const f = await lireFiche(user.uid); if (f) demanderPhrase(user, f); else choisirPhrase(user); } catch (e) { montrer('attente', erreur(clair(e).message), bouton('Réessayer', () => suite(user), 'principal'), autreCompte()); }
  }
  const autreCompte = () => bouton('Changer de compte Google', async () => { await oublier(); const { A, auth } = await google(); await A.signOut(auth).catch(() => {}); accueil(); }, 'discret');
  function formulaire(user, neuve, texte, valider) {
    const champ = el('input', { type: 'password', autocomplete: neuve ? 'new-password' : 'current-password', autocapitalize: 'off', spellcheck: false, id: 'y-phrase', required: true, minLength: neuve ? MIN_PHRASE : 1 });
    const voir = el('input', { type: 'checkbox' }), dit = el('p', { className: 'erreur', role: 'alert', hidden: true }), b = el('button', { type: 'submit', className: 'principal', textContent: texte }); voir.onchange = () => { champ.type = voir.checked ? 'text' : 'password'; };
    const f = el('form', { className: 'pile' }, el('input', { type: 'email', value: user.email ?? '', autocomplete: 'username', hidden: true, readOnly: true }), el('label', {}, 'Ta phrase secrète', champ), el('label', { className: 'bascule' }, 'Montrer la phrase', voir), dit, b); f.noValidate = true;
    f.onsubmit = async (ev) => {
      ev.preventDefault(); const p = propre(champ.value); dit.hidden = true;
      if (neuve && (p.length < MIN_PHRASE || new Set(p.toLowerCase()).size < 6)) { dit.textContent = `Trop facile à deviner. Il faut au moins ${MIN_PHRASE} caractères, par exemple quatre mots sans lien.`; dit.hidden = false; return; }
      b.disabled = true; b.textContent = 'Un instant…'; try { await valider(p); } catch (e) { dit.textContent = clair(e).message; dit.hidden = false; b.disabled = false; b.textContent = texte; }
    };
    return f;
  }
  async function relier(user, sel, k, { premier }) { cle = k; await base((s) => s.put(k, user.uid)); E = { uid: user.uid, mail: user.email ?? '', sel, base: {}, dates: {}, premier, le: 0 }; garderEtat(); await synchroniser(); if (cause) throw new Souci(cause); const suiteApp = apres; apres = null; montrerEtat(); if (suiteApp) { d.close(); suiteApp(); } }
  function choisirPhrase(user, oubliee = false) {
    montrer('phrase', el('p', { textContent: oubliee ? 'Choisis une nouvelle phrase. Ta fiche sera remplacée par les réglages de cet appareil.' : 'Choisis une phrase secrète. Tu la taperas une seule fois sur chaque appareil.' }), note(`Par exemple quatre mots sans lien entre eux. Personne d’autre ne la connaît, même pas nous : note-la, ou laisse ton navigateur la retenir.`),
      formulaire(user, true, oubliee ? 'Remplacer ma fiche' : 'Synchroniser cet appareil', async (p) => {
        const sel = b64(crypto.getRandomValues(new Uint8Array(16))), k = await cleDe(p, sel); await ecrireFiche(user.uid, { sel, ...(await fermer({ e: {} }, k, user.uid)) }, oubliee ? undefined : null); await relier(user, sel, k, { premier: true });
      }), note(`Compte : ${user.email}`), autreCompte());
  }
  function demanderPhrase(user, f) {
    montrer('phrase', el('p', { textContent: 'Tu as déjà une fiche. Tape la phrase secrète choisie sur ton autre appareil.' }),
      formulaire(user, false, 'Récupérer mes réglages', async (p) => { const k = await cleDe(p, f.sel); await ouvrirCoffre(f, k, user.uid); await relier(user, f.sel, k, { premier: true }); }),
      note('Les réglages de ton compte remplaceront ceux de cet appareil. Tes styles, tes voix préférées et tes vidéos déjà créées s’additionnent.'), note(`Compte : ${user.email}`), bouton('J’ai oublié ma phrase', () => choisirPhrase(user, true), 'discret'), autreCompte());
  }
  const quand = () => { const s = Math.round((Date.now() - (E?.le ?? 0)) / 1000); return !E?.le ? 'Pas encore synchronisé.' : s < 60 ? 'Synchronisé à l’instant.' : s < 3600 ? `Synchronisé il y a ${Math.floor(s / 60)} min.` : `Synchronisé le ${new Date(E.le).toLocaleString(LOCALE, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.`; };
  function montrerEtat() {
    if (!E) { accueil(cause); return; }
    const b = bouton(enCours ? 'Synchronisation…' : 'Synchroniser maintenant', () => { synchroniser(); montrerEtat(); }); b.disabled = !!enCours;
    montrer('etat', el('p', { textContent: quand() }), erreur(cause), ['phrase', 'connexion', 'auth/user-token-expired', 'auth/user-not-found'].includes(E.arret) && cause ? bouton('Me reconnecter', () => { E.arret = ''; accueil(); }, 'principal') : b,
      note('Pour l’avoir sur un autre appareil, ouvre l’appli là-bas, touche « Synchroniser mes appareils » et choisis le même compte Google.'), note(`Compte : ${E.mail}`),
      bouton('Changer de compte Google', changer),
      deuxFois(bouton('Arrêter sur cet appareil', null), 'Appuie encore pour arrêter', async () => { const { A, auth } = await google().catch(() => ({})); await oublier(); if (auth) await A.signOut(auth).catch(() => {}); cause = ''; app.change(); accueil(); }),
      deuxFois(bouton('Supprimer mon compte et ma fiche', null, 'discret'), 'Appuie encore pour tout supprimer', supprimer), el('p', { className: 'note' }, vie()));
  }
  function changer() {
    const choisir = () => { app.change(); accueil('', 'Choisis maintenant le bon compte Google.'); };
    const garder = async () => { const { A, auth } = await google().catch(() => ({})); await oublier(); if (auth) await A.signOut(auth).catch(() => {}); cause = ''; choisir(); };
    const effacer = bouton('Changer et effacer l’ancienne fiche', () => supprimer(effacer, choisir), 'principal');
    montrer('changer', el('p', { textContent: 'Tu vas choisir un autre compte Google. Tes réglages restent sur cet appareil.' }), note(`Compte : ${E.mail}`), effacer, bouton('Changer et garder l’ancienne fiche', garder),
      note('Efface l’ancienne fiche si tu t’es trompé de compte. Garde-la si un autre appareil s’en sert encore.'), bouton('Annuler', montrerEtat, 'discret'));
  }
  async function supprimer(b, ensuite = null) {
    b.disabled = true; b.textContent = 'Suppression…';
    try {
      const { A, auth } = await google(), u = auth.currentUser; if (!u) throw new Souci('Reconnecte-toi pour continuer la synchronisation.', 'connexion');
      await appel(`${racine()}/fiches/${u.uid}`, 'DELETE');
      try { await A.deleteUser(u); } catch (e) { if (e.code !== 'auth/requires-recent-login') throw e; await A.reauthenticateWithPopup(u, new A.GoogleAuthProvider()); await A.deleteUser(u); }
      await oublier(); cause = ''; if (ensuite) { ensuite(); return; } app.change(); montrer('fini', el('p', { textContent: 'Ton compte et ta fiche sont supprimés. Tes réglages restent sur cet appareil.' }), bouton('Fermer', () => d.close(), 'principal'));
    } catch (e) { montrer('fini', erreur(`${clair(e).message} La suppression n’est pas terminée.`), bouton('Réessayer', () => { montrerEtat(); }, 'principal')); }
  }

  if (possible) {
    $('y-fermer').onclick = () => d.close(); d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    if (E) { const lancer = () => synchroniser(); if ('requestIdleCallback' in window) requestIdleCallback(lancer, { timeout: 2500 }); else setTimeout(lancer, 1200); }
    addEventListener('online', () => synchroniser());
    document.addEventListener('visibilitychange', () => { if (!E) return; if (document.hidden) { if (noter() || Object.keys(E.dates).length) synchroniser(true); } else if (Date.now() - (E.le || 0) > 15000) synchroniser(); });
  }
  return { possible, ouvrir, synchroniser, etat: () => (E ? { mail: E.mail, texte: enCours ? 'Synchronisation…' : cause || quand(), souci: !!cause } : null) };
}
