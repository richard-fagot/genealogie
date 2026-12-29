// Version locale seulement : ce qu'un acte dit de cette personne et que sa fiche n'a pas (module report). Reprendre, écarter, revenir dessus. Peut citer des vivants.
(() => {
  const { h } = window.GEN, src = window.GEN_SOURCE, local = window.GEN.local;
  const NATURE = { NAISSANCE: 'Naissance', BAPTEME: 'Baptême', DECES: 'Décès', INHUMATION: 'Inhumation', MARIAGE: 'Mariage', PERE: 'Père', MERE: 'Mère', METIER: 'Métier' }, nommer = (n) => NATURE[n] ?? n, TYPE = Object.fromEntries(Object.entries(NATURE).map(([n, t]) => [t, n]));
  const vise = ({ individu, acte, mention, nature }) => ({ id: individu, acte, mention, nature });
  /** « 24 octobre 1847, d'après Baptême et Naissance (reconstitué) ». */
  const dApres = (f, c) => [h('b', {}, f.date), f.actes.length ? [', d’après ', f.actes.map((y, i) => [i ? (i === f.actes.length - 1 ? ' et ' : ', ') : '', c.lien(y.id, y.type), y.retabli ? ' (reconstitué)' : ''])] : ', sans acte'];

  /** c.lien : nommer un acte. c.acte : sur la page de cet acte, chaque ligne dit de qui elle parle. */
  function bloc(x, c) {
    const message = h('p', { class: 'alerte', role: 'alert' }), zone = h('section', { id: 'a-resoudre', class: 'local report', tabindex: -1 });
    const envoyer = async (gestes, dit) => {
      zone.setAttribute('aria-busy', 'true'); for (const b of zone.querySelectorAll('button')) b.disabled = true; let faits = 0;
      try { for (const g of gestes) { await src.envoyer('report', g); faits++; } src.oublier(); local.perimer(); await window.GEN.relire(dit); document.querySelector('#a-resoudre, #etat-civil')?.focus({ preventScroll: true }); }
      // Une partie est passée : la fiche affichée n'est plus vraie, on la refait avant de dire ce qui a manqué.
      catch (e) { if (faits) { src.oublier(); local.perimer(); await window.GEN.relire(`${faits} sur ${gestes.length} enregistrés. ${e.message}`); return; } message.textContent = e.message; zone.removeAttribute('aria-busy'); for (const b of zone.querySelectorAll('button')) b.disabled = false; }
    };
    const bouton = (t, faire, classe) => h('button', { type: 'button', class: classe, onclick: faire }, t), citer = (p) => p ? h('q', {}, p.replace(/\s+/g, ' ')) : null;
    const ligne = (y) => {
      const faux = y.regle === 'L9', aLire = y.regle === 'L1' || (y.regle === 'L4' && !!y.dates), dit = aLire && y.dates.length > 0, perdue = ['L2', 'L6'].includes(y.regle), valeur = faux ? null : y.date ? [y.date, y.lieu].filter(Boolean).join(', ') : y.valeur ?? y.nomVers, li = h('li', {});
      const reprendre = (date) => envoyer([{ geste: 'reprendre', ...vise(y), date }], 'Repris sur la fiche.');
      const tenue = y.fiche && !y.memeJour && !y.repete ? y.fiche.date : null, enLettres = (d) => `${/^\d/.test(d) ? 'le ' : ''}${d}`;
      /** Arbitrer : une date, une explication, et le choix est sûr ou non. L'explication est proposée quand un original s'oppose à un acte reconstitué. */
      const arbitrer = (garder, date) => () => {
        const conseille = y.conseil === (garder ? 'fiche' : 'acte'), refaits = [...(y.retabli ? [y.acte] : []), ...y.fiche.actes.filter((z) => z.retabli).map((z) => z.id)], bons = garder ? y.fiche.actes.filter((z) => !z.retabli).map((z) => z.id) : [y.acte], lister = (l) => l.map((n) => `A${n}`).join(' et ');
        saisie({ geste: garder ? 'garder' : 'retenir', date }, { invite: 'Pourquoi cette date', exemple: 'Pourquoi cette date ? Ex. : l’acte a été dressé le jour même',
          texte: conseille ? `${lister(bons)} ${bons.length > 1 ? 'sont des originaux, plus sûrs' : 'est un original, plus sûr'} que ${refaits.length > 1 ? 'les actes reconstitués' : 'l’acte reconstitué'} ${lister(refaits)}.` : '',
          choix: [['Retenir, sans doute', { doute: false }, `La fiche retient ${enLettres(garder ? tenue : date)}, avec ton explication.`], ['Retenir, avec un doute', { doute: true }, `La fiche retient ${enLettres(garder ? tenue : date)}, en doute.`]] });
      };
      const saisie = (g = { geste: 'ecarter', date: y.date }, o = { invite: 'Pourquoi ?', choix: [['Écarter', {}, 'Écarté. Tu peux revenir dessus en bas de cette liste.']] }) => {
        const champ = h('textarea', { rows: 2, required: true, maxlength: 1000, 'aria-label': o.invite, placeholder: o.exemple ? o.exemple : aLire && !dit ? 'Ex. : la page est coupée' : 'Ex. : l’acte se trompe d’année' }); champ.value = o.texte ?? '';
        li.replaceChildren(...corps(), h('form', { class: 'saisie', onsubmit: (e) => { e.preventDefault(); const [, plus, fin] = o.choix[+(e.submitter?.value ?? 0)]; envoyer([{ ...g, ...plus, ...vise(y), motif: champ.value }], fin); } }, champ, h('div', { class: 'actions' }, o.choix.map(([t], i) => h('button', { class: i ? null : 'principal', value: i }, t)), bouton('Renoncer', () => { li.replaceChildren(...corps(), gestes()); li.querySelector('button')?.focus(); })))); champ.focus();
      };
      const corps = () => [
        h('p', {}, c.acte && y.nom ? [h('a', { href: `#/personne/${y.individu}` }, y.nom), ', '] : null, h('b', {}, nommer(y.nature)), y.desaccord ? ' : désaccord' : '', valeur ? ` : ${valeur}` : '', y.nature === 'MARIAGE' && y.nomAvec ? `, avec ${y.nomAvec}` : ''),
        faux ? h('p', {}, c.acte ? 'Cet acte' : ['L’acte ', c.lien(y.acte)], ' écrit ', h('b', {}, `le ${y.dates[0].date}`), ' ', citer(y.dates[0].passage), `, mais sa page affiche le ${y.date}, la date d’un autre acte.`)
          : dit ? h('p', {}, c.acte ? 'Cet acte' : ['L’acte ', c.lien(y.acte)], y.retabli ? ' (reconstitué)' : '', ' donne ', y.dates.map((d, i) => [i ? ' ou ' : '', h('b', {}, `le ${d.date}`), ' ', citer(d.passage)]), '. ', y.fiche ? [y.memeJour ? 'La fiche le dit déjà : ' : 'La fiche retient ', dApres(y.fiche, c), '.', y.memeJour ? ' Cet acte n’y est pas cité.' : y.repete ? ' Tu as déjà écarté la date de cet acte : il répète la même.' : y.conseil ? ` Conseil : ${y.conseil === 'fiche' ? 'garder la date de la fiche' : 'retenir celle de l’acte'}, un original est plus sûr qu’un acte reconstitué.` : ''] : 'La fiche n’a pas de date.')
          : h('p', { class: 'discret' }, perdue ? 'Réponse à refaire : elle ne correspond plus à l’acte ' : aLire ? 'Aucune date complète trouvée dans l’acte ' : 'Dans l’acte ', c.lien(y.acte), aLire && !perdue ? ' : à lire dans l’acte.' : perdue ? '.' : ', pas repris.', y.passage ? [' ', citer(y.passage)] : null, y.lieuAbsent ? ' Le lieu, lui, n’est pas dans l’acte.' : null),
        aLire && y.nature === 'MARIAGE' && !y.avec ? h('p', { class: 'discret' }, 'Son conjoint n’a pas encore de fiche reliée à cet acte.') : null].filter(Boolean);
      const gestes = () => h('div', { class: 'actions' },
        perdue ? null : aLire ? y.dates.map((d) => tenue ? [bouton(`Garder ${enLettres(tenue)}`, arbitrer(true, d.date), y.conseil === 'acte' ? null : 'principal'), bouton(`Retenir ${enLettres(d.date)}`, arbitrer(false, d.date), y.conseil === 'acte' ? 'principal' : null)] : h('span', { class: 'choix' }, bouton(y.memeJour ? 'Citer cet acte' : y.repete ? 'Noter la répétition' : `Reprendre le ${d.date}`, () => reprendre(d.date), y.dates.length === 1 ? 'principal' : null))) : bouton(faux ? `Corriger : l’acte dit le ${y.dates[0].date}` : 'Reprendre', () => reprendre(y.date), 'principal'),
        c.acte ? null : h('a', { class: 'bouton', href: `#/acte/${y.acte}` }, 'Ouvrir l’acte'), perdue ? null : bouton(aLire && !dit ? 'L’acte ne le dit pas' : 'Écarter', () => saisie()));
      li.replaceChildren(...corps(), gestes()); return li;
    };
    const metiers = x.alertes.filter((y) => y.nature === 'METIER'), retablir = (t, y, cible) => h('li', {}, c.acte && y.nom ? `${y.nom}, ` : '', h('b', {}, nommer(y.nature)), t, c.lien(y.acte), ` : ${y.motif} `, bouton('Annuler', () => envoyer([{ geste: 'retablir', id: y.individu, ...cible }], 'Remis à reprendre.'), 'lien')), clos = [...x.ecartees.map((y) => retablir(`, ${y.valeur}, écarté de l’acte `, y, { ecart: y.ecart })), ...x.absentes.map((y) => retablir(', absent de l’acte ', y, { reponse: y.reponse }))];
    if (!x.alertes.length && !clos.length) return null;
    zone.append(h('h2', {}, x.alertes.length ? 'À résoudre' : 'Écarté'), ...[x.alertes.length ? h('ul', {}, x.alertes.map(ligne)) : null,
      metiers.length > 1 ? h('p', { class: 'actions' }, bouton(`Reprendre les ${metiers.length} métiers`, () => envoyer(metiers.map((y) => ({ geste: 'reprendre', ...vise(y) })), `${metiers.length} métiers repris.`))) : null,
      clos.length ? x.alertes.length ? h('details', {}, h('summary', {}, `${clos.length} donnée${clos.length > 1 ? 's' : ''} écartée${clos.length > 1 ? 's' : ''}`), h('ul', {}, clos)) : h('ul', {}, clos) : null].filter(Boolean), message);
    return zone;
  }

  /** Sous « À prouver » : l'acte qui donne déjà la donnée, sinon ses actes à ouvrir. */
  function prouver(x, f, c) {
    const nature = TYPE[f.type]; if (!nature) return null;
    const y = x.alertes.find((z) => z.regle === 'L5' && z.nature === nature), bouton = (t, faire) => h('button', { type: 'button', class: 'lien', onclick: faire }, t);
    if (y) return bouton('Prouver par un acte', () => { document.querySelector('#a-resoudre')?.scrollIntoView({ block: 'center' }); document.querySelector('#a-resoudre button')?.focus({ preventScroll: true }); });
    const zone = h('div', {}), l = c.x.preuves.filter((q) => q.groupe !== 'proche');
    zone.append(bouton('Prouver par un acte', () => { zone.replaceChildren(h('p', { class: 'petit' }, l.length ? 'Cette date n’a été trouvée dans aucun de ses actes. À vérifier toi-même :' : 'Aucun acte sur sa fiche. Dépose un document dans la rubrique Documents.'), h('div', { class: 'sources' }, l.map((q) => c.lien(q.id)))); zone.querySelector('a')?.focus(); })); return zone;
  }
  /** Le bloc de la page d'un acte. Les autres actes s'ouvrent, celui-ci se nomme. */
  local.reportActe = async (n) => { const x = await src.reportActe(n).catch(() => null); return x && bloc(x, { acte: true, lien: (m) => +m === +n ? 'lui-même' : h('a', { class: 'source', href: `#/acte/${m}`, 'data-etat': window.GEN.etatActe(m) }, local.titre(m)) }); };
  local.report = async (id) => { const x = await src.report(id).catch(() => null); return x && { bloc: (c) => bloc(x, c), prouver: (f, c) => prouver(x, f, c) }; };
})();
