// Écrit ce que Claude a lu. Un acte nouveau et ses personnes s'écrivent ensemble ou pas du tout ; rien n'est jamais validé ici.
import { join } from 'node:path';
import { lireDate } from '../../../commun/dates.js';
import { dejaCitees } from '../../../commun/ressemblance.js';
import { geste } from '../../audit/contrat.js';
import { charger, controler } from '../../arbre/contrat.js';
import { actesDeVue, enregistrerRegistre, enregistrerReperes, enregistrerSignature, enregistrerVue, garderRelecture, lireActe, lireReperes, manqueLieu, vuesAvecImage } from '../../memoire/contrat.js';
import { enregistrer } from '../../lecture/contrat.js';
import { reponsesDe } from './lecture.js';
import { mentionDe, pleins, role } from './roles.js';
import { omissions } from '../../entourage/contrat.js';
import { ELEMENTS, completer, donnerAvis, dossier, ecrireFicheIndividu, genre, nomComplet, noterRecherche, ressemblants, trouverId } from '../../validation/contrat.js';
import { alleger, exiger, noter, vueConnue } from './depots.js';
import { connaitre } from './dossier.js';
import { epouxDe, estMariage, partager, racinesAilleurs } from './partage.js';

const FORCE = { possible: 1, probable: 2, prouve: 3 }, TOUS = ['valide', 'a_valider', 'en_cours'];
const SUJET = { naissance: /^enfant/, bapteme: /^enfant/, mariage: /^epou/, mariage_religieux: /^epou/, deces: /^defunt/, sepulture: /^defunt/ };
const faible = (...l) => l.reduce((x, y) => FORCE[y] < FORCE[x] ? y : x, 'prouve');
const alertes = (a) => controler(charger(a, TOUS));

/** Ce qui rendrait la réponse inutilisable, dit avant d'écrire quoi que ce soit. */
function verifier(d, r) {
  const page = (n) => { if (!d.pages[n - 1]) throw new Error(`Claude cite une page ${n} qui n’existe pas`); };
  for (const x of r.acte.zones) page(x.page); if (!r.acte.zones.length) throw new Error('Claude n’a pas dit où est l’acte dans la page');
  for (const t of [r.acte.date, ...(r.faits ?? []).map((f) => f.date), ...(r.couples ?? []).map((c) => c.date)]) lireDate(t);
  if (!r.acte.texte.trim() && !r.acte.sans_transcription) throw new Error('Claude n’a rien transcrit');
  const l = r.personnes.map((p) => p.n), connu = (n) => { if (!l.includes(n)) throw new Error(`Claude cite une personne ${n} qu’il ne décrit pas`); }; if (new Set(l).size < l.length) throw new Error('Claude a numéroté deux personnes pareil');
  for (const f of r.faits ?? []) connu(f.de); for (const x of r.liens ?? []) { connu(x.enfant); connu(x.parent); } for (const c of r.couples ?? []) { connu(c.a); connu(c.b); }
}

