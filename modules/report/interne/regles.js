// Contrôles entre un acte et les fiches des personnes qu'il cite. Contexte : voir contexte.js. Chaque règle est autonome.
/** @type {import('../../../commun/regles.js').Regle[]} */
export const REGLES = [
  { id: 'L4', libelle: 'Une donnée lue dans l’acte n’est pas sur la fiche', gravite: 'alerte',
    controler: ({ donnees }) => donnees.filter((d) => d.sort === 'a_reprendre').map(({ sort: _, ...d }) => d) },
  { id: 'L5', libelle: 'Une donnée « À prouver » est déjà dans un acte de la personne', gravite: 'alerte',
    controler: ({ aProuver, textes, ecartee }) => aProuver.flatMap((f) => f.actes.flatMap(({ acte, mention, confiance }) => {
      const t = textes.get(acte)?.find((d) => d.jour === f.jour); return t && !ecartee(acte, f.individu, f.nature, f.date) ? [{ acte, mention, confiance, individu: f.individu, nature: f.nature, date: f.date, lieu: f.lieu, valeur: f.valeur, avec: f.avec, passage: t.passage }] : [];
    })) },
  { id: 'L9', libelle: 'La page de l’acte affiche une date que l’acte n’écrit pas', gravite: 'alerte',
    controler: ({ contredites }) => contredites.map((x) => ({ ...x })) },
  { id: 'L6', libelle: 'Une réponse porte sur une personne qui n’est plus dans l’acte : le bilan de l’acte est faux', gravite: 'bloquante',
    controler: ({ donnees }) => donnees.filter((d) => d.sort === 'orpheline').map(({ acte, mention, nature }) => ({ acte, mention, nature })) },
  { id: 'L7', libelle: 'La transcription a été corrigée là où cette donnée est lue : à revérifier', gravite: 'info',
    controler: ({ corriges }) => corriges.map((x) => ({ acte: x.acte_id, cle: x.cle, quoi: x.quoi, avant: x.avant, ...(x.apres && { passage: x.apres }) })) },
];
