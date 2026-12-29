// Ce que l’utilisateur a vérifié, donnée par donnée, acte par acte. Indépendant de la place d'une personne dans l'arbre.
import './schema.js';

const couple = (u) => [u.a, u.b].filter(Boolean).sort().join('+');
/** Clé stable d'une donnée, et sa valeur : si la valeur change, la décision ne s'applique plus. */
export const cleFait = (qui, f) => `fait/${typeof qui === 'string' ? qui : couple(qui)}/${f.type}`;
export const cleUnion = (u) => `union/${couple(u)}`;
export const cleLien = (f) => `lien/${f.enfant}/${f.parent}`;
/** L'affectation : la valeur est la personne, donc en changer la remet à vérifier. */
export const clePersonne = (mention) => `mention/${mention}/personne`;
export const valeurFait = (f) => [f.date, f.lieu, f.valeur].map((x) => x ?? '').join('|');
export const valeurLien = (f) => `${f.role}|${f.nature}`;
export const valeurIdentite = (m) => [m.role, m.nom, m.prenoms].map((x) => x ?? '').join('|');

/** Décisions en mémoire. @returns {(acte:number, cle:string, valeur:string)=>'valide'|'conteste'|undefined} */
export function lireVerifications(a) {
  const m = new Map(a.db.prepare('SELECT acte_id,cle,valeur,decision FROM verifications').all().map((v) => [`${v.acte_id}|${v.cle}|${v.valeur}`, v.decision]));
  return (acte, cle, valeur) => m.get(`${acte}|${cle}|${valeur}`);
}

/**
 * Jugement de l’utilisateur sur une donnée, d'après ses sources : un acte vérifié suffit ; null si aucun acte ne la porte.
 * « retire » : un acte la porte, mais il n'est pas publié.
 * @returns {'valide'|'conteste'|'a_verifier'|null}
 */
export function verifDe(sources) {
  const l = (sources ?? []).filter((s) => s.acte != null || s.retire); if (!l.length) return null;
  return l.some((s) => s.verif === 'valide') ? 'valide' : l.some((s) => s.verif === 'conteste') ? 'conteste' : 'a_verifier';
}

/**
 * Statut affiché d'une donnée (décision 022). Seul l’utilisateur prouve : l'avis de Claude n'y entre jamais.
 * @returns {'prouve'|'candidat'|'a_prouver'|'conteste'} a_prouver : aucun acte, seulement un témoignage ou un arbre en ligne
 */
export const etatDonnee = (sources) => ({ valide: 'prouve', conteste: 'conteste', a_verifier: 'candidat' })[verifDe(sources)] ?? 'a_prouver';
/** Un couple est prouvé par lui-même, ou par son mariage : la date et les époux se jugent ensemble. */
export const etatCouple = (u) => [u, ...u.faits].some((x) => etatDonnee(x.sources) === 'prouve') ? 'prouve' : etatDonnee(u.sources);

/** Pose sur chaque source « verif », le jugement de l’utilisateur pour cette donnée dans cet acte. */
export function marquer(verif, x, cle, valeur) {
  for (const s of x.sources) if (s.acte) { const v = verif(s.acte, cle, valeur); if (v) s.verif = v; }
  return x;
}
