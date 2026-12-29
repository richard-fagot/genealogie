// Fiche d'un individu : l'ordre des rubriques et ce qu'elles partagent. Chacune a son fichier dans fiche/ ; celles de travail n'existent qu'en local.
(() => {
  const { h, libelleActe, allerA } = window.GEN, src = window.GEN_SOURCE, R = window.GEN.rubriques;

  /** @returns {Promise<Node[]>} surPlace : la fiche se redessine sans défiler ; info : message à montrer dans la décision */
  window.GEN.fiche = async ({ I, index, vers, id, cible, ouvrirRoue, surPlace, info }) => {
    const p = index.get(id) ?? index.get(I.alias?.[id]); if (!p || p.masque) return [h('div', { class: 'ouverture' }, h('h1', {}, 'Personne introuvable'), h('p', {}, 'Cette personne n’est pas dans ce site.'))];
    const local = window.GEN.local, [paquet, F, carnet, indices, dossiers, suivi, depots, entourage, report, , conseils, reperage] = await Promise.all([src.lire(`fiches/${p.b}`), src.lire('frises'), local?.lire(p.id), local?.indices(p.id), local?.dossiers(p.id), local?.avancement(p.id), local?.depots(p.id), local?.entourage(p.id), local?.report(p.id), local?.charger('file', 'actes'), local?.conseil.fiche(p.id), local?.reperage(p.id)]), x = paquet[p.id];
    local?.voir({ id: p.id });
    if (carnet && conseils) carnet.conseils = conseils;
    const prenom = (i) => window.GEN.personne(i)?.p?.split(/\s+/)[0], nomCourt = (i) => [prenom(i), window.GEN.personne(i)?.n].filter(Boolean).join(' ') || 'Nom inconnu', preuves = new Map(x.preuves.map((q) => [q.id, q]));
    /** Avant l'état civil, l'acte du curé est un baptême même noté « naissance » : son carré le sait. */
    const typeActe = (n) => { const t = window.GEN.duMur(n)?.type ?? '', e = suivi?.element(n); return libelleActe(e && { naissance: 'bapteme', mariage: 'mariage_religieux', deces: 'sepulture' }[t] === e ? e : t); };
    /** « Baptême », « Recensement 1881 », « Naissance de Louis » ; dans la liste, « Louis, naissance ». */
    const nommer = (n, ou) => {
      const m = window.GEN.duMur(n), q = preuves.get(String(n)), t = typeActe(n); if (!m) return `Acte A${n}`;
      const qui = q?.groupe === 'proche' ? q.de.map(prenom).filter(Boolean) : []; if (qui.length) return ou === 'liste' ? `${qui.join(' et ')}, ${t.toLowerCase()}` : `${t} ${window.GEN.de(qui.join(' et '))}`;
      return ou !== 'liste' && m.an && (m.g === 'habitation' || x.preuves.filter((y) => y.groupe !== 'proche' && window.GEN.duMur(y.id)?.type === m.type).length > 1) ? `${t} ${m.an}` : t;
    };
    const douteux = (n) => !!local?.actes().find((y) => y.id === +n)?.doutes.length, table = (q) => /^table/.test(window.GEN.duMur(q.id)?.type ?? ''), rang = (q) => (q.groupe === 'proche' ? 4 : 0) + (douteux(q.id) ? 2 : 0) + (table(q) ? 1 : 0);
    /** Vert dès que le bloc de cette personne est validé, même si le reste de l'acte attend. */
    const etat = (n) => preuves.get(String(n))?.valide ? 'valide' : window.GEN.etatActe(n);
    const c = {
      I, index, vers, p, x, F, local, report, conseils, carnet, suivi, depots, cible, ouvrirRoue, nomCourt, nommer, typeActe, etat, info, fil: window.GEN.situer(index, I.racine, p.id),
      /** Ses actes à valider : les siens d'abord, puis les douteux ; une table après l'acte lui-même. */
      aValider: x.preuves.filter((q) => etat(q.id) !== 'valide').sort((q, r) => rang(q) - rang(r)),
      /** Une source : validée d'abord, puis selon la confiance de Claude, les témoignages à la fin. */
      solidite: (s) => !s.acte ? 5 : etat(s.acte) === 'valide' ? 0 : { forte: 1, moyenne: 2, faible: 3 }[window.GEN.duMur(s.acte)?.confiance?.niveau] ?? 4,
      /** Lien vers un acte de la fiche. verif : ce que l’utilisateur a dit de cette donnée-là dans cet acte. */
      lien: (n, verif) => { const m = window.GEN.duMur(n); return h('a', { class: `source${verif === 'conteste' ? ' contestee' : ''}`, href: `#/personne/${p.id}/${n}`, 'data-etat': etat(n), title: [m?.date, `acte A${n}`, verif === 'conteste' && 'donnée contestée'].filter(Boolean).join(', '), onclick: (e) => { if (!preuves.has(String(n)) || e.metaKey || e.ctrlKey) return; e.preventDefault(); c.ouvrir(n, { aller: true }); } }, nommer(n)); },
    };
    suivi?.brancher(c);
    const documents = R.documents(c), corps = [
      h('div', { class: 'debut' }, R.entete(c), R.fil(c), local ? h('div', { class: 'local colonnes' }, local.barre(p.id, carnet, c), local.avis(carnet)) : null),
      R.etatCivil(c), conseils?.noeud, report?.bloc(c), reperage?.bloc(c), entourage?.pistes(c), local ? h('div', { class: 'local' }, h('section', { id: 'indices' }, h('h2', {}, 'Indices et témoignages'), indices), h('section', { id: 'dossiers' }, h('h2', {}, 'Dossiers de recherche'), dossiers)) : null,
      await R.signatures(c), documents, entourage?.bloc(c), !local && (x.doutes || x.contradictions) ? h('section', { id: 'doutes' }, h('h2', {}, 'Doutes'), window.GEN.paragraphes(x.contradictions), window.GEN.paragraphes(x.doutes)) : null,
      R.recit(c), R.frise(c), local ? h('section', { id: 'carnet', class: 'local', tabindex: -1 }, local.carnet(carnet)) : null, local?.blocAudit({ individu: p.id }).noeud].filter(Boolean);
    const la = (i) => corps.some((n) => n.id === i), sommaire = [['etat-civil', 'État civil'], ['a-resoudre', 'À résoudre'], ['conseils', 'Avis sur tes décisions'], ['reperage', 'Retrouver'], ['documents', 'Documents'], ['entourage', 'Entourage'], ['recit', 'Récit'], ['epoque', 'Époque'], ['carnet', 'Carnet'], ['audit', 'Audit']].filter(([i]) => la(i));
    if (cible && !surPlace) queueMicrotask(async () => { await c.pret; setTimeout(() => allerA('documents', true)); });
    return [h('nav', { class: 'navigation', 'aria-label': 'Dans la fiche' }, sommaire.map(([i, t]) => h('a', { href: `#/personne/${p.id}`, onclick: (e) => { e.preventDefault(); allerA(i); } }, t))), h('div', { class: 'fiche' }, corps)];
  };
})();
