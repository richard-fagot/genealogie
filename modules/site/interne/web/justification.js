// Version locale seulement : pourquoi cette valeur est retenue sur la fiche, et les gestes de l’utilisateur pour en décider autrement (décision 029).
(() => {
  const { h } = window.GEN, src = window.GEN_SOURCE, ouverts = new Set();
  /** Un repli sous la valeur. f : donnée du paquet, avec son sujet ; carnet.arbitrages : ce qui se sait d'elle. */
  window.GEN.local.justification = ({ id, f, titre, carnet }) => {
    if (!f.sujet) return null;
    const x = carnet?.arbitrages?.[f.sujet] ?? {}, l = x.valeurs, unique = !!l, message = h('p', { class: 'alerte', role: 'alert' }), zone = h('div', {});
    const envoyer = async (o) => {
      for (const b of corps.querySelectorAll('button,input,textarea')) b.disabled = true; message.textContent = '';
      try { await src.envoyer('arbitrage', { id, sujet: f.sujet, ...o }); src.oublier(); window.GEN.local.perimer(); await window.GEN.relire(); }
      catch (e) { message.textContent = e.message; for (const b of corps.querySelectorAll('button,input,textarea')) b.disabled = false; }
    };
    const bouton = (t, faire, classe) => h('button', { type: 'button', class: classe, onclick: faire }, t), fermer = () => zone.replaceChildren();
    const champ = (nom, texte, o = {}) => { const c = h(o.long ? 'textarea' : 'input', { ...(o.long ? { rows: 2 } : { type: 'text' }), maxlength: 1000, required: !!o.requis, placeholder: o.exemple }); return [h('label', {}, h('span', {}, texte), c), () => c.value.trim()]; };
    const demander = (champs, faire) => { zone.replaceChildren(h('form', { class: 'saisie', onsubmit: (e) => { e.preventDefault(); envoyer(faire()); } }, champs, h('div', { class: 'actions' }, h('button', { class: 'principal' }, 'Enregistrer'), bouton('Fermer', fermer)))); zone.querySelector('input,textarea').focus(); };
    const douter = () => { const [c, lire] = champ('texte', 'Qu’est-ce qui te fait douter ?', { long: true, requis: true }); demander([c], () => ({ geste: 'douter', texte: lire() })); };
    const saisir = () => {
      const [t, texte] = champ('texte', 'D’où le tiens-tu ?', { long: true, requis: true });
      if (/\/(nom|prenoms)$/.test(f.sujet)) { const [v, valeur] = champ('valeur', titre, { requis: true }); return demander([v, t], () => ({ geste: 'saisir', valeur: valeur(), texte: texte() })); }
      const [d, date] = champ('date', 'Date', { exemple: '3 mai 1842, vers 1842…' }), [q, lieu] = champ('lieu', 'Lieu'); demander([d, q, t], () => ({ geste: 'saisir', date: date(), lieu: lieu(), texte: texte() }));
    };
    const autres = (l ?? []).filter((v) => !v.retenu), QUI = { Utilisateur: 'Retenu par toi', Claude: 'Selon Claude' };
    const corps = h('div', { class: 'justification' },
      x.par ? h('p', {}, h('b', {}, QUI[x.par]), x.texte ? ` : ${x.texte}` : '') : null, x.regle ? h('p', { class: x.par ? 'discret' : null }, x.regle) : null, x.doute ? h('p', {}, h('b', {}, 'Ton doute'), ` : ${x.doute}`) : null,
      autres.length ? h('ul', {}, autres.map((v) => h('li', {}, h('span', {}, v.texte, v.source ? h('small', {}, ` ${v.source}`) : null), bouton('Retenir', () => envoyer({ geste: 'choisir', valeur: v.valeur }))))) : null,
      h('div', { class: 'actions' }, unique ? bouton('Saisir une autre valeur', saisir) : null, x.par === 'Utilisateur' ? bouton('Annuler mon choix', () => envoyer({ geste: 'annuler', nature: 'choix' })) : null,
        x.doute ? bouton('Lever le doute', () => envoyer({ geste: 'annuler', nature: 'doute' })) : bouton('Mettre un doute', douter)), zone, message);
    const cle = `${id} ${f.sujet}`;
    return h('details', { class: 'pourquoi', open: ouverts.has(cle), ontoggle: (e) => { e.target.open ? ouverts.add(cle) : ouverts.delete(cle); } }, h('summary', { class: x.par || x.doute || autres.length ? 'note' : null, 'aria-label': `${titre} : ${unique ? 'pourquoi cette valeur' : 'mettre un doute'}` }, x.par === 'Utilisateur' ? 'Ton choix' : unique ? 'Pourquoi' : x.doute ? 'Ton doute' : 'Douter'), corps);
  };
})();
