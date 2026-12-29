// Contrat public du module demarrage : premier lancement, et création d'un arbre.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { PROJET, lireReglages, ouvrirArbre, regler } from '../../commun/base.js';
import { exporterGedcom, importerFamille } from '../arbre/contrat.js';
import { verifier } from './interne/outils.js';
import { poserModeles, valider } from './interne/modeles.js';
import { demander } from './interne/questions.js';
import { creerExemple } from './interne/exemple.js';

export { verifier, creerExemple };

/**
 * Crée un arbre et sa personne de départ. Le premier devient l'arbre par défaut.
 * @param {{arbre:string, nom:string, prenoms:string, sexe?:'M'|'F', naissance?:string}} o naissance : « date, lieu »
 */
export function creer(o, parent = join(PROJET, 'arbres')) {
  const x = valider(o); if (existsSync(join(parent, x.arbre))) throw new Error(`L’arbre « ${x.arbre} » existe déjà.`);
  const a = ouvrirArbre(x.arbre, parent); let parDefaut;
  try { const f = poserModeles(a, x); importerFamille(a, f, { sexe: x.sexe }); exporterGedcom(a); parDefaut = lireReglages(parent).arbre; if (!parDefaut) regler({ arbre: x.arbre }, parent); } finally { a.db.close(); }
  return { nom: x.arbre, dossier: a.dossier, parDefaut: !parDefaut };
}

export const commandes = {
  verifier: { sansArbre: true, aide: 'dit ce qui manque sur cette machine', faire: async () => (await verifier()).map((x) => `${x.present ? 'OK' : x.requis ? 'MANQUE' : 'absent'} ${x.nom} : ${x.dit}`) },
  exemple: { sansArbre: true, aide: 'crée l’arbre « exemple », une famille inventée, pour essayer le site', faire: () => { const r = creerExemple(); return `Arbre « ${r.nom} » créé, ${r.personnes} personnes. Pour le voir : ./gen --arbre ${r.nom} site ouvrir`; } },
  commencer: {
    sansArbre: true, nommeArbre: true,
    aide: '[--arbre nom --nom Dupont --prenoms "Jeanne Marie" --sexe F|M --naissance "3 mai 1980, Lille"] crée un arbre ; sans options, pose les questions. Raccourci : ./gen demarrer',
    faire: async (_a, o) => {
      const outils = await verifier(), manque = outils.filter((x) => !x.present); if (manque.some((x) => x.requis)) throw new Error(manque.filter((x) => x.requis).map((x) => `${x.nom} : ${x.dit}`).join(' ; '));
      const r = creer(await demander(o)), g = r.parDefaut ? './gen' : `./gen --arbre ${r.nom}`;
      return [`Arbre « ${r.nom} » créé${r.parDefaut ? ', ouvert par défaut' : ''}.`, ...manque.map((x) => `À savoir : ${x.nom} absent. ${x.dit}`),
        `1. Complète arbres/${r.nom}/recherche/famille.md, puis : ${g} arbre famille`, `2. Ouvre le site : ${g} site ouvrir`, '3. Dans Claude Code, pour chercher un acte : /rechercher'];
    },
  },
};
