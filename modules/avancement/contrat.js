// Contrat public du module avancement. Seul fichier importable par les autres modules.
import { lister, listerRemis, declarer, confirmer, retirer } from './interne/declarations.js';
import { calculer, MOTS } from './interne/calcul.js';
import { lireActe } from '../memoire/contrat.js';
import { lireIndividus, refusees, dossier, lignee, actesAValider, recherchesDe, nomComplet, chercherIndividus } from '../validation/contrat.js';
import { lecture } from '../../commun/base.js';

export { declarer, confirmer, retirer };
/**
 * Où en est chaque personne, hors fratries : ses carrés, ses actes à valider, et ce qui attend la confirmation de l’utilisateur. Rien n'est enregistré.
 * Cite des vivants : jamais dans la version publiée.
 * @returns {{personnes:Object<string,{etat:'termine'|'a_valider'|'a_chercher', classiques:object[], approfondis:object[], aValider:number[], douteux:number[]}>, actes:object, recherches:object, propositions:object[]}}
 */
export const avancement = (a, jour = Math.floor(Date.now() / 864e5)) => lecture(a, () => {
  const { individus, unions, filiations } = lireIndividus(a, ['valide', 'a_valider', 'en_cours']), actes = new Map(), recherches = new Map(), declarations = lister(a), refus = refusees(a);
  const retenir = (n) => { if (n != null && !actes.has(String(n))) { const x = lireActe(a, n); if (x) actes.set(String(n), { id: String(n), type: x.type, date: x.date, lieu: x.lieu }); } };
  const sourcer = (l) => { for (const x of l) for (const s of x.sources) if (s.acte) { retenir(s.acte); s.acte = String(s.acte); } };
  for (const i of individus) {
    i.affiche = nomComplet(i); sourcer(i.faits); recherches.set(i.id, recherchesDe(a, i.id));
    i.mentions = dossier(a, i.id).mentions.filter((m) => m.mention && !refus.has(`${m.mention.acte_id}|${i.id}`)).map((m) => ({ acte: String(m.mention.acte_id), role: m.mention.role })); for (const m of i.mentions) retenir(m.acte);
  }
  for (const u of unions) { sourcer([u]); sourcer(u.faits); } sourcer(filiations);
  const aValider = actesAValider(a); for (const x of aValider) retenir(x.id);
  const r = calculer({ individus, unions, filiations, actes, fratrie: lignee(a).fratrie, aValider, recherches, declarations, remis: listerRemis(a), jour }), noms = new Map(individus.map((i) => [i.id, i.affiche]));
  return { ...r, propositions: declarations.filter((d) => !d.confirmee && r.personnes[d.individu]).map((d) => ({ ...d, nom: noms.get(d.individu), carre: [...r.personnes[d.individu].classiques, ...r.personnes[d.individu].approfondis].find((c) => c.dite?.id === d.id)?.nom ?? null })).filter((d) => d.carre) };
});

const SIGNE = { vert: '■', orange: '◪', barre: '▨', vide: '□' };
const dire = (r, c) => `  ${SIGNE[c.couleur]} ${c.nom}${c.avec ? ` avec ${c.avec.nom}` : ''} : ${c.mots}${c.actes.length ? ` (${c.actes.map((n) => `A${n}`).join(', ')})` : ''}${c.dite ? ` : ${c.dite.motif}${c.dite.confirmee ? '' : ` [proposition n° ${c.dite.id}]`}` : c.calcule ? ` : ${c.calcule}` : ''}${c.recherches.length ? ` ; recherches n° ${c.recherches.join(', ')}` : ''}${c.indices.length ? ` ; indices ${c.indices.map((n) => `A${n}`).join(', ')}` : ''}`;
export const commandes = {
  bilan: {
    aide: 'où en est l’arbre : personnes terminées, à valider, à chercher, et propositions qui attendent l’utilisateur',
    faire: (a) => {
      const r = avancement(a), l = Object.values(r.personnes), n = (e) => l.filter((p) => p.etat === e).length, tous = l.flatMap((p) => p.classiques), c = (k) => tous.filter((x) => x.couleur === k).length, v = (e) => tous.filter((x) => x.etat === e).length;
      return [`${l.length} personne(s) : ${n('termine')} terminée(s), ${n('a_valider')} avec un acte à valider, ${n('a_chercher')} à chercher`, `Carrés classiques : ${c('vert')} validé(s), ${c('orange')} à valider, ${c('barre')} introuvable(s) ou sans objet, ${c('vide')} vide(s), dont ${v('a_chercher')} jamais cherché(s)`, `${r.propositions.length} proposition(s) à confirmer par l’utilisateur`];
    },
  },
  voir: {
    aide: '<personne> ses carrés, en mots', long: true,
    faire: (a, o, mots) => {
      const r = avancement(a), t = mots.join(' '), l = /^[0-9a-f-]{8,}$/i.test(t) ? Object.keys(r.personnes).filter((id) => id.startsWith(t.toLowerCase())).map((id) => ({ id })) : t ? chercherIndividus(a, t).filter((i) => r.personnes[i.id]) : []; if (!l.length) return 'Aucune personne suivie à ce nom.';
      return l.flatMap(({ id }) => { const p = r.personnes[id]; return [`${nomComplet(dossier(a, id).individu)} (${id.slice(0, 8)}) : ${{ termine: 'terminé', a_valider: 'actes à valider', a_chercher: 'à chercher' }[p.etat]} ; ${p.aValider.length} acte(s) à valider, ${p.douteux.length} douteux`, ...p.classiques.map((c) => dire(r, c)), ' Approfondi', ...p.approfondis.map((c) => dire(r, c))]; });
    },
  },
  declarer: {
    aide: '<json> [{individu,element,etat:"introuvable|sans_objet|attente|attendu",motif,avec?,libelle?,lieu?,echeance?}] « introuvable » et « sans_objet » attendent l’utilisateur ; « attendu » ajoute un carré (libelle et lieu exigés)', json: true,
    faire: (a, o) => { const l = [o].flat().map((x) => declarer(a, x, 'Claude')); return `${l.length} ligne(s) notée(s) : n° ${l.join(', ')}`; },
  },
};
export { MOTS };
