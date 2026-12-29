// Individus, faits, liens : écriture des propositions et lecture de l'ensemble.
import './schema.js';
import { randomUUID } from 'node:crypto';
import { inserer } from '../../../commun/base.js';
import { geste } from '../../audit/contrat.js';
import { racinesAilleurs } from './lignee.js';
import { lireDate } from '../../../commun/dates.js';
import { plat } from '../../../commun/noms.js';
import { chercheur } from '../../../commun/passages.js';
import { lireActe, lireMention } from '../../memoire/contrat.js';
import { cleFait, cleUnion, cleLien, valeurFait, valeurLien, valeurIdentite, lireVerifications, marquer as poserVerif } from './verifications.js';
import { refusees } from './affectations.js';
import { appliquerNoms, lireArbitrages, nomChoisi, retenir, sujetDe, arbitrer as poserArbitrage, arbitragesDe as lireArbitragesDe } from './arbitrages.js';

const LIENS = ['faits', 'filiations', 'unions', 'rattachements'];
const FORCE = { prouve: 3, probable: 2, possible: 1, declare: 0 };
export const individu = (a, id) => {
  const i = a.db.prepare('SELECT * FROM individus WHERE id=?').get(id ?? '');
  if (!i) throw new Error(`Individu inconnu : ${id}`);
  const ne = a.db.prepare("SELECT valeur FROM faits WHERE individu_id=? AND type='NOM_NAISSANCE' AND statut<>'ecarte' ORDER BY id").get(id)?.valeur;
  appliquerNoms(lireArbitrages(a), i); return ne ? { ...i, ne } : i;
};
const tous = (a, sql, ...p) => a.db.prepare(sql).all(...p);

function sourcer(a, cible, id, sources, confiance) {
  if (!sources?.length) throw new Error(`Pas de source, pas de fait (${cible})`);
  for (const s of sources) {
    const acte = typeof s === 'number' ? s : s.acte, libelle = typeof s === 'string' ? s : s.libelle;
    if (acte != null && !lireActe(a, acte)) throw new Error(`Acte source inconnu : A${acte}`);
    if (acte == null && confiance === 'prouve') throw new Error('« prouve » demande un acte, pas une déclaration ni un arbre en ligne');
    if (!tous(a, 'SELECT 1 FROM sources WHERE cible=? AND cible_id=? AND acte_id IS ? AND libelle IS ?', cible, id, acte ?? null, acte != null ? null : libelle).length)
      inserer(a.db, 'sources', { cible, cible_id: id, acte_id: acte, libelle: acte != null ? null : libelle });
  }
}
/** Même donnée, déjà validée : une nouvelle source s'y ajoute, une meilleure preuve la renforce. Rien à décider de nouveau. */
function renforcer(a, cible, x, sources, confiance = 'possible') {
  const c = FORCE[confiance] > FORCE[x.confiance] ? confiance : x.confiance; sourcer(a, cible, x.id, sources, confiance);
  if (c !== x.confiance) a.db.prepare(`UPDATE ${cible} SET confiance=? WHERE id=?`).run(c, x.id);
}
const suivi = (porteur, x, statut, origine) => ({ porteur, confiance: x.confiance ?? 'possible', note: x.note, statut, origine });
const supprimerSources = (a, cible, cond, ...p) => a.db.prepare(`DELETE FROM sources WHERE cible='${cible}' AND cible_id IN (SELECT id FROM ${cible} WHERE ${cond})`).run(...p);

/** Retire les éléments encore proposés (ou d'une même origine) d'un porteur, avant de les réécrire. */
function vider(a, porteur, cond, ...p) {
  for (const t of LIENS) {
    // Une union portant encore un fait d'une autre fiche est gardée, avec ses sources.
    const c = `porteur=? AND ${cond}${t === 'unions' ? ' AND id NOT IN (SELECT union_id FROM faits WHERE union_id IS NOT NULL)' : ''}`;
    supprimerSources(a, t, c, porteur, ...p);
    a.db.prepare(`DELETE FROM validations_actes WHERE cible='${t}' AND cible_id IN (SELECT id FROM ${t} WHERE ${c})`).run(porteur, ...p);
    a.db.prepare(`DELETE FROM ${t} WHERE ${c}`).run(porteur, ...p);
  }
}

