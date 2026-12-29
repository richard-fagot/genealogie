// L'arbre d'exemple : une famille inventée et deux actes à valider, pour essayer le site sans rien chercher.
import { cpSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PROJET, ouvrirArbre } from '../../../commun/base.js';
import { exporterGedcom, importerFamille } from '../../arbre/contrat.js';
import { enregistrerActe } from '../../memoire/contrat.js';
import { lireIndividus, proposer } from '../../validation/contrat.js';
import { poserModeles } from './modeles.js';

const SOURCE = join(PROJET, 'exemples');
export function creerExemple(parent = join(PROJET, 'arbres'), nom = 'exemple') {
  if (existsSync(join(parent, nom))) throw new Error(`L’arbre « ${nom} » existe déjà : ./gen --arbre ${nom} site ouvrir`);
  const a = ouvrirArbre(nom, parent);
  try {
    const f = poserModeles(a, { nom: '-', prenoms: '-' }); cpSync(join(SOURCE, 'famille.md'), f); importerFamille(a, f, { sexe: 'F' });
    const gens = lireIndividus(a).individus, qui = (m) => gens.find((i) => i.nom === m.nom && i.prenoms === m.prenoms);
    for (const { acte, fait, de, personnes } of JSON.parse(readFileSync(join(SOURCE, 'actes.json'), 'utf8'))) {
      const x = enregistrerActe(a, acte);
      for (const n of personnes) { const m = acte.mentions[n], i = qui(m); proposer(a, { id: i.id, nom: i.nom, avis: 'Personne inventée.', preuves: `Nommée dans l’acte A${x.id}.`, mentions: [{ id: x.mentions[n], confiance: 'prouve' }], ...(n === de && { faits: [{ ...fait, confiance: 'prouve', sources: [x.id] }] }) }); }
    }
    exporterGedcom(a); return { nom, personnes: gens.length };
  } finally { a.db.close(); }
}
