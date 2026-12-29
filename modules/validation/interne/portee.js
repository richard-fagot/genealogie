// Ce qu'un acte validé fait entrer dans l'arbre : les personnes qu'il cite, ce qu'il prouve, et le lien vers leur descendant.
// Seul un clic de l’utilisateur l'applique. Une personne ajoutée ensuite à un acte déjà validé attend un nouveau clic.
import { lireDate, afficherDate } from '../../../commun/dates.js';
import { manque } from './donnees.js';
import { nomComplet, FAIT } from './fiches.js';
import { lignee } from './lignee.js';
import { cleFait, cleUnion, cleLien, valeurFait, valeurLien, clePersonne, verifDe } from './verifications.js';
import { poser, retirer, tracesDe } from './traces.js';

const tous = (a, sql, ...p) => a.db.prepare(sql).all(...p), un = (a, sql, ...p) => a.db.prepare(sql).get(...p);
/** Un seul par personne : un acte y remplace un indice, deux actes peuvent s'y contredire. */
const UNIQUES = ['NAISSANCE', 'BAPTEME', 'DECES', 'INHUMATION'];
const parActe = (x) => x.sources.some((s) => s.acte), largeur = (d) => d.max - d.min, disjoints = (p, q) => p.max < q.min || q.max < p.min;

/**
 * Calcul pur, sans rien écrire. « ok » : les jugements déjà donnés suffisent. « cles » : les données dont dépend l'élément.
 * @returns {{personnes:Map<string,{ok:boolean, faux:boolean, cles:string[]}>, elements:object[], indices:object[]}}
 */
export function portee(a, c, x) {
  const juge = new Map((c.decisions.get(x.id) ?? []).map((v) => [`${v.cle}|${v.valeur}`, v.decision])), dire = (cle, valeur) => juge.get(`${cle}|${valeur}`);
  const personnes = new Map(), elements = [], nommes = new Set();
  const citer = (id, cle, avis, { bloque = false, soutient = true } = {}) => {
    if (!c.index.has(id)) return; if (!personnes.has(id)) personnes.set(id, { juste: false, faux: false, cles: [] });
    const p = personnes.get(id); p.cles.push(cle); if (soutient && avis === 'valide') p.juste = true; if (bloque && avis === 'conteste') p.faux = true;
  };
  // Une même personne citée deux fois : une affectation refusée n'efface pas l'autre.
  for (const m of x.mentions) {
    const id = c.porteurs.get(m.id); if (!id) continue;
    const cle = clePersonne(m.id), avis = dire(cle, id); nommes.add(id); citer(id, cle, avis); const p = personnes.get(id); if (p && avis === 'conteste') p.refuse = true;
    const r = un(a, "SELECT id,statut FROM rattachements WHERE mention_id=? AND individu_id=? AND statut<>'ecarte'", m.id, id); if (r) elements.push({ cible: 'rattachements', id: r.id, statut: r.statut, cles: [cle], juste: avis === 'valide', qui: [id] });
  }
  for (const p of personnes.values()) p.faux = !!p.refuse && !p.juste;
  for (const { x: f, genre, qui } of c.par.get(x.id) ?? []) {
    if (genre === 'fait') { const cle = cleFait(qui, f), avis = dire(cle, valeurFait(f)); citer(qui, cle, avis, { soutient: !nommes.has(qui) }); elements.push({ cible: 'faits', id: f.id, cles: [cle], juste: avis === 'valide', qui: [qui], fait: f }); }
    else if (genre === 'lien') { const cle = cleLien(f), avis = dire(cle, valeurLien(f)); citer(f.enfant, cle, avis, { soutient: !nommes.has(f.enfant) }); citer(f.parent, cle, avis, { bloque: !nommes.has(f.parent), soutient: !nommes.has(f.parent) }); elements.push({ cible: 'filiations', id: f.id, cles: [cle], juste: avis === 'valide', qui: [f.enfant, f.parent] }); }
    else {
      const l = [qui.a, qui.b].filter(Boolean), [cle, avis] = genre === 'union' ? [cleUnion(qui.brut), dire(cleUnion(qui.brut), 'couple')] : [cleFait(qui.brut, f), dire(cleFait(qui.brut, f), valeurFait(f))];
      for (const id of l) citer(id, cle, avis, { soutient: !nommes.has(id) }); elements.push({ cible: 'unions', id: qui.id, cles: [cle], juste: avis === 'valide', qui: l }); if (genre === 'noces') elements.push({ cible: 'faits', id: f.id, cles: [cle], juste: avis === 'valide', qui: l });
    }
  }
  for (const p of personnes.values()) p.ok = p.juste && !p.faux;
  // Une donnée juste ne vaut que si la personne est bien celle de l'arbre ; un lien, que si les deux affectations tiennent.
  for (const e of elements) { e.ok = e.juste && e.qui.every((id) => { const p = personnes.get(id); return !p?.faux && (!nommes.has(id) || p.ok); }) && (e.cible !== 'faits' || !e.fait || personnes.get(e.qui[0])?.ok); e.cles = [...new Set([...e.cles, ...e.qui.flatMap((id) => personnes.get(id)?.cles ?? [])])]; }

  // Trancher sur une personne, c'est accepter le lien vers son descendant quand aucun acte ne le porte, et le couple qu'il suppose.
  const { directs } = c.lignee ??= lignee(a), indices = [];
  for (const [id, p] of personnes) for (const f of c.filiations) if (f.parent === id && directs.has(f.enfant) && !parActe(f)) {
    indices.push({ lien: f, parent: id }); elements.push({ cible: 'filiations', id: f.id, cles: p.cles, ok: p.ok, qui: [id] });
    const autres = c.filiations.filter((g) => g.enfant === f.enfant && g.parent !== id).map((g) => g.parent);
    for (const u of c.unions) if ([u.a, u.b].includes(id) && autres.some((o) => [u.a, u.b].includes(o)) && ![u, ...u.faits].some(parActe)) elements.push({ cible: 'unions', id: u.id, cles: p.cles, ok: p.ok, qui: [id] });
  }
  for (const [id, p] of personnes) for (const f of tous(a, "SELECT id FROM faits WHERE individu_id=? AND type='IDENTITE' AND statut<>'ecarte' AND id IN (SELECT cible_id FROM sources WHERE cible='faits' AND acte_id=?)", id, x.id)) elements.push({ cible: 'faits', id: f.id, cles: p.cles, ok: p.ok, qui: [id] });
  return { personnes, elements, indices };
}

