// À qui l'acte est rattaché, personne par personne (décision 028). Transcrire et affecter se jugent à part.
import { lireDate } from '../../../commun/dates.js';
import { plat, phonetique } from '../../../commun/noms.js';
import { geste } from '../../audit/contrat.js';
import { lireMention, lireActe } from '../../memoire/contrat.js';
import { clePersonne } from './verifications.js';

const tous = (a, sql, ...p) => a.db.prepare(sql).all(...p), un = (a, sql, ...p) => a.db.prepare(sql).get(...p);

/**
 * Affectations que l’utilisateur a refusées. Le refus tient tant qu'il ne l'annule pas, même si Claude réécrit le dossier.
 * Une personne citée deux fois dans un acte y reste si une autre affectation n'est pas refusée.
 * @returns {Set<string>} « acte|individu »
 */
export function refusees(a) {
  const non = tous(a, "SELECT acte_id,cle,valeur FROM verifications WHERE decision='conteste' AND cle LIKE 'mention/%/personne'"), r = new Set(); if (!non.length) return r;
  const cles = new Set(non.map((v) => `${v.cle}|${v.valeur}`));
  for (const v of non) {
    const autres = tous(a, "SELECT mention_id m FROM rattachements WHERE individu_id=? AND statut<>'ecarte'", v.valeur).filter(({ m }) => !cles.has(`${clePersonne(m)}|${v.valeur}`) && lireMention(a, m)?.acte_id === v.acte_id);
    if (!autres.length) r.add(`${v.acte_id}|${v.valeur}`);
  }
  return r;
}

/** Mots du nom relevé que ni la transcription ni la traduction ne portent. Accords, cas latins et graphies proches passent. */
export function motsAbsents(m, x) {
  const texte = [x.texte, x.traduction].filter(Boolean).join(' '); if (!texte || !/[a-z]{3}/i.test(texte)) return [];
  const T = plat(texte.replace(/[[\]]/g, '')), mots = [...new Set(T.split(' '))], sons = new Set(mots.map(phonetique));
  return [m.prenoms, m.nom].filter(Boolean).join(' ').split(/[\s-]+/).filter((mot) => { const p = plat(mot); return p.length > 2 && !T.includes(p) && !sons.has(phonetique(p)) && !mots.some((t) => t.startsWith(p.slice(0, Math.max(4, p.length - 3)))); });
}

const PARENT = { pere: 'son père', mere: 'sa mère' };
/**
 * Pourquoi cette mention serait cette personne. La raison écrite par Claude d'abord ; sinon ce qui concorde sans s'appuyer sur cet acte lui-même.
 * @returns {{raison:string, confiance:string, ecrite:boolean}}
 */
export function raisonDe(a, c, x, m) {
  const id = c.porteurs.get(m.id), i = c.index.get(id), r = un(a, "SELECT confiance,note FROM rattachements WHERE mention_id=? AND individu_id=? AND statut<>'ecarte'", m.id, id);
  if (r?.note) return { raison: r.note, confiance: r.confiance, ecrite: true };
  const l = [], memes = (p, q) => plat(p) === plat(q), ailleurs = (y) => y.sources.some((s) => s.acte && s.acte !== x.id), ici = new Set(x.mentions.map((y) => c.porteurs.get(y.id)).filter(Boolean));
  const nom = (z) => [z.prenoms, z.nom].filter(Boolean).join(' '), ne = i.faits.find((f) => f.type === 'NOM_NAISSANCE')?.valeur, patronyme = memes(m.nom, i.nom) || (ne && memes(m.nom, ne));
  if (patronyme) l.push(memes(m.prenoms, i.prenoms) ? 'même nom, mêmes prénoms' : 'même nom de famille');
  for (const f of c.filiations) if (ailleurs(f)) { if (f.enfant === id && ici.has(f.parent)) l.push(`cité avec ${PARENT[f.role]}, ${nom(c.index.get(f.parent))}`); else if (f.parent === id && ici.has(f.enfant)) l.push(`cité avec son enfant ${nom(c.index.get(f.enfant))}`); }
  for (const u of c.unions) { const autre = u.a === id ? u.b : u.b === id ? u.a : null; if (autre && ici.has(autre) && [u, ...u.faits].some(ailleurs)) l.push(`cité avec son conjoint, ${nom(c.index.get(autre))}`); }
  const age = +String(m.age ?? '').match(/^\s*(\d{1,3})(?=\s*(ans?\b|$))/)?.[1], n = i.faits.find((f) => f.type === 'NAISSANCE' && f.date && ailleurs(f));
  if (age && x.date && n) { const d = lireDate(x.date), v = lireDate(n.date), min = (d.min - v.max) / 365.2425, max = (d.max - v.min) / 365.2425; if (Number.isFinite(min) && Number.isFinite(max)) l.push(age >= min - 2 && age <= max + 1 ? 'âge concordant' : 'âge qui ne concorde pas'); }
  const t = l.join(' ; ');
  return { raison: t ? `${t.charAt(0).toUpperCase()}${t.slice(1)}.` : 'Aucune concordance hors de cet acte.', confiance: r?.confiance ?? 'possible', ecrite: false };
}

