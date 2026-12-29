// Transforme un lot en paquets de données, sans rien écrire. La publication chiffre ces mêmes paquets.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { versionSignature, etatDonnee, etatCouple, fratrieDe, sujetDe } from '../../validation/contrat.js';
import { arbreActe } from '../../arbreacte/contrat.js';
import { localiser } from '../../memoire/contrat.js';
import { indexer, parentsSosa } from '../../arbre/contrat.js';
import { etapes, scriptsCarte } from '../../carte/contrat.js';
import { lireFrises, frisesDe, regimesDe, scriptFrise } from '../../frises/contrat.js';
import { lireDate, afficherDate } from '../../../commun/dates.js';
import { nomAffiche, nomNaissance } from '../../../commun/noms.js';
import { valides, vies, bloc, etat, solidite, sansFratrie } from './lot.js';
import { statistiques, racineParDefaut } from './statistiques.js';
import { reunir } from './faits.js';
import { WEB, script, style, polices } from './feuilles.js';
import { GROUPES, classer } from './preuves.js';
import { genre, sujets } from '../../validation/contrat.js';

const nomComplet = (i) => nomAffiche(i) || 'nom inconnu';
const fini = (x) => Number.isFinite(x) ? Math.round(x) : null;
const TITRES = { NAISSANCE: 'Naissance', BAPTEME: 'Baptême', DECES: 'Décès', INHUMATION: 'Inhumation', METIER: 'Métier', RESIDENCE: 'Résidence', NOM_NAISSANCE: 'Nom de naissance', NOM: 'Autre nom', TEMOIGNAGE: 'Témoignage', MILITAIRE: 'Service militaire', MARIAGE: 'Mariage', DIVORCE: 'Divorce', CONTRAT: 'Contrat de mariage' };
const titre = (t) => TITRES[t] ?? t.charAt(0) + t.slice(1).toLowerCase().replace(/_/g, ' ');

function an(f) {
  const d = f?.date && lireDate(f.date); if (!d) return '?';
  const p = d.p.a ?? new Date(d.p.min * 864e5).getUTCFullYear();
  return { simple: '', vers: 'v. ', avant: 'av. ', apres: 'ap. ', entre: 'v. ' }[d.type] + p;
}
/** Vert sur une fiche : l'acte entier, ou au moins le bloc de cette personne (décision 028). */
const estValidePour = (x, id) => !!x.valide || !!x.pour?.includes(id);
const evt = (i, ...types) => types.map((t) => i.faits.find((f) => f.type === t && (f.date || f.lieu))).find(Boolean);

/**
 * @param {import('./lot.js').Lot} lot
 * @param {{racine?:string, titre?:string}} o
 * @returns {{paquets:Map<string,object>, images:Map<string,string>, statiques:Map<string,string>}} images : nom → chemin absolu
 */
