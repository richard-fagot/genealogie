// Les questions du premier lancement, pour ce qui n'est pas donné en option.
import { createInterface } from 'node:readline/promises';

const QUESTIONS = [['nom', 'Nom de naissance de la personne de départ : '], ['prenoms', 'Ses prénoms : '], ['sexe', 'Sexe (M, F, ou rien) : '], ['naissance', 'Naissance, « date, lieu » (ou rien) : '], ['arbre', 'Nom court de l’arbre, sans accent ni espace : ']];
export async function demander(o) {
  if (o.nom || !process.stdin.isTTY) return o;
  const r = createInterface({ input: process.stdin, output: process.stdout }), x = { ...o };
  try { for (const [c, q] of QUESTIONS) if (!x[c]) x[c] = await r.question(q); } finally { r.close(); }
  return x;
}
