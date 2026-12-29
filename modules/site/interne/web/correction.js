// Version locale seulement : corriger un acte depuis sa page (module report). Texte, donnée, personne, ajout depuis un passage. Un formulaire ouvert garde ce qui est tapé, même si la page se redessine.
(() => {
  const { h } = window.GEN, src = window.GEN_SOURCE, L = window.GEN.local;
  const EVENEMENT = ['NAISSANCE', 'BAPTEME', 'DECES', 'INHUMATION', 'MARIAGE'], LIEN = ['PERE', 'MERE'];
  const NATURES = [['NAISSANCE', 'Naissance'], ['BAPTEME', 'Baptême'], ['DECES', 'Décès'], ['INHUMATION', 'Inhumation'], ['MARIAGE', 'Mariage'], ['LIEU_NAISSANCE', 'Lieu de naissance'], ['AGE', 'Âge'], ['METIER', 'Métier'], ['LIEU', 'Domicile'], ['PERE', 'Son père'], ['MERE', 'Sa mère'], ['MARGE', 'Mention marginale'], ['CONTRAT', 'Contrat de mariage']];
  const STATUTS = [['lue', 'Lu clairement'], ['incertaine', 'Lecture incertaine'], ['illisible', 'Illisible'], ['lacune', 'Page incomplète'], ['absente', 'L’acte n’en dit rien']], estLu = (v) => ['lue', 'incertaine'].includes(v.statut ?? 'lue');
  const ROLES = [['enfant', 'Enfant'], ['pere', 'Père'], ['mere', 'Mère'], ['epoux', 'Époux'], ['epouse', 'Épouse'], ['pere_epoux', 'Père de l’époux'], ['mere_epoux', 'Mère de l’époux'], ['pere_epouse', 'Père de l’épouse'], ['mere_epouse', 'Mère de l’épouse'], ['defunt', 'Défunt'], ['defunte', 'Défunte'], ['conjoint', 'Conjoint'], ['parrain', 'Parrain'], ['marraine', 'Marraine'], ['temoin', 'Témoin'], ['declarant', 'Déclarant']];
  const PERSONNE = [{ nom: 'prenoms', label: 'Prénoms, comme l’acte les écrit' }, { nom: 'nom', label: 'Nom, comme l’acte l’écrit' }], DATE = { nom: 'date', label: 'Date', exemple: '3 mai 1850, vers 1850' };

  /**
   * @param {Map} brouillons ce qui est tapé, gardé hors de la page @param {string} cle son brouillon : présent tant que le formulaire est ouvert
   * @param {{titre?:string, champs:{nom:string, label:string, valeur?:string, type?:'long'|'choix'|'case', options?:[string,string][], requis?:boolean, exemple?:string, si?:(v:object)=>boolean}[], bouton:string, envoyer:(v:object)=>Promise, fermer:()=>void}} o si : champ montré selon les autres ; caché, il n'est pas envoyé
   */
  function formulaire(brouillons, cle, { titre, champs, bouton, envoyer, fermer, classe = '' }) {
    const neuf = !brouillons.has(cle), v = { ...Object.fromEntries(champs.map((c) => [c.nom, c.valeur ?? (c.type === 'choix' ? c.options[0]?.[0] : c.type === 'case' ? false : '')])), ...brouillons.get(cle) }; brouillons.set(cle, v);
    const message = h('p', { class: 'alerte', role: 'alert' }), montres = () => champs.filter((c) => !c.si || c.si(v)), lignes = new Map();
    const ranger = () => { const m = montres(); for (const [c, [ligne, champ]] of lignes) { ligne.hidden = !m.includes(c); champ.disabled = ligne.hidden; } };
    for (const c of champs) {
      const suivre = (e) => { v[c.nom] = c.type === 'case' ? e.target.checked : e.target.value; ranger(); }, commun = { required: c.requis ?? false, [c.type === 'choix' || c.type === 'case' ? 'onchange' : 'oninput']: suivre };
      const champ = c.type === 'long' ? h('textarea', { rows: c.lignes ?? 2, ...commun }) : c.type === 'choix' ? h('select', commun, c.options.map(([x, t]) => h('option', { value: x, selected: String(x) === String(v[c.nom]) }, t))) : h('input', { type: c.type === 'case' ? 'checkbox' : 'text', autocomplete: 'off', placeholder: c.exemple, list: c.liste, checked: c.type === 'case' && v[c.nom], ...commun });
      if (c.type === 'long' || !c.type) champ.value = v[c.nom]; lignes.set(c, [h('label', { class: c.type ?? null }, c.type === 'case' ? [champ, ` ${c.label}`] : [h('span', {}, c.label), champ]), champ]);
    }
    const f = h('form', { class: `correction ${classe}`, onsubmit: async (e) => {
      e.preventDefault(); message.textContent = ''; const boutons = [...f.querySelectorAll('button')]; for (const b of boutons) b.disabled = true;
      try { await envoyer(Object.fromEntries(montres().map((c) => [c.nom, v[c.nom]]))); }
      catch (x) { message.replaceChildren(x.message, ...(x.statut === 409 ? [' ', h('button', { type: 'button', onclick: () => { brouillons.delete(cle); location.reload(); } }, 'Recharger l’acte')] : [])); for (const b of boutons) b.disabled = false; }
    } }, titre ? h('h4', {}, titre) : null, h('div', { class: 'champs' }, [...lignes.values()].map(([l]) => l)), message, h('div', { class: 'actions' }, h('button', { class: 'principal' }, bouton), h('button', { type: 'button', onclick: () => { brouillons.delete(cle); fermer(); } }, 'Renoncer')));
    ranger(); if (neuf) queueMicrotask(() => f.querySelector('input:not([disabled]),textarea:not([disabled]),select:not([disabled])')?.focus({ preventScroll: true })); return f;
  }

  /**
   * Les gestes de correction d'une page d'acte.
   * @param {{id:number, x:()=>object, brouillons:Map, lister:()=>void, viser:(cle:string|null)=>void, avantDeRedessiner:()=>void}} p
   */
  L.correction = ({ id, x, brouillons, lister, viser, avantDeRedessiner }) => {
    /** Le texte, les personnes ou les données ont bougé : la page entière se redessine, à la même place. */
    const poster = async (geste, o, dit, cle) => { await src.envoyer('correction', { id, geste, ...o }); if (cle) brouillons.delete(cle); avantDeRedessiner(dit); src.oublier(); L.perimer(); await window.GEN.relire(); };
    const groupes = () => x().groupes.filter((g) => g.mention), personnes = () => groupes().map((g) => [String(g.mention), [g.nom, g.role && `(${g.role})`].filter(Boolean).join(' ')]);
    const ouvert = (cle) => brouillons.has(cle), basculer = (cle) => { if (ouvert(cle)) brouillons.delete(cle); else brouillons.set(cle, {}); lister(); };
    const bouton = (t, cle, plus = {}) => h('button', { type: 'button', 'data-action': 'corriger', 'aria-expanded': String(ouvert(cle)), onclick: () => basculer(cle), ...plus }, t);
    const former = (cle, o) => ouvert(cle) ? formulaire(brouillons, cle, { fermer: lister, bouton: 'Enregistrer', ...o }) : null;

    /** Ce qu'on peut changer d'une donnée affichée. Rien pour un lien : c'est la personne qui se choisit. */
    function champsDe(d) {
      const [genre, , champ] = d.cle.split('/'), v = d.valeur ?? '';
      if (/^acte\/(date|lieu)$/.test(d.cle)) return [{ nom: 'texte', label: d.libelle, valeur: v, requis: true }];
      if (genre === 'mention' && champ === 'identite') { const [role, nom, prenoms] = v.split('|'); return [{ ...PERSONNE[0], valeur: prenoms }, { ...PERSONNE[1], valeur: nom }, { nom: 'role', label: 'Son rôle dans l’acte', type: 'choix', valeur: role, options: ROLES.some(([r]) => r === role) ? ROLES : [[role, role.replace(/_/g, ' ')], ...ROLES] }]; }
      if (genre === 'mention' && ['age', 'metier', 'lieu', 'note'].includes(champ)) return [{ nom: 'texte', label: `${d.libelle} (vide : l’acte ne le dit pas)`, valeur: v }];
      if (genre === 'fait') { const [date, lieu, ...reste] = v.split('|'), texte = reste.join('|'), evt = EVENEMENT.includes(champ); return [...(evt ? [] : [{ nom: 'texte', label: d.libelle, valeur: texte }]), { ...DATE, valeur: date }, { nom: 'lieu', label: 'Lieu', valeur: lieu }, ...(evt && texte ? [{ nom: 'texte', label: 'Précision', valeur: texte }] : [])]; }
      return null;
    }
    const cleDe = (d, ici) => `corriger/${ici}`;
    const corriger = (d, ici) => d.suspendu || !champsDe(d) ? null : bouton('Corriger', cleDe(d, ici)), formulaireDe = (d, ici) => ouvert(cleDe(d, ici)) && champsDe(d) ? former(cleDe(d, ici), { titre: 'Ce que l’acte dit vraiment', champs: champsDe(d), envoyer: (v) => poster('donnee', { cle: d.cle, valeur: d.valeur, ...v }, 'Corrigé, et noté juste.', cleDe(d, ici)) }) : null;

    /** Le passage de cette donnée a été corrigé depuis son jugement. */
    const aRevoir = (cle, quoi) => {
      const r = x().revoir.find((y) => y.cle === cle), net = (t) => t?.replace(/\s+/g, ' '); if (!r) return null; const dire = h('span', {});
      return h('div', { class: 'revoir' }, h('span', {}, h('b', {}, quoi ? `${quoi}, à revérifier. ` : 'À revérifier. '), 'Transcription corrigée ici : ', r.avant ? h('del', {}, net(r.avant)) : null, ' ', r.apres ? h('ins', {}, net(r.apres)) : '(passage retiré)'),
        h('button', { type: 'button', onclick: (e) => { e.target.disabled = true; poster('revu', { cle }, 'Revérifié.').catch((y) => { dire.textContent = y.message; e.target.disabled = false; }); } }, 'Toujours juste'), dire);
    };

    // --- La personne
    const attribution = (g) => {
      const cle = `personne/${g.mention}`, liste = `gens-${g.mention}`, p = window.GEN.personne(g.individu); if (!g.mention) return [null, null];
      const gens = () => window.GEN.gens().filter((y) => y.id !== g.individu).map((y) => h('option', { value: `${window.GEN.nom(y)}${window.GEN.annees(y) ? `, ${window.GEN.annees(y)}` : ''} (${y.id.slice(0, 8)})` }));
      return [bouton(g.individu ? 'Choisir une autre personne' : 'Relier à une personne de l’arbre', cle), !ouvert(cle) ? null : h('div', { class: 'choisir' }, former(cle, { titre: 'De qui parle l’acte ?', bouton: 'C’est cette personne', champs: [{ nom: 'qui', label: 'Tape un nom, puis choisis dans la liste', requis: true, liste }],
        envoyer: (v) => { const m = v.qui.match(/\(([0-9a-f]{8})\)\s*$/); if (!m) throw new Error('Choisis une personne dans la liste. Si elle n’a pas encore de fiche, dis-le dans un commentaire : Claude la créera.'); return poster('affectation', { mention: g.mention, individu: m[1] }, 'Personne changée.', cle); } }), h('datalist', { id: liste }, gens()),
        p || g.individu ? h('p', { class: 'actions' }, h('button', { type: 'button', onclick: (e) => { e.target.disabled = true; poster('affectation', { mention: g.mention, individu: null }, 'L’acte n’est plus attribué à personne pour ce bloc.', cle).catch((y) => { e.target.disabled = false; e.target.after(h('span', { class: 'alerte' }, y.message)); }); } }, 'Aucune personne de l’arbre')) : null)];
    };

    // --- Ce que l'acte dit et que la fiche ne montre pas
    const dite = (d) => {
      const ici = `lue/${d.cle}`, lue = estLu(d), valeur = d.vers ?? [d.valeur, d.date, d.lieu].filter(Boolean).join(', '), erreur = h('span', { class: 'alerte' });
      return h('li', { class: 'donnee dite', 'data-cle': d.cle, onpointerenter: () => viser(d.cle), onpointerleave: () => viser(null) }, h('span', { class: 'cle' }, d.libelle.charAt(0).toUpperCase() + d.libelle.slice(1)), h('span', { class: 'valeur' }, h('span', { class: lue ? null : 'doux' }, valeur || d.dit), d.passage ? h('span', { class: 'lecture' }, d.traduits ? 'Dans la traduction : ' : 'Dans l’acte : ', h('q', {}, d.passage.replace(/\s+/g, ' '))) : null, d.motif ? h('span', { class: 'lecture' }, d.motif) : null),
        h('span', { class: 'indices' }, valeur && d.dit ? L.etiquette([d.dit, 'attention']) : null, h('span', { class: 'doux' }, d.auteur === 'Utilisateur' ? 'Noté par toi' : 'Noté par Claude')),
        h('div', { class: 'actions' }, d.id ? bouton('Corriger', ici) : null, h('button', { type: 'button', onclick: (e) => { e.target.disabled = true; poster('retrait', { cle: d.cle }, 'Retiré. L’audit en garde la trace.').catch((y) => { e.target.disabled = false; erreur.textContent = y.message; }); } }, 'Retirer'), erreur),
        aRevoir(d.cle), d.id ? former(ici, { titre: 'Ce que l’acte dit vraiment', champs: [{ nom: 'statut', label: 'Lecture', type: 'choix', options: STATUTS, valeur: d.statut }, ...(EVENEMENT.includes(d.nature) ? [] : [{ nom: 'texte', label: 'Valeur', valeur: d.valeur, si: estLu }]), { ...DATE, valeur: d.date, si: estLu }, { nom: 'lieu', label: 'Lieu', valeur: d.lieu, si: estLu }, { nom: 'passage', label: 'Les mots de l’acte', valeur: d.passage, si: estLu }, { nom: 'motif', label: 'Pourquoi', valeur: d.motif, requis: true, si: (v) => !estLu(v) }],
          envoyer: (v) => poster('donnee', { cle: d.cle, ...v }, 'Corrigé.', ici) }) : null);
    };
    /** À revérifier, mais sa ligne n'est plus sur la page (personne changée, donnée retirée) : elle se clôt quand même. */
    const orphelines = () => { const vues = new Set([...x().groupes.flatMap((g) => g.donnees), ...x().lues].map((d) => d.cle)), l = x().revoir.filter((r) => !vues.has(r.cle)); return l.length ? h('section', { class: 'personne' }, l.map((r) => aRevoir(r.cle, r.quoi))) : null; };
    /** @param {number|null} mention null : les personnes qui n'ont pas de bloc */
    const dites = (mention) => {
      const connues = new Set(groupes().map((g) => g.mention)), l = x().lues.filter((d) => mention == null ? !connues.has(d.mention) : d.mention === mention), oui = l.filter((d) => d.statut !== 'absente' && d.statut !== 'sans_objet'), non = l.filter((d) => !oui.includes(d)); if (!l.length) return null;
      const deplie = non.some((d) => ouvert(`lue/${d.cle}`) || x().revoir.some((r) => r.cle === d.cle));
      return h('div', { class: 'dites' }, oui.length ? [h('p', { class: 'doux' }, 'Aussi dans l’acte, pas sur la fiche'), h('ul', {}, oui.map(dite))] : null, non.length ? h('details', { open: deplie }, h('summary', {}, `Ce que l’acte ne dit pas (${non.length})`), h('ul', {}, non.map(dite))) : null);
    };

    // --- Ajouter
    const FORMES = (passage) => {
      const est = (...l) => (v) => l.includes(v.nature), oublie = (v) => v.mention === '+', connu = (f) => (v) => !oublie(v) && f(v), libre = (v) => !EVENEMENT.includes(v.nature) && !LIEN.includes(v.nature), champs = (v) => ['AGE', 'METIER', 'LIEU'].includes(v.nature), court = passage.replace(/\s+/g, ' ');
      return [{ nom: 'mention', label: 'De qui parle ce passage ?', type: 'choix', options: [...personnes(), ['+', 'Une personne oubliée']] }, { ...PERSONNE[0], si: oublie }, { ...PERSONNE[1], si: oublie }, { nom: 'role', label: 'Son rôle dans l’acte', type: 'choix', options: [...ROLES.filter(([r]) => r === 'temoin'), ...ROLES.filter(([r]) => r !== 'temoin')], si: oublie },
        { nom: 'nature', label: 'Ce que dit le passage', type: 'choix', options: NATURES, si: (v) => !oublie(v) }, { nom: 'vers', label: 'Qui est-ce ?', type: 'choix', options: personnes(), si: connu(est(...LIEN)) },
        { nom: 'statut', label: 'Lecture', type: 'choix', options: STATUTS.slice(0, 3), si: connu((v) => !LIEN.includes(v.nature) && !champs(v)) }, { nom: 'valeur', label: 'Valeur', valeur: court.length < 80 ? court : '', si: connu((v) => libre(v) && estLu(v)) },
        { ...DATE, si: connu((v) => EVENEMENT.includes(v.nature) && estLu(v)) }, { nom: 'lieu', label: 'Lieu', si: connu((v) => EVENEMENT.includes(v.nature) && estLu(v)) }, { nom: 'motif', label: 'Pourquoi', requis: true, si: connu((v) => !estLu(v) && !LIEN.includes(v.nature) && !champs(v)) }];
    };
    /** Depuis un passage sélectionné dans la transcription. */
    const ajouter = (passage, fermer) => formulaire(brouillons, `ajout/${passage}`, { champs: FORMES(passage), bouton: 'Ajouter', fermer, envoyer: ({ mention, vers, ...v }) => poster('ajout', mention === '+' ? v : { ...v, mention: +mention, ...(vers !== undefined && { vers: +vers }), passage }, mention === '+' ? 'Personne ajoutée à l’acte.' : 'Ajouté.', `ajout/${passage}`) });

    // --- Le texte
    /** La transcription ou la traduction, à la place du texte affiché. « avant » : ce que montrait la page quand la correction a commencé. */
    const texte = (quoi, fermer) => {
      const { acte } = x(), cle = `texte/${quoi}`, avant = brouillons.get(cle)?.avant ?? { texte: acte.texte ?? '', traduction: acte.traduction ?? '' }; if (brouillons.has(cle)) brouillons.get(cle).avant ??= avant;
      const f = formulaire(brouillons, cle, { classe: 'long', bouton: 'Enregistrer la correction', fermer,
        champs: quoi === 'texte' ? [{ nom: 'texte', label: 'Transcription, mot pour mot', type: 'long', lignes: 14, valeur: acte.texte ?? '', requis: true }, { nom: 'doutes', label: 'Doutes de lecture (vide : aucun)', type: 'long', valeur: acte.doutes ?? '' }, { nom: 'complete', label: 'L’acte est transcrit en entier', type: 'case', valeur: acte.lecture === 'complete' }]
          : [{ nom: 'langue', label: 'Langue de l’acte', valeur: acte.langue ?? '', requis: true, exemple: 'latin, polonais…' }, { nom: 'traduction', label: 'Traduction en français', type: 'long', lignes: 14, valeur: acte.traduction ?? '', requis: true }],
        envoyer: ({ complete, ...v }) => { const seul = quoi === 'texte' ? { texte: avant.texte } : { traduction: avant.traduction }; return poster('texte', { ...v, ...(complete !== undefined && { lecture: complete ? 'complete' : 'partielle' }), avant: seul }, quoi === 'texte' ? 'Transcription corrigée. L’ancienne version reste dans l’audit.' : 'Traduction enregistrée.', cle); } });
      brouillons.get(cle).avant = avant; return f;
    };
    return { corriger, formulaireDe, aRevoir, attribution, dites, orphelines, ajouter, texte, ouvert };
  };
})();
