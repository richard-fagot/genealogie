// Doublons probables entre arbres, et leurs fiches de décision.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { nomComplet } from '../../validation/contrat.js';
import { afficherDate } from '../../../commun/dates.js';
import { naissance, deces } from '../../../commun/vie.js';
import { plat, nomsDe } from '../../../commun/noms.js';
import { memeNom, nomProche, prenomCommun } from '../../../commun/ressemblance.js';
import { lireLots, validees, conflits, classes } from './reunion.js';

export const SEUIL = 5;
const hache = (x, n) => createHash('sha256').update(x).digest('hex').slice(0, n);
export const idPaire = (a, b) => hache([a, b].sort().join('|'), 8);
const memePrenom = (x, y) => prenomCommun(x.prenoms, y.prenoms);

/** Ce qui entoure chaque personne : parents, conjoints, enfants, et ses rôles dans les actes. */
function contexte(lots) {
  const m = new Map();
  for (const l of lots) {
    const ix = new Map(l.individus.map((i) => [i.id, i]));
    for (const i of l.individus) {
      const roles = new Set(i.mentions.flatMap(({ acte, role }) => { const x = l.actes.get(acte); return (x?.vues ?? []).filter((v) => v.cote && v.numero != null).map((v) => [v.site, plat(v.cote), v.numero, x.type, x.date, role].join('|')); }));
      if (!m.has(i.id)) m.set(i.id, { i, arbre: l.arbre, roles, parents: [], conjoints: [], enfants: [] });
    }
    for (const f of l.filiations) if (ix.has(f.enfant) && ix.has(f.parent)) { m.get(f.enfant).parents.push(ix.get(f.parent)); m.get(f.parent).enfants.push(ix.get(f.enfant)); }
    for (const u of l.unions) if (ix.has(u.a) && ix.has(u.b)) { m.get(u.a).conjoints.push(ix.get(u.b)); m.get(u.b).conjoints.push(ix.get(u.a)); }
  }
  return m;
}

function comparer(x, y) {
  if (x.i.sexe && y.i.sexe && x.i.sexe !== y.i.sexe) return null;
  const r = [], plus = (n, t) => { r.push([n, t]); }, nom = memeNom(x.i, y.i), prenom = memePrenom(x.i, y.i);
  const acte = [...x.roles].some((c) => y.roles.has(c)) && (nom || prenom);
  if (!acte && !(nom && prenom)) return null;
  if (acte) plus(5, 'Cités dans le même acte, au même rôle');
  if (nom) plus(1, plat(x.i.nom) === plat(y.i.nom) ? 'Même nom' : 'Noms proches'); if (prenom) plus(1, 'Un prénom en commun');
  for (const [mot, f] of [['naissance', naissance], ['décès', deces]]) {
    const p = f(x.i), q = f(y.i); if (![p.min, p.max, q.min, q.max].every(Number.isFinite)) continue;
    const ensemble = p.min <= q.max && q.min <= p.max, large = Math.max(p.max - p.min, q.max - q.min);
    // Sans acte commun, des dates incompatibles écartent la paire.
    if (!ensemble) { if (!acte) return null; plus(-3, `Dates de ${mot} incompatibles`); } else plus(large <= 31 ? 4 : large <= 800 ? 2 : 1, `Dates de ${mot} ${large <= 31 ? 'identiques' : 'compatibles'}`);
  }
  const lieu = (i) => plat(i.faits.find((f) => f.type === 'NAISSANCE' && f.lieu)?.lieu); if (lieu(x.i) && lieu(x.i) === lieu(y.i)) plus(1, 'Même lieu de naissance');
  for (const [mot, champ, n] of [['parent', 'parents', 1], ['conjoint', 'conjoints', 2], ['enfant', 'enfants', 1]]) { const c = x[champ].filter((a) => y[champ].some((b) => memeNom(a, b) && memePrenom(a, b))); if (c.length) plus(Math.min(3, n * c.length), `Même ${mot} : ${c.map(nomComplet).join(', ')}`); }
  return { score: r.reduce((s, [n]) => s + n, 0), raisons: r.map(([, t]) => t) };
}

const parents = (x) => x.parents.map(nomComplet).join(', '), date = (i, ...t) => i.faits.filter((f) => t.includes(f.type)).map((f) => [afficherDate(f.date), f.lieu].filter(Boolean).join(', ')).join(' ; ');
const LIGNES = [['Naissance', (x) => date(x.i, 'NAISSANCE', 'BAPTEME')], ['Décès', (x) => date(x.i, 'DECES', 'INHUMATION')], ['Parents', parents], ['Conjoints', (x) => x.conjoints.map(nomComplet).join(', ')], ['Enfants', (x) => x.enfants.map(nomComplet).join(', ')], ['Métiers', (x) => x.i.faits.filter((f) => f.type === 'METIER').map((f) => f.valeur).join(', ')], ['Actes', (x) => String(new Set(x.i.mentions.map((m) => m.acte)).size)], ['Statut', (x) => x.i.statut.replace('_', ' ')]];
/** Seul ce qui est montré compte : une décision vaut pour ce que l’utilisateur a vu. */
const versionDe = (x, y, raisons) => hache(JSON.stringify([nomComplet(x.i), nomComplet(y.i), LIGNES.map(([, f]) => [f(x), f(y)]), raisons]), 12);

