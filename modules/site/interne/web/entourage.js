// Version locale seulement : témoins, parrains et déclarants d'une personne, et ce qu'ils peuvent débloquer (module entourage). Peut citer des vivants.
(() => {
  const { h, plat } = window.GEN, src = window.GEN_SOURCE, local = window.GEN.local;
  const MOMENT = { Naissance: 'À sa naissance', Baptême: 'À son baptême', Mariage: 'À son mariage', 'Mariage religieux': 'À son mariage religieux', Décès: 'À son décès', Sépulture: 'À sa sépulture' }, FORCE = { forte: 'Forte', moyenne: 'Moyenne', faible: 'Faible' };
  const enListe = (l) => l.map((x, i) => [i ? (i === l.length - 1 ? ' et ' : ', ') : '', x]), grouper = (l, cle) => [...l.reduce((m, x) => m.set(cle(x), [...m.get(cle(x)) ?? [], x]), new Map()).values()];
  const vers = (id, nom) => { const p = id && window.GEN.personne(id); return p ? h('a', { href: `#/personne/${id}` }, window.GEN.nom(p)) : nom; }, noms = (l) => enListe(l.map((p) => vers(p.individu, p.nom || 'nom inconnu')));
  const role = (r) => plat(r).split(/[,(]/)[0].replace('temoin', 'témoin').replace('declarant', 'déclarant').trim();
  /** « oncle de l’épouse » vu de l'épouse : « son oncle ». */
  const lienDit = (t, moi) => {
    const d = t.parente?.bref, r = role(t.role), rang = /^(témoin|déclarant)/.test(r) ? null : r; if (!d) return rang ?? (r.startsWith('déclarant') ? `${r}, lien non dit` : 'lien non dit');
    const nu = d.replace(/^(son|sa) /i, '').replace(/\s+(de l['’]\s*|du |de la )(époux|épouse|epoux|epouse|enfant|défunte?|defunte?|mariée?)$/i, ''), sien = t.cible === moi && t.parente.lien !== 'aucun';
    const dit = sien ? `${/^(s(œ|oe)ur|tante|cousine|ni[eè]ce|belle|grand.?m[eè]re|m[eè]re|fille|a[iï]eule|demi.s)/i.test(nu) ? 'sa' : 'son'} ${nu}` : d; return rang && rang !== plat(d) ? `${rang}, ${dit}` : dit;
  };
  const etat = (t) => [/^\d+$/.test(t.age ?? '') ? `${t.age} ans` : t.age, [t.metier, t.lieu && `à ${t.lieu}`].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const carte = (t, c) => h('li', { class: 'proche' }, h('span', { class: 'lien-dit' }, lienDit(t, c.p.id)), h('span', { class: 'nom' }, vers(t.individu, t.nom)), etat(t) ? h('p', {}, etat(t)) : null,
    t.mene.length ? h('p', { class: 'suite' }, 'Peut mener aux parents de ', enListe(t.mene.map((p) => vers(p.id, p.nom)))) : null,
    t.aussi.length ? h('p', { class: 'suite' }, 'Même nom dans : ', enListe(t.aussi.slice(0, 3).map((y) => [h('a', { href: `#/acte/${y.acte}` }, `${window.GEN.libelleActe(y.type).toLowerCase()} de `, y.pour.map((p) => p.nom).join(' et ') || 'nom inconnu'), y.date ? `, ${y.date}` : ''])), t.aussi.length > 3 ? ` et ${t.aussi.length - 3} autre(s)` : '', '.') : null);
  const enLigne = (t) => [vers(t.individu, t.nom), etat(t) ? `, ${etat(t)}` : ''];

  const bloc = (x, c) => {
    if (!x.autour.length && !x.temoinDe.length) return null;
    const moments = grouper(x.autour, (t) => t.acte).map((l) => {
      const parle = (t) => (t.parente && t.parente.lien !== 'aucun') || t.aussi.length || t.individu || t.mene.length || /parrain|marraine/.test(plat(t.role)), en = l.filter(parle), reste = l.filter((t) => !parle(t)), lien = c.lien(l[0].acte), type = c.typeActe(l[0].acte); lien.textContent = `acte A${l[0].acte}`;
      return h('div', { class: 'moment' }, h('h3', {}, `${MOMENT[type] ?? type}${l[0].date ? `, ${l[0].date}` : ''} `, lien), en.length ? h('ul', { class: 'proches' }, en.map((t) => carte(t, c))) : null, reste.length ? h('p', { class: 'autres' }, en.length ? h('b', {}, 'Aussi présents : ') : null, reste.map((t, i) => [i ? ' ; ' : '', enLigne(t)]), '.') : null);
    });
    const siens = x.temoinDe.length ? h('div', { class: 'moment' }, h('h3', {}, 'Présent chez les autres'), h('ul', { class: 'presences' }, x.temoinDe.map((t) => h('li', {}, `${role(t.role).replace(/^./, (l) => l.toUpperCase())}, ${window.GEN.libelleActe(t.type).toLowerCase()} de `, noms(t.pour), t.date ? `, ${t.date} ` : ' ', h('a', { href: `#/acte/${t.acte}` }, `acte A${t.acte}`))))) : null;
    return h('section', { id: 'entourage', class: `entourage ${window.GEN.branche(c.p.id)}`, tabindex: -1 }, h('h2', {}, 'Entourage'), moments, siens);
  };
  const pistes = (x) => {
    const p = x.pistes; if (!p) return null; const cherche = { 'mère inconnue': ['sa mère', 'Sa mère est inconnue.'], 'père inconnu': ['son père', 'Son père est inconnu.'] }[p.manque] ?? ['ses parents', 'Ses parents sont inconnus.'];
    const ligne = (l) => { const q = l[0], reste = l.length - 6, actes = [...new Set(l.map((y) => y.acte).filter(Boolean))]; return h('li', { class: 'piste' }, h('span', { class: `force ${q.force}` }, FORCE[q.force]), h('div', {}, h('h3', {}, noms(l.slice(0, 6)), reste > 0 ? ` et ${reste} autre(s)` : ''), h('p', {}, h('b', {}, `${q.qui.charAt(0).toUpperCase()}${q.qui.slice(1)} : `), q.chercher, '.'), h('p', { class: 'doux' }, l.length === 1 ? [q.metier, q.lieu && `à ${q.lieu}`, q.naissance && `né(e) vers ${q.naissance}`, q.dit && `« ${q.dit} »`].filter(Boolean).join(', ') : '', l.length === 1 && q.acte && (q.metier || q.lieu || q.naissance || q.dit) ? ', ' : '', actes.slice(0, 6).map((n, i) => [i ? ', ' : '', h('a', { href: `#/acte/${n}` }, `acte A${n}`)])))); };
    return h('section', { id: 'pistes', class: 'local' }, h('h2', {}, `Pour retrouver ${cherche[0]}`), h('p', { class: 'doux' }, `${cherche[1]} Ces proches peuvent aider.`), h('ul', { class: 'pistes' }, grouper(p.pistes, (q) => q.force === 'forte' ? q.nom : `${q.force}|${q.qui}`).map(ligne)));
  };
  /** Les deux blocs de la fiche. Un échec les cache, sans empêcher la fiche de s'ouvrir. */
  local.entourage = async (id) => { const x = await src.entourage(id).catch(() => null); return x && { bloc: (c) => bloc(x, c), pistes: () => pistes(x) }; };
})();
