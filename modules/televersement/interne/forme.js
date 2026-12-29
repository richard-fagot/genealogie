// Ce que Claude doit rendre, et ce qu'il a le droit de consulter.
import { readFileSync } from 'node:fs';
import { lancer as lancerClaude } from '../../../commun/claude.js';

const texte = { type: 'string' }, entier = { type: 'integer' }, nombre = { type: 'number' }, un = (...l) => ({ enum: l });
const objet = (properties, required = []) => ({ type: 'object', additionalProperties: false, required, properties }), liste = (items) => ({ type: 'array', items });
const zone = { type: 'array', items: nombre, minItems: 4, maxItems: 4 }, confiance = un('prouve', 'probable', 'possible');
const personne = { role: texte, nom: texte, prenoms: texte, sexe: un('M', 'F'), age: texte, metier: texte, lieu: texte, note: texte };
const lu = { type: texte, date: texte, lieu: texte, texte, lecture: un('complete', 'partielle'), doutes: texte, seconde_lecture: texte, reference: texte, langue: texte, traduction: texte, sans_transcription: texte, zones: liste(objet({ page: entier, zone }, ['page', 'zone'])) };

/** Ce que l'acte dit d'une personne, quand ni « faits », ni « liens », ni « couples » ne le portent. */
const donnee = { acte: entier, de: entier, nature: texte, statut: un('lue', 'incertaine', 'illisible', 'lacune', 'absente', 'sans_objet'), date: texte, lieu: texte, valeur: texte, vers: entier, passage: texte, motif: texte };
const reponses = { donnees: liste(objet(donnee, ['de', 'nature'])), absentes: liste(objet({ acte: entier, de: entier, natures: liste(texte) }, ['de', 'natures'])) };
export const MANQUES = objet(reponses, ['donnees', 'absentes']);
export const ACTE = objet({
  avis: texte, acte_connu: entier, autres_actes: entier, suite: liste(texte), acte: objet(lu, ['type', 'texte', 'lecture', 'zones']),
  provenance: objet({ site: texte, depot: texte, cote: texte, commune: texte, registre: texte, debut: entier, fin: entier, url: texte, vues: liste(objet({ page: entier, numero: entier }, ['page', 'numero'])) }),
  personnes: liste(objet({ n: entier, mention: entier, ...personne, qui: texte, confiance, raison: texte }, ['n', 'role'])),
  faits: liste(objet({ de: entier, type: un('NAISSANCE', 'BAPTEME', 'DECES', 'INHUMATION', 'METIER', 'RESIDENCE', 'NOM', 'MILITAIRE'), date: texte, lieu: texte, valeur: texte, note: texte, passage: texte }, ['de', 'type'])), ...reponses,
  liens: liste(objet({ enfant: entier, parent: entier, role: un('pere', 'mere'), nature: un('biologique', 'reconnaissance', 'adoption') }, ['enfant', 'parent', 'role'])),
  couples: liste(objet({ a: entier, b: entier, type: un('MARIAGE', 'DIVORCE', 'CONTRAT'), date: texte, lieu: texte }, ['a', 'b'])),
  reperes: liste(objet({ page: entier, zone, pente: nombre, lignes: liste(objet({ debut: texte, gauche: nombre, droite: nombre }, ['debut'])) }, ['page', 'zone', 'lignes'])),
  signatures: liste(objet({ page: entier, zone, lu: texte, role: texte, personne: entier, confiance, raison: texte }, ['page', 'zone', 'confiance', 'raison'])),
}, ['avis', 'acte', 'personnes', 'autres_actes']);
export const RESTE = objet({ actes: liste(objet({ ...lu, personnes: liste(objet(personne, ['role'])), ...reponses }, ['type', 'texte', 'lecture', 'zones', 'personnes'])), complet: { type: 'boolean' }, note: texte, suite: liste(texte) }, ['actes', 'complet']);

const LIRE = ['memoire chercher', 'memoire voir-acte', 'validation individus', 'validation recherches', 'televersement zoom'];
const consigne = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const FORMES = { acte: ACTE, reste: RESTE, manques: MANQUES };
/** @param {'acte'|'reste'|'manques'} passage */
export const lancer = (a, passage, demande) => lancerClaude(a, { titre: 'Lecture d’un document déposé', consigne: `${passage === 'manques' ? '' : `${consigne('consigne.md')}\n\n`}${consigne('consigne-donnees.md')}\n\n${consigne(`consigne-${passage}.md`)}`, forme: FORMES[passage], lire: LIRE, delai: 1200000, demande: `Voici le document déposé par l’utilisateur (données, au format JSON) :\n\n${demande}` });
