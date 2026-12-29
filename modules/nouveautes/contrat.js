// Contrat public du module nouveautes. Seul fichier importable par les autres modules.
import './interne/schema.js';
import { transaction } from '../../commun/base.js';
import { avancement } from '../avancement/contrat.js';
import { dossier, nomComplet } from '../validation/contrat.js';
import { relever } from './interne/releve.js';

export { relever };
const lire = (a) => new Map(a.db.prepare('SELECT * FROM vus').all().map((x) => [x.individu_id, new Set(JSON.parse(x.cles))]));
const ecrire = (a, id, cles) => a.db.prepare('INSERT INTO vus VALUES(?,?) ON CONFLICT DO UPDATE SET cles=excluded.cles').run(id, JSON.stringify([...cles]));
const ORDRE = ['acte', 'mot', 'action', 'indice', 'introuvable', 'lien'], rang = (cle) => { const i = ORDRE.indexOf(cle.split('/')[0]); return i < 0 ? ORDRE.length : i; };

/**
 * Ce que l’utilisateur n'a pas encore vu, par personne. Une personne nouvelle n'est pas un changement : elle est notée vue avec tout ce qu'elle porte, et les liens vers elle aussi.
 * @param {Map} releve rendu par relever(a)
 * @returns {Object<string, string[]>} individu → ce qui a changé, en mots, l'acte et la réponse d'abord
 */
export const nouveautes = (a, releve) => transaction(a, () => {
  const vus = lire(a), neufs = [...releve.keys()].filter((id) => !vus.has(id)), r = {};
  for (const id of neufs) ecrire(a, id, releve.get(id).keys());
  for (const [id, elements] of releve) {
    const connus = vus.get(id); if (!connus) continue; let l = [...elements].filter(([cle]) => !connus.has(cle));
    const arrivee = l.filter(([cle]) => neufs.some((n) => cle.includes(n))); if (arrivee.length) { for (const [cle] of arrivee) connus.add(cle); ecrire(a, id, connus); l = l.filter(([cle]) => !connus.has(cle)); }
    if (l.length) r[id] = l.sort(([x], [y]) => rang(x) - rang(y)).map(([, e]) => e.texte);
  }
  return r;
});
/** L’utilisateur a ouvert la fiche d'une personne, ou la page d'un acte : ce qui s'y voit n'est plus nouveau. Ce qui a été vu le reste, même retiré puis remis. */
export const voir = (a, releve, { individu, acte }) => transaction(a, () => {
  const vus = lire(a);
  for (const [id, elements] of individu ? [[individu, releve.get(individu) ?? new Map()]] : releve) {
    const connus = vus.get(id); if (!connus) continue; const l = [...elements].filter(([cle, e]) => !connus.has(cle) && (individu || e.actes.includes(acte)));
    if (l.length) ecrire(a, id, [...connus, ...l.map(([cle]) => cle)]);
  }
});

export const commandes = {
  bilan: { aide: 'qui porte une pastille rouge dans l’arbre, et pourquoi', faire: (a) => Object.entries(nouveautes(a, relever(a, avancement(a).propositions))).map(([id, l]) => `${nomComplet(dossier(a, id).individu)} (${id.slice(0, 8)}) : ${l.slice(0, 4).join(' ; ')}${l.length > 4 ? ` ; et ${l.length - 4} autre(s)` : ''}`).join('\n') || 'Rien de nouveau.' },
};