/** Indices qu'une donnée prouvée par cet acte remplace. */
function remplaces(c, acte, e) {
  const f = e.fait; if (!f || !e.ok || !UNIQUES.includes(f.type) || f.confiance !== 'prouve' || !f.date) return [];
  return c.index.get(e.qui[0]).faits.filter((g) => g.id !== f.id && g.type === f.type && !parActe(g) && (!g.date || largeur(lireDate(f.date)) <= largeur(lireDate(g.date))))
    .map((g) => ({ cible: 'faits', id: g.id, vers: 'ecarte', cles: e.cles, motif: `Remplacé par l’acte A${acte}, que tu as validé : ${[afficherDate(f.date), f.lieu].filter(Boolean).join(', ')}.` }));
}
/** Deux actes validés qui ne disent pas la même chose. */
function desaccord(i) {
  for (const type of UNIQUES) {
    const l = i.faits.filter((f) => f.type === type && f.date && verifDe(f.sources) === 'valide');
    for (const [n, f] of l.entries()) for (const g of l.slice(n + 1)) if (disjoints(lireDate(f.date), lireDate(g.date))) return { cle: cleFait(i.id, f), motif: `Deux actes validés se contredisent. ${FAIT[type]} : ${[f, g].map((y) => `${afficherDate(y.date)} (${y.sources.filter((s) => s.verif === 'valide').map((s) => `A${s.acte}`).join(', ')})`).join(' ou ')}.` };
  }
  return null;
}

/**
 * Applique ou retire ce que des jugements de l’utilisateur impliquent. Seul ce qui dépend des données jugées bouge.
 * @param {{cle:string, decision:'valide'|'conteste'|null}[]} decisions déjà enregistrées, et lues par « c »
 * @returns {{validees:string[], retirees:string[], touches:string[]}} identifiants de personnes
 */
