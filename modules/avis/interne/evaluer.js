// Évaluation de Claude, à la demande : dix décisions sur une famille inventée, dont trois fausses. À refaire quand une consigne ou le modèle change. Coûte de vrais passages.
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import { agir } from '../../audit/contrat.js';
import { enregistrer } from '../../lecture/contrat.js';
import { verifier } from '../../report/contrat.js';
import { arbitrer, commenter, completer, declarer, informations, transmettre } from '../../validation/contrat.js';
import { demanderSur } from './gestes.js';
import { lister } from './lister.js';
import { surveiller } from './surveiller.js';

/** @returns {Promise<{arbre:object, lignes:{cas:string, faux:boolean, bon:boolean, avis:object}[]}>} l'arbre inventé reste dans un dossier temporaire, à ouvrir au besoin */
export async function evaluer({ executer, parent = mkdtempSync(join(tmpdir(), 'evaluation-')) } = {}) {
  const { actes, personnes, decisions } = JSON.parse(readFileSync(new URL('../evaluation.json', import.meta.url), 'utf8')), a = ouvrirArbre('evaluation', parent), A = {}, P = {};
  for (const [ref, { mentions, ...x }] of Object.entries(actes)) A[ref] = enregistrer(a, { ...x, lecture: 'complete', sans_localisation: 'évaluation', mentions: mentions.map(([role, nom, prenoms, age]) => ({ role, nom, prenoms, ...(age && { age }) })) }, { tolerer: true });
  for (const [ref, x] of Object.entries(personnes)) P[ref] = declarer(a, { origine: `evaluation:${ref}`, nom: x.nom, prenoms: x.prenoms, sexe: x.sexe });
  for (const [ref, x] of Object.entries(personnes)) completer(a, { id: P[ref], mentions: x.mentions.map((m) => { const [n, i] = m.split('/'); return { id: A[n].mentions[+i], confiance: 'prouve' }; }), faits: (x.faits ?? []).map(([type, date, n]) => ({ type, date, confiance: 'prouve', sources: [A[n].id] })), enfants: (x.enfants ?? []).map(([e, n]) => ({ id: P[e], confiance: 'prouve', sources: [A[n].id] })) });
  const poses = agir({ auteur: 'Utilisateur', contexte: 'évaluation' }, () => decisions.map((d) => {
    if (d.personne) { const id = P[d.personne], sujet = `${id}/${d.sujet}`; arbitrer(a, id, { sujet, geste: 'choisir', valeur: `${d.valeur}||`, texte: d.texte }, 'Utilisateur'); return demanderSur(a, { individu: id, sujet }); }
    const n = A[d.acte], cle = d.cle.split('/').map((m, i, l) => l[0] === 'mention' && i === 1 ? n.mentions[+m] : P[m] ?? m).join('/'), y = informations(a, n.id).groupes.flatMap((g) => g.donnees).find((q) => q.cle === cle); if (!y) throw new Error(`Donnée absente : ${d.cas}`);
    if (d.texte) { commenter(a, n.id, { texte: d.texte, cle }); transmettre(a, n.id); } verifier(a, n.id, [{ cle, valeur: y.valeur, decision: d.decision }]); return demanderSur(a, { acte: n.id, cle, valeur: y.valeur });
  }));
  // Quatre à la fois : chacun prend le suivant dans la même file.
  await Promise.all([1, 2, 3, 4].map(() => { const s = surveiller(a, executer ? { executer } : {}); s.reveiller(); return s.attendre(); })); const { avis } = lister(a);
  return { arbre: a, lignes: decisions.map((d, i) => { const x = avis.find((y) => y.id === poses[i]); return { cas: d.cas, faux: !!d.faux, bon: x.etat === 'fait' && (x.verdict === 'doute') === !!d.faux, avis: x }; }) };
}
