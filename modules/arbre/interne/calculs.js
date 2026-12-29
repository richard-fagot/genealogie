import { AN } from '../../../commun/dates.js';
import { naissance, deces, borne, POSTHUMES } from '../../../commun/vie.js';
import { phonetique, plat } from '../../../commun/noms.js';
import { lireIndividus, nomComplet } from '../../validation/contrat.js';

/** Arbre indexé. statuts : ['valide'] par défaut ; ajouter 'a_valider', 'en_cours' pour voir les propositions. */
export function charger(a, statuts) { return indexer(lireIndividus(a, statuts)); }

export function indexer({ individus, unions, filiations }) {
  const index = new Map(individus.map((i) => [i.id, i]));
  return { individus, unions, filiations, index, parentsDe: Map.groupBy(filiations, (f) => f.enfant), enfantsDe: Map.groupBy(filiations, (f) => f.parent) };
}

const RANG = { biologique: 0, reconnaissance: 1, adoption: 2 };
/** Père et mère retenus pour la numérotation : par le sang d'abord, l'adoption à défaut. */
export function parentsSosa(arbre, id) {
  const l = [...(arbre.parentsDe.get(id) ?? [])].sort((x, y) => RANG[x.nature] - RANG[y.nature]);
  return { pere: l.find((f) => f.role === 'pere')?.parent, mere: l.find((f) => f.role === 'mere')?.parent };
}

/** Numéros Sosa depuis une racine. @returns {Map<string, bigint[]>} plusieurs numéros si plusieurs branches */
export function sosa(arbre, racine) {
  if (!arbre.index.has(racine)) throw new Error('Racine absente de l\'arbre');
  const r = new Map();
  const monter = (id, n, chemin) => {
    if (!id || chemin.has(id)) return; // boucle : signalée par controler
    r.has(id) ? r.get(id).push(n) : r.set(id, [n]);
    const { pere, mere } = parentsSosa(arbre, id), c = new Set(chemin).add(id);
    monter(pere, 2n * n, c); monter(mere, 2n * n + 1n, c);
  };
  monter(racine, 1n, new Set());
  return r;
}

const MOIS = AN / 12;

/**
 * Contrôle de cohérence. Une date approximative n'alerte que si aucune valeur possible ne convient. Ne corrige rien.
 * @returns {{niveau:'impossible'|'a_verifier', code:string, individus:string[], message:string}[]}
 */