/** Une déclaration se réécrit, mais un acte relié depuis à la donnée la garde : elle ne perd que sa source orale. */
function viderDeclaration(a, porteur) {
  const avecActe = (t) => `id IN (SELECT cible_id FROM sources WHERE cible='${t}' AND acte_id IS NOT NULL)`, tenus = LIENS.map((t) => [t, tous(a, `SELECT id FROM ${t} WHERE porteur=? AND origine='declaration' AND ${avecActe(t)}`, porteur).map((x) => x.id)]);
  for (const [t, ids] of tenus) for (const id of ids) { a.db.prepare('DELETE FROM sources WHERE cible=? AND cible_id=? AND acte_id IS NULL').run(t, id); a.db.prepare(`UPDATE ${t} SET origine='declaration+acte' WHERE id=?`).run(id); }
  vider(a, porteur, "origine='declaration'");
  for (const [t, ids] of tenus) for (const id of ids) a.db.prepare(`UPDATE ${t} SET origine='declaration' WHERE id=?`).run(id);
}

function ajouterFait(a, porteur, cle, f, statut, origine, completer) {
  lireDate(f.date);
  if (!f.type) throw new Error('Fait sans type');
  if (f.type === 'NOM_NAISSANCE' && !f.valeur) throw new Error('NOM_NAISSANCE demande « valeur » : le nom de famille seul');
  const deja = tous(a, `SELECT * FROM faits WHERE ${Object.keys(cle)[0]}=? AND type=? AND ${completer ? "statut<>'ecarte'" : "statut='valide'"} ORDER BY statut DESC,id`, Object.values(cle)[0], f.type)
    .find((x) => (x.date ?? '') === (f.date ?? '') && plat(x.lieu) === plat(f.lieu) && (x.valeur ?? '') === (f.valeur ?? ''));
  if (deja) return renforcer(a, 'faits', deja, f.sources, f.confiance);
  const id = inserer(a.db, 'faits', { ...cle, type: f.type, date: f.date || null, lieu: f.lieu || null, valeur: f.valeur || null, ...suivi(porteur, f, statut, origine) });
  sourcer(a, 'faits', id, f.sources, f.confiance);
}

/** Écrit faits, filiations, unions et rattachements portés par un individu. completer : ce qui est déjà proposé, par n'importe quelle fiche, reçoit la source au lieu d'être doublé. */
function ecrire(a, id, d, statut, origine, completer = false) {
  for (const f of d.faits ?? []) ajouterFait(a, id, { individu_id: id }, f, statut, origine, completer);
  const lien = (enfant, parent, x) => {
    if (enfant === parent) throw new Error('Un individu ne peut pas être son propre parent');
    const role = x.role ?? { M: 'pere', F: 'mere' }[individu(a, parent).sexe], nature = x.nature ?? 'biologique';
    if (individu(a, enfant).statut === 'rejete' || individu(a, parent).statut === 'rejete') throw new Error('Lien avec un individu rejeté');
    const deja = tous(a, "SELECT * FROM filiations WHERE enfant=? AND parent=? AND nature=? AND statut<>'ecarte'", enfant, parent, nature)[0];
    if (deja && (completer || deja.statut === 'valide')) return renforcer(a, 'filiations', deja, x.sources, x.confiance);
    // Les arbres ne se mélangent pas : l'ascendance de chaque époux s'écrit dans le sien.
    const ailleurs = statut === 'propose' && racinesAilleurs(a).get(enfant); if (ailleurs) throw new Error(`${enfant.slice(0, 8)} est la racine de l’arbre « ${ailleurs} » : ses parents s’écrivent là-bas`);
    const f = inserer(a.db, 'filiations', { enfant, parent, role, nature, ...suivi(id, x, statut, origine) });
    sourcer(a, 'filiations', f, x.sources, x.confiance);
  };
  for (const p of d.parents ?? []) lien(id, p.id, p);
  for (const e of d.enfants ?? []) lien(e.id, id, e);
  for (const u of d.unions ?? []) {
    if (u.conjoint) individu(a, u.conjoint);
    let un = u.conjoint && tous(a, "SELECT * FROM unions WHERE statut<>'ecarte' AND ((a=? AND b=?) OR (a=? AND b=?))", id, u.conjoint, u.conjoint, id)[0];
    if (!un) {
      un = { id: inserer(a.db, 'unions', { a: id, b: u.conjoint, ...suivi(id, u, statut, origine) }) };
      sourcer(a, 'unions', un.id, u.sources, u.confiance);
    } else if (completer || un.statut === 'valide') renforcer(a, 'unions', un, u.sources, u.confiance);
    for (const f of u.faits ?? []) ajouterFait(a, id, { union_id: un.id }, { sources: u.sources, confiance: u.confiance, ...f }, statut, origine, completer);
  }
  for (const r of d.mentions ?? []) {
    if (!lireMention(a, r.id)) throw new Error(`Mention inconnue : M${r.id}`);
    const autre = tous(a, "SELECT individu_id FROM rattachements WHERE mention_id=? AND individu_id<>? AND statut<>'ecarte'", r.id, id)[0];
    if (autre) throw new Error(`M${r.id} est déjà rattachée à ${autre.individu_id} : détache-la d'abord`);
    if (!tous(a, "SELECT 1 FROM rattachements WHERE mention_id=? AND individu_id=? AND statut<>'ecarte'", r.id, id).length)
      inserer(a.db, 'rattachements', { mention_id: r.id, individu_id: id, ...suivi(id, r, statut, origine) });
  }
}

