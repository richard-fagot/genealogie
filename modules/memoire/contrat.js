// Contrat public du module memoire. Seul fichier importable par les autres modules.
import * as L from './interne/lectures.js';
import { enregistrerReperes, lireReperes, situer } from './interne/reperes.js';
import { localiser, manqueLieu } from './interne/localisation.js';
import { direProchaine, prochaineVue } from './interne/dichotomie.js';
import { afficherDate } from '../../commun/dates.js';
import { controlerRegistres, enregistrerRegistre, gardes, registreGarde, situerRegistres, trouverRegistre } from './interne/registres.js';
import { deplacerActes } from './interne/deplacer.js';
import { sauvegarder, restaurer, sauvegardeDuJour } from './interne/sauvegarde.js';

export const {
  enregistrerVue, enregistrerActe, garderRelecture, decouperActe, enregistrerSignature, lireSignature, lireSignatures, statuerSignature, apercuVue,
  lireVue, lireActe, lireMention, nonLocalises, actesDeVue, vuesAvecImage, retirerImage, compter, etatRegistre, reindexer,
  chercher, noterRecherche, lireRecherche, lireRecherches, registresDe, registresNonNotes, dejaCherche, integrerDepot,
} = L;
export { deplacerActes, enregistrerRegistre, trouverRegistre, prochaineVue, localiser, manqueLieu, sauvegarder, sauvegardeDuJour, restaurer, enregistrerReperes, lireReperes, situer };

const ligneActe = (x) => `A${x.id} ${x.type} ${afficherDate(x.date) || 'sans date'}, ${x.lieu ?? 'lieu ?'} : ${x.personnes ?? '-'}${x.lecture === 'partielle' ? ' [partiel]' : ''}${x.reserve ? ' [réservé]' : ''}${x.lieux?.length ? ` | ${x.lieux.join(' ; ')}` : ''}`;
const direGarde = (l) => l.length && `Déjà connu, inchangé : ${l.join(', ')}. Pour corriger : redonne-le avec son « id ».`;
const ISSUE = { trouve: 'trouvé', absent: 'absent', lacune: 'LACUNE, source manquante', incomplet: 'INCOMPLET' };
/** Une recherche en une ligne, la même partout. */
export const decrireRecherche = (r) => `${[[r.prenoms, r.nom].filter(Boolean).join(' '), r.type, r.lieu, r.debut && (r.fin && r.fin !== r.debut ? `${r.debut}-${r.fin}` : r.debut), r.ou].filter(Boolean).join(', ')} : ${ISSUE[r.issue]}. ${r.resultat ?? ''} (${[r.par, /^\d{4}-/.test(r.faite) ? r.faite.slice(0, 10) : r.faite].filter(Boolean).join(', ')})`;
const ligneRecherche = (r) => `${r.couverte ? 'DÉJÀ FAITE' : 'recoupe'} ${decrireRecherche(r)}`;

