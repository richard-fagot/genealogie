// Fiches Markdown générées. Un fichier modifié par l’utilisateur est archivé avant toute réécriture.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { plat, nomAffiche } from '../../../commun/noms.js';
import { afficherDate } from '../../../commun/dates.js';
import { lireActe, decrireRecherche, localiser } from '../../memoire/contrat.js';
import { recherchesDe } from './recherches.js';
import { actesValidant } from './traces.js';
import { dossier, actesDe, individu, remarques } from './donnees.js';
import { lireVerifications, marquer, etatDonnee, etatCouple, cleFait, cleUnion, cleLien, valeurFait, valeurLien } from './verifications.js';

export const hache = (t) => createHash('sha256').update(t).digest('hex');
const ETAT = { prouve: 'prouvé', candidat: 'candidat', a_prouver: 'à prouver', conteste: 'contesté' };
/** Avis de Claude sur l'identité d'une personne citée ou d'un signataire. Le code « prouve » de la base n'est jamais montré : seul l’utilisateur prouve. */
const IDENTITE = { prouve: 'confiance forte', probable: 'confiance moyenne', possible: 'confiance faible', declare: 'déclaré' };
export const FAIT = { NAISSANCE: 'Naissance', BAPTEME: 'Baptême', MARIAGE: 'Mariage', CONTRAT: 'Contrat de mariage', DIVORCE: 'Divorce', DECES: 'Décès', INHUMATION: 'Inhumation', METIER: 'Métier', RESIDENCE: 'Résidence', NOM_NAISSANCE: 'Nom de naissance', NOM: 'Autre nom', IDENTITE: 'Identité complétée', MILITAIRE: 'Service militaire' };

export const nomComplet = (i) => nomAffiche(i, (t) => t.toUpperCase()) || '(nom inconnu)';
/** Statut en clair. Sans fiche à valider : « à revoir » si l’utilisateur a laissé une remarque, sinon « candidat ». */
export const statutClair = (a, i) => i.statut === 'en_cours' ? (remarques(a).some((x) => x.id === i.id) ? 'à revoir' : 'candidat') : { a_valider: 'à valider', valide: 'validé', rejete: 'rejeté' }[i.statut];
/** Nom de fichier définitif : il ne suit pas les corrections de nom, les liens restent valables. */
export function nomFiche(a, id) {
  const l = a.db.prepare('SELECT nom FROM noms_fiches WHERE individu_id=?').get(id);
  if (l) return l.nom;
  const i = individu(a, id), nom = `${plat([i.nom, i.prenoms].filter(Boolean).join(' ')).replace(/ /g, '-') || 'inconnu'}-${id.slice(0, 8)}.md`;
  a.db.prepare('INSERT INTO noms_fiches VALUES(?,?)').run(id, nom);
  return nom;
}

export function archiver(a, rel) {
  const source = join(a.dossier, rel), d = join(a.dossier, 'archives');
  mkdirSync(d, { recursive: true });
  const cible = join(d, `${new Date().toISOString().slice(0, 23).replace(/[:.T]/g, '')}-${basename(rel)}`);
  renameSync(source, cible);
  a.db.prepare('DELETE FROM fichiers WHERE chemin=?').run(rel);
  return cible;
}
/** @returns {boolean} vrai si une modification de l’utilisateur a été mise de côté */
export function ecrire(a, rel, contenu) {
  const f = join(a.dossier, rel), connu = a.db.prepare('SELECT empreinte FROM fichiers WHERE chemin=?').get(rel)?.empreinte;
  let modifie = false;
  if (existsSync(f)) {
    const actuel = hache(readFileSync(f));
    if (actuel === hache(contenu)) return false;
    if (actuel !== connu) { archiver(a, rel); modifie = true; }
  }
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, contenu);
  a.db.prepare('INSERT INTO fichiers VALUES(?,?) ON CONFLICT DO UPDATE SET empreinte=excluded.empreinte').run(rel, hache(contenu));
  return modifie;
}

