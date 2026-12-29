// Contrat public du module televersement. Seul fichier importable par les autres modules.
import { join } from 'node:path';
import { informations } from '../validation/contrat.js';
import { deposer, exiger, noter, retirer, tousDepots } from './interne/depots.js';
import { recevoir, TAILLE } from './interne/fichiers.js';
import { zoomer } from './interne/dossier.js';
import { surveiller } from './interne/surveiller.js';
import { epouxDe, partager } from './interne/partage.js';

export { recevoir, deposer, retirer, surveiller, TAILLE };
const cite = (a, acte, individu) => epouxDe(a, acte).includes(individu) || informations(a, acte).groupes.some((g) => g.individu === individu);
/** Un mariage déposé chez l'un des époux est aussi celui de l'autre : même carré, vu de son côté. */
const duConjoint = (a, d, individu) => d.individu !== individu && (d.acte_id ? cite(a, d.acte_id, individu) : d.acte_vise ? epouxDe(a, d.acte_vise).includes(individu) : d.avec === individu && /^mariage/.test(d.element ?? ''));
/** Dépôts d'une personne, et mariages déposés chez son conjoint : ceux qui attendent, et ceux qui viennent d'être lus. sien : l'acte la cite, il est donc sur sa fiche. */
export const lister = (a, individu) => tousDepots(a, "etat='attente' OR (etat='lu' AND vu=0)").filter((d) => d.individu === individu || duConjoint(a, d, individu)).map((d) => ({ id: d.id, element: d.element, avec: d.avec && d.individu !== individu ? d.individu : d.avec, libelle: d.libelle, vise: d.acte_vise, etat: d.etat, acte: d.acte_id, ...(d.acte_id && { sien: cite(a, d.acte_id, individu) }), erreur: d.etat === 'attente' ? d.erreur : null, pages: d.pages.map((p) => ({ nom: p.nom, largeur: p.largeur, hauteur: p.hauteur })), le: d.le }));
/** L’utilisateur a vu où est l'acte. */
export const noterVu = (a, n) => { exiger(a, n); noter(a, n, { vu: 1 }); };
/** Fichier d'une page qui attend encore d'être lue. */
export const imageDe = (a, n, page) => { const d = exiger(a, n), p = d.etat === 'attente' ? d.pages[page - 1] : null; if (!p) throw Object.assign(new Error('Page introuvable'), { code: 'invalide' }); return join(a.dossier, p.fichier); };
export const individuDe = (a, n) => exiger(a, n).individu;

const nomme = (d) => d.pages.map((p) => p.nom).filter((n, i, l) => l.indexOf(n) === i).join(', ');
export const commandes = {
  zoom: { aide: '<dépôt> <page> <g,h,l,h en %> [--largeur 1500] recadre une page déposée ; rend le fichier', faire: (a, o, [n, p, z]) => zoomer(a, +n, +(p ?? 1), z?.split(',').map(Number), o.largeur ? +o.largeur : undefined) },
  bilan: { aide: 'documents déposés par l’utilisateur : en attente, échecs, et ce qui reste à faire par la session principale', faire: (a) => [
    ...tousDepots(a, 'suite IS NOT NULL AND suite_faite=0').flatMap((d) => d.suite.map((t) => `À FAIRE n° ${d.id}, A${d.acte_id} : ${t}`)),
    ...tousDepots(a, "etat='attente' OR (reste=1 AND etat='lu')").map((d) => `n° ${d.id} ${nomme(d)} : ${d.erreur ? `ÉCHEC, ${d.erreur}` : d.etat === 'attente' ? 'attend sa lecture' : `A${d.acte_id} lu, autres actes de la page à transcrire`}`),
    ...tousDepots(a, "etat='lu' AND reste=0").slice(-5).reverse().map((d) => `n° ${d.id} A${d.acte_id} ${d.le} : ${d.secondes} s, ${d.tokens} tokens neufs`)].join('\n') || 'Aucun document déposé.' },
  partager: { aide: '<acte> porte un mariage dans l’autre arbre, si les deux époux y ont leur fiche', faire: async (a, o, [n]) => { const l = await partager(a, +String(n).replace(/^A/i, '')); return l.map((x) => `Arbre ${x.arbre} : A${x.acte} ${x.nouveau ? 'créé, à valider' : 'a reçu l’image'}`).join('\n') || 'Rien à porter ailleurs.'; } },
  traiter: { aide: 'lit tout de suite les documents en attente, échecs compris, sans le site', faire: async (a) => { for (const d of tousDepots(a, "erreur IS NOT NULL AND etat<>'retire'")) noter(a, d.id, { erreur: null }); const s = surveiller(a); s.reveiller(); await s.attendre(); return commandes.bilan.faire(a); } },
  fait: { aide: '<n°> la suite demandée par ce dépôt est faite', faire: (a, o, [n]) => { exiger(a, +n); noter(a, +n, { suite_faite: 1 }); return 'Noté.'; } },
};
