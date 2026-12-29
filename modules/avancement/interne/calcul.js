// Les carrés de chaque personne : quels actes on a, lesquels attendent, lesquels restent à trouver. Calcul pur, sans base ni écran.
import { AN, afficherDate, lireDate } from '../../../commun/dates.js';
import { enVie } from '../../../commun/vie.js';
import { plat } from '../../../commun/noms.js';
import { genre, sujets, vies } from '../../validation/contrat.js';

/** Les six carrés classiques : une colonne par événement, une ligne publique, une ligne religieuse. */
export const COLONNES = { naissance: ['naissance', 'bapteme'], mariage: ['mariage', 'mariage_religieux'], deces: ['deces', 'sepulture'] };
export const APPROFONDIS = ['militaire', 'habitation', 'notaire', 'cadastre', 'justice'];
export const NOMS = { naissance: 'Naissance', bapteme: 'Baptême', mariage: 'Mariage civil', mariage_religieux: 'Mariage religieux', deces: 'Décès', sepulture: 'Sépulture', militaire: 'Militaire', habitation: 'Habitation', notaire: 'Notaire', cadastre: 'Cadastre', justice: 'Justice' };
/** Ce que chaque état veut dire, en mots : la couleur n'est jamais seule. */
export const MOTS = { valide: 'acte validé', a_valider: 'acte à valider', douteux: 'acte trouvé, encore douteux', introuvable: 'introuvable', sans_objet: 'sans objet', a_confirmer: 'à confirmer', attente: 'en attente', cherche: 'cherché sans succès', commence: 'recherche commencée', a_chercher: 'à chercher' };
const COULEUR = { valide: 'vert', a_valider: 'orange', douteux: 'orange', introuvable: 'barre', sans_objet: 'barre' };

const colonneDe = (e) => Object.keys(COLONNES).find((c) => COLONNES[c].includes(e)), autreLigne = (e) => COLONNES[colonneDe(e)]?.find((x) => x !== e);
const jour = (t) => lireDate(t).min, ETAT_CIVIL = { FR: [jour('20 septembre 1792'), 'le 20 septembre 1792'], BE: [jour('1 janvier 1796'), '1796 en Belgique'] };
/** Avant 1946 en Pologne, le registre du curé sert aussi d'état civil. */
const CURE_PL = jour('1 janvier 1946'), CONSCRIPTION = jour('1 janvier 1798');
/** Sans date de mariage, on admet qu'il précède les dix ans du premier enfant connu. C'est une estimation : le motif le dit, et un acte trouvé l'emporte. */
const APRES_ENFANT = Math.round(10 * AN);
const pays = (lieu) => !lieu ? null : /belgique/i.test(lieu) ? 'BE' : /pologne/i.test(lieu) ? 'PL' : /allemagne/i.test(lieu) ? 'DE' : /hongrie/i.test(lieu) ? 'HU' : /^en mer$/i.test(lieu) ? null : 'FR';
const bornes = (t) => { try { return lireDate(t); } catch { return null; } };
/** L'état civil n'existait dans aucun des pays possibles. */
const avantEtatCivil = (P, max) => P.size > 0 && [...P].every((p) => ETAT_CIVIL[p] && max < ETAT_CIVIL[p][0]);

// Qui l'acte concerne, quand ce n'est ni une naissance, ni un mariage, ni un décès. Un recensement concerne tout le foyer.
const CONCERNE = { militaire: /^(soldat|conscrit|militaire|recrue|matelot)/, notaire: /^(defunt|epou[xs]|testat|donat|vendeu|acheteu|acquereu)/, cadastre: /^(proprietaire|occupant)/, justice: /^(epou[xs]|demandeu|defendeu|condamne|accuse|mineur)/, autre: /^(mineur|enfant|epou[xs]|fiance|titulaire|interesse)/ };
const SANS_CARRE = /^(photo|journal|registre_page|recensement_page)/;

/**
 * @param {{individus:object[], unions:object[], filiations:object[], actes:Map<string,object>, fratrie:Set<string>, aValider:object[], recherches:Map<string,object[]>, declarations:object[], remis:object[], jour:number}} x
 *   individus : avec `mentions` [{acte, role}] ; aValider : `actesAValider` ; recherches : par personne, avec `elements`
 * @returns {{personnes:Object<string,object>, actes:Object<string,object>, recherches:Object<string,object>}}
 */
