// Rubrique 2, le fil : où se situe cette personne dans l'arbre, de ses parents à la personne de départ.
(() => {
  const { h, de } = window.GEN;
  /**
   * Calcul pur, d'après les pères et mères de l'index. Un ancêtre présent dans plusieurs branches garde son plus petit numéro.
   * @returns {{n:number, g:number, autres:number[], chemin:{n:number,id:string}[], parents:(string|null)[], conjoint:{n:number,id:string|null}|null, cote:string|null}|null} null hors de la lignée directe
   */
  window.GEN.situer = (index, racine, id) => {
    const personnes = new Map(), siens = []; let rang = index.has(racine) ? [[1, racine]] : [];
    // Cinquante générations : une boucle dans les données s'arrête là.
    for (let g = 0; rang.length && rang.length < 1e5 && g < 50; g++) {
      const suite = [];
      for (const [n, q] of rang) { personnes.set(n, q); if (q === id) siens.push(n); const p = index.get(q); if (p?.pere) suite.push([2 * n, p.pere[0]]); if (p?.mere) suite.push([2 * n + 1, p.mere[0]]); }
      rang = suite;
    }
    if (!siens.length) return null;
    const [n, ...autres] = siens, chemin = []; for (let k = Math.floor(n / 2); k >= 1; k = Math.floor(k / 2)) chemin.push({ n: k, id: personnes.get(k) });
    const autre = n % 2 ? n - 1 : n + 1;
    return { n, g: chemin.length, autres, chemin, parents: [2 * n, 2 * n + 1].map((k) => personnes.get(k) ?? null), conjoint: n > 1 ? { n: autre, id: personnes.get(autre) ?? null } : null, cote: chemin.length > 1 ? (chemin.at(-2).n === 2 ? 'paternel' : 'maternel') : null };
  };
  /** « Arrière-grand-père de l’utilisateur », « Ancêtre de l’utilisateur à la 8e génération ». */
  window.GEN.parente = ({ n, g }, prenom) => {
    const qui = prenom ? ` ${de(prenom)}` : ''; if (!g) return 'Personne de départ de l’arbre'; if (g > 4) return `Ancêtre${qui} à la ${g}e génération`;
    const mot = n % 2 ? 'mère' : 'père', t = g === 1 ? mot : `${'arrière-'.repeat(g - 2)}grand-${mot}`; return `${t.charAt(0).toUpperCase()}${t.slice(1)}${qui}`;
  };

  window.GEN.rubriques.fil = ({ I, index, p, x, fil, nomCourt }) => {
    if (!fil) return h('p', { class: 'discret' }, 'Hors de la lignée directe : cette personne n’a pas de place dans l’éventail.');
    /** bref : la case étroite de la personne de départ, son prénom seul. */
    const noeud = (id, manque, bref) => {
      const q = index.get(id); if (!q || q.masque) return h('span', { class: 'noeud inconnu' }, q ? 'Non publié' : manque);
      const contenu = bref && q.p ? h('span', {}, q.p.split(/\s+/)[0]) : [h('span', {}, nomCourt(id)), h('small', {}, window.GEN.annees(q))];
      return id === p.id ? h('span', { class: 'noeud courant', 'aria-current': 'true' }, contenu) : h('a', { class: 'noeud', href: `#/personne/${id}`, title: window.GEN.nom(q) }, contenu);
    };
    const etape = (n, racine) => h('div', { class: `fil-etape${racine ? ' racine' : ''}` }, n), l = fil.chemin, cache = fil.g > 4 ? l.slice(1, -2) : [];
    const deplie = cache.length ? h('ul', { class: 'fil-deplie', id: 'fil-deplie', hidden: true }, cache.map((c) => h('li', {}, noeud(c.id)))) : null, mot = h('small', {}, 'Déplier');
    const repli = cache.length ? h('button', { type: 'button', class: 'noeud repli', 'aria-expanded': 'false', 'aria-controls': 'fil-deplie', onclick: () => { deplie.hidden = !deplie.hidden; repli.setAttribute('aria-expanded', String(!deplie.hidden)); mot.textContent = deplie.hidden ? 'Déplier' : 'Replier'; } }, h('span', {}, `${cache.length} générations`), mot) : null;
    const suite = cache.length ? [etape(noeud(l[0].id)), etape(repli), etape(noeud(l.at(-2).id))] : l.slice(0, -1).map((c) => etape(noeud(c.id)));
    // La personne de départ n'a pas d'enfant dans le fil : son conjoint vient de sa fiche.
    const conjoint = fil.conjoint ? noeud(fil.conjoint.id, 'Conjoint à trouver') : x.unions.find((u) => u.id) ? noeud(x.unions.find((u) => u.id).id) : null;
    const depart = index.get(I.racine), prenom = depart.masque ? null : (depart.p ?? '').split(/\s+/)[0], details = [fil.cote && `côté ${fil.cote}`, `Sosa ${fil.n}`, fil.autres.length && `aussi Sosa ${fil.autres.join(', ')}`].filter(Boolean).join(', ');
    return h('section', { 'aria-label': 'Place dans l’arbre' }, h('h2', {}, window.GEN.parente(fil, prenom), ' ', h('small', {}, details)),
      h('div', { class: 'fil', tabindex: 0, role: 'region', 'aria-label': 'Fil des générations' }, h('div', { class: 'fil-bande' },
        h('div', { class: 'fil-parents' }, noeud(fil.parents[0], 'Père à trouver'), noeud(fil.parents[1], 'Mère à trouver')), h('div', { class: 'fil-accolade', 'aria-hidden': 'true' }),
        h('div', { class: 'fil-couple' }, noeud(p.id), conjoint), suite, l.length ? etape(noeud(l.at(-1).id, null, true), true) : null)), deplie);
  };
})();
