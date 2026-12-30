// Ce qu'un acte dit des liens entre les personnes qu'il nomme. Calcul pur : l'acte seul, jamais les fiches ni l'arbre généalogique.
import { plat } from '../../../commun/noms.js';
import { lireReglages } from '../../../commun/base.js';

const PARENTE = 'grand pere|grand mere|aieule?|pere|mere|freres?|soeurs?|oncle|tante|cousine?|neveu|niece|petit fils|petite fille|fils|fille|enfant|gendre|bru|conjointe?|femme|mari|epoux|epouse|veuf|veuve';
const CIBLES = 'epoux|epouse|mariee?|enfant|defunte?|decedee?|conjointe?';
const LIEN = new RegExp(`^(?:son |sa )?(${PARENTE})((?: (?:germaine?|(?:pa|ma)ternel(?:le)?|naturel(?:le)?|legitime|consanguine?|uterine?))*)(?: (?:(?:de l|du|de la) )?(${CIBLES}))?$`);
/** Un mot de parenté trop vague pour être dessiné : « beau-frère de l’époux ». */
const VAGUE = new RegExp(`^(?:son |sa )?(?:(?:beaux?|bel|belles?|demi|petite?|arriere|grande?) )*(?:${PARENTE}|parente?|alliee?)(?: .*\\b(?:${CIBLES})\\b| par alliance| precedente?)?$`);
/** Une note qui ne vient pas de l'acte : ce que l’utilisateur ou d'autres sources ont appris. */
const { utilisateur } = lireReglages(), AILLEURS = new RegExp(['utilisateur', utilisateur?.replace(/[^\p{L} -]/gu, ''), 't[ée]moignage', 'autres actes', '\\bindex\\b'].filter(Boolean).join('|'), 'i');
const NATURE = [['aieul', /^(grand (pere|mere)|aieul)/], ['parent', /^(pere|mere)/], ['fratrie', /^(frere|soeur)/], ['oncle', /^(oncle|tante)/], ['cousin', /^cousin/], ['neveu', /^(neveu|niece)/], ['petit-enfant', /^petit/], ['enfant', /^(fils|fille|enfant)/], ['gendre', /^(gendre|bru)/], ['conjoint', /./]];
const SUJETS = [/^defunte?$/, /^chef( de menage)?$/, /^mineure?$/, /^soldat$/, /^photographiee?$/, /^enfant$/];
const FONCTION = { cure: 'curé', officier: 'officier de l’état civil', heritier: 'héritier', beneficiaire: 'bénéficiaire', acquereur: 'acquéreur', celebrant: 'célébrant', fiance: 'fiancé', fiancee: 'fiancée', nourriciere: 'nourricière' };
const morceaux = (t) => String(t ?? '').replace(/[«»“”"]/g, '').split(/[;,().]/).map((x) => x.trim()).filter(Boolean);

/** « oncle paternel de l'épouse » → {nature, cote, cible, femme} ; {mot} si c'est trop vague ; null si ce n'est pas une parenté. */
function parenteDe(texte) {
  for (const mot of morceaux(texte)) {
    const p = plat(mot), m = LIEN.exec(p);
    if (m) return { nature: NATURE.find(([, r]) => r.test(m[1]))[0], cote: /paternel/.test(m[2]) ? 'pere' : /maternel/.test(m[2]) ? 'mere' : null, cible: m[3] ?? null, femme: /mere|aieule/.test(m[1]), mot };
    if (VAGUE.test(p)) return { mot };
  }
  return null;
}

/** Le nom de l'acte, quand la note dit qu'il diffère de celui qui a été relevé. */
function nomEcrit({ prenoms, nom, note }) {
  const n = note ?? '', p = /(?:appel|nomm)ée?s? « ?([^»]+?) ?» dans l.acte/i.exec(n)?.[1], f = /^écrite? (\p{Lu}[\p{L}-]+)$/u.exec(n)?.[1];
  return [p ?? prenoms, /absent de l.acte/.test(n) ? null : f ?? nom].filter(Boolean).join(' ') || null;
}
function deces(m, femme) {
  if (AILLEURS.test(m.note ?? '')) return null; const n = ` ${plat(m.note)} `;
  return /†/.test(m.note ?? '') || /(?<! du| de| la| l) (defunte?|decedee?|feue?|feus|morte?) /.test(n) ? `décédé${femme ? 'e' : ''}` : null;
}

/**
 * @param {{type:string, texte?:string, mentions?:{role?:string, nom?:string, prenoms?:string, sexe?:string, metier?:string, note?:string}[]}} acte
 * @returns {{racines:string[], personnes:{id:string, nom:string|null, detail:string, sujet:boolean}[], liens:{type:'parent'|'conjoint'|'fratrie', de:string, vers:string, role?:'pere'|'mere', deduit?:true}[], groupes:{titre:string, personnes:string[]}[]}|null}
 * « parent » va du parent à l'enfant. personnes : celles qui ont un lien ; les autres sont en texte dans groupes. null : rien à montrer.
 */
export function arbreActe({ type, texte, mentions = [] }) {
  // Une page ou une table entière mêle plusieurs familles : aucun lien sûr entre ses lignes.
  if (!texte?.trim() || !mentions.length || /^(registre_page|table_)/.test(type)) return null;
  const mariage = /^mariage/.test(type), liens = [], vides = [];
  const cites = mentions.map((m, i) => {
    const r = plat(m.role), hors = AILLEURS.test(m.note ?? ''), notes = hors ? [] : morceaux(m.note).map(plat), femme = m.sexe ? m.sexe === 'F' : /^(grand |premiere )?(mere|epouse|marraine|femme|fille|petite|defunte|tante|soeur|belle|declarante)\b/.test(r);
    const roles = [[/\btemoin/, 'témoin'], [/\bparrain/, 'parrain'], [/\bmarraine/, 'marraine'], [/\bdeclarant/, femme ? 'déclarante' : 'déclarant']].filter(([e, mot]) => e.test(r) || notes.includes(plat(mot)) || notes.includes(`aussi ${plat(mot)}`)).map(([, mot]) => mot);
    return { id: `p${i + 1}`, m, r, femme, roles, nom: nomEcrit(m), patronyme: plat(m.nom), voisin: /\bvoisine?\b/.exec([r, ...notes.filter((n) => /^voisine?$/.test(n))].join(' '))?.[0], notes };
  });
  // Un recensement passe d'un ménage au suivant : seul le premier se dessine, les autres se lisent. Sans cela, la femme du second irait au premier chef.
  const chefs = mariage ? [] : cites.filter((g) => /^chef/.test(g.r)).map((g) => cites.indexOf(g)), debut = /^recensement/.test(type) ? chefs[0] ?? 0 : 0, gens = cites.slice(debut, chefs[1]), menages = chefs.slice(1).map((d, i) => cites.slice(d, chefs[i + 2]));
  const role = (e) => gens.find((g) => e.test(g.r)), E = mariage ? role(/^epoux$/) : null, F = mariage ? role(/^epouse$/) : null, S = mariage ? null : SUJETS.map(role).find(Boolean) ?? null;
  const enfants = !mariage && S?.r === 'enfant' ? gens.filter((g) => g.r === 'enfant') : [], sujets = new Set([E, F, S, ...enfants].filter((g) => g && !/^chef/.test(g.r)));
  const racines = [E, F, S].filter(Boolean);

  const lier = (t, de, vers, x = {}) => { liens.push({ type: t, de: de.id, vers: vers.id, ...x }); return true; };
  const vide = () => { const v = { id: `v${vides.length + 1}`, nom: null, patronyme: '' }; vides.push(v); return v; };
  const tous = () => [...gens, ...vides], parent = (T, r) => { const l = liens.find((x) => x.type === 'parent' && x.vers === T.id && x.role === r); return l && tous().find((g) => g.id === l.de); }, parents = (T) => ['pere', 'mere'].map((r) => parent(T, r)).filter(Boolean);
  /** Père ou mère de T, en case vide si l'acte ne le nomme pas. */
  const exiger = (T, r) => { const p = parent(T, r); if (p) return p; const v = vide(); lier('parent', v, T, { role: r }); return v; };
  /** De quel côté est ce proche ? L'acte le dit, ou son nom de famille le laisse déduire. */
  const coteDe = (g, T, cote) => { if (cote) return { r: cote }; const l = ['pere', 'mere'].filter((r) => g.patronyme && parent(T, r)?.patronyme === g.patronyme); return l.length === 1 ? { r: l[0], deduit: true } : null; };
  /** Frère ou sœur de T : par leurs parents si l'acte les cite, sinon par un trait direct. */
  const fratrie = (g, T, x = {}) => { const l = parents(T); if (!l.length || x.deduit) return lier('fratrie', g, T, x); for (const p of l) lier('parent', p, g, { role: p === parent(T, 'pere') ? 'pere' : 'mere' }); return true; };
  /** Oncle ou tante de T, ou parent non nommé d'un cousin : d'un côté connu, déduit, ou des deux possibles. */
  const oncle = (g, T, cote) => {
    const c = coteDe(g.lui ?? g, T, cote), n = g.lui ? vide() : g; if (c) { fratrie(n, exiger(T, c.r), c.deduit && { deduit: true }); return n; }
    const l = parents(T); if (l.length < 2) { if (g.lui) vides.pop(); return null; }
    for (const p of l) lier('fratrie', n, p, { deduit: true }); return n;
  };
  const POSER = {
    parent: (g, T, d) => { const r = d.femme ? 'mere' : 'pere'; return !parent(T, r) && lier('parent', g, T, { role: r }); },
    aieul: (g, T, d) => { const c = coteDe(g, T, d.cote), r = d.femme ? 'mere' : 'pere'; if (!c) return false; const p = exiger(T, c.r); return !parent(p, r) && lier('parent', g, p, { role: r, ...(c.deduit && { deduit: true }) }); },
    conjoint: (g, T) => lier('conjoint', T, g), enfant: (g, T) => lier('parent', T, g, { role: T.femme ? 'mere' : 'pere' }), fratrie: (g, T) => fratrie(g, T),
    oncle: (g, T, d) => !!oncle(g, T, d.cote), cousin: (g, T, d) => { const n = oncle({ lui: g }, T, d.cote); return !!n && lier('parent', n, g); },
    neveu: (g, T) => { const v = vide(); fratrie(v, T); return lier('parent', v, g); }, 'petit-enfant': (g, T) => { const v = vide(); lier('parent', T, v, { role: T.femme ? 'mere' : 'pere' }); return lier('parent', v, g); },
    gendre: (g, T) => { const v = vide(); lier('parent', T, v, { role: T.femme ? 'mere' : 'pere' }); return lier('conjoint', v, g); },
  };
  if (E && F) lier('conjoint', E, F);
  for (const e of enfants.slice(1)) e.dit = { nature: 'fratrie', cible: null };
  for (const g of gens) if (!g.dit && !racines.includes(g)) g.dit = parenteDe(g.m.role) ?? (AILLEURS.test(g.m.note ?? '') ? null : parenteDe(g.m.note));
  const cible = (c) => /^(epoux|marie)$/.test(c ?? '') ? E : /^(epouse|mariee)$/.test(c ?? '') ? F : /^conjointe?$/.test(c ?? '') ? tous().find((g) => liens.some((l) => l.type === 'conjoint' && l.de === S?.id && l.vers === g.id)) : S;
  const poser = (g) => {
    const d = g.dit, enCommun = mariage && /^enfant legitime$/.test(g.r) && E && F; if (enCommun) return lier('parent', E, g, { role: 'pere' }) && lier('parent', F, g, { role: 'mere' });
    const premier = mariage && /^premiere? (epouse|epoux|mari|femme)$/.exec(g.r)?.[1]; if (premier) { const T = /epouse|femme/.test(premier) ? E : F; return !!T && lier('conjoint', T, g); }
    const T = d?.nature && cible(d.cible); return !!T && T !== g && POSER[d.nature](g, T, d);
  };
  // Les parents d'abord : ils décident du côté des oncles et des cousins.
  const RANG = ['conjoint', 'parent', 'aieul'], ordre = (g) => { const n = RANG.indexOf(g.dit?.nature); return n < 0 ? RANG.length : n + (g.dit.cible === 'conjoint' ? .5 : 0); };
  for (const g of gens.filter((x) => !racines.includes(x)).sort((x, y) => ordre(x) - ordre(y))) g.place = poser(g);

  const lies = new Set(liens.flatMap((l) => [l.de, l.vers])), fonction = (g) => g.m.metier ?? g.voisin ?? null;
  const detail = (g) => [fonction(g), sujets.has(g) ? null : deces(g.m, g.femme), ...g.roles].filter(Boolean).join(', ');
  const reste = gens.filter((g) => !lies.has(g.id) && !sujets.has(g) && g.nom), autre = (g) => g.roles.length || g.dit ? null : FONCTION[g.r] ?? (/^habitant$|^autre$|^cite$|^present$|^chef/.test(g.r) ? null : g.m.role);
  const dire = (g) => [g.nom, fonction(g) ?? autre(g), g.dit?.mot].filter(Boolean).join(', ');
  const cote = (g) => /^temoins? de (l )?epoux$/.test(g.notes.find((n) => /^temoin/.test(n)) ?? '') ? 'marié' : g.notes.some((n) => /^temoins? de l epouse$/.test(n)) ? 'mariée' : null;
  const temoins = reste.filter((g) => g.roles.includes('témoin') && !g.roles.some((r) => /^(par|mar)rain/.test(r))), deux = mariage && temoins.length > 0 && temoins.every(cote);
  const parrains = reste.filter((g) => g.roles.some((r) => /^(parrain|marraine)$/.test(r))), declarants = reste.filter((g) => !temoins.includes(g) && !parrains.includes(g) && g.roles.length);
  const groupes = [['Parrain et marraine', parrains], ['Déclarants', declarants], ...(deux ? [['Témoins du marié', temoins.filter((g) => cote(g) === 'marié')], ['Témoins de la mariée', temoins.filter((g) => cote(g) === 'mariée')]] : [['Témoins', temoins]]), ['Autres personnes', reste.filter((g) => !g.roles.length)]]
    .filter(([, l]) => l.length).map(([titre, l]) => ({ titre, personnes: l.map(dire) }));
  const membres = (l) => l.map((g) => [g.nom, g.m.role, g.m.metier].filter(Boolean).join(', ')); if (debut) groupes.push({ titre: 'Ménage commencé plus haut', personnes: membres(cites.slice(0, debut)) });
  for (const [chef, ...l] of menages) groupes.push({ titre: `Ménage de ${chef.nom ?? 'nom inconnu'}`, personnes: [[chef.nom, chef.m.metier].filter(Boolean).join(', '), ...membres(l)] });
  if (!liens.length && !groupes.length) return null;
  return { racines: liens.length ? racines.map((g) => g.id) : [], personnes: tous().filter((g) => lies.has(g.id)).map((g) => ({ id: g.id, nom: g.nom, detail: g.m ? detail(g) : '', sujet: sujets.has(g) })), liens, groupes };
}
