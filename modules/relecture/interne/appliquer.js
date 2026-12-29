// Écrit ce que Claude propose, sur le seul acte commenté. Tout ou rien.
import { inserer } from '../../../commun/base.js';
import { geste } from '../../audit/contrat.js';
import { enregistrer } from '../../lecture/contrat.js';
import { corrigerTexte } from '../../report/contrat.js';
import { repondre } from '../../validation/contrat.js';
import { cliche, filsEnAttente } from './dossier.js';

const dernier = (f) => f.messages.at(-1).id;
export function appliquer(a, acte, { fils, acte: lu }, { reponses = [], remplacements = [], champs = {}, mentions = [], suite = [] }, mesure = {}) {
  return geste(a, () => {
    if (JSON.stringify(cliche(a, acte)) !== JSON.stringify(lu)) throw Object.assign(new Error('L’acte a changé pendant la relecture'), { code: 'perimee' });
    const manque = fils.filter((f) => !reponses.some((r) => r.fil === f.id && r.texte.trim())); if (manque.length) throw new Error('Claude a laissé un commentaire sans réponse');
    const o = {};
    for (const { champ, avant, apres } of remplacements) { const t = o[champ] ?? lu[champ] ?? ''; if (!avant || t.split(avant).length !== 2) throw new Error(`Correction inapplicable : « ${avant.slice(0, 60)} » n’est pas une fois exactement dans l’acte`); o[champ] = t.replace(avant, () => apres); }
    for (const c of ['date', 'lieu', 'doutes']) if (champs[c] !== undefined && champs[c] !== (lu[c] ?? '')) o[c] = champs[c];
    const m = mentions.map((x) => { const y = lu.mentions.find((z) => z.id === x.id); if (!y) throw new Error(`La mention ${x.id} n’est pas de cet acte`); return Object.fromEntries(Object.entries(x).filter(([c, v]) => c === 'id' || v !== (y[c] ?? ''))); }).filter((x) => Object.keys(x).length > 1);
    if (m.length) o.mentions = m;
    // Le texte passe par « report » : une donnée déjà jugée dont le passage change est à revérifier (L7).
    const { texte, traduction, ...reste } = o, t = Object.fromEntries(Object.entries({ texte, traduction }).filter(([, v]) => v !== undefined));
    if (Object.keys(t).length) corrigerTexte(a, acte, t); if (Object.keys(reste).length) enregistrer(a, { id: acte, ...reste });
    const avant = Object.fromEntries(Object.keys(o).map((c) => [c, c === 'mentions' ? lu.mentions.filter((y) => m.some((x) => x.id === y.id)) : lu[c]]));
    // Un message arrivé pendant la relecture n'a pas été lu : ce fil attend le passage suivant.
    const actuels = new Map(filsEnAttente(a, acte).map((f) => [f.id, dernier(f)])), traites = fils.filter((f) => actuels.get(f.id) === dernier(f));
    for (const f of traites) repondre(a, f.id, reponses.find((r) => r.fil === f.id).texte);
    inserer(a.db, 'relectures', { acte_id: acte, fils: JSON.stringify(traites.map((f) => f.id)), etat: 'fait', avant: Object.keys(o).length ? JSON.stringify(avant) : null, apres: Object.keys(o).length ? JSON.stringify(o) : null, suite: suite.length ? JSON.stringify(suite) : null, tokens: mesure.tokens, secondes: mesure.secondes });
    return { corrige: Object.keys(o), suite };
  });
}
