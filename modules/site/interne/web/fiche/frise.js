// Rubrique 9 : sa vie dans son époque. Le dessin vient du module frises ; ici, seulement ce qu'on y met.
(() => {
  const { h, AN } = window.GEN;
  const RITE = { Baptême: 'Naissance', Inhumation: 'Décès' }, HORS = ['Résidence', 'Témoignage', 'Nom de naissance', 'Autre nom'], SEULS = ['Naissance', 'Baptême', 'Mariage', 'Décès', 'Inhumation', 'Service militaire'];
  window.GEN.rubriques.frise = ({ p, x, F, ouvrirRoue, nomCourt }) => {
    const dates = [...x.faits, ...x.unions.flatMap((u) => u.faits)].filter((f) => f.min != null || f.max != null).map((f) => ({ ...f, min: f.min ?? f.max, max: f.max ?? f.min })); if (!dates.length) return null;
    const un = (t) => dates.find((f) => f.type === t), milieu = (f) => f && (f.min + f.max) / 2, ne = un('Naissance') ?? un('Baptême'), mort = un('Décès') ?? un('Inhumation'), prenom = (i) => nomCourt(i).split(' ')[0];
    const debut = milieu(ne) ?? Math.min(...dates.map((f) => f.min)), fin = milieu(mort) ?? Math.max(...dates.map((f) => f.max)), age = window.GEN.age(ne, mort);
    // La marge de droite laisse sa place à la dernière étiquette, sauf pour les vies très longues.
    const periode = { min: debut - 10 * AN, max: fin + Math.max(4 * AN, (fin - debut) * .09) };
    const faits = dates.filter((f) => !HORS.includes(f.type) && !(RITE[f.type] && un(RITE[f.type]))).map((f) => ({ min: f.min, max: f.periode ? f.min : f.max, approx: !f.periode && (f.approx || f.max - f.min > 400), titre: f.type === 'Métier' ? f.valeur ?? f.type : !f.valeur || SEULS.includes(f.type) ? f.type : `${f.type} : ${f.valeur}`, detail: [f.type, f.valeur, f.periode ?? f.date, f.lieu].filter(Boolean).join(', ') }));
    const enfants = x.enfants.filter((f) => f.id && (f.ne?.min != null || f.ne?.max != null) && window.GEN.personne(f.id)?.p).map((f) => { const min = f.ne.min ?? f.ne.max, max = f.ne.max ?? f.ne.min; return { min, max, approx: f.ne.approx || max - min > 400, titre: prenom(f.id), detail: `${f.nom}, ${f.ne.date}` }; });
    const lieux = dates.filter((f) => f.type === 'Résidence').map((f) => ({ min: f.min, max: f.max, titre: [f.lieu?.replace(/\s*\(.*\)$/, ''), f.valeur].filter(Boolean).join(', '), detail: [f.lieu, f.valeur, f.periode ?? f.date].filter(Boolean).join(', ') }));
    const pays = (l) => l.map((i) => F.find((f) => f.id === i)).filter(Boolean), regimes = pays(x.regimes).map((f) => f.regimes.map((r) => ({ min: r.min, max: r.max, titre: r.nom, detail: `${r.nom}, ${r.texte}` }))).filter((l) => l.some((r) => (r.max ?? Infinity) > periode.min && (r.min ?? -Infinity) < periode.max));
    // Un changement de régime est déjà dans sa barre.
    const annonce = (e) => e.max - e.min < 32 && regimes.flat().some((r) => r.min != null && r.min >= e.min - 1 && r.min <= e.max + 1), histoire = pays(x.frises).flatMap((f) => f.evenements).filter((e) => !annonce(e));
    const vie = { min: debut, max: fin, flou: !ne || !mort, titre: [prenom(p.id), age?.replace(/^à /, '')].filter(Boolean).join(', '), detail: mort ? null : 'Date de décès inconnue : la barre s’arrête à la dernière mention' };
    let tout = false; const cadre = h('div', { class: 'defile', tabindex: 0, role: 'region', 'aria-label': 'Frise de sa vie' }), plus = h('button', { type: 'button', class: 'lien', onclick: () => { tout = !tout; tracer(); } });
    const tracer = () => { cadre.replaceChildren(window.dessinerFrise({ periode, regimes, vie, faits, enfants, lieux, histoire: histoire.filter((e) => tout || e.importance === 3).map((e) => ({ ...e, titre: e.titre.split(' : ')[0], detail: `${e.texte} : ${e.titre}` })) })); plus.textContent = tout ? 'Événements majeurs seulement' : 'Tous les événements'; };
    tracer();
    return h('section', { id: 'epoque', tabindex: -1 }, h('div', { class: 'titre-ligne' }, h('h2', {}, 'Sa vie dans son époque'), h('p', { class: 'actions' }, plus, h('button', { type: 'button', class: 'lien', onclick: () => ouvrirRoue(p.id) }, 'Ses ancêtres'), p.f ? null : h('a', { href: `#/carte/${p.id}` }, 'Ses lieux sur la carte'))), cadre);
  };
})();
