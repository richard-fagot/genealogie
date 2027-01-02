// Contrat public du module publication. Seul fichier importable par les autres modules.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROJET, lireReglages as reglagesLocaux } from '../../commun/base.js';
import { lireLot, preparer as preparerSite, sortie } from '../site/contrat.js';
import { trouverId } from '../validation/contrat.js';
import { TUILES } from '../carte/contrat.js';
import { filtrer, controler, lireReglages } from './interne/filtre.js';
import { nomsDesArbres, verifierDepot } from './interne/depot.js';
import { controlerCommit, controlerEnvoi, controlerMessage, essayer, lireMessage, testsDe } from './interne/controles.js';
import * as K from './interne/cle.js';

const WEB = join(dirname(fileURLToPath(import.meta.url)), 'interne', 'source.web.js');
// Seule sortie : les images du fond de carte. « data: » : l'image vide que Leaflet met à la place d'une tuile abandonnée.
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src data:; img-src 'self' blob: data: " + TUILES + "; connect-src 'self'; form-action 'none'; base-uri 'none'";
/** Sites dont l’utilisateur autorise la diffusion des images : {"images": ["AD59"]} dans publication.json. */
export const imagesAutorisees = (dossier) => lireReglages(join(dossier, 'publication.json')).images;
export { verifierDepot };
const secrets = (nom) => join(PROJET, '.secrets', nom);

/**
 * Prépare le dossier chiffré à mettre en ligne. Ne met rien en ligne.
 * @param {object} lot lot complet : le filtre est appliqué ici, toujours
 * @param {{sortie?:string, secret?:string, racine?:string, titre?:string, images?:string[], jour?:number}} o
 */
