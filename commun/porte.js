// La porte des actes : hors d'elle, la base refuse d'écrire un acte, ses personnes ou ce qui y est lu (décision 034). Seul le module lecture l'ouvre ; un test le vérifie.
const ouvertes = new WeakMap();
/** Fonction donnée à la base par ouvrirArbre, et appelée par ses déclencheurs. */
export const porteOuverte = (db) => (ouvertes.get(db) ?? 0) > 0;
/** Ouvre la porte le temps de « faire », sans attente possible : rien d'autre ne s'y glisse. */
export function parLaPorte(arbre, faire) {
  ouvertes.set(arbre.db, (ouvertes.get(arbre.db) ?? 0) + 1);
  try { const r = faire(); if (typeof r?.then === 'function') throw new Error('La porte ne s’ouvre pas pour un travail en attente'); return r; } finally { ouvertes.set(arbre.db, ouvertes.get(arbre.db) - 1); }
}
/** Déclencheurs d'une table. quand : les écritures surveillées et, au besoin, une condition. */
export const garder = (table, quand) => quand.map(([geste, condition], i) => `CREATE TRIGGER IF NOT EXISTS porte_${table}_${i} BEFORE ${geste} ON ${table} WHEN ${condition ? `${condition} AND ` : ''}porte_ouverte()=0
BEGIN SELECT RAISE(ABORT, 'Écriture directe refusée : passe par ./gen lecture enregistrer'); END;`).join('\n');
