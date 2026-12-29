// Ce que Claude a lu, mis sous la forme que la porte attend, et ce qui y manque encore.
import { plat } from '../../../commun/noms.js';
import { chercheur } from '../../../commun/passages.js';
import { controlerEntree } from '../../lecture/contrat.js';
import { mentionDe } from './roles.js';

const EVENEMENTS = ['NAISSANCE', 'BAPTEME', 'DECES', 'INHUMATION'];
/** Une date que l'acte n'écrit pas (« avant 1850 », déduite d'un âge) est un fait de la fiche, pas une lecture. */
const APPROCHEE = /^(vers|avant|apres|entre)\b/;
const ecrite = (texte, f) => (!!f.passage && !APPROCHEE.test(plat(f.date))) || (/^\d{1,2}(er)? /.test(f.date ?? '') && chercheur(texte).date(f.date).some((p) => /\d|^(un|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingt|trente|premier)/.test(plat(texte.slice(...p)))));
/** @param {object} r réponse du premier passage, ou un acte du second @returns {{donnees:object[], absentes:object}} rangs à partir de 0 */
export function reponsesDe(r) {
  const texte = (r.acte ?? r).texte ?? '', rang = new Map(r.personnes.map((p, i) => [p.n ?? i + 1, i])), de = (n) => rang.get(n) ?? -1, garder = ({ date, lieu, passage }) => ({ date, ...(lieu && { lieu }), ...(passage && { passage }) }), absentes = {};
  for (const x of r.absentes ?? []) absentes[de(x.de)] = [...new Set([...(absentes[de(x.de)] ?? []), ...x.natures])];
  const explicites = (r.donnees ?? []).map(({ acte: _, ...d }) => ({ ...d, de: de(d.de), ...(d.vers != null && { vers: de(d.vers) }) })), dit = new Set(explicites.map((d) => `${d.de}|${d.nature}`));
  const lieux = (r.faits ?? []).filter((f) => f.type === 'NAISSANCE' && f.lieu && f.passage && plat(f.passage).includes(plat(f.lieu)) && !(f.date && ecrite(texte, f))).map((f) => ({ de: de(f.de), nature: 'LIEU_NAISSANCE', valeur: f.lieu, passage: f.passage }));
  const tirees = [...lieux, ...(r.faits ?? []).filter((f) => EVENEMENTS.includes(f.type) && f.date && ecrite(texte, f)).map((f) => ({ de: de(f.de), nature: f.type, ...garder(f) })), ...(r.liens ?? []).map((l) => ({ de: de(l.enfant), nature: l.role === 'pere' ? 'PERE' : 'MERE', vers: de(l.parent) })),
    ...(r.couples ?? []).filter((c) => c.type === 'MARIAGE' && c.date && ecrite(texte, c)).flatMap((c) => [c.a, c.b].map((n) => ({ de: de(n), nature: 'MARIAGE', ...garder(c) })))];
  return { donnees: [...tirees.filter((d) => !dit.has(`${d.de}|${d.nature}`)), ...explicites], absentes };
}
const actes = (r) => r.actes ?? [r], famille = (r) => !r.actes;
/** Les manques de chaque acte nouveau, prêts à renvoyer. Un acte déjà en base garde sa lecture. */
export function manquesDe(d, r) {
  if (d.acte_vise || r.acte_connu) return [];
  return actes(r).flatMap((x, i) => {
    const { zones: _, personnes: _p, donnees: _d, absentes: _a, ...lu } = x.acte ?? x, manques = controlerEntree({ ...lu, mentions: x.personnes.map(mentionDe), ...reponsesDe(x) }, { famille: famille(r) });
    return manques.length ? [{ acte: i + 1, type: lu.type, date: lu.date, texte: lu.texte, personnes: x.personnes.map((p, k) => ({ de: p.n ?? k + 1, role: p.role, nom: [p.prenoms, p.nom].filter(Boolean).join(' ') })), manques }] : [];
  });
}
/** Ajoute les réponses d'un renvoi ; la nouvelle remplace l'ancienne. */
export function completerReponse(r, { donnees = [], absentes = [] }) {
  const l = actes(r), viser = (d) => l[(d.acte ?? 1) - 1];
  for (const d of donnees) if (viser(d)) { const x = viser(d); x.donnees = [...(x.donnees ?? []).filter((y) => y.de !== d.de || y.nature !== d.nature), d]; x.absentes = (x.absentes ?? []).map((y) => y.de === d.de ? { ...y, natures: y.natures.filter((n) => n !== d.nature) } : y); }
  for (const d of absentes) if (viser(d)) viser(d).absentes = [...(viser(d).absentes ?? []), d];
}
