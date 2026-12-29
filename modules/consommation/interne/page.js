// Page autonome : ouverte par double-clic, sans aucun appel extérieur.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TYPES } from './classer.js';
const lire = (f) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), f), 'utf8'), json = (x) => JSON.stringify(x).replace(/</g, '\\u003c'), m = (x) => `<span class="marque ${x}">${x}</span>`;
const CALCUL = [
  ['Entrée, sortie, réflexion, cache lu et écrit, par requête, jour, modèle ou agent', 'mesuré', 'Chiffres de l’API, lus dans les journaux. Une requête occupe plusieurs lignes : elle est comptée une fois.'],
  ['Contexte ajouté par un tour', 'mesuré', 'Contexte de la requête, moins le contexte et la sortie de la précédente.'],
  ['Contexte ajouté par une action seule dans son tour', 'mesuré', 'Consignes automatiques du même tour comprises.'],
  ['Contexte ajouté, plusieurs actions dans le tour', 'estimé', 'Le total est mesuré. Partage : images à pixels ÷ 750, le reste selon la longueur des textes.'],
  ['Sortie par type d’action', 'estimé', 'Partage de la sortie de la requête selon la longueur de chaque morceau. Réflexion mesurée.'],
  ['Relu en cache par type', 'estimé', 'Tokens ajoutés × nombre de requêtes suivantes, jusqu’au prochain résumé du contexte.'],
  ['Tokens d’une image', 'estimé', 'Pixels ÷ 750, taille mesurée. Mesuré quand l’image est seule dans son tour.'],
  ['Coût d’une page', 'estimé', 'Requêtes de l’agent entre deux dépôts. Plusieurs dépôts à la fois : partage égal.'],
  ['Relu en cache et réouvertures', 'estimé', 'Une image est « rouverte » si le même journal a déjà reçu exactement la même.']];
export function page(donnees, date = new Date()) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'"><title>Consommation de tokens</title><style>${lire('page.css')}</style></head><body>
<h1>Où partent les tokens</h1><p id="resume"></p>
<div class="reglages"><label>Du <input type="date" id="de"></label><label>Au <input type="date" id="a"></label><button type="button" id="tout">Toute la période</button><span class="doux">Relevé du ${date.toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}</span></div>
<dl id="totaux"></dl><p>Ces quatre chiffres sont ${m('mesuré')}. Le cache relu coûte bien moins cher que le reste : il est toujours compté à part.</p>
<section><h2>Par type d’action</h2><p>« Contexte ajouté » : ce que l’action a fait entrer dans la conversation. « Sortie » : ce que Claude a écrit pour la lancer. La colonne « Part mesurée » dit la fiabilité des deux.</p><div id="types"></div><p id="recoupement"></p></section>
<section><h2>Par page d’acte</h2><div id="natures"></div><label>Pages affichées <select id="combien"><option>10</option><option>25</option><option value="100000">Toutes</option></select></label><div id="pages"></div><p id="hors"></p></section>
<section><h2>Par taille d’image</h2><p>Mpx : millions de pixels. Un token vaut environ 750 pixels, quel que soit le contenu.</p><div id="images"></div></section>
<section><h2>Par agent</h2><div id="agents"></div></section>
<section><h2>Comment c’est calculé</h2><div class="cadre" tabindex="0" role="region" aria-label="Mesuré ou estimé"><table class="calcul"><thead><tr><th scope="col">Chiffre</th><th scope="col">Nature</th><th scope="col">Méthode</th></tr></thead><tbody>${CALCUL.map(([a, b, c]) => `<tr><th scope="row">${a}</th><td>${m(b)}</td><td>${c}</td></tr>`).join('')}</tbody></table></div>
<p>Non compté : ce que les journaux ne donnent pas, comme la rédaction des résumés de contexte.</p></section>
<script>const DONNEES=${json(donnees)},TYPES=${json(TYPES)};
${lire('agreger.js').replace('export function', 'function')}
${lire('page.web.js')}</script></body></html>`;
}
