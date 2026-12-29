// Corriger un acte déjà en base : son texte, sa date, une personne citée. L'ancienne version reste dans l'audit, comme pour toute écriture.
import { parLaPorte } from '../../../commun/porte.js';
import { suivre } from '../../../commun/reflux.js';
import { geste } from '../../audit/contrat.js';
import { enregistrerActe, lireActe } from '../../memoire/contrat.js';
import { refus } from './donnees.js';

const exiger = (a, n) => { const x = lireActe(a, n); if (!x) throw refus(`Acte inconnu : A${n}`); return x; }, net = (t) => String(t ?? '').replace(/\r\n?/g, '\n').trim();
/** Place d'un passage, quels que soient ses blancs et retours à la ligne. */
export function placer(texte, passage) { const m = passage?.trim() && new RegExp(passage.trim().split(/\s+/).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+')).exec(texte ?? ''); return m ? [m.index, m.index + m[0].length] : null; }

/**
 * @param {{texte?:string, traduction?:string, langue?:string, doutes?:string, lecture?:'complete'|'partielle', date?:string, lieu?:string, avant?:{texte?:string, traduction?:string}}} c avant : ce que montrait la page ; s'il a changé depuis, rien n'est écrit
 * @returns {{suivre:Function|null, suivreTraduction:Function|null, changees:{id:number, avant:string, apres:string}[]}} suivre : du texte ancien au nouveau, s'il a changé ; changees : réponses dont le passage n'est plus le même
 */
export function corrigerActe(a, acte, { avant = {}, ...c }, auteur = 'Claude') {
  const x = exiger(a, acte), o = { id: acte };
  for (const k of ['texte', 'traduction']) if (avant[k] !== undefined && net(avant[k]) !== net(x[k])) throw Object.assign(refus('Le texte a changé depuis l’affichage. Rien n’a été enregistré : recharge la page.'), { code: 'perimee' });
  if (c.texte !== undefined) { if (!net(c.texte)) throw refus('La transcription ne peut pas être vide.'); if (net(c.texte) !== net(x.texte)) o.texte = net(c.texte); if (o.texte && x.sans_transcription) o.sans_transcription = ''; }
  if (c.lecture !== undefined) { if (!['complete', 'partielle'].includes(c.lecture)) throw refus('Lecture : « complete » ou « partielle »'); if (c.lecture !== x.lecture) o.lecture = c.lecture; }
  if (c.doutes !== undefined && net(c.doutes) !== net(x.doutes)) o.doutes = net(c.doutes) || null;
  for (const k of ['date', 'lieu']) if (c[k] !== undefined && net(c[k]) !== net(x[k])) { if (!net(c[k])) throw refus(`${k === 'date' ? 'La date' : 'Le lieu'} ne peut pas être vide.`); o[k] = net(c[k]); }
  if (c.traduction !== undefined || c.langue !== undefined) {
    const langue = net(c.langue ?? x.langue).toLowerCase(), traduction = net(c.traduction ?? x.traduction); if (!langue) throw refus('Dis dans quelle langue l’acte est écrit.'); if (c.traduction !== undefined && !traduction) throw refus('La traduction ne peut pas être vide.');
    if (langue !== x.langue) o.langue = langue; if (traduction && traduction !== net(x.traduction)) { o.traduction = traduction; const par = 'corrigée par l’utilisateur'; o.traduit_par = !x.traduction ? auteur : auteur !== 'Utilisateur' || x.traduit_par?.includes(par) || x.traduit_par === auteur ? x.traduit_par : [x.traduit_par, par].filter(Boolean).join(', '); }
  }
  if (Object.keys(o).length === 1) throw refus('Rien n’a changé.');
  return geste(a, () => parLaPorte(a, () => {
    enregistrerActe(a, o);
    const s = o.texte ? suivre(x.texte ?? '', o.texte) : null, st = o.traduction && x.traduction ? suivre(x.traduction, o.traduction) : null, changees = [];
    for (const d of a.db.prepare('SELECT id,passage FROM donnees_lues WHERE acte_id=? AND passage IS NOT NULL').all(acte)) {
      const la = placer(x.texte, d.passage), p = la ?? placer(x.traduction, d.passage), q = p && (la ? s : st)?.(...p); if (!q) continue; const apres = (la ? o.texte : o.traduction).slice(q.debut, q.fin); if (apres !== d.passage) a.db.prepare('UPDATE donnees_lues SET passage=? WHERE id=?').run(apres, d.id);
      if (q.change) changees.push({ id: d.id, avant: d.passage, apres });
    }
    return { suivre: s, suivreTraduction: st, changees };
  }));
}

const CHAMPS = ['role', 'nom', 'prenoms', 'sexe', 'age', 'metier', 'lieu', 'note'];
/** Corrige une personne citée, ou en ajoute une oubliée (sans numéro). Un champ vide s'efface. @returns {number} son numéro */
export function corrigerPersonne(a, acte, mention, champs) {
  const x = exiger(a, acte), avant = mention == null ? {} : x.mentions.find((m) => m.id === mention); if (!avant) throw refus(`M${mention} n’est pas dans l’acte A${acte}`);
  const o = Object.fromEntries(CHAMPS.filter((c) => champs[c] !== undefined).map((c) => [c, net(champs[c]).replace(/\s+/g, ' ') || null])), apres = { ...avant, ...o };
  if (!apres.role) throw refus('Dis quel est son rôle dans l’acte.'); if (!apres.nom && !apres.prenoms) throw refus('Un nom ou un prénom est nécessaire.'); if (apres.sexe && !['M', 'F'].includes(apres.sexe)) throw refus('Sexe : M ou F');
  if (CHAMPS.every((c) => (apres[c] ?? null) === (avant[c] ?? null))) throw refus('Rien n’a changé.');
  return geste(a, () => parLaPorte(a, () => enregistrerActe(a, { id: acte, mentions: [{ ...(mention != null && { id: mention }), ...o }] }).mentions[0]));
}
