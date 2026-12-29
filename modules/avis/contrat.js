// Contrat public du module avis. Seul fichier importable par les autres modules.
import './interne/schema.js';
import { geste } from '../audit/contrat.js';
import { trouverId } from '../validation/contrat.js';
import { compterDoutes, lister } from './interne/lister.js';
import { autour, demanderSur, lancerAttente, rattraper, relancer, suite, surInitiative } from './interne/gestes.js';
import { listerInitiatives, proposer, repondreInitiative } from './interne/initiatives.js';
import { evaluer } from './interne/evaluer.js';
import { surveiller } from './interne/surveiller.js';

export { autour, compterDoutes, lister, surveiller };
/** Les gestes de l'utilisateur sur un avis ou une initiative. Chacun ne fait que ce qu'il dit. */
export const GESTES = {
  demander: (a, o) => demanderSur(a, o), lancer: (a, o) => lancerAttente(a, o.acte), relancer: (a, o) => relancer(a, o.avis),
  maintenir: (a, o) => suite(a, o.avis, 'maintenu', o.texte), suivre: (a, o) => suite(a, o.avis, 'suivi', o.texte), repondre: (a, o) => suite(a, o.avis, 'repondu', o.texte), suspendre: (a, o) => suite(a, o.avis, 'suspens', o.texte),
  accepter: (a, o) => { repondreInitiative(a, o.initiative, 'acceptee', o.texte); }, refuser: (a, o) => { repondreInitiative(a, o.initiative, 'refusee', o.texte); }, discuter: (a, o) => geste(a, () => { surInitiative(a, repondreInitiative(a, o.initiative, 'repondu', o.texte), o.texte.trim()); }),
};
const tous = (a, sql) => a.db.prepare(sql).all(), lire = (t) => JSON.parse(t ?? 'null');
export const commandes = {
  bilan: { aide: 'à lire en début de séance : initiatives acceptées et recherches proposées, à faire par la session principale ; avis à trancher par l’utilisateur', long: true, faire: (a) => {
    const finis = new Set(tous(a, "SELECT avis_id FROM avis_suites WHERE nature='fait'").map((x) => x.avis_id)), avis = tous(a, "SELECT * FROM avis WHERE etat='fait'"), n = (e) => tous(a, `SELECT count(*) n FROM avis WHERE etat='${e}'`)[0].n, { avis: l } = lister(a, {});
    return [...listerInitiatives(a).filter((x) => x.etat === 'acceptee').map((x) => `À FAIRE initiative ${x.id}${x.acte_id ? `, A${x.acte_id}` : ''} (${x.genre}) : ${x.texte}`), ...avis.filter((x) => lire(x.final).recherche && !finis.has(x.id)).map((x) => `À CHERCHER avis ${x.id}, ${x.titre} : ${lire(x.final).departage}`),
      ...l.filter((x) => x.aTrancher).map((x) => `attend l’utilisateur : avis ${x.id}, ${x.titre} : Claude met en doute`), [n('attente') && `${n('attente')} avis en attente de la fin d’une relecture`, n('pret') && `${n('pret')} prêt(s) à partir`, n('echec') && `${n('echec')} en échec`, avis.length && `${avis.length} rendu(s), ${tous(a, 'SELECT sum(tokens) t FROM avis')[0].t} tokens`].filter(Boolean).join(', ') || 'Aucun avis.'];
  } },
  voir: { aide: '<acte|personne> avis et initiatives, texte complet', long: true, faire: (a, o, [q]) => { const { avis, initiatives } = lister(a, /^A?\d+$/i.test(q ?? '') ? { acte: +q.replace(/\D/g, '') } : { individu: trouverId(a, q) }); return JSON.stringify({ avis, initiatives }, null, 1); } },
  proposer: { aide: '<json> {genre:"information|rapprochement|lien|homonyme|doute|question|recherche|regle",texte,acte?,personnes?:[id],dit:[{acte,passage}],deduit?,nouveau?} initiative de Claude : une proposition, qui ne change rien ; refusée, elle ne revient qu’avec un acte nouveau', json: true, faire: (a, o) => { const r = proposer(a, o); return r.id ? `Initiative n° ${r.id}` : `Pas enregistrée : ${r.ecartee}.`; } },
  fait: { aide: '<avis|initiative> <n°> la suite demandée est faite', faire: (a, o, [quoi, n]) => { if (quoi === 'initiative') repondreInitiative(a, +n, 'fait', null, 'Claude'); else suite(a, +n, 'fait', null, 'Claude'); return 'Noté.'; } },
  traiter: { aide: 'rend tout de suite les avis prêts, sans le site', faire: async (a) => { rattraper(a); const s = surveiller(a); s.reveiller(); await s.attendre(); return commandes.bilan.faire(a); } },
  evaluer: { aide: 'dix décisions inventées dont trois fausses, soumises à Claude ; une vingtaine de passages, à la demande de l’utilisateur seulement', long: true, sansArbre: true, faire: async () => {
    const { arbre, lignes } = await evaluer(); return [`${lignes.filter((x) => x.faux && x.bon).length} erreur(s) sur ${lignes.filter((x) => x.faux).length} vue(s), ${lignes.filter((x) => !x.faux && !x.bon).length} objection(s) à tort ou échec(s). Arbre : ${arbre.dossier}`, ...lignes.map((x) => `${x.bon ? 'bon' : 'RATÉ'} ${x.faux ? '[décision fausse] ' : ''}${x.cas} : ${x.avis.erreur ?? x.avis.verdict}. À l’aveugle : ${x.avis.aveugle?.reponse ?? '?'} Avis : ${x.avis.final?.arguments[0]?.dit ?? '?'}`), `${lignes.reduce((n, x) => n + (arbre.db.prepare('SELECT tokens FROM avis WHERE id=?').get(x.avis.id)?.tokens ?? 0), 0)} tokens`];
  } },
};
