import { declarerSchema } from '../../../commun/base.js';
import { compter, suivre } from '../../audit/contrat.js';
// Ce que l'utilisateur écarte ne revient pas. Rien d'autre n'est enregistré, tout se calcule.
declarerSchema(`
CREATE TABLE IF NOT EXISTS rapprochements_ecartes(id INTEGER PRIMARY KEY, acte_id INTEGER NOT NULL, mention_id INTEGER NOT NULL, individu_id TEXT NOT NULL, motif TEXT,
  auteur TEXT NOT NULL CHECK(auteur='Utilisateur'), le TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(mention_id, individu_id));
-- Un nom écrit dans le texte et absent de la liste des personnes, que l'utilisateur dit sans objet.
CREATE TABLE IF NOT EXISTS oublis_ecartes(id INTEGER PRIMARY KEY, acte_id INTEGER NOT NULL, nom TEXT NOT NULL, auteur TEXT NOT NULL CHECK(auteur='Utilisateur'), le TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(acte_id, nom));
`);
suivre('rapprochements_ecartes', {
  rang: 7, cibles: (x) => ({ actes: [x.acte_id], individus: [x.individu_id] }), cle: (x) => [x.mention_id, x.individu_id], champs: { motif: 'Motif' }, titre: (x, o) => `Acte A${x.acte_id}, autre personne que ${o.nom('individu', x.individu_id)}`,
  dire: (l) => [compter(l.filter((x) => !x.avant).length, 'rapprochement écarté', 'rapprochements écartés'), compter(l.filter((x) => !x.apres).length, 'rapprochement remis à regarder', 'rapprochements remis à regarder')],
});
suivre('oublis_ecartes', {
  rang: 7, cibles: (x) => ({ actes: [x.acte_id] }), cle: (x) => [x.acte_id, x.nom], champs: {}, titre: (x) => `« ${x.nom} », dans l’acte A${x.acte_id}`,
  dire: (l) => [compter(l.filter((x) => !x.avant).length, 'nom du texte écarté : pas un oubli', 'noms du texte écartés : pas des oublis'), compter(l.filter((x) => !x.apres).length, 'nom du texte remis à regarder', 'noms du texte remis à regarder')],
});
