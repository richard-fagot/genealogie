// Contrat public du module fusion. Seul fichier importable par les autres modules.
import { join } from 'node:path';
import { indexer, sosa } from '../arbre/contrat.js';
import { nomComplet } from '../validation/contrat.js';
import { generer } from '../site/contrat.js';
import { preparer, resumer, imagesAutorisees } from '../publication/contrat.js';
import { ouvrirReunion, ajouterArbre, arbresDe } from './interne/base.js';
import { proposerDoublons, traiterDecisions, annuler, reexaminer } from './interne/doublons.js';
import { lireLots, validees, reunir as calculer } from './interne/reunion.js';

export { ouvrirReunion, ajouterArbre, proposerDoublons, traiterDecisions, annuler, reexaminer };
/** L'arbre réuni, sous la même forme qu'un arbre ordinaire pour site et publication. */
export const reunir = (r) => calculer(lireLots(r), validees(r));

const trouver = (lot, debut) => { if (!debut) return undefined; const l = lot.individus.filter((i) => i.id.startsWith(debut)); if (l.length !== 1) throw new Error(l.length ? `« ${debut} » désigne ${l.length} personnes` : `Personne ne commence par « ${debut} »`); return l[0].id; };
const lister = (t, l) => l.length ? `${t} : ${l.slice(0, 4).join(' | ')}${l.length > 4 ? ` … (${l.length})` : ''}` : null;

export const commandes = {
  ajouter: { sansArbre: true, aide: '<arbre|archive.tar> [--nom n] [--responsable "…"] ajoute un arbre, ou met à jour sa copie', faire: async (_a, o, [s]) => { if (!s) throw new Error('Quel arbre ?'); const r = ouvrirReunion(); return `Arbre « ${await ajouterArbre(r, s, o)} » ajouté. Suite : ./gen fusion proposer`; } },
  proposer: { sansArbre: true, aide: 'cherche les doublons et écrit les fiches dans fusions/commune/a-valider', faire: () => { const r = ouvrirReunion(), b = proposerDoublons(r); return `${b.proposees} doublon(s) à examiner, dont ${b.nouvelles} nouveau(x) : ${join(r.dossier, 'a-valider')}`; } },
  traiter: { sansArbre: true, aide: 'applique les décisions de l’utilisateur', faire: () => { const b = traiterDecisions(ouvrirReunion()); return [lister('Réunis', b.valide), lister('Rejetés', b.rejete), lister('À revoir', b.a_revoir), lister('Bloqués', b.bloquees), lister('Anomalies', b.anomalies)].filter(Boolean).join('\n') || 'Aucune décision à traiter.'; } },
  annuler: { sansArbre: true, aide: '<doublon> "motif" sépare de nouveau', faire: (_a, _o, [id, motif]) => { annuler(ouvrirReunion(), id, motif); return 'Réunion annulée.'; } },
  reexaminer: { sansArbre: true, aide: '<doublon> remet à l\'examen une paire rejetée ou annulée', faire: (_a, _o, [id]) => { reexaminer(ouvrirReunion(), id); return 'Fiche renvoyée.'; } },
  etat: { sansArbre: true, aide: 'arbres, équivalences et taille de l\'arbre réuni', faire: () => { const r = ouvrirReunion(), n = Object.fromEntries(r.db.prepare('SELECT statut,count(*) n FROM equivalences GROUP BY statut').all().map((x) => [x.statut, x.n])); return [`Arbres : ${arbresDe(r).map((a) => `${a.nom}${a.responsable ? ` (${a.responsable})` : ''}`).join(', ') || 'aucun'}`, `Doublons : ${n.propose ?? 0} proposé(s), ${n.valide ?? 0} réuni(s), ${n.rejete ?? 0} rejeté(s), ${n.annule ?? 0} annulé(s)`, `${reunir(r).individus.length} personne(s) dans l'arbre réuni`]; } },
  numeroter: { sansArbre: true, aide: '<racine> numérote l\'arbre réuni depuis cette personne', faire: (_a, _o, [d]) => { const lot = reunir(ouvrirReunion()), id = trouver(lot, d); if (!id) throw new Error('Quelle racine ?'); const ix = indexer(lot), l = [...sosa(ix, id)].flatMap(([k, ns]) => ns.map((n) => [n, k])).sort((x, y) => (x[0] < y[0] ? -1 : 1)); return [...l.slice(0, 10).map(([n, k]) => `${n} ${nomComplet(ix.index.get(k))}`), l.length > 10 ? `… ${l.length} numéros : voir la roue du site` : null]; } },
  site: { sansArbre: true, aide: '[--racine individu] site local de l\'arbre réuni', faire: (_a, o) => { const lot = reunir(ouvrirReunion()), r = generer(lot, undefined, { racine: trouver(lot, o.racine), titre: o.titre }); return `${r.chemin}\n${r.individus} individu(s), ${r.ecrits} fichier(s) modifié(s)`; } },
  publier: { sansArbre: true, aide: '[--racine individu] prépare la publication chiffrée de l\'arbre réuni, sans la mettre en ligne', faire: async (_a, o) => { const r = ouvrirReunion(), lot = reunir(r); return resumer(await preparer(lot, { racine: trouver(lot, o.racine), titre: o.titre, images: imagesAutorisees(r.dossier) })); } },
};
