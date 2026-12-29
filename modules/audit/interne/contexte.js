// Qui agit, et d'où. Porté par l'appel, attentes comprises : le geste de l’utilisateur et le travail de Claude partagent le processus et l'arbre, jamais ce contexte.
import { AsyncLocalStorage } from 'node:async_hooks';

const porteur = new AsyncLocalStorage();
/** Tout ce que « faire » écrit, même après une attente, est signé ainsi. @param {{auteur:'Utilisateur'|'Claude', contexte:string, agent?:string}} qui */
export const agir = (qui, faire) => porteur.run(qui, faire);
/** Sans contexte posé : la ligne de commande. Claude Code s'y annonce par CLAUDECODE. */
export const quiAgit = () => porteur.getStore() ?? (process.env.CLAUDECODE ? { auteur: 'Claude', contexte: 'séance' } : { auteur: 'Utilisateur', contexte: 'ligne de commande' });
