// Les vidéos programmées, plein écran, l'une sous l'autre : on glisse vers le haut comme sur TikTok. En haut, le jour et l'heure où chacune partira.
import { LOCALE } from './langue.js?v=60';
import { RESEAUX } from './zernio.js?v=60';
import { heureLocale, jourLocal } from './serie.js?v=60';
const el = (tag, props = {}, ...enfants) => { const e = Object.assign(document.createElement(tag), props); e.append(...enfants.filter(Boolean)); return e; };
const icone = (d, plein) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); if (plein) s.classList.add('plein'); s.innerHTML = `<path d="${d}"/>`; return s; };
export const adresseVideo = (p) => p.mediaItems?.find((m) => m.type === 'video' && m.url)?.url ?? '';

/** Aujourd'hui, Demain, ou « Mercredi 6 janvier ». */
export function direJour(date) {
  const j = jourLocal(date), auj = new Date(); if (j === jourLocal(auj)) return 'Aujourd’hui'; auj.setDate(auj.getDate() + 1); if (j === jourLocal(auj)) return 'Demain';
  const t = date.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' }); return t[0].toUpperCase() + t.slice(1);
}

/** posts : vidéos prévues, dans l'ordre ; debut : par laquelle commencer ; modifier(post) : ouvre sa fiche dans le programme. */
export function defiler(posts, debut, modifier) {
  let ici = -1, muet = false, ferme = false; const avant = document.activeElement;
  const cartes = posts.map((p, i) => {
    const d = new Date(p.scheduledFor), url = adresseVideo(p), [titre, ...suite] = (p.content || 'Sans légende').split('\n');
    const v = url && el('video', { playsInline: true, loop: true, preload: 'none' }), dit = el('p', { className: 'defile-dit', role: 'status', hidden: !!url, textContent: url ? '' : 'Zernio n’a pas gardé cette vidéo : l’aperçu n’est pas possible, mais elle partira quand même.' });
    if (v) v.onerror = () => { if (!v.getAttribute('src')) return; dit.textContent = 'L’aperçu ne se lit pas ici. Elle partira quand même.'; dit.hidden = false; };
    const texte = el('div', { className: 'defile-texte' }, el('b', { textContent: titre, translate: false }), el('p', { textContent: suite.join('\n').trim(), translate: false })); texte.onclick = (e) => { e.stopPropagation(); texte.classList.toggle('tout'); };
    const c = el('section', { className: 'defile-carte', ariaLabel: `Vidéo ${i + 1} sur ${posts.length}` }, v, dit,
      el('header', {}, el('b', {}, el('span', { textContent: direJour(d) }), ' ', el('time', { textContent: heureLocale(d) })), el('small', { textContent: [...new Set((p.platforms ?? []).map((j) => RESEAUX[j.platform]?.nom ?? j.platform))].join(' et ') })), texte);
    c.onclick = () => { if (!v) return; if (v.paused) { v.play().catch(() => {}); c.classList.remove('pause'); } else { v.pause(); c.classList.add('pause'); } };
    c.append(Object.assign(icone('M8 4.8v14.4L19.5 12z', true), {})); return { c, v, url, p };
  });
  const rail = el('div', { className: 'defile-rail', tabIndex: 0 }, ...cartes.map((x) => x.c)), compte = el('small', { className: 'defile-compte' });
  const son = el('button', { type: 'button', ariaLabel: 'Couper le son', onclick: () => { muet = !muet; for (const x of cartes) if (x.v) x.v.muted = muet; son.classList.toggle('coupe', muet); son.ariaLabel = muet ? 'Remettre le son' : 'Couper le son'; } }, icone('M4 9.5v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11'.replace(/(\.\d)00/g, '$1')));
  const boite = el('div', { className: 'defile', role: 'dialog', ariaModal: 'true', ariaLabel: 'Tes vidéos prévues' }, rail,
    el('div', { className: 'defile-haut' }, el('button', { type: 'button', ariaLabel: 'Fermer', onclick: () => history.back() }, icone('M6 6l12 12M18 6 6 18')), compte, son),
    el('button', { type: 'button', className: 'defile-modifier', textContent: 'Modifier', onclick: () => { const p = cartes[ici].p; suiteFermeture = () => modifier(p); history.back(); } }));
  let suiteFermeture = null;
  // Seules la vidéo affichée et la suivante sont chargées : les autres rendent leur mémoire.
  function montrer(i) {
    if (i === ici || !cartes[i]) return; ici = i; compte.textContent = `${i + 1} sur ${cartes.length}`;
    cartes.forEach((x, k) => {
      if (!x.v) return; const pres = k === i || k === i + 1;
      if (pres && x.v.getAttribute('src') !== x.url) { x.v.preload = k === i ? 'auto' : 'metadata'; x.v.src = x.url; } else if (!pres && Math.abs(k - i) > 1 && x.v.getAttribute('src')) { x.v.removeAttribute('src'); x.v.load(); }
      if (k === i) { x.v.preload = 'auto'; x.v.muted = muet; x.c.classList.remove('pause'); x.v.play().catch((e) => { if (e.name === 'NotAllowedError' && k === ici) x.c.classList.add('pause'); }); } else { x.v.pause(); if (x.v.readyState) x.v.currentTime = 0; }
    });
  }
  const vue = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) montrer(cartes.findIndex((x) => x.c === e.target)); }, { root: rail, threshold: 0.6 });
  function fermer() { if (ferme) return; ferme = true; vue.disconnect(); for (const x of cartes) if (x.v) { x.v.pause(); x.v.removeAttribute('src'); x.v.load(); } removeEventListener('popstate', fermer); removeEventListener('keydown', touche); boite.remove(); document.documentElement.classList.remove('fige'); avant?.focus?.({ preventScroll: true }); suiteFermeture?.(); }
  const touche = (e) => { const k = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (e.key === 'Escape') history.back(); else if (k) { e.preventDefault(); cartes[ici + k]?.c.scrollIntoView({ behavior: 'smooth' }); } else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); cartes[ici]?.c.click(); } };
  history.pushState({ defile: 1 }, ''); addEventListener('popstate', fermer); addEventListener('keydown', touche); // le bouton retour du téléphone ferme
  document.documentElement.classList.add('fige'); document.body.append(boite); rail.scrollTop = debut * rail.clientHeight; cartes.forEach((x) => vue.observe(x.c)); montrer(debut); rail.focus({ preventScroll: true });
}
