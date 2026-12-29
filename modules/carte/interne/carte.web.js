// Page « Carte » : un point par commune, une flèche par déménagement. Tout texte passe par des nœuds texte.
(() => {
  const { h, nom, plat } = window.GEN, F = { branche: '', nom: '', de: '', a: '', generation: '', personne: '', ancetres: false };
  let carte = null, attente = null;
  // Leaflet n'est chargé qu'à la première ouverture.
  const charger = () => attente ??= new Promise((ok, non) => { document.head.append(h('link', { rel: 'stylesheet', href: 'leaflet.css' }), h('script', { src: 'leaflet.js', onload: ok, onerror: () => { attente = null; non(new Error('la carte n’a pas pu se charger')); } })); });
  const jour = (an, fin) => /^\d{3,4}$/.test(an) ? Date.UTC(+an + (fin ? 1 : 0), 0, 1) / 864e5 : null;
  const annee = (j) => new Date(j * 864e5).getUTCFullYear();

  /** Courbe entre deux points : l'aller et le retour ne se superposent pas. */
  function arc(L, a, b) {
    const A = L.CRS.EPSG3857.project(L.latLng(a)), B = L.CRS.EPSG3857.project(L.latLng(b)), dx = B.x - A.x, dy = B.y - A.y, C = { x: (A.x + B.x) / 2 - dy * .18, y: (A.y + B.y) / 2 + dx * .18 };
    const en = (t) => L.point((1 - t) ** 2 * A.x + 2 * t * (1 - t) * C.x + t * t * B.x, (1 - t) ** 2 * A.y + 2 * t * (1 - t) * C.y + t * t * B.y);
    return { trait: Array.from({ length: 25 }, (_, k) => L.CRS.EPSG3857.unproject(en(k / 24))), milieu: L.CRS.EPSG3857.unproject(en(.5)), angle: -Math.atan2(dy, dx) * 180 / Math.PI };
  }

  window.GEN.carte = async ({ I, index, branches, src, id }) => {
    const [D] = await Promise.all([src.lire('carte'), charger()]), L = window.L, visibles = I.personnes.filter((p) => !p.masque), avec = visibles.filter((p) => D.personnes[p.id]);
    if (id && index.has(id)) Object.assign(F, { branche: '', nom: '', de: '', a: '', generation: '', personne: id, ancetres: false });
    const gen = new Map([[I.racine, 0]]); for (const x of gen.keys()) for (const r of ['pere', 'mere']) { const p = index.get(x)?.[r]?.[0]; if (p && !gen.has(p)) gen.set(p, gen.get(x) + 1); }
    const ascendants = (x) => { const s = new Set([x]); for (const y of s) for (const r of ['pere', 'mere']) { const p = index.get(y)?.[r]?.[0]; if (p) s.add(p); } return s; };
    const cadre = h('div', { class: 'cadre-carte', role: 'region', 'aria-label': 'Carte des lieux de vie' }), panneau = h('div', { class: 'panneau-carte' }), info = h('p', { class: 'info', 'aria-live': 'polite' }), fond = h('p', { class: 'note-lecture', hidden: true }, 'Fond de carte indisponible : il faut internet, et ouvrir le site par son adresse, pas par double-clic. Les points et les trajets restent justes.');
    let calque = null, fleches = [], recadrer = true, choisi = null;

    /** Personnes et étapes retenues par les filtres, tous cumulés. */
    function retenir() {
      const de = jour(F.de, false), a = jour(F.a, true), borne = de != null || a != null, asc = F.personne && F.ancetres ? ascendants(F.personne) : null, mots = plat(F.nom).trim();
      const dedans = (e) => !borne || e.f.some((f) => (f.min != null || f.max != null) && (f.max ?? f.min) >= (de ?? -Infinity) && (f.min ?? f.max) < (a ?? Infinity));
      return avec.filter((p) => (!F.personne || (asc ? asc.has(p.id) : p.id === F.personne)) && (F.branche === '' || branches.get(p.id) === +F.branche) && (F.generation === '' || gen.get(p.id) === +F.generation) && (!mots || [p.n, p.ne].some((n) => n && plat(n) === mots)))
        .map((p) => {
          const { suite, epars } = D.personnes[p.id], liens = [];
          for (let k = 1; k < suite.length; k++) { const x = suite[k - 1], y = suite[k], t0 = Math.max(...x.f.map((f) => f.max ?? f.min ?? -Infinity)), t1 = Math.min(...y.f.map((f) => f.min ?? f.max ?? Infinity)); if (!borne || (dedans(x) && dedans(y)) || (Number.isFinite(t0) && Number.isFinite(t1) && t0 < (a ?? Infinity) && t1 >= (de ?? -Infinity))) liens.push({ de: x.l, a: y.l, doute: y.doute }); }
          return { p, etapes: [...suite, ...epars].filter(dedans), liens };
        }).filter((x) => x.etapes.length || x.liens.length);
    }
    const faits = (e) => { const m = new Map(); for (const f of e.f) { const c = `${f.t}${f.probable ? ' (présence probable)' : ''}`; m.set(c, [...(m.get(c) ?? []), f.d].filter(Boolean)); } return [...m].map(([t, d]) => `${t}${d.length ? ` : ${d.join(' ; ')}` : ''}`).join('. '); };
    const lienFiche = (p) => h('a', { href: `#/personne/${p.id}` }, nom(p));

    function dessiner() {
      const l = retenir(), lieux = new Map(), liens = new Map();
      for (const x of l) {
        for (const e of x.etapes) { const m = lieux.get(e.l) ?? new Map(); m.set(x.p, [...(m.get(x.p) ?? []), e]); lieux.set(e.l, m); }
        for (const t of x.liens) { for (const k of [t.de, t.a]) if (!lieux.has(k)) lieux.set(k, new Map()); const b = branches.get(x.p.id), c = `${t.de}|${t.a}|${b}`, y = liens.get(c) ?? { ...t, b, sur: 0, qui: [] }; if (!t.doute) y.sur++; y.qui.push(x.p); liens.set(c, y); }
      }
      info.textContent = l.length ? `${l.length} personne${l.length > 1 ? 's' : ''}, ${lieux.size} lieu${lieux.size > 1 ? 'x' : ''}, ${liens.size} trajet${liens.size > 1 ? 's' : ''}.` : 'Personne ne correspond à ces filtres.';
      if (choisi != null && !lieux.has(choisi)) choisi = null;
      const ouvrir = (k) => { choisi = k; panneauLieux(); panneau.querySelector('h2')?.focus({ preventScroll: true }); };
      function panneauLieux() {
        const seul = F.personne && !F.ancetres && index.get(F.personne);
        if (choisi != null) {
          const m = [...lieux.get(choisi)].sort(([, x], [, y]) => (x[0].f[0].min ?? Infinity) - (y[0].f[0].min ?? Infinity));
          panneau.replaceChildren(h('h2', { tabindex: -1 }, D.lieux[choisi].nom), h('ul', {}, m.map(([p, e]) => h('li', { class: `b${branches.get(p.id)}` }, lienFiche(p), h('small', {}, e.map(faits).join('. '))))), m.length ? null : h('p', {}, 'Lieu de passage, hors de la période choisie.'), h('button', { type: 'button', onclick: () => { choisi = null; panneauLieux(); } }, seul ? 'Revenir au parcours' : 'Tous les lieux'));
        } else if (seul && l.length) {
          panneau.replaceChildren(h('h2', { tabindex: -1 }, nom(seul)), h('ol', {}, l[0].etapes.map((e) => h('li', { class: `b${branches.get(seul.id)}` }, h('button', { type: 'button', class: 'lien', onclick: () => ouvrir(e.l) }, D.lieux[e.l].nom), h('small', {}, faits(e))))), h('p', {}, h('a', { href: `#/personne/${seul.id}` }, 'Voir la fiche')));
        } else panneau.replaceChildren(h('h2', { tabindex: -1 }, 'Lieux'), h('ul', {}, [...lieux].filter(([, m]) => m.size).sort((x, y) => y[1].size - x[1].size).map(([k, m]) => h('li', {}, h('button', { type: 'button', class: 'lien', onclick: () => ouvrir(k) }, D.lieux[k].nom), h('small', {}, `${m.size} personne${m.size > 1 ? 's' : ''}`)))));
      }
      panneauLieux();
      if (!carte) return;
      calque?.remove(); calque = L.layerGroup().addTo(carte); fleches = [];
      for (const t of liens.values()) {
        const c = arc(L, D.lieux[t.de].p, D.lieux[t.a].p), bulle = () => h('span', {}, `${D.lieux[t.de].nom} → ${D.lieux[t.a].nom} : ${t.qui.length > 3 ? `${t.qui.length} personnes` : t.qui.map(nom).join(', ')}${t.sur ? '' : ' (ordre ou présence incertains)'}`);
        L.polyline(c.trait, { className: `trajet b${t.b}`, smoothFactor: 0, weight: Math.min(1.5 + t.qui.length * .7, 6), dashArray: t.sur ? null : '3 8' }).bindTooltip(bulle, { sticky: true }).addTo(calque);
        fleches.push([D.lieux[t.de].p, D.lieux[t.a].p, L.marker(c.milieu, { icon: L.divIcon({ className: `fleche b${t.b}`, iconSize: [18, 18], html: h('i', { style: `transform:rotate(${c.angle}deg)` }) }), interactive: false, keyboard: false })]);
      }
      for (const [k, m] of lieux) L.circleMarker(D.lieux[k].p, { radius: Math.min(4 + 1.8 * Math.sqrt(m.size), 16), className: 'commune' }).bindTooltip(() => h('span', {}, `${D.lieux[k].nom} : ${m.size}`)).on('click', () => ouvrir(k)).addTo(calque);
      if (recadrer && lieux.size) { carte.fitBounds(L.latLngBounds([...lieux.keys()].map((k) => D.lieux[k].p)), { padding: [40, 40], maxZoom: 11, animate: false }); recadrer = false; }
      montrerFleches();
    }
    /** De loin, une flèche couvrirait son trajet : elle n'apparaît qu'avec assez de place. */
    function montrerFleches() { for (const [a, b, m] of fleches) carte.latLngToContainerPoint(a).distanceTo(carte.latLngToContainerPoint(b)) > 44 ? m.addTo(calque) : m.remove(); }

    carte?.remove(); carte = null;
    // La carte a besoin de sa taille réelle : elle naît quand son cadre est affiché.
    const guet = new ResizeObserver(() => {
      if (!cadre.isConnected) { if (carte) guet.disconnect(); return; } if (!cadre.clientWidth) return; if (carte) return carte.invalidateSize();
      carte = L.map(cadre, { minZoom: 3, maxZoom: 15, scrollWheelZoom: false }); carte.attributionControl.setPrefix(false); carte.setView([50.6, 2.6], 7);
      // Le serveur de tuiles exige de savoir quel site l'appelle : le nom du site, jamais la page.
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© contributeurs OpenStreetMap', referrerPolicy: 'strict-origin', maxZoom: 15 }).on('tileerror', () => { fond.hidden = false; }).on('tileload', () => { fond.hidden = true; }).addTo(carte);
      carte.on('zoomend', montrerFleches); dessiner();
    });
    guet.observe(cadre);

    const changer = (c) => (e) => { F[c] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; choisi = null; recadrer = true; dessiner(); };
    const ch = (t, n) => h('label', {}, t, n), choix = (t, c, l) => ch(t, h('select', { onchange: changer(c) }, l.map(([v, x]) => h('option', { value: v, selected: String(F[c]) === String(v) }, x))));
    const pere = (x, r) => index.get(index.get(x)?.[r]?.[0]), grands = [['pere', 'pere'], ['pere', 'mere'], ['mere', 'pere'], ['mere', 'mere']].map(([a, b], k) => [k, pere(pere(I.racine, a)?.id, b)]).filter(([, p]) => p && !p.masque && p.n);
    const noms = [...new Set(avec.flatMap((p) => [p.n, p.ne]).filter(Boolean).map((n) => n.charAt(0) + n.slice(1).toLowerCase()))].sort((x, y) => x.localeCompare(y, 'fr')), libelle = (p) => p ? `${nom(p)} (${p.id.slice(0, 8)})` : '', gens = [...new Set(avec.map((p) => gen.get(p.id)).filter((g) => g != null))].sort((x, y) => x - y);
    const depuis = avec.flatMap((p) => D.personnes[p.id].suite.flatMap((e) => e.f.map((f) => f.min))).filter((x) => x != null).reduce((x, y) => Math.min(x, y), Infinity);
    dessiner();
    return [h('div', { class: 'ouverture' }, h('h1', {}, 'Où ils ont vécu'), h('p', { class: 'sous-titre' }, `Chaque point est une commune, chaque flèche un déplacement${Number.isFinite(depuis) ? `, depuis ${annee(depuis)}` : ''}. Pointillé : ordre ou présence incertains.`)),
      h('form', { class: 'reglages', onsubmit: (e) => e.preventDefault() },
        choix('Branche', 'branche', [['', 'Toutes'], ...grands.map(([k, p]) => [k, p.n])]), choix('Nom de famille', 'nom', [['', 'Tous'], ...noms.map((n) => [n, n])]), choix('Génération', 'generation', [['', 'Toutes'], ...gens.map((g) => [g, g === 0 ? 'Point de départ' : g === 1 ? 'Parents' : g === 2 ? 'Grands-parents' : `${g}e`])]),
        ch('De', h('input', { value: F.de, size: 5, inputmode: 'numeric', placeholder: '1700', oninput: changer('de') })), ch('à', h('input', { value: F.a, size: 5, inputmode: 'numeric', placeholder: '1900', oninput: changer('a') })),
        ch('Personne', h('input', { list: 'gens-carte', value: libelle(index.get(F.personne)), placeholder: 'Toutes', onfocus: (e) => e.target.select(), onchange: (e) => { const m = e.target.value.match(/\(([0-9a-f]{8})\)$/); F.personne = (m && avec.find((p) => p.id.startsWith(m[1]))?.id) || ''; e.target.value = libelle(index.get(F.personne)); choisi = null; recadrer = true; dessiner(); } })), h('datalist', { id: 'gens-carte' }, avec.map((p) => h('option', { value: libelle(p) }))),
        h('label', {}, h('input', { type: 'checkbox', checked: F.ancetres, onchange: changer('ancetres') }), ' et ses ancêtres'),
        h('button', { type: 'button', onclick: (e) => { Object.assign(F, { branche: '', nom: '', de: '', a: '', generation: '', personne: '', ancetres: false }); for (const x of e.target.form.elements) if (x.type === 'checkbox') x.checked = false; else if (x.tagName !== 'BUTTON') x.value = ''; choisi = null; recadrer = true; dessiner(); } }, 'Tout afficher')),
      info, fond, h('div', { class: 'plan' }, cadre, panneau)];
  };
})();
