// Recherches rattachées aux personnes pour qui elles ont été faites, y compris sans résultat.
import './schema.js';
import { inserer } from '../../../commun/base.js';
import { geste } from '../../audit/contrat.js';
import { noterRecherche, lireRecherche, lireRecherches, registresNonNotes } from '../../memoire/contrat.js';
import { individu } from './donnees.js';
import { plat } from '../../../commun/noms.js';

/** Les actes qu'on peut chercher pour quelqu'un. */
export const ELEMENTS = ['naissance', 'bapteme', 'mariage', 'mariage_religieux', 'deces', 'sepulture', 'militaire', 'habitation', 'notaire', 'cadastre', 'justice'];
const TYPES = [[/^recensement/, 'habitation'], [/^(militaire|matricule)/, 'militaire'], [/^(succession|contrat|testament|notaire)/, 'notaire']];
const elementDe = (type) => { const t = plat(type).replace(/ /g, '_'); return ELEMENTS.includes(t) ? t : TYPES.find(([r]) => r.test(t))?.[1] ?? null; };

/**
 * Dit pour qui et pour quel acte une recherche a été faite. Remplace ce qui était dit.
 * @param {{pour?:{individu:string, element:string}[], sans_element?:string}} o identifiants complets ; sans_element : pourquoi elle ne vise aucun acte
 */
export function cibler(a, id, { pour = [], sans_element: raison }) {
  if (!lireRecherche(a, id)) throw new Error(`Recherche inconnue : ${id}`);
  for (const x of pour) { if (!ELEMENTS.includes(x.element)) throw new Error(`Élément inconnu : « ${x.element} ». Attendu : ${ELEMENTS.join(', ')}`); if (!individu(a, x.individu)) throw new Error(`Individu inconnu : ${x.individu}`); }
  return geste(a, () => {
    for (const t of ['elements', 'sans_element']) a.db.prepare(`DELETE FROM recherches_${t} WHERE recherche_id=?`).run(id);
    for (const x of pour) {
      a.db.prepare('INSERT OR IGNORE INTO recherches_individus(recherche_id,individu_id) VALUES(?,?)').run(id, x.individu);
      a.db.prepare('INSERT OR IGNORE INTO recherches_elements(recherche_id,individu_id,element) VALUES(?,?,?)').run(id, x.individu, x.element);
    }
    if (pour.length) a.db.prepare('DELETE FROM recherches_sans_personne WHERE recherche_id=?').run(id);
    else if (raison) inserer(a.db, 'recherches_sans_element', { recherche_id: id, raison });
  });
}
/** Ce que vise une recherche : dit, sinon déduit quand une seule des personnes liées porte le nom et un prénom cherchés. */
function ciblesDe(a, r) {
  const dites = a.db.prepare('SELECT individu_id individu,element FROM recherches_elements WHERE recherche_id=?').all(r.id); if (dites.length) return dites;
  const element = elementDe(r.type), nom = plat(r.nom), prenoms = plat(r.prenoms).split(' ').filter(Boolean); if (!element || !nom || !prenoms.length) return [];
  const l = a.db.prepare('SELECT i.id,i.nom,i.prenoms FROM individus i JOIN recherches_individus x ON x.individu_id=i.id WHERE x.recherche_id=?').all(r.id).filter((i) => plat(i.nom) === nom && plat(i.prenoms).split(' ').some((m) => prenoms.includes(m)));
  return l.length === 1 ? [{ individu: l[0].id, element }] : [];
}

/** individus : identifiants complets. Sans personne à rattacher, la raison est exigée. */
export function noter(a, { individus = [], sans_personne: raison, pour = [], sans_element, ...r }) {
  individus = [...new Set([...individus, ...pour.map((x) => x.individu)])];
  if (!individus.length && !raison) throw new Error('Indique individus : [ids], ou sans_personne : "raison"');
  for (const id of individus) if (!individu(a, id)) throw new Error(`Individu inconnu : ${id}`);
  return geste(a, () => {
    const id = noterRecherche(a, r);
    for (const t of ['individus', 'sans_personne']) a.db.prepare(`DELETE FROM recherches_${t} WHERE recherche_id=?`).run(id);
    for (const i of individus) inserer(a.db, 'recherches_individus', { recherche_id: id, individu_id: i });
    if (!individus.length) inserer(a.db, 'recherches_sans_personne', { recherche_id: id, raison });
    cibler(a, id, { pour, sans_element });
    return id;
  });
}
/** elements : les actes de cette personne que la recherche visait ; vide si elle visait un proche. */
export const recherchesDe = (a, id) => a.db.prepare('SELECT recherche_id r FROM recherches_individus WHERE individu_id=? ORDER BY r').all(id).map((x) => { const r = lireRecherche(a, x.r); return { ...r, elements: ciblesDe(a, r).filter((c) => c.individu === id).map((c) => c.element) }; });

/** Ce qui échappe encore au suivi. */
export function controler(a) {
  const suivies = new Set(a.db.prepare('SELECT recherche_id r FROM recherches_individus UNION SELECT recherche_id FROM recherches_sans_personne').all().map((x) => x.r));
  const expliquees = new Set(a.db.prepare('SELECT recherche_id r FROM recherches_sans_element UNION SELECT recherche_id FROM recherches_sans_personne').all().map((x) => x.r)), l = lireRecherches(a);
  // Une recherche réussie n'a pas besoin de cible : l'acte fait foi.
  return { orphelines: l.filter((r) => !suivies.has(r.id)), sansCible: l.filter((r) => r.issue !== 'trouve' && suivies.has(r.id) && !expliquees.has(r.id) && !ciblesDe(a, r).length), registres: registresNonNotes(a) };
}
