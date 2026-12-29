import { declarerSchema } from '../../../commun/base.js';
// Ce que l’utilisateur a déjà vu de chaque personne : les clés de releve.js, en JSON. Une personne sans ligne vient d'arriver.
declarerSchema('CREATE TABLE IF NOT EXISTS vus(individu_id TEXT PRIMARY KEY, cles TEXT NOT NULL);');