/** Remarques « À revoir » pas encore suivies d'un nouveau dossier à valider. */
export const remarques = (a) => tous(a, `SELECT d.individu_id id,d.commentaire,d.le FROM decisions d JOIN decisions_avant v ON v.decision_id=d.id JOIN dossiers s ON s.individu_id=d.individu_id
  WHERE d.decision='a_revoir' AND v.annulee IS NULL AND s.ouvert=0 AND d.id=(SELECT max(x.id) FROM decisions x JOIN decisions_avant y ON y.decision_id=x.id WHERE x.individu_id=d.individu_id AND y.annulee IS NULL) ORDER BY d.id`);

const TOUS = ['valide', 'a_valider', 'en_cours'];
const CHAMPS = ['avis', 'preuves', 'doutes', 'contradictions', 'homonymes', 'leve'];

/** Enregistre un dossier de proposition. Renvoie {id, pret}. */
export function enregistrerDossier(a, d) {
  return geste(a, () => {
    const existe = d.id ? individu(a, d.id) : null, id = d.id ?? randomUUID(), pret = d.pret ?? !!d.avis;
    if (pret && (!d.avis || !d.preuves)) throw new Error('Une fiche à valider demande au moins « avis » et « preuves »');
    if (!existe) inserer(a.db, 'individus', { id, nom: d.nom, prenoms: d.prenoms, sexe: d.sexe, statut: 'en_cours' });
    else {
      // Un individu validé garde son identité ; un champ encore vide peut être rempli, et passe par la fiche.
      const arb = lireArbitrages(a), avant = tous(a, 'SELECT nom,prenoms FROM individus WHERE id=?', id)[0], choisi = (c) => c !== 'sexe' && nomChoisi(arb, id, c) != null;
      const force = ['nom', 'prenoms'].find((c) => choisi(c) && d[c] !== undefined && ![existe[c], avant[c]].includes(d[c]));
      if (force) throw new Error(`${force} retenu sur la fiche : « ${existe[force]} ». Il ne se modifie plus par un dossier : laisse un commentaire à l’utilisateur.`);
      const maj = ['nom', 'prenoms', 'sexe'].filter((c) => d[c] !== undefined && d[c] !== existe[c] && !choisi(c));
      // Un nom déjà établi se complète si un acte qui lui est rattaché porte le nouveau.
      const portent = (c) => c === 'sexe' ? [] : [...(d.mentions ?? []).map((m) => m.id), ...tous(a, "SELECT mention_id id FROM rattachements WHERE individu_id=? AND statut<>'ecarte'", id).map((m) => m.id)].map((m) => lireMention(a, m)).filter((m) => m && plat(m[c]) === plat(d[c]));
      const refus = maj.filter((c) => existe.statut === 'valide' && existe[c] && !portent(c).length);
      if (refus.length) throw new Error(`Individu validé : ${refus.join(', ')} ne se modifie pas sans un acte qui le dit. Propose un fait NOM ou rouvre la fiche.`);
      // Déjà jugé juste par l’utilisateur sur cet acte : rien à lui redemander. Sinon le nom attend que l'acte soit validé.
      const verif = lireVerifications(a), acquis = (c) => existe.statut !== 'valide' || portent(c).some((m) => verif(m.acte_id, `mention/${m.id}/identite`, valeurIdentite(m)) === 'valide');
      const faits = maj.filter((c) => !acquis(c)).map((c) => ({ type: 'IDENTITE', valeur: `${c}=${d[c]}`, ...(portent(c).length ? { confiance: 'prouve', sources: [...new Set(portent(c).map((m) => m.acte_id))] } : { confiance: d.confiance ?? 'probable', sources: d.sources }) }));
      for (const c of maj.filter(acquis)) a.db.prepare(`UPDATE individus SET ${c}=? WHERE id=?`).run(d[c], id);
      if (faits.length) d = { ...d, faits: [...(d.faits ?? []), ...faits] };
      vider(a, id, "statut='propose'");
    }
    ecrire(a, id, d, 'propose', null);
    const ancien = tous(a, 'SELECT * FROM dossiers WHERE individu_id=?', id)[0];
    const statut = existe?.statut === 'valide' ? 'valide' : pret ? 'a_valider' : 'en_cours';
    a.db.prepare('UPDATE individus SET statut=? WHERE id=?').run(statut, id);
    const nature = statut !== 'valide' ? 'nouveau' : d.contradiction || (ancien?.ouvert && ancien.nature === 'contradiction') ? 'contradiction' : 'complement';
    if (nature === 'contradiction' && !existe.signale) a.db.prepare('UPDATE individus SET signale=? WHERE id=?').run(d.contradictions ?? d.avis, id);
    a.db.prepare(`INSERT INTO dossiers(individu_id,nature,${CHAMPS},ouvert) VALUES(?,?,?,?,?,?,?,?,?)
      ON CONFLICT DO UPDATE SET nature=excluded.nature,ouvert=excluded.ouvert,${CHAMPS.map((c) => `${c}=excluded.${c}`)}`).run(id, nature, ...CHAMPS.map((c) => d[c] ?? null), Number(pret));
    return { id, pret };
  });
}

