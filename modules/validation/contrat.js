// Contrat public du module validation. Seul fichier importable par les autres modules.
import { lireIndividus, declarer, dossier, actesDe, completer, corrigerFait, deplacerSource, arbitrer, arbitragesDe, sujetsDe } from './interne/donnees.js';
import { aJustifier, direValeur, lireArbitrages, reprendreJustifications, sujetDe } from './interne/arbitrages.js';
import { nomComplet, nomFiche, ecrireFicheIndividu, statutClair, sansImage } from './interne/fiches.js';
import { proposer, rouvrir, detacher, affecter, decider, annulerDecision, aRevoir } from './interne/decisions.js';
import { aValider, actesAValider, carnetDe } from './interne/carnet.js';
import { noter, cibler, recherchesDe, controler, ELEMENTS } from './interne/recherches.js';
import { signatures, deciderSignature, versionSignature, actesSansImage, etatImages, purgerImages } from './interne/controles.js';
import { lignee, racineDe, fratrieDe } from './interne/lignee.js';
import { parenteCitee } from './interne/parente.js';
import { informations, etatsActes, actesValides, verifier, appliquerActes, commenter, effacerCommentaire, transmettre, reglerFil, repondre, donnerAvis, motsDeClaude, enAttente, contestees } from './interne/informations.js';
import { verifDe, etatDonnee, etatCouple } from './interne/verifications.js';
import { aIdentifier, affectationsSansRaison, justifierAffectation, refusees, reprendreAffectations } from './interne/affectations.js';
import { confianceActe, estReconstitue } from './interne/confiance.js';
import { ressemblants } from './interne/ressemblants.js';
import { genre, sujets, vies } from './interne/sujets.js';
import { decrireRecherche, lireActe } from '../memoire/contrat.js';
import { geste } from '../audit/contrat.js';
import { plat } from '../../commun/noms.js';

export { lireIndividus, declarer, dossier, nomComplet, nomFiche, ecrireFicheIndividu, proposer, ressemblants, completer, rouvrir, detacher, affecter, decider, annulerDecision, aRevoir, aValider, carnetDe, recherchesDe, signatures, deciderSignature, versionSignature, actesSansImage, etatImages, purgerImages,
  lignee, racineDe, fratrieDe, informations, actesAValider, verifier, verifDe, etatDonnee, etatCouple, confianceActe, estReconstitue, deplacerSource, corrigerFait, etatsActes, actesValides, aIdentifier, refusees, arbitrer, arbitragesDe, sujetDe, commenter, effacerCommentaire, transmettre, reglerFil, repondre, donnerAvis, motsDeClaude, genre, sujets, vies, ELEMENTS };

/** Accepte un début d'identifiant (8 caractères suffisent). */
export function trouverId(a, debut) {
  const r = a.db.prepare("SELECT id FROM individus WHERE id LIKE ?||'%' LIMIT 2").all(String(debut ?? '-').replace(/[^0-9a-f-]/gi, '') || '-');
  if (r.length !== 1) throw new Error(`${r.length ? 'Plusieurs individus' : 'Aucun individu'} pour « ${debut} »`);
  return r[0].id;
}
const viser = (a, l) => (l ?? []).map((x) => ({ individu: trouverId(a, x.individu), element: x.element }));
/** Note une recherche, trouvée ou non, et met à jour les fiches des personnes concernées. Seule entrée pour noter une recherche. */
export function noterRecherche(a, r) {
  const individus = (r.individus ?? []).map((x) => trouverId(a, x)), pour = viser(a, r.pour), id = noter(a, { ...r, individus, pour });
  for (const i of new Set([...individus, ...pour.map((x) => x.individu)])) ecrireFicheIndividu(a, i);
  return id;
}
const alertes = (a) => { const c = controler(a); return [...c.registres.map((g) => `À NOTER R${g.id} ${g.commune}, ${g.type}, ${g.cote ?? 'sans cote'} : ${g.nouvelles} vue(s) lue(s) sans recherche notée`), ...c.orphelines.map((r) => `SANS PERSONNE n° ${r.id} ${decrireRecherche(r)}`), ...c.sansCible.map((r) => `SANS CIBLE n° ${r.id} ${decrireRecherche(r)}`)]; };
const TOUS = ['valide', 'a_valider', 'en_cours'];
/** Personnes dont le nom affiché contient tous les mots : une personne au double nom répond aux deux. */
export const chercherIndividus = (a, mots) => { const l = plat(mots).split(' '); return lireIndividus(a, TOUS).individus.filter((i) => l.every((m) => plat(nomComplet(i)).includes(m))); };

