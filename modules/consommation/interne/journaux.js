// Seul fichier qui connaît le format des journaux de Claude Code. Lecture au fil de l'eau : un journal dépasse 700 Mo.
import { createReadStream, existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { PROJET } from '../../../commun/base.js';

export const dossierJournaux = () => join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'projects', PROJET.replace(/[^A-Za-z0-9]/g, '-'));

/** Journaux de session d'abord, puis ceux des agents : une requête recopiée dans un agent reste comptée à la session. */
export const listerJournaux = (dossier) => !existsSync(dossier) ? [] : readdirSync(dossier, { recursive: true }).filter((f) => f.endsWith('.jsonl') && !f.startsWith('memory'))
  .map((f) => ({ fichier: f, taille: statSync(join(dossier, f)).size })).sort((a, b) => a.fichier.split('/').length - b.fichier.split('/').length || a.fichier.localeCompare(b.fichier));

/** Nom, type et description d'un agent, ou la session principale. */
export function identite(dossier, fichier) {
  if (!fichier.includes('/')) return { nom: 'Session principale', type: 'principale' };
  const f = join(dossier, fichier.replace(/\.jsonl$/, '.meta.json')); let m = {};
  try { m = JSON.parse(readFileSync(f, 'utf8')); } catch { /* fiche absente ou en cours d'écriture : reprise au relevé suivant */ }
  return { nom: m.description ?? fichier.split('/').at(-1).replace('.jsonl', ''), type: m.agentType ?? 'inconnu' };
}

/** Lignes complètes seulement, avec leur position en octets. Une ligne en cours d'écriture attend le relevé suivant. */
async function* lignes(chemin, debut) {
  let reste = [], pos = debut;
  for await (const bloc of createReadStream(chemin, { start: debut, highWaterMark: 1 << 20 })) {
    let i = 0, n;
    while ((n = bloc.indexOf(10, i)) !== -1) { reste.push(bloc.subarray(i, n)); const l = reste.length === 1 ? reste[0] : Buffer.concat(reste); reste = []; yield [pos, l]; pos += l.length + 1; i = n + 1; }
    if (i < bloc.length) reste.push(bloc.subarray(i));
  }
}
const LOURDES = ['{"type":"api-request', '{"type":"data-flow'], long = (x) => typeof x === 'string' ? x.length : 0;
const textes = (c) => typeof c === 'string' ? c.length : Array.isArray(c) ? c.reduce((s, d) => s + long(d.text) + (d.type === 'tool_reference' ? 40 : 0), 0) : 0;

/** Suite d'un journal : requete (une ligne par bloc, mêmes chiffres), resultat, texte (message ou consigne), coupure (résumé du contexte). */
export async function* evenements(chemin, debut = 0) {
  for await (const [pos, l] of lignes(chemin, debut)) {
    if (!l.length || LOURDES.some((d) => l.subarray(0, d.length).toString('latin1') === d)) continue;
    let x; try { x = JSON.parse(l.toString('utf8')); } catch { continue; }
    if (x.type === 'system' && x.subtype === 'compact_boundary') yield { quoi: 'coupure', pos };
    else if (x.type === 'attachment') yield { quoi: 'texte', pos, longueur: JSON.stringify(x.attachment ?? '').length };
    else if (x.type === 'assistant' && x.message?.usage && x.message.model !== '<synthetic>') {
      const m = x.message, u = m.usage;
      yield { quoi: 'requete', pos, id: m.id, le: x.timestamp, modele: m.model, entree: u.input_tokens ?? 0, sortie: u.output_tokens ?? 0, reflexion: u.output_tokens_details?.thinking_tokens ?? 0, cache_lu: u.cache_read_input_tokens ?? 0, cache_ecrit: u.cache_creation_input_tokens ?? 0,
        blocs: (Array.isArray(m.content) ? m.content : []).filter((c) => c.type === 'text' || c.type === 'tool_use').map((c) => c.type === 'text' ? { texte: c.text.length } : { action: c.id, outil: c.name, entree: c.input ?? {} }) };
    } else if (x.type === 'user') {
      const c = x.message?.content; if (!Array.isArray(c)) { yield { quoi: 'texte', pos, longueur: textes(c) }; continue; }
      for (const y of c) {
        if (y.type !== 'tool_result') { yield { quoi: 'texte', pos, longueur: textes([y]) }; continue; }
        const dedans = Array.isArray(y.content) ? y.content : [];
        yield { quoi: 'resultat', pos, action: y.tool_use_id, longueur: textes(y.content), images: dedans.filter((d) => d.type === 'image' && d.source?.data).map((d) => Buffer.from(d.source.data, 'base64')), texte: typeof y.content === 'string' ? y.content : dedans.map((d) => d.text ?? '').join('\n') };
      }
    }
  }
}
