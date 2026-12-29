// Contrat public du module arbre. Seul fichier importable par les autres modules.
import { writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { trouverId, nomComplet } from '../validation/contrat.js';
import { charger, indexer, sosa, parentsSosa, controler } from './interne/calculs.js';
import { gedcom } from './interne/gedcom.js';
import { importerFamille } from './interne/famille.js';

export { charger, indexer, sosa, parentsSosa, controler, importerFamille };

/** Écrit arbres/<nom>/arbre.ged : individus validés seulement. */
export function exporterGedcom(a) {
  const f = join(a.dossier, 'arbre.ged'), arbre = charger(a);
  writeFileSync(`${f}.tmp`, gedcom(a, arbre)); renameSync(`${f}.tmp`, f);
  return { chemin: f, individus: arbre.individus.length };
}
const bilan = (l) => { const i = l.filter((x) => x.niveau === 'impossible').length; return [`Cohérence : ${i} impossible(s), ${l.length - i} à vérifier`, ...l.map((x) => `${x.niveau === 'impossible' ? 'IMPOSSIBLE' : 'à vérifier'} ${x.message}`)]; };
const fin = (a) => { const g = exporterGedcom(a); return [`GEDCOM : ${g.individus} individu(s), ${g.chemin}`, ...bilan(controler(charger(a)))]; };
const TOUS = ['valide', 'a_valider', 'en_cours'];

export const commandes = {
  famille: {
    aide: '[fichier] importe recherche/famille.md de l’arbre (relançable), puis exporte et contrôle',
    faire: (a, o, [f]) => { const r = importerFamille(a, f ?? join(a.dossier, 'recherche/famille.md')); return [`${r.declares} déclaré(s), ${r.inconnus} maillon(s) sans nom`, ...r.illisibles.map((x) => `DATE ILLISIBLE ${x}`), ...fin(a)]; },
  },
  controler: { aide: '[--tout] cohérence ; --tout inclut les non validés', faire: (a, o) => bilan(controler(charger(a, o.tout ? TOUS : undefined))) },
  gedcom: { aide: 'réécrit arbre.ged et contrôle les validés', faire: (a) => fin(a) },
  sosa: {
    aide: '<racine> [--tout] numéros depuis cette racine',
    faire: (a, o, [r]) => { const t = charger(a, o.tout ? TOUS : undefined); return [...sosa(t, trouverId(a, r))].map(([id, n]) => `${n.join(', ')} ${nomComplet(t.index.get(id))} (${id.slice(0, 8)})`); },
  },
};
