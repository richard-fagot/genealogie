// Ce qui se trace des personnes, des jugements et des commentaires, et comment cela se raconte (module audit).
import { appliquerNoms, lireArbitrages } from './arbitrages.js';
import { suivre, nommer, citer, enMots, enDate, compter, nombrer } from '../../audit/contrat.js';
import { nomAffiche } from '../../../commun/noms.js';
import { lireActe, lireMention, lireRecherches } from '../../memoire/contrat.js';

const tous = (a, sql, ...p) => a.db.prepare(sql).all(...p), un = (a, sql, ...p) => a.db.prepare(sql).get(...p);
nommer('individu', (a, id) => { const i = un(a, 'SELECT * FROM individus WHERE id=?', id), ne = i && un(a, "SELECT valeur FROM faits WHERE individu_id=? AND type='NOM_NAISSANCE' AND statut<>'ecarte' ORDER BY id", id)?.valeur; return (i && nomAffiche({ ...appliquerNoms(lireArbitrages(a), i), ...(ne && { ne }) })) || `Personne sans nom (${String(id).slice(0, 8)})`; });
/** Les personnes que l'acte cite, par ses mentions rattachées ou comme source d'un fait ou d'un lien. */
citer((a, acte) => {
  const m = JSON.stringify((lireActe(a, acte)?.mentions ?? []).map((x) => x.id)), src = (t) => `SELECT cible_id FROM sources WHERE cible='${t}' AND acte_id=?1`, pris = "statut<>'ecarte'";
  return tous(a, `SELECT individu_id id FROM rattachements WHERE ${pris} AND mention_id IN (SELECT value FROM json_each(?2)) UNION SELECT individu_id FROM faits WHERE ${pris} AND id IN (${src('faits')}) UNION SELECT enfant FROM filiations WHERE ${pris} AND id IN (${src('filiations')}) UNION SELECT parent FROM filiations WHERE ${pris} AND id IN (${src('filiations')})
    UNION SELECT a FROM unions WHERE ${pris} AND (id IN (${src('unions')}) OR id IN (SELECT union_id FROM faits WHERE id IN (${src('faits')}))) UNION SELECT b FROM unions WHERE ${pris} AND (id IN (${src('unions')}) OR id IN (SELECT union_id FROM faits WHERE id IN (${src('faits')})))`, acte, m).map((x) => x.id).filter(Boolean);
});

const mot = (m) => (v) => m[v] ?? v, STATUT = mot({ propose: 'proposé', valide: 'validé', ecarte: 'écarté' }), PERSONNE = mot({ en_cours: 'candidat', a_valider: 'à valider', valide: 'dans l’arbre', rejete: 'rejeté' });
const lien = (x, o) => `${o.nom('individu', x.parent)}, ${enMots(x.role)} de ${o.nom('individu', x.enfant)}`, epoux = (u, o) => u ? [u.a, u.b].filter(Boolean).map((id) => o.nom('individu', id)).join(' et ') : 'couple', fait = (x, o) => `${enMots(x.type)}, ${x.individu_id ? o.nom('individu', x.individu_id) : epoux(o.ligne('unions', x.union_id), o)}`, valeurs = (x) => [x.valeur, enDate(x.date), x.lieu].filter(Boolean).join(', ');
const nouveaux = (l) => l.filter((x) => !x.avant).length, otes = (l) => l.filter((x) => !x.apres).length;
/** Hors changement de statut seul : celui-là se dit en conséquence. */
const corriges = (l, ...hors) => l.filter((x) => x.avant && x.apres && Object.keys(x.apres).some((c) => !['statut', 'motif', 'id', 'porteur', 'origine', ...hors].includes(c) && (x.avant[c] ?? null) !== (x.apres[c] ?? null))).length;
const dire = (nom, noms, f = '', fs = 's') => (l) => [compter(nouveaux(l), `${nom} ajouté${f}`, `${noms} ajouté${fs}`), compter(otes(l), `${nom} retiré${f}`, `${noms} retiré${fs}`), compter(corriges(l), `${nom} corrigé${f}`, `${noms} corrigé${fs}`)];
const SUIVI = { confiance: ['Confiance de Claude', enMots], statut: ['Statut', STATUT], note: 'Note', motif: 'Motif' };
/** Faits et liens qu'un jugement fait passer de proposé à validé, dits une fois pour tous. */
const portes = (quoi, noms) => (l) => { const vers = (s) => l.filter((x) => x.avant && x.apres && x.avant.statut !== x.apres.statut && x.apres.statut === s).length; return [nombrer(vers('valide'), `${quoi} validé`, `${noms} validés`), nombrer(vers('ecarte'), `${quoi} écarté`, `${noms} écartés`), nombrer(vers('propose'), `${quoi} de nouveau à valider`, `${noms} de nouveau à valider`)]; };
const cleDe = { faits: (x, o) => [x.individu_id ?? cleDe.unions(o.ligne('unions', x.union_id) ?? {}), x.type], filiations: (x) => [x.enfant, x.parent, x.nature], unions: (x) => [x.a, x.b], rattachements: (x) => [x.mention_id, x.individu_id] };

