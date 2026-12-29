// Frise d'une vie : régimes, histoire, vie, faits, enfants, lieux, sur une même échelle. Le placement est un calcul pur ; le dessin n'écrit que des nœuds texte.
(() => {
  const AN = 365.2425, LARGE = 960, LIGNE = 17, annee = (j) => new Date(j * 864e5).getUTCFullYear();
  /** Largeur d'un texte de 13 px, estimée par excès : deux étiquettes ne doivent jamais se toucher. */
  const mesurer = (t) => [...t].reduce((s, c) => s + (/[mwMW—]/.test(c) ? 11.5 : /[A-ZÀ-Ý0-9]/.test(c) ? 8.8 : /[iljtfr.,;:'’ !|]/.test(c) ? 4.6 : 7.4), 0);
  /** Coupe aux espaces ; un mot trop long garde sa ligne. */
  const couper = (t, max) => { const l = []; for (const m of t.split(/\s+/)) { const d = l.at(-1); if (d != null && mesurer(`${d} ${m}`) <= max) l[l.length - 1] = `${d} ${m}`; else l.push(m); } return l; };

  /**
   * @param {{periode:{min:number,max:number}, regimes?:object[][], histoire?:object[], vie?:object, faits?:object[], enfants?:object[], lieux?:object[]}} o dates en jours ; min ou max nul dans une barre : ouverte de ce côté
   * @returns {{hauteur:number, elements:{genre:string,x:number,y:number,l:number,h:number,an?:string,lignes?:string[],titre?:string}[]}}
   */
  window.rangerFrise = ({ periode, regimes = [], histoire = [], vie, faits = [], enfants = [], lieux = [] }) => {
    const elements = []; let y = 0;
    const x = (j, defaut) => j == null ? defaut : Math.max(0, Math.min(LARGE, (j - periode.min) / (periode.max - periode.min) * LARGE)), visible = (e) => (e.max ?? Infinity) >= periode.min && (e.min ?? -Infinity) <= periode.max;
    /** Descend un bloc jusqu'à ce qu'il ne touche plus aucun de ceux déjà posés. */
    const poser = (pris, b, marge = 6) => { for (let gene; (gene = pris.find((q) => b.x < q.x + q.l + marge && q.x < b.x + b.l + marge && b.y < q.y + q.h + 4 && q.y < b.y + b.h + 4));) b.y = gene.y + gene.h + 4; pris.push(b); elements.push(b); };
    const bas = (pris, y0) => pris.reduce((m, b) => Math.max(m, b.y + b.h), y0);
    const etiquettes = (l, genre, max) => {
      const pris = [];
      for (const e of l.filter(visible).sort((a, b) => a.min - b.min)) {
        const lignes = couper(e.titre, max - 10).slice(0, 4), an = `${e.approx ? 'v. ' : ''}${annee(e.approx ? (e.min + e.max) / 2 : e.min)}`, l = Math.ceil(Math.max(mesurer(an) + 4, ...lignes.map(mesurer)) + 10), g = x(e.approx ? (e.min + e.max) / 2 : e.min), duree = !e.approx && e.max - e.min > AN ? x(e.max) - g : 0, gauche = g + l > LARGE;
        poser(pris, { genre: `repere ${genre}${gauche ? ' gauche' : ''}`, x: gauche ? Math.max(0, g - l) : g, y, l, h: LIGNE * (lignes.length + 1), an, lignes, titre: e.detail ?? `${e.texte ?? an} : ${e.titre}`, duree });
      }
      if (pris.length) y = bas(pris, y) + 12;
    };
    /** Une barre par période ; son texte passe à droite quand il n'y tient pas, à gauche au bord du cadre. */
    const barres = (l, genre, h, dehors) => {
      const pris = [];
      for (const e of l.filter(visible)) {
        const g = x(e.min, 0), d = Math.max(x(e.max, LARGE), g + 4), tient = mesurer(e.titre) + 14 <= d - g, large = dehors && !tient ? d - g + mesurer(e.titre) + 12 : d - g, gauche = !tient && dehors && g + large > LARGE && d >= large;
        const b = { genre: `barre ${genre}${tient ? '' : dehors ? ' dehors' : ' etroite'}${gauche ? ' gauche' : ''}${e.flou ? ' flou' : ''}`, x: gauche ? d - large : g, y, l: Math.min(large, LARGE - (gauche ? 0 : g)), barre: d - g, h, lignes: [e.titre], titre: e.detail ?? e.titre };
        if (dehors) poser(pris, b); else { pris.push(b); elements.push(b); }
      }
      if (pris.length) y = bas(pris, y);
    };
    for (const l of regimes) { barres(l, 'regime', 26, false); y += 2; }
    if (regimes.length) y += 12; etiquettes(histoire, 'histoire', 118);
    if (vie) { barres([vie], 'vie', 30, true); y += 10; }
    etiquettes(faits, 'personnel', 118); etiquettes(enfants, 'enfant', 100); barres(lieux, 'lieu', 24, true); if (lieux.length) y += 10;
    const ans = (periode.max - periode.min) / AN, pas = ans > 130 ? 20 : 10; for (let a = Math.ceil(annee(periode.min) / pas) * pas; a <= annee(periode.max); a += pas) { const g = x(Date.UTC(a, 0, 1) / 864e5); if (g < LARGE - 34) elements.unshift({ genre: 'annee', x: g, y: 0, l: 1, h: y, lignes: [String(a)] }); }
    return { hauteur: y + 22, elements };
  };

  window.dessinerFrise = (o) => {
    const { hauteur, elements } = window.rangerFrise(o), n = (t, a, ...e) => { const q = document.createElement(t); for (const [k, v] of Object.entries(a)) if (v) q.setAttribute(k, v); q.append(...e.filter(Boolean)); return q; }, px = (v) => `${Math.round(v * 10) / 10}px`;
    return n('div', { class: 'frise', style: `width:${LARGE}px;height:${px(hauteur)}` }, ...elements.map((e) => n('div', { class: e.genre, title: e.titre, style: `left:${px(e.x)};top:${px(e.y)};width:${px(e.l)};height:${px(e.h)}` },
      e.duree ? n('i', { style: `width:${px(e.duree)}` }) : e.barre != null ? n('i', { style: `width:${px(e.barre)}` }) : null, e.an ? n('b', {}, e.an) : null, ...e.lignes.map((t) => n('span', {}, t)))));
  };
})();
