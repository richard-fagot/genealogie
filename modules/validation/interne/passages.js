// Retrouve dans la transcription le passage qui porte une donnée : nom, âge en lettres, date, lieu, métier. Calcul pur.
const UNITES = ['', 'une?', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix sept', 'dix huit', 'dix neuf'];
const DIZAINES = { 2: 'vingts?', 3: 'trente', 4: 'quarante', 5: 'cinquante', 6: 'soixante', 7: 'soixante', 8: 'quatre vingts?', 9: 'quatre vingts?' };
function lettres(n) {
  if (n < 20) return UNITES[n];
  if (n < 100) { const d = Math.floor(n / 10), r = d === 7 || d === 9 ? n - (d - 1) * 10 : n % 10; return DIZAINES[d] + (r ? ` (?:et )?${UNITES[r]}` : ''); }
  const m = Math.floor(n / 1000), c = Math.floor(n % 1000 / 100), r = n % 100;
  return [m && (m > 1 ? `${lettres(m)} mill?e?` : 'mill?e?'), c && (c > 1 ? `${UNITES[c]} cents?` : 'cents?'), r && lettres(r)].filter(Boolean).join(' ');
}
/** Dix-neuvième, vingt-quatrième : le jour des actes paroissiaux. */
const rang = (n) => `${lettres(n).replace(/neuf$/, 'neuv').replace(/cinq$/, 'cinqu').replace(/e$/, '').replace(/\?$/, '')}ieme`;
const nombre = (n) => `(?:${n}|${n === 1 ? '1er|premier|' : ''}${lettres(n)})`;
const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const COURTS = { septembre: '7', octobre: '8', novembre: '9', decembre: '(?:10|x)' };
const mois = (m) => COURTS[m] ? `(?:${m}|${COURTS[m]} ?bre)` : m;

/** Texte sans accents ni ponctuation (« P[ier]re » se lit Pierre), une seule espace, avec la position d'origine de chaque signe. */
function aplatir(t) {
  let s = ''; const pos = [];
  for (let i = 0; i < t.length; i++) if (!'[]'.includes(t[i])) for (const c of t[i].toLowerCase().replace('œ', 'oe').replace('æ', 'ae').normalize('NFD').replace(/\p{M}/gu, '')) {
    const x = /[a-z0-9]/.test(c) ? c : ' '; if (x === ' ' && (!s || s.endsWith(' '))) continue; s += x; pos.push(i);
  }
  return { s, pos };
}
const mots = (t) => aplatir(String(t ?? '').replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')).s.split(' ').filter(Boolean);
/** Un mot long accepte une autre terminaison : accord, ou cas latin. */
const motif = (l) => l.map((m) => m === 'saint' ? '(?:saint|st|s)' : m.length >= 4 ? `${m.slice(0, -1)}[a-z]{0,3}` : m).join(' ');

export function chercheur(texte) {
  const { s, pos } = aplatir(texte ?? '');
  const tous = (m) => m ? [...s.matchAll(new RegExp(`(?<![a-z0-9])(?:${m})(?![a-z0-9])`, 'g'))].map((r) => [pos[r.index], pos[r.index + r[0].length - 1] + 1]) : [];
  // Dans un acte, l'âge, le métier et le domicile suivent le nom.
  const proche = (l, ancres) => !l.length ? [] : !ancres?.length ? [l[0]] : [l.map((p) => [p, Math.min(...ancres.map(([d]) => p[0] >= d ? p[0] - d : 3 * (d - p[0])))]).sort((x, y) => x[1] - y[1])[0][0]];
  const premier = (essais, ancres) => { for (const e of essais) { const l = tous(e); if (l.length) return proche(l, ancres); } return []; };
  return {
    personne({ nom, prenoms }) {
      const n = motif(mots(nom)), p = mots(prenoms), P = motif(p), un = p.length ? motif(p.slice(0, 1)) : '';
      for (const e of [n && P && [`${P} ${n}`, `${n} ${P}`], n && un && [`${un} ${n}`, `${n} ${un}`]]) { const l = e ? e.flatMap(tous) : []; if (l.length) return l.sort((x, y) => x[0] - y[0]).slice(0, 6); }
      const N = tous(n), a = proche(tous(P), N); return [...proche(N, a), ...a];
    },
    age(t, ancres) { const m = String(t).replace(/^\s*(\d+)\s*$/, '$1 an').match(/(\d+)\s*(an|mois|jour|semaine|heure)/); return m && +m[1] < 1000 && +m[1] ? premier([`${nombre(+m[1])} ${m[2]}s?`], ancres) : []; },
    /** Une note reprend souvent les mots de l'acte : chaque morceau s'y cherche tel quel, sans se rabattre sur un seul mot. */
    note(t, ancres) { const d = this.date(t, ancres); return d.length ? d : String(t).split(/[,;:]/).flatMap((x) => { const l = mots(x).filter((y, i) => i || !['dit', 'dite'].includes(y)); return l.join('').length > 4 ? premier([motif(l)], ancres) : []; }); },
    date(t, ancres) {
      const m = aplatir(String(t ?? '')).s.match(/(\d{1,2})(?:er)? ([a-z]+) (\d{4})/), an = String(t ?? '').match(/\b\d{4}\b/)?.[0];
      if (m && MOIS.includes(m[2])) { const jour = `(?:${nombre(+m[1])}|${rang(+m[1])})(?: jour)?(?: du mois)?(?: de| d)? ${mois(m[2])}`; return premier([`${jour}(?: (?:de l an|l an))? ${nombre(+m[3])}`, `0?${+m[1]} 0?${MOIS.indexOf(m[2]) + 1} ${m[3]}`, `${jour}(?! ?(?:\\d|mil))`, jour, `${mois(m[2])} ${nombre(+m[3])}`], ancres); }
      return an ? premier([nombre(+an)], ancres) : [];
    },
    lieu(t, ancres) {
      for (const partie of String(t ?? '').split(',')) for (let l = mots(partie); l.length; l = l.slice(0, -1)) { if (l.join('').length < 4) break; const r = premier([motif(l)], ancres); if (r.length) return r; }
      return [];
    },
    mots(t, ancres) { const l = mots(t); return l.length ? premier([motif(l), l.length > 1 && motif(l.slice(0, 1))].filter(Boolean), ancres) : []; },
    exact(l) { return l.map((p) => [texte.indexOf(p), p.length]).filter(([d]) => d >= 0).map(([d, n]) => [d, d + n]); },
  };
}