/** Commandes : ./gen memoire <nom>. json = objet lu dans un fichier ou sur l'entrée standard. */
export const commandes = {
  registre: { aide: '<json> crée un registre ou le complète ; reconnu par site et cote ; avec son id : corrige', json: true, faire: (a, o) => { const id = enregistrerRegistre(a, o); return [`R${id}`, direGarde(registreGarde(a, id, o))]; } },
  registres: {
    aide: 'registres sans cote, de même cote, et communes sans pays, région ou département', long: true,
    faire: (a) => { const r = controlerRegistres(a); return [`Arbre ${a.nom} : ${r.total} registre(s), ${r.sansCote.length} sans cote, ${r.memeCote.length} cote(s) partagée(s), ${r.lieux.length} commune(s) à situer`,
      ...r.sansCote.map((x) => `SANS COTE ${x}`), ...r.memeCote.map((x) => `MÊME COTE ${x.join(' ; ')}`), r.lieux.length && 'À SITUER : complète cette liste, fais-la relire par l’utilisateur, puis ./gen memoire situer-registres', r.lieux.length && `[${r.lieux.map((x) => JSON.stringify(x)).join(',\n')}]`]; },
  },
  'situer-registres': { aide: '<json> [{site,commune,pays,region,departement}] sauvegarde l’arbre, puis remplit ce qui est vide ; un lieu incertain reste null', json: true, faire: async (a, o) => { const r = await situerRegistres(a, o); return r.archive ? [`${r.completes} registre(s) situé(s)`, `Sauvegarde d’avant : ${r.archive}`] : 'Rien à compléter.'; } },
  vue: {
    aide: '<json> {registre,numero,fichier | tuiles,colonnes,lignes,date_debut,date_fin,releve,reserve}', json: true,
    faire: async (a, o) => { const r = await enregistrerVue(a, o); return [`V${r.id}`, r.alerte, direGarde(gardes(lireVue(a, r.id), o))]; },
  },
  'deplacer-actes': { aide: '<json> [{acte,de:vue,vers:vue}] sauvegarde l’arbre, puis passe chaque acte, avec sa zone, de la mauvaise page à la bonne', json: true, faire: async (a, o) => { const r = await deplacerActes(a, o); return [`${r.deplaces} lien(s) déplacé(s)`, `Sauvegarde d’avant : ${r.archive}`]; } },
  apercu: { aide: '<vue> [--largeur 900] image réduite', faire: (a, o, [v]) => apercuVue(a, num(v), o.largeur && +o.largeur) },
  decouper: { aide: '<acte> <vue> <g,h,l,h en %> recadrage net', faire: (a, o, [ac, v, z]) => decouperActe(a, num(ac), num(v), String(z).split(',').map(Number)) },
  signature: { aide: '<json> {id?,acte,vue,zone:[g,h,l,h en %],lu,role,mention?,confiance,raison} recadre et attribue une signature', json: true, faire: async (a, o) => `S${await enregistrerSignature(a, o)}` },
  reperes: { aide: '<json> {acte,blocs:[{vue,zone:[g,h,l,h en %],pente?,lignes:["début de ligne" | ["début",gauche %,droite %]]}],passages?:{cle:["texte exact"]}} place les lignes du texte dans l\'image', json: true, faire: (a, o) => { const r = enregistrerReperes(a, o); return `A${o.acte} : ${r.lignes} ligne(s) placée(s)`; } },
  chercher: {
    aide: '--nom --prenom --lieu --de --a --texte --type [--limite 8]',
    faire: (a, o) => { const r = chercher(a, { ...o, de: o.de && +o.de, a: o.a && +o.a, limite: o.limite && +o.limite }); return [`${r.total} acte(s)${r.totalVues ? `, ${r.totalVues} vue(s) survolée(s)` : ''}`, ...r.actes.map(ligneActe), ...r.vues.map((v) => `V${v.id} survolée : ${v.note.slice(0, 100)} | ${v.lieu}`)]; },
  },
  'deja-cherche': {
    aide: '--nom --prenoms --type --lieu --de --a --ou',
    faire: (a, o) => { const r = dejaCherche(a, { ...o, de: o.de && +o.de, a: o.a && +o.a }); return r.length ? r.map(ligneRecherche) : 'Jamais cherché.'; },
  },
  'voir-acte': { aide: '<acte> détail complet', long: true, faire: (a, o, [id]) => JSON.stringify(lireActe(a, num(id)), (k, v) => v ?? undefined, 1) },
  'etat-registre': {
    aide: '<registre> vues déjà datées',
    faire: (a, o, [id]) => {
      const { registre: r, vues } = etatRegistre(a, num(id));
      return [`R${r.id} ${[r.commune, r.departement, r.region, r.pays].filter(Boolean).join(', ')} ${r.type ?? ''} ${r.debut ?? '?'}-${r.fin ?? '?'} : ${vues.length} vue(s)`,
        ...vues.map((v) => `v${v.numero} (V${v.id}) ${[v.date_debut, v.date_fin].filter(Boolean).join(' → ') || 'non datée'}, relevé ${v.releve}${v.image ? '' : ', sans image'}`)];
    },
  },
  'prochaine-vue': { aide: '<registre> <date cherchée> [--de <vue>] [--a <vue>] [--bornes "112=12 mai 1845;200=3 juin 1850"] dichotomie : la seule vue à ouvrir ensuite, ou l’intervalle à lire', faire: (a, o, [id, ...d]) => direProchaine(prochaineVue(a, num(id), d.join(' '), { ...(o.de && { de: num(o.de) }), ...(o.a && { a: num(o.a) }), bornes: o.bornes })) },
  'sans-localisation': {
    aide: 'actes qu\'on ne saurait pas retrouver sans leur lien, et ce qui manque',
    faire: (a) => { const l = nonLocalises(a), par = Map.groupBy(l, (x) => x.manque.join(', ')); return [`${l.length} acte(s) à localiser`, ...[...par].map(([m, x]) => `${m} (${x.length}) : ${x.slice(0, 25).map((y) => `A${y.acte.id}`).join(' ')}${x.length > 25 ? ' …' : ''}`)]; },
  },
  depot: {
    aide: 'intègre les fichiers de depot/ (arbre par défaut) ou de depot/<arbre>/',
    faire: async (a) => { const r = await integrerDepot(a); return [`${r.ajoutes.length} ajouté(s), ${r.connus} déjà connu(s), ${r.refuses.length} refusé(s)`, ...r.refuses.map((x) => `REFUSÉ ${x}`), ...r.ajoutes]; },
  },
  sauvegarder: { aide: '[dossier] archive .tar vérifiable', faire: async (a, o, [d]) => { const r = await sauvegarder(a, d); return `${r.archive} (${r.fichiers} fichiers)`; } },
  'sauvegarde-du-jour': { sansArbre: true, aide: 'une archive par arbre et par jour, si l’arbre a changé ; garde les 3 dernières (lancée au début de chaque séance)', faire: async () => (await sauvegardeDuJour()).join('\n') || 'Rien à sauvegarder.' },
  restaurer: { aide: '<archive> recrée l\'arbre ; refuse d\'écraser', sansArbre: true, faire: async (a, o, [f]) => { const r = await restaurer(f); return `Arbre « ${r.nom} » restauré, ${r.fichiers} fichiers vérifiés`; } },
};
const num = (x) => { const n = +String(x ?? '').replace(/^[A-Z]/i, ''); if (!Number.isInteger(n) || n < 1) throw new Error(`Identifiant attendu, reçu : ${x}`); return n; };
