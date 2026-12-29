// Un geste = une transaction = une ligne. Des déclencheurs temporaires relèvent chaque ligne touchée, avant et après ; à la fin, le programme en tire les mots.
// Chaque module dit, pour ses tables, ce qui se suit et comment cela se raconte (« suivre »).
import './schema.js';
import { inserer, transaction } from '../../../commun/base.js';
import { quiAgit } from './contexte.js';

const TABLES = new Map(), NOMS = {}, enCours = new WeakMap(); let citees = () => [];
/**
 * @param {string} table
 * @param {{rang:number, champs:Object<string, string|[string,(v:any,o:object)=>string]>, titre:(x:object,o:object)=>string, dire:(l:{avant:object|null,apres:object|null}[], o:object)=>string|string[]|null,
 *   cibles:(x:object,o:object)=>{actes?:number[], individus?:string[]}, surActe?:boolean, toujours?:boolean, cle?:(x:object,o:object)=>any, consequences?:Function, passe?:(a:object)=>object[]}} def
 *   champs : colonnes suivies, les autres sont ignorées. surActe : le changement porte sur l'acte, donc sur les personnes qu'il cite. toujours : ses cibles comptent même réécrites à l'identique.
 *   cle : même donnée supprimée puis réécrite sous un autre numéro. passe : ce que la table dit du passé (reprise.js).
 */
export const suivre = (table, def) => { TABLES.set(table, def); };
export const tables = () => TABLES;
/** Comment nommer un acte ou une personne. */
export const nommer = (genre, faire) => { NOMS[genre] = faire; };
/** Quelles personnes un acte cite. */
export const citer = (faire) => { citees = faire; };

const colonnes = (db, t) => db.prepare('SELECT name,pk FROM pragma_table_info(?)').all(t);
const cleDe = (db, t, x) => { const pk = colonnes(db, t).filter((c) => c.pk).sort((c, d) => c.pk - d.pk).map((c) => x[c.name]); return `${t}/${pk.length ? pk.join('|') : JSON.stringify(x)}`; };

/** Les lignes de base que touchent ces changements. */
export const refsDe = (a, l) => l.map((x) => cleDe(a.db, x.table, x.apres ?? x.avant));

/** Une transaction annulée emporte aussi ces déclencheurs : on vérifie à chaque geste. */
function preparer({ db }) {
  const la = new Set(db.prepare('SELECT name FROM temp.sqlite_schema').all().map((x) => x.name));
  if (!la.has('audit_tampon')) db.exec('PRAGMA recursive_triggers=ON; CREATE TEMP TABLE audit_tampon(n INTEGER PRIMARY KEY, nom TEXT NOT NULL, avant TEXT, apres TEXT)');
  for (const t of TABLES.keys()) if (!la.has(`audit_${t}_insert`)) {
    const l = colonnes(db, t).map((c) => c.name); if (!l.length) continue; const objet = (v) => `json_object(${l.map((c) => `'${c}',${v}.${c}`).join(',')})`;
    for (const [g, avant, apres] of [['INSERT', 'NULL', objet('NEW')], ['UPDATE', objet('OLD'), objet('NEW')], ['DELETE', objet('OLD'), 'NULL']])
      db.exec(`CREATE TEMP TRIGGER audit_${t}_${g.toLowerCase()} AFTER ${g} ON main.${t} BEGIN INSERT INTO audit_tampon(nom,avant,apres) VALUES('${t}',${avant},${apres}); END`);
  }
}

/** De l'état du début à celui de la fin, une fois par ligne de base. */
function relever(a) {
  const m = new Map();
  for (const r of a.db.prepare('SELECT * FROM temp.audit_tampon ORDER BY n').all()) {
    const avant = JSON.parse(r.avant), apres = JSON.parse(r.apres), ref = cleDe(a.db, r.nom, avant ?? apres), x = m.get(ref);
    if (x) x.apres = apres; else m.set(ref, { table: r.nom, ref, avant, apres });
  }
  return [...m.values()].filter((x) => x.avant || x.apres);
}

const lire = (def, x, champ, o) => { const v = x?.[champ]; if (v == null || v === '') return null; const f = def.champs[champ]; return String(Array.isArray(f) ? f[1](v, o) ?? '' : v) || null; };
const egaux = (def, x, y) => Object.keys(def.champs).every((c) => (x[c] ?? null) === (y[c] ?? null));

/** Le vrai changement : ce qui a été effacé puis réécrit pareil s'annule, ce qui l'a été autrement devient une correction. */
function reduire(touches, o) {
  const r = []; for (const [table, l] of Map.groupBy(touches, (x) => x.table)) {
    const def = TABLES.get(table), modifies = l.filter((x) => x.avant && x.apres && !egaux(def, x.avant, x.apres)), otes = l.filter((x) => !x.apres), poses = l.filter((x) => !x.avant);
    if (def.cle) for (const strict of [true, false]) for (const x of [...otes]) {
      const c = JSON.stringify(def.cle(x.avant, o)), y = poses.find((z) => JSON.stringify(def.cle(z.apres, o)) === c && (!strict || egaux(def, x.avant, z.apres))); if (!y) continue;
      otes.splice(otes.indexOf(x), 1); poses.splice(poses.indexOf(y), 1); if (!strict) modifies.push({ table, ref: y.ref, avant: x.avant, apres: y.apres });
    }
    r.push(...modifies, ...otes, ...poses);
  }
  return r;
}

