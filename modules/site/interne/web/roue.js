// Arbre en éventail : la personne au centre, un anneau par génération, une couleur par grand-parent. Père à gauche.
(() => {
  const NS = 'http://www.w3.org/2000/svg', CX = 700, R0 = 92, R = 676, DEBUT = 178, FIN = 362, CY = 700;
  const s = (t, a = {}, ...e) => { const n = document.createElementNS(NS, t); for (const [k, v] of Object.entries(a)) if (v != null) n.setAttribute(k, v); n.append(...e.filter((x) => x != null)); return n; };
  const rad = (d) => d * Math.PI / 180, pt = (r, a) => `${(CX + r * Math.cos(rad(a))).toFixed(1)} ${(CY + r * Math.sin(rad(a))).toFixed(1)}`;
  const secteur = (r1, r2, a, b) => { const g = b - a > 180 ? 1 : 0; return `M${pt(r2, a)}A${r2} ${r2} 0 ${g} 1 ${pt(r2, b)}L${pt(r1, b)}A${r1} ${r1} 0 ${g} 0 ${pt(r1, a)}Z`; };
  const couper = (t, n) => t.length <= n ? t : n < 4 ? '' : `${t.slice(0, n - 1)}…`;
  const STATUT = { valide: 'validé', a_valider: 'à valider', en_cours: 'candidat avec acte', sans_acte: 'candidat sans acte', a_revoir: 'à revoir' }, PREUVE = ['aucune donnée datée', 'données à prouver', 'données candidates', 'données prouvées'];

  /** @returns {'oui'|'peut-etre'|'non'|'inconnu'} même règle que commun/vie.js, bornes nulles = inconnues */
  window.enVie = ([a, b, c, d], t) => a == null && b == null && c == null && d == null ? 'inconnu'
    : t < (a ?? -Infinity) || t > (d ?? Infinity) ? 'non' : t >= (b ?? Infinity) && t <= (c ?? -Infinity) ? 'oui' : 'peut-etre';

  /** Branche de chacun : 0 à 3, un par grand-parent de la personne de départ. Les proches prennent celle de leur famille. */
  window.brancher = (index, racine) => {
    const b = new Map(), monter = (id, k) => { if (!id || b.has(id)) return; b.set(id, k); const p = index.get(id); monter(p?.pere?.[0], k); monter(p?.mere?.[0], k); };
    const moi = index.get(racine), pere = index.get(moi?.pere?.[0]), mere = index.get(moi?.mere?.[0]);
    if (pere) b.set(pere.id, 0); if (mere) b.set(mere.id, 2);
    [pere?.pere, pere?.mere, mere?.pere, mere?.mere].forEach((x, k) => monter(x?.[0], k));
    for (let n = -1; n !== b.size;) { n = b.size; for (const p of index.values()) if (p.id !== racine) { const l = [p.pere?.[0], p.mere?.[0]], k = l.map((x) => b.get(x)).find((x) => x != null); if (k != null && !b.has(p.id)) b.set(p.id, k); if (b.has(p.id)) for (const x of l) if (x && !b.has(x)) b.set(x, b.get(p.id)); } }
    return b;
  };
  window.profondeur = (index, id, vus = new Set()) => { const p = index.get(id); if (!p || vus.has(id)) return 0; const v = new Set(vus).add(id); return 1 + Math.max(window.profondeur(index, p.pere?.[0], v), window.profondeur(index, p.mere?.[0], v)); };

  const SUIVI = { a_valider: 'un acte à valider', a_chercher: 'des actes à chercher', termine: 'actes classiques terminés' };
  /** Ses actes, rangés par état : quatre lignes au plus, pour l'infobulle. */
  const detail = (x) => [['Validés', ['valide']], ['À valider', ['a_valider', 'douteux']], ['Introuvables ou sans objet', ['introuvable', 'sans_objet']], ['À chercher', null]].map(([t, l]) => [t, x.carres.filter(([, e]) => l ? l.includes(e) : !['valide', 'a_valider', 'douteux', 'introuvable', 'sans_objet'].includes(e)).map(([n]) => n)]).filter(([, l]) => l.length).map(([t, l]) => `${t} : ${[...new Set(l)].join(', ')}`);
  /** Trois changements au plus, puis le compte des autres. */
  const enBref = (l) => `${l.slice(0, 3).join(' ; ')}${l.length > 3 ? ` ; et ${l.length - 3} de plus` : ''}`;
  /** @param {{index:Map, racine:string, generations:number, preuves:boolean, jour:number|null, suivi?:object}} o suivi : où en est chacun ; version locale seulement */
  window.dessinerRoue = ({ index, racine, generations, preuves, jour, suivi }) => {
    const branches = window.brancher(index, racine), cases = new Map(), numeros = [], vides = [];
    const G = Math.min(generations, Math.max(2, window.profondeur(index, racine))), rayon = (g) => g === 1 ? R0 : R0 + (R - R0) * ((g - 1) / (G - 1));
    const svg = s('svg', { viewBox: '10 14 1380 712', class: `roue${preuves ? ' preuves' : ''}${jour != null ? ' datee' : ''}`, role: 'group', 'aria-label': 'Arbre en éventail. Flèches : haut vers le père, bas vers l\'enfant, gauche et droite dans la génération.' });
    // Hachures : candidat avec acte. Points : candidat sans acte. Quadrillage : à revoir. Absentes du mode « Preuves », qui ne montre pas le statut.
    const motifs = s('defs');
    const motif = (branche, st) => {
      const id = `motif-${st}-${branche}`;
      if (![...motifs.children].some((m) => m.id === id)) motifs.append(s('pattern', { id, class: `motif ${branche}`, width: 9, height: 9, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, s('path', { d: { a_revoir: 'M0 0V9M0 0H9', sans_acte: 'M4.5 4.5h.01' }[st] ?? 'M0 0V9', 'stroke-linecap': 'round' })));
      return `url(#${id})`;
    };
    // Une lignée longue reçoit plus de place qu'une lignée vite arrêtée.
    const poids = (id, g, vus) => { const p = id && index.get(id); if (!p || vus.has(id)) return 0.45; if (g >= G) return 1; const v = new Set(vus).add(id); return Math.max(1, poids(p.pere?.[0], g + 1, v) + poids(p.mere?.[0], g + 1, v)); };
    const poser = (n, id, lien, chemin, a, b) => {
      const g = Math.floor(Math.log2(n)) + 1; if (g > G) return;
      const p = id && index.get(id), r1 = rayon(g - 1), r2 = rayon(g);
      if (!p || chemin.has(id)) { vides.push(s('path', { d: secteur(r1 + 5, r2 - 5, a + 0.35, b - 0.35), class: 'manque' })); return; }
      const forme = g === 1 ? `M${pt(R0, DEBUT)}A${R0} ${R0} 0 1 1 ${pt(R0, FIN)}Z` : secteur(r1, r2, a, b), pas = b - a;
      const preuve = Math.min(lien, p.pr), vie = jour != null ? window.enVie(p.v, jour) : null, nom = p.masque ? 'Personne non publiée' : window.GEN.nom(p);
      const etat = `${STATUT[p.st]}, ${PREUVE[preuve]}${vie ? `, ${{ oui: 'en vie à cette date', 'peut-etre': 'peut-être en vie à cette date', non: 'pas en vie à cette date', inconnu: 'dates inconnues' }[vie]}` : ''}`;
      const neuf = suivi?.[id]?.neuf, avance = preuves ? null : suivi?.[id], borde = avance && avance.etat !== 'termine';
      const branche = g === 1 ? 'racine' : `b${branches.get(id)}`, hachuree = !preuves && ['en_cours', 'sans_acte', 'a_revoir'].includes(p.st);
      const c = s(p.masque ? 'g' : 'a', { ...(p.masque ? {} : { href: `#/personne/${id}` }), class: `case ${branche} ${p.st}${hachuree ? ' hachuree' : ''} p${preuve}${vie ? ` vie-${vie}` : ''}`, tabindex: n === 1 ? 0 : -1, 'data-n': n, 'aria-label': `${nom}, ${p.a}. N° ${n}. ${etat}${avance ? `. Avancement : ${SUIVI[avance.etat]}` : ''}${neuf ? `. Du nouveau : ${enBref(neuf)}` : ''}` });
      c.append(s('title', {}, [nom, ...(neuf ? [`Du nouveau : ${enBref(neuf)}`] : []), p.a, `N° ${n} : ${etat}`, ...(avance ? detail(avance) : [])].join('\n')), s('path', { d: forme, class: 'fond' }), ...(hachuree ? [s('path', { d: forme, class: 'hachures', fill: motif(branche, p.st) })] : []));
      // Liseré au bord extérieur, détaché du fond par un filet blanc et rogné sur les côtés pour ne pas toucher le voisin.
      if (borde) { const arcs = (r, jeu) => { const d = jeu / r * 180 / Math.PI; return `M${pt(r, a + d)}A${r} ${r} 0 ${pas > 180 ? 1 : 0} 1 ${pt(r, b - d)}`; }; c.append(s('path', { d: arcs(r2 - 9, 0), class: 'filet' }), s('path', { d: arcs(r2 - 5, 3), class: `lisere ${avance.etat}` })); }
      // Texte le long de l'anneau s'il y tient mieux, sinon vers l'extérieur.
      const rm = (r1 + r2 - (borde ? 8 : 0)) / 2, m = (a + b) / 2, arc = rad(pas) * rm - 14, ep = r2 - r1 - (borde ? 20 : 12), radial = g > 1 && arc < Math.min(ep * 1.05, 118), long = g === 1 ? 150 : radial ? ep : arc - 8, haut = g === 1 ? 84 : radial ? arc : ep;
      if (!p.masque) {
        const prenoms = (p.p ?? '').split(/\s+/), mot = Math.max(prenoms[0].length, (p.n ?? '').length), taille = Math.max(10.5, Math.min(18, haut / (p.ne ? 4.8 : 3.3), long / (mot * 0.54))), ligne = taille * 1.18, l = (t) => t.length * taille * 0.54 <= long, premier = prenoms.reduce((t, x) => l(`${t} ${x}`) ? `${t} ${x}` : t);
        let lignes = [[premier, 'nom'], [p.n ?? '?', 'nom'], [p.a, 'an']]; const nb = Math.max(1, Math.floor((haut + 4) / ligne)); if (p.ne && nb > 3 && l(window.GEN.ne(p))) lignes.splice(2, 0, [window.GEN.ne(p), 'an']); if (nb === 2) lignes = lignes.slice(0, 2); if (nb === 1) lignes = [[l(`${prenoms[0]} ${p.n ?? ''}`) ? `${prenoms[0]} ${p.n ?? ''}` : p.n ?? premier, 'nom']];
        let deg = g === 1 ? 0 : m + (radial ? 0 : 90); deg = ((deg % 360) + 360) % 360; if (deg > 90 && deg < 270) deg -= 180;
        const [x, y] = g === 1 ? [CX, CY - 36] : pt(rm, m).split(' ').map(Number);
        const corps = (t, k) => k === 'an' ? Math.max(9, Math.min(taille * 0.82, long / (String(t).length * 0.5))) : taille, texte = ([t, k]) => couper(String(t), Math.floor(long / (corps(t, k) * (k === 'an' ? 0.48 : 0.53))));
        // Pastille : un point de la police, juste après le prénom, ou après le nom s'il est seul écrit ; il suit la courbe et le sens de sa ligne.
        // Le texte ne change jamais pour lui : si la place manque, sa ligne est écrite un peu plus petit.
        const porte = neuf ? Math.max(0, lignes.findIndex(texte)) : -1, reserve = g === 1 ? 38 : radial ? 6 : 10;
        const corpsDe = (x, i) => i === porte ? Math.min(corps(...x), (long - reserve) / ((texte(x).length || 1) * 0.53)) : corps(...x);
        const contenu = (x, i) => {
          const t = texte(x); if (i !== porte) return [t];
          // Le « • » gras de Libre Franklin mesure 0,31 de son corps, centré à 0,377 au-dessus de la ligne.
          const c = corpsDe(x, i), point = Math.max(7, c * 0.56) / 0.31, bas = point * 0.377 - c * 0.32, fin = nb === 1 && prenoms[0] && t === `${prenoms[0]} ${p.n}` ? prenoms[0].length : t.length;
          return [t.slice(0, fin), s('tspan', { class: 'pastille-neuf', dx: (c * 0.2).toFixed(1), dy: bas.toFixed(1), 'font-size': point.toFixed(1) }, '•'), ...(fin < t.length ? [s('tspan', { dy: (-bas).toFixed(1) }, t.slice(fin))] : [])];
        };
        // Sur un arc large, chaque ligne suit la courbe.
        if (g > 1 && !radial) for (const [i, x] of lignes.entries()) {
          const r = rm + ((lignes.length - 1) / 2 - i) * ligne - taille * 0.34, idArc = `arc-${n}-${i}`;
          c.append(s('path', { id: idArc, d: `M${pt(r, a)}A${r} ${r} 0 ${pas > 180 ? 1 : 0} 1 ${pt(r, b)}`, fill: 'none' }), s('text', {}, s('textPath', { href: `#${idArc}`, startOffset: '50%', class: x[1], 'font-size': corpsDe(x, i).toFixed(1) }, ...contenu(x, i))));
        } else c.append(s('text', { transform: `translate(${x} ${y}) rotate(${deg.toFixed(1)})` }, ...lignes.map(([t, k], i) => s('tspan', { x: 0, y: ((i - (lignes.length - 1) / 2) * ligne + taille * 0.34).toFixed(1), class: k, 'font-size': corpsDe([t, k], i).toFixed(1) }, ...contenu([t, k], i)))));
      }
      cases.set(n, c); numeros.push(n);
      const suite = new Set(chemin).add(id), wp = poids(p.pere?.[0], g + 1, suite), wm = poids(p.mere?.[0], g + 1, suite), coupe = a + pas * wp / (wp + wm);
      poser(2 * n, p.pere?.[0], p.pere?.[1], suite, a, coupe); poser(2 * n + 1, p.mere?.[0], p.mere?.[1], suite, coupe, b);
    };
    poser(1, racine, 3, new Set(), DEBUT, FIN);
    numeros.sort((x, y) => x - y); svg.append(motifs, ...vides, ...numeros.map((n) => cases.get(n)));
    svg.addEventListener('keydown', (e) => {
      const n = +e.target.closest?.('.case')?.dataset.n; if (!n) return;
      const g = Math.floor(Math.log2(n)), voisins = numeros.filter((x) => Math.floor(Math.log2(x)) === g), i = voisins.indexOf(n);
      const v = { ArrowUp: cases.has(2 * n) ? 2 * n : 2 * n + 1, ArrowDown: Math.floor(n / 2), ArrowLeft: voisins[i - 1], ArrowRight: voisins[i + 1], Home: 1 }[e.key];
      if (!cases.has(v)) return;
      e.preventDefault(); cases.get(n).setAttribute('tabindex', -1); cases.get(v).setAttribute('tabindex', 0); cases.get(v).focus();
    });
    return { svg, total: numeros.length };
  };
})();
