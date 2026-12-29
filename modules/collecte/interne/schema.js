import { declarerSchema } from '../../../commun/base.js';
import './audit.js';
declarerSchema(`CREATE TABLE IF NOT EXISTS collectes(empreinte TEXT PRIMARY KEY, agent TEXT, bilan TEXT, le TEXT DEFAULT CURRENT_TIMESTAMP);`);
