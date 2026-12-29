// Signatures à juger et images manquantes. Rien ici n'entre dans la version d'une fiche : aucune décision n'en est périmée.
import { createHash } from 'node:crypto';
import { plat, phonetique, nomsDe } from '../../../commun/noms.js';
import { dossierDepot, lecture } from '../../../commun/base.js';
import { existsSync, readFileSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { vuesAvecImage, retirerImage, sauvegarder, manqueLieu, localiser, lireActe, lireSignature, lireSignatures, lireMention, statuerSignature } from '../../memoire/contrat.js';
import { afficherDate } from '../../../commun/dates.js';
import { actesDe, dossier, individu, porteurDe } from './donnees.js';
import { ecrireFicheIndividu, ecrireFicheActe, nomComplet, sansImage } from './fiches.js';

const refus = (code, texte) => Object.assign(new Error(texte), { code });
/** Ce que l’utilisateur voit d'une signature : si cela change, sa décision ne s'applique pas. */
export const versionSignature = (s) => createHash('sha256').update(JSON.stringify([s.image, s.lu, s.role, s.mention_id, s.confiance, s.raison].map((x) => x ?? null))).digest('hex').slice(0, 12);

function decrire(a, s) {
  const x = lireActe(a, s.acte_id), m = s.mention_id && lireMention(a, s.mention_id), id = m && porteurDe(a, m.id);
  return { ...s, version: versionSignature(s), acte: { id: x.id, type: x.type, date: afficherDate(x.date) }, signataire: m ? [m.prenoms, m.nom].filter(Boolean).join(' ') : null, individu: id ? { id, nom: nomComplet(individu(a, id)) } : null };
}
/** Signatures encore douteuses et non décidées ; tout : avec les prouvées et les écartées. */
export const signatures = (a, { tout = false } = {}) => lecture(a, () => lireSignatures(a).filter((s) => tout || (s.statut === 'propose' && s.confiance !== 'prouve')).map((s) => decrire(a, s)));

/** Décision de l’utilisateur, prise dans le site. « propose » annule la précédente. */
export function deciderSignature(a, id, { decision, version }) {
  if (!['valide', 'ecarte', 'propose'].includes(decision)) throw refus('invalide', `Décision inconnue : ${decision}`);
  let s; try { s = lireSignature(a, id); } catch (e) { throw refus('invalide', e.message); }
  if (version !== versionSignature(s)) throw refus('perimee', 'Cette signature a changé depuis l\'affichage. Rien n\'a été appliqué : recharge la page.');
  statuerSignature(a, id, decision);
  const r = decrire(a, lireSignature(a, id));
  if (r.individu) ecrireFicheIndividu(a, r.individu.id); ecrireFicheActe(a, s.acte_id);
  return r;
}

/** Actes utilisés par une personne et sans aucune image conservée. */
export function actesSansImage(a) {
  const m = new Map();
  for (const { id } of a.db.prepare("SELECT id FROM individus WHERE statut<>'rejete' ORDER BY cree,rowid").all()) { const d = dossier(a, id); for (const n of actesDe(d)) m.set(n, [...(m.get(n) ?? []), nomComplet(d.individu)]); }
  return [...m].sort(([x], [y]) => x - y).map(([n, personnes]) => ({ acte: lireActe(a, n), personnes })).filter(({ acte }) => sansImage(acte));
}

/** Actes qui portent une personne de l'arbre, candidats compris : cités comme preuve, rattachés, ou commentés par l’utilisateur. */
const actesDeFamille = (a) => new Set([...a.db.prepare("SELECT id FROM individus WHERE statut<>'rejete'").all().flatMap(({ id }) => actesDe(dossier(a, id))), ...a.db.prepare('SELECT acte_id FROM commentaires UNION SELECT acte_id FROM verifications').all().map((x) => x.acte_id)]);

/** Charpente d'un nom : Verdagh, Vertach, Vertdach et Verdag se valent, Ravelaere et Rabelaere aussi. Large exprès : au pire, une page attend qu'on la regarde. */
const charpente = (n) => { const c = plat(n).replace(/[^a-z]/g, '').replace(/ph/g, 'f').replace(/[gckq]h?/g, 'k').replace(/d/g, 't').replace(/v/g, 'b').replace(/(.)\1+/g, '$1').replace(/[aeiouyh]/g, ''); return c.length >= 4 ? c : null; };

/**
 * Où en est chaque image gardée. Avec une personne de l'arbre, elle reste, et tous ses actes doivent être transcrits.
 * Sans personne, elle part, une fois tout ce qu'elle porte écrit et localisé.
 * @returns {{vue:object, famille:boolean, manque:string[], noms:string[]}[]} noms : patronymes de l'arbre lus sur la page, lien à revérifier
 */
export function etatImages(a) {
  const famille = actesDeFamille(a), sons = new Map(a.db.prepare("SELECT id FROM individus WHERE statut<>'rejete'").all().flatMap(({ id }) => nomsDe(individu(a, id))).flatMap((n) => [[phonetique(n), n], ...(charpente(n) ? [[charpente(n), n]] : [])])), connu = (n) => sons.get(phonetique(n)) ?? sons.get(charpente(n));
  return vuesAvecImage(a).map((vue) => {
    const actes = vue.actes.map((n) => lireActe(a, n)), lien = actes.some((x) => famille.has(x.id)), manque = [];
    if (vue.releve !== 'complet') manque.push('tous les actes de la page');
    if (!actes.length) manque.push(...(vue.note ? [] : ['transcription']), ...manqueLieu({ ...vue, zone: true }));
    for (const x of actes) {
      if (!x.texte?.trim() && !x.sans_transcription) manque.push(`texte de A${x.id}`); else if (x.lecture !== 'complete' && !x.sans_transcription) manque.push(`A${x.id} lu en partie`);
      const l = manqueLieu(x.vues.find((v) => v.id === vue.id)); if (l.length && !(lien && x.sans_localisation)) manque.push(`${l.join(', ')} de A${x.id}`);
    }
    return { vue, famille: lien, manque, noms: lien ? [] : [...new Set(actes.flatMap((x) => x.mentions).map((m) => connu(m.nom)).filter(Boolean))].sort() };
  });
}

/** Double d'une image dans le premier niveau du dépôt de cet arbre. depot/recherches appartient à l’utilisateur : jamais regardé. */
function doubles(images, depot) {
  if (!existsSync(depot)) return new Map();
  const parEmpreinte = new Map(images.map((v) => [v.image.split('/').pop().split('.')[0], v.id])), r = new Map();
  for (const f of readdirSync(depot, { withFileTypes: true })) if (f.isFile() && /\.(jpe?g|png|tiff?|webp|gif|pdf)$/i.test(f.name)) { const c = join(depot, f.name), v = parEmpreinte.get(createHash('sha256').update(readFileSync(c)).digest('hex')); if (v) r.set(v, c); }
  return r;
}
/**
 * Images sans personne de l'arbre, entièrement transcrites et localisées. Sans « confirmer », liste seulement.
 * Une page où se lit un patronyme de l'arbre n'est effacée que si son numéro est donné : le lien est à revérifier d'abord.
 * @param {{vues?:number[], confirmer?:boolean, depot?:string, archives?:string}} o
 */
export async function purgerImages(a, { vues = [], confirmer = false, depot = dossierDepot(a), archives } = {}) {
  const etats = etatImages(a), ids = new Set(vues);
  for (const n of ids) { const e = etats.find((x) => x.vue.id === n), non = !e ? 'sans image' : e.famille ? 'une personne de l\'arbre y figure' : e.manque.length ? `il manque ${e.manque.join(', ')}` : null; if (non) throw new Error(`Vue ${n} : ${non}`); }
  const pretes = etats.filter((e) => !e.famille && !e.manque.length && (ids.size ? ids.has(e.vue.id) : !e.noms.length)), copies = doubles(pretes.map((e) => e.vue), depot);
  const r = { images: pretes.map((e) => ({ id: e.vue.id, lieu: localiser(e.vue), noms: e.noms, double: copies.get(e.vue.id) ?? null })), octets: 0, archive: null };
  if (!confirmer) { for (const e of pretes) r.octets += statSync(join(a.dossier, e.vue.image)).size + (copies.has(e.vue.id) ? statSync(copies.get(e.vue.id)).size : 0); return r; }
  if (!pretes.length) return r;
  r.archive = (await sauvegarder(a, archives)).archive;
  r.octets += retirerImage(a, pretes.map((e) => e.vue.id));
  for (const e of pretes) { const d = copies.get(e.vue.id); if (d) { r.octets += statSync(d).size; unlinkSync(d); } }
  return r;
}
