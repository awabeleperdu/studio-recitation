// Montage : plusieurs fonds à la suite dans une même vidéo.
// Un plan commence au verset v, d secondes après le début de ce verset : si on change de voix, il suit le verset.
let suite = 0;
export const nouveau = (fond, v = null, d = 0, plus = {}) => ({ id: `${Date.now().toString(36)}${suite++}`, v, d, fond, debut: 0, fin: 0, z: 1, x: null, y: 0.5, sombre: 0, fondu: 0, ...plus });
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
  l.forEach((x, k) => { x.t1 = l[k + 1]?.t0 ?? total; }); return l;
}
export const rangA = (l, i, t) => { let k = 0; while (l[k + 1] && (l[k + 1].i < i || (l[k + 1].i === i && l[k + 1].d <= t + 0.015))) k++; return k; };

// Aperçu : deux couches en alternance. Une seule vidéo tourne à la fois, la suivante est déjà chargée dessous.
export function creerScene(cadre, { adresse, affiche, souci }) {
  const boite = document.createElement('div'); boite.id = 'f-plans';
  const couches = [0, 1].map(() => {
    const e = document.createElement('div'), v = document.createElement('video'), i = document.createElement('img'), o = document.createElement('i');
    Object.assign(v, { muted: true, playsInline: true, preload: 'auto', crossOrigin: 'anonymous' }); v.setAttribute('playsinline', ''); i.alt = ''; e.append(v, i, o); boite.append(e);
    const c = { e, v, i, o, cle: '', plan: null }; v.addEventListener('error', () => { if (v.getAttribute('src') && c.plan) souci(c.plan); }); return c;
  });
  cadre.prepend(boite);
  let liste = [], devant = 0, k = -1, fige = null;

  function habiller(c, plan) {
    const f = plan.fond, genre = f.type === 'uni' ? 'uni' : f.type === 'photo' ? 'photo' : 'video', src = genre === 'uni' ? f.couleur : adresse(f), cle = `${genre} ${src}`;
    c.plan = plan; c.e.dataset.genre = genre; c.o.style.opacity = plan.sombre / 100;
    if (c.cle !== cle) {
      c.cle = cle; c.e.style.background = genre === 'uni' ? f.couleur : '';
      if (genre === 'video') { c.v.poster = affiche(f) || ''; c.v.src = src; } else if (c.v.getAttribute('src')) { c.v.removeAttribute('src'); c.v.load(); }
      if (genre === 'photo') c.i.src = src;
    }
    const e = genre === 'photo' ? c.i : c.v, x = `${foyer(plan) * 100}%`, y = `${plan.y * 100}%`;
    Object.assign(e.style, { objectPosition: `${x} ${y}`, transformOrigin: `${x} ${y}`, transform: plan.z === 1 ? '' : `scale(${plan.z})` });
  }
  function caler(c, local, joue) {
    if (c.e.dataset.genre !== 'video') return;
    const v = c.v, fin = c.plan.fin || v.duration || 0, long = fin - c.plan.debut; if (!(long > 0)) return;
    const but = c.plan.debut + (Math.max(0, local) % long), ecart = Math.abs(v.currentTime - but);
    if (joue) { if (!v.seeking && Math.min(ecart, long - ecart) > 0.4) v.currentTime = but; else if (v.ended || v.currentTime >= fin - 0.03) v.currentTime = c.plan.debut; if (v.paused) v.play().catch(() => {}); }
    else { if (!v.paused) v.pause(); if (!v.seeking && ecart > 0.04) v.currentTime = Math.min(but, fin - 0.02); }
  }
  // i, t : portion en cours et temps dans cette portion ; T : temps dans toute la vidéo.
  function regler(i, t, T, joue) {
    if (!liste.length) return;
    const n = rangA(liste, i, t), ligne = liste[n], local = T - ligne.t0;
    if (couches[devant].plan?.id !== ligne.plan.id) {
      const avance = n === k + 1 && joue; if (k >= 0) devant = 1 - devant;
      habiller(couches[devant], ligne.plan); couches[devant].e.style.zIndex = 2; couches[1 - devant].e.style.zIndex = 1;
      if (avance && ligne.plan.fondu) couches[devant].e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ligne.plan.fondu * 1000 });
    } else habiller(couches[devant], ligne.plan);
    k = n;
    if (fige !== null) { const v = couches[devant].v; if (!v.paused) v.pause(); if (!v.seeking && Math.abs(v.currentTime - fige) > 0.03) v.currentTime = fige; return; }
    caler(couches[devant], local, joue);
    const dessous = couches[1 - devant];
    if (!joue || local > ligne.plan.fondu + 0.2) { if (!dessous.v.paused) dessous.v.pause(); const s = liste[n + 1]?.plan; if (s) { if (dessous.plan?.id !== s.id) dessous.pret = false; habiller(dessous, s); } if (s && dessous.e.dataset.genre === 'video' && !dessous.pret && dessous.v.readyState) { dessous.pret = true; dessous.v.currentTime = s.debut; } }
  }
  return {
    regler, poser(l) { liste = l; if (k >= l.length) k = l.length - 1; },
    vider() { if (!liste.length) return; liste = []; k = -1; for (const c of couches) { c.cle = ''; c.plan = null; c.v.removeAttribute('src'); c.v.removeAttribute('poster'); c.v.load(); c.i.removeAttribute('src'); } },
    pause() { for (const c of couches) if (!c.v.paused) c.v.pause(); },
    figer(s) { fige = s; }, // montre une image précise de la vidéo, pendant qu'on choisit le morceau
    duree: () => (couches[devant].e.dataset.genre === 'video' ? couches[devant].v.duration || 0 : 0),
    taille: () => { const c = couches[devant]; return c.e.dataset.genre === 'photo' ? [c.i.naturalWidth, c.i.naturalHeight] : c.e.dataset.genre === 'video' ? [c.v.videoWidth, c.v.videoHeight] : null; },
  };
}
