// Corriger un acte depuis sa page : écrire chez « lecture » et « validation », juger du même geste ce que l'utilisateur vient d'écrire, et dire ce qui est à revérifier.
import { geste } from '../../audit/contrat.js';
import { inserer } from '../../../commun/base.js';
import { plat } from '../../../commun/noms.js';
import { chercheur } from '../../../commun/passages.js';
import { ecart } from '../../../commun/reflux.js';
import { lireActe, lireReperes, situer } from '../../memoire/contrat.js';
import { corrigerActe, corrigerPersonne, donneesLues, enregistrerDonnee, placer, retirerDonnee, retirerLien } from '../../lecture/contrat.js';
import { affecter as rattacher, corrigerFait, ecrireFicheIndividu, informations, verifier as juger } from '../../validation/contrat.js';
import { EVENEMENTS, jourDe, jourEcrit } from './contexte.js';
import { anomalies, reprendre } from './report.js';

const refus = (texte, code = 'invalide') => Object.assign(new Error(texte), { code }), PERIMEE = 'Cette donnée a changé depuis l’affichage. Rien n’a été enregistré : recharge la page.';
/** Un refus écrit pour l'utilisateur lui revient ; un défaut du programme reste une erreur. */
const clair = (faire) => { try { return faire(); } catch (e) { if (e.constructor === Error && !e.code) e.code = 'invalide'; throw e; } };
const donneesDe = (i) => i.groupes.flatMap((g) => g.donnees.map((d) => ({ ...d, nom: g.nom, individu: g.individu, mention: g.mention })));
const toutes = (a, acte) => donneesDe(informations(a, acte));
const fiches = (a, acte) => { for (const g of informations(a, acte).groupes) if (g.individu) ecrireFicheIndividu(a, g.individu); };
const oublier = (a, acte, cle) => a.db.prepare('DELETE FROM a_reverifier WHERE acte_id=? AND cle=?').run(acte, cle).changes;
/** L'utilisateur vient d'écrire ces données : elles sont justes. Claude, lui, ne juge jamais. */
function confirmerNeuves(a, acte, avant, cles, auteur) {
  if (auteur !== 'Utilisateur') return; const vues = new Set(avant.map((d) => `${d.cle}|${d.valeur}`)), l = toutes(a, acte).filter((d) => cles.includes(d.cle) && !d.etat && !d.suspendu && !vues.has(`${d.cle}|${d.valeur}`));
  if (l.length) juger(a, acte, l.map(({ cle, valeur }) => ({ cle, valeur, decision: 'valide' })));
}

/** Les jugements de la page. Juger une donnée à revérifier, c'est l'avoir revérifiée. */
export const verifier = (a, acte, decisions) => geste(a, () => { const r = juger(a, acte, decisions); for (const d of decisions) if (d.decision) oublier(a, acte, d.cle); return r; });

/**
 * Corrige la transcription, la traduction, les doutes. Ce que l'utilisateur avait validé le reste ; les données dont le passage a changé, et elles seules, sont à revérifier (L7).
 * @param {object} c voir lecture.corrigerActe @returns {number} combien de données à revérifier
 */
