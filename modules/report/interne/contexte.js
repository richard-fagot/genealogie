// Rapproche ce que disent les actes et ce que portent les fiches. Lecture seule, aucune décision.
import './schema.js';
import { lecture } from '../../../commun/base.js';
import { lireDate } from '../../../commun/dates.js';
import { plat } from '../../../commun/noms.js';
import { chercheur, datesDe, lisible } from '../../../commun/passages.js';
import { donneesLues } from '../../lecture/contrat.js';
import { lireActe } from '../../memoire/contrat.js';
import { dossier, etatDonnee, lireIndividus, refusees } from '../../validation/contrat.js';

/** Ce que la fiche montre : rien d'autre ne peut y manquer. Le reste (âge, domicile, parrain, conjoint…) est gardé avec l'acte. */
const AFFICHEES = ['NAISSANCE', 'BAPTEME', 'DECES', 'INHUMATION', 'MARIAGE', 'METIER', 'PERE', 'MERE'];
export const EVENEMENTS = ['NAISSANCE', 'BAPTEME', 'DECES', 'INHUMATION'], PARENTS = { PERE: 'pere', MERE: 'mere' };
/** Une date au jour près, en nombre ; null si elle est approchée. */
export const jourDe = (date) => { try { const d = lireDate(date); return d && d.type === 'simple' && d.min === d.max ? d.min : null; } catch { return null; } };
const datees = (texte) => datesDe(texte).map((d) => ({ date: d.date, jour: jourDe(d.date), passage: texte.slice(d.debut, d.fin), debut: d.debut })).filter((d) => d.jour !== null);
const PRINCIPAL = { naissance: 'NAISSANCE', bapteme: 'BAPTEME', deces: 'DECES', sepulture: 'INHUMATION' }, MOIS = /^(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)/;
/** Le passage qui écrit ce jour, année comprise ou non ; rien si seul le mois s'y trouve. */
export const jourEcrit = (x, date) => { for (const texte of [x.texte, x.traduction]) { const p = texte && chercheur(texte).date(date)[0], t = p && texte.slice(...p); if (t && !MOIS.test(plat(t))) return t; } return null; };
/** La date affichée sur la page de l'acte n'est pas celle qu'il écrit. Seulement quand c'est sûr : son propre événement, sa propre personne, sa date retrouvée dans le texte, et pas de « né hier ». */
function contredite(x, m, f) {
  if (PRINCIPAL[x.type] !== f.type || !/^(enfant|baptise|defunt)/.test(plat(m.role)) || jourDe(f.date) === null || jourDe(x.date) === null || jourDe(f.date) === jourDe(x.date)) return null;
  return /\b(hier|veille)\b/.test(plat(lisible(x))) || jourEcrit(x, f.date) ? null : jourEcrit(x, x.date);
}
const cle = (...l) => l.map((x) => x ?? '').join('|');

/**
 * @param {{acte?:number, individu?:string}} portee un acte, une personne et ses actes, ou tout l'arbre
 * @returns donnees : chaque donnée lue, avec son sort : reprise, ecartee, conservee, sans_attribution, a_reprendre, orpheline
 */
