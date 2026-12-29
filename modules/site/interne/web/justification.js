// Version locale seulement : l'icône qui suit chaque donnée de l'état civil, et l'encart qu'elle ouvre (décision 031). L'état civil l'appelle, rien d'autre n'en dépend.
(() => {
  const { h } = window.GEN, src = window.GEN_SOURCE, DIT = 'Dit par l’utilisateur';
  const MOI = decodeURIComponent(document.querySelector('meta[name=utilisateur]')?.content ?? '') || 'Toi', QUI = { Utilisateur: MOI, Claude: 'Claude' };
  const NATURE = { choix: 'Choix', saisie: 'Valeur saisie', doute: 'Doute', choix_annule: 'Choix annulé', doute_leve: 'Doute levé' };
  const BULLE = 'M2.5 2.5h11v8H8l-3 3v-3H2.5z', trait = { 'stroke-width': 1.2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
  const ETATS = {
    neutre: ['Justification', [['path', { d: BULLE, fill: 'none', stroke: '#6f828f', ...trait }]]],
    renseigne: ['Justification renseignée', [['path', { d: BULLE, fill: '#17507a', stroke: '#17507a', ...trait }], ['path', { d: 'M5 5.3h6M5 7.8h4', stroke: '#fff', ...trait }]]],
    doute: ['En doute', [['path', { d: 'M8 .8 15.2 8 8 15.2.8 8z', fill: '#a83c0c' }], ['path', { d: 'M6.2 6.4c0-2.3 3.6-2.3 3.6 0 0 1.4-1.8 1.3-1.8 2.6', fill: 'none', stroke: '#fff', ...trait, 'stroke-width': 1.3 }], ['circle', { cx: 8, cy: 11.1, r: .85, fill: '#fff' }]]],
  };
  const svg = (t, a, l = []) => { const n = document.createElementNS('http://www.w3.org/2000/svg', t); for (const [k, v] of Object.entries(a)) n.setAttribute(k, v); n.append(...l); return n; };
  const dessin = (cote, l) => svg('svg', { viewBox: `0 0 ${cote} ${cote}`, 'aria-hidden': 'true' }, l.map(([t, a]) => svg(t, a)));
  const signer = (s) => s.replace(DIT, `Dit par ${MOI === 'Toi' ? 'toi' : MOI}`);
  const jour = (le) => { const d = new Date(`${le.replace(' ', 'T')}Z`), dire = (o) => d.toLocaleString('fr-FR', { timeZone: 'Europe/Paris', ...o }); return `${dire({ day: 'numeric', month: 'short', year: 'numeric' })} à ${dire({ hour: '2-digit', minute: '2-digit' })}`; };

  /** Par donnée : ses icônes et ce qu'on en sait. La page se refait avant que l'ancienne parte, et un couple marié deux fois a deux lignes : on prend la première en place. Brouillons gardés jusqu'au rechargement. */
  const vues = new Map(), brouillons = new Map(); let ouvert = null, encart = null; const envois = new Set(); const vue = () => vues.get(ouvert)?.find((v) => v.bouton.isConnected);

  /**
   * @param {{id:string, sujet?:string, titre:string, texte?:string, date?:string, lieu?:string, carnet?:object}} o texte : la valeur affichée ; carnet.arbitrages : ce qui se sait de chaque sujet
   * @returns {Node[]|null} l'icône, et la mention « En doute » ; rien si le carnet n'est pas chargé
   */
  function justification({ id, sujet, titre, texte, date, lieu, carnet }) {
    if (!sujet || !carnet?.arbitrages) return null;
    const x = carnet.arbitrages[sujet] ?? { fil: [] }, cle = `${id} ${sujet}`, valeur = x.valeurs?.find((v) => v.retenu)?.texte ?? texte ?? '', nom = valeur.startsWith(`${titre} : `) ? valeur : `${titre} : ${valeur}`;
    const [bulle, l] = ETATS[x.doute ? 'doute' : x.fil.length || x.par || x.valeurs?.length > 1 ? 'renseigne' : 'neutre'];
    const bouton = h('button', { type: 'button', class: 'justif-icone', title: bulle, 'aria-label': `${nom}, ${bulle.toLowerCase()}`, 'aria-haspopup': 'dialog', 'aria-expanded': String(ouvert === cle), onclick: () => { if (ouvert === cle) return fermer(true); vues.set(cle, [moi, ...vues.get(cle).filter((v) => v !== moi)]); ouvrir(cle); } }, dessin(16, l));
    const moi = { bouton, x, nom, id, sujet, conseils: carnet.conseils, date, lieu, lieuSepare: !!carnet.arbitrages[`${sujet}/lieu`] }; vues.set(cle, [...(vues.get(cle) ?? []), moi]);
    return [bouton, x.doute ? h('span', { class: 'justif-mention' }, 'En doute') : null, carnet.conseils ? window.GEN.local.conseil.marque(carnet.conseils.donnees, sujet) : null];
  }

  const brouillon = () => brouillons.get(ouvert) ?? { mode: 'ajout' }, changer = (o) => brouillons.set(ouvert, { ...brouillon(), ...o });
  const champsDe = (v) => /\/(naissance|bapteme|deces|inhumation)$/.test(v.sujet) ? [['date', 'Date'], ...(v.lieuSepare ? [] : [['lieu', 'Lieu']])] : [['valeur', 'Nouvelle valeur']];
  /** Un geste ne part que complet : une phrase, et pour une autre valeur, une valeur différente. */
  const complet = (v, b) => !!b.texte?.trim() && (b.mode !== 'valeur' || (champsDe(v).some(([c]) => b[c]?.trim()) && champsDe(v).some(([c]) => (b[c] ?? '').trim() !== (v[c] ?? ''))));

  function ouvrir(cle) { ouvert = cle; dessiner(); encart?.focus({ preventScroll: true }); }
  function fermer(rendre) { const b = vue()?.bouton; ouvert = null; encart?.remove(); encart = null; b?.setAttribute('aria-expanded', 'false'); if (rendre) b?.focus({ preventScroll: true }); }

  async function envoyer(o, vider) {
    // Une entrée ne se retire pas : un double clic ne doit pas en écrire deux. Une autre donnée, elle, n'attend pas.
    const cle = ouvert, v = vue(); if (envois.has(cle)) return; envois.add(cle); encart.setAttribute('aria-busy', 'true');
    try {
      await src.envoyer('arbitrage', { id: v.id, sujet: v.sujet, ...o });
      if (vider) brouillons.delete(cle); else if (brouillons.has(cle)) brouillons.set(cle, { ...brouillons.get(cle), erreur: null });
      src.oublier(); window.GEN.local.perimer(); await window.GEN.relire(); // la page refaite, l'observateur redessine l'encart
    } catch (e) { brouillons.set(cle, { mode: 'ajout', ...brouillons.get(cle), erreur: e.message }); if (ouvert === cle) dessiner(); }
    finally { envois.delete(cle); }
    if (ouvert === cle) { encart?.removeAttribute('aria-busy'); encart?.focus({ preventScroll: true }); }
  }
  const enregistrer = (v, b, doute = false) => { if (!complet(v, b)) return; const texte = b.texte.trim(); envoyer(b.mode === 'doute' ? { geste: 'douter', texte } : b.mode === 'valeur' ? { geste: 'saisir', texte, valeur: b.valeur, date: b.date, lieu: v.lieuSepare ? v.lieu : b.lieu } : b.mode === 'retenir' ? { geste: 'choisir', valeur: b.cible, texte, doute } : b.mode === 'lever' ? { geste: 'annuler', nature: 'doute', texte } : { geste: 'justifier', texte }, true); };

  function dessiner() {
    const v = vue(); if (!v) return fermer();
    const { x } = v, b = brouillon(), unique = !!x.valeurs, autres = (x.valeurs ?? []).filter((y) => !y.retenu), foyer = encart?.contains(document.activeElement) && document.activeElement.name;
    const bouton = (t, faire, classe) => h('button', { type: 'button', class: classe, onclick: faire }, t);
    const passer = (mode, plus) => { changer({ mode, ...plus, erreur: null, ...(mode === 'valeur' && { date: b.date ?? v.date ?? '', lieu: b.lieu ?? v.lieu ?? '' }) }); dessiner(); encart.querySelector(mode === 'valeur' ? 'input' : 'textarea').focus({ preventScroll: true }); };
    const invite = { ajout: 'Ajouter une justification…', doute: 'Pourquoi ce doute ?', valeur: 'Pourquoi cette valeur ?', retenir: `Pourquoi retenir ${b.nomCible} ?`, lever: 'Pourquoi ce choix est sûr' }[b.mode], valider = bouton({ ajout: 'Enregistrer', doute: 'Mettre le doute', valeur: 'Retenir cette valeur', retenir: 'Retenir, sans doute', lever: 'Lever le doute, garder cette note' }[b.mode], () => enregistrer(v, brouillon()), 'plein'), boutons = h('div', { class: 'justif-boutons' }, b.mode === 'ajout' ? null : bouton('Renoncer', () => passer('ajout', { texte: '' })), valider, b.mode === 'retenir' ? bouton('Retenir, avec un doute', () => enregistrer(v, brouillon(), true)) : null);
    const suivre = () => { const c = complet(v, brouillon()); valider.hidden = !c; boutons.hidden = b.mode === 'ajout' && !c; }, saisie = (nom) => ({ name: nom, maxlength: 1000, oninput: (e) => { changer({ [nom]: e.target.value }); suivre(); } });
    const phrase = h('textarea', { ...saisie('texte'), rows: 2, 'aria-label': invite, placeholder: invite }); phrase.value = b.texte ?? '';
    const partie = (titre, l) => l.length ? h('section', {}, h('h4', {}, titre), l) : null;
    const corps = [
      x.doute ? h('p', { class: 'justif-doute' }, h('b', {}, 'En doute.'), ` ${x.doute}`) : null,
      partie('Justifications', x.fil.map((e) => h('article', { class: e.caduque ? 'caduque' : null }, h('header', {}, h('b', {}, QUI[e.auteur]), ` ${jour(e.le)}`, NATURE[e.nature] || e.caduque ? h('i', {}, [NATURE[e.nature], e.caduque && (NATURE[e.nature] ? 'caduque' : 'Caduque')].filter(Boolean).join(', ')) : null), e.texte ? h('p', {}, e.texte) : null))),
      partie('Autres valeurs', autres.map((y) => h('div', { class: 'justif-valeur' }, h('span', {}, y.texte, y.source ? h('small', {}, signer(y.source)) : null), bouton('Retenir', () => passer('retenir', { cible: y.valeur, nomCible: y.texte }))))),
    ].filter(Boolean);
    const neuf = h('div', { class: 'justif-encart', role: 'dialog', 'aria-label': v.nom, 'aria-busy': envois.has(ouvert) ? 'true' : null, tabindex: -1 },
      h('div', { class: 'justif-tete' }, h('div', {}, h('h3', {}, v.nom), unique ? h('p', {}, x.par ? `Choix de ${MOI === 'Toi' && x.par !== 'Claude' ? 'toi' : QUI[x.par]}` : x.regle) : null),
        h('button', { type: 'button', class: 'justif-fermer', 'aria-label': 'Fermer', onclick: () => fermer(true) }, dessin(14, [['path', { d: 'M2 2l10 10M12 2 2 12', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round' }]]))),
      corps.length ? h('div', { class: 'justif-corps' }, corps) : null,
      h('div', { class: 'justif-pied' }, b.erreur ? h('p', { class: 'justif-erreur', role: 'alert' }, h('b', {}, 'Non enregistré.'), ` ${b.erreur}`) : null,
        b.mode === 'valeur' ? champsDe(v).map(([c, t]) => { const n = h('input', { ...saisie(c), type: 'text', 'aria-label': t, placeholder: t }); n.value = b[c] ?? ''; return n; }) : null, phrase, boutons,
        h('div', { class: 'justif-actions' }, unique && b.mode !== 'valeur' ? bouton('Saisir une autre valeur', () => passer('valeur')) : null, !x.doute && b.mode !== 'doute' ? bouton('Mettre un doute', () => passer('doute')) : null,
          x.doute && b.mode !== 'lever' ? bouton('Lever mon doute', () => passer('lever', { texte: x.doute })) : null, x.par === 'Utilisateur' ? bouton('Annuler mon choix', () => envoyer({ geste: 'annuler', nature: 'choix' })) : null, v.conseils ? bouton('Demander un avis', () => { fermer(); v.conseils.demander(v.sujet); }) : null)));
    for (const y of [...vues.values()].flat()) y.bouton.setAttribute('aria-expanded', String(y === v));
    suivre(); encart?.remove(); encart = neuf; document.body.append(encart); placer(); if (foyer) encart.querySelector(`[name=${foyer}]`)?.focus({ preventScroll: true });
  }
  /** Sous l'icône s'il y a la place, sinon au-dessus ; toujours entier dans la fenêtre. */
  function placer() {
    const b = vue().bouton.getBoundingClientRect(), marge = 12, dessous = innerHeight - b.bottom - 6 - marge, dessus = b.top - 6 - marge; encart.style.maxHeight = '';
    const bas = encart.offsetHeight <= dessous || dessous >= dessus; encart.style.maxHeight = `${Math.min(Math.max(bas ? dessous : dessus, 260), innerHeight - 2 * marge)}px`;
    const haut = Math.min(Math.max(bas ? b.bottom + 6 : b.top - 6 - encart.offsetHeight, marge), Math.max(marge, innerHeight - marge - encart.offsetHeight));
    encart.style.top = `${haut + scrollY}px`; encart.style.left = `${Math.max(marge, Math.min(b.left - 24, document.documentElement.clientWidth - encart.offsetWidth - marge)) + scrollX}px`;
  }

  document.addEventListener('click', (e) => { if (ouvert && !e.target.closest('.justif-encart, .justif-icone')) fermer(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ouvert) fermer(true); });
  addEventListener('resize', () => { if (encart) placer(); });
  new MutationObserver(() => { for (const [c, l] of vues) vues.set(c, l.filter((v) => { const la = v.bouton.isConnected, partie = v.la && !la; v.la = la; return !partie; })); if (ouvert) dessiner(); }).observe(document.querySelector('main'), { childList: true });
  Object.assign(window.GEN.local, { justification, signer });
})();
