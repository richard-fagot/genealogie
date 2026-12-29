// Comparaison mot à mot de deux textes, par le programme. Rend des morceaux [texte, changé], qui mis bout à bout redonnent chaque texte exact.
const MAX = 2.5e7;
const couper = (t) => String(t).match(/[\p{L}\p{N}\p{M}]+|\s+|[^\p{L}\p{N}\p{M}\s]/gu) ?? [];
const reunir = (l) => l.reduce((r, [t, c]) => { const d = r.at(-1); if (d && d[1] === c) d[0] += t; else r.push([t, c]); return r; }, []);

/** @returns {{avant:[string,boolean][], apres:[string,boolean][]}} */
export function comparer(avant, apres) {
  const A = couper(avant), B = couper(apres); let d = 0, f = 0;
  while (d < A.length && d < B.length && A[d] === B[d]) d++;
  while (f < A.length - d && f < B.length - d && A[A.length - 1 - f] === B[B.length - 1 - f]) f++;
  const x = A.slice(d, A.length - f), y = B.slice(d, B.length - f), n = x.length, m = y.length, gx = Array(n).fill(true), gy = Array(m).fill(true);
  // Plus longue suite commune. Au-delà de la limite, tout le milieu est dit changé.
  if (n && m && n * m <= MAX) {
    const w = m + 1, T = new Uint16Array((n + 1) * w);
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i * w + j] = x[i] === y[j] ? T[(i + 1) * w + j + 1] + 1 : Math.max(T[(i + 1) * w + j], T[i * w + j + 1]);
    for (let i = 0, j = 0; i < n && j < m;) if (x[i] === y[j]) { gx[i++] = false; gy[j++] = false; } else if (T[(i + 1) * w + j] >= T[i * w + j + 1]) i++; else j++;
  }
  const poser = (l, milieu, g) => reunir([...l.slice(0, d).map((t) => [t, false]), ...milieu.map((t, i) => [t, g[i]]), ...l.slice(l.length - f, l.length).map((t) => [t, false])]);
  return { avant: poser(A, x, gx), apres: poser(B, y, gy) };
}