/** Écrit la raison d'une affectation, sans toucher au reste du dossier. */
export function justifierAffectation(a, mention, texte) {
  const t = String(texte ?? '').trim(); if (!t) throw new Error('Une raison est nécessaire');
  const r = un(a, "SELECT id FROM rattachements WHERE mention_id=? AND statut<>'ecarte'", mention); if (!r) throw new Error(`M${mention} n'est rattachée à personne`);
  geste(a, () => a.db.prepare('UPDATE rattachements SET note=? WHERE id=?').run(t, r.id));
}

/** Refusées par l’utilisateur et pas encore reprises par Claude. */
export function aIdentifier(a) {
  return tous(a, `SELECT v.acte_id acte,v.valeur individu,r.mention_id mention FROM verifications v JOIN rattachements r ON v.cle='mention/'||r.mention_id||'/personne' AND r.individu_id=v.valeur AND r.statut<>'ecarte' WHERE v.decision='conteste' ORDER BY v.acte_id,r.mention_id`)
    .map((x) => ({ ...x, m: lireMention(a, x.mention), dit: tous(a, "SELECT texte FROM commentaires WHERE acte_id=? AND cle=? AND auteur='Utilisateur' AND transmis=1 ORDER BY id", x.acte, clePersonne(x.mention)).map((y) => y.texte) }));
}

/** Affectations pas sûres dont la raison n'est pas écrite. */
export const affectationsSansRaison = (a) => tous(a, "SELECT mention_id mention,individu_id individu,confiance FROM rattachements WHERE statut<>'ecarte' AND confiance<>'prouve' AND note IS NULL ORDER BY mention_id").map((x) => ({ ...x, m: lireMention(a, x.mention) })).filter((x) => x.m && lireActe(a, x.m.acte_id));

/** Une seule fois : « Nom et rôle » jugé juste valait aussi pour la personne. Le jugement garde sa date. */
export function reprendreAffectations(a, { confirmer = false } = {}) {
  const l = tous(a, `SELECT v.acte_id,r.mention_id,r.individu_id,v.le FROM verifications v JOIN rattachements r ON v.cle='mention/'||r.mention_id||'/identite' AND r.statut='valide'
    WHERE v.decision='valide' AND NOT EXISTS (SELECT 1 FROM verifications w WHERE w.acte_id=v.acte_id AND w.cle='mention/'||r.mention_id||'/personne') ORDER BY v.acte_id,r.mention_id`)
    .filter((x) => { const m = lireMention(a, x.mention_id); return m && un(a, "SELECT 1 FROM verifications WHERE acte_id=? AND cle=? AND valeur=? AND decision='valide'", x.acte_id, `mention/${m.id}/identite`, [m.role, m.nom, m.prenoms].map((y) => y ?? '').join('|')); });
  if (confirmer) geste(a, () => { for (const x of l) a.db.prepare("INSERT INTO verifications(acte_id,cle,valeur,decision,le) VALUES(?,?,?,'valide',?)").run(x.acte_id, clePersonne(x.mention_id), x.individu_id, x.le); });
  return l.length;
}
