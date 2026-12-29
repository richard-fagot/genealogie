// Version locale seulement : les dossiers de recherche, annoncés sur la fiche et lisibles en entier.
(() => {
  const { h } = window.GEN, src = window.GEN_SOURCE, local = window.GEN.local;
  const STATUT = { a_faire: ['À faire', 'attention'], en_cours: ['En cours', 'info'], trouve: ['Trouvé', 'ok'], non_trouve: ['Non trouvé', 'neutre'], bloque: ['Bloqué', 'alerte'] };
  const etat = (x) => local.etiquette(STATUT[x.statut] ?? [x.statut ?? 'En cours', 'neutre']);
  // Code, gras, lien, numéro d'acte. Tout le reste est du texte ; une adresse n'est suivie que si elle commence par http.
  const MOTIF = /`([^`]+)`|\*\*(.+?)\*\*|\[([^\]]+)\]\((https?:\/\/(?:[^()\s]|\([^()\s]*\))+)\)|\bA(\d{1,5})\b/g;
  const phrase = (t) => {
    const l = []; let i = 0;
    for (const m of t.matchAll(MOTIF)) {
      l.push(t.slice(i, m.index), m[1] ? h('code', {}, m[1]) : m[2] ? h('strong', {}, phrase(m[2])) : m[3] ? h('a', { href: m[4], target: '_blank', rel: 'noreferrer' }, m[3]) : h('a', { href: `#/acte/${m[5]}` }, `A${m[5]}`)); i = m.index + m[0].length;
    }
    return [...l, t.slice(i)];
  };
  const cases = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  const tableau = (l) => h('div', { class: 'defile', tabindex: 0, role: 'region', 'aria-label': 'Tableau' }, h('table', {}, cases(l[0]).some(Boolean) ? h('thead', {}, h('tr', {}, cases(l[0]).map((c) => h('th', { scope: 'col' }, phrase(c))))) : null, h('tbody', {}, l.slice(2).map((r) => h('tr', {}, cases(r).map((c) => h('td', {}, phrase(c))))))));
  /** Le texte d'un dossier : titres, listes, tableaux, citations, images. */
  function rendre(texte) {
    const sortie = [], genre = (l) => !l.trim() ? null : /^#{2,4} /.test(l) ? 'titre' : /^\s*[-*] /.test(l) ? 'liste' : l.startsWith('|') ? 'tableau' : l.startsWith('>') ? 'citation' : /^!\[.*\]\([\w.-]+\)$/.test(l) ? 'image' : 'texte';
    const blocs = []; for (const l of texte.split('\n')) { const g = genre(l), d = blocs.at(-1); if (d?.g === g && !['titre', 'image'].includes(g)) d.l.push(l); else if (d?.g === 'liste' && /^\s+\S/.test(l)) d.l[d.l.length - 1] += ` ${l.trim()}`; else blocs.push({ g, l: [l] }); }
    for (const { g, l } of blocs) {
      if (g === 'titre') sortie.push(h(l[0].startsWith('## ') ? 'h2' : 'h3', {}, phrase(l[0].replace(/^#+ /, ''))));
      else if (g === 'liste') sortie.push(h('ul', {}, l.map((x) => h('li', {}, phrase(x.replace(/^\s*[-*] /, ''))))));
      else if (g === 'tableau') sortie.push(tableau(l));
      else if (g === 'citation') sortie.push(h('blockquote', {}, l.map((x) => h('p', {}, phrase(x.replace(/^> ?/, ''))))));
      else if (g === 'image') { const [, alt, nom] = l[0].match(/^!\[(.*)\]\((.+)\)$/); sortie.push(h('img', { src: `dossier-image/${nom}`, alt })); }
      else if (g === 'texte') sortie.push(h('p', {}, l.flatMap((x, i) => [i ? h('br') : null, ...phrase(x)])));
    }
    return sortie;
  }
  /** Sur la fiche : les dossiers où la personne est nommée, avec leur état. */
  local.dossiers = async (personne) => { const l = await src.dossiers(personne); return l.length ? l.map((x) => h('p', { class: 'petit' }, h('a', { href: `#/dossier/${x.id}` }, x.titre), `, ${(STATUT[x.statut]?.[0] ?? 'En cours').toLowerCase()}`)) : h('p', { class: 'discret' }, 'Aucun dossier ne cite cette personne'); };
  /** La page d'un dossier. */
  local.dossier = async (id) => {
    const x = await src.dossier(id);
    return [h('div', { class: 'ouverture' }, h('h1', {}, x.titre), h('p', { class: 'sous-titre' }, `Dossier ${x.id} `, etat(x)), x.personnes.length ? h('p', {}, 'Personnes : ', x.personnes.map((p, i) => [i ? ', ' : '', h('a', { href: `#/personne/${p.id}` }, p.nom)])) : null), h('article', { class: 'dossier' }, rendre(x.texte))];
  };
})();
