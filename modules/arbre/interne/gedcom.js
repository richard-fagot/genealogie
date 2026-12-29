// Export GEDCOM 7.0. Deux exports du même arbre sont identiques octet pour octet.
import { createHash } from 'node:crypto';
import { dateGedcom } from '../../../commun/dates.js';
import { nomNaissance } from '../../../commun/noms.js';
import { lireActe } from '../../memoire/contrat.js';
import { verifDe } from '../../validation/contrat.js';

const EVT = { NAISSANCE: 'BIRT', BAPTEME: 'CHR', DECES: 'DEAT', INHUMATION: 'BURI', RESIDENCE: 'RESI', RECENSEMENT: 'CENS', SUCCESSION: 'PROB', NATURALISATION: 'NATU', EMIGRATION: 'EMIG', IMMIGRATION: 'IMMI' };
const ATTR = { METIER: 'OCCU', TITRE: 'TITL', RELIGION: 'RELI', NATIONALITE: 'NATI' };
const EVT_FAM = { MARIAGE: 'MARR', DIVORCE: 'DIV', CONTRAT: 'MARC', BANS: 'MARB', FIANCAILLES: 'ENGA' };
/** Valeur d'une source pour la donnée : seul un acte validé par l’utilisateur vaut 3. */
const quay = (s) => ({ valide: 3, conteste: 0 })[s.verif] ?? (s.acte ? 2 : 1);
const court = (t) => createHash('sha256').update(t).digest('hex').slice(0, 16).toUpperCase();

