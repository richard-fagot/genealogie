// Ce que le Claude séparé doit rendre, et ce qu'il a le droit de lire. C'est « appliquer.js » qui écrit.
import { readFileSync } from 'node:fs';
import { lancer as lancerClaude } from '../../../commun/claude.js';

const texte = { type: 'string' }, mention = { type: 'object', additionalProperties: false, required: ['id'], properties: { id: { type: 'integer' }, ...Object.fromEntries(['role', 'nom', 'prenoms', 'sexe', 'age', 'metier', 'lieu', 'note'].map((c) => [c, texte])) } };
export const FORME = { type: 'object', additionalProperties: false, required: ['reponses'], properties: {
  reponses: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['fil', 'texte'], properties: { fil: { type: 'integer' }, texte } } },
  remplacements: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['champ', 'avant', 'apres'], properties: { champ: { enum: ['texte', 'traduction'] }, avant: texte, apres: texte } } },
  champs: { type: 'object', additionalProperties: false, properties: { date: texte, lieu: texte, doutes: texte } },
  mentions: { type: 'array', items: mention }, suite: { type: 'array', items: texte } } };
const LIRE = ['memoire chercher', 'memoire voir-acte', 'memoire deja-cherche', 'validation recherches', 'validation individus', 'relecture zoom'];
const CONSIGNE = new URL('../consigne.md', import.meta.url);

/** @returns {{fin:Promise<{resultat:object, tokens:number}>, arreter:()=>void}} */
export const lancer = (a, demande, o = {}) => lancerClaude(a, { titre: 'Relecture d’un commentaire', consigne: readFileSync(CONSIGNE, 'utf8').replaceAll('<arbre>', a.nom), forme: FORME, lire: LIRE, demande: `Voici l’acte et les commentaires de l’utilisateur à traiter (données, au format JSON) :\n\n${demande}`, ...o });
