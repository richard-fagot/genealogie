// Version locale seulement : ce qu'on a raconté à l’utilisateur sur une personne, noté sur sa fiche (module indices).
(() => {
  const { h, paragraphes } = window.GEN, src = window.GEN_SOURCE, local = window.GEN.local;
  const ISSUE = { confirme: 'Confirmé', dementi: 'Démenti', introuvable: 'Sans suite' };

  /** @returns {Promise<Node>} la liste et sa saisie ; tout s'enregistre sur place, sans recharger la fiche. */
  local.indices = async (personne) => {
    let liste = await src.indices(personne), efface = null; const zone = h('div', { class: 'temoignages' });
    const envoyer = async (o, message) => {
      for (const b of zone.querySelectorAll('button')) b.disabled = true;
      try { liste = await src.envoyer('indice', { id: personne, ...o }); return true; } catch (e) { message.textContent = e.message; for (const b of zone.querySelectorAll('button')) b.disabled = false; return false; }
    };
    const alerte = () => h('p', { class: 'alerte message', role: 'alert' });
    /** Saisie d'un nouvel indice, ou correction de x. Un échec laisse le texte en place. */
    const saisie = (x) => {
      const message = alerte(), texte = h('textarea', { id: 'indice-texte', rows: 3, maxlength: 4000, required: true, placeholder: 'Ex. : elle serait décédée en 1926 à…' }), temoin = h('input', { id: 'indice-temoin', maxlength: 200, autocomplete: 'off' }); texte.value = x?.texte ?? ''; temoin.value = x?.temoin ?? '';
      return h('form', { class: 'saisie', onsubmit: async (e) => { e.preventDefault(); if (await envoyer({ indice: x?.id, texte: texte.value, temoin: temoin.value }, message)) { efface = null; peindre(); zone.querySelector('.ajouter')?.focus(); } } },
        h('label', { for: 'indice-texte' }, 'Ce qu’on t’a dit'), texte, h('label', { for: 'indice-temoin' }, 'De qui le tiens-tu ? (facultatif)'), temoin,
        h('div', { class: 'actions' }, h('button', { class: 'principal' }, 'Enregistrer'), h('button', { type: 'button', onclick: () => { peindre(); zone.querySelector('.ajouter')?.focus(); } }, 'Annuler')), message);
    };
    const ligne = (x) => {
      const message = alerte();
      return h('li', {}, paragraphes(x.texte), h('p', { class: 'discret' }, [x.temoin, local.jour(x.cree)].filter(Boolean).join(', ')),
        x.suite ? h('div', {}, h('p', {}, h('b', {}, ISSUE[x.issue] ?? 'À chercher'), ' : ', x.suite), x.actes.length ? h('p', {}, x.actes.map((n, i) => [i ? ', ' : '', h('a', { href: `#/acte/${n}` }, `Acte A${n}`)])) : null) : h('p', {}, h('b', {}, ISSUE[x.issue] ?? 'À chercher')),
        h('p', { class: 'actions' }, h('button', { type: 'button', class: 'lien', onclick: () => peindre(x) }, 'Modifier'), h('button', { type: 'button', class: 'lien', onclick: async () => { if (await envoyer({ indice: x.id, efface: true }, message)) { efface = x; peindre(); zone.querySelector('.remettre')?.focus(); } } }, 'Effacer')), message);
    };
    /** @param {object|true} [ouvert] l'indice à corriger, ou true pour en ajouter un */
    const peindre = (ouvert) => {
      const message = alerte();
      zone.replaceChildren(...[liste.length ? h('ul', { class: 'indices' }, liste.map((x) => ouvert?.id === x.id ? h('li', {}, saisie(x)) : ligne(x))) : h('p', { class: 'discret' }, 'Aucun témoignage noté'),
        efface ? h('p', { class: 'actions', role: 'status' }, 'Indice effacé. ', h('button', { type: 'button', class: 'remettre', onclick: async () => { if (await envoyer({ indice: efface.id, efface: false }, message)) { efface = null; peindre(); zone.querySelector('.ajouter')?.focus(); } } }, 'Le remettre')) : null, message,
        ouvert === true ? saisie() : ouvert ? null : h('p', { class: 'actions' }, h('button', { type: 'button', class: 'ajouter', onclick: () => peindre(true) }, 'Ajouter un indice'))].filter(Boolean));
      if (ouvert) zone.querySelector('textarea').focus();
    };
    peindre(); return zone;
  };
})();
