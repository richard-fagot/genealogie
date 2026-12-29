// Version locale seulement : un acte à vérifier. Image à gauche, transcription à droite, données dessous ; survoler une donnée l'éclaire partout.
(() => {
  const { h, paragraphes } = window.GEN, src = window.GEN_SOURCE, L = window.GEN.local;
  const pluriel = (n, t) => `${n} ${t}${n > 1 ? 's' : ''}`;
  /** Une ligne coupée par un fichier texte n'est pas un paragraphe. Même longueur que l'original : les positions restent justes. */
  const couler = (t) => { const l = t.split('\n'), long = l.filter((x) => x.trim().length > 55).length; return l.length > 4 && long > l.length / 2 ? t.replace(/[ \t\r]*\n(?=\S)/g, (m, i) => i - t.lastIndexOf('\n', i - 1) > 50 ? ` ${'\u200b'.repeat(m.length - 1)}` : m) : t; };

  /** Par acte : ce qui est tapé, et où l'on en était, quand une correction redessine la page. */
  const TAPES = new Map(), PLACE = new Map();

  async function acte(n) {
    let [x, , report, oublis] = await Promise.all([src.acte(n), L.charger('actes'), L.reportActe(n), L.oublis(n)]), survol = null, fixe = null, annulable = null;
    const texte = x.acte.texte ?? '', id = x.acte.id, audit = L.blocAudit({ acte: id }), titre = L.titre(id); L.voir({ acte: id });
    const tapes = TAPES.get(id) ?? new Map(), place = PLACE.get(id); TAPES.set(id, tapes); PLACE.delete(id);
    const donnees = () => x.groupes.flatMap((g) => g.donnees), trouver = (cle) => donnees().find((d) => d.cle + d.valeur === cle) ?? x.lues.find((d) => d.cle === cle);

    // --- Image
    const cadres = {}; for (const { vue, zone: [g, t, l, H] } of x.reperes) { const c = cadres[vue]; cadres[vue] = c ? [Math.min(c[0], g), Math.min(c[1], t), Math.max(c[2], g + l), Math.max(c[3], t + H)] : [g, t, g + l, t + H]; }
    for (const [v, [g, t, d, b]] of Object.entries(cadres)) { const G = Math.max(0, g - 2), T = Math.max(0, t - 2); cadres[v] = [G, T, Math.min(100, d + 2) - G, Math.min(100, b + 2) - T]; }
    const pdf = x.images.filter((v) => /\.pdf$/.test(v.vue ?? v.recadrage)), images = x.images.filter((v) => !pdf.includes(v)), visionneuse = images.length ? window.GEN.visionneuse(images, `${titre}, ${x.acte.date ?? ''}`, cadres) : null;
    const liens = await Promise.all(pdf.map(async (v) => h('a', { class: 'bouton', href: await src.image(v.vue ?? v.recadrage), target: '_blank', rel: 'noopener' }, 'Ouvrir le document PDF')));

    // --- Transcription, découpée à chaque début ou fin de passage
    const corps = h('div', { class: 'transcription', tabindex: 0, 'aria-label': 'Transcription' }), traduit = x.acte.traduction ?? '', traduction = traduit ? h('div', { class: 'transcription', hidden: !place?.traduite, tabindex: 0, 'aria-label': 'Traduction' }) : null;
    const ecrire = () => { decouper(corps, texte, 'passages', (f) => !f.cle); if (traduction) decouper(traduction, traduit, 'traduits', (f) => f.cle === 'acte/traduction'); eclairer(survol ?? fixe, false); };
    /** quels : « passages » de l'original, ou « traduits », trouvés dans la traduction. */
    function decouper(corps, texte, quels, deLui) {
      const coupes = new Set([0, texte.length]), P = donnees().flatMap((d) => (d[quels] ?? []).map(([a, b]) => ({ a, b, cle: d.cle + d.valeur }))).concat(x.lues.flatMap((d) => (d[quels] ?? []).map(([a, b]) => ({ a, b, cle: d.cle })))), C = x.commentaires.filter((f) => f.extrait && deLui(f) && f.debut != null && !f.regle).map((f) => ({ a: f.debut, b: f.debut + f.extrait.length, id: f.id }));
      for (const p of [...P, ...C]) coupes.add(p.a).add(p.b); const l = [...coupes].sort((a, b) => a - b), vu = couler(texte);
      corps.replaceChildren(...l.slice(0, -1).map((a, i) => { const b = l[i + 1], ici = P.filter((p) => p.a <= a && p.b >= b).sort((p, q) => (p.b - p.a) - (q.b - q.a)), c = C.find((p) => p.a <= a && p.b >= b); return Object.assign(h('span', { 'data-d': a, class: [ici.length && 'passage', c && 'commente'].filter(Boolean).join(' ') || null, title: c ? 'Passage commenté' : null }, vu.slice(a, b)), { cles: ici.map((p) => p.cle) }); }));
    }
    for (const zone of [corps, traduction].filter(Boolean)) { zone.addEventListener('pointerover', (e) => { const c = e.target.cles?.[0]; if (c && !e.buttons) viser(c); }); zone.addEventListener('pointerleave', () => viser(null)); }

    // --- Surbrillance commune
    function eclairer(cle, suivre = true) {
      const d = cle && trouver(cle); visionneuse?.eclairer(d ? d.zones : [], suivre); let premier = null;
      for (const zone of [corps, traduction].filter(Boolean)) for (const s of zone.children) { const oui = !!d && s.cles.includes(cle); s.classList.toggle('eclaire', oui); if (oui && !zone.hidden) premier ??= s; }
      for (const r of liste.querySelectorAll('.donnee')) r.classList.toggle('eclaire', !!d && r.dataset.cle === cle);
      if (premier && suivre) { const c = colonne.getBoundingClientRect(), p = premier.getBoundingClientRect(); if (p.top < c.top || p.bottom > c.bottom) colonne.scrollTop += p.top - c.top - c.height / 3; }
    }
    const viser = (cle) => { if (cle === survol) return; survol = cle; eclairer(cle ?? fixe); };

    // --- Envois
    const info = h('p', { class: 'message', role: 'status' });
    async function envoyer(quoi, o = {}) {
      info.className = 'message'; info.replaceChildren(); page.setAttribute('aria-busy', 'true');
      const foyer = document.activeElement?.closest('.donnee')?.dataset.cle, bouton = document.activeElement?.dataset?.action;
      try { x = await src.envoyer(quoi, { id, ...o }); L.remplacer(x); audit.relire();
        if (quoi === 'verification') {
          src.oublier(); window.GEN.recharger().then(() => L.actualiser()).then(() => { if (page.isConnected) decider(); }).catch(() => {}); const { retirees = [] } = x.change ?? {};
          if (retirees.length) info.replaceChildren(`Plus validé${retirees.length > 1 ? 's' : ''} : ${L.noms(retirees, 9)}.`);
        }
        if (quoi === 'avis' && x.change?.defait) { src.oublier(); window.GEN.recharger().then(() => L.actualiser()).catch(() => {}); }
        peindre(); return true; }
      catch (e) { info.className = 'message alerte'; info.replaceChildren(e.message, ...(e.statut === 409 ? [' ', h('button', { type: 'button', onclick: () => location.reload() }, 'Relire l’acte')] : [])); return false; }
      finally { page.removeAttribute('aria-busy'); if (foyer && bouton) [...liste.querySelectorAll('.donnee')].find((r) => r.dataset.cle === foyer)?.querySelector(`[data-action=${bouton}]`)?.focus({ preventScroll: true }); }
    }
    /** Claude relit à côté : on demande où il en est, sans jamais redessiner une page où l’utilisateur écrit peut-être. */
    let suivi = false;
    async function suivre() {
      if (suivi) return; suivi = true; const dit = (alerte, ...t) => { info.className = `message ${alerte ? 'alerte' : ''}`; info.replaceChildren(...t); };
      let y = x;
      while (['en_cours', 'en_file'].includes(y.relecture?.etat)) {
        dit(false, y.relecture.etat === 'en_cours' ? 'Transmis. Claude relit l’acte : tu peux continuer, la réponse arrivera ici.' : 'Transmis. Claude relira cet acte dès qu’il aura fini le précédent.');
        await new Promise((ok) => setTimeout(ok, 4000)); if (!info.isConnected) { suivi = false; return; }
        try { y = await src.acte(id); } catch { /* le site redémarre : on redemande */ }
      }
      suivi = false;
      if (y.relecture?.etat === 'echec') return dit(true, `Claude n’a pas pu répondre (${y.relecture.raison}). Ton commentaire est gardé. `, h('button', { type: 'button', onclick: async () => { if (await envoyer('relance')) suivre(); } }, 'Réessayer'));
      if (!y.relecture) return dit(false, 'Transmis. La relecture automatique est arrêtée : dis « traite mes commentaires » à Claude.');
      dit(false, 'Claude a répondu. ', h('button', { type: 'button', onclick: () => location.reload() }, 'Afficher la réponse'));
    }
    /** decision absente : chaque donnée porte la sienne, pour rendre l'état d'avant. */
    const verifier = (l, decision) => envoyer('verification', { decisions: l.map((d) => ({ cle: d.cle, valeur: d.valeur, decision: decision === undefined ? d.decision : decision })) });
    const photo = (l) => l.map((d) => ({ cle: d.cle, valeur: d.valeur, decision: d.etat }));
    const saisie = (invite, o, fermer) => {
      const memoire = JSON.stringify(o), neuf = !tapes.has(memoire); if (neuf) tapes.set(memoire, ''); const quitter = () => { tapes.delete(memoire); fermer(); };
      const champ = h('textarea', { rows: 2, required: true, 'aria-label': invite, placeholder: invite, oninput: (e) => tapes.set(memoire, e.target.value) }); champ.value = tapes.get(memoire);
      if (neuf) queueMicrotask(() => champ.focus({ preventScroll: true }));
      return h('form', { class: 'saisie', onsubmit: async (e) => { e.preventDefault(); if (await envoyer('commentaire', { ...o, texte: champ.value })) quitter(); } }, champ, h('div', { class: 'actions' }, h('button', { class: 'principal' }, 'Garder ce commentaire'), h('button', { type: 'button', onclick: quitter }, 'Fermer')));
    };

    // --- Commenter un passage sélectionné
    const pied = h('div', { class: 'pied', hidden: true }), fermerPied = () => { pied.hidden = true; pied.replaceChildren(); };
    const position = (noeud, i) => { const s = (noeud.nodeType === 3 ? noeud.parentElement : noeud).closest?.('[data-d]'); return s ? +s.dataset.d + (noeud.nodeType === 3 ? i : 0) : null; };
    /** Le formulaire prend la place du texte, à côté de l'image : le passage choisi reste cité au-dessus. */
    const ajouterIci = (passage) => { fermerPied(); ouvrirAtelier(h('p', { class: 'extrait' }, `« ${passage.length > 300 ? `${passage.slice(0, 300)}…` : passage} »`), C.ajouter(passage, fermerAtelier)); };
    /** @param zone élément où l'on sélectionne @param source son texte exact @param cle absent pour la transcription */
    const commenter = (o) => { pied.hidden = false; pied.replaceChildren(h('p', { class: 'extrait' }, `« ${o.extrait.length > 160 ? `${o.extrait.slice(0, 160)}…` : o.extrait} »`), saisie('Ton commentaire sur ce passage', o, fermerPied)); };
    const selectionner = (zone, source, cle) => {
      const s = getSelection(); if (!s.rangeCount || s.isCollapsed || !zone.contains(s.anchorNode) || !zone.contains(s.focusNode)) return; const r = s.getRangeAt(0); let a = position(r.startContainer, r.startOffset), b = position(r.endContainer, r.endOffset); b ??= a + s.toString().length;
      if (a == null || b <= a) return; while (/\s/.test(source[a]) && a < b) a++; while (b > a && /\s/.test(source[b - 1])) b--; if (b <= a) return;
      pied.hidden = false; const o = { debut: a, extrait: source.slice(a, b), ...(cle && { cle }) };
      pied.replaceChildren(h('button', { type: 'button', class: 'principal', onclick: () => commenter(o) }, 'Commenter ce passage'), ...(cle === 'acte/doutes' ? [] : [' ', h('button', { type: 'button', onclick: () => ajouterIci(o.extrait) }, 'Ajouter une donnée')]));
    };
    const selectionnable = (zone, source, cle) => { const f = () => selectionner(zone, source, cle); zone.addEventListener('pointerup', () => setTimeout(f)); zone.addEventListener('keyup', (e) => { if (e.shiftKey || e.key === 'Shift') f(); }); return zone; };
    selectionnable(corps, texte); if (traduction) selectionnable(traduction, traduit, 'acte/traduction');

    // --- Données
    const ouverts = new Set(), liste = h('div', { class: 'donnees' });
    const C = L.correction({ id, x: () => x, brouillons: tapes, lister: () => lister(), viser, avantDeRedessiner: (dit) => PLACE.set(id, { dit, fixe, haut: colonne.scrollTop, traduite: !!traduction && !traduction.hidden }) });
    const affectation = (g) => g.donnees.find((d) => d.cle.endsWith('/personne')), aJuger = (l) => l.filter((d) => !d.etat && !d.suspendu);
    const PRONOM = { M: 'lui', F: 'elle' }, plat = (t) => window.GEN.plat(t).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    /** Juger, commenter, et les discussions de cette donnée. ici : la place du formulaire, car un lien paraît dans deux blocs. */
    const gestes = (d, ici, oui, non, invite, plus) => {
      const ouvert = ouverts.has(ici), fermer = () => { ouverts.delete(ici); lister(); };
      const bouton = (t, etat, action) => h('button', { type: 'button', 'data-action': action, 'aria-pressed': String(d.etat === etat), class: etat, onclick: async () => { const pose = d.etat !== etat; if (pose && etat === 'conteste') ouverts.add(ici); else if (!tapes.get(JSON.stringify({ cle: d.cle }))) { ouverts.delete(ici); tapes.delete(JSON.stringify({ cle: d.cle })); } if (!await verifier([d], pose ? etat : null)) ouverts.delete(ici); } }, t);
      return [h('div', { class: 'actions' }, d.suspendu ? null : [bouton(oui, 'valide', 'juste'), bouton(non, 'conteste', 'faux')], h('button', { type: 'button', 'data-action': 'commenter', 'aria-expanded': String(ouvert), onclick: () => { ouvert ? ouverts.delete(ici) : ouverts.add(ici); lister(); } }, 'Commenter'), d.cle.startsWith('acte/t') ? h('button', { type: 'button', 'data-action': 'corriger', onclick: () => { corrigerTexte(d.cle === 'acte/traduction' ? 'traduction' : 'texte'); colonne.scrollIntoView({ block: 'center' }); } }, 'Corriger') : C.corriger(d, ici), plus, d.suspendu ? null : h('button', { type: 'button', 'data-action': 'avis', title: 'Claude étudie la question sans connaître ta réponse, puis te dit ce qu’il en pense', disabled: ['pret', 'en_cours'].includes(L.conseil.dernier(x.avis, d.cle)?.etat), onclick: () => envoyer('avis', { geste: 'demander', cle: d.cle, valeur: d.valeur }) }, 'Demander un avis')),
        C.aRevoir(d.cle), C.formulaireDe(d, ici),
        ouvert ? saisie(d.etat === 'conteste' ? invite : `Ton commentaire : ${d.libelle.toLowerCase()}`, { cle: d.cle }, fermer) : null];
    };
    /** Ce que l'acte écrit d'abord, ce que le site en comprend dessous. Un lien nomme la personne par sa fiche, puis cite l'acte. */
    const contenu = (d) => {
      if (!d.mots && d.motsTraduits) return [d.texte, h('span', { class: 'lecture' }, 'Dans la traduction : ', h('q', {}, d.motsTraduits))];
      const cite = d.mots && plat(d.mots) !== plat(d.texte) ? `« ${d.mots} »` : null; if (!cite) return [d.texte];
      return d.vers && !/^fait/.test(d.cle) ? [d.texte, h('span', { class: 'lecture' }, 'Dans l’acte : ', h('q', {}, d.mots))] : [h('span', { class: 'mots' }, cite), h('span', { class: 'lecture' }, `Compris : ${d.texte}`)];
    };
    const ligne = (d, rang, filsIci) => {
      const cle = d.cle + d.valeur;
      return h('li', { class: `donnee ${d.suspendu ? 'suspendu' : d.etat ?? ''}`, 'data-cle': cle, onpointerenter: () => viser(cle), onpointerleave: () => viser(null), onfocusin: () => viser(cle), onfocusout: () => viser(null) },
        h('span', { class: 'cle' }, d.libelle), h('button', { type: 'button', class: 'valeur', 'data-action': 'voir', 'aria-pressed': String(fixe === cle), title: 'Garder en surbrillance', onclick: () => { fixe = fixe === cle ? null : cle; if (fixe && traduction) montrer(d.traduits?.length > 0 ? traduction : d.passages.length ? corps : null); lister(); eclairer(cle); } }, contenu(d)),
        h('span', { class: 'indices' }, d.suspendu ? h('span', { class: 'doux' }, x.rejete ? 'Acte écarté' : 'Attend la bonne personne') : null, d.modifiee ? L.etiquette(['Modifiée depuis ta validation', 'attention']) : null, L.conseil.marque(x.avis, d.cle), d.absents ? h('span', { class: 'regard' }, `Absent du texte : ${d.absents.join(', ')}`) : null,
          !d.passages.length && !d.traduits && !d.cle.startsWith('acte/t') ? h('span', { class: 'doux' }, d.vers && !/^fait/.test(d.cle) ? 'Passage non repéré : lien peut-être déduit' : 'Passage non repéré') : null, d.note ? h('span', { class: 'doux' }, d.note) : null),
        gestes(d, `${rang}@${cle}`, 'Juste', 'Faux', 'Qu’est-ce qui est faux ? (tu peux aussi fermer)'), filsIci.length ? h('ul', { class: 'fils' }, filsIci.map((f) => fil(f, false))) : null);
    };
    /** De qui parle ce bloc, et pourquoi : se juge à part de ce que l'acte écrit. */
    const attribuer = (g, d, rang, filsIci) => {
      const [choisir, choix] = C.attribution(g), lui = PRONOM[window.GEN.personne(g.individu)?.s] ?? 'cette personne', cle = d.cle + d.valeur;
      return h('div', { class: `donnee affectation ${d.etat ?? ''}`, 'data-cle': cle, onpointerenter: () => viser(cle), onpointerleave: () => viser(null) },
        h('p', { class: 'raison' }, window.GEN.jauge({ niveau: { prouve: 'forte', probable: 'moyenne' }[d.affectation.confiance] ?? 'faible' }, { quoi: 'Bonne personne : confiance' }), h('span', {}, d.affectation.raison)),
        h('span', { class: 'indices' }, d.modifiee ? L.etiquette(['Nouvelle personne proposée', 'attention']) : null, L.conseil.marque(x.avis, d.cle), d.etat === 'conteste' ? L.etiquette(['Claude cherche de qui il s’agit', 'info']) : null),
        gestes(d, `${rang}@${cle}`, `C’est bien ${lui}`, `Ce n’est pas ${lui}`, 'Qui est-ce, à ton avis ? (facultatif, tu peux fermer)', choisir), choix, filsIci.length ? h('ul', { class: 'fils' }, filsIci.map((f) => fil(f, false))) : null);
    };
    const lister = () => {
      liste.replaceChildren(...x.groupes.map((g, rang) => {
        const reste = aJuger(g.donnees), p = affectation(g), vus = new Set(), filsDe = (d) => { if (vus.has(d.cle)) return []; vus.add(d.cle); return x.commentaires.filter((f) => f.cle === d.cle && !f.extrait); };
        return h('section', { class: `personne ${window.GEN.personne(g.individu) ? window.GEN.branche(g.individu) : ''} ${g.etat}` },
          h('header', {}, h('h3', {}, window.GEN.personne(g.individu) ? h('a', { href: `#/personne/${g.individu}` }, g.nom) : g.nom), h('span', { class: 'doux' }, [g.role, g.mention && !g.individu && 'pas dans l’arbre'].filter(Boolean).join(', ')), g.etat === 'valide' ? L.etiquette(['Vérifié', 'ok']) : null, reste.length > 1 ? h('button', { type: 'button', onclick: () => verifier(reste, 'valide') }, `Tout est juste (${reste.length})`) : null),
          p ? attribuer(g, p, rang, filsDe(p)) : null, h('ul', {}, g.donnees.filter((d) => d !== p).map((d) => ligne(d, rang, filsDe(d)))), g.mention ? C.dites(g.mention) : null, !p && g.mention ? (([b, f]) => [h('p', { class: 'actions' }, b), f])(C.attribution(g)) : null);
      }), ...[C.dites(null), C.orphelines()].filter(Boolean));
      const c = survol ?? fixe; if (c) for (const r of liste.querySelectorAll('.donnee')) r.classList.toggle('eclaire', r.dataset.cle === c);
    };

    // --- Discussions
    const discussions = h('section', { class: 'bloc', id: 'discussions', tabindex: -1 });
    const nom = (cle) => { const g = x.groupes.find((q) => q.donnees.some((d) => d.cle === cle)), d = g?.donnees.find((q) => q.cle === cle); return d ? `${g.nom}, ${d.libelle.toLowerCase()} : ${d.texte}` : 'Donnée retirée ou modifiée depuis'; };
    /** Une discussion. sujet : rappeler sur quoi elle porte, inutile sous la donnée elle-même. */
    const fil = (f, sujet = true) => { const zone = h('div', {}), dernier = f.messages.at(-1), brouillon = !dernier.transmis; const repondre = () => zone.replaceChildren(saisie('Ta réponse', { fil: f.id }, () => zone.replaceChildren()));
      return h('li', { class: f.regle ? 'regle' : null }, L.etiquette(f.regle ? ['Réglé', 'ok'] : brouillon ? ['Pas transmis', 'attention'] : f.messages.every((m) => m.auteur === 'Claude') ? ['Avis de Claude', 'neutre'] : dernier.auteur === 'Claude' ? ['Claude a répondu', 'info'] : ['Transmis', 'neutre']), h('div', {}, !sujet ? null : h('p', { class: 'extrait' }, f.extrait ? `${{ 'acte/doutes': 'Doute de lecture : ', 'acte/traduction': 'Traduction : ' }[f.cle] ?? ''}« ${f.extrait} »` : f.cle ? nom(f.cle) : 'Acte entier'),
        f.messages.map((m) => h('div', { class: `bulle ${m.auteur === 'Claude' ? 'claude' : ''}` }, h('strong', {}, m.auteur === 'Claude' ? 'Claude' : 'Toi'), paragraphes(m.texte), m.transmis ? null : h('button', { type: 'button', class: 'lien', onclick: () => envoyer('effacement', { commentaire: m.id }) }, 'Effacer'))),
        h('div', { class: 'actions' }, f.regle ? null : h('button', { type: 'button', onclick: repondre }, f.messages.every((m) => m.auteur === 'Claude') ? 'Répondre' : 'Ajouter'), f.messages.every((m) => m.auteur === 'Claude') || (brouillon && f.messages.length === 1) ? null : h('button', { type: 'button', onclick: () => envoyer('reglement', { commentaire: f.id, regle: !f.regle }) }, f.regle ? 'Rouvrir' : 'C’est réglé')), zone)); };
    const discuter = () => {
      const cles = new Set(donnees().map((d) => d.cle)), restants = x.commentaires.filter((f) => f.extrait || !f.cle || !cles.has(f.cle)), ailleurs = x.commentaires.length - restants.length;
      const general = h('div', {});
      discussions.replaceChildren(...[h('h2', {}, 'Commentaires'), ailleurs ? h('p', { class: 'doux' }, `${pluriel(ailleurs, 'autre discussion').replace('autre discussions', 'autres discussions')} plus haut, sous la donnée concernée.`) : null, restants.length ? h('ul', { class: 'journal' }, restants.map((f) => fil(f))) : ailleurs ? null : h('p', { class: 'doux' }, 'Sélectionne un passage de la transcription, de la traduction ou des doutes, ou « Commenter » sur une donnée.'), h('p', { class: 'actions' }, h('button', { type: 'button', onclick: () => general.replaceChildren(saisie('Ton commentaire sur l’acte entier', {}, () => general.replaceChildren())) }, 'Commenter l’acte entier')), general].filter(Boolean));
    };

    // --- Barre de décision
    const barre = h('section', { class: 'decision', 'aria-label': 'Vérification de l’acte' }), effet = h('div', { class: 'effet' });
    /** Ce que la validation change dans l'arbre, dit avant le clic, puis après. */
    const annoncer = () => {
      const { place, validees, indices, doutes } = x.portee, qui = (l) => l.map((p, i) => [i ? (i === l.length - 1 ? ' et ' : ', ') : '', window.GEN.personne(p.id) ? h('a', { href: `#/personne/${p.id}` }, p.nom) : p.nom, p.fratrie ? h('span', { class: 'doux' }, ' (fratrie : une fiche, mais pas dans l’éventail)') : null]), fini = x.valide;
      effet.replaceChildren(...[fini ? null : h('p', {}, window.GEN.jauge(x.confiance)), doutes.length && !fini ? h('div', { class: 'note-lecture doutes' }, h('strong', {}, 'Acte candidat'), h('ul', {}, doutes.map((d) => h('li', {}, d)))) : null,
        place.length && !fini && !x.rejete ? h('p', {}, 'Valider cet acte place dans l’arbre : ', qui(place), '.', indices.length ? h('span', { class: 'doux' }, ` Avec ${indices.length > 1 ? 'des liens que' : 'un lien que'} seuls des indices soutiennent : ${indices.join(' ; ')}.`) : null) : null,
        validees.length ? h('p', {}, 'Dans l’arbre avec cet acte : ', qui(validees), '.') : null].filter(Boolean));
    };
    const decider = () => {
      annoncer();
      const file = L.actes(), rang = file.findIndex((y) => y.id === id), reste = [...new Map(aJuger(donnees()).map((d) => [d.cle + d.valeur, d])).values()], affectees = donnees().filter((d) => d.cle.endsWith('/personne')), brouillons = x.commentaires.flatMap((f) => f.messages).filter((m) => !m.transmis).length, fini = x.valide, revoir = x.revoir.length, manques = (file[rang]?.alertes ?? 0) - revoir, reserves = !fini || x.rejete ? [] : [x.acte.lecture === 'partielle' && 'transcription incomplète', revoir && `${pluriel(revoir, 'donnée')} à revérifier`, manques > 0 && `${manques} à résoudre`].filter(Boolean), nouvelles = reste.length ? [] : x.portee.ajoutees;
      const suivant = file.slice(rang + 1).find(L.pret) ?? file.find((y) => y.id !== id && L.pret(y)), precedent = rang > 0 ? file[rang - 1] : null;
      barre.className = `decision ${reserves.length ? 'a-completer' : fini ? 'ok' : ''}`;
      barre.replaceChildren(h('div', { class: 'rang' }, h('p', { class: 'valider' }, x.rejete ? 'Acte écarté' : fini ? (reserves.length ? 'Acte validé, à compléter' : 'Acte validé') : `${x.valides + x.contestees} sur ${x.total} vérifiées`, x.contestees && !x.rejete ? h('small', {}, ` ${pluriel(x.contestees, 'contestée')}`) : null, x.rejete ? h('small', {}, ' Il ne concerne pas la famille') : null, reserves.length ? h('small', {}, ` ${reserves.join(', ')}`) : null),
        h('div', { class: 'actions' }, reste.length ? h('button', { type: 'button', class: 'principal', onclick: async () => { const l = photo(reste); if (await verifier(reste, 'valide')) { annulable = l; decider(); } } }, x.portee.doutes.length ? 'Doute levé : valider l’acte' : x.valides || x.contestees ? `Valider le reste (${reste.length})` : 'Valider tout l’acte') : null,
          nouvelles.length ? h('button', { type: 'button', class: 'principal', onclick: () => { const ids = new Set(nouvelles.map((p) => p.id)); verifier(x.groupes.filter((g) => ids.has(g.individu)).flatMap((g) => g.donnees.filter((d) => d.etat === 'valide')), 'valide'); } }, `Valider ${L.noms(nouvelles)}`) : null,
          annulable ? h('button', { type: 'button', onclick: async () => { const l = annulable; annulable = null; await verifier(l); } }, 'Annuler') : x.rejete ? h('button', { type: 'button', onclick: () => verifier(affectees, null) }, 'Reprendre cet acte') : fini ? h('button', { type: 'button', onclick: () => verifier(donnees(), null) }, 'Annuler la validation') : null,
          affectees.length && !fini && !x.rejete ? h('button', { type: 'button', title: 'Aucune des personnes citées n’est de la famille. L’acte et sa transcription restent.', onclick: async () => { const l = photo(affectees); if (await verifier(affectees, 'conteste')) { annulable = l; decider(); } } }, 'Cet acte ne concerne pas la famille') : null,
          brouillons ? h('button', { type: 'button', class: 'principal', onclick: async () => { if (await envoyer('transmission')) suivre(); } }, `Transmettre ${pluriel(brouillons, 'commentaire')}`) : null),
        h('nav', { class: 'actions', 'aria-label': 'Actes à vérifier' }, h('a', { class: 'bouton', href: '#/valider/actes' }, 'Liste'), precedent ? h('a', { class: 'bouton', href: `#/acte/${precedent.id}`, 'aria-label': `Précédent : ${L.titre(precedent.id)}` }, 'Précédent') : null, suivant ? h('a', { class: 'bouton', href: `#/acte/${suivant.id}`, 'aria-label': `Suivant : ${L.titre(suivant.id)}` }, 'Suivant') : null)), info);
    };

    // --- Mise en page
    const onglets = traduction ? [[`Transcription (${x.acte.langue})`, corps], ['Traduction', traduction]].map(([t, zone]) => [h('button', { type: 'button', 'aria-pressed': String((zone === traduction) === !!place?.traduite), onclick: () => montrer(zone) }, t), zone]) : [];
    /** zone : le texte où se lit la donnée ; null, on ne change rien. */
    function montrer(voulue) { if (voulue) for (const [b, zone] of onglets) { zone.hidden = zone !== voulue; b.setAttribute('aria-pressed', String(zone === voulue)); } }
    const doutes = x.acte.doutes ? h('div', { class: 'note-lecture doutes' }, h('strong', {}, 'Doutes de lecture'), selectionnable(h('p', { tabindex: 0, 'data-d': 0 }, x.acte.doutes), x.acte.doutes, 'acte/doutes'), h('button', { type: 'button', onclick: () => commenter({ debut: 0, extrait: x.acte.doutes, cle: 'acte/doutes' }) }, 'Commenter ce doute')) : null;
    const colonne = h('div', { class: 'defilant' }, x.acte.sans_transcription ? h('p', { class: 'note-lecture impossible' }, `Transcription impossible : ${x.acte.sans_transcription}`) : null, corps, traduction, doutes, x.acte.lecture === 'partielle' ? h('p', { class: 'note-lecture' }, 'Lecture partielle.') : null);
    // --- Corriger le texte : le formulaire prend la place du texte, à côté de l'image.
    if (traduction) corps.hidden = !!place?.traduite;
    const atelier = h('div', { class: 'defilant', hidden: true }), fermerAtelier = () => { atelier.hidden = true; atelier.replaceChildren(); colonne.hidden = false; };
    const ouvrirAtelier = (...l) => { colonne.hidden = true; atelier.hidden = false; atelier.replaceChildren(...l); atelier.scrollTop = 0; };
    const corrigerTexte = (quoi) => { fermerPied(); ouvrirAtelier(C.texte(quoi, fermerAtelier), ...(quoi === 'texte' && !traduction ? [h('p', {}, h('button', { type: 'button', class: 'lien', onclick: () => { tapes.delete('texte/texte'); corrigerTexte('traduction'); } }, 'Cet acte est dans une autre langue : ajouter sa traduction'))] : [])); };
    const outils = h('button', { type: 'button', onclick: () => corrigerTexte(traduction && !traduction.hidden ? 'traduction' : 'texte') }, 'Corriger le texte');
    const conseil = L.conseil.bloc(x.avis, { acte: id }, async (o) => { if (!await envoyer('avis', o)) throw new Error(info.textContent); return x.avis; }, (neuf) => { x.avis = neuf; if (!liste.contains(document.activeElement)) lister(); });
    const page = h('div', { class: 'verification' }, barre,
      h('div', { class: 'titre-acte' }, h('h1', {}, titre), h('p', { class: 'doux' }, [x.acte.lieu, `acte A${id}`, x.acte.reference].filter(Boolean).join(' · '), x.ou?.length ? h('span', { class: 'ou' }, `. Où le retrouver : ${x.ou.join(' ; ')}. `) : null, /^https?:/.test(x.lien ?? '') ? [' ', h('a', { href: x.lien, target: '_blank', rel: 'noopener noreferrer' }, 'Voir sur le site d’archives')] : null), effet),
      conseil.noeud, report, oublis({ ajouter: (o) => { tapes.set(`ajout/${o.passage}`, { mention: '+', prenoms: o.prenoms, nom: o.famille }); ajouterIci(o.passage); atelier.scrollIntoView({ block: 'center' }); atelier.querySelector('select')?.focus({ preventScroll: true }); } }), window.GEN.arbreActe(x.arbre, 'h2'),
      h('div', { class: 'face' }, h('div', { class: 'cote-image' }, visionneuse ?? h('div', { class: 'sans-image' }, liens.length ? liens : h('p', {}, 'Image de l’acte non conservée : il n’en reste que la transcription.'))),
        h('div', { class: 'cote-lecture' }, h('div', { class: 'actions' }, traduction ? onglets.map(([b]) => b) : h('h5', {}, 'Transcription'), outils), colonne, atelier, pied)),
      visionneuse && !x.reperes.length ? h('p', { class: 'note-lecture' }, 'Les lignes de cette image ne sont pas encore repérées : le survol n’éclaire que la transcription.') : null, liste, discussions);
    function peindre() { decider(); lister(); ecrire(); discuter(); conseil.peindre(x.avis); }
    peindre(); for (const quoi of ['texte', 'traduction']) if (C.ouvert(`texte/${quoi}`)) corrigerTexte(quoi);
    if (place) { fixe = place.fixe && trouver(place.fixe) ? place.fixe : null; if (fixe) lister(); info.replaceChildren(place.dit); requestAnimationFrame(() => { colonne.scrollTop = place.haut; if (fixe) eclairer(fixe, false); }); }
    if (['en_cours', 'en_file', 'echec'].includes(x.relecture?.etat)) queueMicrotask(suivre);
    // Hors de la page de vérification : l'image et la décision, qui restent en vue, couvriraient le journal.
    return [page, audit.noeud];
  }
  L.acte = acte;
})();
