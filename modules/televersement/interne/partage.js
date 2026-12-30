// Un acte de mariage est celui des deux époux : il se montre chez les deux, et passe dans l'autre arbre s'ils y ont tous deux leur fiche.
// Seul l'acte passe, jamais une personne : les arbres ne se mélangent pas.
import { dirname, join } from 'node:path';
import { listerArbres, ouvrirArbre } from '../../../commun/base.js';
import { lireDate } from '../../../commun/dates.js';
import { geste } from '../../audit/contrat.js';
import { donneesLues, enregistrer } from '../../lecture/contrat.js';
import { enregistrerRegistre, enregistrerReperes, enregistrerVue, lireActe, lireReperes, manqueLieu, vuesAvecImage } from '../../memoire/contrat.js';
import { completer, dossier, ecrireFicheIndividu, genre, lignee, lireIndividus } from '../../validation/contrat.js';

const TOUS = ['valide', 'a_valider', 'en_cours'], jour = (t) => t ? lireDate(t)?.min : null;
const pleins = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== ''));
export const estMariage = (type) => /^mariage/.test(genre(type ?? '')) && !/^table_/.test(type);

/** Ouvre tour à tour les autres arbres du même dossier. */
async function chezLesAutres(a, faire) {
  const parent = dirname(a.dossier), l = [];
  for (const nom of listerArbres(parent)) if (nom !== a.nom) { const b = ouvrirArbre(nom, parent); try { l.push(await faire(b)); } finally { b.db.close(); } }
  return l.filter((x) => x != null);
}
/** Racines des autres arbres : leurs parents, frères et sœurs ne s'écrivent que chez eux. @returns {Promise<Map<string,string>>} individu → arbre */
export const racinesAilleurs = async (a) => { const { racine } = lignee(a); return new Map((await chezLesAutres(a, (b) => [lignee(b).racine, b.nom])).filter(([r]) => r && r !== racine)); };

/** L'union dont cet acte est le mariage. Un remariage peut citer l'union d'avant : la date les départage. */
function unionDe(a, x) {
  const cite = (y) => y.sources.some((s) => +s.acte === x.id), l = lireIndividus(a, TOUS).unions.filter((u) => u.a && u.b && [u, ...u.faits].some(cite));
  return l.find((u) => u.faits.some((f) => f.type === 'MARIAGE' && cite(f) && f.date && jour(f.date) === jour(x.date))) ?? (l.length === 1 && !l[0].faits.some((f) => f.type === 'MARIAGE' && f.date) ? l[0] : null);
}
/** Les deux époux d'un acte de mariage, s'ils sont connus. @returns {string[]} */
export function epouxDe(a, acte) { const x = lireActe(a, acte), u = x && estMariage(x.type) && unionDe(a, x); return u ? [u.a, u.b] : []; }

/** Les pages de l'acte, copiées dans l'arbre b. @returns {Promise<Map<number,number>>} vue d'ici → vue de là-bas */
async function copierPages(a, b, x, y) {
  const pages = x.vues.filter((v) => v.image), vides = y?.vues.length === pages.length ? y.vues : [], connues = vuesAvecImage(a), vues = new Map();
  // Les autres actes d'une page de registre ne passent pas : là-bas, elle n'est lue qu'en partie.
  const releve = (v) => { const c = connues.find((z) => z.id === v.id); return c?.releve === 'complet' && c.actes.length === 1 ? 'complet' : 'partiel'; };
  for (const [i, v] of pages.entries()) {
    const registre = v.cote && v.commune ? enregistrerRegistre(b, { ...pleins({ site: v.site, depot: v.depot, cote: v.cote, commune: v.commune, type: v.registre, debut: v.debut, fin: v.fin, url: v.registre_url, pays: v.pays, region: v.region, departement: v.departement }), si_doute: 'autre' }) : null;
    const o = { ...pleins({ url: v.url, reference: v.reference, reserve: v.reserve }), releve: releve(v), fichier: join(a.dossier, v.image), completer: true };
    vues.set(v.id, (await enregistrerVue(b, vides[i] ? { id: vides[i].id, ...o } : { ...o, ...(registre && { registre, numero: v.numero }) })).id);
  }
  return vues;
}
const zonesDe = (x, vues) => Object.fromEntries(x.vues.filter((v) => vues.has(v.id) && v.zone).map((v) => [vues.get(v.id), v.zone]));

