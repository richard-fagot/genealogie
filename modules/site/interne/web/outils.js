// Outils communs de l'interface. Tout texte passe par des nœuds texte, jamais par du HTML.
(() => {
  const h = (t, a = {}, ...e) => {
    const n = document.createElement(t);
    for (const [k, v] of Object.entries(a ?? {})) if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (v === true) n.setAttribute(k, ''); else if (v != null && v !== false) n.setAttribute(k, v);
    n.append(...e.flat(9).filter((x) => x != null && x !== false && x !== '')); return n;
  };
  const STATUT = { valide: 'Validé', a_valider: 'À valider', en_cours: 'Candidat avec acte', sans_acte: 'Candidat sans acte', a_revoir: 'À revoir', rejete: 'Rejeté' }, PREUVE = { prouve: 'Prouvé', candidat: 'Candidat', a_prouver: 'À prouver', conteste: 'Contesté' }, CRANS = { forte: 3, moyenne: 2, faible: 1 };
  /** Confiance donnée à un acte, en trois crans : jamais « prouvé ». breve : les crans seuls, le mot et le motif au survol et pour les lecteurs d'écran. */
  const jauge = (c, { quoi = 'Confiance', breve = false } = {}) => {
    if (!c) return null; const mot = `${quoi} ${c.niveau}${c.motifs?.length ? ` : ${c.motifs.join(', ')}` : ''}`, crans = h('span', { class: 'crans', 'aria-hidden': 'true' }, [1, 2, 3].map((n) => h('i', { class: n <= CRANS[c.niveau] ? 'plein' : null })));
    return h('span', { class: `confiance ${c.niveau}`, title: breve ? mot : null, ...(breve && { role: 'img', 'aria-label': mot }) }, crans, breve ? null : mot);
  };
  /** « (né Nodel) » pour un enfant reconnu. Même règle que nomAffiche (commun/noms.js). */
  const ne = (p) => p.ne ? `(né${{ M: '', F: 'e' }[p.s] ?? '(e)'} ${p.ne})` : null;
  const TYPE = { naissance: 'Naissance', bapteme: 'Baptême', mariage: 'Mariage', mariage_religieux: 'Mariage religieux', deces: 'Décès', sepulture: 'Sépulture', tombe: 'Tombe', recensement: 'Recensement', succession: 'Succession', table_naissance: 'Table des naissances', table_naissances: 'Table des naissances', table_mariage: 'Table des mariages', table_mariages: 'Table des mariages', table_deces: 'Table des décès' };
  const libelleActe = (t) => TYPE[t] ?? (t.charAt(0).toUpperCase() + t.slice(1)).replace(/_/g, ' '), de = (n) => /^[aeiouyhàâéèêëîïôœ]/i.test(n) ? `d’${n}` : `de ${n}`;
  window.GEN = {
    /** Rubriques de la fiche : chacune s'y inscrit, fiche.js les ordonne. */ rubriques: {}, AN: 365.2425,
    ne, de, libelleActe, titreActe: (x) => `${libelleActe(x.type)}${x.de.length ? ` ${x.de.map(de).join(' et ')}` : ''}`,
    h, STATUT, PREUVE, jauge,
    /** « le 5 juin 1884 », « en mars 1852 », « en 1880 », « vers 1850 » : une date à lire dans une phrase. */
    quand: (d) => !d ? null : /^\d{1,2}(er)? /.test(d) ? `le ${d}` : /^(\d{3,4}$|(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre) )/.test(d) ? `en ${d}` : d,
    /** « 1852–1921 », « née en 1852 » : ce qu'on sait, sans point d'interrogation. */
    annees: (p) => { const [n, d] = String(p.a ?? '').split(' – ').map((t) => t === '?' ? null : t), e = p.s === 'F' ? 'e' : ''; return n && d ? `${n}–${d}` : n ? `né${e} ${/^\d/.test(n) ? 'en ' : ''}${n}` : d ? `mort${e} ${/^\d/.test(d) ? 'en ' : ''}${d}` : ''; },
    plat: (t) => String(t ?? '').toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/\p{M}/gu, ''),
    nom: (p) => [p.p, p.n, ne(p)].filter(Boolean).join(' ') || 'nom inconnu',
    pastille: (s) => h('span', { class: `pastille ${s}` }, STATUT[s]),
    /** À qui est une signature. Le code de la base n'est pas montré. */
    attribution: (c) => jauge({ niveau: { prouve: 'forte', probable: 'moyenne' }[c] ?? 'faible' }, { quoi: 'Attribution' }),
    /** Statut d'une donnée : seule une validation de l’utilisateur la prouve. */
    preuve: (e) => h('span', { class: `verif ${e}` }, PREUVE[e]),
    /** Texte libre des dossiers : paragraphes et listes, sans mise en forme cachée. */
    paragraphes: (t) => String(t ?? '').split(/\n+/).filter((x) => x.trim()).map((x) => h('p', {}, x.replace(/^\s*[-*#]+\s*/, '').replace(/\*\*/g, ''))),
    /** net : sans défilement animé, à l'ouverture d'une page. */
    allerA: (id, net) => { const c = document.getElementById(id); if (!c) return; c.scrollIntoView({ block: 'start', ...(net && { behavior: 'instant' }) }); c.focus({ preventScroll: true }); },
  };
})();
