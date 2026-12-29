// Rubrique 6 : ses signatures. Accepter ou écarter une attribution n'existe que dans la version locale.
(() => {
  const { h, attribution } = window.GEN;
  /** Une signature : image, lecture, à qui et pourquoi. */
  window.GEN.signature = async (s, ...origine) => h('li', { class: 'signature' }, h('img', { src: await window.GEN_SOURCE.image(s.image), alt: `Signature « ${s.lu ?? 'illisible'} »`, loading: 'lazy' }),
    h('div', {}, h('p', {}, h('b', {}, `« ${s.lu ?? 'illisible'} »`)), h('p', { class: 'discret' }, s.statut === 'valide' ? 'Attribution acceptée' : attribution(s.confiance), s.role ? `, ${s.role}` : ''), origine.length ? h('p', {}, origine) : null, s.raison ? h('p', { class: 'discret' }, s.raison) : null, window.GEN.local ? window.GEN.local.signature(s) : null));

  window.GEN.rubriques.signatures = async ({ x, lien }) => {
    const l = await Promise.all((x.signatures ?? []).map((s) => window.GEN.signature(s, lien(s.acte), s.date ? `, ${s.date}` : '')));
    return h('section', { id: 'signatures', tabindex: -1 }, h('h2', {}, l.length > 1 ? 'Ses signatures' : 'Sa signature'), l.length ? h('ul', { class: 'signatures' }, l) : x.neSigne ? h('p', {}, 'Ne sait pas signer : ', lien(x.neSigne)) : h('p', { class: 'discret' }, 'Aucune signature relevée'));
  };
})();
