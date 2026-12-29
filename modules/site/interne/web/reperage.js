// Version locale seulement : actes déjà lus où la personne est peut-être citée, et autres voies quand une source manque (module reperage). Peut citer des vivants.
(() => {
  const { h, plat } = window.GEN, src = window.GEN_SOURCE, L = window.GEN.local;
  const bouton = (t, faire, classe) => h('button', { type: 'button', class: classe, onclick: faire }, t), pluriel = (n, un, des) => `${n} ${n > 1 ? des : un}`;
  const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const lien = (r) => h('a', { href: `#/acte/${r.acte}` }, `${window.GEN.libelleActe(r.type)}${r.date ? `, ${r.date}` : ''}`);
  const qui = (id, nom) => window.GEN.personne(id) ? h('a', { href: `#/personne/${id}` }, nom) : nom;

  function bloc(x, c) {
    const lui = { M: 'lui', F: 'elle' }[c.p.s] ?? 'cette personne', { propositions, ecartes, memeNom, reste } = x; if (!propositions.length && !ecartes.length && !reste.length) return null;
    const zone = h('section', { id: 'reperage', class: 'local reperage', tabindex: -1 }), message = h('p', { class: 'alerte', role: 'alert' });
    const faire = async (envoi, dit) => {
      zone.setAttribute('aria-busy', 'true'); for (const b of zone.querySelectorAll('button')) b.disabled = true;
      try { await envoi(); src.oublier(); L.perimer(); await window.GEN.relire(dit); document.querySelector('#reperage, #etat-civil')?.focus({ preventScroll: true }); }
      catch (e) { message.textContent = e.message; zone.removeAttribute('aria-busy'); for (const b of zone.querySelectorAll('button')) b.disabled = false; }
    };
    const geste = (r, g) => src.envoyer('reperage', { id: c.p.id, geste: g, mention: r.mention });
    const carte = (r) => h('li', { class: r.force }, h('span', { class: `force ${r.force}` }, r.force === 'forte' ? 'Forte' : 'Moyenne'), h('div', {},
      h('h3', {}, lien(r), h('small', {}, `acte A${r.acte}`)),
      h('p', {}, 'L’acte nomme ', h('b', {}, r.nom), [r.age && (/^\d+$/.test(r.age) ? `${r.age} ans` : r.age), r.metier, r.role && plat(r.role)].filter(Boolean).map((t) => `, ${t}`), '.'),
      r.raisons.length ? h('p', { class: 'concorde' }, `${majuscule(r.raisons.join(' ; '))}.`) : null,
      r.aussi.length ? h('p', { class: 'discret' }, 'Peut aussi être ', r.aussi.map((y, i) => [i ? ', ' : '', qui(y.id, y.nom)]), '.') : null,
      r.transcrit ? null : h('p', { class: 'discret' }, 'Pas encore transcrit en entier : Claude doit le finir avant que tu le valides.'),
      h('div', { class: 'actions' }, bouton(`C’est ${lui}`, () => faire(() => src.envoyer('correction', { id: r.acte, geste: 'affectation', mention: r.mention, individu: c.p.id }), 'Acte rattaché. Ce qu’il dit est à reprendre dans « À résoudre ».'), r.transcrit && r.force === 'forte' ? 'principal' : null), bouton(`Ce n’est pas ${lui}`, () => faire(() => geste(r, 'ecarter'), 'Écarté : cette proposition ne reviendra pas.')))));
    const prets = propositions.filter((r) => r.transcrit), nus = propositions.filter((r) => !r.transcrit);
    /** Trois registres perdus se disent une fois ; un acte se nomme toujours. */
    const echecs = (y) => y.echecs.filter((e, k) => e.acte || y.echecs.findIndex((z) => !z.acte && z.issue === e.issue) === k).map((e, k) => [k ? ' ; ' : '', e.acte ? [h('a', { href: `#/acte/${e.acte}` }, `acte A${e.acte}`), `, ${e.issue}`] : e.issue]);
    const voie = (y) => h('li', {}, h('p', {}, h('b', {}, `${majuscule(y.dit)} : `), echecs(y), '.'),
      y.tenter.length ? h('p', { class: 'discret' }, 'Reste à essayer : ', y.tenter.slice(0, 3).map((t, i) => [i ? ' ; ' : '', h('b', {}, t.dit), ` (${t.pourquoi})`]), '.') : h('p', { class: 'discret' }, 'Tout a été essayé.'));
    const liste = (l) => h('ul', { class: 'pistes' }, l.map(carte));
    zone.append(...[h('h2', {}, 'Retrouver dans les actes'), message,
      prets.length ? [h('h3', { class: 'intertitre' }, `Peut-être ${lui}, dans ${pluriel(prets.length, 'acte déjà lu', 'actes déjà lus')}`), liste(prets)] : null,
      nus.length ? h('details', {}, h('summary', {}, `${prets.length ? pluriel(nus.length, 'autre acte', 'autres actes') : pluriel(nus.length, 'acte', 'actes')}, pas encore ${nus.length > 1 ? 'transcrits' : 'transcrit'} en entier`), liste(nus)) : null,
      reste.length ? [h('h3', { class: 'intertitre' }, 'Quand une source manque'), h('ul', { class: 'voies' }, reste.map(voie))] : null,
      ecartes.length ? h('details', {}, h('summary', {}, pluriel(ecartes.length, 'proposition écartée', 'propositions écartées')), h('ul', { class: 'voies' }, ecartes.map((r) => h('li', {}, lien(r), ` : ${r.nom} `, bouton('Remettre', () => faire(() => geste(r, 'retablir'), 'Remis dans les propositions.')))))) : null,
      memeNom ? h('p', { class: 'discret' }, `${pluriel(memeNom, 'autre mention porte', 'autres mentions portent')} le même nom, sans rien d’autre qui concorde.`) : null].flat(3).filter(Boolean));
    return zone;
  }
  /** Sur la page d'un acte : les noms écrits dans son texte et absents de sa liste. ajouter(o) : ouvre le formulaire, déjà rempli. */
  L.oublis = async (n) => {
    const l = await src.oublis(n).catch(() => []); if (!l.length) return () => null; const vifs = l.filter((o) => !o.ecarte), clos = l.filter((o) => o.ecarte);
    return ({ ajouter }) => {
      const message = h('p', { class: 'alerte', role: 'alert' }), zone = h('section', { id: 'oublis', class: 'local reperage', tabindex: -1 });
      const envoyer = (o, geste, dit) => async (e) => { e.target.disabled = true; try { await src.envoyer('oubli', { id: n, geste, nom: o.nom }); src.oublier(); L.perimer(); await window.GEN.relire(dit); } catch (x) { message.textContent = x.message; e.target.disabled = false; } };
      zone.append(...[vifs.length ? h('h2', {}, vifs.length > 1 ? `${vifs.length} personnes peut-être oubliées` : 'Une personne peut-être oubliée') : null, vifs.length ? h('p', { class: 'discret' }, 'Le texte les nomme, la liste des personnes ne les a pas.') : null, message,
        vifs.length ? h('ul', { class: 'voies' }, vifs.map((o) => h('li', {}, h('p', {}, h('b', {}, o.nom)), h('p', {}, h('q', {}, o.passage)), h('div', { class: 'actions' }, bouton('Ajouter à l’acte', () => ajouter(o), 'principal'), bouton('Pas un oubli', envoyer(o, 'ecarter', 'Écarté : ce nom ne sera plus signalé.')))))) : null,
        clos.length ? h('details', {}, h('summary', {}, pluriel(clos.length, 'nom écarté', 'noms écartés')), h('ul', { class: 'voies' }, clos.map((o) => h('li', {}, `${o.nom} `, bouton('Remettre', envoyer(o, 'retablir', 'Remis à regarder.')))))) : null].filter(Boolean));
      return zone;
    };
  };
  /** Un échec cache le bloc, sans empêcher la fiche de s'ouvrir. */
  L.reperage = async (id) => { const x = await src.reperage(id).catch(() => null); return x && { bloc: (c) => bloc(x, c) }; };
})();
