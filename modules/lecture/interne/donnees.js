// Ce qu'on attend d'un acte, et ce qui y est lu. Ne connaît que l'acte et ses mentions, jamais les personnes de l'arbre.
import './schema.js';
import { readFileSync } from 'node:fs';
import { inserer } from '../../../commun/base.js';
import { lireDate } from '../../../commun/dates.js';
import { plat } from '../../../commun/noms.js';
import { parLaPorte } from '../../../commun/porte.js';
import { chercheur } from '../../../commun/passages.js';
import { geste } from '../../audit/contrat.js';
import { arbreActe } from '../../arbreacte/contrat.js';
import { lireActe } from '../../memoire/contrat.js';

export const GRILLE = JSON.parse(readFileSync(new URL('../grille.json', import.meta.url), 'utf8'));
const CIVIL = lireDate(GRILLE.civil_depuis).min;
export const refus = (texte) => Object.assign(new Error(texte), { code: 'invalide' });

/** Données attendues d'un acte, pour chaque personne qu'il concerne. Une table ou un type sans grille : aucune. @returns {{mention:number, natures:string[], niveau:'E'|'H', indice:boolean}[]} natures : l'une suffit ; indice : le texte peut en parler */
export function attendues(x) {
  const g = Object.hasOwn(GRILLE.actes, x.type) ? GRILLE.actes[x.type] : null; if (!g) return [];
  const d = x.date ? lireDate(x.date) : null, civil = !d || d.min >= CIVIL, lignes = (civil ? g.civil : g.paroissial) ?? g.paroissial ?? g.civil, sujet = new RegExp(g.sujet), mots = plat(`${x.texte ?? ''} ${x.traduction ?? ''}`), principal = Object.keys(lignes)[0];
  const indice = (n) => n === principal || n.split('|').some((k) => Object.hasOwn(GRILLE.indices, k) && new RegExp(`\\b(${GRILLE.indices[k]})\\b`).test(mots));
  return x.mentions.filter((m) => sujet.test(plat(m.role))).flatMap((m) => Object.entries(lignes).map(([n, niveau]) => ({ mention: m.id, natures: n.split('|'), niveau, indice: indice(n) })));
}

const sansBlancs = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();
/** Le passage est dans la transcription, mot pour mot ; un retour à la ligne vaut une espace. */
export const presente = (texte, passage) => !!sansBlancs(passage) && sansBlancs(texte).includes(sansBlancs(passage));

/** Dans la transcription, ou à défaut dans la traduction : le programme y lit les dates d'un acte étranger. */
export const citee = (x, passage) => presente(x.texte, passage) || presente(x.traduction, passage);

/** Ce que les mentions portent déjà : âge, métier, lieu, et leurs parents d'après les rôles et les notes. Un lien déduit n'est pas lu. */
export function portees(x) {
  const l = x.mentions.flatMap((m) => [['AGE', m.age], ['METIER', m.metier], ['LIEU', m.lieu]].filter(([, v]) => v).map(([nature, valeur]) => ({ mention: m.id, nature, statut: 'lue', valeur })));
  const de = (id) => /^p\d+$/.test(id) ? x.mentions[+id.slice(1) - 1]?.id : undefined;
  for (const y of arbreActe(x)?.liens ?? []) if (y.type === 'parent' && !y.deduit && y.role && de(y.vers) && de(y.de)) l.push({ mention: de(y.vers), nature: y.role === 'pere' ? 'PERE' : 'MERE', statut: 'lue', parent: de(y.de) });
  return l;
}
const liensDe = (a, n) => a.db.prepare('SELECT id lien,mention_id mention,nature,vers_id vers,auteur FROM liens_lus WHERE acte_id=? ORDER BY id').all(n).map((d) => ({ ...d, statut: 'lue', ...(['PERE', 'MERE'].includes(d.nature) && { parent: d.vers }) }));
/** Un lien écrit remplace celui que les rôles laissaient déduire. */
export const reunir = (deduites, liens) => [...deduites.filter((d) => !d.parent || !liens.some((l) => l.mention === d.mention && l.nature === d.nature)), ...liens];
/** Toutes les réponses connues d'un acte. « id » : écrite ici ; « lien » : écrit entre deux personnes ; sinon, portée par une mention. */
export const donneesLues = (a, x) => [...reunir(portees(x), liensDe(a, x.id)), ...a.db.prepare('SELECT id,mention_id mention,nature,statut,date,lieu,valeur,passage,motif,auteur,le FROM donnees_lues WHERE acte_id=? ORDER BY id').all(x.id).map((d) => ({ ...d }))];