export function controler(arbre) {
  const alertes = [], nom = (id) => nomComplet(arbre.index.get(id));
  const dire = (niveau, code, individus, message) => alertes.push({ niveau, code, individus, message });
  const N = new Map(arbre.individus.map((i) => [i.id, naissance(i)])), D = new Map(arbre.individus.map((i) => [i.id, deces(i)]));

  for (const f of arbre.filiations) {
    const e = N.get(f.enfant), p = N.get(f.parent), d = D.get(f.parent), qui = [f.enfant, f.parent];
    if (e.max < p.min) { dire('impossible', 'naissance_avant_parent', qui, `${nom(f.enfant)} naît avant son parent ${nom(f.parent)}`); continue; }
    if (f.nature === 'adoption') continue;
    const ageMax = (e.max - p.min) / AN, ageMin = (e.min - p.max) / AN;
    if (f.role === 'mere') {
      if (e.min > d.max) dire('impossible', 'naissance_apres_deces_mere', qui, `${nom(f.enfant)} naît après le décès de sa mère ${nom(f.parent)}`);
      if (ageMax < 15) dire('a_verifier', 'mere_jeune', qui, `${nom(f.parent)}, mère de ${nom(f.enfant)} avant 15 ans`);
      if (ageMin > 50) dire('a_verifier', 'mere_agee', qui, `${nom(f.parent)}, mère de ${nom(f.enfant)} après 50 ans`);
    } else {
      if (e.min > d.max + 10 * MOIS) dire('impossible', 'naissance_apres_deces_pere', qui, `${nom(f.enfant)} naît plus de 10 mois après le décès de son père ${nom(f.parent)}`);
      if (ageMin > 65) dire('a_verifier', 'pere_age', qui, `${nom(f.parent)}, père de ${nom(f.enfant)} après 65 ans`);
    }
  }

  const unionsDe = new Map(arbre.individus.map((i) => [i.id, []]));
  for (const u of arbre.unions) for (const id of [u.a, u.b]) if (id) unionsDe.get(id)?.push(u);
  for (const i of arbre.individus) {
    const d = D.get(i.id), n = N.get(i.id);
    for (const f of [...i.faits, ...unionsDe.get(i.id).flatMap((u) => u.faits)])
      if (!POSTHUMES.has(f.type) && borne(f).min > d.max) dire('impossible', 'fait_apres_deces', [i.id], `${nom(i.id)} : ${f.type.toLowerCase()} daté après son décès`);
    if ((d.min - n.max) / AN > 100) dire('a_verifier', 'plus_de_100_ans', [i.id], `${nom(i.id)} aurait vécu plus de 100 ans`);
    const mariages = unionsDe.get(i.id).map((u) => ({ u, d: borne(u.faits.find((f) => f.type === 'MARIAGE')), marie: u.faits.some((f) => f.type === 'MARIAGE'), autre: u.a === i.id ? u.b : u.a })).filter((m) => m.marie);
    mariages.sort((x, y) => x.d.min - y.d.min || x.d.max - y.d.max);
    for (let k = 0; k + 1 < mariages.length; k++) {
      const m = mariages[k], suivant = mariages[k + 1];
      const fini = (x, y) => x.u.faits.some((f) => f.type === 'DIVORCE' && borne(f).min <= y.d.max)
        || (x.autre && arbre.index.get(x.autre)?.faits.some((f) => f.type === 'DECES' || f.type === 'INHUMATION') && D.get(x.autre).min <= y.d.max);
      const ordonnes = m.d.max < suivant.d.min;
      if (!fini(m, suivant) && (ordonnes || !fini(suivant, m))) dire('a_verifier', 'remariage', [i.id], `${nom(i.id)} se remarie sans décès ni divorce connu du conjoint précédent`);
    }
  }

  // Fratries : même mère, ou même père quand une mère est inconnue. Jumeaux : au plus 2 jours d'écart.
  const vues = new Set();
  const mere = (id) => (arbre.parentsDe.get(id) ?? []).find((f) => f.role === 'mere' && f.nature !== 'adoption')?.parent;
  for (const fr of arbre.enfantsDe.values()) {
    const e = [...new Set(fr.filter((f) => f.nature !== 'adoption').map((f) => f.enfant))];
    for (let x = 0; x < e.length; x++) for (let y = x + 1; y < e.length; y++) {
      const cle = [e[x], e[y]].sort().join(), mx = mere(e[x]), my = mere(e[y]);
      if (vues.has(cle) || (mx && my && mx !== my)) continue;
      vues.add(cle);
      const p = N.get(e[x]), q = N.get(e[y]), bas = Math.max(0, p.min - q.max, q.min - p.max), haut = Math.max(p.max - q.min, q.max - p.min);
      if (bas > 2 && haut < 9 * MOIS - 5) dire('a_verifier', 'fratrie_rapprochee', [e[x], e[y]], `${nom(e[x])} et ${nom(e[y])} naissent à moins de 9 mois d'écart`);
    }
  }

  // Boucles : chaque boucle n'est signalée qu'une fois.
  const etat = new Map();
  for (const depart of arbre.index.keys()) {
    if (etat.has(depart)) continue;
    const pile = [[depart, 0]]; etat.set(depart, 1);
    while (pile.length) {
      const haut = pile.at(-1), p = arbre.parentsDe.get(haut[0]) ?? [];
      if (haut[1] >= p.length) { etat.set(haut[0], 2); pile.pop(); continue; }
      const s = p[haut[1]++].parent;
      if (etat.get(s) === 1) { const b = pile.map((x) => x[0]); const c = b.slice(b.indexOf(s)); dire('impossible', 'boucle', c, `Boucle de filiation : ${c.map(nom).join(' → ')}`); }
      else if (!etat.has(s)) { etat.set(s, 1); pile.push([s, 0]); }
    }
  }

  for (const g of Map.groupBy(arbre.individus.filter((i) => i.nom && i.prenoms), (i) => `${phonetique(i.nom)}|${plat(i.prenoms).split(' ')[0]}`).values())
    for (let x = 0; x < g.length; x++) for (let y = x + 1; y < g.length; y++) {
      const p = N.get(g[x].id), q = N.get(g[y].id);
      if ([p.min, p.max, q.min, q.max].every(Number.isFinite) && p.min <= q.max && q.min <= p.max && (!g[x].sexe || !g[y].sexe || g[x].sexe === g[y].sexe))
        dire('a_verifier', 'doublon', [g[x].id, g[y].id], `Doublon probable : ${nom(g[x].id)} (${g[x].id.slice(0, 8)}) et (${g[y].id.slice(0, 8)})`);
    }
  return alertes.sort((x, y) => (y.niveau === 'impossible') - (x.niveau === 'impossible'));
}
