// Le dossier remis à Claude. À l'aveugle, il est bâti champ par champ : n'y entre que ce qui est nommé ici, jamais une valeur retenue, un jugement, un doute, une note ou un fil.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { basename, isAbsolute, join } from 'node:path';
import { afficherDate } from '../../../commun/dates.js';
import { recadrerVers } from '../../../commun/images.js';
import { plat } from '../../../commun/noms.js';
import { lireActe, localiser } from '../../memoire/contrat.js';
import { arbitragesDe, dossier as ficheDe, informations, lireIndividus, nomComplet } from '../../validation/contrat.js';

export const TOUS = ['valide', 'a_valider', 'en_cours'], ID = /[0-9a-f]{8}-[0-9a-f-]{27}/g;
export const idsDe = (cle) => [...new Set(String(cle ?? '').match(ID) ?? [])];
export const lire = (t, defaut = null) => { try { return JSON.parse(t) ?? defaut; } catch { return defaut; } };
const mot = (t) => String(t ?? '').toLowerCase().replace(/_/g, ' ').replace(/\bdeces\b/, 'décès').replace(/\bbapteme\b/, 'baptême').replace(/\bmetier\b/, 'métier').replace(/\bresidence\b/, 'domicile').replace(/\bpere\b/, 'père').replace(/\bmere\b/, 'mère').replace(/\btemoin\b/, 'témoin').replace(/\bepoux\b/, 'époux').replace(/\bepouse\b/, 'épouse');
const nommer = (a, id) => { try { return nomComplet(ficheDe(a, id).individu); } catch { return 'personne inconnue'; } };

/** Un nom, et la naissance connue : deux homonymes ne se confondent plus. */
export function distinguer(a, id) {
  let f; try { f = ficheDe(a, id); } catch { return 'personne inconnue'; } const ne = f.faits.find((y) => ['NAISSANCE', 'BAPTEME'].includes(y.type) && y.date), d = ne && afficherDate(ne.date);
  return `${nomComplet(f.individu)}${d ? ` (né${{ M: '', F: 'e' }[f.individu.sexe] ?? '(e)'} ${/^\d+(er)? \D/.test(d) ? 'le ' : /^\d{4}$/.test(d) ? 'en ' : ''}${d})` : ''}`;
}

/** Ce qui, en changeant, rend un avis caduc. */
export const empreinte = (x) => x ? createHash('sha256').update(JSON.stringify([x.type, x.texte ?? null, x.traduction ?? null])).digest('hex').slice(0, 12) : null;
export const empreintes = (a, actes) => [...new Set(actes)].map((n) => ({ acte: n, empreinte: empreinte(lireActe(a, n)) }));
export const changees = (a, pieces) => pieces.some((p) => empreinte(lireActe(a, p.acte)) !== p.empreinte);

const ecrit = (m) => [m.prenoms, m.nom].filter(Boolean).join(' '), RANG = ['première', 'deuxième', 'troisième', 'quatrième', 'cinquième', 'sixième'];
/** « la deuxième personne citée comme témoin ». Sans son nom quand c'est lui qui est en question. */
function designer(x, mention, nomme = true) {
  const m = x.mentions.find((y) => y.id === mention); if (!m) throw new Error('Cette personne n’est plus dans l’acte'); const l = x.mentions.filter((y) => y.role === m.role), n = l.indexOf(m);
  return `la ${l.length > 1 ? `${RANG[n] ?? `${n + 1}e`} ` : ''}personne citée comme « ${mot(m.role) || 'sans rôle'} »${nomme && ecrit(m) ? `, « ${ecrit(m)} »` : ''}`;
}
const CHAMP = { identite: 'le nom et les prénoms', age: 'l’âge', metier: 'le métier', lieu: 'le lieu (domicile ou origine)', note: 'la parenté, ou la remarque,' };
/**
 * La question, sans la réponse. @returns {{question:string, candidats?:string[], actes:number[]}} actes : les pièces d'emblée
 */
