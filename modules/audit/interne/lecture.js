// Lire le journal : tous les arbres réunis, un acte, ou une personne. Le détail se demande ligne par ligne.
import './schema.js';
import { aplatir } from './geste.js';
import { comparer } from './comparer.js';

const CIBLES = 6;
/** Des mots tapés à une question FTS5 sans risque : lettres et chiffres seulement, chacun par son début. null : rien à chercher. */
const question = (t) => { const l = aplatir(t).split(/[^\p{L}\p{N}]+/u).filter(Boolean); return l.length ? l.map((m) => `"${m}"*`).join(' ') : null; };
const precede = (x, y) => x.le !== y.le ? x.le > y.le : x.arbre !== y.arbre ? x.arbre < y.arbre : x.id > y.id;

/**
 * Du plus récent au plus ancien ; les dates inconnues à la fin.
 * @param {object[]} arbres arbres ouverts, réunis et triés ensemble
 * @param {{texte?:string, acte?:number, individu?:string, actes?:number[], apres?:[string,string,number], limite?:number}} o actes : ceux de la personne ; apres : « suite » de l'appel précédent
 * @returns {{lignes:object[], suite:[string,string,number]|null}}
 */
export function lister(arbres, { texte = '', acte, individu, actes = [], apres = null, limite = 100 } = {}) {
  const q = question(texte); if (!q && String(texte).trim()) return { lignes: [], suite: null };
  const l = arbres.flatMap((a) => {
    const cond = ['1=1'], p = [];
    if (q) { cond.push('id IN (SELECT rowid FROM audit_fts WHERE audit_fts MATCH ?)'); p.push(q); }
    if (acte != null) { cond.push("id IN (SELECT audit_id FROM audit_cibles WHERE genre='acte' AND cible=?)"); p.push(String(acte)); }
    if (individu) { cond.push("id IN (SELECT audit_id FROM audit_cibles WHERE genre='individu' AND cible=? UNION SELECT audit_id FROM audit_cibles WHERE genre='acte' AND cible IN (SELECT value FROM json_each(?)))"); p.push(individu, JSON.stringify(actes.map(String))); }
    if (apres) { const [le, nom, id] = apres; if (a.nom === nom) { cond.push('(le,id)<(?,?)'); p.push(le, id); } else { cond.push(`le${a.nom > nom ? '<=' : '<'}?`); p.push(le); } }
    return a.db.prepare(`SELECT id,le,auteur,contexte,agent,action,reconstitue FROM audit WHERE ${cond.join(' AND ')} ORDER BY le DESC,id DESC LIMIT ?`).all(...p, limite + 1).map((x) => ({ ...x, arbre: a.nom, a }));
  }).sort((x, y) => precede(x, y) ? -1 : 1);
  const lignes = l.slice(0, limite).map(({ a, ...x }) => ({ ...x, reconstitue: !!x.reconstitue, cibles: a.db.prepare('SELECT genre,cible,nom FROM audit_cibles WHERE audit_id=? ORDER BY rang LIMIT ?').all(x.id, CIBLES), autres: Math.max(0, a.db.prepare('SELECT count(*) n FROM audit_cibles WHERE audit_id=?').get(x.id).n - CIBLES) })), d = lignes.at(-1);
  return { lignes, suite: l.length > limite ? [d.le, d.arbre, d.id] : null };
}

/** Une ligne dépliée : avant et après, en morceaux [texte, changé], et toutes ses cibles. null si elle n'existe pas. */
export function detailler(a, id) {
  const x = a.db.prepare('SELECT detail,reconstitue FROM audit WHERE id=?').get(id); if (!x) return null; const { changements, consequences } = JSON.parse(x.detail);
  return { reconstitue: !!x.reconstitue, consequences, cibles: a.db.prepare('SELECT genre,cible,nom FROM audit_cibles WHERE audit_id=? ORDER BY rang').all(id),
    changements: changements.map((c) => ({ ...c, champs: c.champs.map(([nom, avant, apres]) => ({ nom, ...(avant != null && apres != null ? comparer(avant, apres) : { avant: avant && [[avant, false]], apres: apres && [[apres, false]] }) })) })) };
}
