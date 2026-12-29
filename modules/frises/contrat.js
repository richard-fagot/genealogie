// Contrat public du module frises. Seul fichier importable par les autres modules.
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lireDate, afficherDate } from '../../commun/dates.js';
import { plat } from '../../commun/noms.js';

const ICI = dirname(fileURLToPath(import.meta.url));

/**
 * Toutes les frises, une par fichier de evenements/. generale : absente des fiches ; defaut : toujours présente.
 * @returns {{id:string, nom:string, generale:boolean, defaut:boolean, reperes:string[], regimes:{nom:string,min:number|null,max:number|null,texte:string,source:string}[], evenements:object[]}[]}
 */
export function lireFrises(dossier = join(ICI, 'evenements')) {
  return readdirSync(dossier).filter((f) => f.endsWith('.json')).sort().map((f) => {
    const x = JSON.parse(readFileSync(join(dossier, f), 'utf8'));
    const evenements = x.evenements.map((e) => {
      for (const c of ['date', 'titre', 'categorie', 'importance', 'source']) if (!e[c]) throw new Error(`${f} : « ${e.titre ?? e.date} » sans ${c}`);
      const d = lireDate(e.date), q = e.fin ? lireDate(e.fin) : d;
      if (q.max < d.min) throw new Error(`${f} : « ${e.titre} » finit avant de commencer`);
      return { ...e, texte: e.fin ? `${afficherDate(e.date)} – ${afficherDate(e.fin)}` : afficherDate(e.date), min: d.min, max: q.max, approx: d.type !== 'simple' };
    }).sort((x, y) => x.min - y.min);
    // Sans début, un régime commence avant tous nos ancêtres ; sans fin, il dure encore. Un trou entre deux régimes reste vide.
    const regimes = (x.regimes ?? []).map((r) => {
      if (!r.nom || !r.source) throw new Error(`${f} : régime « ${r.nom ?? r.debut} » sans nom ou sans source`);
      return { nom: r.nom, source: r.source, texte: r.debut ? `${afficherDate(r.debut)} – ${r.fin ? afficherDate(r.fin) : 'aujourd’hui'}` : `jusqu’au ${afficherDate(r.fin)}`, min: r.debut ? lireDate(r.debut).min : null, max: r.fin ? lireDate(r.fin).max : null };
    });
    return { id: f.slice(0, -5), nom: x.nom, generale: !!x.generale, defaut: !!x.defaut, reperes: (x.reperes ?? []).map(plat), regimes, evenements };
  });
}

/** Frises de la fiche d'un individu : celle par défaut, plus les pays reconnus dans ses lieux. */
export function frisesDe(frises, lieux) {
  const l = lieux.map((x) => ` ${plat(x)} `);
  return frises.filter((f) => !f.generale && (f.defaut || f.reperes.some((r) => l.some((x) => x.includes(` ${r} `))))).sort((x, y) => y.defaut - x.defaut).map((f) => f.id);
}

/** Pays dont montrer les régimes : ceux des lieux connus d'abord ; celui par défaut à la fin, et seulement si un lieu n'est dans aucun autre. */
export function regimesDe(frises, lieux) {
  const ailleurs = (x) => frises.some((f) => !f.defaut && f.reperes.some((r) => ` ${plat(x)} `.includes(` ${r} `))), l = frisesDe(frises, lieux).reverse();
  return lieux.length && lieux.every(ailleurs) ? l.filter((id) => !frises.find((f) => f.id === id).defaut) : l;
}

/** Script du navigateur : window.dessinerFrise(), et window.rangerFrise(), son calcul. */
export const scriptFrise = () => readFileSync(join(ICI, 'interne', 'frise.web.js'), 'utf8');

export const commandes = {
  verifier: { sansArbre: true, aide: 'relit les fichiers d\'événements et les compte', faire: () => lireFrises().map((f) => `${f.id} : ${f.evenements.length} événement(s), ${f.evenements.filter((e) => e.importance === 3).length} majeur(s)`) },
};
