// Ce que l’utilisateur voit pour décider : ordre de passage, raisons de regarder de près, carnet de recherche.
import { lecture } from '../../../commun/base.js';
import { registresDe } from '../../memoire/contrat.js';
import { afficherDate } from '../../../commun/dates.js';
import { actesDe, arbitragesDe, aTranscrire, dossier, individu } from './donnees.js';
import { nomComplet, versionDe } from './fiches.js';
import { annulable, decisionsDe, temoignable } from './decisions.js';
import { recherchesDe } from './recherches.js';
import { actesAVerifier, resteDe } from './informations.js';
import { lignee } from './lignee.js';
import { actesValidant } from './traces.js';

const tous = (a, sql, ...p) => a.db.prepare(sql).all(...p);

/** Pourquoi cette personne demande un regard attentif. Vide = sans doute connu. */
function raisons(d) {
  const x = d.dossier, id = d.individu.id, enJeu = (y) => y.statut === 'propose' && y.porteur === id, elements = [...d.faits, ...d.filiations, ...d.unions, ...d.unions.flatMap((u) => u.faits)].filter(enJeu);
  return [
    x.nature === 'contradiction' && 'contradiction après validation', d.individu.signale && 'signalé', x.contradictions && 'contradiction', x.doutes && 'doute', x.homonymes && 'homonyme possible',
    !d.filiations.some((f) => f.confiance === 'prouve') && 'aucun lien de parenté appuyé par un acte sûr', d.filiations.some((f) => enJeu(f) && f.confiance !== 'prouve') && 'un lien de parenté reste incertain',
    elements.some((e) => ['possible', 'declare'].includes(e.confiance)) && 'un fait reste incertain',
  ].filter(Boolean);
}
/** Champs d'identité encore proposés : l’utilisateur doit voir le nom qu'il valide. */
const identite = (d) => Object.fromEntries(d.faits.filter((f) => f.type === 'IDENTITE' && f.statut === 'propose').map((f) => f.valeur.split(/=(.*)/s).slice(0, 2)));

/** Personnes que les actes ne tranchent pas : contradiction, signalement, ou aucun acte. De l’utilisateur vers ses ancêtres, sans les fratries. */
export const aValider = (a) => lecture(a, () => file(a));
/** Actes à valider, dans le même ordre : ceux de l’utilisateur d'abord, puis en remontant. Un acte qui ne cite que des fratries n'y est pas. */
export const actesAValider = (a) => lecture(a, () => { const { racine, fratrie } = lignee(a); return actesAVerifier(a, ordreDe(a, racine).filter((id) => !fratrie.has(id))); });
function ordreDe(a, racine) {
  const ids = tous(a, "SELECT id FROM individus WHERE statut<>'rejete' ORDER BY cree,rowid");
  const fil = tous(a, "SELECT enfant,parent,role FROM filiations WHERE statut<>'ecarte' ORDER BY role DESC,id"), vus = new Set(), ordre = [];
  const voisins = new Map(ids.map((x) => [x.id, []])), lier = (x, y) => { voisins.get(x)?.push(y); voisins.get(y)?.push(x); };
  for (const f of fil) lier(f.enfant, f.parent); for (const u of tous(a, "SELECT a,b FROM unions WHERE statut<>'ecarte' AND b IS NOT NULL")) lier(u.a, u.b);
  const parcourir = (departs, suite) => { const pile = departs.filter((x) => !vus.has(x)); for (const x of pile) vus.add(x); while (pile.length) { const x = pile.shift(); if (!ordre.includes(x)) ordre.push(x); for (const y of suite(x)) if (!vus.has(y) && voisins.has(y)) { vus.add(y); pile.push(y); } } };
  parcourir(racine ? [racine] : [], (x) => fil.filter((f) => f.enfant === x).map((f) => f.parent));
  for (const x of [...ordre]) parcourir(voisins.get(x), (y) => voisins.get(y));
  for (const { id } of ids) parcourir([id], (y) => voisins.get(y));
  return ordre;
}
function file(a) {
  const { racine, fratrie } = lignee(a);
  return ordreDe(a, racine).filter((id) => !fratrie.has(id)).flatMap((id) => {
    const d = dossier(a, id), x = d.dossier, sansActe = d.individu.statut !== 'valide' && !actesDe(d).length;
    if (!x || !(sansActe || (x.ouvert && (x.nature === 'contradiction' || d.individu.signale)))) return [];
    return [{ id, nom: nomComplet({ ...d.individu, ...identite(d) }), nature: sansActe ? 'sans_acte' : x.nature, raisons: sansActe ? ['aucun acte'] : raisons(d) }];
  });
}

/** Éléments écartés : ce sont les corrections. */
function ecartes(a, id) {
  const qui = (x) => x ? nomComplet(individu(a, x)) : 'personne inconnue', dire = (l, f) => l.map((x) => ({ texte: f(x), motif: x.motif, note: x.note }));
  return [
    ...dire(tous(a, "SELECT * FROM faits WHERE porteur=? AND statut='ecarte'", id), (f) => [f.type.charAt(0) + f.type.slice(1).toLowerCase(), f.valeur, afficherDate(f.date), f.lieu].filter(Boolean).join(', ')),
    ...dire(tous(a, "SELECT * FROM filiations WHERE (enfant=? OR parent=?) AND statut='ecarte'", id, id), (f) => `${qui(f.enfant)}, enfant de ${qui(f.parent)}`),
    ...dire(tous(a, "SELECT * FROM unions WHERE (a=? OR b=?) AND statut='ecarte'", id, id), (u) => `Union de ${qui(u.a)} et ${qui(u.b)}`),
    ...dire(tous(a, "SELECT * FROM rattachements WHERE individu_id=? AND statut='ecarte'", id), (m) => `Mention M${m.mention_id} détachée`),
  ];
}

/** Tout ce qui entoure la décision : état, raisonnement, recherches, décisions passées, corrections. */
export const carnetDe = (a, id) => lecture(a, () => lireCarnet(a, id));
function lireCarnet(a, id) {
  const d = dossier(a, id), x = d.dossier ?? {};
  return {
    id, nom: nomComplet({ ...d.individu, ...identite(d) }), statut: d.individu.statut, signale: d.individu.signale, ouvert: !!x.ouvert, temoignable: temoignable(a, id), parActes: actesValidant(a, id), aTranscrire: aTranscrire(a, id), nature: x.nature, version: versionDe(a, id), annulable: annulable(a, id),
    raisons: d.dossier ? raisons(d) : [], identite: identite(d), verification: resteDe(a, id), ...Object.fromEntries(['avis', 'preuves', 'doutes', 'contradictions', 'homonymes', 'leve'].map((c) => [c, x[c] ?? null])),
    recherches: recherchesDe(a, id).map((r) => ({ ...Object.fromEntries(['id', 'nom', 'prenoms', 'type', 'lieu', 'debut', 'fin', 'ou', 'issue', 'resultat', 'par', 'faite'].map((c) => [c, r[c]])), registres: registresDe(a, r.id) })),
    decisions: decisionsDe(a, id), ecartes: ecartes(a, id), arbitrages: d.individu.statut === 'rejete' ? {} : arbitragesDe(a, id),
  };
}