/** @param {object} a arbre ouvert (pour les actes) @param {object} arbre résultat de charger() */
export function gedcom(a, arbre) {
  const l = [], sources = new Map();
  const dire = (n, tag, v) => {
    // Caractères de contrôle interdits par la norme ; un @ initial se double ; les retours à la ligne deviennent CONT.
    const [un, ...suite] = v == null || v === '' ? [''] : String(v).replace(/\r\n?/g, '\n').replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '').split('\n');
    const proteger = (s) => s.startsWith('@') ? `@${s}` : s;
    l.push(`${n} ${tag}${un ? ` ${proteger(un)}` : ''}`);
    for (const s of suite) l.push(`${n + 1} CONT${s ? ` ${proteger(s)}` : ''}`);
  };
  const pointeur = (n, tag, x) => l.push(`${n} ${tag} ${x}`);
  const xi = (id) => `@I${id.replace(/-/g, '').toUpperCase()}@`;
  const citer = (n, x) => {
    for (const s of x.sources) {
      const cle = s.acte ? `@SA${s.acte}@` : `@SD${court(s.libelle)}@`;
      sources.set(cle, s);
      pointeur(n, 'SOUR', cle);
      dire(n + 1, 'QUAY', quay(s));
      if (s.acte && s.verif !== 'valide') dire(n + 1, 'NOTE', s.verif === 'conteste' ? 'Contesté à la vérification de l’acte' : 'Non vérifié sur l’acte');
    }
  };
  const fait = (f, tags) => {
    const attr = ATTR[f.type], tag = attr ?? tags[f.type];
    const precis = f.date || f.lieu || f.valeur;
    if (attr) dire(1, tag, f.valeur ?? '?');
    else if (tag && tag !== 'RESI') dire(1, tag, precis ? null : 'Y');
    else if (tag) dire(1, tag, f.valeur);
    else { dire(1, 'EVEN', f.valeur ?? 'Y'); dire(2, 'TYPE', f.type.toLowerCase().replace(/_/g, ' ')); }
    const d = dateGedcom(f.date);
    if (d) { dire(2, 'DATE', d.date); if (d.phrase) dire(3, 'PHRASE', d.phrase); }
    if (f.lieu) dire(2, 'PLAC', f.lieu);
    if (tag && !attr && tag !== 'RESI' && f.valeur) dire(2, 'NOTE', f.valeur);
    if (f.note) dire(2, 'NOTE', f.note);
    citer(2, f);
  };

  // Une donnée jugée fausse par l’utilisateur ne sort pas ; un lien reste, avec sa note.
  const retenus = (l) => l.filter((f) => verifDe(f.sources) !== 'conteste');

  // Familles : un couple connu par une union ou par un enfant commun.
  const familles = new Map(), duIndividu = new Map(arbre.individus.map((i) => [i.id, { conjoint: [], enfant: [] }]));
  const famille = (h, w) => {
    const cle = [h ?? '', w ?? ''].join('|');
    if (!familles.has(cle)) {
      familles.set(cle, { x: `@F${court(cle)}@`, h, w, enfants: [], unions: [] });
      for (const id of new Set([h, w])) if (id) duIndividu.get(id).conjoint.push(familles.get(cle));
    }
    return familles.get(cle);
  };
  const sexe = (id) => arbre.index.get(id)?.sexe;
  for (const u of arbre.unions) {
    const inverse = sexe(u.a) === 'F' ? sexe(u.b) !== 'F' : sexe(u.b) === 'M' && sexe(u.a) !== 'M';
    const f = inverse ? famille(u.b, u.a) : famille(u.a, u.b);
    f.unions.push(u);
  }
  for (const [enfant, filiations] of arbre.parentsDe) for (const [adopte, fs] of Map.groupBy(filiations, (f) => f.nature === 'adoption')) {
    // Plusieurs pères ou mères possibles : une famille chacun, rien n'est perdu.
    const p = fs.filter((f) => f.role === 'pere'), m = fs.filter((f) => f.role === 'mere');
    for (let k = 0; k < Math.max(p.length, m.length); k++) {
      const liens = [p[k], m[k]].filter(Boolean), f = famille(p[k]?.parent, m[k]?.parent);
      if (!f.enfants.includes(enfant)) f.enfants.push(enfant);
      duIndividu.get(enfant).enfant.push({ f, adopte, liens });
    }
  }

  dire(0, 'HEAD'); dire(1, 'GEDC'); dire(2, 'VERS', '7.0'); dire(1, 'SOUR', 'GENEALOGIE'); dire(2, 'NAME', 'Généalogie'); dire(1, 'LANG', 'fr');
  for (const i of arbre.individus) {
    l.push(`0 ${xi(i.id)} INDI`);
    const barre = (s) => s.replace(/\//g, '-');
    if (i.nom || i.prenoms) {
      dire(1, 'NAME', `${barre(i.prenoms ?? '')}${i.prenoms && i.nom ? ' ' : ''}${i.nom ? `/${barre(i.nom)}/` : ''}`);
      if (i.prenoms) dire(2, 'GIVN', i.prenoms);
      if (i.nom) dire(2, 'SURN', i.nom);
    }
    // Le premier NAME est le préféré ; le nom reçu à la naissance suit, avec son type normalisé.
    const ne = nomNaissance({ nom: i.nom, faits: retenus(i.faits) });
    if (ne) {
      dire(1, 'NAME', `${barre(i.prenoms ?? '')}${i.prenoms ? ' ' : ''}/${barre(ne)}/`); dire(2, 'TYPE', 'BIRTH');
      if (i.prenoms) dire(2, 'GIVN', i.prenoms);
      dire(2, 'SURN', ne); citer(2, i.faits.find((f) => f.type === 'NOM_NAISSANCE' && f.valeur === ne));
    }
    for (const f of retenus(i.faits).filter((x) => x.type === 'NOM' && x.valeur)) { dire(1, 'NAME', f.valeur); dire(2, 'TYPE', 'AKA'); citer(2, f); }
    dire(1, 'SEX', i.sexe ?? 'U');
    for (const f of retenus(i.faits)) if (!['NOM', 'NOM_NAISSANCE'].includes(f.type)) fait(f, EVT);
    const { conjoint, enfant } = duIndividu.get(i.id);
    for (const { f, adopte, liens } of enfant) {
      pointeur(1, 'FAMC', f.x); dire(2, 'PEDI', adopte ? 'ADOPTED' : 'BIRTH');
      for (const x of liens) if (x.nature === 'reconnaissance') dire(2, 'NOTE', `Reconnu par ${x.role === 'pere' ? 'le père' : 'la mère'}`);
    }
    for (const f of conjoint) pointeur(1, 'FAMS', f.x);
    for (const { liens } of enfant) for (const x of liens) citer(1, x);
    dire(1, 'UID', i.id);
  }
  for (const f of familles.values()) {
    l.push(`0 ${f.x} FAM`);
    for (const u of f.unions) for (const x of retenus(u.faits)) fait(x, EVT_FAM);
    if (f.h) pointeur(1, 'HUSB', xi(f.h));
    if (f.w) pointeur(1, 'WIFE', xi(f.w));
    for (const e of f.enfants) pointeur(1, 'CHIL', xi(e));
    for (const u of f.unions) citer(1, u);
  }
  for (const [cle, s] of sources) {
    l.push(`0 ${cle} SOUR`);
    const x = s.acte && lireActe(a, s.acte);
    if (!x) { dire(1, 'TITL', s.libelle ?? `Acte A${s.acte}`); continue; }
    dire(1, 'TITL', [`Acte A${x.id} : ${x.type}`, x.date, x.lieu].filter(Boolean).join(', '));
    const ref = [x.reference, x.url, ...x.vues.map((v) => [v.site, v.depot, v.commune, v.registre, v.cote && `cote ${v.cote}`, v.numero != null && `vue ${v.numero}`, v.url ?? v.registre_url].filter(Boolean).join(', '))].filter(Boolean);
    if (ref.length) dire(1, 'PUBL', ref.join('\n'));
    if (x.texte) dire(1, 'TEXT', x.texte);
    if (x.doutes) dire(1, 'NOTE', `Doutes de lecture : ${x.doutes}`);
  }
  dire(0, 'TRLR');
  return `\uFEFF${l.join('\n')}\n`;
}