export function poser(a, { acte_id, individu_id, cle, valeur }, enCause = []) {
  const [genre, b, c] = String(cle).split('/'), x = acte_id && lireActe(a, acte_id), qui = idsDe(cle), noms = qui.map((id) => nommer(a, id));
  if (x) {
    const seul = [x.id];
    if (genre === 'acte') return { actes: seul, question: { date: 'À quelle date cet acte a-t-il été dressé ? Ne confonds pas avec la date de l’événement.', lieu: 'Dans quel lieu cet acte a-t-il été dressé ?', texte: 'La transcription est-elle fidèle à l’image ?', traduction: 'La traduction est-elle fidèle à la transcription ?' }[b] };
    if (genre === 'mention' && c === 'personne') return { actes: seul, question: `Dans l’acte A${x.id}, qui est ${designer(x, +b)} ? L’un des candidats, ou aucun d’eux.`, candidats: candidats(a, x, +b, [valeur, ...enCause]) };
    if (genre === 'mention') return { actes: seul, question: `Que dit l’acte A${x.id} sur ${CHAMP[c] ?? c} de ${designer(x, +b, c !== 'identite')} ?` };
    if (genre === 'fait') return { actes: seul, question: `Que dit l’acte A${x.id} de cet événement : ${mot(cle.split('/').at(-1))} de ${noms.join(' et ')} ? Donne la date, et le lieu s’il est écrit.` };
    return { actes: seul, question: `D’après l’acte A${x.id}, quel lien de parenté ou d’alliance unit ${noms.join(' et ')} ?` };
  }
  const f = ficheDe(a, individu_id), champ = cle.split('/').slice(1), type = genre === 'lien' ? null : genre === 'union' ? c ?? null : b;
  const sources = [...f.faits, ...f.unions.flatMap((u) => u.faits)].filter((y) => type && y.type.toLowerCase() === type.toLowerCase()).flatMap((y) => y.sources.map((s) => s.acte)), liens = [...f.filiations.filter((y) => qui.includes(y.enfant) && qui.includes(y.parent)), ...f.unions.filter((u) => qui.length > 1 && qui.includes(u.conjoint))].flatMap((y) => y.sources.map((s) => s.acte));
  const actes = [...new Set([...sources, ...liens, ...f.mentions.map((m) => m.mention?.acte_id)].filter(Boolean))], nom = noms[0] ?? nommer(a, individu_id);
  if (!type) return { actes, question: `D’après ces actes, quel lien de parenté ou d’alliance unit ${noms.join(' et ')} ?` };
  if (['nom', 'prenoms'].includes(type)) return { actes, question: `D’après ces actes, quel${type === 'nom' ? ' est le nom de famille' : 's sont les prénoms'} à retenir pour la personne citée dans : ${f.mentions.filter((m) => m.mention).map((m) => `A${m.mention.acte_id} (${mot(m.mention.role)})`).join(', ') || 'aucun acte'} ?` };
  return { actes, question: champ.at(-1) === 'lieu' ? `D’après ces actes, où a eu lieu : ${mot(type)} de ${nom} ?` : `D’après ces actes, que sait-on de : ${mot(type)} de ${noms.join(' et ') || nom} ? Donne la date la plus précise que les actes permettent, et le lieu s’il est écrit. Si les actes se contredisent, dis lequel croire et pourquoi.` };
}
/** Qui cela pourrait être, dans l'ordre alphabétique : rien ne dit qui a été retenu. */
function candidats(a, x, mention, enCause) {
  const m = x.mentions.find((y) => y.id === mention), { individus } = lireIndividus(a, TOUS), nom = plat(m?.nom), prenom = plat(m?.prenoms).split(' ')[0], vus = new Set(enCause.filter(Boolean));
  const proches = individus.filter((i) => vus.has(i.id) || (nom && prenom && plat(i.nom) === nom && plat(i.prenoms).split(' ').includes(prenom))); if (vus.size) for (const id of vus) if (!proches.some((i) => i.id === id)) { const f = ficheDe(a, id); if (f?.individu) proches.push(f.individu); }
  return proches.sort((i, j) => vus.has(j.id) - vus.has(i.id)).slice(0, 8).map((i) => ({ i, tri: `${plat(nomComplet(i))} ${i.id}` })).sort((p, q) => p.tri < q.tri ? -1 : 1).map(({ i }) => i.id);
}
/** Un candidat, d'après les autres actes : ce que l'acte en question a apporté à sa fiche serait la réponse. */
function decrire(a, id, sauf) {
  const f = ficheDe(a, id), ailleurs = (l) => l.filter((y) => y.sources.length && y.sources.some((s) => s.acte !== sauf)), source = (y) => { const l = y.sources.filter((s) => s.acte && s.acte !== sauf).map((s) => `A${s.acte}`); return l.length ? l.join(', ') : 'déclaré par la famille, sans acte'; };
  const dire = (y) => `${mot(y.type)} : ${[afficherDate(y.date), y.lieu, y.valeur].filter(Boolean).join(', ') || 'sans précision'} (${source(y)})`;
  const connu = [...ailleurs(f.faits).map(dire), ...ailleurs(f.unions).flatMap((u) => [u.conjoint && `en couple avec ${nommer(a, u.conjoint)} (${source(u)})`, ...ailleurs(u.faits).map(dire)]), ...ailleurs(f.filiations).map((y) => `${y.enfant === id ? `enfant de ${nommer(a, y.parent)}` : `parent de ${nommer(a, y.enfant)}`} (${source(y)})`)].filter(Boolean);
  // Sans cela, l'absence de tout autre acte passerait pour un doute : c'est le cas le plus courant.
  return { nom: nomComplet(f.individu), sexe: f.individu.sexe, connu_par_ailleurs: connu, ...(!connu.length && !f.mentions.some((m) => m.mention && m.mention.acte_id !== sauf) && { seule_source: 'Aucun autre acte ni aucun autre fait : sa fiche ne repose que sur l’acte en question.' }) };
}

