// Application : arbre, mur d'actes, époque, chiffres, fiches. Tout texte passe par des nœuds texte, jamais par du HTML.
(async () => {
  const $ = (q) => document.querySelector(q), main = $('#contenu');
  const { h, plat, nom, STATUT } = window.GEN, local = window.GEN.local;
  const src = window.GEN_SOURCE;
  await src.pret();
  let connue = await src.version?.().catch(() => null), I;
  try { I = await src.lire('index'); } catch (e) { main.replaceChildren(h('p', { class: 'erreur' }, `Impossible de lire les données : ${e.message}.`)); return; }
  let index, visibles, mur, cles, branches;
  const indexer = () => { index = new Map(I.personnes.map((p) => [p.id, p])); cles = I.personnes.filter((p) => !p.masque).map((p) => [plat(nom(p)), p]); /* Une fratrie se cherche et a sa fiche, mais ne compte nulle part. */ visibles = I.personnes.filter((p) => !p.masque && !p.f); mur = I.mur.filter((x) => !x.f); branches = window.brancher(index, I.racine); };
  indexer(); const titre = () => [I.titre, window.GEN.arbre].filter(Boolean).join(' ');
  window.GEN.recharger = async () => { I = await src.lire('index'); indexer(); };
  /** En local, la base change pendant qu'on navigue : ce que le navigateur a gardé ne vaut que si elle n'a pas bougé. */
  const rafraichir = async () => { const v = await src.version(); if (v !== connue) { src.oublier(); await window.GEN.recharger(); local.perimer(); } connue = v; };
  window.GEN.personne = (id) => index.get(id); window.GEN.gens = () => I.personnes.filter((p) => !p.masque); window.GEN.duMur = (id) => I.mur.find((x) => x.id === String(id)); /** Seul état d'un acte dans le navigateur : validé ou à valider. */ window.GEN.etatActe = (id) => window.GEN.duMur(id)?.valide ? 'valide' : 'a-valider'; window.GEN.branche = (id) => branches.has(id) ? `b${branches.get(id)}` : '';
  const vers = (id, t) => index.has(id) && !index.get(id).masque ? h('a', { href: `#/personne/${id}` }, t ?? nom(index.get(id))) : h('span', {}, 'personne non publiée');
  if (local) { $('nav').prepend(h('a', { href: '#/valider' }, 'À valider ', h('span', { class: 'compte', id: 'reste' })), h('a', { href: '#/a-faire' }, 'À faire ', h('span', { class: 'compte', id: 'taches' }))); $('nav').append(h('a', { href: '#/audit' }, 'Audit')); }
  document.title = titre(); $('#titre').textContent = I.titre;

  // --- Recherche
  const champ = $('#cherche'), liste = $('#trouves');
  const fermer = () => { liste.hidden = true; liste.replaceChildren(); };
  champ.addEventListener('input', () => {
    const mots = plat(champ.value).split(/\s+/).filter(Boolean); if (!mots.length) return fermer();
    const r = cles.filter(([c]) => mots.every((m) => c.includes(m))).slice(0, 12);
    liste.replaceChildren(...(r.length ? r.map(([, p]) => h('li', {}, h('a', { href: `#/personne/${p.id}`, onclick: () => { champ.value = ''; fermer(); } }, nom(p), h('small', {}, ` ${p.a}`)))) : [h('li', {}, 'Personne')])); liste.hidden = false;
  });
  champ.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermer(); if (e.key === 'ArrowDown' && !liste.hidden) { e.preventDefault(); liste.querySelector('a')?.focus(); } if (e.key === 'Enter') liste.querySelector('a')?.click(); });
  liste.addEventListener('keydown', (e) => {
    const l = [...liste.querySelectorAll('a')], i = l.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); l[i + 1]?.focus(); } if (e.key === 'ArrowUp') { e.preventDefault(); (l[i - 1] ?? champ).focus(); } if (e.key === 'Escape') { fermer(); champ.focus(); }
  });

  // --- Onglet 1
  let toutInclure = false;
  const qui = (x) => x ? vers(x.id, x.nom) : '–';
  const tableau = (titre, tetes, lignes) => h('div', { class: 'defile' }, h('table', {}, h('caption', {}, titre), h('thead', {}, h('tr', {}, tetes.map((t) => h('th', { scope: 'col' }, t)))), h('tbody', {}, lignes.map((l) => h('tr', {}, l.map((c, i) => h(i ? 'td' : 'th', i ? {} : { scope: 'row' }, c)))))));
  function stats() {
    const s = I.stats[toutInclure ? 'tout' : 'valide'], moy = (x) => x.n ? [String(x.moyenne).replace('.', ','), h('small', {}, ` (${x.n})`)] : '–';
    const carte = (v, t) => h('div', { class: 'carte' }, h('b', {}, v), t), freq = (t, l) => h('section', {}, h('h3', {}, t), l.length ? h('ol', { class: 'classement' }, l.map((x) => h('li', {}, x.nom, h('small', {}, x.n)))) : h('p', {}, 'Aucun.'));
    const loin = (x) => [x.date ? h('p', {}, 'Par la date : ', qui(x.date), `, ${x.date.date}`) : null, x.generation ? h('p', {}, 'Par la génération : ', qui(x.generation), `, génération ${x.generation.g}`) : h('p', {}, 'Aucun ancêtre.')];
    return [h('div', { class: 'ouverture' }, h('h1', {}, 'En chiffres'),
      h('label', { class: 'choix' }, h('input', { type: 'checkbox', checked: toutInclure, onchange: (e) => { toutInclure = e.target.checked; afficher(); $('.choix input').focus(); } }), ' Inclure les personnes non validées')),
      h('div', { class: 'cartes' }, carte(s.total, 'individus'), carte(s.hommes, 'hommes'), carte(s.femmes, 'femmes'), toutInclure && Object.entries(s.statuts).map(([k, n]) => carte(n, STATUT[k].toLowerCase())), carte(s.avancement.actes, 'actes relevés')),
      h('h2', {}, 'Ancêtres', s.racine ? [' de ', qui(s.racine)] : ''),
      h('p', { class: 'doux' }, 'Prouvé : chaque lien jusqu’à lui figure dans un acte validé.'), h('div', { class: 'colonnes' }, h('section', {}, h('h3', {}, 'Le plus lointain, prouvé'), loin(s.lointain.prouve)), h('section', {}, h('h3', {}, 'Le plus lointain, supposé'), loin(s.lointain.suppose))),
      s.generations.length ? tableau('Ancêtres trouvés par génération', ['Génération', 'Trouvés', 'Possibles', ''], s.generations.map((g) => [g.g, g.trouves, g.possibles, h('span', { class: 'jauge', role: 'img', 'aria-label': `${g.trouves} sur ${g.possibles}` }, h('i', { style: `width:${100 * g.trouves / g.possibles}%` }))])) : null,
      h('h3', {}, 'Communs à plusieurs branches'), s.communs.length ? h('ul', {}, s.communs.map((c) => h('li', {}, qui(c), ` : n° ${c.numeros.join(', ')}`))) : h('p', {}, 'Aucun.'),
      h('h2', {}, 'Par siècle'), s.siecles.length ? tableau('Moyennes, et nombre de cas entre parenthèses', ['Siècle', 'Âge au mariage, hommes', 'femmes', 'Âge au décès', 'Enfants par couple'], s.siecles.map((x) => [`${x.siecle}e`, moy(x.mariageH), moy(x.mariageF), moy(x.deces), moy(x.enfants)])) : h('p', {}, 'Pas assez de dates.'),
      h('h2', {}, 'Les plus fréquents'), h('div', { class: 'colonnes' }, freq('Noms', s.noms), freq('Prénoms', s.prenoms), freq('Métiers', s.metiers), freq('Lieux', s.lieux)),
      h('h2', {}, 'Records'), h('ul', {},
        h('li', {}, 'Plus longue vie : ', s.records.vie ? [qui(s.records.vie), `, ${s.records.vie.ans} ans`] : '–'),
        h('li', {}, 'Plus long mariage : ', s.records.mariage ? [qui(s.records.mariage.a), ' et ', qui(s.records.mariage.b), `, ${s.records.mariage.ans} ans`] : '–'),
        h('li', {}, 'Plus grande fratrie : ', s.records.fratrie ? [`${s.records.fratrie.n} enfants de `, s.records.fratrie.parents.map((p, i) => [i ? ' et ' : '', qui(p)])] : '–'),
        h('li', {}, 'Distance entre naissance et décès : ', s.distance.n ? [`${String(s.distance.moyenne).replace('.', ',')} km en moyenne (${s.distance.n}), au plus ${s.distance.max.km} km pour `, qui(s.distance.max)] : 'aucun couple de lieux situé')),
      h('h2', {}, 'Avancement'), h('p', {}, `${s.avancement.actes} acte(s) relevé(s) sur ${s.avancement.vues} vue(s) consultée(s). ${s.avancement.sourceUnique} fait(s) ou lien(s) sur ${s.avancement.elements} n'ont qu'une source.`),
      h('details', {}, h('summary', {}, `${s.avancement.bloquees.length} branche(s) sans parents connus`), h('ul', {}, s.avancement.bloquees.map((x) => h('li', {}, qui(x)))))];
  }

  // --- Arbre
  const R = { racine: I.racine, generations: 10, preuves: false, date: '' };
  function arbre() {
    const zone = h('div', { class: 'cadre-roue' }), info = h('p', { class: 'info', 'aria-live': 'polite' }), legende = h('ul', { class: 'legende', 'aria-label': 'Légende' });
    const jour = () => { const m = R.date.trim().match(/^(?:(\d{1,2})[/ ](\d{1,2})[/ ])?(\d{3,4})$/); if (!m) return null; const d = new Date(0); d.setUTCFullYear(+m[3], m[2] ? m[2] - 1 : 6, m[1] ? +m[1] : 1); return Math.round(d / 864e5); };
    const parent = (id, r) => index.get(index.get(id)?.[r]?.[0]);
    const dessiner = () => {
      const j = jour(), { svg, total } = window.dessinerRoue({ index, ...R, jour: j, suivi: local?.suivi() }); zone.replaceChildren(svg); zone.scrollLeft = (zone.scrollWidth - zone.clientWidth) / 2;
      info.textContent = R.date.trim() && j == null ? 'Date attendue : 1871 ou 01/06/1871.' : j != null ? `${total} personnes. Contour noir : en vie. Tirets : peut-être en vie.` : R.preuves ? 'Couleur pleine : prouvé par un acte validé. Plus pâle : candidat, puis à prouver.' : '';
      const p = parent(R.racine, 'pere'), m = parent(R.racine, 'mere'), noms = [p && parent(p.id, 'pere'), p && parent(p.id, 'mere'), m && parent(m.id, 'pere'), m && parent(m.id, 'mere')];
      legende.replaceChildren(...noms.map((x, i) => x?.n && !x.masque ? h('li', {}, h('span', { class: `echantillon b${i}` }), x.n) : null).filter(Boolean), ...(R.preuves ? [] : [h('li', {}, h('span', { class: 'echantillon' }), 'Plein : validé'), h('li', {}, h('span', { class: 'echantillon pale' }), 'Pâle : à valider'), ...[['en_cours', 'Hachuré : candidat avec acte'], ['sans_acte', 'Points : candidat sans acte'], ['a_revoir', 'Quadrillé : à revoir']].filter(([st]) => svg.querySelector(`.${st}`)).map(([st, t]) => h('li', {}, h('span', { class: `echantillon ${st}` }), t))]), h('li', {}, h('span', { class: 'echantillon trou' }), 'À trouver'),
        ...(svg.querySelector('.lisere') ? [h('li', {}, h('span', { class: 'echantillon bord a_valider' }), 'Bord orange : acte à valider'), h('li', {}, h('span', { class: 'echantillon bord a_chercher' }), 'Bord clair : reste à chercher. Sans bord : terminé')] : []),
        ...(svg.querySelector('.pastille-neuf') ? [h('li', {}, h('span', { class: 'echantillon neuf' }), 'Pastille rouge : du nouveau depuis ta dernière visite')] : []));
    };
    const libelle = (id) => !index.get(id) ? '' : index.get(id).masque ? 'personne non publiée' : `${nom(index.get(id))} (${id.slice(0, 8)})`, ici = index.get(R.racine), an = Math.min(...visibles.map((p) => +(p.a.match(/\d{4}/)?.[0] ?? Infinity)));
    queueMicrotask(dessiner);
    // Les liserés et les pastilles arrivent après : l'arbre ne les attend pas, et ne bouge pas s'il y a déjà les bons.
    local?.suivre().then((change) => {
      if (!change || !zone.isConnected) return; const x = zone.scrollLeft, foyer = zone.contains(document.activeElement) && document.activeElement.getAttribute('href');
      dessiner(); zone.scrollLeft = x; if (foyer) zone.querySelector(`a[href="${foyer}"]`)?.focus({ preventScroll: true });
    }).catch(() => {});
    return [h('div', { class: 'accueil' }, h('div', { class: 'ouverture' }, h('h1', {}, ici && !ici.masque ? `Les ancêtres de ${(ici.p ?? nom(ici)).split(/\s+/)[0]}` : 'Nos ancêtres'), h('p', { class: 'sous-titre' }, `${visibles.length} personnes et ${mur.length} actes${Number.isFinite(an) ? `, jusqu’en ${an}` : ''}.`)), legende, zone), info,
      h('form', { class: 'reglages', onsubmit: (e) => e.preventDefault() },
        h('label', {}, 'Partir de', h('input', { list: 'racines', value: libelle(R.racine), onfocus: (e) => e.target.select(), onchange: (e) => { const m = e.target.value.match(/\(([0-9a-f]{8})\)$/), p = m && visibles.find((x) => x.id.startsWith(m[1])); if (p) { R.racine = p.id; afficher(); } else e.target.value = libelle(R.racine); } })), h('datalist', { id: 'racines' }, visibles.map((p) => h('option', { value: `${nom(p)} (${p.id.slice(0, 8)})` }))),
        h('label', {}, 'Générations', h('select', { onchange: (e) => { R.generations = +e.target.value; dessiner(); } }, [3, 4, 5, 6, 7, 8, 10].map((g) => h('option', { value: g, selected: g === R.generations }, g === 10 ? 'Toutes' : g)))),
        h('label', {}, 'En vie le', h('input', { value: R.date, placeholder: '1871 ou 01/06/1871', size: 18, oninput: (e) => { R.date = e.target.value; dessiner(); } })),
        h('button', { type: 'button', 'aria-pressed': String(R.preuves), onclick: (e) => { R.preuves = !R.preuves; e.target.setAttribute('aria-pressed', R.preuves); dessiner(); } }, 'Voir la solidité des preuves'))];
  }

  // --- Mur d'actes
  let genre = null;
  const guetteur = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) { guetteur.unobserve(e.target); (src.vignette ?? src.image)(e.target.dataset.image).then((u) => { e.target.src = u; }, () => e.target.remove()); } }, { rootMargin: '400px' });
  function actes() {
    const zone = h('div', {}), genres = Object.entries(I.groupes).filter(([g]) => mur.some((x) => x.g === g)), filtres = h('div', { class: 'filtres', role: 'group', 'aria-label': 'Type d’acte' });
    const remplir = () => {
      const l = mur.filter((x) => !genre || x.g === genre), siecles = Map.groupBy(l, (x) => x.an ? `${Math.floor((x.an - 1) / 100) + 1}e siècle` : 'Sans date');
      filtres.replaceChildren(...[[null, 'Tous', mur.length], ...genres.map(([g, t]) => [g, t, mur.filter((x) => x.g === g).length])].map(([g, t, n]) => h('button', { type: 'button', 'aria-pressed': String(g === genre), onclick: () => { genre = g; remplir(); } }, t, h('span', {}, n))));
      zone.replaceChildren(...[...siecles].flatMap(([t, a]) => [h('h2', { class: 'siecle' }, t), h('ul', { class: 'mur' }, a.map((x) => {
        const img = x.image && h('img', { alt: '', 'data-image': x.image }); if (img) guetteur.observe(img);
        const corps = [h('span', { class: 'vignette' }, img ?? 'Sans image'), h('span', {}, h('strong', {}, x.date ?? 'Sans date'), window.GEN.titreActe(x), x.lieu ? h('small', {}, ` ${x.lieu}`) : null, ' ', window.GEN.local?.marque(x.id) ?? null)];
        return h('li', { class: x.qui ? `b${branches.get(x.qui)}` : null }, x.qui ? h('a', { href: `#/personne/${x.qui}/${x.id}` }, corps) : corps);
      }))]));
    };
    remplir(); return [h('div', { class: 'ouverture' }, h('h1', {}, 'Les actes'), h('p', { class: 'sous-titre' }, 'Du plus ancien au plus récent. Chaque image ouvre l’acte et sa transcription.')), filtres, zone];
  }

  // --- Onglet 3
  let filtres = null;
  async function frise() {
    const F = await src.lire('frises'), evts = F.flatMap((f) => f.evenements.map((e) => ({ ...e, frise: f.id, pays: f.nom }))).sort((a, b) => a.min - b.min);
    filtres ??= { frises: new Set(F.map((f) => f.id)), cats: new Set(evts.map((e) => e.categorie)), majeurs: false };
    const vivants = (e) => { const m = (e.min + e.max) / 2, r = { oui: [], 'peut-etre': [] }; for (const p of visibles) r[window.enVie(p.v, m)]?.push(p); return r; };
    const zone = h('ol', { class: 'chrono' }), info = h('p', { class: 'info', 'aria-live': 'polite' });
    const remplir = () => {
      const l = evts.filter((e) => filtres.frises.has(e.frise) && filtres.cats.has(e.categorie) && (!filtres.majeurs || e.importance === 3)); info.textContent = `${l.length} événement(s).`;
      zone.replaceChildren(...l.map((e) => {
        const v = vivants(e), n = v.oui.length, m = v['peut-etre'].length;
        return h('li', { class: `${e.frise} i${e.importance}${e.approx ? ' approx' : ''}` }, h('time', {}, e.texte), h('div', {}, h('strong', {}, e.titre), h('small', {}, ` ${e.pays}, ${e.categorie}`),
          n + m ? h('details', {}, h('summary', {}, `${n} en vie${m ? `, ${m} peut-être` : ''}`), h('ul', {}, [...v.oui.map((p) => [p, '']), ...v['peut-etre'].map((p) => [p, ' (peut-être)'])].map(([p, t]) => h('li', {}, vers(p.id), t)))) : null,
          h('small', { class: 'source' }, `Source : ${e.source}`)));
      }));
    };
    const cases = (titre, valeurs, ens) => h('fieldset', {}, h('legend', {}, titre), valeurs.map(([v, t]) => h('label', {}, h('input', { type: 'checkbox', checked: ens.has(v), onchange: (e) => { e.target.checked ? ens.add(v) : ens.delete(v); remplir(); } }), ` ${t}`)));
    remplir();
    return [h('div', { class: 'ouverture' }, h('h1', {}, 'Leur époque'), h('p', { class: 'sous-titre' }, 'Les événements, et qui était en vie à ce moment.')), h('form', { class: 'reglages' }, cases('Frises', F.map((f) => [f.id, f.nom]), filtres.frises), cases('Catégories', [...new Set(evts.map((e) => e.categorie))].sort().map((c) => [c, c]), filtres.cats),
      h('label', {}, h('input', { type: 'checkbox', checked: filtres.majeurs, onchange: (e) => { filtres.majeurs = e.target.checked; remplir(); } }), ' Événements majeurs seulement')), info, zone];
  }

  // --- Navigation
  let tour = 0;
  async function afficher(surPlace) {
    const [, page = 'arbre', id, cible] = location.hash.split('/'), moi = ++tour;
    for (const a of document.querySelectorAll('nav a')) a.getAttribute('href') === `#/${page}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
    let c;
    try { if (local) await rafraichir(); c = await (page === 'stats' ? stats() : page === 'actes' ? (await window.GEN.local?.charger('actes'), actes()) : page === 'frise' ? frise() : page === 'carte' ? window.GEN.carte({ I, index, branches, src, id }) : page === 'personne' ? window.GEN.fiche({ I, index, vers, id, cible, ouvrirRoue: (r) => { R.racine = r; location.hash = '#/arbre'; }, ...surPlace }) : page === 'valider' && local ? local.page(id) : page === 'a-faire' && local ? local.aFaire() : page === 'audit' && local ? local.audit() : page === 'acte' && local ? local.acte(id) : page === 'dossier' && local ? local.dossier(id) : arbre()); }
    catch (e) { c = [h('div', { class: 'ouverture' }, h('h1', {}, 'Erreur')), h('p', { class: 'erreur' }, e.message)]; }
    if (moi !== tour || (surPlace?.si && !surPlace.si())) return false;
    document.body.dataset.page = page; main.replaceChildren(...c.flat(3).filter(Boolean)); document.title = `${main.querySelector('h1').textContent.trim()} – ${titre()}`;
    local?.charger('actes').catch(() => {}); // le compteur de l'en-tête, une fois la page montrée
  }
  /** Redessine la page sans défiler, après une décision. si : demandé au dernier moment ; faux, la page reste telle quelle. */
  window.GEN.relire = (info, si) => afficher({ surPlace: true, info, si });
  addEventListener('hashchange', async () => { if (location.hash && !location.hash.startsWith('#/')) return; fermer(); await afficher(); scrollTo(0, 0); main.focus({ preventScroll: true }); });
  await afficher(); local?.aFaire().catch(() => {});
})();
