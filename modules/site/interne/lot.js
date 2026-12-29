// Un lot = tout ce qu'il faut pour écrire un site, en mémoire. La fusion en produit aussi : le site ne sait pas d'où il vient.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lireActe, compter } from '../../memoire/contrat.js';
import { lireIndividus, dossier, aRevoir, lignee, etatDonnee, confianceActe, etatsActes, refusees } from '../../validation/contrat.js';
export { vies } from '../../validation/contrat.js';
import { lecture } from '../../../commun/base.js';
import { plat } from '../../../commun/noms.js';

const lireJson = (f, defaut) => existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : defaut;

/**
 * @typedef {{nom:string, individus:object[], unions:object[], filiations:object[], actes:Map<string,object>,
 *   dossiers:Map<string,object>, recits:Map<string,string>, lieux:object, comptes:object, alias:object, fratrie?:Set<string>}} Lot
 * Les images des actes y sont des chemins absolus.
 * @returns {Lot} tous statuts confondus, hors rejetés
 */
export const lireLot = (a) => lecture(a, () => lire(a));
function lire(a) {
  const donnees = lireIndividus(a, ['valide', 'a_valider', 'en_cours']);
  const actes = new Map(), dossiers = new Map(), recits = new Map(), remarques = new Set(aRevoir(a).map((x) => x.id)), refus = refusees(a);
  const retenir = (id) => {
    if (id == null || actes.has(String(id))) return;
    const x = lireActe(a, id); if (!x) return;
    const chemin = (r) => r && join(a.dossier, r);
    actes.set(String(id), { ...x, id: String(id), vues: x.vues.map((v) => ({ ...v, image: chemin(v.image), recadrage: chemin(v.recadrage), signatures: v.signatures.map((s) => ({ ...s, image: chemin(s.image) })) })) });
  };
  const sourcer = (l) => { for (const x of l) for (const s of x.sources) if (s.acte) { retenir(s.acte); s.acte = String(s.acte); } };
  for (const i of donnees.individus) {
    sourcer(i.faits); for (const l of Object.values(i.identite ?? {})) for (const s of l) s.acte = String(s.acte); if (remarques.has(i.id)) i.aRevoir = true;
    const d = dossier(a, i.id);
    // Un nom proposé pour une personne encore sans nom : mieux vaut le lire que « nom inconnu ».
    for (const f of d.faits) if (f.type === 'IDENTITE') { const [c, v] = f.valeur.split(/=(.*)/s); if (['nom', 'prenoms', 'sexe'].includes(c)) i[c] ??= v; }
    i.mentions = d.mentions.filter((m) => m.mention && !refus.has(`${m.mention.acte_id}|${i.id}`)).map((m) => ({ id: m.mention_id, acte: String(m.mention.acte_id), role: m.mention.role, confiance: m.confiance, statut: m.statut, neSigne: /ne sa\S+ (pas |plus )?(ni écrire ni |écrire ni )?signer|n’a (pas )?su signer/i.test(m.mention.note ?? '') }));
    for (const m of i.mentions) retenir(+m.acte);
    if (d.dossier) dossiers.set(i.id, Object.fromEntries(['avis', 'preuves', 'doutes', 'contradictions', 'homonymes', 'leve'].map((c) => [c, d.dossier[c]])));
    const r = join(a.dossier, 'recits', `${i.id}.md`);
    if (existsSync(r)) recits.set(i.id, readFileSync(r, 'utf8'));
  }
  sourcer(donnees.unions); for (const u of donnees.unions) sourcer(u.faits);
  sourcer(donnees.filiations);
  // Posé ici, avant tout filtre : un acte retiré d'une publication ne doit pas passer pour une absence d'acte.
  const prouves = new Set(), acte = (x) => x.sources.some((s) => s.acte), noter = (x, ...ids) => { if (acte(x)) for (const id of ids) prouves.add(id); };
  for (const i of donnees.individus) for (const x of i.faits) noter(x, i.id);
  for (const u of donnees.unions) for (const x of [u, ...u.faits]) noter(x, u.a, u.b);
  for (const f of donnees.filiations) noter(f, f.enfant, f.parent);
  for (const i of donnees.individus) i.avecActe = prouves.has(i.id);
  // Avant tout filtre aussi : une image non publiée n'est pas une image absente.
  const cites = Map.groupBy(donnees.individus.flatMap((i) => i.mentions), (m) => m.acte), juges = etatsActes(a);
  for (const [id, x] of actes) Object.assign(x, { valide: !!juges.get(+id)?.valide, pour: juges.get(+id)?.pour ?? [], confiance: confianceActe(x, (cites.get(id) ?? []).map((m) => m.confiance)) });
  const lieux = Object.fromEntries(Object.entries(lireJson(join(a.dossier, 'lieux.json'), {})).map(([k, v]) => [plat(k), v]));
  return { nom: a.nom, ...donnees, actes, dossiers, recits, lieux, comptes: compter(a), alias: {}, fratrie: lignee(a).fratrie };
}

/** État affiché. « en_cours » : candidat avec au moins un acte ; « sans_acte » : candidat connu par un récit ou un arbre ; « a_revoir » : remarque de l’utilisateur. */
export const etat = (i) => i.statut !== 'en_cours' ? i.statut : i.aRevoir ? 'a_revoir' : i.avecActe ? 'en_cours' : 'sans_acte';

/** Solidité d'une donnée, pour la roue et les chiffres : 3 prouvée, 2 candidate, 1 à prouver, 0 contestée. */
export const solidite = (x) => ({ prouve: 3, candidat: 2, a_prouver: 1, conteste: 0 })[etatDonnee(x.sources)];

/** Le même lot sans certaines personnes, d'ordinaire les frères et sœurs des ascendants. Un acte qui ne cite qu'elles part aussi. */
export function sansFratrie(lot, caches = lot.fratrie) {
  if (!caches?.size) return lot;
  const garde = (id) => !id || !caches.has(id), l = { ...lot, individus: lot.individus.filter((i) => garde(i.id)), unions: lot.unions.filter((u) => garde(u.a) && garde(u.b)), filiations: lot.filiations.filter((f) => garde(f.enfant) && garde(f.parent)) };
  const cites = new Set([...l.individus.flatMap((i) => [...i.faits, ...Object.values(i.identite ?? {}).map((sources) => ({ sources }))]), ...l.unions, ...l.unions.flatMap((u) => u.faits), ...l.filiations].flatMap((x) => x.sources.map((s) => String(s.acte))).concat(l.individus.flatMap((i) => (i.mentions ?? []).map((m) => m.acte))));
  return { ...l, actes: new Map([...lot.actes].filter(([id]) => cites.has(id))) };
}

/** Le même lot, réduit aux individus et aux éléments validés. */
export function valides(lot) {
  const ok = (x) => x.statut === 'valide', ids = new Set(lot.individus.filter(ok).map((i) => i.id));
  return {
    ...lot,
    individus: lot.individus.filter(ok).map((i) => ({ ...i, faits: i.faits.filter(ok) })),
    unions: lot.unions.filter((u) => ok(u) && (ids.has(u.a) || ids.has(u.b))).map((u) => ({ ...u, a: ids.has(u.a) ? u.a : null, b: ids.has(u.b) ? u.b : null, faits: u.faits.filter(ok) })),
    filiations: lot.filiations.filter((f) => ok(f) && ids.has(f.enfant) && ids.has(f.parent)),
  };
}

/** Paquet où ranger un individu ou un acte : peu de fichiers, chacun petit. */
export const bloc = (id) => createHash('sha256').update(String(id)).digest('hex').slice(0, 2);
