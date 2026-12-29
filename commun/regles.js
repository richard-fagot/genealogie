// Une règle de contrôle : du code qui rend les anomalies, jamais ce qui passe. Même entrée, même résultat.
/**
 * @typedef {{id:string, libelle:string, gravite:'bloquante'|'alerte'|'info', controler:(contexte:object)=>object[]}} Regle
 * Chaque règle est livrée avec son essai : commun/tests/eprouver.js (décision 032).
 */

/** @param {Regle[]} regles @returns {object[]} une ligne par anomalie, avec sa règle, sa gravité et ce que la règle en dit */
export const jouer = (regles, contexte) => regles.flatMap((r) => r.controler(contexte).map((x) => ({ regle: r.id, gravite: r.gravite, ...x })));