/**
 * Porte un acte de mariage dans les autres arbres où les deux époux ont leur fiche. Déjà là-bas : il n'y reçoit que l'image qui lui manque.
 * @returns {Promise<{arbre:string, acte:number, nouveau:boolean}[]>} ce qui a changé
 */
export async function partager(a, acte) {
  const x = lireActe(a, acte), u = x && estMariage(x.type) ? unionDe(a, x) : null; if (!u) return [];
  return chezLesAutres(a, async (b) => {
    const la = lireIndividus(b, TOUS), chez = (id) => la.individus.some((i) => i.id === id); if (!chez(u.a) || !chez(u.b)) return null;
    const leur = la.unions.find((v) => [v.a, v.b].includes(u.a) && [v.a, v.b].includes(u.b)), cites = new Set((leur ? [leur, ...leur.faits] : []).flatMap((y) => y.sources.map((s) => +s.acte)).filter(Boolean));
    const y = [...cites].map((n) => lireActe(b, n)).find((z) => z.type === x.type && jour(z.date) === jour(x.date)) ?? null;
    if (y && (y.vues.some((v) => v.image) || !x.vues.some((v) => v.image))) return null;
    const vues = await copierPages(a, b, x, y), zones = zonesDe(x, vues), ids = [...vues.values()];
    if (y) enregistrer(b, { id: y.id, vues: ids, zones });
    const n = y?.id ?? geste(b, () => {
      const manque = !ids.length || x.vues.some((v) => manqueLieu({ ...v, zone: [0, 0, 1, 1] }).length), porteurs = new Map([u.a, u.b].map((id) => [id, dossier(a, id).mentions.find((m) => m.mention?.acte_id === acte)]));
      const rang = (id) => x.mentions.findIndex((m) => m.id === id), lues = donneesLues(a, x).filter((d) => (d.id || d.lien) && rang(d.mention) >= 0).map((d) => pleins({ de: rang(d.mention), nature: d.nature, ...(d.lien ? { vers: rang(d.vers) } : { statut: d.statut, date: d.date, lieu: d.lieu, valeur: d.valeur, passage: d.passage, motif: d.motif }) }));
      const r = enregistrer(b, { donnees: lues, ...pleins(Object.fromEntries(['type', 'date', 'lieu', 'texte', 'lecture', 'doutes', 'seconde_lecture', 'reference', 'url', 'reserve', 'langue', 'traduction', 'traduit_par', 'sans_transcription'].map((c) => [c, x[c]]))), vues: ids, zones, mentions: x.mentions.map(({ id: _, ...m }) => pleins(m)), ...((x.sans_localisation || manque) && { sans_localisation: x.sans_localisation ?? 'Provenance non précisée' }) }, { tolerer: true });
      const f = u.faits.find((z) => z.type === 'MARIAGE' && jour(z.date) === jour(x.date)), sources = [r.id], { confiance } = u;
      for (const id of [u.a, u.b]) { const p = porteurs.get(id), rang = x.mentions.findIndex((m) => m.id === p?.mention.id); if (rang >= 0) completer(b, { id, mentions: [{ id: r.mentions[rang], confiance: p.confiance, ...(p.note && { note: p.note }) }] }); }
      completer(b, { id: u.a, unions: [{ conjoint: u.b, confiance, sources, faits: [{ ...pleins({ type: 'MARIAGE', date: f?.date ?? x.date, lieu: f?.lieu ?? x.lieu }), confiance: f?.confiance ?? confiance, sources }] }] });
      return r.id;
    });
    const { blocs } = lireReperes(a, acte); if (blocs.length && lireActe(b, n).texte === x.texte && !lireReperes(b, n).blocs.length) enregistrerReperes(b, { acte: n, blocs: blocs.map((z) => z.vue ? { ...z, vue: vues.get(z.vue) } : z) });
    if (!y) for (const id of [u.a, u.b]) ecrireFicheIndividu(b, id);
    return { arbre: b.nom, acte: n, nouveau: !y };
  });
}
