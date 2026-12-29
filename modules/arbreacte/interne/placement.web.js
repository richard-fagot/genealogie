// Place les cases et les traits de l'arbre d'un acte. Calcul pur : aucune position n'est écrite à la main.
(() => {
  const L = 138, G = 14, ENTRE = 28, MIN = 44;
  // Un bloc : des cases déjà placées entre elles, id → {x (bord gauche), r (rang, 0 = sujet)}.
  const decaler = (b, dx) => new Map([...b].map(([id, p]) => [id, { ...p, x: p.x + dx }]));
  const unir = (...l) => new Map(l.flatMap((b) => [...b]));
  const bords = (b, r) => { const l = [...b.values()].filter((p) => r == null || p.r === r).map((p) => p.x); return [Math.min(...l), Math.max(...l) + L]; };
  /** Met b contre a, à droite (sens 1) ou à gauche (-1), sans que deux cases d'un même rang se touchent. */
  const accoler = (a, b, sens = 1, ecart = G) => {
    const communs = [...new Set([...b.values()].map((p) => p.r))].filter((r) => [...a.values()].some((p) => p.r === r)), ecarts = (communs.length ? communs : [null]).map((r) => { const [ag, ad] = bords(a, r), [bg, bd] = bords(b, r); return sens > 0 ? ad - bg + ecart : ag - bd - ecart; });
    return unir(a, decaler(b, sens > 0 ? Math.max(...ecarts) : Math.min(...ecarts)));
  };
  const rangee = (l) => l.reduce((a, b) => a ? accoler(a, b) : b, null);

  /** @param {object} arbre voir arbreActe (contrat) @param {(ids:string[]) => number} hauteur hauteur des cases d'un rang
   * @returns {{largeur:number, hauteur:number, cases:{id:string,x:number,y:number,h:number}[], traits:{sens:'h'|'v',x:number,y:number,l:number,deduit:boolean}[]}} */
  window.GEN.placerActe = ({ racines, liens }, hauteur = () => MIN) => {
    const de = (type) => liens.filter((l) => l.type === type), P = de('parent'), C = de('conjoint'), F = de('fratrie');
    const parents = (id) => P.filter((l) => l.vers === id).sort((a, b) => (a.role === 'mere') - (b.role === 'mere')).map((l) => l.de), enfants = (id) => P.filter((l) => l.de === id).map((l) => l.vers);
    const conjoints = (id) => C.flatMap((l) => l.de === id ? [l.vers] : l.vers === id ? [l.de] : []), freres = (id) => F.filter((l) => l.vers === id && F.filter((k) => k.de === l.de).length === 1).map((l) => l.de);
    const centre = (b, id) => b.get(id).x + L / 2, milieu = (b, ids) => { const l = ids.map((i) => centre(b, i)); return (Math.min(...l) + Math.max(...l)) / 2; };
    /** Une rangée d'enfants, centrée sous ses parents. */
    const suspendre = (b, ids, ancre, r) => { const e = rangee(ids.map((i) => descendance(i, r))); return decaler(e, ancre - milieu(e, ids)); };
    /** Une personne, ses conjoints et ses descendants. sans : le conjoint dessiné avec sa propre famille. */
    function descendance(id, r, { sans, cote = 1 } = {}) {
      const l = conjoints(id).filter((c) => c !== sans); let b = new Map([[id, { x: 0, r }]]); l.forEach((c, i) => { b = accoler(b, new Map([[c, { x: 0, r }]]), i === 1 && !sans ? -1 : cote); });
      const e = enfants(id).filter((k) => !sans || !parents(k).includes(sans)); if (!e.length) return b;
      const couple = l.find((c) => e.every((k) => parents(k).includes(c))); return unir(b, suspendre(b, e, milieu(b, couple ? [id, couple] : [id]), r + 1));
    }
    /** Un sujet, ses frères et sœurs, ses parents, leurs parents, ses oncles et tantes. dehors : -1 famille du marié, 1 de la mariée, 0 seule. */
    function famille(id, dehors, sans) {
      let [a, b] = parents(id); const fratrie = [...new Set([...parents(id).flatMap(enfants), ...freres(id)])].filter((k) => k !== id), moi = descendance(id, 0, { sans, cote: dehors || 1 }), eux = fratrie.map((k) => descendance(k, 0)), nous = rangee(dehors > 0 ? [moi, ...eux] : [...eux, moi]);
      if (!a) return nous;
      const oncles = (q) => q ? [...new Set([...parents(q).flatMap(enfants), ...freres(q)])].filter((k) => k !== q) : [], mere = P.find((l) => l.de === a && l.vers === id).role === 'mere';
      // Celui qui a des frères ou sœurs affichés va vers l'extérieur.
      if (b && ((dehors < 0 && oncles(b).length && !oncles(a).length) || (dehors > 0 && oncles(a).length && !oncles(b).length))) [a, b] = [b, a];
      const haut = (q) => { const g = parents(q), c = new Map([[q, { x: 0, r: -1 }]]); if (!g.length) return c; const l = rangee(g.map((k) => new Map([[k, { x: 0, r: -2 }]]))); return unir(c, decaler(l, L / 2 - milieu(l, g))); };
      let t = b ? accoler(haut(a), haut(b)) : haut(a); const rang = [id, ...fratrie]; t = unir(t, decaler(nous, milieu(t, [a, b].filter(Boolean)) - milieu(nous, rang)));
      const seul = b ? -1 : dehors || (mere ? 1 : -1); for (const k of oncles(a)) t = accoler(t, descendance(k, -1), seul); for (const k of oncles(b)) t = accoler(t, descendance(k, -1), 1);
      // Côté inconnu : relié aux deux parents possibles.
      for (const k of new Set(F.filter((l) => l.vers === a && !freres(a).includes(l.de)).map((l) => l.de))) t = accoler(t, descendance(k, -1), dehors || -1);
      return t;
    }
    const [S] = racines, autre = racines[1] ?? conjoints(S).find((c) => parents(c).length || freres(c).length); let b;
    if (!autre) b = famille(S, 0);
    else {
      const g = famille(S, -1, autre), d = famille(autre, 1, S), communs = enfants(S).filter((k) => parents(k).includes(autre)), pose = accoler(g, d, 1, 40), dx = Math.max(centre(pose, autre) - centre(d, autre), bords(g)[1] + G - bords(d)[0]);
      for (let plus = 0; ; plus += 38) {
        b = unir(g, decaler(d, dx + plus)); if (!communs.length) break;
        const e = suspendre(b, communs, milieu(b, [S, autre]), 1), libre = [...e.values()].every((p) => [...b.values()].every((q) => q.r !== p.r || Math.abs(q.x - p.x) >= L + G)); if (libre || plus > 4000) { b = unir(b, e); break; }
      }
    }
    b = decaler(b, -bords(b)[0]);

    // --- Hauteurs : un rang par génération, plus haut si un nom passe à la ligne.
    const rangs = [...new Set([...b.values()].map((p) => p.r))].sort((x, y) => x - y), H = new Map(rangs.map((r) => [r, Math.max(MIN, hauteur([...b].filter(([, p]) => p.r === r).map(([id]) => id)))]));
    const traits = [], trait = (sens, x, y, l, deduit) => { if (l > 0) traits.push({ sens, x: Math.round(x), y: Math.round(y), l: Math.round(l) + 1, deduit: !!deduit }); }, h = (x1, x2, y, d) => trait('h', Math.min(x1, x2), y, Math.abs(x2 - x1), d), v = (x, y1, y2, d) => trait('v', x, y1, y2 - y1, d);
    const groupesF = Map.groupBy(F, (l) => `${F.filter((k) => k.de === l.de).map((k) => k.vers).sort()}|${!!l.deduit}`), Y = new Map(); let y = [...groupesF.values()].some(([l]) => b.get(l.vers).r === rangs[0]) ? 10 : 0; for (const r of rangs) { Y.set(r, y); y += H.get(r) + ENTRE; } let bas = y - ENTRE;
    const X = (id) => centre(b, id), haut = (id) => Y.get(b.get(id).r), pied = (id) => haut(id) + H.get(b.get(id).r), unions = new Map(), cle = (p, q) => [p, q].sort().join('+');
    /** Trait d'un couple, à mi-hauteur ; dessous si une case gêne. @returns {number[]} le point d'où descendent les enfants */
    const relier = (p, q) => {
      const k = cle(p, q); if (unions.has(k)) return unions.get(k); const [g, d] = X(p) < X(q) ? [p, q] : [q, p], gene = [...b].some(([id, o]) => id !== p && id !== q && o.r === b.get(p).r && o.x + L > X(g) && o.x < X(d)); let yy = haut(p) + H.get(b.get(p).r) / 2;
      if (gene) { yy = pied(p) + 10; bas = Math.max(bas, yy + 1); v(X(g), pied(g), yy); h(X(g), X(d), yy); v(X(d), pied(d), yy); } else h(X(g) + L / 2, X(d) - L / 2, yy);
      const u = [(X(g) + X(d)) / 2, yy]; unions.set(k, u); return u;
    };
    for (const l of C) relier(l.de, l.vers);
    for (const [k, e] of Map.groupBy([...new Set(P.map((l) => l.vers))], (id) => `${parents(id).join(',')}|${P.some((l) => l.vers === id && l.deduit)}`)) {
      const [ids, dd] = k.split('|'), p = ids.split(','), d = dd === 'true', [x, y0] = p.length > 1 ? relier(p[0], p[1]) : [X(p[0]), pied(p[0])], t = haut(e[0]), xs = e.map(X), y1 = t - (p.length > 1 ? 14 : 18);
      if (e.length === 1 && Math.abs(xs[0] - x) < 1) { v(x, y0, t, d); continue; }
      v(x, y0, y1, d); h(Math.min(x, ...xs), Math.max(x, ...xs), y1, d); for (const c of xs) v(c, y1, t, d);
    }
    const poses = []; // Deux traits du même rang ne se décalent que s'ils se recouvrent.
    for (const l of groupesF.values()) { const ids = [...new Set(l.flatMap((k) => [k.de, k.vers]))], r = b.get(ids[0]).r, xs = ids.map(X), g = Math.min(...xs), d = Math.max(...xs), n = poses.filter((o) => o.r === r && o.g <= d && o.d >= g).length, y1 = haut(ids[0]) - Math.max(2, 10 - 4 * n); poses.push({ r, g, d }); h(Math.min(...xs), Math.max(...xs), y1, l[0].deduit); for (const c of xs) v(c, y1, haut(ids[0]), l[0].deduit); }
    return { largeur: Math.round(bords(b)[1]), hauteur: Math.round(bas), cases: [...b].map(([id, p]) => ({ id, x: Math.round(p.x), y: Math.round(Y.get(p.r)), h: H.get(p.r) })), traits };
  };
})();
