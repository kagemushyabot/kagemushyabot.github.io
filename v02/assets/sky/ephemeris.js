/**
 * Honolulu real-time ephemeris (client-side, no network).
 * Sun / Moon / planets: Paul Schlyter's orbital elements with the major
 * lunar, Jupiter, Saturn and Uranus perturbation terms (≈1–2′ accuracy),
 * topocentric Moon parallax, IAU-1976 precession for J2000 star positions,
 * and GMST from the Meeus expression. All angles in degrees unless noted.
 */
const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
const sind = (x) => Math.sin(x * RAD);
const cosd = (x) => Math.cos(x * RAD);
const atan2d = (y, x) => Math.atan2(y, x) * DEG;
const norm360 = (x) => ((x % 360) + 360) % 360;

export const HONOLULU = { lat: 21.31, lon: -157.86, name: 'Honolulu, Hawaiʻi' };

export function julianDay(date) {
  return date.getTime() / 86400000 + 2440587.5;
}

/** Greenwich mean sidereal time (degrees). */
export function gmstDeg(date) {
  const jd = julianDay(date);
  const t = (jd - 2451545.0) / 36525;
  return norm360(280.46061837 + 360.98564736629 * (jd - 2451545.0)
    + 0.000387933 * t * t - (t * t * t) / 38710000);
}

export function lstDeg(date, lonDeg) {
  return norm360(gmstDeg(date) + lonDeg);
}

/** RA (hours) / Dec (deg) of date → altitude / azimuth (deg, az from N through E). */
export function altAz(raH, decD, latD, lonD, date) {
  const ha = (lstDeg(date, lonD) - raH * 15) * RAD;
  const dec = decD * RAD;
  const lat = latD * RAD;
  const sinAlt = Math.sin(dec) * Math.sin(lat) + Math.cos(dec) * Math.cos(lat) * Math.cos(ha);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
  const y = -Math.cos(dec) * Math.sin(ha);
  const x = Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.sin(lat) * Math.cos(ha);
  return { alt: alt * DEG, az: norm360(Math.atan2(y, x) * DEG) };
}

/** IAU 1976 precession matrix, J2000 mean equator → mean equator of date (row-major 3×3). */
export function precessionMatrix(date) {
  const T = (julianDay(date) - 2451545.0) / 36525;
  const as = RAD / 3600;
  const zeta = (2306.2181 * T + 0.30188 * T * T + 0.017998 * T * T * T) * as;
  const z = (2306.2181 * T + 1.09468 * T * T + 0.018203 * T * T * T) * as;
  const th = (2004.3109 * T - 0.42665 * T * T - 0.041833 * T * T * T) * as;
  const cz = Math.cos(zeta); const sz = Math.sin(zeta);
  const cZ = Math.cos(z); const sZ = Math.sin(z);
  const ct = Math.cos(th); const st = Math.sin(th);
  return [
    [cz * cZ * ct - sz * sZ, -sz * cZ * ct - cz * sZ, -cZ * st],
    [cz * sZ * ct + sz * cZ, -sz * sZ * ct + cz * cZ, -sZ * st],
    [cz * st, -sz * st, ct],
  ];
}

export function raDecToVec(raH, decD) {
  const ra = raH * 15 * RAD; const dec = decD * RAD;
  return [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)];
}
export function vecToRaDec(v) {
  const r = Math.hypot(v[0], v[1], v[2]);
  return { raH: norm360(atan2d(v[1], v[0])) / 15, decD: Math.asin(v[2] / r) * DEG, r };
}
export function matVec(m, v) {
  return [
    m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
    m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
    m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
  ];
}
export function matTVec(m, v) {
  return [
    m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2],
    m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2],
    m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2],
  ];
}

function dayNumber(date) { return julianDay(date) - 2451543.5; }
function obliquity(d) { return 23.4393 - 3.563e-7 * d; }