/** Une pièce : ce que l'acte est et dit. Ni date ni lieu relevés, ni doutes, ni personnes : ce serait déjà une lecture. */
async function piece(a, n, dossier) {
  const x = lireActe(a, n); if (!x) return null; const images = [];
  if (dossier) for (const v of x.vues) if (v.image && v.largeur && /\.(jpe?g|png|webp|tiff?)$/i.test(v.image)) {
    const f = isAbsolute(v.image) ? v.image : join(a.dossier, v.image); if (!existsSync(f)) continue;
    images.push(basename(await recadrerVers({ fichier: f, largeur: v.largeur, hauteur: v.hauteur }, v.zone ?? [0, 0, 100, 100], 2000, join(dossier, `A${n}-${v.id}.jpg`))));
  }
  return { acte: n, type: mot(x.type), langue: x.langue ?? 'français', ou: x.vues.map(localiser).filter(Boolean), transcription: x.texte ?? null, ...(x.traduction && { traduction: x.traduction }), images };
}
export const pieces = async (a, actes, dossier) => (await Promise.all(actes.map((n) => piece(a, n, dossier)))).filter(Boolean);
const actesCitant = (a, ids) => [...new Set(ids.flatMap((id) => { try { return ficheDe(a, id).mentions.map((m) => m.mention?.acte_id); } catch { return []; } }).filter(Boolean))];