const dossierFiches = (r) => join(r.dossier, 'a-valider'), chemin = (r, id) => join(dossierFiches(r), `${id}.md`);
const cellule = (t) => String(t || '–').replace(/\|/g, '/').replace(/\s+/g, ' ');
export function lireFiche(t) {
  const tete = t.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '', champ = (c) => tete.match(new RegExp(`^${c}:[ \\t]*(.*)$`, 'm'))?.[1].trim() ?? '';
  let commentaire = champ('commentaire'); try { commentaire = String(JSON.parse(commentaire)); } catch { /* écrit à la main, sans guillemets */ }
  return { decision: plat(champ('decision').replace(/#.*/, '')).replace(/ /g, '_'), commentaire: commentaire.trim(), version: champ('version'), doublon: champ('doublon') };
}
function ecrire(r, e, x, y, blocages, rappel = '') {
  mkdirSync(dossierFiches(r), { recursive: true });
  const f = chemin(r, e.id), ancien = existsSync(f) ? lireFiche(readFileSync(f, 'utf8')) : null;
  // Une décision posée et pas encore traitée n'est jamais écrasée.
  if (ancien && ancien.decision !== 'en_attente' && !rappel) return;
  const t = `---
decision: en_attente      # en_attente | valide | rejete | a_revoir
commentaire: ${JSON.stringify(ancien?.commentaire ?? '')}
version: ${e.version}
doublon: ${e.id}
---
# ${nomComplet(x.i)} = ${nomComplet(y.i)} ?
${rappel && `\n> ${rappel}\n`}
\`valide\` = c'est la même personne, les deux arbres se rejoignent ici. \`rejete\` = deux personnes différentes. Rien n'est supprimé, et la réunion s'annule.

| | ${x.arbre} | ${y.arbre} |
|---|---|---|
| Nom | ${cellule(nomComplet(x.i))} | ${cellule(nomComplet(y.i))} |
${LIGNES.map(([n, g]) => `| ${n} | ${cellule(g(x))} | ${cellule(g(y))} |`).join('\n')}

## Pourquoi c'est probable (${e.score} points)
${JSON.parse(e.raisons).map((z) => `- ${z}`).join('\n')}
${blocages.length ? `\n## Ce qui bloque la réunion\n${blocages.map((z) => `- ${z}`).join('\n')}\n` : ''}`;
  if (!existsSync(f) || readFileSync(f, 'utf8') !== t) writeFileSync(f, t);
}

/** Cherche les doublons et écrit les fiches. Une paire rejetée ou annulée n'est pas reproposée. */
export function proposerDoublons(r) {
  const lots = lireLots(r), m = contexte(lots), paires = validees(r), canon = classes(lots, paires), blocs = new Map(), candidates = new Map();
  const ranger = (c, id) => blocs.set(c, [...(blocs.get(c) ?? []), id]);
  const noms = new Map(); for (const [id, x] of m) { for (const n of nomsDe(x.i)) noms.set(plat(n), [...noms.get(plat(n)) ?? [], id]); for (const c of x.roles) ranger(c, id); }
  for (const n of noms.keys()) for (const [o, ids] of noms) if (nomProche(n, o)) for (const id of ids) ranger(`n|${n}`, id);
  for (const l of blocs.values()) for (let j = 0; j < l.length; j++) for (let k = j + 1; k < l.length; k++) if (m.get(l[j]).arbre !== m.get(l[k]).arbre && canon.get(l[j]) !== canon.get(l[k])) candidates.set(idPaire(l[j], l[k]), [l[j], l[k]]);
  const actuelles = new Set(); let nouvelles = 0;
  for (const [id, [a, b]] of candidates) {
    const x = m.get(a), y = m.get(b), c = comparer(x, y); if (!c || c.score < SEUIL) continue;
    const ancien = r.db.prepare('SELECT * FROM equivalences WHERE id=?').get(id); if (ancien && ancien.statut !== 'propose') continue;
    const e = { id, a, b, score: c.score, raisons: JSON.stringify(c.raisons), version: versionDe(x, y, c.raisons) };
    r.db.prepare(`INSERT INTO equivalences(id,a,b,statut,score,raisons,version) VALUES(?,?,?,'propose',?,?,?) ON CONFLICT(id) DO UPDATE SET score=excluded.score,raisons=excluded.raisons,version=excluded.version`).run(id, a, b, e.score, e.raisons, e.version);
    actuelles.add(id); if (!ancien) nouvelles++;
    ecrire(r, e, x, y, conflits(lots, paires, { a, b }));
  }
  // Une proposition que les arbres ne soutiennent plus disparaît, sauf si l’utilisateur y a déjà répondu.
  for (const { id } of r.db.prepare("SELECT id FROM equivalences WHERE statut='propose'").all()) if (!actuelles.has(id)) {
    const f = chemin(r, id); if (existsSync(f) && lireFiche(readFileSync(f, 'utf8')).decision !== 'en_attente') continue;
    r.db.prepare('DELETE FROM equivalences WHERE id=?').run(id); rmSync(f, { force: true });
  }
  return { proposees: actuelles.size, nouvelles };
}

/** Applique les décisions de l’utilisateur. Une réunion qui créerait une impossibilité est refusée et expliquée. */
export function traiterDecisions(r) {
  const d = dossierFiches(r), bilan = { valide: [], rejete: [], a_revoir: [], bloquees: [], anomalies: [] };
  let attente = (existsSync(d) ? readdirSync(d) : []).filter((f) => f.endsWith('.md')).map((f) => ({ f: join(d, f), ...lireFiche(readFileSync(join(d, f), 'utf8')) })).filter((x) => x.decision !== 'en_attente');
  if (!attente.length) return bilan;
  const lots = lireLots(r), m = contexte(lots), nom = (e) => nomComplet(m.get(e.a)?.i ?? {});
  const clore = (l, e, statut) => { r.db.prepare('UPDATE equivalences SET statut=?,commentaire=?,decide=CURRENT_TIMESTAMP WHERE id=?').run(statut, l.commentaire || null, e.id); rmSync(l.f); bilan[statut].push(`${e.id} ${nom(e)}`); };
  attente = attente.filter((l) => {
    const e = r.db.prepare("SELECT * FROM equivalences WHERE id=? AND statut='propose'").get(l.doublon), x = e && m.get(e.a), y = e && m.get(e.b);
    if (!x || !y) { bilan.anomalies.push(`${l.f.split('/').pop()} : proposition inconnue ou personne absente`); return false; }
    l.e = e;
    if (!['valide', 'rejete', 'a_revoir'].includes(l.decision)) { bilan.anomalies.push(`${e.id} : décision inconnue « ${l.decision} »`); return false; }
    const c = comparer(x, y), raisons = c?.raisons ?? ['Plus aucun indice commun'], version = versionDe(x, y, raisons);
    if (version !== l.version) {
      const neuf = { ...e, version, raisons: JSON.stringify(raisons), score: c?.score ?? 0 }; r.db.prepare('UPDATE equivalences SET version=?,raisons=?,score=? WHERE id=?').run(version, neuf.raisons, neuf.score, e.id);
      ecrire(r, neuf, x, y, conflits(lots, validees(r), e), `Les données ont changé : ta décision « ${l.decision} » n'a **pas** été appliquée.`); bilan.anomalies.push(`${e.id} ${nom(e)} : données modifiées depuis, fiche renvoyée`); return false;
    }
    if (l.decision === 'rejete') { clore(l, e, 'rejete'); return false; }
    if (l.decision === 'a_revoir') { bilan.a_revoir.push(`${e.id} ${nom(e)} : ${l.commentaire || 'sans commentaire'}`); return false; }
    return true;
  });
  // Réunir un père peut lever le conflit de son enfant : on recommence tant que quelque chose passe.
  for (let avance = true; avance;) {
    avance = false;
    for (const l of attente) { if (l.fait) continue; l.blocages = conflits(lots, validees(r), l.e); if (!l.blocages.length) { clore(l, l.e, 'valide'); l.fait = avance = true; } }
  }
  for (const l of attente.filter((x) => !x.fait)) { ecrire(r, l.e, m.get(l.e.a), m.get(l.e.b), l.blocages, 'Réunion **non appliquée** : voir ce qui bloque.'); bilan.bloquees.push(`${l.e.id} ${nom(l.e)} : ${l.blocages[0]}`); }
  return bilan;
}

/** Sépare de nouveau. Les ajouts faits entre-temps restent chacun dans son arbre. */
export function annuler(r, id, motif) {
  if (!motif) throw new Error('Un motif est nécessaire');
  if (!r.db.prepare("UPDATE equivalences SET statut='annule',commentaire=?,decide=CURRENT_TIMESTAMP WHERE id=? AND statut='valide'").run(motif, id).changes) throw new Error(`Aucune réunion validée ${id}`);
}
/** Remet une paire rejetée ou annulée à l'examen. */
export function reexaminer(r, id) {
  if (!r.db.prepare("DELETE FROM equivalences WHERE id=? AND statut IN('rejete','annule')").run(id).changes) throw new Error(`Aucune paire rejetée ou annulée ${id}`);
  return proposerDoublons(r);
}
