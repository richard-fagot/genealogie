// Outil + commande → type d'action. Première règle qui convient. Pour corriger un classement : ici, puis relever --tout.
export const TYPES = {
  image: 'Image lue', capture: 'Page web, avec capture', page_texte: 'Page web, texte seul', recherche_web: 'Recherche web', projet: 'Commande du projet (./gen)', preparation: 'Préparation d’image',
  tests: 'Tests', code: 'Code et fichiers', agents: 'Agents (lancement, compte rendu)', autre: 'Autre commande ou outil', reflexion: 'Réflexion', reponse: 'Texte écrit à l’utilisateur', contexte: 'Contexte de départ et résumés', consignes: 'Messages et consignes',
};
const BASH = [[/node --test|npm (run )?test/, 'tests'], [/\.\/gen\b/, 'projet'], [/img\.mjs|\bsharp\b/, 'preparation'], [/\b(cat|sed|grep|rg|head|tail|ls|find|python3?|git|wc|awk|diff|cp|mv|mkdir)\b/, 'code']];
export function classer(outil, entree = {}) {
  if (outil === 'Bash') return BASH.find(([r]) => r.test(entree.command ?? ''))?.[1] ?? 'autre';
  if (outil === 'Read') return /\.(png|jpe?g|webp|gif)$/i.test(entree.file_path ?? '') ? 'image' : 'code';
  if (['Edit', 'Write', 'NotebookEdit', 'Grep', 'Glob'].includes(outil)) return 'code';
  if (['WebSearch', 'WebFetch'].includes(outil)) return 'recherche_web';
  if (['Agent', 'Task', 'SendMessage', 'TaskStop', 'Workflow'].includes(outil)) return 'agents';
  if (/chrome/i.test(outil)) return /screenshot|"zoom"/.test(JSON.stringify(entree)) ? 'capture' : 'page_texte';
  return 'autre';
}