const DECISION = mot({ valide: 'à sa place dans l’arbre', a_revoir: 'à revoir', rejete: 'rejetée' });
suivre('decisions', {
  rang: 1, cibles: (x) => ({ individus: [x.individu_id] }), titre: (x, o) => o.nom('individu', x.individu_id), champs: { decision: ['Décision', DECISION], commentaire: 'Commentaire' },
  dire: (l) => l.map(({ apres: x }) => x && (x.appliquee ? `décision : ${DECISION(x.decision)}` : 'décision non appliquée, la fiche avait changé')),
  passe: (a) => tous(a, 'SELECT * FROM decisions ORDER BY id').map((x) => ({ le: x.le, auteur: 'Utilisateur', contexte: 'site', changements: [{ table: 'decisions', avant: null, apres: x }] })),
});
suivre('decisions_avant', {
  rang: 2, cibles: (x, o) => ({ individus: [o.ligne('decisions', x.decision_id)?.individu_id] }), titre: (x, o) => o.nom('individu', o.ligne('decisions', x.decision_id)?.individu_id), champs: { annulee: ['Décision annulée', () => 'oui'] },
  dire: (l) => l.some((x) => x.avant && x.apres?.annulee) && 'décision annulée',
  passe: (a) => tous(a, 'SELECT * FROM decisions_avant WHERE annulee IS NOT NULL ORDER BY decision_id').map((x) => ({ le: x.annulee, auteur: 'Utilisateur', contexte: 'site', changements: [{ table: 'decisions_avant', avant: { ...x, annulee: null }, apres: x }] })),
});

