// Dossiers de recherche (recherche/demandes/R….md, dans le dossier de l'arbre), lus en local pour être montrés sur la fiche des personnes. Jamais publiés.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';

const demandes = (a) => join(a.dossier, 'recherche', 'demandes');

/** En-tête : « personnes », débuts d'identifiants, dit sur quelles fiches le dossier paraît. */
function ouvrir(f) {
  const [, tete, texte] = readFileSync(f, 'utf8').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/) ?? []; if (!tete) return null;
  const x = Object.fromEntries(tete.split('\n').map((l) => l.match(/^(\w+):\s*([^#]*)/)).filter(Boolean).map(([, c, v]) => [c, v.trim()]));
  return { id: x.id, statut: x.statut, personnes: (x.personnes ?? '').replace(/[[\]]/g, '').split(',').map((p) => p.trim()).filter(Boolean), titre: texte.match(/^# (.+)$/m)?.[1] ?? x.id, texte: texte.replace(/^\s*# .+\n/, '') };
}

/** Les dossiers d'un arbre. @param {string} [personne] identifiant complet : seulement les siens, sans leur texte. */
export function dossiersDe(a, personne) {
  const dossier = demandes(a); if (!existsSync(dossier)) return [];
  const l = readdirSync(dossier).filter((f) => /^R\d+.*\.md$/.test(f)).sort().map((f) => ouvrir(join(dossier, f))).filter((x) => x?.id);
  return personne ? l.filter((x) => x.personnes.some((p) => p.length >= 8 && personne.startsWith(p))).map(({ id, statut, titre }) => ({ id, statut, titre })) : l;
}

/** Chemin d'une image citée par un dossier de cet arbre, ou null. */
export function imageDe(a, nom) {
  const f = join(demandes(a), basename(nom));
  return /^R\d+[\w-]*\.(svg|png|jpe?g)$/.test(nom) && dossiersDe(a).some((x) => x.texte.includes(`(${nom})`)) && existsSync(f) ? f : null;
}
