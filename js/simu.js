// Aperçu « comme sur TikTok » : l'habillage de l'appli (onglets, boutons, légende, menu) posé sur la vidéo. Dessiné ici, rien n'est envoyé.
const el = (tag, props = {}, ...enfants) => { const e = Object.assign(document.createElement(tag), props); e.append(...enfants.filter(Boolean)); return e; };
const icone = (d, plein = true) => { const x = el('i'); x.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"${plein ? ' class="plein"' : ''}><path d="${d}"/></svg>`; return x; };
const grande = (d) => { const x = icone(d); x.firstChild.setAttribute('viewBox', '2 2 20 20'); return x; }; // le dessin remplit sa case
const D = {
  coeur: 'M12 20.6C6.2 16.4 2.8 13 2.8 8.9 2.8 6 5 3.9 7.7 3.9c1.7 0 3.3.9 4.3 2.4 1-1.5 2.6-2.4 4.3-2.4 2.7 0 4.9 2.1 4.9 5 0 4.1-3.4 7.5-9.2 11.7z',
  bulle: 'M12 3.4c-5.2 0-9.4 3.4-9.4 7.8 0 4.300 3.800 7.600 8.800 7.800v2.600c4.900-1.900 10-5.900 10-10.500 0-4.300-4.200-7.700-9.400-7.700zM7.700 12.500a1.300 1.300 0 1 1 0-2.600 1.300 1.300 0 0 1 0 2.600zm4.300 0a1.300 1.300 0 1 1 0-2.600 1.300 1.300 0 0 1 0 2.600zm4.300 0a1.300 1.300 0 1 1 0-2.600 1.300 1.300 0 0 1 0 2.600z',
  favori: 'M5.500 3.500h13v17L12 16.200l-6.500 4.300z', partage: 'M13.500 4.200 22 11.700l-8.500 7.500v-4.400c-5.500 0-9 1.700-11.500 5.200.7-6 4.200-10.700 11.500-11.300z',
  loupe: 'M10.500 4a6.500 6.500 0 1 1 0 13 6.500 6.500 0 0 1 0-13zM15.300 15.300 20.500 20.500', note: 'M9 18V5.500l10-2V16M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM19 16a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z',
  maison: 'M3.500 11 12 3.800 20.500 11v9.500h-6v-6h-5v6h-6z', amis: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c0-3.800 2.800-6.500 6.500-6.500s6.500 2.700 6.500 6.500M16 4.500a3.300 3.300 0 0 1 0 6.200M18 14c2.200.9 3.500 3 3.500 6',
  boite: 'M4 4.500h16v12h-6l-2 3-2-3H4zM8 10.500h8', profil: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20.500c0-4 3.300-6.500 7.500-6.500s7.500 2.500 7.500 6.500', lire: 'M8 4.800v14.400L19.500 12z',
};
const CHIFFRES = { coeur: 1248, bulle: 36, favori: 215, partage: 94 }; // des nombres d'exemple, pour voir la place qu'ils prennent
const nombre = (n) => n.toLocaleString('fr-FR').replace(/\s/g, ' ');

export function dessinerSimu(boite, { pseudo, legende }) {
  const nom = (pseudo || 'ton_compte').replace(/^@/, '');
  const compteur = (cle, titre) => {
    let oui = false; const n = el('small', { textContent: nombre(CHIFFRES[cle]), translate: false }), b = el('button', { type: 'button', className: `s-${cle}`, ariaLabel: titre }, grande(D[cle]), n);
    if (cle === 'coeur' || cle === 'favori') { b.ariaPressed = 'false'; b.onclick = () => { oui = !oui; b.ariaPressed = String(oui); n.textContent = nombre(CHIFFRES[cle] + oui); }; } return b;
  };
  const texte = el('p', { className: 's-legende', dir: 'auto', translate: false }), suite = el('button', { type: 'button', className: 's-plus', textContent: 'plus' });
  for (const m of legende.trim().split(/(#[^\s#]+)/)) texte.append(m.startsWith('#') ? el('b', { textContent: m }) : m);
  const bas = el('div', { className: 's-bas' }, el('b', { className: 's-nom', textContent: nom, translate: false }), texte, suite, el('p', { className: 's-son' }, icone(D.note, false), el('span', { textContent: `son original, ${nom}` })));
  suite.onclick = () => { const o = bas.classList.toggle('ouvert'); suite.textContent = o ? 'moins' : 'plus'; };
  const menu = [['maison', 'Accueil'], ['amis', 'Ami(e)s'], null, ['boite', 'Messages'], ['profil', 'Profil']];
  boite.replaceChildren(
    el('div', { className: 's-haut' }, el('span', { textContent: 'Suivis' }), el('b', { textContent: 'Pour toi' }), icone(D.loupe, false)), el('div', { className: 's-lire' }, icone(D.lire)),
    el('div', { className: 's-cote' }, el('span', { className: 's-photo', translate: false }, nom[0].toUpperCase(), el('em', { textContent: '+' })), compteur('coeur', 'J’aime'), compteur('bulle', 'Commentaires'), compteur('favori', 'Favoris'), compteur('partage', 'Partages'), el('span', { className: 's-disque' })),
    bas, el('div', { className: 's-ligne' }, el('i')),
    el('div', { className: 's-menu' }, ...menu.map((m, i) => (m ? el('span', { className: i ? '' : 'ici' }, icone(D[m[0]], !i), el('small', { textContent: m[1] })) : el('span', { className: 's-ajout', textContent: '+' })))));
  suite.hidden = texte.scrollHeight <= texte.clientHeight + 2;
}
