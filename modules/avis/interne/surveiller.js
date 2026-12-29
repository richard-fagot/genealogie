// File des avis : un à la fois, sans jamais retenir le site. La base dit où en est chacun : un arrêt ne perd rien, et une conclusion figée n'est pas redemandée.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { modifier } from '../../../commun/base.js';
import { lancer } from '../../../commun/claude.js';
import { jouer } from '../../../commun/regles.js';
import { agir, geste } from '../../audit/contrat.js';
import { aResoudre } from '../../report/contrat.js';
import { arbitragesDe, informations } from '../../validation/contrat.js';
import { REGLES, changees, consequencesDe, dires, empreintes, idsDe, lire, pieces, preparerAveugle } from './dossier.js';
import { rattraper } from './gestes.js';
import { listerInitiatives, proposer } from './initiatives.js';
import { AVEUGLE, ENSEMBLE, FINAL, REPONSE, manques, ranger } from './reponse.js';

const RENVOIS = 2, DEMANDES = 2, consigne = (nom) => readFileSync(new URL(`../consignes/${nom}.md`, import.meta.url), 'utf8'), LIRE = ['memoire chercher', 'memoire voir-acte', 'memoire deja-cherche', 'validation recherches', 'validation individus', 'validation doutes', 'entourage pistes', 'relecture zoom'];
/** executer(arbre, options de commun/claude.js) : remplacé par un faux dans les tests. */
export function surveiller(a, { executer = lancer, fini = () => {} } = {}) {
  let repos = Promise.resolve(), tourne = false, claude = null, ferme = false; const ouvert = () => { if (ferme) throw Object.assign(new Error('Site fermé'), { ferme: true }); };

  /** Un passage : ce qui manque est renvoyé, avec la seule liste des manques. */
  async function demander(compte, o, envoi, fournis) {
    let refaire = null;
    for (let n = 0; ; n++) {
      ouvert(); claude = executer(a, { ...o, demande: JSON.stringify(refaire ? { ...envoi, ta_reponse: refaire.r, a_refaire: refaire.l } : envoi, null, 1) }); const { resultat: r, tokens } = await claude.fin; compte.tokens += tokens; ouvert();
      const l = manques(a, r, fournis); if (!l.length || n >= RENVOIS) return r; refaire = { r, l };
    }
  }
  async function contredire(x, compte) {
    const dossier = mkdtempSync(join(tmpdir(), 'avis-')), decision = lire(x.decision, {});
    try {
      let figee = lire(x.aveugle), d = null; const connus = figee ? lire(x.pieces, []).map((p) => p.acte) : [];
      const monter = async (plus) => {
        d = await preparerAveugle(a, x, dossier, plus, [decision.avant]); const dits = [...dires(a, x).map((y) => y.texte), decision.texte, ...avant(x).map((y) => y.dit)].filter(Boolean);
        const fuites = jouer(REGLES, { envoi: d.envoi, dits }); if (fuites.length) throw new Error('Dossier arrêté avant l’envoi : il laissait voir ta réponse'); return d;
      };
      await monter(connus);
      if (!figee) {
        const plus = []; let r;
        for (let n = 0; ; n++) {
          const dernier = n >= DEMANDES; r = await demander(compte, { titre: 'Avis, à l’aveugle', consigne: consigne('aveugle'), forme: AVEUGLE, ferme: dossier }, { ...d.envoi, ...(dernier && { autres_actes_disponibles: [], plus_d_acte_possible: true }) }, d.actes);
          const neufs = dernier ? [] : (r.demande ?? []).filter((m) => d.permis.has(m) && !plus.includes(m)); if (!neufs.length) break; plus.push(...neufs.slice(0, 5)); await monter(plus);
        }
        figee = ranger(a, r, d.actes, d.noms); if (!figee.reponse) throw new Error('Claude n’a pas conclu');
        // Figée avant que la décision ne soit montrée : la base refuse ensuite de la changer.
        geste(a, () => { modifier(a.db, 'avis', x.id, { aveugle: JSON.stringify(figee), pieces: JSON.stringify(empreintes(a, d.actes)) }); a.db.prepare('UPDATE avis SET aveugle_le=CURRENT_TIMESTAMP WHERE id=?').run(x.id); });
      }
      const consequences = consequencesDe(a, x), r = await demander(compte, { titre: 'Avis, face à la décision', consigne: consigne('confrontation'), forme: FINAL, ferme: dossier }, { ...d.envoi, ta_conclusion: figee, decision: { dit: decision.dit ?? 'Aucune décision', ...(decision.texte && { explication: decision.texte }) }, fil: dires(a, x), consequences_directes: consequences }, d.actes);
      return { final: ranger(a, r, d.actes, d.noms), consequences };
    } finally { rmSync(dossier, { recursive: true, force: true }); }
  }
  /** Ce que Claude a déjà conclu sur la même donnée. */
  const avant = (x) => a.db.prepare('SELECT aveugle,final,le FROM avis WHERE objet=? AND id<? AND aveugle IS NOT NULL ORDER BY id').all(x.objet, x.id).flatMap((y) => [lire(y.aveugle)?.reponse, ...(lire(y.final)?.arguments ?? []).map((z) => z.dit)].filter(Boolean).map((dit) => ({ dit })));
  const alAise = (titre, forme) => ({ titre, forme, consigne: consigne('ensemble').replaceAll('<arbre>', a.nom), lire: LIRE });
  const initiative = (y) => ({ n: y.id, genre: y.genre, texte: y.texte, ...(y.etat === 'refusee' && { refusee_parce_que: y.suites.findLast((s) => s.nature === 'refusee')?.texte }) });
  async function regarder(x, compte) {
    const i = informations(a, x.acte_id), pris = empreintes(a, [x.acte_id]), miennes = listerInitiatives(a).filter((y) => y.acte_id === x.acte_id || y.individus.some((id) => i.groupes.some((g) => g.individu === id)));
    const envoi = { acte: { id: x.acte_id, type: i.acte.type, date: i.acte.date, lieu: i.acte.lieu, langue: i.acte.langue, texte: i.acte.texte, traduction: i.acte.traduction, doutes: i.acte.doutes, vues: i.acte.vues.filter((v) => v.image).map((v) => ({ vue: v.id, zone_de_l_acte: v.zone ?? null })) }, gestes_de_l_utilisateur: lire(x.decision, {}).gestes?.map((g) => g.dit) ?? [],
      personnes: i.groupes.map((g) => ({ nom: g.nom, role: g.role, individu: g.individu, donnees: g.donnees.filter((d) => !d.miroir).map((d) => `${d.libelle} : ${d.texte}${d.etat ? ` [jugé ${d.etat === 'conteste' ? 'faux' : 'juste'}]` : ''}${d.note ? ` (${d.note})` : ''}`) })),
      commentaires: i.commentaires.map((f) => f.messages.filter((m) => m.transmis).map((m) => `${m.auteur} : ${m.texte}`)).filter((l) => l.length), alertes_ouvertes: aResoudre(a, { acte: x.acte_id }).alertes.map((y) => [y.nom, y.nature, y.date ?? y.valeur ?? y.nomVers].filter(Boolean).join(', ')), initiatives_deja_faites: miennes.map(initiative) };
    const r = await demander(compte, alAise('Avis d’ensemble', ENSEMBLE), envoi); return { final: ranger(a, r), consequences: [], pieces: pris, initiatives: r.initiatives ?? [] };
  }
  async function repondre(x, compte) {
    const sur = x.sur_avis && a.db.prepare('SELECT * FROM avis WHERE id=?').get(x.sur_avis), ini = x.sur_initiative && listerInitiatives(a).find((y) => y.id === x.sur_initiative), decision = lire(x.decision, {}), actes = x.acte_id ? [x.acte_id] : [...new Set((arbitragesDe(a, x.individu_id)[x.cle]?.valeurs ?? []).flatMap((v) => [...String(v.source ?? '').matchAll(/\bA(\d+)/g)].map((m) => +m[1])))].slice(0, 5);
    const fil = a.db.prepare("SELECT decision,final FROM avis WHERE id<? AND ((sur_avis=? AND ? IS NOT NULL) OR (sur_initiative=? AND ? IS NOT NULL)) ORDER BY id").all(x.id, x.sur_avis, x.sur_avis, x.sur_initiative, x.sur_initiative).flatMap((y) => [`Utilisateur : ${lire(y.decision)?.texte}`, `Claude : ${lire(y.final)?.texte}`]);
    const envoi = { a_repondre: { sur: x.titre, geste: decision.dit, message: decision.texte ?? null }, ...(sur && { ton_avis: { a_l_aveugle: lire(sur.aveugle), final: lire(sur.final), decision: lire(sur.decision) } }), ...(ini && { ta_proposition: { texte: ini.texte, dit: ini.dit, deduit: ini.deduit } }), fil: x.acte_id || !x.cle ? fil : [...dires(a, x).map((y) => `${y.auteur} : ${y.texte}`), ...fil], valeurs_en_presence: x.individu_id && x.cle ? arbitragesDe(a, x.individu_id)[x.cle]?.valeurs?.map((v) => `${v.texte} (${v.source || 'sans acte'})${v.retenu ? ', retenue' : ''}`) : undefined, personnes: idsDe(x.individus), pieces: await pieces(a, actes) };
    const r = await demander(compte, alAise('Réponse', REPONSE), envoi); return { final: ranger(a, r), consequences: [], pieces: empreintes(a, actes) };
  }

  async function traiter(x) {
    const debut = Date.now(), compte = { tokens: 0 }, bilan = () => ({ tokens: x.tokens + compte.tokens, secondes: x.secondes + Math.round((Date.now() - debut) / 1000) });
    try {
      if (x.aveugle && changees(a, lire(x.pieces, []))) return geste(a, () => { modifier(a.db, 'avis', x.id, { etat: 'annule' }); const { id: _, aveugle: __, aveugle_le: ___, pieces: ____, ...reste } = x; a.db.prepare(`INSERT INTO avis(${Object.keys(reste).join(',')}) VALUES(${Object.keys(reste).map(() => '?').join(',')})`).run(...Object.values({ ...reste, etat: 'pret' })); });
      const { final, consequences, pieces: lues, initiatives = [] } = await { contradictoire: contredire, ensemble: regarder, reponse: repondre }[x.sorte](x, compte); ouvert();
      geste(a, () => {
        const refus = initiatives.map((y) => { const r = proposer(a, y, { acte: x.acte_id, avis: x.id }); return r.ecartee && `${y.texte} (${r.ecartee})`; }).filter(Boolean);
        modifier(a.db, 'avis', x.id, { etat: 'fait', final: JSON.stringify({ ...final, ...(refus.length && { non_retenues: refus }) }), consequences: JSON.stringify(consequences), ...(lues && { pieces: JSON.stringify(lues) }), ...bilan() }); a.db.prepare('UPDATE avis SET final_le=CURRENT_TIMESTAMP WHERE id=?').run(x.id);
      });
    } catch (e) { if (e.ferme || ferme) return; geste(a, () => modifier(a.db, 'avis', x.id, { etat: 'echec', erreur: e.message, ...bilan() })); } finally { claude = null; }
  }
  async function tourner() {
    try { while (!ferme) {
      const x = a.db.prepare("SELECT * FROM avis WHERE etat='pret' ORDER BY sorte='reponse' DESC, id LIMIT 1").get(); if (!x) break;
      geste(a, () => modifier(a.db, 'avis', x.id, { etat: 'en_cours' })); fini(); await traiter({ ...x }); fini();
    } } finally { tourne = false; }
  }
  /** Ce qui est prêt part. Sans rien à faire, ne coûte rien. */
  const reveiller = () => { if (tourne || ferme) return; tourne = true; repos = repos.then(() => agir({ auteur: 'Claude', contexte: 'avis' }, tourner)).catch((e) => { console.error(`Avis : ${e.stack}`); }); };
  return { reveiller, rattraper: () => { agir({ auteur: 'Claude', contexte: 'avis' }, () => rattraper(a)); reveiller(); }, attendre: () => repos, fermer: () => { ferme = true; claude?.arreter(); } };
}
