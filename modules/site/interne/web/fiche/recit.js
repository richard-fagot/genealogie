// Rubrique 8 : son récit. Pas encore écrit : la rubrique et son lien disparaissent.
(() => {
  const { h, paragraphes } = window.GEN;
  window.GEN.rubriques.recit = ({ x }) => !x.recit ? null : h('section', { id: 'recit', class: 'recit', tabindex: -1 }, h('h2', {}, 'Son récit'), h('div', { class: 'lecture' }, x.recit.split(/\n{2,}/).map((b) => /^#+\s/.test(b) ? [h('h3', {}, b.split('\n')[0].replace(/^#+\s*/, '')), paragraphes(b.split('\n').slice(1).join('\n'))] : paragraphes(b))));
})();
