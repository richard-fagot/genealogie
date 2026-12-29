// Version locale seulement : les avis de Claude sur les gestes de l'utilisateur, et ce qu'il propose de lui-même (module avis). Une décision contestée reste celle de l'utilisateur. Peut citer des vivants.
(() => {
  const { h, paragraphes } = window.GEN, src = window.GEN_SOURCE, L = window.GEN.local, BROUILLONS = new Map(), OUVERTS = new Set();
  const VERDICT = { confirme: 'Pas d’objection de Claude', doute: 'Claude met en doute', indecis: 'Claude ne peut pas conclure' }, TON = { confirme: 'neutre', doute: 'attention', indecis: 'info' };
  const GENRE = { information: 'À remarquer', rapprochement: 'Rapprochement', lien: 'Lien possible', homonyme: 'Homonyme possible', doute: 'Doute', question: 'Question', recherche: 'Recherche à faire', regle: 'Règle à changer' };
  const SUITE = { maintenu: 'Tu maintiens ta décision', suivi: 'Tu as suivi l’avis', repondu: 'Tu as répondu', suspens: 'Laissé en suspens', acceptee: 'Tu as accepté', refusee: 'Tu as écarté', fait: 'Fait' };
  const etiquette = (t, c) => h('span', { class: `etiquette ${c}` }, t), attend = (x) => ['attente', 'pret', 'en_cours'].includes(x.etat), pluriel = (n, t) => `${n} ${t}${n > 1 ? 's' : ''}`;
  const jour = (le) => new Date(`${le.replace(' ', 'T')}Z`).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const dernier = (a, cle) => a?.avis.find((x) => x.cle === cle && x.sorte === 'contradictoire' && !x.remplace);

  /** À côté d'une donnée : où en est son avis. */
  function marque(a, cle) {
    const x = dernier(a, cle); if (!x) return null; if (attend(x)) return etiquette('Avis en attente', 'info'); if (x.etat === 'echec') return etiquette('Avis en échec', 'attention');
    if (x.caduc) return etiquette('Avis caduc', 'neutre'); return x.clos ? null : etiquette(VERDICT[x.verdict], TON[x.verdict]);
  }
  /** Un argument tiré d'un acte cite ses mots ; tout le reste est dit comme déduit. */
  const raisons = (l, lien) => l?.length ? h('ul', { class: 'raisons' }, l.map((r) => h('li', { class: r.type === 'acte' ? 'avis-cite' : null }, r.dit, r.acte ? h('span', { class: 'preuve' }, ' ', lien(r.acte), ' : ', h('q', {}, r.passage.replace(/\s+/g, ' '))) : h('small', {}, r.introuvable !== undefined ? `Claude cite « ${r.introuvable} », introuvable dans l’acte.` : 'Déduction')))) : null;

  /**
   * @param {object} donnees ce que rend le serveur ; quoi : { acte } ou { individu } ; envoyer(geste) → données à jour
   * @returns {{noeud:Node, peindre:(d:object)=>void}} vide s'il n'y a rien à dire
   */
  function bloc(donnees, quoi, envoyer, change = () => {}) {
    const noeud = h('section', { id: 'conseils', class: 'conseils', tabindex: -1, 'aria-label': 'Avis de Claude' }); let a = donnees, erreur = null, boucle = false;
    const lien = (n) => +n === quoi.acte ? 'Cet acte' : h('a', { class: 'source', href: `#/acte/${n}` }, L.titre(n));
    const bouton = (t, faire, classe) => h('button', { type: 'button', class: classe, onclick: faire }, t);
    async function geste(o, cle) {
      noeud.setAttribute('aria-busy', 'true'); for (const b of noeud.querySelectorAll('button')) b.disabled = true; erreur = null;
      try { a = await envoyer(o); if (cle) { BROUILLONS.delete(cle); OUVERTS.delete(cle); } } catch (e) { erreur = e.message; }
      noeud.removeAttribute('aria-busy'); peindre(); if (!noeud.hidden) noeud.focus({ preventScroll: true });
    }
    /** Ouvre sa ligne de saisie sous les boutons. nature : le geste envoyé avec la phrase. */
    function saisir(cle, choix) {
      const nature = [...OUVERTS].find((o) => o.startsWith(`${cle}/`))?.split('/')[2], o = choix.find((c) => c.nature === nature); if (!o) return null; const k = `${cle}/${nature}`;
      const champ = h('textarea', { rows: 2, required: true, maxlength: 2000, 'aria-label': o.invite, placeholder: o.invite, oninput: (e) => BROUILLONS.set(k, e.target.value) }); champ.value = BROUILLONS.get(k) ?? '';
      return h('form', { class: 'saisie', onsubmit: (e) => { e.preventDefault(); geste({ ...o.envoi, texte: champ.value }, k); } }, champ, h('div', { class: 'actions' }, h('button', { class: 'principal' }, o.valider), bouton('Fermer', () => { OUVERTS.delete(k); peindre(); })));
    }
    const ouvrir = (cle, nature) => () => { for (const o of [...OUVERTS]) if (o.startsWith(`${cle}/`)) OUVERTS.delete(o); OUVERTS.add(`${cle}/${nature}`); peindre(); noeud.querySelector(`[data-de="${cle}"] textarea`)?.focus({ preventScroll: true }); };
    const fil = (l) => l.map((r) => [h('div', { class: 'bulle' }, h('strong', {}, 'Toi'), paragraphes(r.question ?? '')), r.final ? h('div', { class: 'bulle claude' }, h('strong', {}, 'Claude'), paragraphes(r.final.texte), raisons(r.final.arguments, lien)) : h('p', { class: 'doux' }, r.etat === 'echec' ? ['Claude n’a pas pu répondre. ', bouton('Réessayer', () => geste({ geste: 'relancer', avis: r.id }), 'lien')] : 'Claude va répondre ici.')]);

    /** Un avis rendu : ta décision, l'avis final, puis ce qu'il pensait sans la connaître. */
    function carte(x) {
      const f = x.final, cle = `avis/${x.id}`, e = x.sorte === 'ensemble', ouvertAuxGestes = !x.caduc && !x.remplace && !x.clos, choix = [{ nature: 'maintenir', invite: 'Pourquoi tu maintiens ta décision', valider: 'Maintenir', envoi: { geste: 'maintenir', avis: x.id } }, { nature: 'repondre', invite: 'Ta réponse à Claude', valider: 'Envoyer', envoi: { geste: 'repondre', avis: x.id } }];
      return h('article', { class: `avis-carte ${x.aTrancher ? 'doute' : ''}`, 'data-de': cle },
        h('header', {}, etiquette(VERDICT[x.verdict], TON[x.verdict]), x.caduc ? etiquette('Caduc', 'neutre') : null, x.suspens ? etiquette('En suspens', 'neutre') : null, h('h3', {}, x.titre), h('small', {}, jour(x.final_le))),
        x.caduc ? h('p', { class: 'doux' }, 'Un des textes sur lesquels il repose a changé depuis.') : null, !e && x.decision?.dit ? h('p', {}, h('b', {}, 'Ta décision. '), x.decision.dit, x.decision.texte ? `. « ${x.decision.texte} »` : '') : null, f.texte ? paragraphes(f.texte) : null, raisons(f.arguments, lien),
        x.aveugle ? h('div', { class: `aveugle ${f.change ? 'change' : ''}` }, h('p', {}, h('b', {}, 'Avant de connaître ta décision. '), x.aveugle.reponse, x.aveugle.certitude === 'sûr' ? '' : ` (${x.aveugle.certitude})`), f.change ? h('p', {}, h('b', {}, 'Il a changé d’avis. '), f.convaincu) : null, x.aveugle.arguments.length ? h('details', {}, h('summary', {}, 'Ses raisons de départ'), raisons(x.aveugle.arguments, lien)) : null) : null,
        f.departage ? h('p', {}, h('b', {}, 'Ce qui trancherait. '), f.departage) : null, x.aTrancher && (x.consequences.length || f.consequences) ? h('details', {}, h('summary', {}, 'Ce que ta décision touche'), h('ul', {}, x.consequences.map((c) => h('li', {}, c))), f.consequences ? h('p', {}, `D’après Claude : ${f.consequences}`) : null) : null,
        fil(x.reponses), x.suites.filter((s) => s.nature !== 'repondu').map((s) => h('p', { class: 'doux' }, `${SUITE[s.nature]}, le ${jour(s.le)}${s.texte ? ` : « ${s.texte} »` : ''}`)),
        ouvertAuxGestes ? h('div', { class: 'actions' }, x.aTrancher || x.suspens ? [e ? null : bouton('Maintenir', ouvrir(cle, 'maintenir'), 'principal'), e ? bouton('Vu, je laisse ainsi', () => geste({ geste: 'maintenir', avis: x.id, texte: 'Vu' })) : bouton('Suivre l’avis', () => geste({ geste: 'suivre', avis: x.id }))] : null, bouton('Répondre', ouvrir(cle, 'repondre')), x.aTrancher ? bouton('Laisser en suspens', () => geste({ geste: 'suspendre', avis: x.id })) : null) : null, saisir(cle, choix));
    }
    function proposition(x) {
      const cle = `initiative/${x.id}`, choix = [{ nature: 'refuser', invite: 'Pourquoi tu l’écartes', valider: 'Écarter', envoi: { geste: 'refuser', initiative: x.id } }, { nature: 'discuter', invite: 'Ta réponse à Claude', valider: 'Envoyer', envoi: { geste: 'discuter', initiative: x.id } }];
      return h('article', { class: 'avis-carte initiative', 'data-de': cle }, h('header', {}, etiquette(GENRE[x.genre], 'info'), h('small', {}, jour(x.le))), paragraphes(x.texte), x.nouveau ? h('p', {}, h('b', {}, 'Élément nouveau. '), x.nouveau.dit, ' ', x.nouveau.actes.map((n) => [lien(n), ' '])) : null,
        raisons(x.dit.map((d) => ({ type: 'acte', dit: '', ...d })), lien), x.deduit ? h('p', {}, h('b', {}, 'Ce que Claude en déduit. '), x.deduit) : null, fil(x.reponses), x.suites.filter((s) => s.nature !== 'repondu').map((s) => h('p', { class: 'doux' }, `${SUITE[s.nature]}, le ${jour(s.le)}${s.texte ? ` : « ${s.texte} »` : ''}`)),
        x.etat === 'ouverte' ? h('div', { class: 'actions' }, bouton('Accepter', () => geste({ geste: 'accepter', initiative: x.id }), 'principal'), bouton('Écarter', ouvrir(cle, 'refuser')), bouton('Répondre', ouvrir(cle, 'discuter'))) : x.etat === 'acceptee' ? h('p', { class: 'doux' }, 'Claude s’en occupe à la prochaine séance.') : null, saisir(cle, choix));
    }
    /** « 2 sans objection, 1 à qui tu as répondu » : assez pour ne pas ouvrir. */
    const resumer = (l, closes) => { const n = (f) => l.filter(f).length, clos = n((x) => x.clos), c = n((x) => !x.clos && x.verdict === 'confirme'), s = l.length - clos - c; return [c && `${c} avis sans objection`, s && `${s} autre${s > 1 ? 's' : ''} avis`, clos && `${clos} avis tranché${clos > 1 ? 's' : ''}`, closes && pluriel(closes, 'proposition') + ' traitée' + (closes > 1 ? 's' : '')].filter(Boolean).join(', '); };
    function peindre() {
      const rendus = a.avis.filter((x) => x.etat === 'fait'), urgents = rendus.filter((x) => x.aTrancher), autres = rendus.filter((x) => !x.aTrancher), rates = a.avis.filter((x) => x.etat === 'echec'), neuves = a.initiatives.filter((x) => x.etat === 'ouverte'), closes = a.initiatives.filter((x) => x.etat !== 'ouverte'), n = autres.length + closes.length;
      noeud.hidden = !a.avis.length && !a.initiatives.length; if (noeud.hidden) return noeud.replaceChildren();
      const deplie = noeud.querySelector(':scope > details')?.open;
      noeud.replaceChildren(...[h('h2', {}, urgents.length ? `${pluriel(urgents.length, 'avis').replace('aviss', 'avis')} à trancher` : 'Avis sur tes décisions'),
        a.encours ? h('p', { class: 'message', role: 'status' }, a.actif ? `Claude étudie ${a.encours > 1 ? `${a.encours} points` : 'la question'}. Tu peux continuer, l’avis arrivera ici.` : 'Avis demandé. Il sera rendu quand le site tournera avec les avis.') : null,
        a.attente ? h('p', { class: 'attente' }, `Avis en attente : ${a.avis.filter((x) => x.etat === 'attente').map((x) => x.sorte === 'ensemble' ? 'l’ensemble de ta relecture' : x.titre).join(' ; ')}. Claude les donnera quand l’acte sera fini. `, quoi.acte ? bouton('Les demander maintenant', () => geste({ geste: 'lancer' })) : null) : null,
        rates.map((x) => h('p', { class: 'message alerte' }, `Avis non rendu, ${x.titre} (${x.erreur}). `, bouton('Réessayer', () => geste({ geste: 'relancer', avis: x.id })))), erreur ? h('p', { class: 'message alerte', role: 'alert' }, erreur) : null,
        urgents.map(carte), neuves.length ? [h('h3', { class: 'intertitre' }, 'Claude propose'), neuves.map(proposition)] : null, n ? h('details', { open: !!deplie }, h('summary', {}, resumer(autres, closes.length)), autres.map(carte), closes.map(proposition)) : null].flat(3).filter(Boolean)); suivre();
    }
    /** Tant que Claude travaille, on demande où il en est ; une saisie en cours n'est jamais redessinée. */
    async function suivre() {
      if (boucle || !a.encours || !a.actif) return; boucle = true;
      while (a.encours) { await new Promise((ok) => setTimeout(ok, 4000)); if (!noeud.isConnected) break; try { const neuf = await src.avis(quoi.acte ? `acte/${quoi.acte}` : quoi.individu); if (JSON.stringify(neuf) !== JSON.stringify(a)) { a = neuf; change(a); if (!noeud.contains(document.activeElement) || document.activeElement === noeud) { boucle = false; peindre(); boucle = true; } } } catch { /* le site redémarre : on redemande */ } }
      boucle = false; if (noeud.isConnected && !noeud.querySelector('textarea')) peindre();
    }
    peindre(); return { noeud, peindre: (d) => { a = d; peindre(); } };
  }
  /** Le bloc d'une fiche. Un avis suivi défait un choix : la fiche se refait. */
  async function fiche(id) {
    const d = await src.avis(id).catch(() => null); if (!d) return null;
    return { donnees: d, noeud: bloc(d, { individu: id }, async (o) => { const r = await src.envoyer('avis-fiche', { id, ...o }); if (o.geste === 'suivre') { src.oublier(); L.perimer(); await window.GEN.relire('Ton choix est défait.'); } return r; }).noeud,
      demander: async (sujet) => { await src.envoyer('avis-fiche', { id, geste: 'demander', sujet }); await window.GEN.relire('Avis demandé. Il arrivera sur cette fiche.'); document.querySelector('#conseils')?.scrollIntoView({ block: 'center' }); } };
  }
  L.conseil = { bloc, fiche, marque, dernier };
})();