/** Une date écartée n'est pas oubliée : un acte de plus qui la donne répète sans doute la même erreur, il n'annonce pas un homonyme. */
function ecartees(a, sujet, s) {
  const x = s.fil[0], l = s.choix.Utilisateur ? (arbitragesDe(a, x.individu_id)[sujet]?.valeurs ?? []).filter((v) => !v.retenu) : [];
  return l.length ? ['ÉCARTÉ', `ÉCARTÉ ${x.individu_id.slice(0, 8)} ${nomComplet(dossier(a, x.individu_id).individu)}, ${sujet.split('/').slice(1).join('/')} : ${l.map((v) => `${v.texte} (${v.source})`).join(' ; ')}. ${s.doute ? 'Choix incertain : cherche un acte qui tranche.' : 'Choix sûr : un autre acte peut répéter cette erreur, il ne prouve pas un homonyme.'}`] : null;
}
export const commandes = {
  proposer: {
    aide: '<json> {id?,distincte_de?:[ids],nom,prenoms,sexe,avis,preuves,doutes,contradictions,homonymes,leve,faits,parents,enfants,unions,mentions} ; voir CLAUDE.md', json: true,
    faire: (a, o) => { const r = proposer(a, o); const nus = actesDe(dossier(a, r.id)).filter((n) => sansImage(lireActe(a, n))); return [`${r.id} ${r.pret ? 'à valider' : 'candidat, rien à valider'}`, nus.length && `IMAGE NON CONSERVÉE : ${nus.map((n) => `A${n}`).join(', ')}`].filter(Boolean); },
  },
  'a-valider': {
    aide: 'actes à valider dans l\'ordre du site, actes encore douteux, et personnes que les actes ne tranchent pas',
    faire: (a) => {
      const l = actesAValider(a).filter((x) => !x.valide), prets = l.filter((x) => !x.doutes.length), utiles = prets.filter((x) => !x.place.length || x.place.some((y) => !y.fratrie)), p = aValider(a);
      const dire = (x) => { const entre = x.place.filter((y) => !y.fratrie); return `A${x.id} ${x.type} ${x.date || 'sans date'}${entre.length ? ` → ${entre.map((y) => y.nom).join(', ')}` : ''}`; };
      return [`${utiles.length} acte(s) à valider, ${l.length - prets.length} encore douteux, ${prets.length - utiles.length} pour des fratries seulement, ${p.length} personne(s) sans acte ou contredite(s)`, ...utiles.slice(0, 4).map(dire), ...p.map((x) => `${x.id.slice(0, 8)} ${x.nom} : ${x.raisons.join(', ')}`), ...alertes(a)];
    },
  },
  'appliquer-actes': {
    aide: '[--confirmer] fait entrer dans l\'arbre les personnes des actes déjà validés par l’utilisateur ; sans --confirmer, liste seulement', long: true,
    faire: (a, o) => { const l = appliquerActes(a, { confirmer: o.confirmer === true }), noms = new Map(l.flatMap((x) => x.validees.map((y) => [y.id, y.nom]))); return [`${l.length} acte(s) validé(s), ${noms.size} personne(s) ${o.confirmer ? 'validée(s)' : 'à valider'}`, ...l.filter((x) => x.validees.length).map((x) => `A${x.acte.id} ${x.acte.type} ${x.acte.date ?? ''} : ${x.validees.map((y) => y.nom).join(', ')}`)]; },
  },
  'parente-citee': {
    aide: 'personnes nommées dans un acte de la lignée mais sans fiche : parents directs, puis fratries', long: true,
    faire: (a) => { const l = parenteCitee(a), dire = (x) => `A${x.acte} M${x.mention} ${x.nom}, ${x.role} (${x.lien} de ${x.de.nom}, ${x.de.id.slice(0, 8)})`, p = l.filter((x) => x.lien === 'parent'); return [`${p.length} parent(s) direct(s), ${l.length - p.length} mention(s) de fratrie`, ...l.map(dire)]; },
  },
  'a-revoir': { aide: 'remarques de l’utilisateur à transformer en demandes de recherche', faire: (a) => aRevoir(a).map((x) => `${x.id.slice(0, 8)} ${x.nom} (${x.le.slice(0, 10)}) : ${x.commentaire}`).join('\n') || 'Aucune remarque en attente.' },
  'noter-recherche': {
    aide: '<json> {id?,individus:[ids] | sans_personne:"raison",nom,prenoms,type,lieu,de,a,ou,issue:trouve|absent|lacune|incomplet,resultat,registres:[ids],par,pour:[{individu,element}] | sans_element:"raison"}', json: true,
    faire: (a, o) => `Recherche ${noterRecherche(a, o)} notée`,
  },
  'cibler-recherche': {
    aide: `<json> [{id,pour:[{individu,element}] | sans_element:"raison"}] dit quel acte de qui une recherche déjà notée visait ; éléments : ${ELEMENTS.join(', ')}`, json: true,
    faire: (a, o) => { const l = [o].flat(); geste(a, () => { for (const x of l) { const pour = viser(a, x.pour); cibler(a, x.id, { ...x, pour }); for (const i of new Set(pour.map((y) => y.individu))) ecrireFicheIndividu(a, i); } }); return `${l.length} recherche(s) précisée(s)`; },
  },
  recherches: {
    aide: '[individu] recherches faites pour une personne ; sans argument : ce qui n\'est pas encore noté ou rattaché',
    faire: (a, o, [id]) => id ? recherchesDe(a, trouverId(a, id)).map((r) => `n° ${r.id} ${decrireRecherche(r)}`).join('\n') || 'Aucune recherche notée.' : alertes(a).join('\n') || 'Tout est noté et rattaché.',
  },
  signatures: {
    aide: '[--tout] signatures douteuses, à montrer à l’utilisateur ; il décide dans le site',
    faire: (a, o) => signatures(a, { tout: !!o.tout }).map((s) => `S${s.id} A${s.acte.id} « ${s.lu ?? 'illisible'} » ${s.individu?.nom ?? s.signataire ?? s.role ?? 'signataire inconnu'} [${s.confiance}, ${s.statut}] : ${s.raison}`).join('\n') || 'Aucune signature douteuse.',
  },
  'sans-image': {
    aide: 'actes utilisés par une personne, dont l\'image n\'est pas conservée',
    faire: (a) => { const l = actesSansImage(a); return [`${l.length} acte(s) sans image`, ...l.map(({ acte: x, personnes: p }) => `A${x.id} ${x.type} ${x.date ?? 'sans date'}, ${x.lieu ?? 'lieu ?'} : ${p.slice(0, 3).join(', ')}${p.length > 3 ? ` et ${p.length - 3} autre(s)` : ''}`)]; },
  },
  images: {
    aide: '[--tout] images gardées : pages de la famille à compléter, pages sans personne de l\'arbre', long: true,
    faire: (a, o) => {
      const l = etatImages(a), f = l.filter((e) => e.famille), s = l.filter((e) => !e.famille), incomplet = (x) => x.filter((e) => e.manque.length), ligne = (e) => `V${e.vue.id} ${[e.vue.commune, e.vue.registre, e.vue.numero != null && `vue ${e.vue.numero}`].filter(Boolean).join(', ')}${e.noms.length ? ` [${e.noms.join(', ')}]` : ''} : ${e.manque.join(' ; ') || 'complète'}`;
      return [`${l.length} image(s)`, `Avec une personne de l'arbre : ${f.length}, dont ${incomplet(f).length} à compléter`, `Sans personne de l'arbre : ${s.length}, dont ${incomplet(s).length} à transcrire ou localiser et ${s.length - incomplet(s).length} prête(s) à effacer`, ...(o.tout ? [...incomplet(f), ...s].map(ligne) : [])];
    },
  },
  'purger-images': {
    aide: '[vues…] [--confirmer] efface les images sans personne de l\'arbre, transcrites et localisées ; sans --confirmer, liste seulement', long: true,
    faire: async (a, o, vues) => { const r = await purgerImages(a, { vues: vues.map((v) => +String(v).replace(/^V/i, '')), confirmer: o.confirmer === true }); return [`${r.images.length} image(s) ${o.confirmer ? 'effacée(s)' : 'à effacer'}, ${(r.octets / 1e6).toFixed(0)} Mo${r.archive ? `. Sauvegarde : ${r.archive}` : ''}`, ...r.images.map((x) => `V${x.id} ${x.lieu}${x.double ? ' + son double dans depot/' : ''}${x.noms.length ? ` [${x.noms.join(', ')}]` : ''}`)]; },
  },
  commentaires: {
    aide: 'commentaires transmis par l’utilisateur et données qu\'il juge fausses, à traiter',
    faire: (a) => [...enAttente(a).map((f) => `C${f.id} A${f.acte_id} ${f.extrait ? `${{ 'acte/doutes': 'doute de lecture ', 'acte/traduction': 'traduction ' }[f.cle] ?? ''}« ${f.extrait.slice(0, 80)} »` : f.cle ?? 'acte entier'} : ${f.messages.map((m) => `${m.auteur} : ${m.texte}`).join(' / ')}`), ...contestees(a).map((d) => `FAUX A${d.acte} ${d.qui}, ${d.libelle} : ${d.texte} [${d.cle}]`)].join('\n') || 'Rien à traiter.',
  },
  'a-identifier': {
    aide: 'blocs d\'acte que l’utilisateur dit attribués à la mauvaise personne : retrouver la bonne, puis detacher et rattacher', long: true,
    faire: (a) => aIdentifier(a).map((x) => `A${x.acte} M${x.mention} « ${[x.m?.prenoms, x.m?.nom].filter(Boolean).join(' ')} », ${x.m?.role ?? 'sans rôle'} : pas ${nomComplet(dossier(a, x.individu).individu)} (${x.individu.slice(0, 8)})${x.dit.length ? `. L’utilisateur : ${x.dit.join(' / ')}` : ''}`).join('\n') || 'Rien à identifier.',
  },
  'justifier-affectation': {
    aide: '[<mention> --texte "…"] pourquoi cette mention est cette personne ; sans argument : affectations pas sûres et sans raison', long: true,
    faire: (a, o, [m]) => { if (m) { justifierAffectation(a, +String(m).replace(/^M/i, ''), o.texte); return 'Raison écrite.'; } const l = affectationsSansRaison(a); return [`${l.length} affectation(s) sans raison`, ...l.map((x) => `M${x.mention} A${x.m.acte_id} « ${[x.m.prenoms, x.m.nom].filter(Boolean).join(' ')} », ${x.m.role ?? '?'} → ${nomComplet(dossier(a, x.individu).individu)} (${x.individu.slice(0, 8)}) [${x.confiance}]`)]; },
  },
  'reprendre-affectations': { aide: '[--confirmer] une fois : un « Nom et rôle » jugé juste par l’utilisateur vaut pour la personne (décision 028)', faire: (a, o) => `${reprendreAffectations(a, { confirmer: o.confirmer === true })} affectation(s) ${o.confirmer ? 'reprise(s)' : 'à reprendre'}` },
  'a-justifier': {
    aide: 'dates qui se contredisent sur une fiche, et que rien n’explique encore', long: true,
    faire: (a) => aJustifier(lireIndividus(a, TOUS).individus, lireArbitrages(a)).map(({ i, rubrique, l }) => `${i.id.slice(0, 8)} ${nomComplet(i)}, ${rubrique} : retenu ${l.map((f) => direValeur(a, f)).join(' ; contre ')}`).join('\n') || 'Rien à justifier.',
  },
  justifier: {
    aide: '<individu> [<nom|prenoms|naissance|bapteme|deces|inhumation|identifiant> --texte "…" [--valeur "date|lieu|valeur"]] ajoute une justification signée Claude, ou retient une autre valeur ; dit par l’utilisateur : commencer par « D’après … » ; sans rubrique : identifiants des données de la fiche', long: true,
    faire: (a, o, [id, rubrique]) => {
      const i = trouverId(a, id); if (!rubrique) return ['nom', 'prenoms', ...[...sujetsDe(a, i)].map(([s, f]) => `${s.replace(`${i}/`, '')}${f.enfant ? ` (${f.role})` : 'a' in f ? ' (couple)' : ''}`)].join('\n');
      arbitrer(a, i, { sujet: /^(lien|union)\//.test(rubrique) ? rubrique : `${i}/${rubrique}`, geste: o.valeur ? 'choisir' : 'justifier', valeur: o.valeur, texte: o.texte }); return 'Justification écrite.';
    },
  },
  'reprendre-justifications': { aide: '[--confirmer] une fois, par arbre : l’ancienne table devient le fil des justifications (décision 031)', faire: (a, o) => { const r = reprendreJustifications(a, { confirmer: o.confirmer === true }); return !r ? 'Rien à reprendre.' : `Avant ${JSON.stringify(r.avant)}${r.apres ? `, après ${JSON.stringify(r.apres)} : repris` : ' : à reprendre'}`; } },
  doutes: {
    aide: '[personne] doutes, choix et justifications de l’utilisateur sur les fiches, et dates écartées qu’un autre acte peut répéter : à lire avant toute recherche', long: true,
    faire: (a, o, [qui] = []) => [...lireArbitrages(a)].filter(([, s]) => !qui || s.fil[0].individu_id === trouverId(a, qui)).flatMap(([sujet, s]) => [ecartees(a, sujet, s), s.doute && ['DOUTE', s.doute], s.choix.Utilisateur && ['CHOIX', s.choix.Utilisateur], ...s.fil.filter((x) => x.auteur === 'Utilisateur' && x.nature === 'justification').map((x) => ['JUSTIFICATION', x])].filter(Boolean)
      .map(([mot, x]) => mot === 'ÉCARTÉ' ? x : `${mot} ${x.individu_id.slice(0, 8)} ${nomComplet(dossier(a, x.individu_id).individu)}, ${sujet.split('/').slice(1).join('/')}${x.valeur ? ` = ${x.valeur.split('|').filter(Boolean).join(', ')}` : ''}${x.texte ? ` : ${x.texte}` : ''}`)).join('\n') || 'Aucun doute.',
  },
  repondre: { aide: '<commentaire> --texte "…" répond dans le fil ; l’utilisateur seul le dit réglé', faire: (a, o, [id]) => { repondre(a, +String(id).replace(/^C/i, ''), o.texte); return 'Répondu.'; } },
  donnees: {
    aide: '<acte> données tirées de l\'acte, leur clé et le passage trouvé', long: true,
    faire: (a, o, [n]) => { const i = informations(a, +String(n).replace(/^A/i, '')); return i.groupes.flatMap((g) => [`${g.nom}${g.role ? ` (${g.role})` : ''}`, ...g.donnees.map((d) => `  ${d.libelle} : ${d.texte} | ${d.passages.map(([x, y]) => `« ${i.acte.texte.slice(x, y).replace(/\s+/g, ' ')} »`).join(' ') || 'AUCUN PASSAGE'} | ${d.zones.length} zone(s) | ${d.cle}`)]).join('\n'); },
  },
  rouvrir: { aide: '<individu> --motif "…"', faire: (a, o, [id]) => rouvrir(a, trouverId(a, id), o.motif).signale ? 'Signalé.' : 'Signalé, de nouveau à valider.' },
  detacher: { aide: '<mention> --motif "…"', faire: (a, o, [m]) => { const r = detacher(a, +String(m).replace(/^M/i, ''), o.motif); return `Détachée de ${r.individu}`; } },
  individus: {
    aide: '[nom] identifiant, nom, statut ; avec un nom, de naissance ou d\'usage : ses actes aussi',
    faire: (a, o, mots) => { const { fratrie } = lignee(a); return chercherIndividus(a, mots.join(' '))
      .map((i) => `${i.id.slice(0, 8)} ${nomComplet(i)} [${statutClair(a, i)}${fratrie.has(i.id) ? ', fratrie' : ''}]${i.signale ? ' SIGNALÉ' : ''}${mots.length ? ` ${actesDe(dossier(a, i.id)).map((n) => `A${n}`).join(' ')}` : ''}`).join('\n') || 'Aucun individu.'; },
  },
};