/** Empreinte des preuves : ce qui est jugé et les actes cités, pas la mise en page. */
export function versionDe(a, id) {
  const tout = dossier(a, id), juge = (x) => ({ ...x, statut: undefined, motif: undefined }), porte = (x) => x.porteur === id;
  // Seulement ce que cette fiche porte : proposer un parent ne périme pas la décision sur l'enfant.
  const d = { ...tout, faits: tout.faits.filter(porte), filiations: tout.filiations.filter(porte), mentions: tout.mentions.filter(porte),
    unions: tout.unions.map((u) => ({ ...u, faits: u.faits.filter(porte) })).filter((u) => porte(u) || u.faits.length) };
  return hache(JSON.stringify([
    [d.individu.nom, d.individu.prenoms, d.individu.sexe, d.individu.signale], { ...d.dossier, version: undefined, ouvert: undefined },
    d.faits.map(juge), d.unions.map((u) => ({ ...juge(u), faits: u.faits.map(juge) })), d.filiations.map(juge), d.mentions.map(juge),
    actesDe(d).map((n) => { const x = lireActe(a, n); return [x.type, x.date, x.lieu, x.texte, x.doutes, x.lecture, x.mentions, x.vues.map((v) => [v.image, v.recadrage])]; }),
  ])).slice(0, 12);
}

const source = (s, base) => s.acte ? `[acte A${s.acte}](${base}actes/A${s.acte}.md)` : s.libelle;
const quand = (f) => [afficherDate(f.date), f.lieu].filter(Boolean).join(', ');
const ligneFait = (f, base) => `- **${FAIT[f.type] ?? f.type}** : ${[f.valeur, quand(f)].filter(Boolean).join(', ') || 'fait établi, sans précision'}${f.type === 'IDENTITE' ? '' : ` (${ETAT[etatDonnee(f.sources)]})`}. Source : ${f.sources.map((s) => source(s, base)).join(' ; ')}${f.note ? `. ${f.note}` : ''}`;

export function lignes(a, d, base, garder) {
  const id = d.individu.id, lien = (x) => { const i = individu(a, x); return `[${nomComplet(i)}](${base}individus/${nomFiche(a, x)})`; };
  // Après « dossier », jamais dedans : un jugement n'entre pas dans la version de la fiche.
  const verif = lireVerifications(a);
  for (const f of d.faits) marquer(verif, f, cleFait(id, f), valeurFait(f)); for (const f of d.filiations) marquer(verif, f, cleLien(f), valeurLien(f));
  for (const u of d.unions) { marquer(verif, u, cleUnion(u), 'couple'); for (const f of u.faits) marquer(verif, f, cleFait(u, f), valeurFait(f)); }
  const suite = (x, etat = etatDonnee(x.sources)) => `(${ETAT[etat]}). Source : ${x.sources.map((s) => source(s, base)).join(' ; ')}${x.note ? `. ${x.note}` : ''}`;
  const nature = (f) => f.nature === 'biologique' ? '' : `, ${f.nature}`;
  return [
    ...d.faits.filter(garder).map((f) => ligneFait(f, base)),
    ...d.filiations.filter(garder).map((f) => f.enfant === id ? `- **${f.role === 'pere' ? 'Père' : 'Mère'}${nature(f)}** : ${lien(f.parent)} ${suite(f)}` : `- **Enfant${nature(f)}** : ${lien(f.enfant)} ${suite(f)}`),
    ...d.unions.flatMap((u) => [...(garder(u) ? [`- **Union** avec ${u.conjoint ? lien(u.conjoint) : 'une personne inconnue'} ${suite(u, etatCouple(u))}`] : []), ...u.faits.filter(garder).map((f) => ligneFait(f, base))]),
    ...d.mentions.filter(garder).map((m) => `- **Mention rattachée** : M${m.mention_id} « ${[m.mention.prenoms, m.mention.nom].filter(Boolean).join(' ')} », ${m.mention.role ?? 'rôle non précisé'}, [acte A${m.mention.acte_id}](${base}actes/A${m.mention.acte_id}.md) (bonne personne : ${IDENTITE[m.confiance]})`),
  ];
}
/** Hors de l'empreinte de version : noter une recherche ne périme pas une décision. */
export const lignesRecherches = (a, id) => recherchesDe(a, id).map((r) => `- ${decrireRecherche(r)}`);
/** Aucune image de l'acte : ni la vue, ni son recadrage. */
export const sansImage = (x) => !x.vues.some((v) => v.image || v.recadrage);
const SIGNATURE = { propose: 'proposée', valide: 'acceptée' };
const signaturesDe = (x, garder) => x.vues.flatMap((v) => v.signatures).filter((s) => s.statut !== 'ecarte' && garder(s)).map((s) => `![Signature « ${s.lu ?? 'illisible'} »](../../${s.image}) [acte A${x.id}](../actes/A${x.id}.md)${x.date ? `, ${afficherDate(x.date)}` : ''} : « ${s.lu ?? 'illisible'} »${s.role ? `, ${s.role}` : ''} (${IDENTITE[s.confiance]}, ${SIGNATURE[s.statut]}). ${s.raison}`).map((l) => `- ${l}`);
const section = (titre, l) => { const t = [l].flat().filter(Boolean).join('\n'); return t ? `\n## ${titre}\n${t}\n` : ''; };