export function corrigerTexte(a, acte, c, auteur = 'Claude') {
  return clair(() => { const n = geste(a, () => {
    const avant = toutes(a, acte), vieux = lireActe(a, acte), dites = new Map(donneesLues(a, vieux).filter((d) => d.id).map((d) => [d.id, d])), r = corrigerActe(a, acte, c, auteur), l = [];
    // Déjà portée sur la fiche : c'est sa ligne à elle qui est à revérifier, si elle a été jugée.
    for (const d of r.changees) { const sur = ligneDe(avant, dites.get(d.id)); if (!sur) l.push({ cle: `lue/${d.id}`, avant: d.avant, apres: d.apres }); else if (sur.etat && !l.some((y) => y.cle === sur.cle)) l.push({ cle: sur.cle, avant: d.avant, apres: d.apres, quoi: `${sur.nom}, ${sur.libelle.toLowerCase()}` }); }
    const x = lireActe(a, acte), jugee = avant.find((d) => d.cle === 'acte/traduction')?.etat, change = r.suivre && jugee && c.traduction === undefined && ecart(vieux.texte ?? '', x.texte);
    // L'original change, pas sa traduction : c'est elle qu'il faut relire. La corriger dira ensuite les âges et les dates touchés.
    if (r.suivreTraduction) oublier(a, acte, 'acte/traduction');
    if (change) l.push({ cle: 'acte/traduction', ...change, quoi: 'Traduction' });
    // « personne » s'appuie sur les mêmes mots que le nom dans l'acte : dit une fois. Une donnée jamais jugée se vérifie de toute façon.
    for (const d of avant) if (d.etat && !d.miroir && !/^acte\/(texte|traduction)$/.test(d.cle) && !d.cle.endsWith('/personne') && !l.some((y) => y.cle === d.cle)) {
      const [suivre, champ, ou] = d.passages.length ? [r.suivre, 'texte', d.passages] : [r.suivreTraduction, 'traduction', d.traduits ?? []], p = suivre && ou.map(([i, f]) => [suivre(i, f), i, f]).find(([q]) => !q || q.change); if (!p) continue; const [q, i, f] = p;
      l.push({ cle: d.cle, avant: vieux[champ].slice(i, f), apres: q && x[champ].slice(q.debut, q.fin), quoi: `${d.nom}, ${d.libelle.toLowerCase()}` });
    }
    const lues = new Map(lecturesDe(a, acte).map((d) => [d.cle, d.quoi]));
    for (const y of l) { const deja = a.db.prepare('SELECT avant FROM a_reverifier WHERE acte_id=? AND cle=?').get(acte, y.cle); oublier(a, acte, y.cle); inserer(a.db, 'a_reverifier', { acte_id: acte, quoi: lues.get(y.cle) ?? 'Donnée lue', ...y, avant: deja?.avant ?? y.avant, auteur }); }
    if (auteur === 'Utilisateur') { const jugees = new Set(avant.filter((d) => d.etat).map((d) => d.cle)); confirmerNeuves(a, acte, avant, ['acte/texte', 'acte/traduction'].filter((k) => jugees.has(k)), auteur); }
    return l.length;
  }); fiches(a, acte); return n; });
}

const CHAMP = { AGE: 'age', METIER: 'metier', LIEU: 'lieu' }, DOUBLE = { METIER: 'metier', RESIDENCE: 'lieu' };
/**
 * Corrige une donnée de la page. L'utilisateur vient de la lire : elle est juste du même geste.
 * @param {{cle:string, valeur?:string, date?:string, lieu?:string, texte?:string, passage?:string, role?:string, nom?:string, prenoms?:string, sexe?:string, statut?:string, motif?:string}} o cle et valeur : ce que la page affiche ; le reste : ce que dit l'acte
 */
export function corriger(a, acte, { cle, valeur, ...o }, auteur = 'Claude') {
  return clair(() => { geste(a, () => {
    const avant = toutes(a, acte), touchees = [cle], [genre, id, champ] = String(cle).split('/');
    if (genre === 'lue') {
      const d = donneesLues(a, lireActe(a, acte)).find((y) => y.id === +id); if (!d) throw refus(PERIMEE, 'perimee');
      enregistrerDonnee(a, { acte, mention: d.mention, nature: d.nature, statut: o.statut ?? 'lue', date: o.date || undefined, lieu: o.lieu || undefined, valeur: o.texte || undefined, passage: o.passage || (d.passage && [lireActe(a, acte)].some((y) => [y.texte, y.traduction].some((t) => t?.includes(d.passage))) && !o.date ? d.passage : undefined), motif: o.motif }, auteur);
    } else {
      const d = avant.find((y) => y.cle === cle && y.valeur === valeur); if (!d) throw refus(PERIMEE, 'perimee');
      if (genre === 'acte' && ['date', 'lieu'].includes(id)) corrigerActe(a, acte, { [id]: o.texte ?? o[id] }, auteur);
      else if (genre === 'mention' && champ === 'identite') corrigerPersonne(a, acte, +id, { role: o.role, nom: o.nom, prenoms: o.prenoms, sexe: o.sexe });
      else if (genre === 'mention' && ['age', 'metier', 'lieu', 'note'].includes(champ)) corrigerPersonne(a, acte, +id, { [champ]: o.texte ?? '' });
      else if (genre === 'fait') {
        const x = lireActe(a, acte), miennes = new Set(avant.filter((y) => y.cle === cle).map((y) => y.mention)); corrigerFait(a, { acte, cle, valeur, ...o });
        // Le métier ou le domicile est aussi écrit sur la personne citée : la même erreur ne doit pas y rester.
        const [, lieu, ancien] = valeur.split('|'), k = DOUBLE[champ]; if (k) for (const m of x.mentions) { const neuf = k === 'metier' ? o.texte : o.texte || o.lieu; if (miennes.has(m.id) && m[k] && neuf && plat(m[k]) === plat(ancien || lieu) && plat(neuf) !== plat(m[k])) { corrigerPersonne(a, acte, m.id, { [k]: neuf }); touchees.push(`mention/${m.id}/${k}`); } }
        for (const d of donneesLues(a, x)) if (d.id && miennes.has(d.mention) && d.nature === champ) { oublier(a, acte, `lue/${d.id}`); const p = passageDe(x, o); if (p && (o.date || o.texte)) enregistrerDonnee(a, { acte, mention: d.mention, nature: champ, date: o.date || undefined, lieu: o.lieu || undefined, valeur: o.texte || undefined, passage: p }, auteur); else retirerDonnee(a, d.id); }
      } else throw refus('Un lien se corrige par la personne : choisis-en une autre, ou dis « Faux ».');
    }
    oublier(a, acte, cle); confirmerNeuves(a, acte, avant, touchees, auteur);
  }); fiches(a, acte); });
}
/** Le passage donné, ou celui qui écrit cette date ou cette valeur dans le texte. */
function passageDe(x, { passage, date, texte }) {
  if (passage) return passage; if (date) return jourDe(date) === null ? null : jourEcrit(x, date);
  return texte && [x.texte, x.traduction].some((t) => t?.includes(texte)) ? texte : null;
}