const MOIS = /^(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)/;
/** Le passage qui dit cette donnée, s'il se trouve sans hésiter : le jour entier, ou la valeur telle quelle. */
function trouver(texte, { date, valeur }) {
  const c = chercheur(texte ?? ''), p = date ? c.date(date)[0] : valeur ? c.exact([valeur])[0] : null, t = p && texte.slice(...p);
  return t && !(date && /^\d{1,2}(er)? /.test(date) && MOIS.test(plat(t))) ? t : undefined;
}
/** Une réponse bien formée, son passage retrouvé s'il manque. Lève ce qui cloche. @param {object} x l'acte, écrit ou non @param traduit accepte un passage de la traduction ; pas à l'entrée d'un acte, où Claude cite l'original */
export function verifierDonnee(x, { mention, nature, statut = 'lue', date, lieu, valeur, vers, passage, motif }, traduit = false) {
  const dans = (id) => { if (!x.mentions.some((m) => m.id === id)) throw refus(`M${id} n’est pas dans l’acte${x.id ? ` A${x.id}` : ''}`); }; dans(mention);
  if (!/^[A-Z_]+$/.test(nature ?? '')) throw refus('Nature de donnée attendue'); if (date) lireDate(date);
  if (vers != null) { dans(vers); if (vers === mention) throw refus('Une personne n’est pas son propre parent'); return { mention, nature, vers }; }
  if (!Object.hasOwn(STATUTS, statut)) throw refus(`Statut inconnu : ${statut}. Attendu : ${Object.keys(STATUTS).join(', ')}`);
  const lue = ['lue', 'incertaine'].includes(statut); if (lue && !date && !valeur) throw refus('Une donnée lue demande une valeur');
  passage ??= lue ? trouver(x.texte, { date, valeur }) ?? (traduit ? trouver(x.traduction, { date, valeur }) : undefined) : undefined; if (lue && !(traduit ? citee(x, passage) : presente(x.texte, passage))) throw refus('Ce passage n’est pas dans la transcription.');
  return { mention, nature, statut, date, lieu, valeur, passage, motif: motif?.trim() || undefined };
}
const STATUTS = { lue: 1, incertaine: 1, illisible: 1, lacune: 1, absente: 1, sans_objet: 1 };
export const effacer = (a, acte, { mention, nature }) => { for (const t of ['donnees_lues', 'liens_lus']) a.db.prepare(`DELETE FROM ${t} WHERE acte_id=? AND mention_id=? AND nature=?`).run(acte, mention, nature); };
/** Porte déjà ouverte, réponse déjà vérifiée. */
export const ecrire = (a, acte, { mention, vers, ...d }, auteur) => vers != null ? inserer(a.db, 'liens_lus', { acte_id: acte, mention_id: mention, nature: d.nature, vers_id: vers, auteur }) : inserer(a.db, 'donnees_lues', { acte_id: acte, mention_id: mention, ...d, auteur });

/**
 * Écrit ce qu'un acte dit, ou ne dit pas, d'une mention. Une nouvelle réponse remplace l'ancienne ; l'audit garde les deux.
 * @param {{acte:number, mention:number, nature:string, statut?:string, date?:string, lieu?:string, valeur?:string, vers?:number, passage?:string, motif?:string}} d vers : l'autre personne d'un lien
 * @returns {number} id
 */
export function enregistrerDonnee(a, { acte, ...d }, auteur = 'Claude') {
  const x = lireActe(a, acte); if (!x) throw refus(`Acte inconnu : A${acte}`); const y = verifierDonnee(x, d, true);
  if (y.statut && !['lue', 'incertaine'].includes(y.statut) && !y.motif) throw refus('Dis pourquoi en une phrase.');
  return geste(a, () => parLaPorte(a, () => { effacer(a, acte, y); return ecrire(a, acte, y, auteur); }));
}
/** Retire un lien entre deux personnes de l'acte. */
export function retirerLien(a, id) { if (!geste(a, () => parLaPorte(a, () => a.db.prepare('DELETE FROM liens_lus WHERE id=?').run(id).changes))) throw refus('Ce lien n’existe plus : recharge la page.'); }
/** Retire une réponse écrite ici : la question se repose. */
export function retirerDonnee(a, id) { if (!geste(a, () => parLaPorte(a, () => a.db.prepare('DELETE FROM donnees_lues WHERE id=?').run(id).changes))) throw refus('Cette réponse n’existe plus : recharge la page.'); }
