// Contrat public du module lecture. Seul fichier importable par les autres modules.
import { jouer } from '../../commun/regles.js';
import { parLaPorte } from '../../commun/porte.js';
import { lireActe, reindexer } from '../memoire/contrat.js';
import { attendues, donneesLues, enregistrerDonnee, retirerDonnee, retirerLien } from './interne/donnees.js';
import { controlerEntree, enregistrer, manques } from './interne/porte.js';
import { corrigerActe, corrigerPersonne, placer } from './interne/correction.js';
import { REGLES } from './interne/regles.js';

export { attendues, controlerEntree, corrigerActe, corrigerPersonne, placer, donneesLues, enregistrer, enregistrerDonnee, retirerDonnee, retirerLien };
/**
 * Contrôles L1 à L3 d'un acte.
 * @param {object[]} connues données déjà tirées de l'acte et rangées ailleurs (module report) : { mention, nature }
 */
export const controlerLecture = (a, x, connues = []) => jouer(REGLES, { acte: x, attendues: attendues(x), donnees: [...donneesLues(a, x), ...connues] });

const acteDe = (a, n) => { const x = lireActe(a, +String(n).replace(/^A/i, '')); if (!x) throw new Error(`Acte inconnu : ${n}`); return x; };
export const commandes = {
  enregistrer: {
    aide: '<json> seule entrée d’un acte : {type,date,lieu,texte,lecture,doutes,reference,langue,traduction,traduit_par,sans_transcription:"raison",vues:[id],zones:{"id de vue":[g,h,l,h en %]} | sans_localisation:"raison",mentions:[{role,nom,prenoms,sexe,age,metier,lieu,note}],donnees:[{de:rang,nature,statut?,date|valeur,lieu,passage?,motif?} | {de,nature:"PERE",vers:rang}],absentes:{"rang":["CONJOINT"]},famille?:true} ; avec id : complète, seulement ce qui change ; une personne déjà citée porte son id (./gen memoire voir-acte), et « mention » remplace « de »', json: true, long: true,
    faire: (a, { famille, ...o }) => { const r = enregistrer(a, o, { famille: !!famille }); return [`A${r.id} mentions ${r.mentions.map((m) => `M${m}`).join(' ')}`, ...r.manques.map((t) => `Sans réponse : ${t}`)]; },
  },
  reindexer: { aide: 'refait l’index des noms et des lieux de tous les actes, après un changement de commun/noms.js ou une restauration ; rien de lu ne change', faire: (a) => `${parLaPorte(a, () => reindexer(a))} forme(s) de nom ou de lieu corrigée(s)` },
  manques: { aide: '<acte> [--famille] ce qui n’a pas de réponse dans un acte déjà en base, d’après la grille complète (ce que seule la fiche porte n’est pas compté)', long: true, faire: (a, o, [n]) => { const x = acteDe(a, n), l = manques(x, donneesLues(a, x), { famille: !!o.famille }); return l.length ? l : 'Rien ne manque.'; } },
  acte: {
    aide: '<acte> données attendues, réponses connues et manques', long: true,
    faire: (a, o, [n]) => {
      const x = acteDe(a, n), nom = (id) => { const m = x.mentions.find((y) => y.id === id); return [m?.prenoms, m?.nom].filter(Boolean).join(' ') || `M${id}`; }, l = donneesLues(a, x);
      return [`A${x.id} ${x.type} ${x.date ?? 'sans date'}`, ...attendues(x).map((y) => { const r = l.find((d) => d.mention === y.mention && y.natures.includes(d.nature)); return `${y.niveau} ${nom(y.mention)}, ${y.natures.join(' ou ')} : ${r ? `${r.statut}${r.date || r.valeur ? `, ${r.date ?? r.valeur}` : ''}` : 'rien ici ; voir ./gen report bilan'}`; })];
    },
  },
};
