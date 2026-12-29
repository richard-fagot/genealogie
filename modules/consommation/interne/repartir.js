// Calcul pur, à partir des nombres relevés. Ce qui est mesuré et ce qui est estimé sont comptés à part.
export const PIXELS_PAR_TOKEN = 750;
const somme = (l, f) => l.reduce((s, x) => s + f(x), 0);

/** Partage un total entre des éléments selon leur poids ; la somme des parts redonne toujours le total. */
export function partager(total, poids) {
  const s = somme(poids, (p) => p); return s ? poids.map((p) => total * p / s) : poids.map(() => total / poids.length);
}

/** Parts d'un journal : [{requete, sens:'ajout'|'sortie', type, action, tokens, mesure, portage}] et tokens de chaque image. */
export function repartir(requetes) {
  const parts = [], images = []; let segment = [], avant = null;
  const clore = () => {
    // Un ajout est relu à chaque requête suivante, jusqu'au prochain résumé ; une sortie est d'abord écrite en cache, puis relue.
    segment.forEach((l, i) => { for (const p of l) { p.portage = p.tokens * Math.max(0, segment.length - 1 - i - (p.sens === 'sortie' ? 1 : 0)); parts.push(p); } }); segment = [];
  };
  for (const r of requetes) {
    const contexte = r.entree + r.cache_lu + r.cache_ecrit, l = [], ajout = avant ? contexte - avant.contexte - avant.sortie : contexte, neuf = !avant || r.coupure || ajout < 0;
    const p = (sens, type, tokens, mesure, action = null) => l.push({ requete: r, sens, type, tokens, mesure, action });
    if (neuf) { clore(); p('ajout', 'contexte', contexte, true); for (const x of r.recus) for (const m of x.images) images.push({ ...m, requete: r, tokens: m.largeur * m.hauteur / PIXELS_PAR_TOKEN, mesure: false }); }
    else if (!r.recus.length) p('ajout', 'consignes', ajout, true);
    else {
      const theorie = r.recus.map((x) => somme(x.images, (m) => m.largeur * m.hauteur / PIXELS_PAR_TOKEN)), pixels = somme(theorie, (t) => t), echelle = pixels > ajout ? ajout / pixels : 1, seul = r.recus.length === 1;
      if (seul) p('ajout', r.recus[0].type, ajout, true, r.recus[0].id);
      else {
        const reste = partager(ajout - pixels * echelle, [...r.recus.map((x) => x.resultat ?? 0), r.autre]);
        r.recus.forEach((x, i) => p('ajout', x.type, theorie[i] * echelle + reste[i], false, x.id)); if (reste.at(-1)) p('ajout', 'consignes', reste.at(-1), false);
      }
      for (const x of r.recus) for (const m of x.images) { const net = seul && x.images.length === 1 && x.type === 'image' && (x.resultat ?? 0) + r.autre < 100; images.push({ ...m, requete: r, tokens: net ? ajout : m.largeur * m.hauteur / PIXELS_PAR_TOKEN * echelle, mesure: net }); }
    }
    if (r.reflexion) p('sortie', 'reflexion', r.reflexion, true);
    const ecrit = r.sortie - r.reflexion, blocs = [...(r.texte ? [{ type: 'reponse', longueur: r.texte }] : []), ...r.actions];
    if (ecrit > 0) { if (!blocs.length) p('sortie', 'reponse', ecrit, false); else partager(ecrit, blocs.map((b) => b.longueur)).forEach((t, i) => p('sortie', blocs[i].type, t, blocs.length === 1, blocs[i].id)); }
    segment.push(l); avant = { contexte, sortie: r.sortie };
  }
  clore(); return { parts, images };
}

const COMPTEURS = ['entree', 'sortie', 'cache_ecrit', 'cache_lu'];
export const compter = (l) => Object.fromEntries(COMPTEURS.map((c) => [c, somme(l, (r) => r[c])]));
/** Pages d'un agent : les requêtes entre deux dépôts vont à la page déposée. Avant la première image et après le dernier dépôt : hors page. */
export function parPage(requetes, depots) {
  if (!depots.length) return { pages: [], hors: compter([]) };
  const rang = new Map(requetes.map((r, i) => [r.id, i])), parRequete = new Map();
  for (const d of depots) { const i = rang.get(d.requete); if (i != null) parRequete.set(i, [...(parRequete.get(i) ?? []), d]); }
  const fins = [...parRequete.keys()].sort((a, b) => a - b), vue = requetes.findIndex((r) => r.actions.some((x) => x.type === 'image' || x.type === 'capture'));
  let debut = vue >= 0 && vue <= fins[0] ? vue : 0; const pages = [], hors = requetes.slice(0, debut);
  for (const fin of fins) {
    const l = requetes.slice(debut, fin + 1), ici = parRequete.get(fin).filter((d) => d.vue != null); debut = fin + 1; if (!ici.length) { hors.push(...l); continue; }
    const c = compter(l); for (const d of ici) pages.push({ ...d, le: requetes[fin].le, ...Object.fromEntries(COMPTEURS.map((k) => [k, c[k] / ici.length])) });
  }
  hors.push(...requetes.slice(debut)); return { pages, hors: compter(hors) };
}
