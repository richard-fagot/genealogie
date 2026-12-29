// Rubrique 4 : un tableau, une ligne par fait. Le nom de la rubrique n'est écrit que sur sa première ligne.
(() => {
  const { h, quand, PREUVE } = window.GEN;
  const TEMOIN = 'Un témoignage ou un arbre en ligne, sans acte.', VISIBLES = 4;

  window.GEN.rubriques.etatCivil = ({ x, p, local, vers, index, carnet, lien, solidite, report }) => {
    /** En local : l'icône qui ouvre la justification d'une donnée. */
    const icone = (titre, f, texte) => local?.justification?.({ id: p.id, sujet: f.sujet, titre, texte, date: f.date, lieu: f.lieu, carnet }), dit = (s) => local?.signer?.(s) ?? s;
    /** Les plus solides d'abord. Au-delà de quatre, le reste se déplie. */
    const source = (s) => s.acte ? lien(s.acte, s.verif) : h('span', { class: 'temoin', title: TEMOIN }, dit(s.libelle));
    const sources = (l) => {
      const t = [...l ?? []].sort((s, u) => solidite(s) - solidite(u)); if (!t.length) return h('span', { class: 'discret' }, 'Aucune');
      const z = h('div', { class: 'sources' }, t.slice(0, t.length > VISIBLES ? VISIBLES - 1 : VISIBLES).map(source)); if (t.length > VISIBLES) z.append(h('button', { type: 'button', class: 'lien', onclick: () => { z.replaceChildren(...t.map(source)); z.children[VISIBLES - 1].focus?.(); } }, `et ${t.length - VISIBLES + 1} autres`)); return z;
    };
    const inconnu = () => h('span', { class: 'discret' }, 'Inconnu'), nature = (f) => f.nature && f.nature !== 'biologique' ? ` (${f.nature})` : '', qui = (f) => f.id ? vers(f.id, f.nom) : f.nom;
    /** @param {[any, object|null, string?][]} l contenu, donnée et son nom au singulier ; sans donnée, la ligne dit ce qui manque */
    const rubrique = (titre, l) => l.map(([valeur, f, nom], i) => h('tr', {}, h('th', { scope: 'row' }, i ? h('span', { class: 'saut' }, titre) : titre), h('td', {}, f ? avecIcone(nom ?? titre, valeur, f) : valeur, f?.note ? h('p', { class: 'discret' }, f.note) : null, f?.incertaine && !carnet ? h('p', { class: 'discret' }, 'Date incertaine') : null), h('td', { class: f?.preuve === 'conteste' ? 'alerte' : null }, f ? [PREUVE[f.preuve], f.preuve === 'a_prouver' ? report?.prouver(f, { x, lien }) : null] : ''), h('td', {}, f ? sources(f.sources) : null)));
    /** Des lieux qui se contredisent : le lieu a sa propre icône, juste après lui. */
    const avecIcone = (titre, valeur, f) => {
      const sujet = `${f.sujet}/lieu`; if (!f.lieu || !carnet?.arbitrages[sujet]) return [valeur, icone(titre, f, h('span', {}, valeur).textContent)];
      return [f.date ?? 'Sans date', icone(titre, f), ` à ${f.lieu}`, icone(`Lieu, ${titre.toLowerCase()}`, { sujet }), f.valeur ? ` ${f.valeur}` : ''];
    };
    const joindre = (...l) => l.flat().filter(Boolean).join(', ') || 'Établi, sans précision', de = (...t) => x.faits.filter((f) => t.includes(f.type));
    const date = (f) => joindre(f.date, f.lieu, f.valeur), libre = (f) => joindre(f.valeur, f.date, f.lieu), periode = (f) => f.periode ?? quand(f.date), un = (t) => de(t).map((f) => [date(f), f]), parent = (r) => x.parents.filter((f) => f.role === r).map((f) => [[qui(f), nature(f)], f]);
    const ou = (l) => l.length ? l : [[inconnu(), null]];
    const mariages = x.unions.flatMap((u) => { const m = u.faits.filter((f) => f.type === 'Mariage'), reste = u.faits.filter((f) => f.type !== 'Mariage'); return [...(m.length ? m.map((f) => [[f.date || f.lieu ? `${joindre(f.date, f.lieu)}, avec ` : 'Avec ', qui(u), f.valeur ? `. ${f.valeur}` : ''], { ...f, sujet: u.sujet }, 'Mariage']) : [[['En couple avec ', qui(u)], u, 'Couple']]), ...reste.map((f) => [`${f.type} : ${libre(f)}`, f, f.type])]; });
    const enfants = x.enfants.map((f) => { const e = { M: '', F: 'e' }[index.get(f.id)?.s] ?? '(e)'; return [[qui(f), nature(f), f.ne?.date ? `, né${e} ${quand(f.ne.date)}` : ''], f, 'Enfant']; });
    const connus = ['Nom de naissance', 'Autre nom', 'Naissance', 'Baptême', 'Décès', 'Inhumation', 'Métier', 'Résidence'], [nom, prenoms] = x.etatCivil, propose = Object.entries(carnet?.identite ?? {});
    const lignes = [
      rubrique('Nom', [[nom ?? inconnu(), nom && x.identite[0]]]), rubrique('Prénoms', [[prenoms ?? inconnu(), prenoms && x.identite[1]]]), rubrique('Proposé', propose.map(([c, v]) => [`${{ nom: 'Nom', prenoms: 'Prénoms', sexe: 'Sexe' }[c] ?? c} : ${v}`, null])), rubrique('Nom de naissance', un('Nom de naissance')), rubrique('Autre nom', un('Autre nom')),
      rubrique('Naissance', ou(un('Naissance'))), rubrique('Baptême', un('Baptême')), rubrique('Père', ou(parent('pere'))), rubrique('Mère', ou(parent('mere'))), rubrique(mariages.length > 1 ? 'Mariages' : 'Mariage', ou(mariages)),
      rubrique('Décès', de('Décès').length || !de('Inhumation').length ? ou(un('Décès')) : []), rubrique('Inhumation', un('Inhumation')), rubrique(enfants.length > 1 ? 'Enfants' : 'Enfant', enfants),
      rubrique(de('Métier').length > 1 ? 'Métiers' : 'Métier', de('Métier').map((f) => [joindre(f.valeur, periode(f), f.lieu), f, 'Métier'])), rubrique(de('Résidence').length > 1 ? 'Domiciles' : 'Domicile', de('Résidence').map((f) => [joindre(f.lieu, f.valeur, periode(f)), f, 'Domicile'])),
      rubrique('Autres faits', x.faits.filter((f) => !connus.includes(f.type)).map((f) => [`${f.type} : ${libre(f)}`, f, f.type])),
    ];
    return h('section', { id: 'etat-civil', tabindex: -1 }, h('div', { class: 'titre-ligne' }, h('h2', {}, 'Son état civil'), h('p', { class: 'sources' }, h('span', { class: 'source', 'data-etat': 'valide' }, 'acte validé'), h('span', { class: 'source', 'data-etat': 'a-valider' }, 'acte à valider'))),
      h('div', { class: 'defile', tabindex: 0, role: 'region', 'aria-label': 'Tableau de son état civil' }, h('table', { class: 'etat-civil' }, h('thead', {}, h('tr', {}, ['Rubrique', 'Ce que l’on sait', 'Preuve', 'Sources'].map((t) => h('th', { scope: 'col' }, t)))), h('tbody', {}, lignes))),
      h('p', { class: 'petit discret' }, 'Prouvé : dans un acte validé. Candidat : dans un acte à valider. À prouver : aucun acte.'));
  };
})();