export function calculer(x) {
  const noms = new Map(x.individus.map((i) => [i.id, i.affiche])), sujet = sujets(x), vie = vies(x), suivi = new Map(x.aValider.map((y) => [String(y.id), { valide: y.valide, pour: y.pour ?? [], douteux: y.doutes.length > 0, personnes: y.personnes }]));
  const actesDe = new Map(x.individus.map((i) => [i.id, []])), actes = {}, recherches = {}, visees = new Map();
  for (const [n, l] of sujet) for (const id of l) actesDe.get(id)?.push(n);
  for (const [id, l] of x.recherches) for (const r of l) { recherches[r.id] = Object.fromEntries(['id', 'issue', 'nom', 'prenoms', 'type', 'lieu', 'debut', 'fin', 'ou', 'resultat', 'faite', 'par'].map((c) => [c, r[c]])); for (const e of r.elements) visees.set(`${r.id} ${e}`, [...(visees.get(`${r.id} ${e}`) ?? []), id]); }
  const citer = (n) => { const s = suivi.get(n), y = x.actes.get(n); actes[n] ??= { id: +n, type: y.type, date: bornes(y.date) ? afficherDate(y.date) : y.date, lieu: y.lieu, valide: !!s?.valide, douteux: !!s?.douteux }; return +n; };

  /** Les carrés que remplit un acte. Un acte du curé d'avant l'état civil est religieux, même enregistré comme « naissance ». */
  const remplit = (n) => {
    const y = x.actes.get(n), g = genre(y.type), d = y.date && bornes(y.date), p = pays(y.lieu); if (/^(table_|tombe$)/.test(y.type)) return [];
    if (!colonneDe(g)) return [];
    if (p === 'PL' && d && d.max < CURE_PL) return COLONNES[colonneDe(g)];
    return [d && p && avantEtatCivil(new Set([p]), d.max) ? COLONNES[colonneDe(g)][1] : g];
  };
  const lieuxDe = (i) => [...i.faits, ...x.unions.filter((u) => u.a === i.id || u.b === i.id).flatMap((u) => u.faits)].map((f) => f.lieu).concat((actesDe.get(i.id) ?? []).map((n) => x.actes.get(n).lieu));
  const paysDe = (faits, ...proches) => { const l = faits.map((f) => pays(f.lieu)).filter(Boolean); return new Set(l.length ? l : proches.flatMap(lieuxDe).map(pays).filter(Boolean)); };
  const index = new Map(x.individus.map((i) => [i.id, i])), personnes = {};

  for (const i of x.individus) {
    if (x.fratrie.has(i.id)) continue;
    const v = vie.get(i.id), mesActes = actesDe.get(i.id), mesRecherches = x.recherches.get(i.id) ?? [], dites = x.declarations.filter((d) => d.individu === i.id), remis = x.remis.filter((d) => d.individu === i.id);
    const unions = x.unions.filter((u) => u.a === i.id || u.b === i.id).map((u) => ({ u, conjoint: u.a === i.id ? u.b : u.a, date: bornes(u.faits.find((f) => f.type === 'MARIAGE' && f.date)?.date) }));
    /** Le mariage que concerne un acte ; null si rien ne le dit. */
    const unionDe = (n) => unions.length < 2 ? unions[0] ?? null : unions.find((m) => m.conjoint && sujet.get(n).includes(m.conjoint)) ?? unions.find((m) => m.u.faits.some((f) => f.sources.some((s) => String(s.acte) === n))) ?? null;
    const unionCherchee = (r, e) => { const l = visees.get(`${r.id} ${e}`) ?? []; if (unions.length < 2) return unions[0] ?? null; const m = unions.filter((y) => l.includes(y.conjoint)); if (m.length) return m[0]; const d = unions.filter((y) => y.date && r.debut != null && y.date.min >= jour(`${r.debut}`) && y.date.max <= bornes(`${r.fin ?? r.debut}`).max); return d.length === 1 ? d[0] : undefined; };
    const mariages = unions.length ? [...unions] : [null]; if (unions.length > 1 && mesActes.some((n) => genre(x.actes.get(n).type).startsWith('mariage') && remplit(n).length && !unionDe(n))) mariages.push(null);

    /** Le bloc de cette personne suffit, même si le reste de l'acte attend (décision 028). */
    const bonPour = (n) => { const s = suivi.get(String(n)); return !!s && (s.valide || s.pour.includes(i.id)); };
    const carres = [], ajoutes = dites.filter((d) => d.etat === 'attendu'), ici = (lieu, d) => ` ${plat(lieu)} `.includes(` ${plat(d.lieu)} `);
    const meme = (d, m) => !d.avec ? unions.length < 2 || !m : d.avec === m?.conjoint;
    /** @param {{element:string, m?:object|null, ajoute?:object, calcule?:{motif:string, commun?:boolean}|null, jumeau?:boolean, reprend?:boolean}} o jumeau : un seul registre pour les deux lignes ; reprend : hérite des recherches de la ligne publique, qui n'existait pas ; calcule : pourquoi l'acte serait sans objet, commun aux deux lignes ou non */
    const poser = ({ element: e, m, ajoute, calcule: raison, jumeau, reprend, autre, rang }) => {
      const mariage = colonneDe(e) === 'mariage', a_moi = (lieu) => ajoute ? ici(lieu, ajoute) : !ajoutes.some((d) => d.element === e && ici(lieu, d)), elements = jumeau || reprend ? [e, autreLigne(e)] : [e];
      const siens = mesActes.filter((n) => autre ? autre.includes(n) : remplit(n).includes(e) && a_moi(x.actes.get(n).lieu) && (!mariage || unionDe(n) === m)).map(citer);
      const cherchees = mesRecherches.filter((r) => elements.some((z) => r.elements.includes(z) && (!mariage || unionCherchee(r, z) === m)) && a_moi(r.lieu)).map((r) => r.id).reverse();
      const dite = dites.find((d) => d.etat !== 'attendu' && (d.element === e || (jumeau && d.element === autreLigne(e))) && (d.libelle ?? null) === (ajoute?.libelle ?? null) && (!mariage || meme(d, m)));
      // L’utilisateur l'a remis à chercher : le calcul s'efface. Remettre le décès d'un « peut-être en vie » vaut aussi pour sa sépulture.
      const leve = raison && remis.some((d) => !d.libelle && (d.element === e || (raison.commun && d.element === autreLigne(e))) && (!mariage || meme(d, m))), calcule = leve ? null : raison;
      const indices = mesActes.filter((n) => { const t = x.actes.get(n).type; return !ajoute && (t === 'tombe' ? e === 'sepulture' : /^table_/.test(t) && genre(t) === e) && (!mariage || unionDe(n) === m); }).map(citer);
      const issues = cherchees.map((r) => recherches[r].issue), bons = siens.filter((n) => bonPour(n));
      const etat = siens.length ? bons.length ? 'valide' : siens.every((n) => actes[n].douteux) ? 'douteux' : 'a_valider'
        : dite && COULEUR[dite.etat] && dite.confirmee ? dite.etat : calcule ? 'sans_objet' : dite && COULEUR[dite.etat] ? 'a_confirmer' : dite ? 'attente'
        : !issues.length ? 'a_chercher' : issues.some((s) => s === 'incomplet' || s === 'trouve') ? 'commence' : 'cherche';
      const c = { cle: [e, m?.conjoint, ajoute?.libelle, rang && autre[0]].filter(Boolean).join('|'), element: e, nom: ajoute?.libelle ?? NOMS[e] ?? e, colonne: colonneDe(e) ?? null, ligne: colonneDe(e) ? COLONNES[colonneDe(e)][0] === e ? 'public' : 'religieux' : null, etat, couleur: COULEUR[etat] ?? 'vide', mots: etat === 'a_confirmer' ? `${MOTS[dite.etat]} ? à confirmer` : MOTS[etat], actes: siens, valides: bons, indices, recherches: cherchees };
      if (mariage && m?.conjoint) c.avec = { id: m.conjoint, nom: noms.get(m.conjoint) }; if (ajoute) c.ajoute = { id: ajoute.id, motif: ajoute.motif, lieu: ajoute.lieu };
      if (siens.length ? jumeau || siens.some((n) => remplit(String(n)).length > 1) : jumeau) c.note = 'En Pologne avant 1946, le registre du curé sert aussi d’état civil.';
      if (!siens.length && dite) c.dite = { id: dite.id, etat: dite.etat, motif: dite.motif, auteur: dite.auteur, confirmee: dite.confirmee, echeance: dite.echeance, cree: dite.cree }; if (!siens.length && etat === 'sans_objet' && calcule && !(dite?.confirmee && COULEUR[dite.etat])) c.calcule = calcule.motif; if (!siens.length && leve) c.leve = raison.motif;
      carres.push(c);
    };
    const e = i.sexe === 'F' ? 'e' : '', limite = (P) => [...P].map((p) => ETAT_CIVIL[p][1]).join(' ou ');
    const paire = (colonne, P, max, avant, m, autres = null, estime = false) => {
      const tot = avantEtatCivil(P, max), jumeau = P.size === 1 && P.has('PL') && max < CURE_PL, [pub, rel] = COLONNES[colonne];
      poser({ element: pub, m, jumeau, calcule: tot ? { motif: `${avant}${estime ? ' sans doute' : ''} avant ${limite(P)}${estime ? ', d’après les naissances et les décès connus' : ''} : l’état civil n’existait pas.` } : autres }); poser({ element: rel, m, jumeau, reprend: tot, calcule: autres });
      for (const d of ajoutes) if (COLONNES[colonne].includes(d.element) && (colonne !== 'mariage' || meme(d, m))) poser({ element: d.element, m, ajoute: d });
    };
    const faits = (...t) => i.faits.filter((f) => t.includes(f.type));
    paire('naissance', paysDe(faits('NAISSANCE', 'BAPTEME'), i), v.n.max, `Né${e}`, null);
    for (const m of mariages) {
      const c = m?.conjoint, enfants = x.filiations.filter((f) => f.parent === i.id && (!c || x.filiations.some((g) => g.enfant === f.enfant && g.parent === c))).map((f) => vie.get(f.enfant)?.n.max ?? Infinity);
      paire('mariage', paysDe(m?.u.faits.filter((f) => f.type === 'MARIAGE') ?? [], i, ...(c && index.has(c) ? [index.get(c)] : [])), m?.date?.max ?? Math.min(v.d.max, c ? vie.get(c)?.d.max ?? Infinity : Infinity, Math.min(...enfants) + APRES_ENFANT), `Marié${e}`, m, null, !m?.date);
    }
    const mort = v.decede || mesActes.some((n) => colonneDe(genre(x.actes.get(n).type)) === 'deces'), vivant = !mort && ['oui', 'peut-etre'].includes(enVie(v, x.jour)) ? { motif: `Peut-être en vie : aucun décès connu, né${e} il y a moins de 110 ans.`, commun: true } : null;
    paire('deces', paysDe(faits('DECES', 'INHUMATION'), i), v.d.max, `Mort${e}`, null, vivant);

    const P = paysDe(faits('NAISSANCE', 'BAPTEME'), i), service = i.sexe === 'F' ? { motif: 'Les femmes n’étaient pas appelées.' } : i.sexe === 'M' && P.size && [...P].every((p) => ETAT_CIVIL[p]) && v.n.max + 20 * AN < CONSCRIPTION ? { motif: 'Il avait plus de 20 ans quand la conscription a été créée, en 1798.' } : null;
    const documents = new Map(); for (const { acte: n, role } of i.mentions ?? []) {
      const y = x.actes.get(n), g = genre(y.type); if (colonneDe(g) || SANS_CARRE.test(y.type)) continue;
      if (g !== 'habitation' && !CONCERNE[g].test(plat(role))) continue; const cle = g === 'autre' ? y.type : g; documents.set(cle, new Set([...(documents.get(cle) ?? []), n]));
    }
    for (const n of new Set([...documents.values()].flatMap((s) => [...s]))) if (!mesActes.includes(n)) mesActes.push(n);
    // Un carré par document, du plus ancien au plus récent ; un type attendu sans document garde un carré.
    const debut = (n) => { const d = bornes(x.actes.get(n).date); return d ? Math.max(d.min, -1e9) : Infinity; };
    for (const k of [...APPROFONDIS, ...[...documents.keys()].filter((k) => !APPROFONDIS.includes(k))]) {
      const l = [...(documents.get(k) ?? [])].filter((n) => !ajoutes.some((d) => d.element === k && ici(x.actes.get(n).lieu, d))).sort((n, m) => debut(n) - debut(m) || n - m);
      for (const [r, n] of (l.length ? l : [null]).entries()) poser({ element: k, autre: n ? [n] : [], rang: r, calcule: k === 'militaire' ? service : null });
    }
    for (const d of ajoutes) if (APPROFONDIS.includes(d.element)) poser({ element: d.element, ajoute: d, autre: [...(documents.get(d.element) ?? [])].filter((n) => ici(x.actes.get(n).lieu, d)) });
    for (const c of carres) if (!NOMS[c.element]) c.nom = c.nom.charAt(0).toUpperCase() + c.nom.slice(1).replace(/_/g, ' ');

    const classiques = carres.filter((c) => c.colonne), aValider = [], douteux = []; for (const [n, s] of suivi) if (!bonPour(n) && s.personnes.includes(i.id)) (s.douteux ? douteux : aValider).push(citer(n));
    personnes[i.id] = { etat: classiques.some((c) => c.couleur === 'orange') ? 'a_valider' : classiques.every((c) => c.couleur !== 'vide') ? 'termine' : 'a_chercher', classiques, approfondis: carres.filter((c) => !c.colonne), aValider, douteux };
  }
  return { personnes, actes, recherches };
}