export function ecrireFicheActe(a, n) {
  const x = lireActe(a, n), rel = `fiches/actes/A${n}.md`;
  const ref = x.vues.map((v) => [localiser(v), v.reference?.includes('depot/') && v.reference, v.url ?? v.registre_url].filter(Boolean).join(', '));
  const contenu = `# Acte A${n} : ${x.type}, ${quand(x) || 'sans date'}
${x.reserve ? '\n> Document issu d\'un accès réservé : ne pas publier.\n' : ''}
Lecture ${x.lecture === 'complete' ? 'complète' : 'partielle'}${x.seconde_lecture ? `, seconde lecture : ${x.seconde_lecture}` : ', sans seconde lecture'}
${section('Référence', [...[x.reference, x.url].filter(Boolean), ...ref].map((r) => `- ${r}`))}${section('Image', sansImage(x) ? 'Image de l\'acte non conservée.' : x.vues.filter((v) => v.recadrage ?? v.image).map((v) => `[![Vue ${v.numero ?? v.id}](../../${v.recadrage ?? v.image})](../../${v.image ?? v.recadrage})`))}${section('Transcription', x.texte)}${section(`Traduction (${x.langue})`, x.traduction)}${section('Personnes citées', x.mentions.map((m) => `- M${m.id} ${m.role ?? '?'} : ${[m.prenoms, m.nom].filter(Boolean).join(' ') || '?'}${[m.age, m.metier, m.lieu, m.note].filter(Boolean).map((t) => `, ${t}`).join('')}`))}${section('Signatures', signaturesDe(x, () => true))}${section('Doutes', x.doutes)}`;
  return ecrire(a, rel, contenu);
}

export function ecrireFicheIndividu(a, id) {
  const d = dossier(a, id), i = d.individu, x = d.dossier, par = i.statut === 'valide' ? actesValidant(a, id) : [];
  const actes = actesDe(d).map((n) => lireActe(a, n)), siennes = new Set(d.mentions.map((m) => m.mention_id)), manquent = actes.filter(sansImage);
  for (const y of actes) ecrireFicheActe(a, y.id);
  return ecrire(a, `fiches/individus/${nomFiche(a, id)}`, `# ${nomComplet(i)}

Statut : ${statutClair(a, i)}${par.length ? ` par ${par.map((n) => `l'acte A${n}`).join(' et ')}` : ''}. Identifiant : \`${id}\`
${i.signale ? `\n> **Signalé** : ${i.signale}\n` : ''}${section('Faits et liens de l’arbre', lignes(a, d, '../', (x) => x.statut === 'valide'))}${section('Proposés, pas encore dans l’arbre', lignes(a, d, '../', (x) => x.statut === 'propose'))}${x?.ouvert ? [['Avis', x.avis], ['Preuves', x.preuves], ['Doutes', x.doutes], ['Contradictions', x.contradictions], ['Homonymes', x.homonymes], ['Ce qui lèverait les doutes', x.leve]].map(([t, c]) => section(t, c)).join('') : ''}${section('Signatures', actes.flatMap((y) => signaturesDe(y, (s) => siennes.has(s.mention_id))))}${section('Images manquantes', manquent.map((y) => `- Image de l'acte non conservée : [acte A${y.id}](../actes/A${y.id}.md), ${y.type}${y.date ? `, ${afficherDate(y.date)}` : ''}`))}${section('Recherches faites', lignesRecherches(a, id))}`);
}

/** Marque la personne comme à valider. */
export function ouvrirDossier(a, id) {
  const version = versionDe(a, id);
  a.db.prepare('UPDATE dossiers SET version=?,ouvert=1 WHERE individu_id=?').run(version, id);
  ecrireFicheIndividu(a, id);
  return version;
}
export const fermerDossier = (a, id) => a.db.prepare('UPDATE dossiers SET ouvert=0 WHERE individu_id=?').run(id);