/** Registre et vues. Une page déjà connue, par sa cote ou par son image, est complétée, pas doublée. */
async function poserVues(a, d, { provenance: p = {} }) {
  const complet = p.cote && p.commune && (p.site || p.depot), registre = complet ? enregistrerRegistre(a, { ...pleins({ site: p.site, depot: p.depot, cote: p.cote, commune: p.commune, type: p.registre, debut: p.debut, fin: p.fin ?? p.debut }), si_doute: 'autre' }) : null, connues = vuesAvecImage(a), l = [];
  // L'acte visé a parfois déjà sa vue et sa cote, sans image : c'est elle qui la reçoit.
  const vides = (d.acte_vise ? lireActe(a, d.acte_vise)?.vues ?? [] : []).filter((v) => !v.image), siennes = vides.length === d.pages.length ? vides : [];
  for (const [i, x] of d.pages.entries()) {
    const numero = p.vues?.find((v) => v.page === i + 1)?.numero, connue = vueConnue(a, x.empreinte, connues), deja = connue?.id ?? siennes[i]?.id ?? d.vues[i]?.id;
    const o = pleins({ reference: `Déposé par l’utilisateur : ${x.nom}`, url: /^https?:\/\//.test(p.url ?? '') ? p.url : null, fichier: join(a.dossier, x.fichier) });
    // Cette image a déjà sa cote : la lecture de Claude ne la change pas.
    const { id } = connue?.registre_id ? connue : await enregistrerVue(a, registre && numero != null && !siennes[i]?.cote ? { ...o, registre, numero, completer: true } : deja ? { id: deja, ...o, completer: true } : { ...o, ...(registre && { registre }) });
    l.push({ id, actes: actesDeVue(a, id).map((y) => y.id) }); noter(a, d.id, { vues: JSON.stringify([...l, ...d.vues.slice(l.length)]) });
  }
  return { vues: l, registre: registre ?? connues.find((v) => l.some((y) => y.id === v.id))?.registre_id ?? null };
}

/** Les numéros que Claude n'a pas donnés, retrouvés dans l'acte : d'abord au même rôle, puis s'il n'y a qu'une possibilité, pour elle seule. @returns {{n:number, texte:string}[]} doutes : à ne pas ajouter */
function reconnaitre(personnes, mentions) {
  const libres = () => { const pris = new Set(personnes.map((p) => p.mention)); return mentions.filter((m) => !pris.has(m.id)); }, sans = () => personnes.filter((p) => !p.mention), possibles = (p) => dejaCitees({ ...p, role: role(p.role) }, libres());
  for (const p of sans()) { const l = possibles(p).filter((m) => role(m.role ?? '') === role(p.role)); if (l.length === 1) p.mention = l[0].id; }
  const l = sans().map((p) => ({ p, qui: possibles(p) })).filter((x) => x.qui.length), seul = (x) => x.qui.length === 1 && !l.some((y) => y !== x && y.qui.includes(x.qui[0]));
  for (const x of l.filter(seul)) x.p.mention = x.qui[0].id;
  return l.filter((x) => !x.p.mention).map(({ p, qui }) => ({ n: p.n, texte: `${[p.prenoms, p.nom].filter(Boolean).join(' ') || p.role} ressemble à une personne déjà citée (${qui.map((m) => `M${m.id}`).join(', ')}) : pas ajoutée, à trancher.` }));
}

/** Crée l'acte, ou complète celui qui existe sans toucher à sa transcription. @returns {{id:number, mentions:Map<number,number>, nouveau:boolean, exploite:boolean, doutes?:string[]}} */
function poserActe(a, d, r, vues) {
  const zones = Object.fromEntries(r.acte.zones.map((z) => [vues[z.page - 1].id, z.zone])), ids = Object.keys(zones).map(Number), { zones: _, ...lu } = r.acte, champs = pleins({ ...lu, ...(lu.traduction && { traduit_par: 'Claude' }) });
  if (champs.langue === 'français') { delete champs.langue; delete champs.traduction; delete champs.traduit_par; }
  let id = d.acte_vise ?? r.acte_connu ?? null; if (id && !lireActe(a, id)) throw new Error(`Claude cite un acte inconnu : A${id}`);
  if (!id) {
    const manque = ids.some((v) => { const x = vues.find((y) => y.id === v); return manqueLieu({ ...x.lieu, zone: [0, 0, 1, 1] }).length; });
    const seul = r.personnes.map((p) => ({ ...p, mention: undefined }));
    try { const x = enregistrer(a, { ...champs, ...reponsesDe(r), vues: ids, zones, mentions: seul.map(mentionDe), ...(manque && { sans_localisation: d.provenance ? `Provenance donnée par l’utilisateur : ${d.provenance}` : `Déposé par l’utilisateur, ${vues[0].lieu?.cote ? 'numéro de vue inconnu' : 'provenance non précisée'}` }) }, { famille: true, tolerer: true }); return { manques: x.manques, id: x.id, mentions: new Map(seul.map((p, i) => [p.n, x.mentions[i]])), nouveau: true, exploite: false }; }
    catch (e) { id = +(e.message.match(/^Acte déjà relevé : A(\d+)/)?.[1] ?? 0); if (!id) throw e; r.personnes = seul; }
  }
  const { x, exploite } = connaitre(a, id), siennes = new Set(x.mentions.map((m) => m.id)); for (const p of r.personnes) if (p.mention && !siennes.has(p.mention)) throw new Error(`La mention ${p.mention} n’est pas de A${id}`);
  const doutes = reconnaitre(r.personnes, x.mentions);
  // Une transcription existante, surtout celle de l’utilisateur, ne change pas : un écart devient un doute. L'audit garde la seconde version.
  garderRelecture(a, id, champs.texte);
  const vides = Object.fromEntries(Object.entries(champs).filter(([c]) => c !== 'doutes' && c !== 'type' && (x[c] == null || x[c] === ''))); if (x.texte?.trim()) { delete vides.lecture; delete vides.sans_transcription; if (!vides.traduction) delete vides.langue; } else if (champs.lecture) vides.lecture = champs.lecture;
  const o = { id, ...vides, ...(champs.doutes && !x.doutes?.includes(champs.doutes) && { doutes: [x.doutes, champs.doutes].filter(Boolean).join('\n') }) }, connues = new Map(r.personnes.filter((p) => p.mention).map((p) => [p.n, p.mention]));
  if (exploite) { enregistrer(a, { ...o, vues: ids, zones }); return { id, mentions: connues, nouveau: false, exploite }; }
  // Les personnes déjà citées portent leur numéro : la porte sait alors que les autres sont bien nouvelles.
  const neuves = r.personnes.filter((p) => !p.mention && !doutes.some((y) => y.n === p.n)), y = enregistrer(a, { ...o, vues: ids, zones, mentions: [...connues.values()].map((m) => ({ id: m })).concat(neuves.map(mentionDe)) });
  for (const { n } of doutes) delete r.personnes.find((p) => p.n === n).qui;
  return { id, mentions: new Map([...connues, ...neuves.map((p, i) => [p.n, y.mentions[connues.size + i]])]), nouveau: false, exploite, doutes: doutes.map((z) => `A${id}, ${z.texte}`) };
}

/** Rattache les personnes citées et leurs données, toujours proposées. @returns {{touches:Set<string>, suite:string[], creees:string[]}} */
function poserPersonnes(a, acte, mentions, r, ailleurs = new Map()) {
  const touches = new Set(), suite = [], qui = new Map(), nouveaux = new Set(), sources = [acte], par = new Map(r.personnes.map((p) => [p.n, p])), sur = (...l) => faible(...l.map((n) => par.get(n).confiance ?? 'possible'));
  const poser = (o) => { const id = completer(a, o); touches.add(id); return id; }, nom = (id) => nomComplet(dossier(a, id).individu), ecrit = (n) => [par.get(n).prenoms, par.get(n).nom].filter(Boolean).join(' ');
  const citer = (p) => [{ id: mentions.get(p.n), confiance: sur(p.n), ...(sur(p.n) !== 'prouve' && p.raison && { note: p.raison }) }];
  for (const p of r.personnes) if (p.qui && p.qui !== 'nouvelle') try { qui.set(p.n, poser({ id: trouverId(a, p.qui), mentions: citer(p) })); } catch (e) { suite.push(`A${acte}, ${ecrit(p.n)} à rattacher : ${e.message}`); }
  // Les arbres ne se mélangent pas : l'ascendance de l'un des époux n'entre pas dans celui de l'autre, et inversement. L'acte la nomme, cela suffit.
  const etranger = (l) => ailleurs.get(qui.get(l.enfant));
  for (const nomArbre of new Set((r.liens ?? []).map(etranger).filter(Boolean))) suite.push(`A${acte} cite des parents qui relèvent de l’arbre « ${nomArbre} » : rien n’en est écrit ici.`);
  // Un second père ou une seconde mère ne s'écrit jamais : c'est à l’utilisateur de trancher.
  const liens = (r.liens ?? []).map((l) => ({ ...l, nature: l.nature ?? 'biologique' })).filter((l) => !etranger(l)).filter((l) => {
    const e = qui.get(l.enfant), autre = e && dossier(a, e).filiations.find((f) => f.enfant === e && f.role === l.role && f.nature === l.nature && f.parent !== qui.get(l.parent));
    if (autre) suite.push(`A${acte} donne ${ecrit(l.parent)} pour ${l.role === 'pere' ? 'père' : 'mère'} de ${nom(e)}, mais sa fiche dit ${nom(autre.parent)} : à trancher.`); return !autre;
  });
  // Une personne sans fiche n'est créée que si l'acte la relie, de proche en proche, à l'arbre. Sinon la mention suffit.
  const paires = [...liens.map((l) => [l.enfant, l.parent]), ...(r.couples ?? []).map((c) => [c.a, c.b])], nouvelle = (n) => par.get(n).qui === 'nouvelle' && !qui.has(n) && (par.get(n).nom || par.get(n).prenoms);
  // Quelqu'un de l'arbre lui ressemble : pas de seconde fiche, c'est dit.
  const vues = new Map(), douteuse = (n) => {
    if (vues.has(n)) return vues.get(n); const p = par.get(n), relies = (de, vers, faire) => liens.filter((l) => l[de] === n && qui.has(l[vers])).map((l) => faire(l, qui.get(l[vers])));
    const l = ressemblants(a, { nom: p.nom, prenoms: p.prenoms, sexe: p.sexe, faits: (r.faits ?? []).filter((f) => f.de === n), parents: relies('enfant', 'parent', (x, id) => ({ id, role: x.role })), enfants: relies('parent', 'enfant', (x, id) => ({ id, role: x.role, nature: x.nature })), unions: (r.couples ?? []).flatMap((c) => c.a === n ? [c.b] : c.b === n ? [c.a] : []).filter((m) => qui.has(m)).map((m) => ({ conjoint: qui.get(m) })) }).filter((y) => ![...qui.values()].includes(y.id));
    if (l.length) suite.push(`A${acte}, ${ecrit(n)} ressemble à ${l.map((y) => y.texte).join(' ; ')} : pas de nouvelle fiche, à rattacher ou à distinguer.`); vues.set(n, l.length > 0); return l.length > 0;
  };
  for (let encore = true; encore;) { encore = false; for (const [x, y] of paires) for (const [n, m] of [[x, y], [y, x]]) if (nouvelle(n) && qui.has(m) && !douteuse(n)) { const p = par.get(n); qui.set(n, poser({ nom: p.nom, prenoms: p.prenoms, sexe: p.sexe, mentions: citer(p) })); nouveaux.add(n); encore = true; } }

  for (const { de, ...f } of r.faits ?? []) if (qui.has(de)) poser({ id: qui.get(de), faits: [{ ...pleins(f), confiance: sur(de), sources }] });
  for (const { enfant, parent, role: sens, nature } of liens) {
    const e = qui.get(enfant), p = qui.get(parent); if (!e || !p) continue; const lien = { role: sens, nature, confiance: sur(enfant, parent), sources };
    // La fiche de la personne nouvelle porte le lien : la rejeter le retire.
    poser(nouveaux.has(parent) ? { id: p, enfants: [{ id: e, ...lien }] } : { id: e, parents: [{ id: p, ...lien }] });
  }
  for (const c of r.couples ?? []) {
    let [x, y] = [c.a, c.b]; if (!qui.has(x) || !qui.has(y)) continue; if (nouveaux.has(y)) [x, y] = [y, x]; const confiance = sur(x, y);
    poser({ id: qui.get(x), unions: [{ conjoint: qui.get(y), confiance, sources, ...(c.type && { faits: [{ ...pleins({ type: c.type, date: c.date, lieu: c.lieu }), confiance, sources }] }) }] });
  }
  return { touches, suite, creees: [...nouveaux].map((n) => nom(qui.get(n))) };
}

/** Acte déjà exploité pour un seul des époux : l'autre, reconnu par Claude, y est rattaché aussi. */
function epouxOublies(a, id, r) {
  const { x, de } = connaitre(a, id), connus = new Set([...de.values(), ...epouxDe(a, id)]);
  return !estMariage(x.type) ? [] : r.personnes.filter((p) => { if (!p.mention || de.has(p.mention) || !p.qui || p.qui === 'nouvelle' || !SUJET.mariage.test(role(p.role))) return false; try { return !connus.has(trouverId(a, p.qui)); } catch { return false; } });
}

/** Premier passage. @returns {Promise<number>} numéro de l'acte */
export async function appliquer(a, n, r, mesure = {}) {
  const d = exiger(a, n); verifier(d, r); const suite = [...(r.suite ?? [])], { vues, registre } = await poserVues(a, d, r);
  for (const v of vues) v.lieu = vuesAvecImage(a).find((x) => x.id === v.id);
  const avant = new Set(alertes(a).map((x) => x.message)), ailleurs = await racinesAilleurs(a);
  const { acte, mentions, touches, nouveau } = geste(a, () => {
    if (exiger(a, n).etat !== 'attente') throw new Error('Ce dépôt a été retiré ou déjà lu');
    const x = poserActe(a, d, r, vues), p = poserPersonnes(a, x.id, x.mentions, x.exploite ? { personnes: epouxOublies(a, x.id, r) } : r, ailleurs); suite.push(...x.doutes ?? [], ...p.suite); if (x.manques?.length) suite.push(`A${x.id}, sans réponse après deux renvois : ${x.manques.join(' ; ')}.`);
    const neuves = alertes(a).filter((y) => !avant.has(y.message) && y.individus?.some((i) => p.touches.has(i))).map((y) => `À vérifier : ${y.message}.`); suite.push(...neuves);
    // Son avis reste avec l'acte, dans les commentaires : la fiche de la personne n'en dit rien.
    donnerAvis(a, x.id, [r.avis.trim(), p.creees.length && `Ajouté${p.creees.length > 1 ? 's' : ''} comme candidat${p.creees.length > 1 ? 's' : ''} : ${p.creees.join(', ')}.`, x.exploite && 'La transcription de l’acte n’a pas changé.', ...neuves].filter(Boolean).join('\n'));
    noter(a, n, { etat: 'lu', acte_id: x.id, reste: Number(r.autres_actes > 0), erreur: null, tokens: d.tokens + (mesure.tokens ?? 0), secondes: d.secondes + (mesure.secondes ?? 0) });
    return { acte: x.id, mentions: x.mentions, nouveau: x.nouveau, touches: p.touches };
  });
  // Témoins ou parentés que le texte dit et que la liste des personnes ne reprend pas : à compléter par la session principale.
  if (nouveau) suite.push(...omissions(lireActe(a, acte)).map((t) => `A${acte}, à compléter : ${t}.`));
  // La suite complète l'acte ; son échec se dit, sans défaire ce qui est lu.
  const tenter = async (quoi, faire) => { try { await faire(); } catch (e) { suite.push(`A${acte}, ${quoi} : ${e.message}`); } };
  if (r.reperes?.length && !lireReperes(a, acte).blocs.length) await tenter('repères à poser', () => enregistrerReperes(a, { acte, blocs: r.reperes.map((b) => ({ vue: vues[b.page - 1]?.id, zone: b.zone, ...(b.pente && { pente: b.pente }), lignes: b.lignes.map((l) => l.gauche != null || l.droite != null ? [l.debut, l.gauche ?? 0, l.droite ?? 100] : l.debut) })) }));
  for (const s of r.signatures ?? []) await tenter(`signature « ${s.lu ?? '?'} » à reprendre`, () => enregistrerSignature(a, { acte, vue: vues[s.page - 1]?.id, zone: s.zone, lu: s.lu, role: s.role, mention: mentions.get(s.personne), confiance: s.confiance, raison: s.raison }));
  const x = lireActe(a, acte), an = lireDate(x.date), annee = an && Number.isFinite(an.min) ? new Date(an.min * 864e5).getUTCFullYear() : null, sujet = dossier(a, d.individu).individu;
  // L'acte trouvé est celui de la personne, ou il ne fait que la citer.
  const element = genre(x.type), sien = ELEMENTS.includes(element) && dossier(a, d.individu).mentions.some((m) => m.mention?.acte_id === acte && (SUJET[element] ?? /./).test(m.mention.role ?? ''));
  if (nouveau) await tenter('recherche à noter', () => noterRecherche(a, { individus: [d.individu], nom: sujet.nom ?? sujet.prenoms, prenoms: sujet.prenoms, type: x.type, lieu: x.lieu, de: annee, a: annee, ou: d.provenance ?? 'Document déposé par l’utilisateur', issue: 'trouve', resultat: `A${acte}, déposé par l’utilisateur depuis la fiche.`, par: 'Utilisateur', registres: registre ? [registre] : [], ...(sien ? { pour: [{ individu: d.individu, element }] } : { sans_element: 'Document qui cite la personne sans être un acte à elle' }) }));
  for (const id of touches) await tenter('fiche à réécrire', () => ecrireFicheIndividu(a, id));
  await tenter('à porter dans l’autre arbre', () => partager(a, acte));
  if (suite.length) noter(a, n, { suite: JSON.stringify(suite) });
  if (!(r.autres_actes > 0)) await tenter('page à marquer complète', () => clore(a, exiger(a, n)));
  return acte;
}

/** Second passage : les autres actes des mêmes pages, sans personne rattachée. */
export async function appliquerReste(a, n, r, mesure = {}) {
  const d = exiger(a, n), suite = [...d.suite, ...(r.suite ?? [])], faits = [];
  for (const x of r.actes) if (!x.zones.length || x.zones.some((z) => !d.vues[z.page - 1])) throw new Error('Claude cite une page qui n’existe pas');
  geste(a, () => {
    for (const { zones, personnes, donnees, absentes, ...lu } of r.actes) {
      const z = Object.fromEntries(zones.map((y) => [d.vues[y.page - 1].id, y.zone])), o = pleins({ ...lu, ...(lu.traduction && { traduit_par: 'Claude' }) }); if (o.langue === 'français') { delete o.langue; delete o.traduction; delete o.traduit_par; }
      const lieu = lireActe(a, d.acte_id).sans_localisation;
      try { const x = enregistrer(a, { ...o, ...reponsesDe({ ...lu, personnes, donnees, absentes }), vues: Object.keys(z).map(Number), zones: z, mentions: personnes.map(mentionDe), ...(lieu && { sans_localisation: lieu }) }, { tolerer: true }); faits.push(x.id); if (x.manques.length) suite.push(`A${x.id}, sans réponse après deux renvois : ${x.manques.join(' ; ')}.`); }
      catch (e) { const deja = +(e.message.match(/^Acte déjà relevé : A(\d+)/)?.[1] ?? 0); if (!deja) throw e; garderRelecture(a, deja, o.texte); }
    }
    noter(a, n, { reste: 0, erreur: null, ...(suite.length && { suite: JSON.stringify(suite) }), tokens: d.tokens + (mesure.tokens ?? 0), secondes: d.secondes + (mesure.secondes ?? 0) });
  });
  if (r.complet) await clore(a, d, r.note); else alleger(a, d);
  return faits;
}
/** Tous les actes des pages sont lus. */
async function clore(a, d, note) { for (const v of d.vues) await enregistrerVue(a, { id: v.id, ...pleins({ note }), releve: 'complet', completer: true }); alleger(a, d); }
