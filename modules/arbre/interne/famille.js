// Lecture de recherche/famille.md : sections « ## N. Titre », N = numéro Sosa depuis la personne de départ.
import { readFileSync } from 'node:fs';
import { transaction } from '../../../commun/base.js';
import { lireDate } from '../../../commun/dates.js';
import { declarer } from '../../validation/contrat.js';

const SOURCE = ['Déclaration de l’utilisateur'];

export function lireFamille(texte) {
  const personnes = new Map(), illisibles = [];
  for (const bloc of texte.split(/^## /m).slice(1)) {
    const n = +(bloc.match(/^(\d+)\s*\./)?.[1] ?? 0);
    if (!n) continue;
    const champ = (nom) => bloc.match(new RegExp(`^- ${nom}[^:\\n]*:[ \\t]*(.*)$`, 'mi'))?.[1].trim() || null;
    const fait = (type, nom) => {
      const v = champ(nom);
      if (!v) return null;
      // « date, lieu » ; sans date lisible en tête, tout est gardé comme lieu et signalé.
      const [d, ...lieu] = v.split(',');
      try { return { type, date: lireDate(d) ? d.trim() : null, lieu: lieu.join(',').trim() || null }; }
      catch { illisibles.push(`n° ${n}, ${nom} : « ${v} »`); return { type, date: null, lieu: v }; }
    };
    const [nom, ...prenoms] = (champ('Nom') ?? '').split(',').map((s) => s.trim());
    const p = { n, nom, prenoms: prenoms.join(' '), naissance: fait('NAISSANCE', 'Naissance'), mariage: fait('MARIAGE', 'Mariage'), deces: fait('DECES', 'Décès'), metier: champ('Métier') };
    if (nom || p.naissance || p.mariage || p.deces || p.metier) personnes.set(n, p);
  }
  return { personnes, illisibles };
}

/** @param {{sexe?:'M'|'F'}} [o] sexe de la personne n° 1 : famille.md ne le dit pas */
export function importerFamille(a, chemin, { sexe: sien } = {}) {
  const { personnes, illisibles } = lireFamille(readFileSync(chemin, 'utf8'));
  if (!personnes.has(1)) throw new Error('La personne n° 1 est vide dans famille.md');
  // Un maillon inconnu entre deux personnes déclarées existe forcément : il est créé sans nom.
  const numeros = new Set();
  for (let n of personnes.keys()) for (; n >= 1; n = Math.floor(n / 2)) numeros.add(n);
  const ids = new Map(), vide = (n) => personnes.get(n) ?? { n };
  const src = (x) => ({ ...x, confiance: 'declare', sources: SOURCE });
  transaction(a, () => {
    for (const n of [...numeros].sort((x, y) => x - y)) {
      const p = vide(n), sexe = n === 1 ? sien || undefined : n % 2 ? 'F' : 'M';
      ids.set(n, declarer(a, { origine: `famille:${n}`, nom: p.nom, prenoms: p.prenoms, sexe, vider: true }));
    }
    for (const [n, id] of ids) {
      const p = vide(n), pair = n > 1 && n % 2 === 0;
      declarer(a, {
        origine: `famille:${n}`,
        faits: [p.naissance, p.deces, p.metier && { type: 'METIER', valeur: p.metier }].filter(Boolean).map(src),
        parents: [[2 * n, 'pere'], [2 * n + 1, 'mere']].filter(([k]) => ids.has(k)).map(([k, role]) => src({ id: ids.get(k), role })),
        unions: pair && (p.mariage || ids.has(n + 1)) ? [src({ conjoint: ids.get(n + 1), faits: p.mariage ? [src(p.mariage)] : [] })] : [],
      });
    }
  });
  return { declares: personnes.size, inconnus: numeros.size - personnes.size, illisibles };
}
