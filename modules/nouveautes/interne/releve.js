// Ce que porte chaque personne, en éléments à clé stable : réécrire la même donnée ne change pas sa clé, la corriger en fait une nouvelle.
import { createHash } from 'node:crypto';
import { lecture } from '../../../commun/base.js';
import { plat } from '../../../commun/noms.js';
import { lister as actions } from '../../actions/contrat.js';
import { lister as indices } from '../../indices/contrat.js';
import { lireActe } from '../../memoire/contrat.js';
import { dossier, lireIndividus, motsDeClaude, nomComplet, sujets } from '../../validation/contrat.js';

const TOUS = ['valide', 'a_valider', 'en_cours'], ID = /[0-9a-f]{8}-[0-9a-f-]{27}/g, ACCENTS = { metier: 'métier', deces: 'décès', bapteme: 'baptême', residence: 'résidence', sepulture: 'sépulture' }, mots = (t) => t.toLowerCase().split('_').map((m) => ACCENTS[m] ?? m).join(' '), court = (...t) => createHash('sha1').update(JSON.stringify(t)).digest('hex').slice(0, 12);

/**
 * Ce que Claude a apporté à chacun. Ni les statuts ni les gestes de l’utilisateur n'y entrent : valider ou contester ne change rien ici.
 * @param {object[]} propositions actes que Claude propose de ne plus chercher (avancement)
 * @returns {Map<string, Map<string, {texte:string, actes:number[]}>>} individu → clé → élément
 */
export const relever = (a, propositions = []) => lecture(a, () => {
  const { individus, unions, filiations } = lireIndividus(a, TOUS), r = new Map(individus.map((i) => [i.id, new Map()])), noms = new Map(individus.map((i) => [i.id, nomComplet(i)])), actes = new Map(), parMention = new Map();
  const poser = (id, cle, texte, l = []) => { const m = r.get(id); if (m && !m.has(cle)) m.set(cle, { texte, actes: l }); }, preuves = (x) => x.sources.filter((s) => s.acte).map((s) => +s.acte);
  const fait = (id, avant, f) => poser(id, `${avant}fait/${f.type}|${f.date ?? ''}|${plat(f.lieu)}|${plat(f.valeur)}`, [mots(f.type), f.valeur, f.date, f.lieu].filter(Boolean).join(', '), preuves(f));
  const acte = (n) => { if (!actes.has(String(n))) actes.set(String(n), { ...lireActe(a, n), id: String(n) }); return actes.get(String(n)); };
  for (const i of individus) {
    const d = dossier(a, i.id); i.mentions = d.mentions.filter((m) => m.mention).map((m) => ({ acte: String(m.mention.acte_id), role: m.mention.role }));
    for (const m of d.mentions) if (m.mention) { parMention.set(m.mention.id, i.id); const n = m.mention.acte_id; poser(i.id, `acte/${n}`, `acte A${n} (${mots(acte(n).type)})`, [n]); }
    for (const f of i.faits) fait(i.id, '', f);
    const { avis, doutes, contradictions } = d.dossier ?? {}; if (avis || doutes || contradictions) poser(i.id, `avis/${court(avis, doutes, contradictions)}`, 'avis de Claude sur la fiche');
  }
  for (const f of filiations) { poser(f.enfant, `lien/${f.role}/${f.nature}/${f.parent}`, `${f.role === 'pere' ? 'père' : 'mère'} : ${noms.get(f.parent)}`, preuves(f)); poser(f.parent, `lien/enfant/${f.nature}/${f.enfant}`, `enfant : ${noms.get(f.enfant)}`, preuves(f)); }
  for (const u of unions) for (const [x, y] of [[u.a, u.b], [u.b, u.a]]) if (x) { if (y) poser(x, `lien/conjoint/${y}`, `conjoint : ${noms.get(y)}`, preuves(u)); for (const f of u.faits) fait(x, `${y ?? ''}/`, f); }

  // Une réponse concerne la personne de la donnée commentée ; à défaut, celles à qui est l'acte ; à défaut, toutes celles qu'il cite.
  for (const x of [...individus.flatMap((i) => i.faits), ...unions.flatMap((u) => u.faits), ...filiations]) for (const s of x.sources) if (s.acte) { s.acte = String(s.acte); acte(s.acte); }
  const siens = sujets({ individus, unions, filiations, actes }), cites = (n) => individus.filter((i) => r.get(i.id).has(`acte/${n}`)).map((i) => i.id), concernes = (n) => siens.get(String(n))?.length ? siens.get(String(n)) : cites(n);
  for (const m of motsDeClaude(a)) { const nommes = [...(m.cle ?? '').matchAll(ID)].map(([x]) => x), mention = parMention.get(+(m.cle?.match(/^mention\/(\d+)\//)?.[1] ?? 0)); for (const id of nommes.length ? nommes : mention ? [mention] : concernes(m.acte)) poser(id, `mot/${m.id}`, `mot de Claude sur l’acte A${m.acte}`, [m.acte]); }
  for (const x of actions(a)) if (x.etat === 'close' && x.issue) for (const id of new Set(x.actes.flatMap((y) => concernes(y.id)))) poser(id, `action/${x.id}`, `suite donnée à « ${x.titre} »`);
  for (const x of indices(a)) if (x.issue) poser(x.individu, `indice/${x.id}/${court(x.issue, x.suite)}`, 'suite donnée à un indice', x.actes);
  for (const x of propositions) if (x.auteur === 'Claude') poser(x.individu, `introuvable/${x.id}`, `${x.carre} : acte peut-être introuvable, à confirmer`);
  return r;
});
