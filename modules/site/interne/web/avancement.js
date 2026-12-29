// Version locale seulement : où en est une personne, un carré par acte (module avancement), et les « introuvables » que l’utilisateur confirme.
(() => {
  const { h, paragraphes } = window.GEN, src = window.GEN_SOURCE, local = window.GEN.local; let personnes = {}, propositions = [], recu = null;
  const ISSUE = { trouve: ['Trouvé', 'ok'], absent: ['Absent', 'neutre'], lacune: ['Lacune', 'alerte'], incomplet: ['Incomplet', 'attention'] };
  const pluriel = (n, t) => `${n} ${t}${n > 1 ? 's' : ''}`;
  const alerte = () => h('p', { class: 'alerte message', role: 'alert' });
  const periode = (r) => r.debut && (r.fin && r.fin !== r.debut ? `${r.debut}-${r.fin}` : `${r.debut}`);

  /** Relit l'état de chacun, pour l'éventail et la page « À valider ». @returns {Promise<boolean>} vrai si quelque chose a changé */
  local.suivre = async () => { const x = await src.avancement(), t = JSON.stringify(x), change = t !== recu; recu = t; ({ personnes, propositions } = x); return change; };
  /** Fiche ou acte ouvert : sa pastille rouge s'en va. Un échec est sans gravité, elle reste. */
  local.voir = (x) => { src.envoyer('vu', x).catch(() => {}); };
  local.suivi = () => personnes; local.propositions = () => propositions;

  const ETAT = { vert: 'valide', orange: 'a-valider', barre: 'introuvable', vide: 'a-trouver' };
  /**
   * L'avancement d'une personne : ses deux matrices (`zone`), et de quoi compléter la liste de ses documents. null pour une fratrie, qui n'est pas suivie.
   * @returns {Promise<object|null>}
   */
  local.avancement = async (personne) => {
    let x = await src.avancement(personne), fiche = null; if (!x) return null;
    const dossiers = await src.dossiers(personne).catch(() => []), zone = h('div', { class: 'matrices', role: 'group', 'aria-label': 'Avancement des actes' }), carres = () => [...x.classiques, ...x.approfondis];
    /** Un seul mariage : inutile de dire avec qui. */
    const nom = (c) => `${c.nom}${c.avec && !c.ajoute && x.classiques.some((d) => d.avec && d.avec.id !== c.avec.id) ? ` avec ${fiche?.nomCourt(c.avec.id) ?? c.avec.nom}` : ''}`, mot = (c) => ({ introuvable: 'introuvable', sans_objet: 'sans objet', a_confirmer: 'à confirmer', attente: 'en attente' })[c.etat] ?? 'à trouver';
    /** L'acte qu'ouvre un carré : le premier à valider, sinon le premier. */
    const premier = (c) => c.actes.find((n) => !c.valides.includes(n)) ?? c.actes[0];
    /** Ce que dit un carré au survol et au clavier : « Baptême, 15 mars 1852 : à valider ». */
    const resume = (c) => c.actes.length ? `${[fiche && !c.colonne ? fiche.nommer(premier(c)) : nom(c), x.actes[premier(c)].date].filter(Boolean).join(', ')} : ${c.mots.replace(/^acte /, '')}${c.actes.length > 1 ? ` (${c.actes.length} actes)` : ''}` : `${nom(c)} : ${mot(c)}${c.couleur === 'barre' ? `. ${c.dite?.motif ?? c.calcule}` : ''}`;
    const carre = (c) => c ? h('button', { type: 'button', class: 'carre', 'data-etat': ETAT[c.couleur], 'aria-label': resume(c), onclick: () => fiche?.ouvrir(c.actes.length ? premier(c) : c.cle, { aller: true }) }) : h('span', {});
    const peindre = () => {
      const colonnes = new Map(); for (const c of x.classiques) { const k = `${c.colonne}|${c.avec?.id ?? ''}|${c.ajoute ? c.nom : ''}`; colonnes.set(k, { ...colonnes.get(k), [c.ligne]: c }); }
      zone.replaceChildren(h('div', { class: 'matrice' }, [...colonnes.values()].flatMap((c) => [carre(c.public), carre(c.religieux)])), h('div', { class: 'matrice' }, x.approfondis.map(carre)));
    };
    /** À la place d'un acte qu'on n'a pas : pourquoi, ce qui a été cherché, et les gestes de l’utilisateur. */
    const panneau = (c, change) => {
      const message = alerte(), gestes = h('div', {}), recherches = c.recherches.map((n) => x.recherches[n]);
      const envoyer = async (o) => { for (const b of gestes.querySelectorAll('button,textarea')) b.disabled = true; message.textContent = ''; try { x = await src.envoyer('element', { id: personne, ...o }); peindre(); await change(); document.querySelector('.acte-ouvert button')?.focus({ preventScroll: true }); } catch (e) { message.textContent = e.message; for (const b of gestes.querySelectorAll('button,textarea')) b.disabled = false; } };
      const vise = { element: c.element, avec: c.avec?.id, libelle: c.ajoute ? c.nom : undefined }, bouton = (t, faire, classe) => h('button', { type: 'button', class: classe, onclick: faire }, t);
      const demander = (etat, titre) => {
        const texte = h('textarea', { id: 'motif-carre', rows: 2, maxlength: 1000, required: true, placeholder: etat === 'introuvable' ? 'Ex. : registre détruit en 1916' : 'Ex. : jamais mariés' }, etat === 'sans_objet' ? c.leve : null);
        gestes.replaceChildren(h('form', { class: 'saisie', onsubmit: (e) => { e.preventDefault(); envoyer({ ...vise, etat, motif: texte.value }); } }, h('label', { for: 'motif-carre' }, `${titre} : pourquoi ?`), texte, h('div', { class: 'actions' }, h('button', { class: 'principal' }, 'Enregistrer'), bouton('Fermer', () => { choix(); gestes.querySelector('button')?.focus(); })))); texte.focus();
      };
      const choix = () => gestes.replaceChildren(h('div', { class: 'actions' }, ...(c.dite && c.etat === 'a_confirmer' ? [bouton('Confirmer', () => envoyer({ confirmer: c.dite.id }), 'principal'), bouton('Refuser', () => envoyer({ retirer: c.dite.id }))]
        : c.couleur === 'barre' ? [bouton('Remettre à chercher', () => envoyer({ ...vise, etat: 'a_chercher' }))] : [bouton('Introuvable', () => demander('introuvable', 'Introuvable')), bouton('Sans objet', () => demander('sans_objet', 'Sans objet')), c.dite ? bouton('N’est plus en attente', () => envoyer({ retirer: c.dite.id })) : null].filter(Boolean))));
      choix();
      // Toujours possible, même barré : une règle ne sait pas tout, et un acte trouvé l'emporte.
      const depot = fiche?.depots?.zone(vise);
      return h('article', { class: 'acte manquant', tabindex: -1 }, h('div', {}, h('h3', {}, nom(c)), h('p', { class: 'petit discret' }, `${c.mots.charAt(0).toUpperCase()}${c.mots.slice(1)}`)), h('div', { class: 'acte-corps' }, depot ? h('figure', {}, depot) : null, h('div', { class: 'acte-textes' },
        c.ajoute ? h('p', {}, c.ajoute.motif) : null, c.dite ? h('p', {}, c.dite.motif, h('span', { class: 'discret' }, ` ${c.dite.auteur === 'Claude' ? (c.dite.etat === 'attente' ? 'Noté par Claude.' : c.dite.confirmee ? 'Proposé par Claude, confirmé.' : 'Proposé par Claude.') : 'Noté par toi.'}${c.dite.echeance ? ` Attendu : ${c.dite.echeance}.` : ''}`)) : null, c.calcule ? h('p', {}, c.calcule, h('span', { class: 'discret' }, ' Déduit par le programme.')) : null, c.leve ? h('p', { class: 'discret' }, `Remis à chercher par toi. Le programme disait : « ${c.leve} »`) : null, c.note ? h('p', { class: 'discret' }, c.note) : null,
        c.indices.length ? h('p', {}, h('b', {}, 'Indices, sans être l’acte : '), c.indices.map((n, i) => [i ? ', ' : '', fiche.lien(n)])) : null, gestes, message,
        recherches.length ? h('details', { open: recherches.length < 4 }, h('summary', {}, pluriel(recherches.length, 'recherche')), h('ul', { class: 'journal' }, recherches.map((r) => h('li', {}, local.etiquette(ISSUE[r.issue]), h('div', {}, h('p', {}, h('b', {}, [r.lieu, periode(r), r.ou].filter(Boolean).join(', '))), paragraphes(r.resultat), h('p', { class: 'discret' }, local.jour(r.faite))))))) : c.couleur === 'barre' ? null : h('p', { class: 'discret' }, 'Aucune recherche notée pour cet acte.'),
        dossiers.length ? h('p', {}, dossiers.length > 1 ? 'Dossiers : ' : 'Dossier : ', dossiers.map((d, i) => [i ? ', ' : '', h('a', { href: `#/dossier/${d.id}` }, d.titre)])) : null)));
    };
    peindre();
    return { zone, carres, panneau, mot, nom, etat: (c) => ETAT[c.couleur], element: (n) => carres().find((c) => c.actes.includes(+n))?.element ?? null, brancher: (c) => { fiche = c; peindre(); } };
  };

  /** Page « À valider », onglet « Introuvables » : ce que Claude propose de ne plus chercher. */
  local.pageIntrouvables = (onglets) => {
    const l = propositions, ligne = (d) => {
      const message = alerte(), gestes = h('div', { class: 'actions' });
      const envoyer = async (o, fait) => { for (const b of gestes.querySelectorAll('button')) b.disabled = true; try { await src.envoyer('element', { id: d.individu, ...o }); propositions = propositions.filter((y) => y.id !== d.id); gestes.replaceChildren(local.etiquette(fait), h('a', { href: `#/personne/${d.individu}` }, 'Changer d’avis sur sa fiche')); gestes.querySelector('a').focus(); } catch (e) { message.textContent = e.message; for (const b of gestes.querySelectorAll('button')) b.disabled = false; } };
      gestes.append(h('button', { type: 'button', class: 'principal', onclick: () => envoyer({ confirmer: d.id }, ['Confirmé', 'ok']) }, 'Confirmer'), h('button', { type: 'button', onclick: () => envoyer({ retirer: d.id }, ['Refusé', 'neutre']) }, 'Refuser'));
      return h('li', { class: window.GEN.branche(d.individu) }, h('div', {}, h('p', {}, h('a', { class: 'grand', href: `#/personne/${d.individu}` }, d.nom), ` : ${d.carre}`), h('p', {}, d.motif)), gestes, message);
    };
    return [h('div', { class: 'ouverture' }, h('h1', {}, l.length ? `${pluriel(l.length, 'acte')} introuvable${l.length > 1 ? 's' : ''} ?` : 'Aucun acte introuvable à confirmer'), h('p', { class: 'sous-titre' }, 'Claude propose de ne plus les chercher, car l’archive n’existe plus. Tu confirmes ou tu refuses.'), onglets), l.length ? h('ul', { class: 'introuvables' }, l.map(ligne)) : null].filter(Boolean);
  };
})();
