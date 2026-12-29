// Montage : plusieurs fonds à la suite dans une même vidéo.
// Un plan commence au verset v, d secondes après le début de ce verset : si on change de voix, il suit le verset.
let suite = 0;
export const nouveau = (fond, v = null, d = 0, plus = {}) => ({ id: `${Date.now().toString(36)}${suite++}`, v, d, fond, debut: 0, fin: 0, z: 1, x: null, y: 0.5, sombre: 0, trans: 'fondu', fondu: 0.8, ...plus });
export const simple = (p) => !p.debut && !p.fin && p.z === 1 && p.x === null && p.y === 0.5 && !p.sombre;
export const foyer = (p) => p.x ?? p.fond.sujet ?? 0.5;

// Place les plans dans le temps. portions : [{ v, t0, duree, avert }]. Rend une ligne par plan : { plan, i, d, t0, t1 }.
export function situer(plans, portions) {
  const total = portions.reduce((a, p) => a + p.duree, 0);
  const l = plans.map((plan, k) => {
    if (!k) return { plan, i: 0, d: 0, t0: 0 };
    const i = portions.findIndex((p) => !p.avert && p.v >= plan.v); if (i < 0) return { plan, i: portions.length, d: 0, t0: total };
    const d = portions[i].v === plan.v ? Math.min(plan.d, portions[i].duree * 0.95) : 0; return { plan, i, d, t0: portions[i].t0 + d };
  });
  l.forEach((x, k) => { x.t1 = l[k + 1]?.t0 ?? total; });
  // s : début visible. La transition est centrée sur la coupe, et ne mange jamais tout un plan court. f : sa durée.
  l.forEach((x, k) => { x.f = k ? Math.max(0, Math.min(x.plan.fondu, (x.t1 - x.t0) * 0.8, (x.t0 - l[k - 1].t0) * 0.8)) : 0; x.s = x.t0 - x.f / 2; }); return l;
}
// Transitions. melange(genre, q) dit comment dessiner l'ancien plan (a) et le nouveau (n) à l'avancement q, de 0 à 1.
// o : opacité, e : échelle, x : décalage en largeurs, flou : de 0 à 1, noir : assombrissement. L'aperçu et la vidéo suivent la même règle.
export const TRANSITIONS = [['net', 'Net'], ['fondu', 'Fondu'], ['flou', 'Flou'], ['zoom', 'Zoom doux'], ['noir', 'Par le noir'], ['glisse', 'Glissé']];
export function melange(genre, q) {
  const d = q * q * (3 - 2 * q), g = q < 0.5 ? 4 * q ** 3 : 1 - (2 - 2 * q) ** 3 / 2, b = Math.sin(Math.PI * q), plan = (x) => ({ o: 1, e: 1, x: 0, flou: 0, noir: 0, ...x });
  if (genre === 'flou') return { a: plan({ flou: b, e: 1 + 0.07 * b }), n: plan({ o: d, flou: b, e: 1 + 0.07 * b }) };
  if (genre === 'zoom') return { a: plan({ e: 1 + 0.16 * d }), n: plan({ o: d, e: 1.16 - 0.16 * d }) };
  if (genre === 'noir') return { a: plan({ noir: Math.min(1, d * 2) }), n: plan({ o: d < 0.5 ? 0 : 1, noir: Math.max(0, 2 - d * 2) }) };
  if (genre === 'glisse') return { a: plan({ x: -0.3 * g, noir: 0.45 * g }), n: plan({ x: 1 - g }) };
  return { a: plan(), n: plan({ o: d }) };
}
export const rangA = (l, i, t) => { let k = 0; while (l[k + 1] && (l[k + 1].i < i || (l[k + 1].i === i && l[k + 1].d <= t + 0.015))) k++; return k; };

