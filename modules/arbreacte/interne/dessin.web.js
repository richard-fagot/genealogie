// Dessine l'arbre d'un acte dans la largeur donnée. Ni lien vers une fiche, ni bouton, ni légende : ce que dit l'acte, rien d'autre.
(() => {
  const { h } = window.GEN;
  /** @param {object|null} arbre voir arbreActe (contrat) @param {string} [titre] balise du titre ; sans elle, pas de titre @returns {HTMLElement|null} */
  window.GEN.arbreActe = (arbre, titre) => {
    if (!arbre) return null;
    const corps = arbre.personnes.length ? dessiner(arbre) : null;
    return h('section', { class: 'parente', 'aria-label': 'Personnes citées dans l’acte' }, titre ? h(titre, {}, 'Personnes citées dans l’acte') : null, corps,
      arbre.groupes.length ? h('dl', { class: 'hors-arbre' }, arbre.groupes.map((g) => h('div', {}, h('dt', {}, g.titre), g.personnes.map((p) => h('dd', {}, p))))) : null);
  };
  function dessiner(arbre) {
    const cases = new Map(arbre.personnes.map((p) => [p.id, h('div', { class: `cite ${p.sujet ? 'sujet' : ''} ${p.nom ? '' : 'inconnu'}` }, p.nom ?? 'Nom non cité', p.detail ? h('small', {}, p.detail) : null)]));
    const zone = h('div', { class: 'arbre-acte' }), cadre = h('div', { class: 'arbre-cadre', role: 'group', 'aria-label': 'Liens de parenté dits par l’acte' }, zone);
    let centre = false;
    const placer = () => {
      for (const c of cases.values()) c.style.height = 'auto';
      if (!zone.contains(cases.values().next().value)) zone.replaceChildren(...cases.values());
      const r = window.GEN.placerActe(arbre, (ids) => Math.max(...ids.map((id) => cases.get(id).offsetHeight)));
      zone.style.width = `${r.largeur}px`; zone.style.height = `${r.hauteur}px`;
      for (const { id, x, y, h: H } of r.cases) Object.assign(cases.get(id).style, { left: `${x}px`, top: `${y}px`, height: `${H}px` });
      zone.replaceChildren(...r.traits.map((t) => h('span', { class: `trait ${t.sens} ${t.deduit ? 'deduit' : ''}`, style: `left:${t.x}px;top:${t.y}px;${t.sens === 'h' ? 'width' : 'height'}:${t.l}px` })), ...cases.values());
      // Trop large : on ouvre sur les personnes principales, sans reprendre la main ensuite.
      if (!centre && cadre.clientWidth) { centre = true; const l = r.cases.filter((c) => arbre.racines.includes(c.id)).map((c) => c.x + 69); cadre.scrollLeft = (Math.min(...l) + Math.max(...l) - cadre.clientWidth) / 2; }
      // Un cadre qui défile doit pouvoir défiler au clavier.
      if (cadre.clientWidth && r.largeur > cadre.clientWidth) cadre.tabIndex = 0; else cadre.removeAttribute('tabindex');
    };
    // Les noms ne se mesurent qu'une fois dans la page ; un changement de largeur ou de police les remesure.
    let large = -1; new ResizeObserver(() => { if (cadre.clientWidth !== large) { large = cadre.clientWidth; placer(); } }).observe(cadre); placer(); document.fonts?.ready.then(() => { if (cadre.isConnected) placer(); });
    // Le dessin ne dit rien à un lecteur d'écran : une phrase par lien.
    const nom = (id) => arbre.personnes.find((p) => p.id === id).nom ?? 'une personne non nommée', MOT = { parent: 'père ou mère de', conjoint: 'conjoint de', fratrie: 'frère ou sœur de' }, SEXE = { pere: 'père de', mere: 'mère de' };
    return [cadre, h('ul', { class: 'saut' }, arbre.liens.map((l) => h('li', {}, `${nom(l.de)}, ${SEXE[l.role] ?? MOT[l.type]} ${nom(l.vers)}${l.deduit ? ' (déduit)' : ''}.`)))];
  }
})();