/** Ce que les récits de chaque module peuvent demander. */
function outils(a, touches) {
  const noms = new Map(), par = new Map(touches.map((x) => [x.ref, x])); let changes = [];
  return {
    a, poser: (l) => { changes = l; }, de: (table) => changes.filter((x) => x.table === table), nouveau: (table, id) => { const x = par.get(`${table}/${id}`); return !!x && !x.avant; }, change: (table, id) => changes.some((x) => x.ref === `${table}/${id}`),
    ligne: (table, id) => { const x = par.get(`${table}/${id}`); return x ? x.apres ?? x.avant : a.db.prepare(`SELECT * FROM ${table} WHERE id=?`).get(id) ?? null; },
    nom: (genre, id) => { const k = `${genre}/${id}`; if (!noms.has(k)) noms.set(k, NOMS[genre]?.(a, id) ?? String(id)); return noms.get(k); },
  };
}

/** Raconte des changements. @returns {{action:string, detail:object, cibles:object[]}|null} null : rien à dire, donc pas de ligne */
export function rediger(a, touches, plus = []) {
  touches = touches.map((x) => ({ ref: cleDe(a.db, x.table, x.apres ?? x.avant), ...x }));
  const o = outils(a, touches), l = reduire(touches, o); o.poser(l); if (!l.length && !plus.length) return null;
  const rang = [...TABLES].sort(([, x], [, y]) => x.rang - y.rang).map(([t]) => t), phrases = [], consequences = [], changements = [], cibles = new Map();
  const viser = (genre, id) => { if (id != null && id !== '' && !cibles.has(`${genre}/${id}`)) cibles.set(`${genre}/${id}`, { genre, cible: String(id), nom: o.nom(genre, id) }); }, actes = new Set();
  for (const t of rang) {
    const def = TABLES.get(t), moi = l.filter((x) => x.table === t); if (moi.length) { phrases.push(...[def.dire(moi, o)].flat()); consequences.push(...[def.consequences?.(moi, o)].flat()); }
    for (const x of moi) {
      const champs = Object.entries(def.champs).map(([c, f]) => [[f].flat()[0], lire(def, x.avant, c, o), lire(def, x.apres, c, o)]).filter(([, y, z]) => y !== z);
      if (champs.length) changements.push({ titre: def.titre(x.apres ?? x.avant, o), geste: !x.avant ? 'ajout' : !x.apres ? 'retrait' : 'modif', champs });
    }
    for (const x of def.toujours ? touches.filter((y) => y.table === t) : moi) for (const y of [x.apres, x.avant]) if (y) { const c = def.cibles(y, o); for (const n of c.actes ?? []) { viser('acte', n); if (def.surActe) actes.add(+n); } for (const id of c.individus ?? []) viser('individu', id); }
  }
  for (const x of plus) { phrases.push(x.phrase); for (const n of x.actes) { viser('acte', n); actes.add(+n); } changements.push({ titre: x.titre, geste: 'modif', champs: x.champs }); }
  for (const n of actes) for (const id of citees(a, n)) viser('individu', id);
  const dits = [...new Set(phrases.filter(Boolean))], suites = consequences.filter(Boolean), action = (dits.length ? dits.join(', ') : suites[0]) ?? null; if (!action) return null;
  return { action: action.charAt(0).toUpperCase() + action.slice(1), detail: { changements, consequences: suites, refs: l.map((x) => x.ref) }, cibles: [...cibles.values()] };
}

/** Sans accents ni ligatures : l'index et la question passent par la même porte. */
export const aplatir = (t) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').replace(/œ/g, 'oe').replace(/Œ/g, 'Oe').replace(/æ/g, 'ae').replace(/Æ/g, 'Ae');
/** Seule écriture du journal. */
export function inscrire(a, { le, auteur, contexte, agent, action, detail, cibles, reconstitue = false, origine }) {
  const id = inserer(a.db, 'audit', { le: le ?? a.db.prepare("SELECT datetime('now') t").get().t, auteur, contexte, agent, action, detail: JSON.stringify(detail), reconstitue, origine });
  cibles.forEach((c, rang) => inserer(a.db, 'audit_cibles', { audit_id: id, rang, ...c }));
  const texte = [auteur ?? 'auteur inconnu', contexte, agent, a.nom, action, reconstitue && 'reconstitué', ...detail.consequences, ...cibles.map((c) => c.nom), ...detail.changements.flatMap((c) => [c.titre, ...c.champs.flat()])];
  a.db.prepare('INSERT INTO audit_fts(rowid,texte) VALUES(?,?)').run(id, aplatir(texte.filter(Boolean).join(' \n ')));
  return id;
}

/** Ce qui a été écrit hors d'un geste depuis le dernier : pour les tests. */
export const oublis = (a) => { preparer(a); const r = rediger(a, relever(a)); a.db.exec('DELETE FROM temp.audit_tampon'); return r?.action ?? null; };

/**
 * Remplace `transaction` pour tout ce qui mérite une trace : tout ou rien, trace comprise. Dans un geste déjà ouvert, s'y joint : une seule ligne.
 * « faire » ne peut pas attendre. Rien n'a changé : pas de ligne.
 */
export function geste(a, faire) {
  if (enCours.has(a.db)) return faire();
  return transaction(a, () => {
    preparer(a); a.db.exec('DELETE FROM temp.audit_tampon'); const plus = []; enCours.set(a.db, plus);
    try {
      const r = faire(); if (typeof r?.then === 'function') throw new Error('Un geste ne peut pas attendre');
      const dit = rediger(a, relever(a), plus); if (dit) inscrire(a, { ...quiAgit(), ...dit });
      a.db.exec('DELETE FROM temp.audit_tampon'); return r;
    } finally { enCours.delete(a.db); }
  });
}
/** Garde dans la ligne du geste ce qu'aucune table ne retient. @param {{phrase:string, titre:string, actes:number[], champs:[string,string|null,string|null][]}} x */
export const retenir = (a, x) => geste(a, () => { enCours.get(a.db).push(x); });
