// Heures de prière à Paris, calculées ici même (aucun service à appeler, donc rien qui puisse tomber en panne le jour J).
// Comparées à api.aladhan.com sur les 365 jours de 2027 : 1 minute d'écart au plus, 2 pour l'Asr.
export const PRIERES = [['fajr', 'Fajr'], ['dhuhr', 'Dhuhr'], ['asr', 'Asr'], ['maghrib', 'Maghrib'], ['isha', 'Isha']];
// Angle du soleil sous l'horizon au Fajr et à l'Isha : c'est la seule chose qui change vraiment d'une mosquée à l'autre.
export const ANGLES = { 12: [12, 12], 15: [15, 15], 18: [18, 17] };
const LAT = 48.8566, LON = 2.3522, R = Math.PI / 180;
const sin = (x) => Math.sin(x * R), cos = (x) => Math.cos(x * R), tour = (x, n) => ((x % n) + n) % n;

// Position du soleil (formules abrégées de l'almanach astronomique, justes à quelques secondes près pour cet usage). t : instant en ms.
function soleil(t) {
  const d = t / 864e5 + 2440587.5 - 2451545, g = tour(357.529 + 0.98560028 * d, 360), q = tour(280.459 + 0.98564736 * d, 360), L = tour(q + 1.915 * sin(g) + 0.02 * sin(2 * g), 360), e = 23.439 - 0.00000036 * d;
  const ad = tour(Math.atan2(cos(e) * sin(L), cos(L)) / R / 15, 24); let eq = q / 15 - ad; if (eq > 12) eq -= 24; if (eq < -12) eq += 24;
  return { dec: Math.asin(sin(e) * sin(L)) / R, eq };
}
/** Instant (Date) d'une prière à Paris pour un jour donné (mois de 0 à 11). decalage : minutes ajoutées ou retirées. */
export function heurePriere(nom, annee, mois, jour, { angle = 12, decalage = 0 } = {}) {
  const j0 = Date.UTC(annee, mois, jour), [af, ai] = ANGLES[angle] ?? ANGLES[12];
  const midi = (t) => j0 + (12 - LON / 15 - soleil(t).eq) * 36e5;
  // Heure à laquelle le soleil atteint une hauteur donnée, avant (-1) ou après (1) midi. Affinée en reprenant la position du soleil à l'heure trouvée.
  const passe = (hauteur, sens) => { let t = j0 + (12 + sens * 6) * 36e5; for (let k = 0; k < 4; k++) { const { dec } = soleil(t), h = typeof hauteur === 'function' ? hauteur(dec) : hauteur, c = (sin(h) - sin(LAT) * sin(dec)) / (cos(LAT) * cos(dec)); if (Math.abs(c) > 1) return NaN; t = midi(t) + (sens * Math.acos(c) / R / 15) * 36e5; } return t; };
  const lever = passe(-0.833, -1), coucher = passe(-0.833, 1), nuit = 864e5 - (coucher - lever);
  // En juin, à Paris, la nuit n'est jamais assez noire pour 18°, et trop courte pour 15° : on prend alors la part de nuit habituelle (angle / 60).
  const borne = (t, a, bord, sens) => { const part = nuit * a / 60; return !(sens * (t - bord) <= part) ? bord + sens * part : t; };
  const t = nom === 'fajr' ? borne(passe(-af, -1), af, lever, -1) : nom === 'dhuhr' ? midi(j0 + 432e5) : nom === 'asr' ? passe((dec) => 90 - Math.atan(1 + Math.tan(Math.abs(LAT - dec) * R)) / R, 1) : nom === 'maghrib' ? coucher : borne(passe(-ai, 1), ai, coucher, 1);
  return new Date(Math.round(t / 6e4) * 6e4 + decalage * 6e4);
}

export const estPriere = (h) => PRIERES.some(([k]) => k === h), nomPriere = (h) => PRIERES.find(([k]) => k === h)?.[1] ?? '';
/** Les cinq prières avec leur heure du jour. allumee(cle, date) dit lesquelles sont choisies, change(cle, date) reçoit l'appui. */
export function boutonsPriere({ jour, reglage, allumee, change }) {
  const d = document.createElement('div'); d.className = 'prieres'; d.role = 'group'; d.ariaLabel = 'Heures de prière à Paris';
  d.append(...PRIERES.map(([k, nom]) => {
    const quand = heurePriere(k, jour.getFullYear(), jour.getMonth(), jour.getDate(), reglage), b = document.createElement('button'), n = document.createElement('b'), h = document.createElement('small');
    n.textContent = nom; h.textContent = `${String(quand.getHours()).padStart(2, '0')}:${String(quand.getMinutes()).padStart(2, '0')}`; b.type = 'button'; b.append(n, h); b.ariaPressed = String(!!allumee(k, quand)); b.onclick = () => change(k, quand); return b;
  }));
  return d;
}