/**
 * Une donnée que personne n'avait relevée, ou une personne oubliée (sans « mention »). Portée sur la fiche si la personne y est, sauf si la fiche dit autre chose : l'utilisateur arbitre alors dans « À résoudre ».
 * @param {{mention?:number, nature?:string, statut?:string, date?:string, lieu?:string, valeur?:string, vers?:number, passage?:string, motif?:string, role?:string, nom?:string, prenoms?:string}} o
 */
export function ajouter(a, acte, { mention, nature, statut = 'lue', valeur, ...o }, auteur = 'Claude') {
  return clair(() => {
    if (mention == null) return geste(a, () => { const avant = toutes(a, acte), m = corrigerPersonne(a, acte, null, o), k = ['identite', 'age', 'metier', 'lieu', 'note'].map((c) => `mention/${m}/${c}`); confirmerNeuves(a, acte, avant, k, auteur); return m; });
    const lue = ['lue', 'incertaine'].includes(statut), champ = lue && CHAMP[nature];
    geste(a, () => {
      const avant = toutes(a, acte);
      if (champ) { if (!valeur?.trim()) throw refus('Écris ce que dit l’acte.'); corrigerPersonne(a, acte, mention, { [champ]: valeur }); confirmerNeuves(a, acte, avant, [`mention/${mention}/${champ}`], auteur); }
      else enregistrerDonnee(a, { acte, mention, nature, statut, date: o.date || undefined, lieu: o.lieu || undefined, valeur: valeur || undefined, ...(o.vers != null && { vers: o.vers }), passage: o.passage || undefined, motif: o.motif }, auteur);
    });
    // Un report refusé (un second père, par exemple) ne défait pas la lecture : il reste à résoudre.
    if (lue) for (const y of anomalies(a, { acte })) if (y.regle === 'L4' && y.mention === mention && (y.nature === nature || (o.vers != null && ['PERE', 'MERE'].includes(y.nature))) && (!y.fiche || y.memeJour)) try { reprendre(a, y, auteur); } catch (e) { if (e.code !== 'invalide') throw e; }
    fiches(a, acte); return mention;
  });
}
/** Retire une réponse ou un lien écrit à part. Une donnée de la fiche se dit « Fausse » : elle ne s'efface pas. @param {string} cle « lue/12 » ou « dit/12 » */
export const retirer = (a, acte, cle) => clair(() => {
  const d = lecturesDe(a, acte).find((y) => y.cle === cle && y.retirable); if (!d) throw refus(PERIMEE, 'perimee');
  geste(a, () => { oublier(a, acte, cle); (cle.startsWith('lue/') ? retirerDonnee : retirerLien)(a, +cle.split('/')[1]); });
});
/** Relue après une correction du texte : toujours juste. */
export const confirmer = (a, acte, cle) => { if (!geste(a, () => oublier(a, acte, cle))) throw refus(PERIMEE, 'perimee'); };

/**
 * Une autre personne de l'arbre, ou aucune. L'utilisateur seul le décide. Ce que l'acte disait de l'événement reste dans l'acte, prêt à être repris sur la bonne fiche.
 * @param {string|null} individu
 */
