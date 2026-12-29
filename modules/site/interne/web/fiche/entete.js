// Rubrique 1 : le nom, où en sont ses actes (version locale), puis sa vie en trois dates.
(() => {
  const { h, STATUT, AN } = window.GEN;
  /** Âge entre deux faits : exact si les dates ne laissent qu'une réponse, « vers » à trois ans près, sinon rien. */
  const age = (ne, f) => {
    if ([ne?.min, ne?.max, f?.min, f?.max].some((x) => x == null)) return null; const bas = Math.floor((f.min - ne.max) / AN), haut = Math.floor((f.max - ne.min) / AN);
    return haut < 0 || haut - bas > 3 ? null : bas !== haut ? `vers ${Math.round((bas + haut) / 2)} ans` : bas < 1 ? 'à moins d’un an' : `à ${bas} an${bas > 1 ? 's' : ''}`;
  };
  window.GEN.age = age;

  window.GEN.rubriques.entete = ({ p, x, vers, fil, suivi, local, nomCourt }) => {
    const fait = (...l) => l.map((t) => x.faits.find((f) => f.type === t && (f.date || f.lieu))).find(Boolean), ne = fait('Naissance', 'Baptême'), mort = fait('Décès', 'Inhumation');
    const etape = (t, f, a, ...reste) => h('div', {}, h('dt', {}, [t, a].filter(Boolean).join(', ')), h('dd', {}, f?.date ? h('strong', {}, f.date) : h('strong', { class: 'discret' }, 'Date inconnue'), [f?.lieu, ...reste].filter(Boolean).map((r, i) => [i ? ', ' : '', r])));
    const noces = x.unions.flatMap((u) => { const m = u.faits.filter((f) => f.type === 'Mariage'); return (m.length ? m : [null]).map((f) => etape(f ? 'Mariage' : 'En couple', f, age(ne, f), h('span', {}, 'avec ', u.id ? vers(u.id, u.nom) : u.nom))); });
    const [nom, prenoms] = x.etatCivil, candidat = ['en_cours', 'sans_acte'].includes(x.statut), enfant = fil?.chemin[0];
    return h('section', { class: 'identite', 'aria-label': 'Identité' },
      h('div', { class: 'nom' }, h('h1', {}, [prenoms, nom].filter(Boolean).join(' ') || 'Nom inconnu'), suivi?.zone),
      p.ne ? h('p', { class: 'discret' }, `${{ M: 'Né', F: 'Née' }[p.s] ?? 'Né(e)'} sous le nom de `, h('b', {}, p.ne)) : null,
      candidat || (!local && x.statut !== 'valide') ? h('p', { class: 'supposee' }, h('span', { class: `pastille ${candidat ? 'candidat' : x.statut}` }, STATUT[x.statut]), candidat && enfant ? [' ', fil.n % 2 ? 'Mère' : 'Père', ' possible ', window.GEN.de(nomCourt(enfant.id))] : null) : null,
      !local && x.signale ? h('p', { class: 'alerte' }, `Signalé : ${x.signale}`) : null,
      h('dl', { class: 'resume' }, etape(ne?.type ?? 'Naissance', ne), noces, p.v[2] == null && !mort ? null : etape(mort?.type ?? 'Décès', mort, age(ne, mort))));
  };
})();
