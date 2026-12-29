// Version locale et dynamique du site : lit la base à chaque changement, enregistre les décisions de l’utilisateur.
// N'écoute que cette machine ; une autre page web ouverte dans le navigateur ne peut ni lire ni décider.
import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { basename, dirname, extname, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { aValider, carnetDe, decider, arbitrer, annulerDecision, trouverId, signatures, deciderSignature, informations, actesAValider, commenter, effacerCommentaire, transmettre, reglerFil } from '../../validation/contrat.js';
import { lister, repondre as repondreAction, reprendre } from '../../actions/contrat.js';
import { lister as listerIndices, inscrire, effacer as effacerIndice } from '../../indices/contrat.js';
import { avancement, confirmer, declarer as declarerElement, retirer } from '../../avancement/contrat.js';
import { entourage, preparer as preparerEntourage } from '../../entourage/contrat.js';
import * as avis from '../../avis/contrat.js';
import * as reperage from '../../reperage/contrat.js';
import * as report from '../../report/contrat.js';
import { aResoudre, anomalies, ecarter, reprendre as reprendreDonnee, retablir, trancher, verifier } from '../../report/contrat.js';
import * as depots from '../../televersement/contrat.js';
import { nouveautes, relever, voir } from '../../nouveautes/contrat.js';
import { TUILES } from '../../carte/contrat.js';
import { arbreActe } from '../../arbreacte/contrat.js';
import { agir, detailler, lister as listerAudit } from '../../audit/contrat.js';
import { lireSignature, localiser } from '../../memoire/contrat.js';
import { exporterGedcom } from '../../arbre/contrat.js';
import { lireReglages, listerArbres, ouvrirArbre } from '../../../commun/base.js';
import { bloc, lireLot } from './lot.js';
import { preparer } from './paquets.js';
import { dossiersDe, imageDe } from './dossiers.js';
import { lisible, vignette } from './vignettes.js';

const WEB = join(dirname(fileURLToPath(import.meta.url)), 'web');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.pdf': 'application/pdf' };
const CSP = `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src data:; img-src 'self' data: ${TUILES}; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'`;
/** Fichiers de la version locale : jamais dans « statiques », donc jamais publiés. */
const LOCAUX = ['arbres.js', 'validation.js', 'acte.js', 'a-faire.js', 'indices.js', 'dossiers.js', 'avancement.js', 'entourage.js', 'televersement.js', 'audit.js', 'justification.js', 'report.js', 'avis.js', 'reperage.js', 'correction.js'];
const erreur = (statut, texte) => Object.assign(new Error(texte), { statut });
const local = (hote) => /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(hote ?? '');

const corps = async (req) => { let t = ''; for await (const x of req) { t += x; if (t.length > 1e5) throw erreur(413, 'Demande trop longue'); } try { return JSON.parse(t); } catch { throw erreur(400, 'Demande illisible'); } };
/** Un fichier déposé, tel quel : trop gros, il est refusé sans attendre la fin. */
const brut = async (req) => { const l = []; let n = 0; if (+req.headers['content-length'] > depots.TAILLE) throw erreur(413, `Fichier trop gros : ${depots.TAILLE / 1e6} Mo au plus.`); for await (const x of req) { n += x.length; if (n > depots.TAILLE) throw erreur(413, `Fichier trop gros : ${depots.TAILLE / 1e6} Mo au plus.`); l.push(x); } return Buffer.concat(l); };
const numero = (x) => { const n = +x; if (!Number.isInteger(n) || n < 1) throw erreur(400, 'Numéro attendu'); return n; };
const fichier = (res, f) => {
  res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff' });
  return createReadStream(f).on('error', () => res.destroy()).pipe(res);
};

/** Le site d'un arbre : ses pages, ses décisions, sa relecture, ses dépôts. Rien n'est partagé avec un autre arbre. */
function monter(a, { titre, racine, relire, televerser, aviser, entete, tous }) {
  let etat = null, vu = null, avance = null, avanceVu = null, releve = null, tour = Date.now(); const horsLot = new Map(), version = () => a.db.prepare('PRAGMA data_version').get().data_version;
  /** La base a changé d'ici : tout se recalcule, et les pages ouvertes l'apprennent par `version`. */
  const perimer = () => { etat = null; avance = null; tour++; }, relecture = relire?.({ fini: perimer }, a), lecteur = televerser?.({ fini: perimer }, a), conseil = aviser?.({ fini: perimer }, a);
  // Une autre commande ./gen peut écrire pendant que le site est ouvert.
  const site = () => { const v = version(); if (!etat || v !== vu) { vu = v; etat = preparer(lireLot(a), { titre, racine }); } return etat; };
  /** Documents déposés sur une fiche ; sans lecteur, ils attendent. Un acte lu qui ne cite pas la personne n'est pas sur sa fiche : le lien mène à l'acte. */
  const depotsDe = (id) => depots.lister(a, id).map((d) => ({ ...d, etat: d.etat === 'lu' ? 'lu' : lecteur?.etat(d.id) ?? 'arrete', images: d.etat === 'lu' ? [] : d.pages.map((p, i) => `depot-${d.id}-${i + 1}`) }));
  const suivi = () => { const v = version(); if (!avance || v !== avanceVu) { avanceVu = v; avance = avancement(a); releve = null; } return avance; }, porte = () => { const { propositions } = suivi(); return releve ??= relever(a, propositions); };
  /** Ses témoins, et ce qu'ils peuvent débloquer. Ce qui sert à toutes les fiches se lit une fois par état de la base. */
  let proches = null; const entourageDe = (id) => { const v = `${version()}.${tour}`; if (proches?.v !== v) proches = { v, pret: preparerEntourage(a) }; return entourage(a, id, proches.pret); };
  /** Les actes déjà lus où elle est peut-être citée, et les autres voies. Lu une fois par état de la base, comme l'entourage. */
  let reperes = null; const pretReperage = () => { const v = `${version()}.${tour}`; if (reperes?.v !== v) reperes = { v, pret: reperage.preparer(a) }; return reperes.pret; }, reperageDe = (id) => ({ ...reperage.rapprochements(a, id, pretReperage()), reste: reperage.reste(a, id, pretReperage()) });
  /** Combien de points à résoudre par acte. Lu une fois par état de la base. */
  let comptees = null; const alertes = () => { const v = `${version()}.${tour}`; if (comptees?.v !== v) comptees = { v, n: anomalies(a).reduce((n, x) => ({ ...n, [x.acte]: (n[x.acte] ?? 0) + 1 }), [avis.compterDoutes(a), reperage.compterOublis(a, pretReperage())].reduce((n, l) => { for (const [k, x] of Object.entries(l)) n[k] = (n[k] ?? 0) + x; return n; }, {})) }; return comptees.n; };
  /** Une personne : ses carrés, et seulement les actes et les recherches qu'ils citent. */
  const suiviDe = (id) => {
    const r = suivi(), p = r.personnes[id]; if (!p) return null; const c = [...p.classiques, ...p.approfondis], prendre = (m, l) => Object.fromEntries([...new Set(l)].map((n) => [n, m[n]]));
    return { ...p, actes: prendre(r.actes, [...c.flatMap((x) => [...x.actes, ...x.indices]), ...p.aValider, ...p.douteux]), recherches: prendre(r.recherches, c.flatMap((x) => x.recherches)) };
  };
  /** Pour l'éventail : l'état de chacun, ses carrés en mots, et ce que l’utilisateur n'a pas encore vu. */
  const suiviCourt = () => { const r = suivi(), neuf = nouveautes(a, porte()); return { propositions: r.propositions, personnes: Object.fromEntries(Object.entries(r.personnes).map(([id, p]) => [id, { etat: p.etat, ...(neuf[id] && { neuf: neuf[id] }), carres: [...p.classiques, ...p.approfondis].map((c) => [c.avec && !c.ajoute && new Set(p.classiques.map((y) => y.avec?.id).filter(Boolean)).size > 1 ? `${c.nom} avec ${c.avec.nom}` : c.nom, c.etat]) }])) }; };
  const page = () => site().statiques.get('index.html')
    .replace('<meta charset="utf-8">', `<meta charset="utf-8">\n${entete()}`)
    .replace('</head>', '<link rel="stylesheet" href="audit.css">\n<link rel="stylesheet" href="justification.css">\n<link rel="stylesheet" href="report.css">\n<link rel="stylesheet" href="correction.css">\n<link rel="stylesheet" href="avis.css">\n<link rel="stylesheet" href="reperage.css">\n</head>')
    .replace('<script src="app.js">', `${LOCAUX.map((f) => `<script src="${f}"></script>\n`).join('')}<script src="app.js">`);
  /** Avis et initiatives ; actif : un Claude est là pour les rendre. */
  const avisDe = (quoi) => ({ ...avis.lister(a, quoi), actif: !!conseil });
  /** Un geste de l'utilisateur, et l'avis qu'il appelle : une seule ligne du journal. Ce qui est prêt part aussitôt. */
  const conseiller = (vise, faire) => { const r = avis.autour(a, vise, faire); conseil?.reveiller(); return r; };
  const DONNER = (n, o) => { if (!Object.hasOwn(avis.GESTES, o.geste)) throw erreur(400, 'Geste inconnu'); const r = avis.GESTES[o.geste](a, { ...o, ...(n && { acte: n }), ...(o.avis != null && { avis: numero(o.avis) }), ...(o.initiative != null && { initiative: numero(o.initiative) }) }); conseil?.reveiller(); if (r?.defait) { perimer(); exporterGedcom(a); } return r; };
  /** Un acte à vérifier, avec le nom public de ses images. */
  const acte = (n) => {
    const r = informations(a, n), noms = new Map([...site().images].map(([nom, f]) => [basename(f), nom])), 
      // Un acte sans personne de l'arbre n'est pas dans les paquets : son image gardée se montre quand même, en local seulement.
      nom = (f) => { if (!f) return null; const n = basename(f), c = isAbsolute(f) ? f : join(a.dossier, f); if (noms.has(n)) return noms.get(n); if (!existsSync(c)) return null; horsLot.set(n, c); return n; };
    return { ...r, lues: report.lecturesDe(a, n, r), revoir: report.aReverifier(a, n), avis: avisDe({ acte: n }), relecture: relecture ? relecture.etat(n) ?? { etat: 'libre' } : null, acte: Object.fromEntries(['id', 'type', 'date', 'lieu', 'texte', 'langue', 'traduction', 'traduit_par', 'lecture', 'doutes', 'reference', 'sans_transcription'].map((c) => [c, r.acte[c] ?? null])),
      arbre: arbreActe(r.acte), ou: r.acte.vues.map(localiser).filter(Boolean),
      images: r.acte.vues.map((v) => ({ id: v.id, numero: v.numero, vue: nom(v.image), recadrage: v.image ? null : nom(v.recadrage) })).filter((v) => v.vue || v.recadrage), lien: r.acte.url ?? r.acte.vues.map((v) => v.url ?? v.registre_url).find(Boolean) ?? null };
  };
  /** Le journal : tous les arbres ensemble, ou les gestes sur un acte, ou ceux sur une personne et ses actes. */
  const audit = (q) => {
    let apres = null; try { apres = JSON.parse(q.get('apres') ?? 'null'); } catch { /* refusé juste après */ } if (q.has('apres') && !(Array.isArray(apres) && apres.length === 3 && typeof apres[0] === 'string' && typeof apres[1] === 'string' && Number.isInteger(apres[2]))) throw erreur(400, 'Suite illisible');
    const o = { apres, ...(q.has('limite') && { limite: Math.min(100, numero(q.get('limite'))) }) }; if (q.has('acte')) return listerAudit([a], { ...o, acte: numero(q.get('acte')) });
    if (!q.has('individu')) return listerAudit(tous(), { ...o, texte: q.get('texte') ?? '' });
    const id = trouverId(a, q.get('individu')); return listerAudit([a], { ...o, individu: id, actes: site().paquets.get(`fiches/${bloc(id)}`)?.[id]?.preuves.map((x) => x.id) ?? [] });
  };
  /** Corriger un acte depuis sa page (module report). Chaque geste revérifie ce que la page montrait. */
  const CORRIGER = {
    texte: (n, o) => report.corrigerTexte(a, n, o, 'Utilisateur'), donnee: (n, o) => report.corriger(a, n, o, 'Utilisateur'), ajout: (n, o) => report.ajouter(a, n, o, 'Utilisateur'), retrait: (n, o) => report.retirer(a, n, String(o.cle)), revu: (n, o) => report.confirmer(a, n, String(o.cle)),
    affectation: (n, o) => report.affecter(a, n, numero(o.mention), o.individu ? trouverId(a, o.individu) : null, 'Utilisateur'),
  };
  const SUR_ACTE = { correction: (n, { geste, ...o }) => { if (!Object.hasOwn(CORRIGER, geste)) throw erreur(400, 'Geste inconnu'); conseiller({ acte: n, geste, donnee: geste === 'affectation' ? `mention/${o.mention}/personne` : o.cle, motif: o.motif }, () => CORRIGER[geste](n, o)); perimer(); exporterGedcom(a); }, verification: (n, o) => { const change = conseiller({ acte: n, decisions: o.decisions }, () => verifier(a, n, o.decisions)); perimer(); exporterGedcom(a); return { change }; }, commentaire: (n, o) => commenter(a, n, o), effacement: (n, o) => effacerCommentaire(a, n, o.commentaire), transmission: (n) => { transmettre(a, n); relecture?.prevenir(n); }, relance: (n) => relecture?.prevenir(n), reglement: (n, o) => reglerFil(a, n, o.commentaire, o.regle), avis: (n, o) => ({ change: DONNER(n, o) }), oubli: (n, o) => { if (!['ecarter', 'retablir'].includes(o.geste)) throw erreur(400, 'Geste inconnu'); (o.geste === 'ecarter' ? reperage.ecarterOubli : reperage.retablirOubli)(a, n, String(o.nom)); perimer(); } };

  const GESTES = { relancer: (n) => lecteur?.relancer(n), retirer: (n) => depots.retirer(a, n), vu: (n) => depots.noterVu(a, n) };
  /** Décisions de l’utilisateur. L'origine et le jeton sont déjà contrôlés. */
  async function ecrire(req, p1, json) {
    if (p1 === 'fichier') { let nom = ''; try { nom = decodeURIComponent(req.headers['x-nom'] ?? ''); } catch { /* le nom n'est que montré */ } return json(await depots.recevoir(a, await brut(req), nom)); }
    const { id: debut, ...o } = await corps(req);
    if (p1 === 'vu') { voir(a, porte(), o.acte != null ? { acte: numero(o.acte) } : { individu: trouverId(a, debut) }); return json({}); }
    try { return await appliquer(debut, o, p1, json); } finally { avance = null; }
  }
  async function appliquer(debut, o, p1, json) {
    if (p1 === 'signature') { const r = deciderSignature(a, debut, o); perimer(); return json({ ...r, image: null }); }
    if (Object.hasOwn(SUR_ACTE, p1)) { const n = numero(debut); const r = SUR_ACTE[p1](n, o); return json({ ...acte(n), change: r?.change }); }
    if (p1 === 'geste-depot') { const n = numero(debut), i = depots.individuDe(a, n); if (!Object.hasOwn(GESTES, o.geste)) throw erreur(400, 'Geste inconnu'); GESTES[o.geste](n); return json(depotsDe(o.pour ? trouverId(a, o.pour) : i)); }
    if (p1 === 'action') { const n = numero(debut); if (o.reprendre) reprendre(a, n); else repondreAction(a, n, o); return json(lister(a)); }
    const id = trouverId(a, debut);
    if (p1 === 'depot') { const { connus } = depots.deposer(a, { ...o, individu: id, acte: o.acte == null ? undefined : numero(o.acte) }); lecteur?.reveiller(); return json({ connus: connus ?? [], depots: depotsDe(id) }); }
    if (p1 === 'indice') { if ('efface' in o) effacerIndice(a, numero(o.indice), { individu: id, efface: o.efface === true }); else inscrire(a, { id: o.indice && numero(o.indice), individu: id, texte: o.texte, temoin: o.temoin }); return json(listerIndices(a, id)); }
    if (p1 === 'element') {
      if (o.confirmer) confirmer(a, numero(o.confirmer), id); else if (o.retirer) retirer(a, numero(o.retirer), id);
      else { if (!['introuvable', 'sans_objet', 'a_chercher'].includes(o.etat)) throw erreur(400, 'État attendu : introuvable, sans objet ou à chercher'); declarerElement(a, { individu: id, element: o.element, avec: o.avec, libelle: o.libelle, etat: o.etat, motif: o.motif }, 'Utilisateur'); }
      avance = null; tour++; return json(suiviDe(id));
    }
    if (p1 === 'reperage') { if (!['ecarter', 'retablir'].includes(o.geste)) throw erreur(400, 'Geste inconnu'); reperage[o.geste](a, { mention: numero(o.mention), individu: id, motif: o.motif }); perimer(); return json(reperageDe(id)); }
    if (p1 === 'avis-fiche') { DONNER(null, { ...o, individu: id }); return json(avisDe({ individu: id })); }
    if (p1 === 'arbitrage') { conseiller({ ...o, individu: id }, () => arbitrer(a, id, o, 'Utilisateur')); perimer(); exporterGedcom(a); return json(carnetDe(a, id)); }
    if (p1 === 'report') {
      const vise = { individu: id, nature: String(o.nature ?? ''), date: o.date, ...(o.geste !== 'retablir' && { acte: numero(o.acte), mention: numero(o.mention) }) };
      conseiller({ ...vise, geste: o.geste, motif: o.motif, ...(o.geste === 'retablir' && { acte: undefined }) }, () => { if (o.geste === 'reprendre') reprendreDonnee(a, vise, 'Utilisateur'); else if (o.geste === 'garder' || o.geste === 'retenir') trancher(a, { ...vise, garder: o.geste === 'garder', texte: o.motif, doute: o.doute === true }, 'Utilisateur'); else if (o.geste === 'ecarter') ecarter(a, { ...vise, motif: o.motif }, 'Utilisateur'); else if (o.geste === 'retablir') retablir(a, { individu: id, ...(o.reponse ? { reponse: numero(o.reponse) } : { ecart: numero(o.ecart) }) }); else throw erreur(400, 'Geste inconnu'); });
      perimer(); exporterGedcom(a); return json(aResoudre(a, id));
    }
    if (p1 !== 'decision' && p1 !== 'annulation') throw erreur(404, 'Adresse inconnue');
    const r = p1 === 'decision' ? decider(a, id, o) : annulerDecision(a, id);
    perimer(); exporterGedcom(a);
    return json({ ...r, carnet: carnetDe(a, id), file: aValider(a) });
  }
  function lire(res, p1, suite, envoyer, json, q) {
    if (p1 === '' || p1 === 'index.html') return envoyer(TYPES['.html'], page());
    if (p1 === 'source.js') return envoyer(TYPES['.js'], readFileSync(join(WEB, 'source.locale.js'), 'utf8'));
    if (LOCAUX.includes(p1)) return envoyer(TYPES['.js'], readFileSync(join(WEB, p1), 'utf8'));
    if (['audit.css', 'justification.css', 'report.css', 'correction.css', 'avis.css', 'reperage.css'].includes(p1)) return envoyer(TYPES['.css'], readFileSync(join(WEB, p1), 'utf8'));
    if (p1 === 'audit') return json(audit(q));
    // Une ligne de l'autre arbre se déplie aussi : son arbre est dans l'adresse.
    if (p1 === 'audit-detail') { const [nom, n] = suite.split('/'), b = tous().find((x) => x.nom === nom), x = b && detailler(b, numero(n)); if (!x) throw erreur(404, 'Ligne introuvable'); return json(x); }
    if (p1 === 'donnees') { const x = site().paquets.get(suite); if (!x) throw erreur(404, 'Données introuvables'); return json(x); }
    if (p1 === 'file') return json(aValider(a));
    if (p1 === 'a-faire') return json(lister(a));
    if (p1 === 'actes') { const n = alertes(); return json(actesAValider(a).map((x) => ({ ...x, alertes: n[x.id] ?? 0 }))); }
    if (p1 === 'acte') return json(acte(numero(suite)));
    // Les écartées y restent, pour pouvoir revenir dessus. Les images passent par leur nom de paquet.
    if (p1 === 'signatures') return json(signatures(a, { tout: true }).filter((s) => s.statut === 'ecarte' || (s.statut === 'propose' && s.confiance !== 'prouve')).map((s) => ({ ...s, image: `signature/${s.id}` })));
    if (p1 === 'signature') { let s; try { s = lireSignature(a, numero(suite)); } catch { throw erreur(404, 'Image introuvable'); } return fichier(res, join(a.dossier, s.image)); }
    if (p1 === 'indices') return json(listerIndices(a, trouverId(a, suite)));
    if (p1 === 'avancement') return json(suite ? suiviDe(trouverId(a, suite)) : suiviCourt());
    if (p1 === 'report') { const [quoi, n] = suite.split('/'); return json(aResoudre(a, quoi === 'acte' ? { acte: numero(n) } : trouverId(a, quoi))); }
    if (p1 === 'avis') { const [quoi, n] = suite.split('/'); return json(avisDe(quoi === 'acte' ? { acte: numero(n) } : { individu: trouverId(a, quoi) })); }
    if (p1 === 'reperage') { const [quoi, n] = suite.split('/'); return json(quoi === 'acte' ? reperage.oublis(a, { acte: numero(n) }, pretReperage()) : reperageDe(trouverId(a, quoi))); }
    if (p1 === 'entourage') return json(entourageDe(trouverId(a, suite)));
    if (p1 === 'dossiers') return json(dossiersDe(a, trouverId(a, suite)));
    if (p1 === 'dossier') { const x = dossiersDe(a).find((d) => d.id === suite); if (!x) throw erreur(404, 'Dossier introuvable'); return json({ ...x, personnes: x.personnes.flatMap((d) => { const p = site().paquets.get('index').personnes.find((q) => q.id.startsWith(d)); return p ? [{ id: p.id, nom: [p.p, p.n].filter(Boolean).join(' ') }] : []; }) }); }
    if (p1 === 'dossier-image') { const f = imageDe(a, suite); if (!f) throw erreur(404, 'Image introuvable'); return fichier(res, f); }
    if (p1 === 'carnet') return json(carnetDe(a, trouverId(a, suite)));
    if (p1 === 'version') return json(`${version()}.${tour}`);
    if (p1 === 'depots') return json(depotsDe(trouverId(a, suite)));
    if (p1 === 'images') { const [, n, page] = suite.match(/^depot-(\d+)-(\d+)$/) ?? []; if (n) return fichier(res, depots.imageDe(a, +n, +page)); const f = site().images.get(suite) ?? horsLot.get(suite); if (!f) throw erreur(404, 'Image introuvable'); return lisible(a, f).catch(() => f).then((v) => { fichier(res, v); }); }
    // Une image que sharp ne lit pas part telle quelle.
    if (p1 === 'vignettes') { const f = site().images.get(suite); if (!f) throw erreur(404, 'Image introuvable'); return vignette(a, f).catch(() => f).then((v) => { fichier(res, v); }); }
    const s = !suite && site().statiques.get(p1); if (!s) throw erreur(404, 'Adresse inconnue');
    return envoyer(TYPES[extname(p1)] ?? 'text/plain', s);
  }
  return { ecrire, lire, relecture, lecteur, conseil };
}

/**
 * Tous les arbres du même dossier, chacun à son adresse : /dupont/, /martin/. « / » mène à celui qui est donné.
 * L'arbre est dans l'adresse de chaque demande : une décision ne peut pas tomber dans un autre, même avec deux onglets.
 * @param {{relire?:(options:{fini:()=>void}, arbre:object)=>object, televerser?:(options:{fini:()=>void}, arbre:object)=>object, aviser?:(options:{fini:()=>void}, arbre:object)=>object}} options relire : surveillance des commentaires d'un arbre (module relecture) ; televerser : lecture des documents déposés (module televersement) ; sans elles, ils attendent. aviser : avis de Claude sur les gestes (module avis) ; sans elle, ils attendent. titre et racine ne valent que pour l'arbre donné
 * @returns {Promise<{adresse:string, fermer:()=>Promise<void>}>}
 */
export async function servir(a, { port = 4173, titre, racine, relire, televerser, aviser } = {}) {
  const jeton = randomBytes(18).toString('base64url'), parent = dirname(a.dossier), montes = new Map(), ouverts = new Map([[a.nom, a]]);
  const entete = () => `<meta name="jeton" content="${jeton}">\n<meta name="arbres" content="${listerArbres(parent).join(' ')}">\n<meta name="utilisateur" content="${encodeURIComponent(lireReglages(parent).utilisateur ?? '')}">`;
  /** L'arbre seul, sans son site : lire le journal de l'autre arbre ne réveille pas sa relecture. */
  const ouvrir = (nom) => { if (!ouverts.has(nom)) ouverts.set(nom, ouvrirArbre(nom, parent)); return ouverts.get(nom); };
  /** Le site d'un arbre, monté à la première visite. Un nom inconnu n'est jamais ouvert : cela créerait son dossier. */
  const chez = (nom) => {
    if (!listerArbres(parent).includes(nom)) throw erreur(404, 'Arbre inconnu');
    if (!montes.has(nom)) { const b = ouvrir(nom); montes.set(nom, { arbre: b, ...monter(b, { relire, televerser, aviser, entete, tous: () => listerArbres(parent).map(ouvrir), ...(b === a && { titre, racine }) }) }); }
    return montes.get(nom);
  };

  async function repondre(req, res) {
    const envoyer = (type, contenu) => { res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', 'content-security-policy': CSP }); res.end(contenu); }, json = (x) => envoyer('application/json', JSON.stringify(x));
    if (!local(req.headers.host)) throw erreur(403, 'Accès refusé');
    const { pathname, searchParams } = new URL(req.url, 'http://localhost'), [, nom, p1, ...reste] = decodeURIComponent(pathname).split('/');
    if (req.method === 'POST') {
      if (req.headers.origin !== `http://${req.headers.host}` || req.headers['x-jeton'] !== jeton) throw erreur(403, 'Le site a redémarré : recharge la page, puis recommence.');
      // Tout geste reçu ici est de l’utilisateur. La relecture et la lecture des dépôts, qu'il peut réveiller, signent elles-mêmes « Claude ».
      return agir({ auteur: 'Utilisateur', contexte: 'site' }, () => chez(nom).ecrire(req, p1, json));
    }
    if (req.method !== 'GET') throw erreur(405, 'Méthode refusée');
    // Les adresses de la page sont relatives : il faut la barre finale. Le navigateur garde ce qui suit le « # ».
    if (nom === '' || p1 === undefined) { if (nom) chez(nom); res.writeHead(302, { location: `/${nom || a.nom}/`, 'cache-control': 'no-store' }); return res.end(); }
    return chez(nom).lire(res, p1, reste.join('/'), envoyer, json, searchParams);
  }
  const serveur = createServer((req, res) => repondre(req, res).catch((e) => {
    const statut = e.statut ?? { perimee: 409, invalide: 400 }[e.code] ?? 500; if (statut === 500) console.error(e.stack);
    if (res.headersSent) return res.destroy();
    res.writeHead(statut, { 'content-type': 'application/json' }); res.end(JSON.stringify({ erreur: e.message }));
  }));
  await new Promise((ok, non) => { serveur.once('error', (e) => non(e.code === 'EADDRINUSE' ? new Error(`Le port ${port} est pris : le site est sans doute déjà ouvert sur http://localhost:${port}. Sinon : --port ${port + 1}`) : e)); serveur.listen(port, '127.0.0.1', ok); });
  // Ce qui a été transmis site fermé n'attend pas le commentaire suivant, dans aucun arbre.
  if (relire || televerser || aviser) for (const nom of listerArbres(parent)) { const m = chez(nom); m.relecture?.rattraper(); m.lecteur?.reveiller(); m.conseil?.rattraper(); }
  return {
    adresse: `http://localhost:${serveur.address().port}`,
    fermer: () => new Promise((ok) => { for (const m of montes.values()) { m.relecture?.fermer(); m.lecteur?.fermer(); m.conseil?.fermer(); } for (const b of ouverts.values()) if (b !== a) b.db.close(); serveur.close(ok); serveur.closeAllConnections(); }),
  };
}
