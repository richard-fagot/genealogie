// Version locale seulement : ce que l’utilisateur seul peut faire, hors validations (module actions).
(() => {
  const { h, paragraphes } = window.GEN, src = window.GEN_SOURCE, local = window.GEN.local;
  const GENRE = { deposer: 'Déposer un document', demander: 'Demander un acte', repondre: 'Répondre à une question', entretenir: 'Entretenir le projet' };
  const ISSUE = { fait: ['C’est fait', 'ok'], impossible: ['Impossible', 'neutre'] };
  const web = (l, t) => h('a', { href: l, target: '_blank', rel: 'noopener noreferrer' }, t);
  let liste = [];
  const compter = () => { const c = document.querySelector('#taches'); if (c) c.textContent = liste.filter((x) => x.etat === 'a_faire').length || ''; };

  function tache(x, redessiner) {
    const question = x.genre === 'repondre', message = h('p', { class: 'alerte message', role: 'alert' }), manquent = x.actes.filter((y) => y.manque).length;
    const envoyer = async (o) => {
      for (const b of li.querySelectorAll('button')) b.disabled = true;
      try { liste = await src.envoyer('action', { id: x.id, ...o }); compter(); redessiner(x.id); } catch (e) { message.textContent = e.message; for (const b of li.querySelectorAll('button')) b.disabled = false; }
    };
    const champ = h('textarea', { id: `reponse-${x.id}`, rows: 2, maxlength: 4000, placeholder: question ? 'Ta réponse' : 'Une précision ? (facultatif)' });
    const li = h('li', { class: `tache ${x.etat}`, id: `tache-${x.id}`, tabindex: -1 }, h('h3', {}, x.titre), paragraphes(x.detail),
      x.actes.length ? h('ul', { class: 'attendus' }, x.actes.map((y) => h('li', {}, h('a', { href: `#/acte/${y.id}` }, `A${y.id}, ${window.GEN.duMur(y.id) ? [local.titre(y.id), window.GEN.duMur(y.id).date].filter(Boolean).join(', ') : y.titre}`), ' ', x.genre === 'deposer' ? local.etiquette(y.manque ? ['Image attendue', 'attention'] : ['Image reçue', 'ok']) : null, y.lien ? [' ', web(y.lien, 'Ouvrir sur le site d’archives')] : null))) : null,
      x.genre === 'deposer' && x.actes.length > 1 ? h('p', { class: 'doux' }, `${x.actes.length - manquent} image(s) reçue(s) sur ${x.actes.length}.`) : null, x.lien ? h('p', {}, web(x.lien, 'Ouvrir la page utile')) : null,
      x.etat === 'a_faire' ? h('form', { onsubmit: (e) => { e.preventDefault(); envoyer({ issue: 'fait', reponse: champ.value }); } }, question ? [h('label', { for: `reponse-${x.id}` }, 'Ta réponse'), champ] : null,
        h('div', { class: 'actions' }, h('button', { class: 'principal' }, question ? 'Envoyer la réponse' : 'C’est fait'), h('button', { type: 'button', onclick: () => envoyer({ issue: 'impossible', reponse: champ.value }) }, question ? 'Je ne sais pas' : 'Je ne peux pas')), question ? null : h('details', {}, h('summary', {}, 'Ajouter une précision'), h('label', { class: 'saut', for: `reponse-${x.id}` }, 'Précision pour Claude'), champ))
      : x.etat === 'signalee' ? [h('p', {}, local.etiquette(question ? [x.issue === 'fait' ? 'Ta réponse' : 'Je ne sais pas', ISSUE[x.issue][1]] : ISSUE[x.issue]), x.reponse ? ` ${x.reponse}` : ''), h('p', { class: 'doux' }, 'Claude s’en occupera à la prochaine séance, ou dès que tu le lui demandes.'), h('div', { class: 'actions' }, h('button', { type: 'button', onclick: () => envoyer({ reprendre: true }) }, 'Annuler ma réponse'))]
      : [x.reponse ? h('p', {}, x.reponse) : null, h('p', { class: 'doux' }, x.motif)], message);
    return li;
  }
  /** @returns {Promise<Node[]>} */
  local.aFaire = async () => {
    liste = await src.aFaire(); compter(); const zone = h('div', { class: 'a-faire' });
    const dessiner = (vers) => {
      const de = (e) => liste.filter((x) => x.etat === e), bloc = (l) => h('ul', { class: 'taches' }, l.map((x) => tache(x, dessiner))), reste = de('a_faire'), dites = de('signalee'), closes = de('close');
      zone.replaceChildren(h('div', { class: 'ouverture' }, h('h1', {}, reste.length ? `${reste.length} chose${reste.length > 1 ? 's' : ''} à faire` : 'Rien à faire'), h('p', { class: 'sous-titre' }, 'Ce que toi seul peux faire, en dehors des validations.')),
        ...Object.entries(GENRE).flatMap(([g, t]) => { const l = reste.filter((x) => x.genre === g); return l.length ? [h('section', { class: 'bloc' }, h('h2', {}, t), bloc(l))] : []; }),
        ...(dites.length ? [h('section', { class: 'bloc' }, h('h2', {}, 'Transmis à Claude'), bloc(dites))] : []), ...(closes.length ? [h('details', { class: 'attente' }, h('summary', {}, `Terminé (${closes.length})`), bloc(closes))] : []));
      if (vers) document.getElementById(`tache-${vers}`)?.focus();
    };
    dessiner(); return [zone];
  };
})();