export function preparer(entier, o = {}) {
  // Une autre racine a d'autres fratries.
  const fratrie = (entier.fratrie && entier.individus.some((i) => i.id === o.racine) ? fratrieDe(entier, o.racine) : entier.fratrie) ?? new Set();
  // Frères et sœurs d'un ascendant : une fiche, mais ni éventail, ni carte, ni chiffres. Protégés, ils disparaissent.
  const principal = sansFratrie(entier, fratrie), lot = sansFratrie(entier, new Set(entier.individus.filter((i) => i.masque && fratrie.has(i.id)).map((i) => i.id)));
  const arbre = indexer(lot), { index } = arbre, V = vies(lot), paquets = new Map(), images = new Map();
  const racine = o.racine && index.has(o.racine) ? o.racine : racineParDefaut(principal);
  const frises = lireFrises(), unionsDe = new Map(lot.individus.map((i) => [i.id, []]));
  for (const u of lot.unions) for (const id of new Set([u.a, u.b])) unionsDe.get(id)?.push(u);

  const image = (chemin) => {
    if (!chemin) return null;
    const nom = `${createHash('sha256').update(chemin.split('/').pop()).digest('hex').slice(0, 24)}${extname(chemin)}`;
    images.set(nom, chemin); return nom;
  };
  const ranger = (genre, id, x) => { const c = `${genre}/${bloc(id)}`; if (!paquets.has(c)) paquets.set(c, {}); paquets.get(c)[id] = x; };

  // Écartées : jamais montrées. La version vient des valeurs de la base, le chemin absolu de l'image en moins.
  const signatures = (x, garder) => x.vues.flatMap((v) => v.signatures ?? []).filter((s) => s.statut !== 'ecarte' && garder(s)).map((s) => ({ id: s.id, acte: x.id, date: afficherDate(x.date), image: image(s.image), lu: s.lu, role: s.role, confiance: s.confiance, raison: s.raison, statut: s.statut, version: versionSignature({ ...s, image: `images/${s.image.split('/').slice(-2).join('/')}` }) }));
  for (const x of lot.actes.values()) ranger('actes', x.id, {
    id: x.id, type: x.type, date: afficherDate(x.date), lieu: x.lieu, texte: x.texte, langue: x.langue, traduction: x.traduction, traduitPar: x.traduit_par, sansTranscription: x.sans_transcription ?? null, lien: x.url ?? x.vues.map((v) => v.url ?? v.registre_url).find(Boolean) ?? null, lecture: x.lecture, doutes: x.doutes, reference: x.reference, arbre: arbreActe(x),
    sources: x.vues.map(localiser).filter(Boolean),
    images: x.vues.map((v) => ({ recadrage: image(v.recadrage), vue: image(v.image), numero: v.numero })).filter((v) => v.recadrage || v.vue), imagesRetirees: !!x.imagesRetirees, signatures: signatures(x, (s) => s.mention_id == null),
  });

  const src = ({ sources: l }) => l.filter((s, n) => s.acte || l.findIndex((t) => !t.acte && t.libelle === s.libelle) === n).map((s) => s.acte ? { acte: s.acte, ...(s.verif && { verif: s.verif }) } : { libelle: s.libelle });
  /** Ce que la fiche retient. Doutes et justifications restent en local, dans le carnet. */
  const marques = (sujet) => ({ ...(sujet && { sujet }) });
  const fait = (f, qui) => { const d = f.date && lireDate(f.date); return { type: titre(f.type), date: afficherDate(f.date), lieu: f.lieu, valeur: f.valeur, note: f.note, preuve: etatDonnee(f.sources), sources: src(f), ...marques(qui && sujetDe(qui, f)), ...(f.doute && { incertaine: true }), ...(f.periode && { periode: f.periode.texte, min: fini(f.periode.min), max: fini(f.periode.max) }), ...(d && { min: fini(d.min), max: fini(d.max), approx: d.type !== 'simple' }) }; };
  const ref = (id, f) => ({ id, nom: nomComplet(index.get(id)), nature: f.nature, preuve: etatDonnee(f.sources), sources: src(f), ...marques(sujetDe(null, f)) });
  const S = sujets(lot);
  const conjoints = (id) => unionsDe.get(id).map((u) => { const c = u.a === id ? u.b : u.a; return { ...(c ? ref(c, u) : { nom: 'conjoint inconnu', sources: src(u), ...marques(sujetDe(null, u)) }), preuve: etatCouple(u), faits: u.faits.map((f) => fait(f, u)) }; }).sort((x, y) => debutDe(x) - debutDe(y));
  const debutDe = (u) => Math.min(...u.faits.map((f) => f.min ?? f.max ?? Infinity), Infinity);
  /** Un enfant : sa naissance suffit à le situer, le reste est sur sa fiche. */
  const enfant = (f) => { const e = index.get(f.enfant), n = evt(e, 'NAISSANCE', 'BAPTEME'); return { ...ref(f.enfant, f), ...(n && !e.masque && { ne: { ...fait(n), sources: undefined, note: undefined, preuve: undefined } }) }; };
  const personnes = lot.individus.map((i) => {
    const v = V.get(i.id), unions = unionsDe.get(i.id), enfants = arbre.enfantsDe.get(i.id) ?? [], parents = [...(arbre.parentsDe.get(i.id) ?? [])].sort((x, y) => (y.role === 'pere') - (x.role === 'pere')), dos = lot.dossiers.get(i.id) ?? {};
    const lieux = [...i.faits, ...unions.flatMap((u) => u.faits)].map((f) => f.lieu).filter(Boolean);
    const nes = enfants.flatMap((f) => index.get(f.enfant).faits).filter((f) => ['NAISSANCE', 'BAPTEME'].includes(f.type));
    const actes = [...new Set([...nes, ...i.faits, ...unions, ...unions.flatMap((u) => u.faits), ...parents, ...enfants].flatMap((x) => x.sources.map((s) => s.acte)).concat((i.mentions ?? []).map((m) => m.acte)).filter((x) => lot.actes.has(x)))];
    if (!i.masque) ranger('fiches', i.id, {
      id: i.id, nom: nomComplet(i), etatCivil: [i.nom, i.prenoms], identite: ['nom', 'prenoms'].map((c) => { const l = i.identite?.[c] ?? [], ecrit = [...new Set(l.map((s) => s.ecrit).filter(Boolean))]; return { sources: src({ sources: l }), preuve: etatDonnee(l), sujet: `${i.id}/${c}`, ...(ecrit.length && { note: `Écrit ${ecrit.map((t) => `« ${t} »`).join(', ')} dans les actes.` }) }; }), sexe: i.sexe, statut: etat(i), signale: i.signale,
      // Une seule date par événement : les autres valeurs et les doutes sont dans l'encart de la donnée, en local.
      faits: reunir(i.faits.filter((f) => f.retenu !== false)).map((f) => fait(f, i.id)), parents: parents.map((f) => ({ ...ref(f.parent, f), role: f.role })), enfants: enfants.map(enfant).sort((x, y) => (x.ne?.min ?? Infinity) - (y.ne?.min ?? Infinity)),
      unions: conjoints(i.id),
      signatures: (i.mentions ?? []).flatMap((m) => lot.actes.has(m.acte) ? signatures(lot.actes.get(m.acte), (s) => s.mention_id === m.id && m.id != null) : []),
      neSigne: (i.mentions ?? []).find((m) => m.neSigne && lot.actes.has(m.acte))?.acte ?? null,
      doutes: dos.doutes, contradictions: dos.contradictions, recit: lot.recits.get(i.id) ?? null, frises: frisesDe(frises, lieux), regimes: regimesDe(frises, lieux), preuves: classer(lot, S, i.id, actes).map((x) => ({ ...x, de: x.de.filter((q) => !index.get(q)?.masque), bloc: bloc(x.id), ...(estValidePour(lot.actes.get(x.id), i.id) && { valide: true }) })),
    });
    // Preuve d'une personne : son fait vital le mieux établi. La roue y ajoute la force du lien.
    const vitaux = i.faits.filter((f) => ['NAISSANCE', 'BAPTEME', 'DECES', 'INHUMATION'].includes(f.type)).concat(unions.flatMap((u) => u.faits)), ps = parentsSosa(arbre, i.id);
    const lien = (p) => { if (!p) return null; return [p, Math.max(...parents.filter((x) => x.parent === p).map(solidite))]; };
    return {
      id: i.id, b: bloc(i.id), n: i.nom, ...(nomNaissance(i) && { ne: nomNaissance(i) }), p: i.prenoms, s: i.sexe, st: etat(i), ...(i.masque && { masque: 1 }), ...(fratrie.has(i.id) && { f: 1 }), pr: Math.max(0, ...vitaux.map(solidite)),
      a: i.masque ? '' : `${an(evt(i, 'NAISSANCE', 'BAPTEME'))} – ${v.decede ? an(evt(i, 'DECES', 'INHUMATION')) : '?'}`,
      v: i.masque ? [null, null, null, null] : [fini(v.n.min), fini(v.n.max), fini(v.d.min), fini(v.d.max)], pere: lien(ps.pere), mere: lien(ps.mere),
    };
  });

  // Le mur : tous les actes par date, chacun relié à la fiche de la première personne qu'il concerne.
  const visibles = (l) => l.filter((q) => index.get(q) && !index.get(q).masque), citees = Map.groupBy(lot.individus.filter((i) => !i.masque).flatMap((i) => (i.mentions ?? []).map((m) => ({ acte: m.acte, id: i.id }))), (m) => m.acte);
  const mur = [...lot.actes.values()].map((x) => {
    const d = x.date && lireDate(x.date), de = visibles(S.get(x.id) ?? []), v = x.vues.find((y) => y.recadrage) ?? x.vues.find((y) => y.image), f = v && (v.recadrage ?? v.image);
    return { id: x.id, g: genre(x.type), type: x.type, de: de.map((q) => nomComplet(index.get(q))), qui: de[0] ?? citees.get(x.id)?.[0].id ?? null, date: afficherDate(x.date) || null, lieu: x.lieu, an: d ? new Date(((Number.isFinite(d.min) ? d.min : d.max) + (Number.isFinite(d.max) ? d.max : d.min)) / 2 * 864e5).getUTCFullYear() : null, jour: d ? fini(d.min) ?? fini(d.max) : null, ...(!principal.actes.has(x.id) && { f: 1 }), image: f && !/\.pdf$/.test(f) ? image(f) : null, ...(x.valide ? { valide: true } : { confiance: x.confiance }) };
  }).sort((x, y) => (x.jour ?? Infinity) - (y.jour ?? Infinity));

  const presents = new Set(lot.individus.flatMap((i) => i.masque ? [] : frisesDe(frises, [...i.faits, ...unionsDe.get(i.id).flatMap((u) => u.faits)].map((f) => f.lieu).filter(Boolean))));
  const parmi = valides(principal);
  paquets.set('index', {
    titre: o.titre ?? 'Généalogie', racine, personnes, mur, alias: lot.alias, groupes: GROUPES,
    stats: { valide: statistiques(parmi, parmi.individus.some((i) => i.id === racine) ? racine : racineParDefaut(parmi)), tout: statistiques(principal, racine) },
  });
  paquets.set('frises', frises.filter((f) => f.generale || f.defaut || presents.has(f.id)).map(({ reperes, ...f }) => ({ ...f, regimes: f.regimes.map((r) => ({ ...r, min: r.min && fini(r.min), max: r.max && fini(r.max) })), evenements: f.evenements.map((e) => ({ ...e, min: fini(e.min), max: fini(e.max) })) })));

  paquets.set('carte', etapes(principal));

  const statiques = new Map([...scriptsCarte(), ...['index.html', 'outils.js', 'visionneuse.js', 'app.js', 'roue.js', 'source.js'].map((f) => [f, readFileSync(join(WEB, f), 'utf8')]), ['fiche.js', script()], ['style.css', style()], ['polices.css', polices()], ['frise.js', scriptFrise()]]);
  return { paquets, images, statiques };
}