export const contexte = (a, { acte, individu } = {}) => lecture(a, () => {
  const { individus, unions, filiations } = lireIndividus(a, ['valide', 'a_valider', 'en_cours']), index = new Map(individus.map((i) => [i.id, i])), refus = refusees(a), porteurs = new Map(), par = new Map();
  for (const i of individus) i.mentions = dossier(a, i.id).mentions.filter((m) => m.mention).map((m) => ({ id: m.mention_id, acte: m.mention.acte_id, confiance: m.confiance }));
  for (const i of individus) for (const m of i.mentions) if (!refus.has(`${m.acte}|${i.id}`)) { porteurs.set(m.id, { individu: i.id, confiance: m.confiance }); if (!par.has(m.acte)) par.set(m.acte, []); par.get(m.acte).push(i.id); }
  const ecarts = a.db.prepare('SELECT * FROM donnees_ecartees ORDER BY id').all().map((x) => ({ ...x })), vus = new Map(ecarts.map((e) => [cle(e.acte_id, e.individu_id, e.nature, e.valeur), e])), ecartee = (...l) => vus.has(cle(...l));
  const cite = (x, n) => x.sources.some((s) => s.acte === n), numeros = acte ? [acte] : individu ? [...new Set(index.get(individu)?.mentions.map((m) => m.acte) ?? [])] : [...new Set([...par.keys(), ...a.db.prepare('SELECT acte_id n FROM donnees_ecartees').all().map((x) => x.n)])];
  const donnees = [], contredites = [], actes = new Map(), textes = new Map(), connues = new Map();
  for (const n of numeros) {
    const x = lireActe(a, n); if (!x) continue; actes.set(n, x); textes.set(n, datees(lisible(x))); const deja = []; connues.set(n, deja); const la = new Set(x.mentions.map((m) => m.id));
    for (const m of x.mentions) {
      const p = porteurs.get(m.id); if (!p) continue; const noter = (nature) => deja.push({ mention: m.id, nature, statut: 'lue' });
      for (const f of index.get(p.individu).faits) if (cite(f, n)) { noter(f.type); const passage = contredite(x, m, f); if (passage && !ecartee(n, p.individu, f.type, f.date)) contredites.push({ acte: n, mention: m.id, individu: p.individu, confiance: p.confiance, nature: f.type, date: f.date, dates: [{ date: x.date, passage }], lieu: x.lieu ?? undefined }); }
      for (const f of filiations) if (f.enfant === p.individu && cite(f, n)) noter(f.role === 'pere' ? 'PERE' : 'MERE');
      for (const u of unions) if ([u.a, u.b].includes(p.individu)) for (const f of u.faits) if (cite(f, n)) noter(f.type);
    }
    for (const d of donneesLues(a, x)) {
      const p = porteurs.get(d.mention), y = { acte: n, mention: d.mention, nature: d.nature, date: d.date ?? undefined, lieu: d.lieu ?? undefined, valeur: d.valeur ?? undefined, passage: d.passage ?? undefined, ...(p && { individu: p.individu, confiance: p.confiance }) };
      const parent = d.parent && porteurs.get(d.parent); if (parent) { y.vers = parent.individu; const sexe = index.get(parent.individu).sexe; if (sexe) y.nature = sexe === 'F' ? 'MERE' : 'PERE'; if (parent.confiance !== 'prouve') y.confiance = parent.confiance; }
      if (d.nature === 'MARIAGE') y.avec = x.mentions.map((m) => /^epou/.test(plat(m.role)) && m.id !== d.mention ? porteurs.get(m.id)?.individu : null).find(Boolean);
      const jour = EVENEMENTS.includes(d.nature) ? jourDe(d.date) : null;
      const sort = !la.has(d.mention) ? 'orpheline' : !p ? 'sans_attribution' : !['lue', 'incertaine'].includes(d.statut) || !AFFICHEES.includes(d.nature) || (d.nature === 'METIER' && /^(sans (profession|metier|etat)|neant)\b/.test(plat(d.valeur))) ? 'conservee'
        : d.parent ? (!parent || parent.individu === p.individu ? 'sans_attribution' : filiations.some((f) => f.enfant === p.individu && f.parent === parent.individu && f.sources.some((s) => s.acte)) ? 'reprise' : null)
        // Un lien ou un métier déjà sur la fiche, d'après un autre acte, n'est pas perdu.
        : d.nature === 'METIER' ? (index.get(p.individu).faits.some((f) => f.type === 'METIER' && (cite(f, n) || plat(f.valeur) === plat(d.valeur))) ? 'reprise' : null) : deja.some((e) => e.mention === d.mention && e.nature === d.nature) || (jour !== null && index.get(p.individu).faits.some((f) => f.type === d.nature && jourDe(f.date) === jour && f.sources.some((s) => s.acte))) ? 'reprise'
        : d.nature === 'MARIAGE' && !y.avec ? 'sans_attribution' : null;
      donnees.push({ ...y, sort: sort ?? (ecartee(n, p.individu, y.nature, d.date ?? d.valeur ?? y.vers) ? 'ecartee' : 'a_reprendre') });
    }
  }
  const aProuver = [], poser = (i, f, nature, avec) => { const jour = jourDe(f.date); if (jour === null || etatDonnee(f.sources) !== 'a_prouver') return; aProuver.push({ individu: i.id, nature, date: f.date, lieu: f.lieu, valeur: f.valeur, avec, jour, actes: i.mentions.filter((m) => actes.has(m.acte) && !refus.has(`${m.acte}|${i.id}`)).map((m) => ({ acte: m.acte, mention: m.id, confiance: m.confiance })) }); };
  for (const i of individu ? [index.get(individu)].filter(Boolean) : individus) {
    for (const f of i.faits) if (EVENEMENTS.includes(f.type)) poser(i, f, f.type);
    for (const u of unions) if (u.a === i.id || (individu && u.b === i.id)) for (const f of u.faits) if (f.type === 'MARIAGE') poser(i, f, 'MARIAGE', u.a === i.id ? u.b : u.a);
  }
  const corriges = individu ? [] : a.db.prepare('SELECT * FROM a_reverifier WHERE ? IS NULL OR acte_id=? ORDER BY id').all(acte ?? null, acte ?? null).map((x) => ({ ...x }));
  return { donnees, corriges, contredites, actes, textes, connues, aProuver, ecartee, ecarts, porteurs, index };
});
