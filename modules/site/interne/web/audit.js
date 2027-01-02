// Version locale seulement : qui a fait quoi, et quand (module audit). Page de tous les arbres, bloc d'un acte, bloc d'une personne. Tout texte passe par un nœud texte.
(() => {
  const { h } = window.GEN, src = window.GEN_SOURCE, local = window.GEN.local, ici = location.pathname.split('/')[1], EXTRAIT = 90;
  const majuscule = (t) => (t.charAt(0).toUpperCase() + t.slice(1)).replace(/[-_]/g, ' ');
  const phrase = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  // La base est à l'heure universelle ; une date sans heure se montre telle quelle.
  const lire = (le) => new Date(le.length === 10 ? `${le}T12:00:00Z` : `${le.replace(' ', 'T')}Z`), format = (o) => { const f = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', ...o }); return (le) => f.format(lire(le)); };
  const enJour = format({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), enHeure = format({ hour: '2-digit', minute: '2-digit' }), jour = (x) => x.le ? enJour(x.le) : 'Date inconnue', heure = (x) => x.le.length > 10 ? enHeure(x.le) : 'sans heure';

  const lien = (c, arbre) => h('a', { href: `${arbre === ici ? '' : `/${arbre}/`}#/${c.genre === 'acte' ? 'acte' : 'personne'}/${c.cible}` }, c.nom);
  const cibles = (l, arbre) => l.map((c) => h('li', {}, lien(c, arbre)));
  /** Les mots changés sont surlignés ; un long passage inchangé se replie autour d'eux. */
  function morceaux(l, balise) {
    const zone = h('div', { class: `version ${balise}` }), peindre = (tout) => zone.replaceChildren(...l.flatMap(([t, change], i) => {
      if (change) return [h(balise === 'avant' ? 'del' : 'ins', {}, t)]; if (tout || l.length === 1 || t.length <= 2 * EXTRAIT + 40) return [t];
      return [i ? t.slice(0, EXTRAIT).replace(/\S*$/, '') : '', h('button', { type: 'button', class: 'lien', 'aria-label': 'Montrer le passage inchangé', onclick: () => peindre(true) }, ' […] '), i < l.length - 1 ? t.slice(-EXTRAIT).replace(/^\S*/, '') : ''];
    }).filter((x) => x !== '')); peindre(false); return zone;
  }
  const COURT = 60, long = (l) => (l ?? []).reduce((n, [t]) => n + t.length, 0) > COURT;
  /** Une ligne par champ court ; deux colonnes, avant et après, pour un texte. */
  const champ = (c) => c.avant && c.apres && (long(c.avant) || long(c.apres))
    ? h('div', { class: 'champ' }, h('h5', {}, c.nom), h('div', { class: 'versions' }, h('div', {}, h('small', {}, 'Avant'), morceaux(c.avant, 'avant')), h('div', {}, h('small', {}, 'Après'), morceaux(c.apres, 'apres'))))
    : h('div', { class: 'simple' }, h('h5', {}, c.nom), h('div', { class: 'valeurs' }, c.avant ? morceaux(c.apres ? c.avant : [[c.avant.map(([t]) => t).join(''), true]], 'avant') : null, c.avant && c.apres ? h('span', { 'aria-label': 'devient' }, '→') : null, c.apres ? morceaux(c.apres, 'apres') : null));
  const GESTE = { ajout: 'Ajouté', retrait: 'Retiré' };
  const detail = (d, x) => [d.consequences.length ? h('ul', { class: 'consequences' }, d.consequences.map((t) => h('li', {}, t))) : null,
    d.changements.map((c) => h('section', { class: `changement ${c.geste}` }, h('h4', {}, phrase(c.titre), GESTE[c.geste] ? h('small', {}, GESTE[c.geste]) : null), c.champs.map(champ))),
    d.reconstitue ? h('p', { class: 'doux' }, 'Ligne reconstituée depuis la base : ce qui n’y était pas daté ou signé manque.') : null, !d.changements.length && !d.consequences.length && !d.reconstitue ? h('p', { class: 'doux' }, 'Rien de plus.') : null,
    d.cibles.length > x.cibles.length ? [h('h4', {}, 'Actes et personnes concernés'), h('ul', { class: 'cibles' }, cibles(d.cibles, x.arbre))] : null];

  function geste(x, montrerArbre) {
    const corps = h('div', { class: 'detail' }); let charge = false;
    const ouvrir = async (e) => { if (!e.currentTarget.open || charge) return; charge = true; corps.replaceChildren(h('p', { class: 'doux' }, 'Chargement…')); try { const d = await src.auditDetail(x.arbre, x.id); corps.replaceChildren(...[detail(d, x)].flat(9).filter(Boolean)); } catch (err) { charge = false; corps.replaceChildren(h('p', { class: 'alerte', role: 'alert' }, err.message)); } };
    return h('li', { class: `geste ${x.auteur ? x.auteur.toLowerCase() : 'inconnu'}` }, h('time', { datetime: x.le ? (x.le.length > 10 ? `${x.le.replace(' ', 'T')}Z` : x.le) : null }, x.le ? heure(x) : '–'),
      h('div', {}, h('p', { class: 'qui' }, h('b', {}, x.auteur ?? 'Auteur inconnu'), h('span', { class: 'doux' }, [x.contexte, x.agent].filter(Boolean).join(' ')), montrerArbre ? h('span', { class: 'etiquette' }, `Arbre ${majuscule(x.arbre)}`) : null, x.reconstitue ? h('span', { class: 'etiquette reconstitue' }, 'Reconstitué') : null),
        h('p', { class: 'quoi' }, x.action), x.cibles.length ? h('ul', { class: 'cibles' }, cibles(x.cibles, x.arbre), x.autres ? h('li', { class: 'doux' }, `et ${x.autres} autre${x.autres > 1 ? 's' : ''}`) : null) : null,
        h('details', { ontoggle: ouvrir }, h('summary', {}, 'Voir le détail'), corps)));
  }

  /** Une liste par jour, qui se prolonge à la demande. @returns {{noeud:Node, charger:()=>Promise<void>}} */
  function liste(question, { montrerArbre = false, vide, pas } = {}) {
    const zone = h('div', { class: 'gestes-audit' }), pied = h('p', { class: 'actions' }); let suite = null, dernier = null, tour = 0;
    const ajouter = (l) => { for (const x of l) { const j = jour(x); if (j !== dernier) { zone.append(h(montrerArbre ? 'h2' : 'h3', { class: 'jour' }, phrase(j)), h('ol', {})); dernier = j; } zone.lastElementChild.append(geste(x, montrerArbre)); } };
    const demander = async (neuf) => {
      const moi = ++tour, bouton = pied.querySelector('button'); if (bouton) bouton.disabled = true;
      try {
        const r = await src.audit({ ...question(), ...(neuf ? pas && { limite: pas } : { apres: JSON.stringify(suite) }) }); if (moi !== tour) return;
        if (neuf) { zone.replaceChildren(); dernier = null; } const avant = zone.querySelectorAll('.geste').length; ajouter(r.lignes); suite = r.suite; if (!zone.children.length) zone.append(h('p', { class: 'doux' }, vide()));
        pied.replaceChildren(...(suite ? [h('button', { type: 'button', onclick: () => demander(false) }, 'Afficher la suite')] : [])); if (!neuf) zone.querySelectorAll('.geste')[avant]?.querySelector('summary')?.focus();
      } catch (e) { if (moi === tour) pied.replaceChildren(h('span', { class: 'alerte', role: 'alert' }, e.message), ' ', h('button', { type: 'button', onclick: () => demander(neuf) }, 'Réessayer')); }
    };
    return { noeud: h('div', {}, zone, pied), charger: () => demander(true) };
  }

  let mots = '';
  /** Tous les arbres ensemble. La recherche est gardée quand on revient. @returns {Promise<Node[]>} */
  local.audit = async () => {
    const l = liste(() => ({ texte: mots }), { montrerArbre: true, vide: () => mots.trim() ? 'Aucun geste ne contient tous ces mots.' : 'Aucun geste enregistré.' }); let minuteur;
    const champ = h('input', { id: 'cherche-audit', type: 'search', autocomplete: 'off', placeholder: 'claude transcription valfictif, A12…', value: mots, oninput: (e) => { mots = e.target.value; clearTimeout(minuteur); minuteur = setTimeout(l.charger, 250); } });
    await l.charger();
    return [h('div', { class: 'ouverture' }, h('h1', {}, 'Audit'), h('p', { class: 'sous-titre' }, 'Qui a fait quoi, et quand, dans tous les arbres. Du plus récent au plus ancien, à l’heure de Paris.')),
      h('form', { class: 'chercher-audit', role: 'search', onsubmit: (e) => { e.preventDefault(); clearTimeout(minuteur); l.charger(); } }, h('label', { for: 'cherche-audit' }, 'Chercher dans tout le journal, anciennes transcriptions comprises'), champ), l.noeud];
  };
  /** Bloc d'un acte ou d'une personne : ne retarde pas la page. relire : après un geste. @param {{acte:number}|{individu:string}} o */
  local.blocAudit = (o) => { const l = liste(() => o, { pas: 10, vide: () => 'Aucun geste enregistré.' }); l.charger(); return { noeud: h('section', { id: 'audit', class: 'bloc', tabindex: -1 }, h('h2', {}, 'Audit'), l.noeud), relire: l.charger }; };
})();