/**
 * Ajoute à une personne ce qu'un acte apporte, sans rien retirer de ce qui est déjà proposé, ni toucher à son nom, à son statut ou à son avis. Sans id : crée un candidat.
 * N'écrit pas la fiche Markdown : appelle `ecrireFicheIndividu` une fois la transaction finie.
 * @returns {string} id
 */
export function completer(a, { id, nom, prenoms, sexe, ...ajout }) {
  return geste(a, () => {
    if (id) { if (individu(a, id).statut === 'rejete') throw new Error(`Individu rejeté par l’utilisateur : ${id}`); }
    else {
      if (!nom && !prenoms) throw new Error('Une nouvelle personne demande un nom ou un prénom');
      id = randomUUID(); inserer(a.db, 'individus', { id, nom, prenoms, sexe, statut: 'en_cours' }); inserer(a.db, 'dossiers', { individu_id: id, nature: 'nouveau', ouvert: 0 });
    }
    ecrire(a, id, ajout, 'propose', null, true);
    return id;
  });
}

/**
 * Un acte cité pour une date qu'il n'écrit pas : il passe à celle qu'il donne, et sa page le dit. L'ancienne date garde ses autres sources ; sans aucune, elle est écartée. Jugée sur l'ancienne date, la donnée est à juger de nouveau.
 * @param {{individu:string, acte:number, type:string, de:string, date:string, lieu?:string}} o de : la date affichée à tort ; date et lieu : ce que l'acte écrit
 */