const ELEMENTS = {
  mercury: (d) => ({ N: 48.3313 + 3.24587e-5 * d, i: 7.0047 + 5.0e-8 * d, w: 29.1241 + 1.01444e-5 * d, a: 0.387098, e: 0.205635 + 5.59e-10 * d, M: 168.6562 + 4.0923344368 * d }),
  venus: (d) => ({ N: 76.6799 + 2.4659e-5 * d, i: 3.3946 + 2.75e-8 * d, w: 54.891 + 1.38374e-5 * d, a: 0.72333, e: 0.006773 - 1.302e-9 * d, M: 48.0052 + 1.6021302244 * d }),
  mars: (d) => ({ N: 49.5574 + 2.11081e-5 * d, i: 1.8497 - 1.78e-8 * d, w: 286.5016 + 2.92961e-5 * d, a: 1.523688, e: 0.093405 + 2.516e-9 * d, M: 18.6021 + 0.5240207766 * d }),
  jupiter: (d) => ({ N: 100.4542 + 2.76854e-5 * d, i: 1.303 - 1.557e-7 * d, w: 273.8777 + 1.64505e-5 * d, a: 5.20256, e: 0.048498 + 4.469e-9 * d, M: 19.895 + 0.0830853001 * d }),
  saturn: (d) => ({ N: 113.6634 + 2.3898e-5 * d, i: 2.4886 - 1.081e-7 * d, w: 339.3939 + 2.97661e-5 * d, a: 9.55475, e: 0.055546 - 9.499e-9 * d, M: 316.967 + 0.0334442282 * d }),
  uranus: (d) => ({ N: 74.0005 + 1.3978e-5 * d, i: 0.7733 + 1.9e-8 * d, w: 96.6612 + 3.0565e-5 * d, a: 19.18171 - 1.55e-8 * d, e: 0.047318 + 7.45e-9 * d, M: 142.5905 + 0.011725806 * d }),
  neptune: (d) => ({ N: 131.7806 + 3.0173e-5 * d, i: 1.77 - 2.55e-7 * d, w: 272.8461 - 6.027e-6 * d, a: 30.05826 + 3.313e-8 * d, e: 0.008606 + 2.15e-9 * d, M: 260.2471 + 0.005995147 * d }),
};

function kepler(Mdeg, e) {
  const M = norm360(Mdeg) * RAD;
  let E = M + e * Math.sin(M) * (1 + e * Math.cos(M));
  for (let k = 0; k < 12; k += 1) {
    const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= dE;
    if (Math.abs(dE) < 1e-10) break;
  }
  return E;
}

/** Heliocentric ecliptic (of date) position from elements. */
function orbitPos(el) {
  const E = kepler(el.M, el.e);
  const xv = el.a * (Math.cos(E) - el.e);
  const yv = el.a * Math.sqrt(1 - el.e * el.e) * Math.sin(E);
  const v = Math.atan2(yv, xv) * DEG;
  const r = Math.hypot(xv, yv);
  const vw = v + el.w;
  const x = r * (cosd(el.N) * cosd(vw) - sind(el.N) * sind(vw) * cosd(el.i));
  const y = r * (sind(el.N) * cosd(vw) + cosd(el.N) * sind(vw) * cosd(el.i));
  const z = r * sind(vw) * sind(el.i);
  return { x, y, z, r, lon: norm360(atan2d(y, x)), lat: atan2d(z, Math.hypot(x, y)) };
}

function eclToEq(x, y, z, ecl) {
  return [x, y * cosd(ecl) - z * sind(ecl), y * sind(ecl) + z * cosd(ecl)];
}

/** Sun: geocentric of-date RA/Dec, distance (AU), ecliptic longitude. */
export function sunPosition(date) {
  const d = dayNumber(date);
  const w = 282.9404 + 4.70935e-5 * d;
  const e = 0.016709 - 1.151e-9 * d;
  const M = norm360(356.047 + 0.9856002585 * d);
  const E = kepler(M, e);
  const xv = Math.cos(E) - e;
  const yv = Math.sqrt(1 - e * e) * Math.sin(E);
  const v = atan2d(yv, xv);
  const r = Math.hypot(xv, yv);
  const lon = norm360(v + w);
  const xs = r * cosd(lon); const ys = r * sind(lon);
  const eq = eclToEq(xs, ys, 0, obliquity(d));
  const rd = vecToRaDec(eq);
  return { raH: rd.raH, decD: rd.decD, distAU: r, eclLon: lon, xs, ys, M, w };
}