const CHAMP = { identite: 'nom dans l’acte', age: 'âge', metier: 'métier', lieu: 'lieu', note: 'note' };
/** La donnée jugée, en mots : la clé de la base n'en dit rien à l’utilisateur. */
function donnee({ cle, valeur }, o) {
  const [genre, x, y] = cle.split('/'), propre = valeur.split('|'), qui = (ids) => ids.split('+').filter(Boolean).map((id) => o.nom('individu', id)).join(' et ');
  if (genre === 'acte') return x === 'date' ? `Date de l’acte : ${enDate(valeur)}` : x === 'lieu' ? `Lieu de l’acte : ${valeur}` : 'Transcription';
  if (genre === 'mention' && y === 'personne') { const m = lireMention(o.a, +x); return `« ${[m?.prenoms, m?.nom].filter(Boolean).join(' ') || 'Personne sans nom'} » est ${o.nom('individu', valeur)}`; }
  if (genre === 'mention') { const m = lireMention(o.a, +x), nom = [m?.prenoms, m?.nom].filter(Boolean).join(' ') || 'Personne sans nom'; return y === 'identite' ? [propre.slice(1).reverse().filter(Boolean).join(' ') || nom, enMots(propre[0])].filter(Boolean).join(', ') : `${nom}, ${CHAMP[y] ?? y} : ${valeur}`; }
  if (genre === 'fait') { const v = [propre[2], propre[0] && enDate(propre[0]), propre[1]].filter(Boolean).join(', '); return `${qui(x)}, ${enMots(y)}${v ? ` : ${v}` : ''}`; }
  return genre === 'union' ? `Couple : ${qui(x)}` : `${qui(y)}, ${enMots(propre[0])} de ${qui(x)}`;
}
const JUGE = mot({ valide: 'juste', conteste: 'fausse' });
suivre('verifications', {
  rang: 3, surActe: true, cibles: (x) => ({ actes: [x.acte_id] }), cle: (x) => [x.acte_id, x.cle], titre: donnee, champs: { decision: ['Donnée jugée', JUGE] },
  dire: (l) => [compter(l.filter((x) => x.apres?.decision === 'valide').length, 'donnée jugée juste'), compter(l.filter((x) => x.apres?.decision === 'conteste').length, 'donnée jugée fausse'), compter(otes(l), 'jugement annulé')],
  /** Un clic juge plusieurs données, et place des personnes : même acte, à quelques secondes près. */
  passe: (a) => {
    const l = [...tous(a, 'SELECT * FROM verifications').map((x) => ({ acte: x.acte_id, le: x.le, v: x })), ...tous(a, "SELECT * FROM validations_actes WHERE cible='individus' AND apres='valide'").filter((x) => JSON.parse(x.avant).statut !== 'valide').map((x) => ({ acte: x.acte_id, le: x.le, p: x }))].sort((x, y) => x.acte - y.acte || (x.le < y.le ? -1 : x.le > y.le ? 1 : 0)), r = [];
    for (const x of l) { const g = r.at(-1); if (g && g[0].acte === x.acte && Date.parse(`${x.le}Z`) - Date.parse(`${g.at(-1).le}Z`) <= 5000) g.push(x); else r.push([x]); }
    return r.map((g) => { const juge = g.some((x) => x.v); return { le: g[0].le, origine: `jugement/${g[0].acte}/${g[0].le}`, ...(juge && { auteur: 'Utilisateur', contexte: 'site' }), changements: g.map((x) => x.v ? { table: 'verifications', avant: null, apres: x.v } : { table: 'individus', avant: { id: x.p.cible_id, statut: JSON.parse(x.p.avant).statut }, apres: { id: x.p.cible_id, statut: 'valide' } }) }; });
  },
});
suivre('commentaires', {
  rang: 4, surActe: true, cibles: (x) => ({ actes: [x.acte_id] }), champs: { texte: 'Texte', extrait: 'Passage commenté', transmis: ['Transmis à Claude', (v) => v ? 'oui' : null], regle: ['Réglé', (v) => v ? 'oui' : null] }, titre: (x) => `Commentaire n° ${x.fil ?? x.id}`,
  dire: (l) => { const m = l.filter((x) => x.avant && x.apres), neufs = l.filter((x) => !x.avant).map((x) => x.apres), regles = m.filter((x) => x.avant.regle !== x.apres.regle);
    return [...neufs.map((x) => x.fil ? 'réponse à un commentaire' : x.auteur === 'Claude' ? 'avis donné sur l’acte' : 'commentaire ajouté'), compter(m.filter((x) => x.apres.transmis && !x.avant.transmis).length, 'commentaire transmis à Claude', 'commentaires transmis à Claude'), regles.length && `discussion ${regles[0].apres.regle ? 'réglée' : 'rouverte'}`, compter(otes(l), 'commentaire effacé')]; },
  passe: (a) => tous(a, 'SELECT * FROM commentaires ORDER BY id').map(({ transmis, regle, ...x }) => ({ le: x.le, auteur: x.auteur, contexte: x.auteur === 'Utilisateur' ? 'site' : null, changements: [{ table: 'commentaires', avant: null, apres: x }] })),
});