export function deplacerSource(a, { individu: id, acte, type, de, date, lieu }) {
  return geste(a, () => {
    const l = tous(a, "SELECT * FROM faits WHERE individu_id=? AND type=? AND date=? AND statut<>'ecarte' AND id IN (SELECT cible_id FROM sources WHERE cible='faits' AND acte_id=?)", id, type, de, acte); if (!l.length) throw new Error(`A${acte} n’est pas cité pour cette date`);
    for (const f of l) { a.db.prepare("DELETE FROM sources WHERE cible='faits' AND cible_id=? AND acte_id=?").run(f.id, acte); if (!tous(a, "SELECT 1 FROM sources WHERE cible='faits' AND cible_id=?", f.id).length) a.db.prepare("UPDATE faits SET statut='ecarte' WHERE id=?").run(f.id); }
    // La même date sans lieu, d'après un acte qui le donne aussi : une seule valeur, pas deux.
    const meme = tous(a, "SELECT * FROM faits WHERE individu_id=? AND type=? AND date=? AND statut<>'ecarte' ORDER BY id", id, type, date).find((f) => !f.lieu || plat(f.lieu) === plat(lieu)), commune = lieu?.split(/[,(]/)[0].trim();
    if (meme && !meme.lieu && lieu) { const actes = tous(a, "SELECT acte_id n FROM sources WHERE cible='faits' AND cible_id=?", meme.id); if (actes.every(({ n }) => n && chercheur(lireActe(a, n).texte).lieu(commune).length)) { a.db.prepare('UPDATE faits SET lieu=? WHERE id=?').run(lieu, meme.id); meme.lieu = lieu; } }
    completer(a, { id, faits: [{ type, date, lieu: meme ? meme.lieu : lieu, valeur: meme?.valeur, confiance: l[0].confiance === 'declare' ? 'probable' : l[0].confiance, sources: [acte] }] });
  });
}

/**
 * L'utilisateur corrige ce que l'acte dit d'une donnée de la fiche : l'acte passe à la nouvelle valeur ; l'ancienne garde ses autres sources ou, sans aucune, est écartée.
 * @param {{acte:number, cle:string, valeur:string, date?:string, lieu?:string, texte?:string}} o cle et valeur : la donnée affichée (« fait/… »)
 * @returns {string} sa nouvelle valeur
 */
export function corrigerFait(a, { acte, cle, valeur, ...neuf }) {
  const [, qui, type] = cle.split('/'), cite = "statut<>'ecarte' AND id IN (SELECT cible_id FROM sources WHERE cible='faits' AND acte_id=?)", net = (t) => String(t ?? '').trim() || null;
  const couples = tous(a, 'SELECT id,a,b FROM unions').filter((u) => cleUnion(u) === `union/${qui}`).map((u) => u.id), l = tous(a, `SELECT * FROM faits WHERE type=? AND ${cite}`, type, acte).filter((f) => (f.individu_id === qui || couples.includes(f.union_id)) && valeurFait(f) === valeur);
  if (!l.length) throw Object.assign(new Error('Cette donnée a changé depuis l’affichage : recharge la page.'), { code: 'perimee' });
  const o = { date: net(neuf.date), lieu: net(neuf.lieu), valeur: net(neuf.texte) }; if (!o.date && !o.lieu && !o.valeur) throw new Error('Une date, un lieu ou une valeur est nécessaire.'); if (valeurFait(o) === valeur) throw new Error('Rien n’a changé.');
  return geste(a, () => {
    for (const f of l) {
      a.db.prepare("DELETE FROM sources WHERE cible='faits' AND cible_id=? AND acte_id=?").run(f.id, acte); if (!tous(a, "SELECT 1 FROM sources WHERE cible='faits' AND cible_id=?", f.id).length) a.db.prepare("UPDATE faits SET statut='ecarte' WHERE id=?").run(f.id);
      ajouterFait(a, f.porteur, f.union_id ? { union_id: f.union_id } : { individu_id: f.individu_id }, { type, ...o, confiance: f.confiance === 'declare' ? 'probable' : f.confiance, sources: [acte] }, 'propose', null, true);
    }
    return valeurFait(o);
  });
}
/** Personne déclarée par l’utilisateur : validée d'office, non prouvée. Réécrite à chaque import de même origine. */
export function declarer(a, d) {
  return geste(a, () => {
    let i = tous(a, 'SELECT * FROM individus WHERE origine=?', d.origine)[0];
    if (!i) { i = { id: randomUUID() }; inserer(a.db, 'individus', { id: i.id, nom: d.nom || null, prenoms: d.prenoms || null, sexe: d.sexe, statut: 'valide', origine: d.origine }); }
    // Un nom vide dans la déclaration n'efface pas un nom établi depuis.
    else a.db.prepare('UPDATE individus SET nom=coalesce(?,nom),prenoms=coalesce(?,prenoms),sexe=coalesce(?,sexe) WHERE id=?').run(d.nom || null, d.prenoms || null, d.sexe ?? null, i.id);
    if (d.vider) viderDeclaration(a, i.id);
    ecrire(a, i.id, d, 'valide', 'declaration');
    return i.id;
  });
}

/** Tout ce que l’utilisateur doit juger pour cet individu : sert au contenu de la fiche et à sa version. */
export function dossier(a, id) {
  const i = individu(a, id), avecSources = (t, l) => l.map((x) => ({ ...x, sources: tous(a, 'SELECT acte_id acte,libelle FROM sources WHERE cible=? AND cible_id=? ORDER BY acte_id,libelle', t, x.id) }));
  const pris = "statut<>'ecarte'";
  const unions = avecSources('unions', tous(a, `SELECT * FROM unions WHERE (a=? OR b=?) AND ${pris} ORDER BY id`, id, id))
    .map((u) => ({ ...u, conjoint: u.a === id ? u.b : u.a, faits: avecSources('faits', tous(a, `SELECT * FROM faits WHERE union_id=? AND ${pris} ORDER BY id`, u.id)) }));
  return {
    individu: i, dossier: tous(a, 'SELECT * FROM dossiers WHERE individu_id=?', id)[0] ?? null,
    faits: avecSources('faits', tous(a, `SELECT * FROM faits WHERE individu_id=? AND ${pris} ORDER BY id`, id)), unions,
    filiations: avecSources('filiations', tous(a, `SELECT * FROM filiations WHERE (enfant=? OR parent=?) AND ${pris} ORDER BY id`, id, id)),
    mentions: tous(a, `SELECT * FROM rattachements WHERE individu_id=? AND ${pris} ORDER BY mention_id`, id).map((r) => ({ ...r, mention: lireMention(a, r.mention_id) })),
  };
}

/** Individu à qui une mention est rattachée, ou null. */
export const porteurDe = (a, mention) => tous(a, "SELECT individu_id id FROM rattachements WHERE mention_id=? AND statut<>'ecarte'", mention)[0]?.id ?? null;

/** Actes utilisés par un dossier, sans doublon. */
export const actesDe = (d) => [...new Set([...[...d.faits, ...d.filiations, ...d.unions, ...d.unions.flatMap((u) => u.faits)].flatMap((x) => x.sources.map((s) => s.acte)), ...d.mentions.map((m) => m.mention?.acte_id)].filter(Boolean))].sort((x, y) => x - y);

/** Pourquoi un acte reste candidat ; null si tout est lu, ou si l'impossibilité est expliquée. */
export function manque(x) {
  if (!x || x.sans_transcription) return null;
  if (!x.texte?.trim()) return 'sans transcription';
  if (x.lecture !== 'complete') return 'transcription partielle';
  return x.langue && x.langue !== 'français' && !x.traduction?.trim() ? 'sans traduction' : null;
}
/** @returns {string[]} documents de cette personne encore à transcrire */
export const aTranscrire = (a, id) => actesDe(dossier(a, id)).map((n) => [n, manque(lireActe(a, n))]).filter(([, m]) => m).map(([n, m]) => `A${n} ${m}`);

export function ascendants(a, id) {
  const vus = new Set(), file = [id];
  while (file.length) for (const { parent } of tous(a, "SELECT parent FROM filiations WHERE enfant=? AND statut<>'ecarte'", file.pop())) if (!vus.has(parent) && parent !== id) { vus.add(parent); file.push(parent); }
  return [...vus];
}

export function changerStatut(a, porteur, de, vers, motif) {
  for (const t of LIENS) a.db.prepare(`UPDATE ${t} SET statut=?,motif=coalesce(?,motif) WHERE porteur=? AND statut=?`).run(vers, motif ?? null, porteur, de);
}
/** Applique les champs d'identité proposés pour un individu déjà validé dont le champ était vide. */
export function appliquerIdentite(a, id) {
  for (const f of tous(a, "SELECT valeur FROM faits WHERE individu_id=? AND type='IDENTITE' AND statut='propose'", id)) {
    const [c, ...v] = f.valeur.split('=');
    if (['nom', 'prenoms', 'sexe'].includes(c)) a.db.prepare(`UPDATE individus SET ${c}=? WHERE id=?`).run(v.join('='), id);
  }
}

/**
 * Tout l'arbre en mémoire, pour les modules qui calculent. Les éléments écartés n'y sont jamais.
 * Chaque source { acte } porte « verif » : 'valide' ou 'conteste' si l’utilisateur a vérifié la donnée sur cet acte.
 * Une affectation refusée par l’utilisateur retire l'acte à cette personne, avec ce qui ne tient que par lui. « brut » : garde tout, pour la page de l'acte.
 * @param {string[]} statuts par défaut ['valide'] : individus validés et leurs seuls éléments validés.
 */
export function lireIndividus(a, statuts = ['valide'], { brut = false } = {}) {
  const arb = lireArbitrages(a), elements = statuts.length === 1 && statuts[0] === 'valide' ? ['valide'] : ['valide', 'propose'];
  const dans = (l) => l.map(() => '?').join(',');
  const individus = tous(a, `SELECT id,nom,prenoms,sexe,statut,signale FROM individus WHERE statut IN (${dans(statuts)}) ORDER BY cree,rowid`, ...statuts).map((i) => appliquerNoms(arb, { ...i, faits: [] }));
  const index = new Map(individus.map((i) => [i.id, i]));
  const src = Map.groupBy(tous(a, 'SELECT * FROM sources'), (s) => `${s.cible}:${s.cible_id}`);
  const lire = (t, cols) => tous(a, `SELECT id,${cols},confiance,statut,note FROM ${t} WHERE statut IN (${dans(elements)}) ORDER BY id`, ...elements)
    .map((x) => ({ ...x, sources: (src.get(`${t}:${x.id}`) ?? []).map((s) => s.acte_id ? { acte: s.acte_id } : { libelle: s.libelle }) }));
  const refus = brut ? new Set() : refusees(a), garder = (x, ...ids) => { if (!refus.size) return true; const l = x.sources.filter((s) => !s.acte || !ids.some((id) => refus.has(`${s.acte}|${id}`))); if (!l.length && x.sources.length) return false; x.sources = l; return true; };
  const verif = lireVerifications(a), marquer = (x, cle, valeur) => poserVerif(verif, x, cle, valeur);
  // Avant d'écarter un conjoint hors de la sélection : la clé nomme toujours le couple entier.
  const couples = new Map(tous(a, 'SELECT id,a,b FROM unions').map((u) => [u.id, u]));
  const unions = lire('unions', 'a,b').map((u) => marquer(u, cleUnion(u), 'couple')).filter((u) => (index.has(u.a) || index.has(u.b)) && garder(u, u.a, u.b))
    .map((u) => ({ ...u, a: index.has(u.a) ? u.a : null, b: index.has(u.b) ? u.b : null, faits: [] }));
  const parUnion = new Map(unions.map((u) => [u.id, u]));
  for (const f of lire('faits', 'individu_id,union_id,type,date,lieu,valeur')) if (f.type !== 'IDENTITE' && garder(f, ...(f.individu_id ? [f.individu_id] : [couples.get(f.union_id)?.a, couples.get(f.union_id)?.b]))) marquer(f, cleFait(f.individu_id ?? couples.get(f.union_id), f), valeurFait(f)) && (index.get(f.individu_id) ?? parUnion.get(f.union_id))?.faits.push(f);
  // Une filiation proposée en double d'une filiation validée ne compte qu'une fois.
  const vues = new Map();
  for (const f of lire('filiations', 'enfant,parent,role,nature')) if (index.has(f.enfant) && index.has(f.parent) && garder(f, f.enfant, f.parent)) {
    marquer(f, cleLien(f), valeurLien(f));
    const k = `${f.enfant}|${f.parent}|${f.nature}`; if (vues.get(k)?.statut !== 'valide' || f.statut === 'valide') vues.set(k, f);
  }
  // Le nom se vérifie sur les actes où la personne est citée sous ce nom ; à défaut, sur ceux qui l'écrivent autrement (« Joannes » pour Jean).
  const autrement = new Map();
  for (const m of tous(a, `SELECT r.individu_id,r.mention_id FROM rattachements r WHERE r.statut IN (${dans(elements)}) ORDER BY r.mention_id`, ...elements)) {
    const i = index.get(m.individu_id), x = i && lireMention(a, m.mention_id); if (!x || refus.has(`${x.acte_id}|${i.id}`)) continue;
    for (const c of ['nom', 'prenoms']) if (x[c] && i[c]) {
      const v = verif(x.acte_id, `mention/${x.id}/identite`, valeurIdentite(x)), s = { acte: x.acte_id, ...(v && { verif: v }) };
      if (plat(x[c]) === plat(i[c])) ((i.identite ??= {})[c] ??= []).push(s); else autrement.set(`${i.id}|${c}`, [...(autrement.get(`${i.id}|${c}`) ?? []), { ...s, ecrit: x[c] }]);
    }
  }
  for (const [k, l] of autrement) { const [id, c] = k.split('|'), i = index.get(id); if (!i.identite?.[c]) (i.identite ??= {})[c] = l; }
  if (!brut) {
    // Une lecture partielle ne voit pas toutes les valeurs : ce qui est caduc se juge sur l'arbre entier, lu seulement si Claude a fait un choix.
    let entier = null; const presence = (i, r) => { if (statuts.length >= TOUS.length) return i.presence[r]; entier ??= new Map(lireIndividus(a, TOUS).individus.map((x) => [x.id, x.presence])); return entier.get(i.id)?.[r]; };
    for (const i of individus) retenir(a, arb, i, presence);
  }
  return { individus, unions, filiations: [...vues.values()] };
}

/** Une personne avec ce que ses actes écrivent de son nom, et les sujets de sa fiche : de quoi arbitrer. */
function pourArbitrer(a, id) {
  const { individus, unions, filiations } = lireIndividus(a, TOUS), i = individus.find((x) => x.id === id); if (!i) throw new Error(`Individu rejeté ou inconnu : ${id}`);
  const refus = refusees(a), u = unions.filter((x) => x.a === id || x.b === id); i.ecrits = dossier(a, id).mentions.map((m) => m.mention).filter((m) => m && !refus.has(`${m.acte_id}|${id}`));
  i.sujets = new Map([...i.faits.map((f) => [sujetDe(id, f), f]), ...filiations.filter((f) => f.enfant === id || f.parent === id).map((f) => [sujetDe(null, f), f]), ...u.map((x) => [sujetDe(null, x), x]), ...u.flatMap((x) => x.faits.filter((f) => f.type !== 'MARIAGE').map((f) => [sujetDe(x, f), f]))]); return i;
}
/** Retient, saisit, met en doute ou justifie une donnée de la fiche (décisions 029 et 031). */
export const arbitrer = (a, id, o, auteur = 'Claude') => poserArbitrage(a, pourArbitrer(a, id), o, auteur);
export const arbitragesDe = (a, id) => lireArbitragesDe(a, pourArbitrer(a, id));
/** Les données de sa fiche, une par sujet. */
export const sujetsDe = (a, id) => pourArbitrer(a, id).sujets;