function moonGeocentric(date) {
  const d = dayNumber(date);
  const N = 125.1228 - 0.0529538083 * d;
  const i = 5.1454;
  const w = 318.0634 + 0.1643573223 * d;
  const a = 60.2666;
  const e = 0.0549;
  const M = norm360(115.3654 + 13.0649929509 * d);
  const p = orbitPos({ N, i, w, a, e, M });
  const sun = sunPosition(date);
  const Ms = sun.M; const Ls = norm360(sun.M + sun.w);
  const Lm = norm360(M + w + N);
  const D = Lm - Ls;
  const F = Lm - N;
  let lon = p.lon
    - 1.274 * sind(M - 2 * D) + 0.658 * sind(2 * D) - 0.186 * sind(Ms)
    - 0.059 * sind(2 * M - 2 * D) - 0.057 * sind(M - 2 * D + Ms) + 0.053 * sind(M + 2 * D)
    + 0.046 * sind(2 * D - Ms) + 0.041 * sind(M - Ms) - 0.035 * sind(D)
    - 0.031 * sind(M + Ms) - 0.015 * sind(2 * F - 2 * D) + 0.011 * sind(M - 4 * D);
  const lat = p.lat
    - 0.173 * sind(F - 2 * D) - 0.055 * sind(M - F - 2 * D) - 0.046 * sind(M + F - 2 * D)
    + 0.033 * sind(F + 2 * D) + 0.017 * sind(2 * M + F);
  const r = p.r - 0.58 * cosd(M - 2 * D) - 0.46 * cosd(2 * D);
  lon = norm360(lon);
  const x = r * cosd(lon) * cosd(lat);
  const y = r * sind(lon) * cosd(lat);
  const z = r * sind(lat);
  return { eq: eclToEq(x, y, z, obliquity(d)), rEarthRadii: r, eclLon: lon, eclLat: lat, sun };
}

/** Observer position (Earth radii) in the of-date equatorial frame. */
function observerVec(date, latD, lonD) {
  const gclat = latD - 0.1924 * sind(2 * latD);
  const rho = 0.99833 + 0.00167 * cosd(2 * latD);
  const lst = lstDeg(date, lonD);
  return [rho * cosd(gclat) * cosd(lst), rho * cosd(gclat) * sind(lst), rho * sind(gclat)];
}

const PHASE_NAMES = [
  'New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous',
  'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent',
];

/** Topocentric Moon + phase for an observer. */
export function moonPosition(date, latD = HONOLULU.lat, lonD = HONOLULU.lon) {
  const g = moonGeocentric(date);
  const o = observerVec(date, latD, lonD);
  const topo = [g.eq[0] - o[0], g.eq[1] - o[1], g.eq[2] - o[2]];
  const rd = vecToRaDec(topo);
  const sun = g.sun;
  const sunVec = raDecToVec(sun.raH, sun.decD);
  const mu = raDecToVec(rd.raH, rd.decD);
  const cosE = sunVec[0] * mu[0] + sunVec[1] * mu[1] + sunVec[2] * mu[2];
  const elong = Math.acos(Math.max(-1, Math.min(1, cosE))) * DEG;
  const R = sun.distAU * 23455; /* Sun distance in Earth radii */
  const dm = rd.r;
  const phaseAngle = atan2d(R * sind(elong), dm - R * cosd(elong));
  const illum = (1 + cosd(phaseAngle)) / 2;
  const age = norm360(g.eclLon - sun.eclLon); /* 0 new · 90 first quarter · 180 full */
  let idx;
  if (age < 6 || age >= 354) idx = 0;
  else if (age < 84) idx = 1;
  else if (age < 96) idx = 2;
  else if (age < 174) idx = 3;
  else if (age < 186) idx = 4;
  else if (age < 264) idx = 5;
  else if (age < 276) idx = 6;
  else idx = 7;
  /* Position angle of the bright limb (from celestial north through east). */
  const a = rd.raH * 15; const dlt = rd.decD;
  const as = sun.raH * 15; const ds = sun.decD;
  const chi = norm360(atan2d(cosd(ds) * sind(as - a),
    sind(ds) * cosd(dlt) - cosd(ds) * sind(dlt) * cosd(as - a)));
  return {
    raH: rd.raH, decD: rd.decD,
    distKm: dm * 6378.137,
    illum, phaseAngle: Math.abs(phaseAngle), elong, ageDeg: age,
    ageDays: age / 360 * 29.530589,
    phaseName: PHASE_NAMES[idx],
    brightLimbPA: chi,
    mag: -12.73 + 0.026 * Math.abs(phaseAngle) + 4e-9 * Math.abs(phaseAngle) ** 4,
  };
}