export function appliquer(a, c, x, decisions) {
  const cles = (f) => new Set(decisions.filter(f).map((d) => d.cle)), justes = cles((d) => d.decision === 'valide'), autres = cles((d) => d.decision !== 'valide'), dans = (s, l) => l.some((k) => s.has(k));
  const P = portee(a, c, x), statut = (id) => un(a, 'SELECT statut FROM individus WHERE id=?', id)?.statut, avant = new Map([...c.index.keys()].map((id) => [id, statut(id)])), touches = new Set();
  const entrees = [...[...P.personnes].map(([id, p]) => ({ cible: 'individus', id, cles: p.cles, ok: p.ok, qui: [id] })), ...P.elements];
  for (const e of entrees) if (e.ok && dans(justes, e.cles)) for (const y of [{ ...e, vers: 'valide' }, ...remplaces(c, x.id, e)]) if (poser(a, x.id, y)) for (const id of e.qui) touches.add(id);
  // Même sans changement de statut, « prouvé » ou « candidat » s'écrit dans la fiche.
  const jugees = new Set([...justes, ...autres]); for (const e of entrees) if (dans(jugees, e.cles)) for (const id of e.qui) touches.add(id);
  if (autres.size) for (const t of tracesDe(a, x.id)) {
    const e = entrees.find((y) => y.cible === t.cible && String(y.id) === String(t.cible_id));
    const tient = t.apres === 'ecarte' ? entrees.some((y) => y.fait && remplacant(a, t.cible_id, y)) : e?.ok;
    if (!tient && dans(autres, e?.cles ?? t.cles) && retirer(a, t)) for (const id of e?.qui ?? porteurs(a, t)) touches.add(id);
  }
  for (const id of P.personnes.keys()) {
    const d = desaccord(c.index.get(id)), s = un(a, 'SELECT signale FROM individus WHERE id=?', id).signale, v = statut(id) === 'valide', noter = (signale) => { a.db.prepare('UPDATE individus SET signale=? WHERE id=?').run(signale, id); touches.add(id); };
    // Signalé au moment où l’utilisateur valide le second acte ; s'il confirme ensuite la personne, on ne le lui redemande pas.
    if (d && !s && v && justes.has(d.cle)) { noter(d.motif); a.db.prepare("INSERT INTO dossiers(individu_id,nature,ouvert) VALUES(?,'contradiction',1) ON CONFLICT DO UPDATE SET nature='contradiction',ouvert=1").run(id); }
    if (!d && s?.startsWith('Deux actes validés se contredisent')) { noter(null); a.db.prepare('UPDATE dossiers SET nature=?,ouvert=CASE WHEN ? THEN 0 ELSE ouvert END WHERE individu_id=?').run(v ? 'complement' : 'nouveau', Number(v), id); }
  }
  const change = (f) => [...avant].filter(([id, s]) => f(s, statut(id))).map(([id]) => id);
  return { validees: change((s, t) => s !== 'valide' && t === 'valide'), retirees: change((s, t) => s === 'valide' && t !== 'valide'), touches: [...touches] };
}
const remplacant = (a, id, e) => { const f = un(a, 'SELECT individu_id,type FROM faits WHERE id=?', id); return e.ok && f && e.fait.type === f.type && e.qui[0] === f.individu_id && e.fait.confiance === 'prouve'; };
const porteurs = (a, t) => t.cible === 'individus' ? [t.cible_id] : tous(a, `SELECT porteur FROM ${t.cible} WHERE id=?`, t.cible_id).map((y) => y.porteur);

/** Ce qui empêche de tenir cet acte pour sûr. Vide : il peut être validé. */
export function doutes(a, c, x) {
  const l = [], m = manque(x); if (m) l.push(`${m.charAt(0).toUpperCase()}${m.slice(1)}.`);
  const juge = new Set((c.decisions.get(x.id) ?? []).filter((v) => v.decision === 'valide').map((v) => v.cle));
  for (const y of x.mentions) {
    const id = c.porteurs.get(y.id); if (!id || juge.has(clePersonne(y.id))) continue;
    const r = un(a, "SELECT confiance,note FROM rattachements WHERE mention_id=? AND individu_id=? AND statut<>'ecarte'", y.id, id); if (!['probable', 'possible'].includes(r?.confiance)) continue;
    const d = un(a, 'SELECT homonymes,doutes FROM dossiers WHERE individu_id=?', id) ?? {}, dit = r.note ?? d.homonymes ?? d.doutes;
    l.push(`${nomComplet(c.index.get(id))} : ${r.confiance === 'probable' ? 'sans doute la bonne personne, pas prouvé' : 'peut-être un homonyme'}.${dit ? ` ${dit.replace(/^- /, '').split('\n')[0]}` : ''}`);
  }
  return l;
}

/** Pour l'écran d'un acte et la liste : qui entre dans l'arbre, qui y est déjà par lui, et ce qui en fait encore un candidat. */
export function resumer(a, c, x) {
  const { personnes, elements, indices } = portee(a, c, x), { fratrie } = c.lignee ??= lignee(a), nom = (id) => nomComplet(c.index.get(id)), dire = (id) => ({ id, nom: nom(id), ...(fratrie.has(id) && { fratrie: true }) });
  const attend = [...personnes].filter(([id, p]) => !p.faux && c.index.get(id).statut !== 'valide'), par = new Set(tracesDe(a, x.id).filter((t) => t.cible === 'individus' && JSON.parse(t.avant).statut !== 'valide').map((t) => t.cible_id));
  // Déjà jugée juste, mais rattachée à l'arbre après ce jugement : l’utilisateur doit le voir.
  const ajoutees = new Set([...attend.filter(([, p]) => p.ok).map(([id]) => id), ...elements.filter((e) => e.cible === 'rattachements' && e.ok && e.statut === 'propose').flatMap((e) => e.qui)]);
  return {
    place: attend.map(([id]) => dire(id)), ajoutees: [...ajoutees].map(dire), validees: [...personnes.keys()].filter((id) => par.has(id) && c.index.get(id).statut === 'valide').map(dire),
    indices: indices.filter(({ lien }) => lien.statut !== 'valide').map(({ lien: f, parent }) => `${nom(parent)}, ${f.role === 'pere' ? 'père' : 'mère'} de ${nom(f.enfant)}`), doutes: doutes(a, c, x),
  };
}