export async function preparer(lot, o = {}) {
  const dossier = o.sortie ?? sortie(lot.nom, 'publication'), coffre = o.secret ?? secrets(lot.nom);
  const { lot: public_, bilan, interdits, noms } = filtrer(lot, o);
  if (!bilan.publies) throw new Error('Rien à publier : toutes les personnes sont protégées');
  const { paquets, images, statiques } = preparerSite(public_, { racine: o.racine, titre: o.titre });
  controler(paquets, interdits, noms);

  const neuf = !K.lireSecret(coffre), secret = K.lireSecret(coffre) ?? K.creerSecret(coffre), cles = await K.deriver(secret);
  const fm = join(coffre, 'manifeste.json'), tout = existsSync(fm) ? JSON.parse(readFileSync(fm, 'utf8')) : {}, ancien = tout.sel === secret.sel ? tout.fichiers : {}, fichiers = {};
  const d = join(dossier, 'd'); mkdirSync(d, { recursive: true });
  let modifies = 0;
  const poser = async (nom, octets) => {
    const f = await K.nomOpaque(cles, nom), h = await K.empreinte(cles, octets); fichiers[f] = h;
    if (ancien[f] === h && existsSync(join(d, f))) return;
    writeFileSync(join(d, f), await K.chiffrer(cles, nom, octets)); modifies++;
  };
  for (const [nom, x] of paquets) await poser(nom, Buffer.from(JSON.stringify(x)));
  for (const [nom, chemin] of images) await poser(`images/${nom}`, readFileSync(chemin));
  for (const f of readdirSync(d)) if (!fichiers[f]) { rmSync(join(d, f)); modifies++; }

  statiques.set('source.js', readFileSync(WEB, 'utf8'));
  statiques.set('index.html', statiques.get('index.html').replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`));
  statiques.set('robots.txt', 'User-agent: *\nDisallow: /\n');
  statiques.set('verrou.json', JSON.stringify({ sel: secret.sel, iterations: secret.iterations }));
  for (const [nom, c] of statiques) { const f = join(dossier, nom); if (!existsSync(f) || readFileSync(f, 'utf8') !== c) { writeFileSync(f, c); modifies++; } }
  writeFileSync(fm, JSON.stringify({ sel: secret.sel, fichiers }), { mode: 0o600 });
  return { dossier, neuf, modifies, fichiers: Object.keys(fichiers).length, ...bilan };
}

/** Nouveau mot de passe, donc nouvelle clé et nouveaux noms : la prochaine préparation refait tout. */
export function renouvelerMotDePasse(nom, coffre = secrets(nom)) { K.creerSecret(coffre); }

export const resumer = (r) => [`${r.dossier}`,
  `${r.publies} personne(s) publiée(s), ${r.proteges} protégée(s) ; ${r.actes} acte(s), ${r.actesRetires} retiré(s) ; ${r.imagesRetirees} image(s) non autorisée(s) ; ${r.caviardes} texte(s) caviardé(s)`,
  `${r.modifies} fichier(s) à envoyer sur ${r.fichiers}. Rien n'est en ligne : l'envoi est ton action.`, r.neuf && 'Mot de passe créé. Pour le voir, dans ton propre terminal : ./gen publication mot-de-passe'];

/** Noms de famille des arbres de cette machine, tous statuts compris. */
const regles = () => ({ racine: PROJET, noms: nomsDesArbres(), ignorer: reglagesLocaux().verification_ignorer });
/** Dans un fil du projet, aucun arbre : le contrôle ne connaît aucun nom et doit le dire. */
const aveugle = ({ noms }, commande = 'verifier-depot') => noms.length ? null : `ATTENTION : aucun arbre sur cette machine, les noms de famille n’ont pas été comparés. À refaire là où sont les arbres : ./gen publication ${commande}`;
/** Une erreur, pas un message : c'est elle qui arrête Git. */
function refuser(l) {
  if (!l.length) return; const m = Map.groupBy(l, (x) => `${x.quoi} « ${x.trouve} »`);
  throw new Error(`à corriger avant de partager.\n${[...m].map(([k, v]) => `${k} : ${v.slice(0, 6).map((x) => `${x.fichier}${x.ligne ? `:${x.ligne}` : ''}`).join(', ')}${v.length > 6 ? `… (${v.length})` : ''}`).join('\n')}\nQue faire : skill /enregistrer`);
}
const refuserTests = (dossiers) => { const e = essayer(dossiers, PROJET); if (e) throw new Error(`des tests échouent.\n${e}`); };

export const commandes = {
  'verifier-depot': {
    sansArbre: true, long: true, aide: 'avant de partager le code : noms de tes arbres, adresses mail et chemins privés restés dans les fichiers versionnés',
    faire: () => { const r = regles(); refuser(verifierDepot(r)); return ['Rien de familial dans le dépôt.', aveugle(r)]; },
  },
  'verifier-historique': {
    sansArbre: true, long: true, aide: 'même contrôle sur chaque commit de toutes les branches connues ici, déjà envoyés compris',
    faire: () => { const r = regles(); refuser(controlerEnvoi({ ...r, tout: true })); return ['Rien de familial dans l’historique.', aveugle(r, 'verifier-historique')]; },
  },
  'controler-commit': {
    sansArbre: true, aide: 'lancé par Git avant un commit : ce qu’il contient, l’adresse de l’auteur, les tests des modules touchés',
    faire: () => { const { signalements, fichiers } = controlerCommit(regles()); refuser(signalements); refuserTests(testsDe(fichiers, PROJET)); return ['Contrôle du commit : rien à signaler.', aveugle(regles())]; },
  },
  'controler-message': { sansArbre: true, aide: '<fichier> lancé par Git : le message du commit ne nomme personne de l’arbre', faire: (_a, _o, [f]) => { refuser(controlerMessage(lireMessage(f), regles())); } },
  'controler-envoi': {
    sansArbre: true, aide: 'lancé par Git avant un envoi : tout le dépôt, chaque commit pas encore envoyé, tous les tests',
    faire: () => { refuser(controlerEnvoi(regles())); refuserTests(['modules', 'commun']); return ['Contrôle de l’envoi : rien à signaler.', aveugle(regles())]; },
  },
  preparer: {
    aide: '[--racine individu] [--titre "…"] prépare le dossier chiffré, sans le mettre en ligne',
    faire: async (a, o) => resumer(await preparer(lireLot(a), { titre: o.titre, racine: o.racine && trouverId(a, o.racine), images: imagesAutorisees(a.dossier) })),
  },
  'mot-de-passe': {
    aide: 'montre le mot de passe, seulement dans un vrai terminal',
    faire: (a) => {
      // Hors d'un terminal, la sortie serait gardée quelque part : conversation, journal, fichier.
      if (!process.stdout.isTTY) throw new Error('À lancer par l’utilisateur dans son propre terminal : ailleurs, le mot de passe serait enregistré');
      return K.lireSecret(secrets(a.nom))?.motDePasse ?? 'Aucun : lance d\'abord ./gen publication preparer';
    },
  },
  renouveler: { aide: 'change le mot de passe et la clé ; relancer ensuite preparer', faire: (a) => { renouvelerMotDePasse(a.nom); return 'Mot de passe renouvelé. Relance ./gen publication preparer, puis renvoie tout le dossier. Les copies déjà téléchargées restent lisibles avec l\'ancien.'; } },
};