/** Planet geocentric of-date RA/Dec, distance and apparent magnitude. */
export function planetPosition(name, date) {
  const d = dayNumber(date);
  const el = ELEMENTS[name](d);
  let p = orbitPos(el);
  let lon = p.lon; let lat = p.lat; const r = p.r;
  if (name === 'jupiter' || name === 'saturn' || name === 'uranus') {
    const Mj = norm360(ELEMENTS.jupiter(d).M);
    const Ms = norm360(ELEMENTS.saturn(d).M);
    const Mu = norm360(ELEMENTS.uranus(d).M);
    if (name === 'jupiter') {
      lon += -0.332 * sind(2 * Mj - 5 * Ms - 67.6) - 0.056 * sind(2 * Mj - 2 * Ms + 21)
        + 0.042 * sind(3 * Mj - 5 * Ms + 21) - 0.036 * sind(Mj - 2 * Ms)
        + 0.022 * cosd(Mj - Ms) + 0.023 * sind(2 * Mj - 3 * Ms + 52) - 0.016 * sind(Mj - 5 * Ms - 69);
    } else if (name === 'saturn') {
      lon += 0.812 * sind(2 * Mj - 5 * Ms - 67.6) - 0.229 * cosd(2 * Mj - 4 * Ms - 2)
        + 0.119 * sind(Mj - 2 * Ms - 3) + 0.046 * sind(2 * Mj - 6 * Ms - 69) + 0.014 * sind(Mj - 3 * Ms + 32);
      lat += -0.02 * cosd(2 * Mj - 4 * Ms - 2) + 0.018 * sind(2 * Mj - 6 * Ms - 49);
    } else {
      lon += 0.04 * sind(Ms - 2 * Mu + 6) + 0.035 * sind(Ms - 3 * Mu + 33) - 0.015 * sind(Mj - Mu + 20);
    }
  }
  const xh = r * cosd(lon) * cosd(lat);
  const yh = r * sind(lon) * cosd(lat);
  const zh = r * sind(lat);
  const sun = sunPosition(date);
  const xg = xh + sun.xs; const yg = yh + sun.ys; const zg = zh;
  const R = Math.hypot(xg, yg, zg);
  const eq = eclToEq(xg, yg, zg, obliquity(d));
  const rd = vecToRaDec(eq);
  const s = sun.distAU;
  const FV = Math.acos(Math.max(-1, Math.min(1, (r * r + R * R - s * s) / (2 * r * R)))) * DEG;
  const lg = 5 * Math.log10(r * R);
  let mag;
  switch (name) {
    case 'mercury': mag = -0.36 + lg + 0.027 * FV + 2.2e-13 * FV ** 6; break;
    case 'venus': mag = -4.34 + lg + 0.013 * FV + 4.2e-7 * FV ** 3; break;
    case 'mars': mag = -1.51 + lg + 0.016 * FV; break;
    case 'jupiter': mag = -9.25 + lg + 0.014 * FV; break;
    case 'saturn': {
      const los = atan2d(yg, xg); const las = atan2d(zg, Math.hypot(xg, yg));
      const ir = 28.06; const Nr = 169.51 + 3.82e-5 * d;
      const B = Math.asin(sind(las) * cosd(ir) - cosd(las) * sind(ir) * sind(los - Nr));
      mag = -9.0 + lg + 0.044 * FV - 2.6 * Math.abs(Math.sin(B)) + 1.2 * Math.sin(B) ** 2;
      break;
    }
    case 'uranus': mag = -7.15 + lg + 0.001 * FV; break;
    default: mag = -6.9 + lg + 0.001 * FV;
  }
  return { raH: rd.raH, decD: rd.decD, distAU: R, helioAU: r, phaseAngle: FV, mag };
}

export const PLANETS = ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];

// Mean (equatorial for gas giants) diameters in km — NASA planetary fact sheets.
// Rendering uses these for ONE unified angular-size scale (only the Sun is capped).
export const BODY_DIAMETERS_KM = Object.freeze({
  sun: 1392700, moon: 3474.8, mercury: 4879.4, venus: 12103.6, mars: 6779,
  jupiter: 139820, saturn: 116460, uranus: 50724, neptune: 49244,
});

/** Everything the sky needs at one instant for one observer. */
export function computeSky(date, latD = HONOLULU.lat, lonD = HONOLULU.lon) {
  const sun = sunPosition(date);
  const sunAA = altAz(sun.raH, sun.decD, latD, lonD, date);
  const gmst = gmstDeg(date);
  const moon = moonPosition(date, latD, lonD);
  const moonAA = altAz(moon.raH, moon.decD, latD, lonD, date);
  const planets = {};
  PLANETS.forEach((n) => {
    const p = planetPosition(n, date);
    planets[n] = { ...p, ...altAz(p.raH, p.decD, latD, lonD, date) };
  });
  let subLon = sun.raH * 15 - gmst;
  subLon = ((subLon + 540) % 360) - 180;
  return {
    date,
    gmst,
    lst: norm360(gmst + lonD),
    sun: { ...sun, ...sunAA, subsolarLat: sun.decD, subsolarLon: subLon, mag: -26.74 },
    moon: { ...moon, ...moonAA },
    planets,
  };
}