const D_EMBLEE = 5;
/** @returns {Promise<{envoi:object, actes:number[], permis:Set<number>, noms:Map<string,{nom:string,dit:string}>}>} noms : C1 → la personne, pour relire la réponse */
export async function preparerAveugle(a, v, dossier, plus = [], enCause = []) {
  const { question, candidats: l = [], actes } = poser(a, v, enCause), fournis = [...new Set([...actes.slice(0, D_EMBLEE), ...plus])], autour = [...new Set([...actes, ...actesCitant(a, [...idsDe(v.cle), ...l, ...(v.individu_id ? [v.individu_id] : [])])])].filter((n) => !fournis.includes(n));
  const envoi = { question, ...(v.acte_id && String(v.cle).endsWith('/personne') && { candidats: l.map((id, k) => ({ repere: `C${k + 1}`, ...decrire(a, id, v.acte_id) })) }), pieces: await pieces(a, fournis, dossier), autres_actes_disponibles: autour.map((n) => ({ acte: n, type: mot(lireActe(a, n)?.type) })) };
  return { envoi, actes: fournis, permis: new Set(autour), noms: new Map(l.map((id, k) => { const nom = nommer(a, id); return [`C${k + 1}`, { nom, dit: l.some((y) => y !== id && nommer(a, y) === nom) ? distinguer(a, id) : nom }]; })) };
}

/** Tout ce que l'utilisateur ou Claude ont écrit sur cette donnée. Rien n'en doit paraître à l'aveugle. */
export function dires(a, v) {
  if (v.acte_id) return informations(a, v.acte_id).commentaires.filter((f) => !f.cle || f.cle === v.cle).flatMap((f) => f.messages.filter((m) => m.transmis).map((m) => ({ auteur: m.auteur, texte: m.texte, le: m.le })));
  return (arbitragesDe(a, v.individu_id)[v.cle]?.fil ?? []).filter((e) => e.texte).reverse().map((e) => ({ auteur: e.auteur, texte: e.texte, nature: e.nature, le: e.le }));
}
/** @type {import('../../../commun/regles.js').Regle[]} Dernier regard du programme avant l'envoi. Les pièces n'y sont pas : un commentaire peut les citer. */
export const REGLES = [
  { id: 'D1', libelle: 'Le dossier aveugle contient un commentaire ou un avis déjà donné', gravite: 'bloquante', controler: ({ envoi, dits }) => { const { pieces: _, ...reste } = envoi, t = plat(JSON.stringify(reste)); return dits.map((d) => plat(d)).filter((d) => d.length > 11 && t.includes(d)).map((d) => ({ dit: d })); } },
  { id: 'D2', libelle: 'Le dossier aveugle porte un champ qui n’y a pas sa place', gravite: 'bloquante', controler: ({ envoi }) => { const PERMIS = new Set(['question', 'candidats', 'repere', 'nom', 'sexe', 'connu_par_ailleurs', 'seule_source', 'pieces', 'acte', 'type', 'langue', 'ou', 'transcription', 'traduction', 'images', 'autres_actes_disponibles', 'plus_d_acte_possible']), l = []; JSON.stringify(envoi, (c, x) => { if (c && !/^\d+$/.test(c) && !PERMIS.has(c)) l.push({ champ: c }); return x; }); return l; } },
];

/** Ce que la décision touche directement, lu par le programme. */
export function consequencesDe(a, v) {
  const ids = new Set([...idsDe(v.cle), ...idsDe(v.valeur), ...(v.individu_id ? [v.individu_id] : [])]), l = [];
  for (const id of ids) {
    let f; try { f = ficheDe(a, id); } catch { continue; } const nom = nomComplet(f.individu), decide = v.acte_id;
    if (!decide) { l.push(`Fiche de ${nom}`); continue; }
    const siens = [...f.faits.map((y) => [mot(y.type), y]), ...f.unions.flatMap((u) => [[`couple avec ${u.conjoint ? nommer(a, u.conjoint) : 'inconnu'}`, u], ...u.faits.map((y) => [mot(y.type), y])]), ...f.filiations.map((y) => [y.enfant === id ? `enfant de ${nommer(a, y.parent)}` : `parent de ${nommer(a, y.enfant)}`, y])].filter(([, y]) => y.sources.some((s) => s.acte === decide));
    l.push(siens.length ? `Fiche de ${nom}, d’après cet acte : ${siens.map(([t, y]) => `${t}${y.date ? ` ${afficherDate(y.date)}` : ''}${y.sources.filter((s) => s.acte).length < 2 ? ' (seul acte)' : ''}`).join(' ; ')}` : `Fiche de ${nom}`);
  }
  return l;
}
