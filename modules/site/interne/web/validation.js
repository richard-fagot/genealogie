// Version locale seulement : la liste des actes à valider, l'état d'une personne en haut de sa fiche, le carnet en bas.
// Un acte validé valide les personnes qu'il cite. Une personne ne se valide seule que si l’utilisateur la connaît autrement.
(() => {
  const { h, paragraphes, allerA } = window.GEN, src = window.GEN_SOURCE; let file = [], douteuses = [], actes = [];
  const ISSUE = { trouve: ['Trouvé', 'ok'], absent: ['Absent', 'neutre'], lacune: ['Lacune', 'alerte'], incomplet: ['Incomplet', 'attention'] };
  const DECISION = { valide: ['Validé', 'ok'], a_revoir: ['À revoir', 'attention'], rejete: ['Rejeté', 'alerte'] };
  const etiquette = ([t, c]) => h('span', { class: `etiquette ${c}` }, t), dater = (t, mois) => { if (!t) return ''; const d = new Date(/^\d{4}-\d\d-\d\d$/.test(t) ? `${t}T12:00:00` : `${t.replace(' ', 'T')}Z`); return Number.isNaN(+d) ? t : d.toLocaleDateString('fr-FR', { day: 'numeric', month: mois, year: 'numeric' }); }, jour = (t) => dater(t, 'long'), court = (t) => dater(t, 'short');
  const deFratrie = (x) => x.place.length > 0 && x.place.every((p) => p.fratrie);
  /** À valider maintenant : ni douteux, ni utile seulement à une fratrie. */
  const pret = (x) => !x.valide && !x.doutes.length && !deFratrie(x), prets = () => actes.filter(pret), fratries = () => actes.filter((x) => !x.valide && !x.doutes.length && deFratrie(x)), douteux = () => actes.filter((x) => !x.valide && x.doutes.length);
  const pluriel = (n, t) => `${n} ${t}${n > 1 ? 's' : ''}`, enumerer = (l) => l.map((x, i) => [i ? (i === l.length - 1 ? ' et ' : ', ') : '', x]);
  const compter = () => { const c = document.querySelector('#reste'); if (c) c.textContent = prets().length || ''; };
  const LISTES = { file: [() => src.file(), (x) => { file = x; }], signatures: [() => src.signatures(), (x) => { douteuses = x; }], actes: [() => src.actes(), (x) => { actes = x; compter(); }] }, recues = new Map();
  /** Chaque page demande les seules listes qu'elle montre : le serveur ne répond qu'à une demande à la fois. Une liste déjà reçue n'est pas redemandée tant que `perimer` ne l'a pas dite vieille. */
  const charger = (...noms) => Promise.all(noms.map((n) => {
    if (!recues.has(n)) { const [demander, poser] = LISTES[n], p = demander().then((x) => { /* périmée en route : une plus récente arrive */ if (recues.get(n) === p) poser(x); }, (e) => { if (recues.get(n) === p) recues.delete(n); throw e; }); recues.set(n, p); }
    return recues.get(n);
  })), perimer = () => recues.clear(), actualiser = () => { perimer(); return charger('file', 'actes'); };

  /** Accepter ou écarter l'attribution d'une signature ; chaque décision s'annule sur place. */
  function signature(s) {
    const zone = h('div', { class: 'actions' });
    const envoyer = async (decision) => {
      for (const b of zone.querySelectorAll('button')) b.disabled = true;
      try { s = { ...s, statut: (await src.envoyer('signature', { id: s.id, decision, version: s.version })).statut }; src.oublier(); peindre(); zone.querySelector('button')?.focus(); } catch (e) { peindre(e); }
    };
    const peindre = (e) => zone.replaceChildren(...(s.statut === 'propose' ? [h('button', { type: 'button', onclick: () => envoyer('valide') }, 'Accepter'), h('button', { type: 'button', onclick: () => envoyer('ecarte') }, 'Écarter')]
      : [etiquette(s.statut === 'valide' ? ['Acceptée', 'ok'] : ['Écartée', 'alerte']), h('button', { type: 'button', onclick: () => envoyer('propose') }, 'Annuler')]), ...(e ? [h('p', { class: 'alerte', role: 'alert' }, e.message)] : []));
    peindre(); return zone;
  }

  const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  /** Ce qui valide cette personne, ce qui reste à valider pour elle, et les gestes de l’utilisateur. f : la fiche ouverte (actes à valider, liens). */
  function barre(id, c, f) {
    const zone = h('section', { id: 'decision', tabindex: -1, 'aria-label': 'Décision' }), e = window.GEN.personne(id)?.s === 'F' ? 'e' : '';
    const FORMULAIRE = {
      valide: ['Comment connais-tu cette personne ?', 'Souvenir, témoignage, livret de famille…', 'Valider cette personne'], reste: ['D’où sais-tu ce qui n’a pas d’acte ?', 'Facultatif', 'Confirmer'],
      a_revoir: ['Ta remarque deviendra une recherche', 'Que faut-il chercher ou corriger ?', 'Envoyer la remarque'], rejete: ['Le lien sera écarté, les actes et le carnet restent', 'Pourquoi ? (facultatif)', 'Confirmer le rejet'],
    };
    const peindre = (c, { formulaire = null, erreur = null, info = null } = {}) => {
      const envoyer = async (quoi, x) => {
        zone.setAttribute('aria-busy', 'true'); for (const b of zone.querySelectorAll('button,input,textarea')) b.disabled = true;
        try {
          const r = await src.envoyer(quoi, { id, ...x }); // `relire` voit que la base a changé, et recharge.
          await window.GEN.relire(r.enCause?.length ? `À revoir aussi, car ils en dépendent : ${r.enCause.join(', ')}.` : 'C’est noté.'); document.querySelector('#decision')?.focus({ preventScroll: true });
        } catch (e) { peindre(e.statut === 409 ? await src.carnet(id).catch(() => c) : c, { erreur: e, formulaire }); zone.removeAttribute('aria-busy'); zone.querySelector('textarea,button,a')?.focus({ preventScroll: true }); }
      };
      const decider = (decision, commentaire) => envoyer('decision', { decision, commentaire, version: c.version }), valide = c.statut === 'valide', enJeu = valide && c.ouvert && (c.nature === 'contradiction' || c.signale), derniere = c.decisions.filter((d) => d.appliquee && !d.annulee).at(-1), n = c.parActes.length;
      const active = valide ? (n ? null : 'valide') : c.statut === 'a_valider' ? null : derniere?.decision, tranchable = c.ouvert && (enJeu || !valide);
      const titre = enJeu ? 'Reste-t-elle à sa place ?' : valide ? (n ? `Validé${e} par ${n > 1 ? `${n} actes` : 'un acte'}` : `Validé${e} par ton témoignage`) : { a_revoir: 'À revoir', rejete: `Rejeté${e}` }[active] ?? (f.aValider.length ? 'Se valide avec ses actes' : 'Aucun acte pour cette personne');
      const motif = valide && n ? [enumerer(c.parActes.slice(0, 3).map((k) => f.lien(k))), n > 3 ? ` et ${pluriel(n - 3, 'autre')}` : '', '.'] : derniere?.commentaire ?? null;
      const geste = (cle, t, possible, pourquoi) => h('button', { type: 'button', disabled: !possible, title: possible ? null : pourquoi, 'aria-pressed': String(active === (cle === 'reste' ? 'valide' : cle)), 'aria-expanded': possible ? String(formulaire === cle) : null, onclick: () => peindre(c, { formulaire: formulaire === cle ? null : cle }) }, t), figee = valide ? 'Pour revenir dessus, conteste une donnée dans un acte ou annule ta décision' : 'Rien à trancher pour l’instant';
      const [invite, exemple, bouton] = FORMULAIRE[formulaire] ?? [], champ = formulaire && h('textarea', { id: 'remarque', rows: 2, required: ['valide', 'a_revoir'].includes(formulaire), placeholder: exemple });
      const place = file.findIndex((x) => x.id === id), suivant = place >= 0 ? file[place + 1] : null, v = c.verification, premier = f.aValider[0];
      zone.replaceChildren(...[h('h2', {}, titre), motif ? h('p', {}, motif) : null,
        h('div', { class: 'gestes' }, enJeu ? h('button', { type: 'button', class: 'principal', onclick: () => decider('valide', '') }, 'Oui, à sa place') : geste(valide ? 'reste' : 'valide', { M: 'Je le connais', F: 'Je la connais' }[window.GEN.personne(id)?.s] ?? 'Je connais cette personne', c.temoignable, 'Rien d’autre à confirmer : ses actes suffisent'),
          geste('a_revoir', 'À revoir', tranchable, figee), geste('rejete', 'Rejeter', tranchable, figee), h('button', { type: 'button', disabled: !c.annulable, onclick: () => envoyer('annulation', {}) }, 'Annuler')),
        formulaire ? h('form', { class: 'saisie', onsubmit: (ev) => { ev.preventDefault(); decider(formulaire === 'reste' ? 'valide' : formulaire, champ.value); } }, h('label', { for: 'remarque' }, invite), champ, h('div', { class: 'actions' }, h('button', { class: 'principal' }, bouton), h('button', { type: 'button', onclick: () => peindre(c) }, 'Fermer'))) : null,
        info ? h('p', { class: 'petit', role: 'status' }, info) : null, erreur ? h('p', { class: 'alerte', role: 'alert' }, erreur.message, erreur.statut === 409 ? [' ', h('button', { type: 'button', onclick: () => { src.oublier(); location.reload(); } }, 'Relire la fiche')] : null) : null,
        h('p', { class: 'petit' }, h('b', {}, f.aValider.length ? `${pluriel(f.aValider.length, 'acte')} à valider` : 'Aucun acte à valider'), premier ? [f.aValider.length > 1 ? ', en premier : ' : ' : ', f.lien(premier.id)] : null,
          v?.total ? [h('br'), v.aVerifier ? `${pluriel(v.aVerifier, 'donnée')} à vérifier sur ${v.total}` : 'Toutes ses données sont vérifiées', v.contestees ? `, ${pluriel(v.contestees, 'contestée')}` : ''] : null,
          h('br'), h('a', { href: suivant ? `#/personne/${suivant.id}` : '#/valider' }, suivant ? `Suivant à regarder : ${suivant.nom}` : 'Tous les actes à valider'))].filter(Boolean));
      if (!erreur || !formulaire) champ?.focus();
    };
    peindre(c, { info: f.info }); return zone;
  }

  const avis = (c) => h('section', { class: 'avis' }, h('h2', {}, 'Avis de Claude'), h('p', {}, c.avis || 'Aucun avis noté.'), c.signale ? h('p', {}, h('b', {}, 'Signalé : '), c.signale) : null,
    c.aTranscrire.length ? h('div', { class: 'petit' }, h('h3', {}, 'Reste à transcrire'), h('p', {}, c.aTranscrire.join(', '))) : null, c.raisons.length ? h('div', { class: 'petit' }, h('h3', {}, 'À regarder'), c.raisons.map((r) => h('p', {}, majuscule(r))), h('p', {}, h('button', { type: 'button', class: 'lien', onclick: () => allerA('carnet') }, 'Lire le carnet'))) : null);

  let filtre = 'Tout';
  /** Une seule liste, la plus récente entrée en premier. Raisonnements et corrections n'ont pas de date en base : en tête. */
  function carnet(c) {
    const l = [], noter = (type, le, ...corps) => l.push({ type, le: le ?? null, corps });
    for (const [t, x] of [['Déduit', c.preuves], ['Contradiction', c.contradictions], ['Doute', c.doutes], ['Homonyme', c.homonymes], ['À chercher', c.leve]]) if (x) noter('Raisonnement', null, h('p', {}, h('b', {}, t)), paragraphes(x));
    for (const x of c.ecartes) noter('Correction', null, h('p', {}, x.texte), h('p', { class: 'discret' }, x.motif ?? 'Écarté.'));
    const registre = (g) => {
      const titre = [g.commune, g.type, g.debut && (g.fin && g.fin !== g.debut ? `${g.debut}-${g.fin}` : g.debut), g.cote && `cote ${g.cote}`].filter(Boolean).join(', ');
      return h('li', {}, h('details', {}, h('summary', {}, `${titre} : ${g.vues.length} vue${g.vues.length > 1 ? 's' : ''}`), h('p', { class: 'discret' }, [g.depot ?? g.site, g.note].filter(Boolean).join('. '), /^https?:/.test(g.url ?? '') ? [' ', h('a', { href: g.url, target: '_blank', rel: 'noopener noreferrer' }, 'Ouvrir le registre')] : null),
        h('ul', { class: 'vues' }, g.vues.map((v) => h('li', {}, /^https?:/.test(v.url ?? '') ? h('a', { href: v.url, target: '_blank', rel: 'noopener noreferrer' }, `Vue ${v.numero ?? '?'}`) : `Vue ${v.numero ?? '?'}`, [v.date_debut, v.date_fin !== v.date_debut && v.date_fin].filter(Boolean).length ? ` : ${[v.date_debut, v.date_fin !== v.date_debut && v.date_fin].filter(Boolean).join(' à ')}` : '', v.note ? `. ${v.note}` : ''))))); };
    for (const r of c.recherches) noter(['absent', 'lacune'].includes(r.issue) ? 'Échec' : 'Recherche', r.faite, h('p', {}, [[r.prenoms, r.nom].filter(Boolean).join(' '), r.type?.replace(/_/g, ' '), r.lieu, r.debut && (r.fin && r.fin !== r.debut ? `${r.debut}-${r.fin}` : r.debut)].filter(Boolean).join(', '), ` : ${ISSUE[r.issue][0].toLowerCase()}`), paragraphes(r.resultat), r.ou ? h('p', { class: 'discret' }, r.ou) : null, r.registres.length ? h('ul', { class: 'registres' }, r.registres.map(registre)) : null);
    for (const d of c.decisions) noter('Décision', d.le, h('p', {}, h('b', {}, DECISION[d.decision][0]), d.commentaire ? ` : ${d.commentaire}` : '', d.annulee ? ' (annulée ensuite)' : d.appliquee ? '' : ' (non appliquée : les preuves avaient changé)'));
    l.sort((x, y) => (x.le == null ? 0 : 1) - (y.le == null ? 0 : 1) || String(y.le ?? '').localeCompare(String(x.le ?? '')));
    const types = ['Raisonnement', 'Correction', 'Recherche', 'Échec', 'Décision'].filter((t) => l.some((x) => x.type === t)); if (!types.includes(filtre)) filtre = 'Tout';
    const liste = h('ol', { class: 'carnet' }), boutons = h('div', { class: 'gestes', role: 'group', 'aria-label': 'Filtrer le carnet' });
    const peindre = () => {
      boutons.replaceChildren(...['Tout', ...types].map((t) => h('button', { type: 'button', 'aria-pressed': String(t === filtre), onclick: (e) => { filtre = t; peindre(); boutons.querySelector('[aria-pressed=true]').focus(); } }, t)));
      liste.replaceChildren(...l.filter((x) => filtre === 'Tout' || x.type === filtre).map((x) => h('li', {}, h('time', {}, x.le ? court(x.le) : 'sans date'), h('b', {}, x.type), h('div', {}, x.corps))));
    };
    peindre(); return [h('div', { class: 'titre-ligne' }, h('h2', {}, 'Carnet de recherche'), types.length > 1 ? boutons : null), l.length ? liste : h('p', { class: 'discret' }, 'Aucune recherche notée.')];
  }

  /** Sur une fiche (le numéro y est un texte) : l'acte reste à vérifier, ou tout y est validé. La mention mène aussi à l'acte, pour revenir sur une décision. */
  /** pour : validé pour la personne dont la fiche est ouverte, même si le reste attend. */
  const lienActe = (n, pour) => { const x = actes.find((y) => y.id === +n), fait = !!x?.valide; return h('a', { class: `bouton${fait ? ' fait' : ''}`, href: `#/acte/${n}`, title: fait && 'Revoir cet acte' }, fait ? (x.rejete ? 'Acte écarté' : 'Acte validé') : x?.aCompleter ? 'Validé, à compléter' : pour ? 'Validé pour elle, reste à finir' : 'Vérifier cet acte'); };
  /** Un doute sur l'identité, dit avec l'acte : il reste à valider. */
  const doute = (n) => { const l = actes.find((y) => y.id === +n && !y.valide)?.doutes ?? []; return l.length ? h('div', { class: 'doutes-lecture' }, h('h4', {}, 'À lever avant de valider'), l.map((t) => h('p', {}, t))) : null; };
  const titre = (n) => { const x = window.GEN.duMur(n); return x ? window.GEN.titreActe(x) : `Acte A${n}`; };
  const onglets = (ici) => h('p', { class: 'filtres' }, h('a', { class: 'bouton', href: '#/valider/actes', 'aria-current': ici === 'actes' && 'page' }, 'Actes ', h('span', {}, prets().length)), h('a', { class: 'bouton', href: '#/valider/personnes', 'aria-current': ici === 'personnes' && 'page' }, 'Personnes ', h('span', {}, file.length)), h('a', { class: 'bouton', href: '#/valider/a-resoudre', 'aria-current': ici === 'a-resoudre' && 'page' }, 'À résoudre ', h('span', {}, alertes().length)), window.GEN.local.propositions ? h('a', { class: 'bouton', href: '#/valider/introuvables', 'aria-current': ici === 'introuvables' && 'page' }, 'Introuvables ', h('span', {}, window.GEN.local.propositions().length)) : null);
  const noms = (l, max = 5) => l.length > max ? `${l.slice(0, max - 1).map((x) => x.nom).join(', ')} et ${l.length - max + 1} autres` : l.map((x, i) => `${i ? (i === l.length - 1 ? ' et ' : ', ') : ''}${x.nom}`).join('');
  const aResoudre = (x) => [`${x.alertes} à résoudre`, 'attention'], alertes = () => actes.filter((x) => x.alertes > 0 && !x.rejete);
  /** Sur la page « Actes », commune au site partagé : rien n'y paraît hors du site local. */
  const marque = (n) => { const x = actes.find((y) => y.id === +n); return x?.alertes > 0 && !x.rejete ? etiquette(aResoudre(x)) : null; };
  const ligneActe = (x) => h('li', {}, h('a', { href: `#/acte/${x.id}`, class: window.GEN.branche(x.personnes[0]) }, h('span', { class: 'trait' }), h('span', { class: 'serif' }, titre(x.id)), h('span', { class: 'doux' }, x.date || 'Sans date'),
    h('span', {}, x.valide ? null : x.doutes.length ? h('span', { class: 'regard' }, h('b', {}, 'Doute : '), x.doutes.join(' ')) : deFratrie(x) ? h('span', { class: 'doux' }, 'Frère ou sœur d’un ascendant') : x.place.length ? h('span', {}, 'Fait entrer ', noms(x.place.filter((p) => !p.fratrie))) : h('span', { class: 'doux' }, 'Personnes déjà validées'), h('br'), h('span', { class: 'doux' }, `${x.valides} sur ${x.total} vérifiées`), x.valide ? null : [' · ', window.GEN.jauge(x.confiance)],
      [x.alertes > 0 && aResoudre(x), x.ajoutees.length && [`${pluriel(x.ajoutees.length, 'personne')} depuis ta validation`, 'attention'], x.contestees && [pluriel(x.contestees, 'contestée'), x.valide ? 'neutre' : 'alerte'], x.aCompleter && ['Validé, à compléter', 'attention'], !x.valide && !x.aCompleter && x.pour?.length > 0 && [`Déjà validé pour ${pluriel(x.pour.length, 'personne')}`, 'ok'], x.reponse && ['Claude a répondu', 'info'], x.attente && ['Transmis', 'neutre'], x.modifiees && ['Modifié depuis', 'attention'], x.sansImage && ['Sans image', 'neutre'], x.reperes && ['Survol de l’image', 'ok']].filter(Boolean).map((t) => [' ', etiquette(t)]))));
  function pageActes() {
    const l = prets(), d = douteux(), f = fratries(), faits = actes.filter((x) => x.valide && !x.rejete), ecartes = actes.filter((x) => x.rejete);
    return [h('div', { class: 'ouverture' }, h('h1', {}, l.length ? `${pluriel(l.length, 'acte')} à valider` : 'Tous les actes sûrs sont validés'), h('p', { class: 'sous-titre' }, 'Valider un acte place dans l’arbre les personnes qu’il cite. Du plus proche au plus lointain.'), onglets('actes')),
      h('ol', { class: 'file' }, l.map(ligneActe)), d.length ? h('section', { class: 'bloc', id: 'candidats' }, h('h2', {}, `Actes candidats (${d.length})`), h('p', { class: 'doux' }, 'Un doute subsiste, souvent un homonyme possible. À valider quand il est levé.'), h('ol', { class: 'file' }, d.map(ligneActe))) : null,
      f.length ? h('details', { class: 'attente' }, h('summary', {}, `Actes qui n’ajoutent qu’une fratrie (${f.length})`), h('ol', { class: 'file' }, f.map(ligneActe))) : null,
      faits.length ? h('details', { class: 'attente' }, h('summary', {}, `Actes validés (${faits.length})`), h('ol', { class: 'file' }, faits.map(ligneActe))) : null,
      ecartes.length ? h('details', { class: 'attente' }, h('summary', {}, `Actes écartés, sans lien avec la famille (${ecartes.length})`), h('ol', { class: 'file' }, ecartes.map(ligneActe))) : null].filter(Boolean);
  }

  /** Toujours relue : un commentaire transmis change la liste sans changer `version`. */
  async function page(quoi) {
    perimer(); await Promise.all([charger('file', 'actes', ...(quoi === 'personnes' ? ['signatures'] : [])), window.GEN.local.suivre?.()]);
    if (quoi === 'introuvables') return window.GEN.local.pageIntrouvables(onglets('introuvables'));
    if (quoi === 'a-resoudre') return [h('div', { class: 'ouverture' }, h('h1', {}, alertes().length ? `${pluriel(alertes().length, 'acte')} à résoudre` : 'Rien à résoudre'), h('p', { class: 'sous-titre' }, 'Ces actes disent une chose que la fiche n’a pas, ou dit autrement. Ouvre l’acte pour trancher.'), onglets('a-resoudre')), h('ol', { class: 'file' }, alertes().map(ligneActe))];
    if (quoi !== 'personnes') return pageActes();
    const nom = (x) => { const p = window.GEN.personne(x.id); return p?.n ? window.GEN.nom(p) : x.nom; };
    return [h('div', { class: 'ouverture' }, h('h1', {}, file.length ? `${pluriel(file.length, 'personne')} à regarder` : 'Aucune personne à part'), h('p', { class: 'sous-titre' }, 'Celles que les actes ne tranchent pas : une contradiction, un signalement, ou aucun acte.'), onglets('personnes')),
      h('ol', { class: 'file' }, file.map((x) => h('li', {}, h('a', { href: `#/personne/${x.id}`, class: window.GEN.branche(x.id) }, h('span', { class: 'trait' }), h('span', { class: 'serif' }, nom(x)), h('span', { class: 'doux' }, window.GEN.personne(x.id)?.a ?? ''), x.nature === 'sans_acte' ? h('span', { class: 'doux' }, 'Aucun acte : à valider seulement si tu l’as connu autrement') : h('span', { class: 'regard' }, h('b', {}, 'À regarder : '), x.raisons.join(', ')))))),
      douteuses.length ? h('section', { class: 'bloc', id: 'signatures' }, h('h2', {}, 'Signatures douteuses ou écartées'), h('ul', { class: 'signatures' }, douteuses.map((s) => h('li', { class: 'signature' }, h('img', { src: s.image, alt: `Signature « ${s.lu ?? 'illisible'} »`, loading: 'lazy' }), h('div', {}, h('p', {}, h('strong', {}, `« ${s.lu ?? 'illisible'} »`), ' ', window.GEN.attribution(s.confiance)), h('p', { class: 'doux' }, [s.individu ? h('a', { href: `#/personne/${s.individu.id}` }, s.individu.nom) : s.signataire ?? 'Signataire sans fiche', s.role && ` · ${s.role}`, ` · acte A${s.acte.id}`, s.acte.date && `, ${s.acte.date}`]), h('p', { class: 'doux' }, s.raison), signature(s)))))) : null].filter(Boolean);
  }
  window.GEN.local = { lire: src.carnet, barre, avis, carnet, page, charger, perimer, actualiser, signature, etiquette, jour, lienActe, marque, doute, titre, actes: () => actes, pret, noms, remplacer: (x) => { const { indices: _, ...portee } = x.portee; actes = actes.map((y) => y.id === x.acte.id ? { ...y, valide: x.valide, aCompleter: x.aCompleter, rejete: x.rejete, pour: x.pour, total: x.total, valides: x.valides, contestees: x.contestees, ...portee } : y); compter(); } };
})();
