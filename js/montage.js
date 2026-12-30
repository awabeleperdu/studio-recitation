// Écran de montage : l'aperçu en haut, la ligne de temps en bas. Le plan sous le trait du milieu est celui qu'on règle.
import { nouveau, situer, rangA, foyer, TRANSITIONS } from './plans.js?v=58';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...enfants) => { const e = Object.assign(document.createElement(tag), props); e.append(...enfants); return e; };
const borne = (x, a, b) => Math.max(a, Math.min(b, x));
const temps = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const dixieme = (s) => `${s.toFixed(1).replace('.', ',')} s`;
const MINI = 0.5; // durée minimale d'un plan, en secondes

export function creerMontage(app) {
  const ligne = $('mo-ligne'), piste = $('mo-piste'), rangPlans = $('mo-plans'), rangVersets = $('mo-versets'), outils = $('mo-outils');
  let P = [], L = [], portions = [], total = 1, pps = 40, choix = null, outil = '', avant = [], apres = [], attendu = -1, vise = null, minuteur = 0, tient = false, ouvert = false, cle = '', verrou = '', arretA = null;

  const large = () => ligne.clientWidth, ici = () => { if (vise !== null) return vise; const [i, r] = app.position(), p = portions[i]; return p ? p.t0 + Math.min(r, p.duree - 0.001) : 0; };
  const couper = (T) => { let i = 0; while (i < portions.length - 1 && T >= portions[i + 1].t0 - 1e-3) i++; return [i, Math.max(0, T - portions[i].t0)]; }; // temps → portion et reste
  const rang = () => { if (verrou) { const k = L.findIndex((x) => x.plan.id === verrou); if (k >= 0) return k; } const [i, t] = couper(ici()); return L.length ? rangA(L, i, t) : 0; };
  const nomPlan = (f) => app.nomFond(f);

  // ── Changements, avec retour en arrière ──
  const photo = () => P.map((p) => ({ ...p }));
  function changer(f) { avant.push(photo()); if (avant.length > 60) avant.shift(); apres = []; f(); garder(); }
  function garder() { L = situer(P, portions); P = L.filter((x, k) => !k || x.t1 - x.t0 > 0.05).map((x) => x.plan); app.ecrire(P); L = situer(P, portions); dessiner(); app.redessiner(); }
  function remonter(de, vers) { if (!de.length) return; vers.push(photo()); P = de.pop(); choix = null; garder(); }

  // Début d'un verset si on en est tout près, sinon l'endroit exact.
  function ancre(T, aimant = 0.3) {
    const p = portions.filter((x) => !x.avert).sort((a, b) => Math.abs(a.t0 - T) - Math.abs(b.t0 - T))[0];
    if (p && Math.abs(p.t0 - T) <= aimant) return { v: p.v, d: 0 };
    const [i, d] = couper(T), q = portions[i].avert ? portions[i + 1] : portions[i]; return { v: q.v, d: portions[i].avert ? 0 : +d.toFixed(2) };
  }
  const heure = (a) => { const p = portions.find((x) => !x.avert && x.v >= a.v); return p ? p.t0 + a.d : total; };

  // ── Ligne de temps ──
  function placer(suivre = true) {
    piste.style.width = `${total * pps}px`; const poser = (e, a, b) => { e.style.left = `${a * pps}px`; e.style.width = `${Math.max(2, (b - a) * pps - 2)}px`; };
    for (const e of rangPlans.querySelectorAll('.clip,.jonction')) { const k = L.findIndex((x) => x.plan.id === e.dataset.plan); e.hidden = k < 0 || (e.className === 'jonction' && !k); if (k >= 0) { if (e.className === 'clip') poser(e, L[k].t0, L[k].t1); else e.style.left = `${L[k].t0 * pps}px`; } }
    [...rangVersets.children].forEach((e, i) => poser(e, portions[i].t0, portions[i].t0 + portions[i].duree));
    const pas = pps > 45 ? 2 : pps > 18 ? 5 : pps > 8 ? 10 : 30; $('mo-regle').replaceChildren(...Array.from({ length: Math.floor(total / pas) + 1 }, (_, k) => { const s = el('span', { textContent: temps(k * pas) }); s.style.left = `${k * pas * pps}px`; return s; }));
    poignees(); if (suivre) defiler();
  }
  function dessiner() {
    rangPlans.replaceChildren(...L.map((x, k) => {
      const f = x.plan.fond, vue = app.vignette(f), b = el('button', { type: 'button', className: 'clip', onclick: () => { choix = null; if (verrou) { verrou = ''; outil = ''; } const r = rang(); if (r !== k) aller(x.t0 + 0.02, true); else dessinerOutils(); } }, el('span', { textContent: nomPlan(f) }));
      b.ariaLabel = `Plan ${k + 1}, ${nomPlan(f)}, ${dixieme(x.t1 - x.t0)}`; if (vue) b.style.backgroundImage = `url("${vue}")`; else b.style.background = f.couleur || 'var(--clair2)'; b.dataset.plan = x.plan.id; return b;
    }), ...L.slice(1).map((x, j) => { const b = el('button', { type: 'button', className: 'jonction', onclick: () => ouvrirTransition(j + 1) }, app.icone(x.plan.fondu ? 'M4 7l8 5-8 5zM20 7l-8 5 8 5z' : 'M12 6v12')); b.dataset.plan = x.plan.id; b.ariaLabel = `Transition avant le plan ${j + 2}`; return b; }), ...['g', 'd'].map((c) => { const p = el('div', { className: `tire ${c}`, ariaHidden: 'true' }); tirer(p, c); return p; }));
    rangVersets.replaceChildren(...portions.map((p, i) => { const b = el('button', { type: 'button', onclick: () => toucherVerset(i), disabled: p.avert }, el('b', { textContent: p.avert ? 'Avertissement' : p.v ? `${p.v}` : 'Basmala' }), el('span', { textContent: p.avert || !p.v ? '' : p.texte, dir: 'auto', translate: false })); if (!p.avert && p.v) b.ariaLabel = `Verset ${p.v}`; return b; }));
    $('mo-annuler').disabled = !avant.length; $('mo-refaire').disabled = !apres.length;
    dernier = -1; tourVersets++; placer(); marquer();
  }
  let dernier = -1, vuChoix = '', tourVersets = 0;
  function marquer() {
    const k = rang(), T = ici(), t = `${temps(T)} / ${temps(total)}`; if ($('mo-temps').textContent !== t) $('mo-temps').textContent = t;
    if (k !== dernier) { dernier = k; [...rangPlans.querySelectorAll('.clip')].forEach((e, j) => e.setAttribute('aria-pressed', j === k)); poignees(); if (!tient) dessinerOutils(); }
    const c = `${choix}/${rangVersets.childElementCount}/${tourVersets}`; if (c !== vuChoix) { vuChoix = c; [...rangVersets.children].forEach((e, i) => e.setAttribute('aria-pressed', !!choix && i >= choix[0] && i <= choix[1])); }
  }
  // Les deux poignées du plan en cours.
  function poignees() {
    const x = L[dernier], [g, d] = rangPlans.querySelectorAll('.tire'); if (!g) return;
    g.hidden = !x || !dernier; d.hidden = !x || dernier >= L.length - 1; if (x) { g.style.left = `${x.t0 * pps}px`; d.style.left = `${x.t1 * pps - 2}px`; }
    rangPlans.querySelectorAll('.jonction').forEach((e, j) => { e.classList.toggle('sous', j + 1 === dernier || j === dernier); });
  }
  // Un plan tiré passe par-dessus ses voisins : ceux qu'il recouvre en entier disparaissent, le dernier touché commence plus tard.
  function etirer(depart, k, cote, T) {
    const base = situer(depart, portions), moi = depart[k]; T = borne(T, cote === 'd' ? base[k].t0 + MINI : 0, cote === 'g' ? base[k].t1 - MINI : total);
    if (T > total - MINI) T = total; if (T < MINI) T = 0; const a = T > 0 && T < total ? ancre(T, 9 / pps) : null, t = a ? heure(a) : T;
    if (cote === 'g') return a ? [...base.slice(0, k).filter((x) => x.t0 < t - 0.05).map((x) => x.plan), { ...moi, ...a }, ...depart.slice(k + 1)] : [{ ...moi, v: null, d: 0 }, ...depart.slice(k + 1)];
    if (!a) return depart.slice(0, k + 1);
    const n = base.findLastIndex((x) => x.t0 < t + 0.05), suivant = base[Math.max(n, k + 1)]?.plan; return [...depart.slice(0, k + 1), ...(suivant ? [{ ...suivant, ...a }, ...depart.slice(Math.max(n, k + 1) + 1)] : [])];
  }
  const versetsDe = (x) => { const l = portions.filter((q) => !q.avert && q.v && q.t0 < x.t1 - 0.05 && q.t0 + q.duree > x.t0 + 0.05); return !l.length ? '' : l.length === 1 ? `verset ${l[0].v}` : `versets ${l[0].v} à ${l.at(-1).v}`; };
  function tirer(p, cote) {
    p.onpointerdown = (e) => {
      e.preventDefault(); e.stopPropagation(); app.pause(); const k = dernier, depart = photo(), moi = depart[k].id, bord = cote === 'g' ? L[k].t0 : L[k].t1, cadre = ligne.getBoundingClientRect();
      const sous = (x) => (x - cadre.left - cadre.width / 2 + ligne.scrollLeft) / pps, prise = sous(e.clientX) - bord; let x = e.clientX, bouge = false, anim = 0;
      p.setPointerCapture(e.pointerId); tient = true;
      const suivre = () => { P = etirer(depart, k, cote, sous(x) - prise); L = situer(P, portions); dernier = L.findIndex((y) => y.plan.id === moi); placer(false); const v = versetsDe(L[dernier]); $('mo-dit').textContent = v ? `Plan ${dernier + 1} : ${v}, ${dixieme(L[dernier].t1 - L[dernier].t0)}` : `Plan ${dernier + 1} : ${dixieme(L[dernier].t1 - L[dernier].t0)}`; };
      // Près du bord de l'écran, la ligne avance toute seule.
      const glisser = () => { const m = 56, d = x > cadre.right - m ? x - cadre.right + m : x < cadre.left + m ? x - cadre.left - m : 0; if (d) { ligne.scrollLeft += borne(d / 5, -14, 14); suivre(); } anim = requestAnimationFrame(glisser); };
      p.onpointermove = (m) => { x = m.clientX; if (!bouge && Math.abs(x - e.clientX) > 3) { bouge = true; glisser(); } if (bouge) suivre(); };
      p.onpointerup = p.onpointercancel = () => { p.onpointermove = p.onpointerup = p.onpointercancel = null; cancelAnimationFrame(anim); tient = false; if (!bouge) return; avant.push(depart); apres = []; const y = L[dernier]; garder(); aller(borne(ligne.scrollLeft / pps, y.t0 + 0.02, y.t1 - 0.05), true); };
    };
  }
  // Le trait reste au milieu, c'est la ligne qui défile.
  function defiler() { const x = Math.round(ici() * pps); if (Math.abs(ligne.scrollLeft - x) >= 1) { attendu = x; ligne.scrollLeft = x; } }
  function aller(T, fini) {
    T = borne(T, 0, Math.max(0, total - 0.05)); vise = T; const [i, t] = couper(T); app.montrer(i, t, T); marquer(); if (fini) defiler();
    clearTimeout(minuteur); minuteur = setTimeout(async () => { await app.aller(i, t); if (vise === T) { vise = null; app.redessiner(); } }, fini ? 0 : 140);
  }
  ligne.addEventListener('scroll', () => { if (!ouvert || tient) return; if (Math.abs(ligne.scrollLeft - attendu) < 1.5) return; attendu = -1; if (app.enLecture()) return; const T = ligne.scrollLeft / pps, x = [...L, ...portions].find((y) => y.t0 > T && (y.t0 - T) * pps < 1.5); aller(x ? x.t0 + 0.02 : T, false); }, { passive: true });
  const arreter = () => { attendu = -1; if (app.enLecture()) app.pause(); }; ligne.addEventListener('pointerdown', arreter); ligne.addEventListener('touchstart', arreter, { passive: true });
  ligne.addEventListener('wheel', (e) => { arreter(); if (e.ctrlKey) { e.preventDefault(); zoomer(e.deltaY < 0 ? 1.15 : 1 / 1.15); } else if (!e.deltaX) { e.preventDefault(); ligne.scrollLeft += e.deltaY; } }, { passive: false });
  const zoomer = (f) => { pps = borne(pps * f, 4, 160); placer(); };
  // Pincer la ligne de temps pour l'étirer.
  let ecart = 0; const dist = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  ligne.addEventListener('touchmove', (e) => { if (e.touches.length !== 2) return; e.preventDefault(); const d = dist(e); if (ecart) zoomer(d / ecart); ecart = d; }, { passive: false }); ligne.addEventListener('touchend', () => { ecart = 0; });

  // ── Versets : on en touche un, puis un autre pour en prendre plusieurs ──
  function toucherVerset(i) {
    if (!choix) choix = [i, i]; else if (choix[0] === choix[1] && choix[0] === i) choix = null; else if (choix[0] === choix[1]) choix = [Math.min(i, choix[0]), Math.max(i, choix[0])]; else choix = [i, i];
    outil = ''; verrou = ''; if (choix) aller(portions[choix[0]].t0 + 0.02, true); marquer(); dessinerOutils();
  }
  const nomChoix = () => { const [a, b] = choix.map((i) => portions[i]); return a === b ? (a.v ? `le verset ${a.v}` : 'la basmala') : a.v ? `les versets ${a.v} à ${b.v}` : `la basmala et jusqu’au verset ${b.v}`; };
  function couvrir([i, j], fond) {
    const a = portions[i].t0, fin = portions[j].t0 + portions[j].duree, suite = portions[j + 1], k = L.findLastIndex((x) => x.t0 < fin - 0.02), reprise = L[k].plan;
    const tete = L.filter((x) => x.t0 < a - 0.02).map((x) => x.plan), queue = L.filter((x) => x.t0 >= fin - 0.02).map((x) => x.plan), neuf = nouveau(fond, portions[i].v, 0);
    if (!tete.length && portions[0].avert && i <= 1) neuf.v = null;
    if (suite && !(queue.length && Math.abs(heure(queue[0]) - fin) < 0.05)) queue.unshift({ ...reprise, id: nouveau(fond).id, v: suite.v, d: 0, trans: neuf.trans, fondu: neuf.fondu });
    P = [...tete, neuf, ...queue];
  }

  // ── Barre d'outils ──
  const I = { changer: 'M3.5 5h17v14h-17zM3.5 16l5-5 4 4 3-3 5 4.5M15.5 8.8v.01', couper: 'M6 4v16M18 4v16M12 3v18M9 8l-3 4 3 4M15 8l3 4-3 4', morceau: 'M4 7h16v10H4zM8 7v10M16 7v10', cadrer: 'M7 3v14h14M3 7h14v14', sombre: 'M12 3.5v17a8.5 8.5 0 0 0 0-17zM12 3.5a8.5 8.5 0 0 0 0 17', passage: 'M4 6h16v12H4zM4 6l8 6-8 6M20 6l-8 6 8 6', supprimer: 'M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13', versets: 'M4 6h4v12H4zM10 6h4v12h-4zM16 6h4v12h-4z', cadre: 'M8 5h8a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4z' };
  const geste = (nom, cleI, f, actif) => { const b = el('button', { type: 'button', onclick: f }, app.icone(I[cleI]), el('span', { textContent: nom })); if (actif !== undefined) b.setAttribute('aria-pressed', actif); return b; };
  function curseur(nom, min, max, pas, val, dire, bouge, fini) {
    const o = el('output', { textContent: dire(val) }), i = el('input', { type: 'range', min, max, step: pas, value: val, ariaLabel: nom });
    i.oninput = () => { tient = true; const x = bouge(+i.value); if (x !== undefined) i.value = x; o.textContent = dire(+i.value); }; i.onchange = () => { tient = false; fini?.(); }; return el('div', { className: 'glisse ligne' }, el('span', { textContent: nom }), o, i);
  }
  // Réglage au doigt : une seule marche en arrière pour tout le geste.
  function direct(f) { if (!direct.avant) direct.avant = photo(); f(); app.ecrire(P); L = situer(P, portions); app.redessiner(); }
  function fixer() { if (direct.avant) { avant.push(direct.avant); direct.avant = null; apres = []; garder(); } }
  const ouvrirOutil = (x) => () => { app.pause(); verrou = ''; outil = outil === x ? '' : x; dessinerOutils(); };
  function dessinerOutils() {
    if (tient) return; const k = rang(), x = L[k], p = x?.plan; if (!p) return; document.getElementById('mo-tact').dataset.outil = outil; app.figer(null);
    if (choix) {
      outils.replaceChildren(el('p', { textContent: `Pour ${nomChoix()}. Touche un autre verset pour en prendre plusieurs.` }), el('div', { className: 'duo' }, el('button', { type: 'button', textContent: 'Annuler', onclick: () => { choix = null; marquer(); dessinerOutils(); } }), el('button', { type: 'button', className: 'principal', textContent: 'Choisir un fond', onclick: () => { const c = choix; app.choisirFond(null, (f) => { changer(() => couvrir(c, f)); choix = null; aller(portions[c[0]].t0 + 0.02, true); marquer(); dessinerOutils(); }); } })));
      $('mo-dit').textContent = ''; return;
    }
    const duree = app.dureeFond(), video = !['uni', 'photo'].includes(p.fond.type), plan = x.t1 - x.t0; if (outil === 'morceau' && !video) outil = '';
    $('mo-dit').textContent = L.length > 1 ? `Plan ${k + 1} sur ${L.length} : ${dixieme(plan)}` : 'Touche un verset pour lui donner son fond.';
    const fini = el('button', { type: 'button', className: 'ok', textContent: 'Terminé', onclick: () => { const v = verrou; outil = ''; verrou = ''; arretA = null; if (v) { app.pause(); aller(x.t0 + x.f / 2 + 0.05, true); } dernier = -1; marquer(); dessinerOutils(); } }), tete = (t) => el('div', { className: 'tete-outil' }, el('b', { textContent: t }), fini);
    const corps = {
      morceau: () => {
        if (!duree) return [tete('Morceau à garder'), el('p', { className: 'note', textContent: 'La vidéo se charge…' })];
        const fin = () => p.fin || duree, note = el('p', { className: 'note' }), dire = () => { const m = fin() - p.debut; note.textContent = m < plan - 0.05 ? `${dixieme(m)} gardées pour un plan de ${dixieme(plan)} : le morceau repassera en boucle.` : `${dixieme(m)} gardées, le plan en utilise ${dixieme(plan)}.`; };
        const lache = () => { app.figer(null); fixer(); }; dire();
        return [tete('Morceau à garder'), curseur('Commence à', 0, +duree.toFixed(1), 0.1, p.debut, dixieme, (v) => { v = Math.min(v, fin() - MINI); direct(() => { p.debut = Math.max(0, +v.toFixed(1)); }); app.figer(p.debut); dire(); return p.debut; }, lache),
          curseur('S’arrête à', 0, +duree.toFixed(1), 0.1, fin(), dixieme, (v) => { v = Math.max(v, p.debut + MINI); direct(() => { p.fin = v >= duree - 0.06 ? 0 : +v.toFixed(1); }); app.figer(Math.max(0, fin() - 0.05)); dire(); return fin(); }, lache), note];
      },
      cadrer: () => [tete('Glisse l’image pour la placer'), curseur('Zoom', 1, 3, 0.05, p.z, (v) => `${Math.round(v * 100)} %`, (v) => direct(() => { p.z = v; }), fixer), el('button', { type: 'button', textContent: 'Remettre au départ', onclick: () => changer(() => Object.assign(p, { z: 1, x: null, y: 0.5 })) })],
      sombre: () => [tete('Assombrir ce plan'), curseur('Assombrir', 0, 80, 5, p.sombre, (v) => `${v} %`, (v) => direct(() => { p.sombre = v; }), fixer), el('p', { className: 'note', textContent: 'S’ajoute à l’assombrissement de toute la vidéo.' })],
      cadre: () => [tete('Toute la vidéo'), ...app.blocCadre()],
      passage: () => {
        const genre = p.fondu ? p.trans ?? 'fondu' : 'net', poser = (g, f) => () => { changer(() => Object.assign(p, g === 'net' ? { fondu: 0 } : { trans: g, fondu: f })); voirTransition(k); };
        const puce = (nom, actif, f) => { const b = el('button', { type: 'button', textContent: nom, onclick: f }); b.setAttribute('aria-pressed', actif); return b; };
        return [tete('Transition'), el('div', { className: 'rangee filtres' }, ...TRANSITIONS.map(([g, nom]) => puce(nom, g === genre, poser(g, p.fondu || 0.8)))),
          ...(genre === 'net' ? [] : [el('div', { className: 'segments' }, ...[[0.4, 'Rapide'], [0.8, 'Normale'], [1.4, 'Lente']].map(([f, nom]) => puce(nom, p.fondu === f, poser(genre, f))))]),
          el('div', { className: 'duo' }, el('button', { type: 'button', textContent: 'Revoir', onclick: () => voirTransition(k) }), el('button', { type: 'button', textContent: 'La même partout', onclick: () => changer(() => { for (const q of P.slice(1)) Object.assign(q, { trans: p.trans, fondu: p.fondu }); }) }))];
      },
    };
    if (outil === 'passage' && !k) outil = ''; document.getElementById('mo-tact').dataset.outil = outil;
    if (corps[outil]) { outils.replaceChildren(...corps[outil]()); return; }
    outils.replaceChildren(el('div', { className: 'gestes-montage' },
      geste('Changer', 'changer', () => { app.pause(); app.choisirFond(p.fond, (f) => changer(() => { Object.assign(p, { fond: f, debut: 0, fin: 0, z: 1, x: null, y: 0.5 }); })); }),
      geste('Couper ici', 'couper', couperIci), ...(video ? [geste('Morceau', 'morceau', ouvrirOutil('morceau'))] : []), ...(p.fond.type !== 'uni' ? [geste('Recadrer', 'cadrer', ouvrirOutil('cadrer'))] : []),
      geste('Assombrir', 'sombre', ouvrirOutil('sombre')), geste('Cadre', 'cadre', ouvrirOutil('cadre')), ...(k ? [geste('Transition', 'passage', () => ouvrirTransition(k))] : []),
      ...(L.length > 1 ? [geste('Supprimer', 'supprimer', () => { app.pause(); changer(() => { P.splice(k, 1); if (!k) Object.assign(P[0], { v: null, d: 0, fondu: 0 }); }); })] : portions.filter((q) => !q.avert).length > 1 ? [geste('Un par verset', 'versets', parVerset)] : [])));
  }
  // Ouvre le choix de la transition avant le plan k, et la joue à chaque changement.
  function ouvrirTransition(k) { app.pause(); choix = null; outil = 'passage'; verrou = L[k].plan.id; vise = null; dernier = -1; marquer(); dessinerOutils(); voirTransition(k); }
  let essai = 0, enCharge = '';
  async function voirTransition(k) {
    const n = ++essai, x = L[k]; if (!x) return; arretA = null; app.pause(); aller(Math.max(0, x.t0 - x.f / 2 - 0.9), true); await new Promise((ok) => setTimeout(ok, 180));
    if (n !== essai || !ouvert || outil !== 'passage') return; arretA = Math.min(total - 0.1, x.t0 + x.f / 2 + 0.8); if (!app.enLecture()) app.lirePause();
  }
  function couperIci() {
    app.pause(); const T = ici(), a = ancre(T), t = heure(a), k = L.findLastIndex((x) => x.t0 <= t + 1e-3), x = L[k];
    if (t - x.t0 < MINI || x.t1 - t < MINI) { $('mo-dit').textContent = 'Trop près du bord : avance un peu la ligne de temps.'; return; }
    changer(() => { P.splice(k + 1, 0, { ...x.plan, id: nouveau(x.plan.fond).id, ...a, fondu: 0 }); }); aller(t + 0.02, true);
  }
  // Un plan par verset, avec des fonds du même genre que celui de départ.
  function parVerset() {
    const l = portions.filter((p) => !p.avert && p.v), fonds = app.varies(P[0].fond, l.length);
    changer(() => { P = l.map((p, k) => (k ? nouveau(fonds[k], p.v, 0, {}) : { ...P[0], v: null, d: 0 })); });
  }

  // ── Recadrer au doigt sur l'aperçu, à deux doigts pour zoomer ──
  const tact = $('mo-tact'), doigts = new Map(); let prise = null;
  tact.onpointerdown = (e) => { if (outil !== 'cadrer') return; tact.setPointerCapture(e.pointerId); doigts.set(e.pointerId, e); prise = null; tient = true; };
  tact.onpointermove = (e) => {
    if (!doigts.has(e.pointerId)) return; doigts.set(e.pointerId, e); const l = [...doigts.values()], p = L[rang()].plan, taille = app.tailleFond(); if (!taille?.[0]) return;
    const cx = l.reduce((a, d) => a + d.clientX, 0) / l.length, cy = l.reduce((a, d) => a + d.clientY, 0) / l.length, ec = l.length > 1 ? Math.hypot(l[0].clientX - l[1].clientX, l[0].clientY - l[1].clientY) : 0;
    if (!prise || prise.n !== l.length) { prise = { n: l.length, cx, cy, ec, x: foyer(p), y: p.y, z: p.z }; return; }
    const [w, h] = app.cadre(); direct(() => {
      if (ec && prise.ec) p.z = borne(+(prise.z * ec / prise.ec).toFixed(2), 1, 3);
      const e = Math.max(w / taille[0], h / taille[1]) * p.z, rx = taille[0] * e - w, ry = taille[1] * e - h; // ce qui dépasse du cadre
      if (rx > 1) p.x = borne(prise.x - (cx - prise.cx) / rx, 0, 1); if (ry > 1) p.y = borne(prise.y - (cy - prise.cy) / ry, 0, 1);
    });
  };
  tact.onpointerup = tact.onpointercancel = (e) => { if (!doigts.delete(e.pointerId)) return; prise = null; if (!doigts.size) { tient = false; fixer(); } };
  tact.onclick = () => { if (outil !== 'cadrer') app.lirePause(); };

  $('mo-annuler').onclick = () => { app.pause(); remonter(avant, apres); }; $('mo-refaire').onclick = () => { app.pause(); remonter(apres, avant); };
  $('mo-jouer').onclick = () => { choix = null; outil = ''; verrou = ''; arretA = null; dessinerOutils(); app.lirePause(); }; $('mo-moins').onclick = () => zoomer(1 / 1.4); $('mo-plus').onclick = () => zoomer(1.4);
  document.addEventListener('keydown', (e) => { if (!ouvert || document.querySelector('dialog[open]') || e.target.matches('input,textarea')) return; if (e.key === ' ' && !e.target.matches('button')) { e.preventDefault(); app.lirePause(); } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); remonter(...(e.shiftKey ? [apres, avant] : [avant, apres])); } });
  new ResizeObserver(() => { if (ouvert) { ligne.style.setProperty('--demi', `${large() / 2}px`); placer(); } }).observe(ligne);

  return {
    async ouvrir() {
      portions = await app.portions(); total = portions.reduce((a, p) => a + p.duree, 0); const c = app.cle(); if (c !== cle) { avant = []; apres = []; cle = c; }
      P = app.plans() ?? [nouveau(await app.fondDepart())]; choix = null; outil = ''; verrou = ''; arretA = null; vise = null; ouvert = true; L = situer(P, portions);
      ligne.style.setProperty('--demi', `${large() / 2}px`); pps = borne((large() * 2.2) / total, 14, 60); dessiner(); dessinerOutils();
    },
    fermer() { ouvert = false; clearTimeout(minuteur); vise = null; app.figer(null); },
    // Appelé à chaque image pendant la lecture.
    suivre() { if (!ouvert || tient) return; if (arretA !== null && app.enLecture() && ici() >= arretA) { arretA = null; app.pause(); } if (vise === null) defiler(); marquer(); }, get vise() { return ouvert ? vise : null; }, get ouvert() { return ouvert; }, charge: (t) => { if (!ouvert) return; enCharge = t; if (t) $('mo-dit').textContent = t; else if (!tient) dessinerOutils(); }, redire: () => { if (ouvert) dessinerOutils(); }, chargee: () => { if (ouvert && outil === 'morceau') dessinerOutils(); },
  };
}
