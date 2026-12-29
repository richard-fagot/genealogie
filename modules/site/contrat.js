// Contrat public du module site. Seul fichier importable par les autres modules.
import { surveiller as aviser } from '../avis/contrat.js';
import { mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, rmSync, copyFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { PROJET, listerArbres } from '../../commun/base.js';
import { trouverId } from '../validation/contrat.js';
import { lieuxInconnus } from '../carte/contrat.js';
import { surveiller } from '../relecture/contrat.js';
import { surveiller as lireDepots } from '../televersement/contrat.js';
import { lireLot, valides, vies, sansFratrie } from './interne/lot.js';
import { preparer } from './interne/paquets.js';
import { statistiques } from './interne/statistiques.js';
import { servir } from './interne/serveur.js';

export { lireLot, valides, vies, preparer, statistiques, servir };
export const sortie = (nom, genre) => join(PROJET, 'sorties', nom, genre);

/** Écrit le site local complet, ouvrable par double-clic. Seuls les fichiers modifiés sont réécrits. */
export function generer(lot, dossier = sortie(lot.nom, 'site'), options = {}) {
  const { paquets, images, statiques } = preparer(lot, options), voulus = new Set();
  let ecrits = 0;
  const poser = (rel, contenu) => {
    voulus.add(rel); const f = join(dossier, rel);
    if (existsSync(f) && readFileSync(f, 'utf8') === contenu) return;
    mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, contenu); ecrits++;
  };
  for (const [nom, c] of statiques) poser(nom, c);
  for (const [nom, d] of paquets) poser(`donnees/${nom}.js`, `GEN_RECEVOIR(${JSON.stringify(nom)}, ${JSON.stringify(d).replace(/[\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16)}`)});\n`);
  for (const [nom, chemin] of images) {
    const rel = `images/${nom}`, f = join(dossier, rel); voulus.add(rel);
    if (existsSync(f) && statSync(f).size === statSync(chemin).size) continue;
    mkdirSync(dirname(f), { recursive: true }); copyFileSync(chemin, f); ecrits++;
  }
  // Ne retire que ce que ce générateur a pu écrire.
  for (const d of ['donnees', 'images']) if (existsSync(join(dossier, d))) for (const x of readdirSync(join(dossier, d), { recursive: true, withFileTypes: true }))
    if (x.isFile()) { const rel = join(x.parentPath, x.name).slice(dossier.length + 1); if (!voulus.has(rel)) rmSync(join(dossier, rel)); }
  return { chemin: join(dossier, 'index.html'), individus: paquets.get('index').personnes.length, actes: paquets.get('index').mur.length, images: images.size, ecrits };
}

export const commandes = {
  ouvrir: {
    aide: '[--port 4173] [--racine individu] [--sans-relecture] [--sans-avis] site local de tous les arbres, pour consulter et valider ; un commentaire transmis est relu, un document déposé est lu, par un Claude séparé (sauf --sans-relecture), et tes décisions reçoivent un avis (sauf --sans-avis) ; Ctrl+C pour arrêter',
    faire: async (a, o) => { const { adresse } = await servir(a, { ...(o.port && { port: +o.port }), ...(!o['sans-relecture'] && { relire: (x, arbre) => surveiller(arbre, x), televerser: (x, arbre) => lireDepots(arbre, x), ...(!o['sans-avis'] && { aviser: (x, arbre) => aviser(arbre, x) }) }), titre: o.titre, racine: o.racine && trouverId(a, o.racine) }); return [`Site ouvert : ${adresse}`, `Arbres : ${listerArbres().join(', ')}`, 'Ctrl+C pour l\'arrêter.']; },
  },
  generer: {
    aide: '[--racine individu] [--titre "…"] copie à consulter par double-clic, sans validation, dans sorties/<arbre>/site',
    faire: (a, o) => { const r = generer(lireLot(a), undefined, { titre: o.titre, racine: o.racine && trouverId(a, o.racine) }); return [`${r.chemin}`, `${r.individus} individu(s), ${r.actes} acte(s), ${r.images} image(s), ${r.ecrits} fichier(s) modifié(s)`]; },
  },
  lieux: {
    aide: 'lieux sans coordonnées, à ajouter dans arbres/<arbre>/lieux.json {"Lieu": [lat, lon] ou "non situé : raison"}',
    faire: (a) => lieuxInconnus(sansFratrie(lireLot(a))).join('\n') || 'Tous les lieux sont situés.',
  },
};