export function affecter(a, acte, mention, individu, auteur = 'Utilisateur') {
  if (auteur !== 'Utilisateur') throw refus('L’utilisateur seul dit de qui parle un acte.');
  return clair(() => {
    const x = lireActe(a, acte); if (!x?.mentions.some((m) => m.id === mention)) throw refus(PERIMEE, 'perimee');
    const avant = toutes(a, acte), cle = `mention/${mention}/personne`, d = avant.find((y) => y.cle === cle); if ((d?.valeur ?? null) === individu) throw refus('C’est déjà cette personne.');
    geste(a, () => {
      const lues = donneesLues(a, x).filter((y) => y.mention === mention);
      if (d) for (const f of avant) { const [genre, qui, type] = f.cle.split('/'); if (genre !== 'fait' || qui !== d.valeur || !EVENEMENTS.includes(type) || lues.some((y) => y.nature === type)) continue; const [date, lieu] = f.valeur.split('|'), p = passageDe(x, { date }); if (p) enregistrerDonnee(a, { acte, mention, nature: type, date, lieu: lieu || undefined, passage: p }, auteur); }
      if (d) juger(a, acte, [{ cle, valeur: d.valeur, decision: 'conteste' }]);
      rattacher(a, mention, individu); if (individu) juger(a, acte, [{ cle, valeur: individu, decision: 'valide' }]);
    });
    fiches(a, acte); if (d) ecrireFicheIndividu(a, d.valeur);
  });
}

/** Données de la page dont le passage a été corrigé depuis leur jugement. */
export const aReverifier = (a, acte) => a.db.prepare('SELECT cle,quoi,avant,apres FROM a_reverifier WHERE acte_id=? ORDER BY id').all(acte).map((x) => ({ ...x }));

const MOTS = { PERE: 'père', MERE: 'mère', BAPTEME: 'baptême', DECES: 'décès', METIER: 'métier', LIEU: 'domicile', AGE: 'âge', LIEU_NAISSANCE: 'lieu de naissance', MARGE: 'mention marginale', CONTRAT: 'contrat de mariage' };
const STATUT = { incertaine: 'lecture incertaine', illisible: 'illisible', lacune: 'page incomplète', absente: 'l’acte n’en dit rien', sans_objet: 'sans objet' };
/** La ligne de la page qui montre déjà cette donnée lue : le même lien, ou le même événement à la même date. */
const ligneDe = (page, d) => page.find((y) => y.mention === d.mention && (d.vers ? /^lien/.test(y.cle) && ['Fils de', 'Fille de', 'Enfant de'].includes(y.libelle) && y.vers === page.find((z) => z.mention === d.vers && z.individu)?.individu
  : !!d.date && y.cle.startsWith('fait/') && y.cle.endsWith(`/${d.nature}`) && (y.valeur.split('|')[0] === d.date || (jourDe(d.date) !== null && jourDe(y.valeur.split('|')[0]) === jourDe(d.date)))));
/** Ce que l'acte dit et que les données de la page ne montrent pas déjà : réponses écrites, absences comprises. */
export function lecturesDe(a, acte, i = informations(a, acte)) {
  const x = lireActe(a, acte), page = donneesDe(i), { blocs } = lireReperes(a, acte), nommer = (id) => { const m = x.mentions.find((y) => y.id === id); return [m?.prenoms, m?.nom].filter(Boolean).join(' ') || m?.role || 'personne retirée'; };
  return donneesLues(a, x).filter((d) => (d.id || d.lien) && !ligneDe(page, d)).map((d) => {
    const libelle = MOTS[d.nature] ?? d.nature.toLowerCase().replace(/_/g, ' '), p = placer(x.texte, d.passage), t = p ? null : placer(x.traduction, d.passage);
    return { cle: d.id ? `lue/${d.id}` : `dit/${d.lien}`, id: d.id ?? null, retirable: true, mention: d.mention, nature: d.nature, libelle, quoi: `${nommer(d.mention)}, ${libelle}`, statut: d.statut, dit: STATUT[d.statut] ?? null, date: d.date ?? null, lieu: d.lieu ?? null, valeur: d.valeur ?? null, vers: d.vers ? nommer(d.vers) : null, passage: d.passage ?? null, motif: d.motif ?? null, auteur: d.auteur, passages: p ? [p] : [], ...(t && { traduits: [t] }), zones: p ? situer(x.texte, blocs, ...p) : [] };
  });
}