suivre('individus', {
  rang: 30, cibles: (x) => ({ individus: [x.id] }), titre: (x, o) => o.nom('individu', x.id), champs: { nom: 'Nom', prenoms: 'Prénoms', sexe: 'Sexe', statut: ['Statut', PERSONNE], signale: 'Signalé' },
  dire: (l) => { const m = l.filter((x) => x.avant && x.apres); return [compter(nouveaux(l), 'personne créée'), corriges(l, 'signale') && 'identité corrigée', compter(m.filter((x) => !x.avant.signale && x.apres.signale).length, 'personne signalée'), m.some((x) => x.avant.signale && !x.apres.signale) && 'signalement levé']; },
  consequences: (l, o) => { const m = l.filter((x) => x.apres && x.avant?.statut !== x.apres.statut), noms = (f, t, ts) => { const n = m.filter(f); return n.length ? `${nombrer(n.length, t, ts)} : ${n.map((x) => o.nom('individu', x.apres.id)).join(', ')}` : null; };
    return [noms((x) => x.apres.statut === 'valide', 'personne placée dans l’arbre', 'personnes placées dans l’arbre'), noms((x) => x.avant?.statut === 'valide' && x.apres.statut !== 'rejete', 'personne sortie de l’arbre', 'personnes sorties de l’arbre'), noms((x) => x.avant && x.apres.statut === 'rejete', 'personne rejetée', 'personnes rejetées')]; },
  passe: (a) => tous(a, 'SELECT id,cree FROM individus ORDER BY cree,rowid').map((x) => ({ le: x.cree, changements: [{ table: 'individus', avant: null, apres: { id: x.id } }] })),
});
suivre('dossiers', {
  rang: 31, cibles: (x) => ({ individus: [x.individu_id] }), titre: (x, o) => `Dossier de ${o.nom('individu', x.individu_id)}`, champs: { avis: 'Avis de Claude', preuves: 'Preuves', doutes: 'Doutes', contradictions: 'Contradictions', homonymes: 'Homonymes', leve: 'À chercher' },
  dire: (l) => l.some((x) => ['avis', 'preuves', 'doutes', 'contradictions', 'homonymes', 'leve'].some((c) => (x.avant?.[c] ?? '') !== (x.apres?.[c] ?? ''))) && 'dossier écrit',
});
suivre('faits', {
  rang: 32, cle: cleDe.faits, champs: { type: ['Type', enMots], date: ['Date', enDate], lieu: 'Lieu', valeur: 'Valeur', ...SUIVI }, titre: (x, o) => `${fait(x, o)}${valeurs(x) ? ` : ${valeurs(x)}` : ''}`,
  cibles: (x, o) => { const u = x.union_id && o.ligne('unions', x.union_id); return { individus: x.individu_id ? [x.individu_id] : [u?.a, u?.b] }; }, dire: dire('fait', 'faits'), consequences: portes('fait', 'faits'),
});
suivre('filiations', { rang: 33, cle: cleDe.filiations, champs: { role: ['Rôle', enMots], nature: 'Nature', ...SUIVI }, titre: lien, cibles: (x) => ({ individus: [x.enfant, x.parent] }), dire: dire('lien de parenté', 'liens de parenté'), consequences: portes('lien de parenté', 'liens de parenté') });
suivre('unions', { rang: 34, cle: cleDe.unions, champs: SUIVI, titre: (x, o) => `Union : ${epoux(x, o)}`, cibles: (x) => ({ individus: [x.a, x.b] }), dire: dire('union', 'unions', 'e', 'es'), consequences: (l) => portes('union', 'unions')(l).map((t) => t?.replace(/(validé|écarté)/, '$1e')) });
suivre('rattachements', {
  rang: 35, cle: cleDe.rattachements, champs: SUIVI, titre: (x, o) => `${o.nom('acte', lireMention(o.a, x.mention_id)?.acte_id ?? '?')}, rattaché à ${o.nom('individu', x.individu_id)}`, cibles: (x, o) => ({ individus: [x.individu_id], actes: [lireMention(o.a, x.mention_id)?.acte_id] }),
  dire: (l) => { const ecartes = l.filter((x) => x.avant && x.apres && x.avant.statut !== 'ecarte' && x.apres.statut === 'ecarte').length; return [compter(nouveaux(l), 'acte rattaché'), compter(otes(l) + ecartes, 'acte détaché'), compter(corriges(l), 'rattachement corrigé')]; },
});
const LIEN = { faits: fait, filiations: lien, unions: (x, o) => `Union : ${epoux(x, o)}` };
suivre('sources', {
  rang: 36, champs: { acte_id: ['Source', (v, o) => o.nom('acte', v)], libelle: 'Source' }, titre: (x, o) => { const y = o.ligne(x.cible, x.cible_id); return `Source : ${y ? LIEN[x.cible](y, o) : 'donnée retirée'}`; },
  // Une source suit sa donnée : réécrite sous un autre numéro, c'est la même.
  cle: (x, o) => { const y = o.ligne(x.cible, x.cible_id); return [x.cible, y ? cleDe[x.cible](y, o) : x.cible_id, x.acte_id, x.libelle]; }, cibles: (x) => ({ actes: [x.acte_id] }),
  dire: (l, o) => { const seules = l.filter((x) => { const y = x.apres ?? x.avant; return !o.change(y.cible, y.cible_id); }); return [compter(nouveaux(seules), 'source ajoutée'), compter(otes(seules), 'source retirée')]; },
});

