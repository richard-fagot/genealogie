// Rubrique 7 : la liste de ses actes à gauche, un seul acte à droite, chargé quand on l'ouvre.
(() => {
  const { h, jauge, titreActe, allerA } = window.GEN, src = window.GEN_SOURCE;
  const TYPES = [['État civil', ['naissance', 'mariage', 'deces']], ['Paroisse', ['bapteme', 'mariage_religieux', 'sepulture']], ['Militaire', ['militaire']], ['Habitation', ['habitation']], ['Notaire', ['notaire']], ['Cadastre', ['cadastre']], ['Justice', ['justice']], ['Autres', ['autre']], ['Proches', ['proche']]], CONNUS = TYPES.flatMap(([, l]) => l);
  /** Un retour à la ligne de fichier texte n'est pas un paragraphe : les lignes coupées vers 70 signes sont recollées. */
  const couler = (t) => { const l = t.replace(/\r/g, '').split('\n'), long = l.filter((x) => x.trim().length > 55).length; return l.length > 4 && long > l.length / 2 ? t.replace(/\r/g, '').replace(/^-{4,}\s*$/gm, '').replace(/(\S)[ \t]*\n(?=\S)/g, (m, c, i, s) => { const debut = s.lastIndexOf('\n', i) + 1; return i - debut > 50 ? `${c} ` : m; }).replace(/\n{3,}/g, '\n\n') : t; };

  // --- Plein écran : l'acte entier se déplace dans une boîte de dialogue, image et transcription ensemble.
  const boite = h('dialog', { id: 'plein', 'aria-label': 'Acte en plein écran' }), repere = document.createComment(''); let bouton = null;
  document.body.append(boite);
  boite.addEventListener('close', () => { const a = boite.firstElementChild; if (a) repere.replaceWith(a); if (bouton) { bouton.textContent = 'Agrandir l’image'; bouton.focus(); } });
  const basculer = (e) => { if (boite.open) return boite.close(); bouton = e.currentTarget; const a = bouton.closest('.acte'); a.replaceWith(repere); boite.replaceChildren(a); bouton.textContent = 'Quitter le plein écran'; boite.showModal(); };
  addEventListener('hashchange', () => { if (boite.open) boite.close(); });

  /** depot : en local, où déposer l'image qui manque à un acte. */
  async function acte(q, titre, depot) {
    const x = (await src.lire(`actes/${q.bloc}`))[q.id], m = window.GEN.duMur(q.id), local = window.GEN.local, alt = [titre, x.date].filter(Boolean).join(', ');
    const pdf = x.images.filter((v) => /\.pdf$/.test(v.recadrage ?? v.vue)), images = x.images.filter((v) => !pdf.includes(v)), langue = { la: 'latin', nl: 'néerlandais', fr: 'français' }[x.langue] ?? x.langue, etranger = langue && langue !== 'français';
    const liens = await Promise.all(pdf.map(async (v) => h('a', { class: 'bouton', href: await src.image(v.recadrage ?? v.vue), target: '_blank', rel: 'noopener' }, 'Ouvrir le document PDF')));
    const cote = x.reference || [x.lieu, ...x.sources].filter(Boolean).join(', '), ou = x.reference ? x.sources : [];
    return h('article', { class: 'acte', id: `acte-${q.id}`, tabindex: -1 },
      h('div', { class: 'titre-ligne' }, h('div', {}, h('h3', {}, alt), h('p', { class: 'petit discret' }, cote, /^https?:/.test(x.lien ?? '') ? [cote ? ', ' : '', h('a', { href: x.lien, target: '_blank', rel: 'noopener noreferrer' }, 'voir aux archives')] : null)),
        local ? local.lienActe(q.id, q.valide) : q.valide ? h('span', { class: 'etiquette ok' }, 'Acte validé') : null),
      m?.confiance ? h('p', { class: 'petit avis-acte' }, jauge(m.confiance)) : null,
      window.GEN.arbreActe(x.arbre),
      h('div', { class: 'acte-corps' },
        h('figure', {}, images.length ? [window.GEN.visionneuse(images, alt), h('button', { type: 'button', class: 'lien', onclick: basculer }, 'Agrandir l’image')] : liens.length ? null : h('div', { class: 'sans-image' }, h('p', {}, x.imagesRetirees ? 'Image non publiée : les conditions du site d’archives ne le permettent pas.' : 'Image de l’acte non conservée : il n’en reste que la transcription.')), !images.length && !liens.length ? depot?.(+q.id) : null, liens, ou.length ? h('p', { class: 'ou discret' }, `Où le retrouver : ${ou.join(' ; ')}`) : null),
        h('div', { class: 'acte-textes' },
          h('div', {}, h('h4', {}, etranger ? `Transcription (${langue})` : 'Transcription'), x.texte ? h('div', { class: 'transcription', lang: etranger ? '' : null }, couler(x.texte)) : null, x.sansTranscription ? h('p', { class: 'note-lecture' }, `Transcription impossible : ${x.sansTranscription}`) : x.texte ? null : h('p', { class: 'note-lecture' }, 'Transcription à faire.')),
          etranger ? h('div', {}, h('h4', {}, 'Traduction'), x.traduction ? h('div', { class: 'transcription' }, couler(x.traduction)) : h('p', { class: 'discret' }, 'Traduction à faire.'), x.traduction && x.traduitPar ? h('p', { class: 'petit discret' }, `Traduction : ${x.traduitPar}`) : null) : null,
          x.doutes || (x.lecture === 'partielle' && !x.sansTranscription) ? h('div', { class: 'doutes-lecture' }, h('h4', {}, 'Doutes de lecture'), x.lecture === 'partielle' ? h('p', {}, 'Lecture partielle.') : null, x.doutes ? h('p', {}, x.doutes) : null) : null,
          local?.doute?.(q.id), x.signatures?.length ? h('div', {}, h('h4', {}, 'Autres signatures'), h('ul', { class: 'signatures' }, await Promise.all(x.signatures.map((s) => window.GEN.signature(s))))) : null)));
  }

  /** Pose aussi c.ouvrir(cle, {aller}) : une cle est un numéro d'acte ou, en local, un carré sans acte. */
  window.GEN.rubriques.documents = (c) => {
    const { p, x, suivi, depots, cible, aValider, nommer, typeActe } = c, AUTRE = 'autre-document', liste = h('dl', { class: 'liste-actes' }), droite = h('div', { class: 'acte-ouvert' }), manquants = () => (suivi?.carres() ?? []).filter((k) => !k.actes.length);
    const de = new Map(x.preuves.map((q) => [q.id, q])), type = (q) => { const e = q.groupe !== 'proche' && suivi?.element(q.id); return e ? (CONNUS.includes(e) ? e : 'autre') : q.groupe; };
    let choisi = null, tour = 0;
    const ligne = (cle, etat, nom, date) => h('button', { type: 'button', class: 'ligne-acte', 'data-cle': cle, 'aria-pressed': String(cle === choisi), onclick: () => ouvrir(cle, { garder: true }) }, h('i', { class: 'puce', 'data-etat': etat, 'aria-hidden': 'true' }), h('span', {}, nom, h('span', { class: 'saut' }, { valide: ', validé', 'a-valider': ', à valider' }[etat] ?? '')), h('span', { class: 'quand' }, date));
    const peindre = () => liste.replaceChildren(...TYPES.flatMap(([titre, l]) => {
      const trous = manquants().filter((k) => l.includes(CONNUS.includes(k.element) ? k.element : 'autre')), actes = x.preuves.filter((q) => l.includes(type(q))); if (!trous.length && !actes.length) return [];
      return [h('dt', {}, titre), h('dd', {}, actes.map((q) => ligne(q.id, c.etat(q.id), nommer(q.id, 'liste'), String(window.GEN.duMur(q.id)?.an ?? 'sans date'))), trous.map((k) => ligne(k.cle, suivi.etat(k), suivi.nom(k), depots?.mot({ element: k.element, avec: k.avec?.id, libelle: k.ajoute ? k.nom : undefined }) ?? suivi.mot(k))))];
    }));
    async function ouvrir(cle, { aller = false, garder = false } = {}) {
      choisi = String(cle); const moi = ++tour, q = de.get(choisi), k = !q && manquants().find((y) => y.cle === choisi);
      for (const b of gauche.querySelectorAll('.ligne-acte')) b.setAttribute('aria-pressed', String(b.dataset.cle === choisi));
      // L'adresse suit l'acte ouvert : on y revient après l'avoir vérifié.
      if (q && (aller || garder)) history.replaceState(null, '', `#/personne/${p.id}/${q.id}`);
      if (aller) allerA('documents');
      const n = q ? await acte(q, q.groupe === 'proche' ? titreActe({ type: window.GEN.duMur(q.id)?.type ?? '', de: q.de.map((i) => window.GEN.nom(window.GEN.personne(i))) }) : typeActe(q.id), depots && ((n) => depots.zone({ acte: n }))).catch(() => h('p', { class: 'alerte acte' }, `Acte A${q.id} illisible.`)) : k ? suivi.panneau(k, () => { peindre(); return ouvrir(k.cle); }) : choisi === AUTRE && depots ? h('article', { class: 'acte manquant', tabindex: -1 }, h('div', {}, h('h3', {}, 'Déposer un autre document'), h('p', { class: 'petit discret' }, 'Claude trouve son type et le classe.')), depots.zone()) : h('p', { class: 'acte discret' }, 'Cet acte n’est pas sur cette fiche.');
      if (moi === tour) { droite.replaceChildren(n); depots?.rafraichir(); }
    }
    const gauche = h('div', { class: 'gauche' }, liste, depots ? h('button', { type: 'button', class: 'ligne-acte autre-depot', 'data-cle': AUTRE, 'aria-pressed': 'false', onclick: () => ouvrir(AUTRE) }, 'Déposer un autre document') : null);
    c.ouvrir = ouvrir; peindre(); if (depots) depots.change = peindre;
    const premier = cible && (de.has(String(cible)) || manquants().some((k) => k.cle === cible) || (depots && cible === AUTRE)) ? cible : aValider[0]?.id ?? x.preuves[0]?.id ?? manquants()[0]?.cle ?? (depots && AUTRE);
    c.pret = premier ? ouvrir(premier) : Promise.resolve();
    return h('section', { id: 'documents', tabindex: -1 }, h('h2', {}, 'Documents de preuve'), depots?.suivis, premier ? h('div', { class: 'documents' }, gauche, droite) : h('p', { class: 'discret' }, 'Aucun document pour l’instant.'));
  };
})();
