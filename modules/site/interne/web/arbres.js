// Version locale seulement : passer d'un arbre à l'autre. L'arbre est dans l'adresse, donc chaque onglet garde le sien.
(() => {
  const { h } = window.GEN, noms = document.querySelector('meta[name=arbres]').content.split(' '), ici = location.pathname.split('/')[1];
  if (noms.length < 2) return;
  const montrer = (n) => (n.charAt(0).toUpperCase() + n.slice(1)).replace(/[-_]/g, ' ');
  window.GEN.arbre = montrer(ici);
  /** La même page dans l'autre arbre. Une personne ou un acte n'y est pas : retour à l'éventail. */
  const page = () => { const [, p, suite] = location.hash.split('/'); return p === 'valider' ? `#/${[p, suite].filter(Boolean).join('/')}` : ['actes', 'carte', 'frise', 'stats', 'a-faire', 'audit'].includes(p) ? `#/${p}` : '#/arbre'; };
  const choix = h('select', { id: 'arbre', onchange: () => location.assign(`/${choix.value}/${page()}`) }, noms.map((n) => h('option', { value: n, selected: n === ici }, montrer(n))));
  // Au retour en arrière, le navigateur remettrait l'arbre choisi au lieu de l'arbre affiché.
  addEventListener('pageshow', () => { choix.value = ici; });
  document.querySelector('#titre').after(h('div', { class: 'choix-arbre' }, h('label', { for: 'arbre' }, 'Arbre'), choix));
})();
