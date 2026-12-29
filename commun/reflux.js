// Où se retrouve un passage quand on corrige son texte, et s'il a vraiment changé. Accent, majuscule ou ponctuation : pas un changement.
import { plat } from './noms.js';

const mots = (t) => [...t.matchAll(/\S+/g)].map((m) => ({ d: m.index, f: m.index + m[0].length, t: m[0], p: plat(m[0]) || m[0] })), MAX = 4e6;
/** Pour chaque mot ancien, son rang dans le nouveau texte, ou -1 : plus longue suite commune, entre un début et une fin identiques. */
function aligner(A, B) {
  const r = A.map(() => -1); let g = 0, a = A.length, b = B.length;
  while (g < a && g < b && A[g].p === B[g].p) r[g] = g++; while (a > g && b > g && A[a - 1].p === B[b - 1].p) r[--a] = --b;
  const n = a - g, m = b - g; if (!n || !m || n * m > MAX) return r;
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[g + i].p === B[g + j].p ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  for (let i = 0, j = 0; i < n && j < m;) if (A[g + i].p === B[g + j].p) r[g + i++] = g + j++; else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
  return r;
}
/** Ce qui sépare deux versions, du premier au dernier mot changé ; null si rien ne compte. */
export function ecart(ancien, nouveau) {
  const A = mots(ancien), B = mots(nouveau); let g = 0, a = A.length, b = B.length; while (g < a && g < b && A[g].p === B[g].p) g++; while (a > g && b > g && A[a - 1].p === B[b - 1].p) { a--; b--; }
  const dire = (t, l) => { const s = l.length ? t.slice(l[0].d, l.at(-1).f).replace(/\s+/g, ' ') : ''; return s.length > 200 ? `${s.slice(0, 200)}…` : s; }; return a > g || b > g ? { avant: dire(ancien, A.slice(g, a)), apres: dire(nouveau, B.slice(g, b)) } : null;
}
/** @returns {(debut:number, fin:number)=>{debut:number, fin:number, change:boolean}|null} null : le passage a disparu */
export function suivre(ancien, nouveau) {
  const A = mots(ancien), B = mots(nouveau), vers = aligner(A, B);
  return (debut, fin) => {
    const i = A.findIndex((x) => x.f > debut), k = A.findLastIndex((x) => x.d < fin); if (i < 0 || k < i) return null;
    // Un mot remplacé n'a pas d'égal : ses bords sont ceux des mots voisins.
    const avant = vers.slice(0, i).findLast((x) => x >= 0) ?? -1, apres = vers.slice(k + 1).find((x) => x >= 0) ?? B.length, p = vers[i] >= 0 ? vers[i] : avant + 1, q = vers[k] >= 0 ? vers[k] : apres - 1; if (q < p) return null;
    const meme = (x, y) => y >= 0 && x.t === B[y].t;
    return { debut: meme(A[i], vers[i]) ? B[p].d + Math.max(0, debut - A[i].d) : B[p].d, fin: meme(A[k], vers[k]) ? B[q].f - Math.max(0, A[k].f - fin) : B[q].f, change: q - p !== k - i || vers.slice(i, k + 1).some((x) => x < 0) };
  };
}