const recherche = (x) => `Recherche n° ${x.recherche_id}`, muet = () => null;
suivre('recherches_individus', {
  rang: 40, toujours: true, champs: { individu_id: ['Faite pour', (v, o) => o.nom('individu', v)] }, titre: recherche, cibles: (x) => ({ individus: [x.individu_id] }), dire: (l, o) => o.de('recherches').length ? null : 'recherche rattachée',
  passe: (a) => lireRecherches(a).map((r) => ({ le: r.faite, auteur: ['Utilisateur', 'Claude'].includes(r.par) ? r.par : null, changements: [['recherches', r], ['recherches_suites', { recherche_id: r.id, issue: r.issue, par: r.par }],
    ...['individus', 'elements'].flatMap((t) => tous(a, `SELECT * FROM recherches_${t} WHERE recherche_id=?`, r.id).map((x) => [`recherches_${t}`, x]))].map(([table, apres]) => ({ table, avant: null, apres })) })),
});
suivre('recherches_elements', { rang: 41, toujours: true, champs: { element: ['Acte visé', enMots], individu_id: ['Pour', (v, o) => o.nom('individu', v)] }, titre: recherche, cibles: (x) => ({ individus: [x.individu_id] }), dire: (l, o) => o.de('recherches').length ? null : 'but d’une recherche précisé' });
suivre('recherches_sans_personne', { rang: 42, champs: { raison: 'Sans personne' }, titre: recherche, cibles: () => ({}), dire: muet });
suivre('recherches_sans_element', { rang: 43, champs: { raison: 'Sans acte visé' }, titre: recherche, cibles: () => ({}), dire: (l, o) => o.de('recherches').length ? null : 'but d’une recherche précisé' });
const RUBRIQUE = { nom: 'nom', prenoms: 'prénoms', naissance: 'naissance', bapteme: 'baptême', deces: 'décès', inhumation: 'inhumation' }, NATURE = { choix: 'valeur retenue', doute: 'doute', justification: 'justification' };
suivre('arbitrages', {
  rang: 5, cibles: (x) => ({ individus: [x.individu_id] }), cle: (x) => [x.sujet, x.auteur, x.nature], champs: { valeur: ['Valeur', (v) => String(v).split('\n').map((l) => l.split('|').filter(Boolean).join(', ')).join(' ; ')], texte: 'Justification' },
  titre: (x, o) => { const [q, r, d] = x.sujet.split('/'); return `${o.nom('individu', x.individu_id)}, ${/^(lien|union)$/.test(q) ? 'lien de parenté' : RUBRIQUE[r] ?? [enMots(r), d].filter(Boolean).join(' ')}`; },
  dire: (l) => ['choix', 'doute', 'justification'].flatMap((n) => { const m = l.filter((x) => (x.apres ?? x.avant).nature === n); return [m.some((x) => x.apres) && `${NATURE[n]} ${n === 'doute' ? 'posé' : 'enregistrée'}`, m.some((x) => !x.apres) && `${NATURE[n]} ${n === 'doute' ? 'levé' : 'annulée'}`]; }),
});