// Aperçu : deux couches en alternance. Une seule vidéo tourne à la fois, la suivante est déjà chargée dessous.
export function creerScene(cadre, { adresse, identite, affiche, souci }) {
  const boite = document.createElement('div'); boite.id = 'f-plans';
  const couches = [0, 1].map(() => {
    const e = document.createElement('div'), v = document.createElement('video'), i = document.createElement('img'), o = document.createElement('i');
    Object.assign(v, { muted: true, playsInline: true, preload: 'auto', crossOrigin: 'anonymous' }); v.setAttribute('playsinline', ''); i.alt = ''; e.append(v, i, o); boite.append(e);
    const c = { e, v, i, o, cle: '', plan: null }; v.addEventListener('error', () => { if (v.getAttribute('src') && c.plan) souci(c.plan); }); return c;
  });
  cadre.prepend(boite);
  let liste = [], devant = 0, k = -1, fige = null, mouvant = false;
  const poserStyle = (c, m, sombre) => { const cle = `${m.o}/${m.e}/${m.x}/${m.flou}/${m.noir}/${sombre}`; if (c.vu === cle) return; c.vu = cle; Object.assign(c.e.style, { opacity: m.o, transform: m.e === 1 && !m.x ? '' : `translateX(${m.x * 100}%) scale(${m.e})`, filter: m.flou > 0.02 ? `blur(${(m.flou * boite.clientWidth * 0.03).toFixed(1)}px)` : '' }); c.o.style.opacity = 1 - (1 - sombre / 100) * (1 - m.noir); };
  const REPOS = melange('fondu', 1).n;

  function habiller(c, plan) {
    const f = plan.fond, genre = f.type === 'uni' ? 'uni' : f.type === 'photo' ? 'photo' : 'video', src = genre === 'uni' ? f.couleur : adresse(f), cle = `${genre} ${genre === 'uni' ? src : identite(f)}`;
    c.plan = plan; c.e.dataset.genre = genre;
    if (c.cle !== cle) {
      c.cle = cle; c.e.style.background = genre === 'uni' ? f.couleur : '';
      if (genre === 'video') { c.v.poster = affiche(f) || ''; c.v.src = src; } else if (c.v.getAttribute('src')) { c.v.removeAttribute('src'); c.v.load(); }
      if (genre === 'photo') { c.i.src = src; c.i.decode?.().catch(() => {}); } // décodée d'avance, pas au moment où elle apparaît
    }
    c.v.loop = !plan.debut && !plan.fin; const cadrage = `${genre}/${foyer(plan)}/${plan.y}/${plan.z}`; if (c.cadrage === cadrage) return; c.cadrage = cadrage;
    const e = genre === 'photo' ? c.i : c.v, x = `${foyer(plan) * 100}%`, y = `${plan.y * 100}%`;
    Object.assign(e.style, { objectPosition: `${x} ${y}`, transformOrigin: `${x} ${y}`, transform: plan.z === 1 ? '' : `scale(${plan.z})` });
  }
  function caler(c, local, joue) {
    if (c.e.dataset.genre !== 'video') return;
    const v = c.v, fin = c.plan.fin || v.duration || 0, long = fin - c.plan.debut; if (!(long > 0)) return;
    const but = c.plan.debut + (Math.max(0, local) % long), ecart = Math.abs(v.currentTime - but);
    // Pendant la lecture, un petit retard du fond ne se voit pas ; le rattraper, si. On ne replace la vidéo qu'au départ ou en cas de gros écart.
    if (joue) { if (v.seeking) { /* laisse finir */ } else if ((v.paused && Math.min(ecart, long - ecart) > 0.25) || v.currentTime < c.plan.debut - 0.2 || Math.min(ecart, long - ecart) > 2.5) v.currentTime = but; else if (!v.loop && (v.ended || v.currentTime >= fin - 0.03)) v.currentTime = c.plan.debut; if (v.paused) v.play().catch(() => {}); }
    else { if (!v.paused) v.pause(); if (!v.seeking && ecart > 0.04) v.currentTime = Math.min(but, fin - 0.02); }
  }
  // i, t : portion en cours et temps dans cette portion ; T : temps dans toute la vidéo.
  function regler(i, t, T, joue) {
    if (!liste.length) return;
    let n = 0; while (liste[n + 1] && liste[n + 1].s <= T + 1e-3) n++; const ligne = liste[n], local = T - ligne.s;
    if (couches[devant].plan?.id !== ligne.plan.id) {
      if (k >= 0) devant = 1 - devant;
      habiller(couches[devant], ligne.plan); couches[devant].e.style.zIndex = 2; couches[1 - devant].e.style.zIndex = 1;
    } else habiller(couches[devant], ligne.plan);
    k = n;
    // Pendant une transition, les deux couches bougent ensemble ; en déplaçant le trait à l'arrêt, on la voit aussi.
    const passe = n > 0 && local < ligne.f && fige === null, sous = couches[1 - devant]; mouvant = passe && joue;
    if (passe) { const a = liste[n - 1], m = melange(ligne.plan.trans, Math.max(0, local / ligne.f)); if (sous.plan?.id !== a.plan.id) habiller(sous, a.plan); poserStyle(sous, m.a, a.plan.sombre); poserStyle(couches[devant], m.n, ligne.plan.sombre); caler(sous, T - a.s, joue); }
    else poserStyle(couches[devant], REPOS, ligne.plan.sombre);
    if (fige !== null) { const v = couches[devant].v; if (!v.paused) v.pause(); if (!v.seeking && Math.abs(v.currentTime - fige) > 0.03) v.currentTime = fige; return; }
    caler(couches[devant], local, joue);
    const dessous = couches[1 - devant];
    if (!passe) { if (!dessous.v.paused) dessous.v.pause(); const s = liste[n + 1]?.plan; if (s) { if (dessous.plan?.id !== s.id) dessous.pret = false; habiller(dessous, s); } if (s && dessous.e.dataset.genre === 'video' && !dessous.pret && dessous.v.readyState) { dessous.pret = true; dessous.v.currentTime = s.debut; } }
  }
  return {
    regler, poser(l) { liste = l; if (k >= l.length) k = l.length - 1; },
    vider() { if (!liste.length) return; liste = []; k = -1; for (const c of couches) { c.cle = ''; c.plan = null; c.v.removeAttribute('src'); c.v.removeAttribute('poster'); c.v.load(); c.i.removeAttribute('src'); } },
    get mouvant() { return mouvant; },
    pause() { for (const c of couches) if (!c.v.paused) c.v.pause(); },
    figer(s) { fige = s; }, // montre une image précise de la vidéo, pendant qu'on choisit le morceau
    duree: () => (couches[devant].e.dataset.genre === 'video' ? couches[devant].v.duration || 0 : 0),
    taille: () => { const c = couches[devant]; return c.e.dataset.genre === 'photo' ? [c.i.naturalWidth, c.i.naturalHeight] : c.e.dataset.genre === 'video' ? [c.v.videoWidth, c.v.videoHeight] : null; },
  };
}
