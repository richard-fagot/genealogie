// Lignes de la base → nombres par jour, prêts pour la page et le bilan. Aucun identifiant de conversation n'en sort.
import { parPage, repartir } from './repartir.js';
const jourDe = (le) => new Date(le).toLocaleDateString('sv-SE');
export const TRANCHES = [[250e3, 'moins de 0,25 Mpx'], [500e3, '0,25 à 0,5 Mpx'], [1e6, '0,5 à 1 Mpx'], [2e6, '1 à 2 Mpx'], [Infinity, 'plus de 2 Mpx']];

export function donnees({ db }) {
  const ranger = (cle, l) => l.reduce((m, x) => { const k = x[cle]; if (k != null) m.has(k) ? m.get(k).push(x) : m.set(k, [x]); return m; }, new Map());
  const images = ranger('action', db.prepare('SELECT * FROM images ORDER BY action,n').all()), actions = db.prepare('SELECT * FROM actions ORDER BY rowid').all(), emises = ranger('requete', actions), recues = ranger('recue_par', actions);
  const requetes = ranger('fichier', db.prepare('SELECT * FROM requetes ORDER BY fichier,rang').all()), depots = ranger('fichier', db.prepare('SELECT p.*,a.requete,r.fichier FROM pages p JOIN actions a ON a.id=p.action JOIN requetes r ON r.id=a.requete ORDER BY p.depot').all());
  const s = { usage: [], types: [], images: [], pages: [], hors: [], agents: [] };
  const ajouter = (liste, index, cle, v) => { const k = cle.join('|'); let x = index.get(k); if (!x) { x = Object.fromEntries(Object.entries(v).map(([c, y]) => [c, typeof y === 'number' && !['agent', 'tranche'].includes(c) ? 0 : y])); index.set(k, x); liste.push(x); } for (const [c, y] of Object.entries(v)) if (typeof y === 'number' && !['agent', 'tranche'].includes(c)) x[c] += y; return x; };
  const iu = new Map(), it = new Map(), ii = new Map();
  for (const f of db.prepare('SELECT * FROM fichiers ORDER BY fichier').all()) {
    const l = requetes.get(f.fichier); if (!l) continue; const agent = s.agents.length, p = depots.get(f.fichier) ?? []; s.agents.push({ nom: f.nom, type: f.type, code: p.find((d) => d.agent)?.agent ?? null });
    for (const r of l) { r.actions = emises.get(r.id) ?? []; r.recus = (recues.get(r.id) ?? []).map((x) => ({ ...x, images: images.get(x.id) ?? [] })); r.jour = jourDe(r.le); }
    for (const r of l) {
      const u = ajouter(s.usage, iu, [r.jour, agent, r.modele], { jour: r.jour, agent, modele: r.modele, debut: r.le, fin: r.le, requetes: 1, entree: r.entree, sortie: r.sortie, reflexion: r.reflexion, cache_ecrit: r.cache_ecrit, cache_lu: r.cache_lu }); if (r.le > u.fin) u.fin = r.le; if (r.le < u.debut) u.debut = r.le;
      for (const x of r.actions) ajouter(s.types, it, [r.jour, x.type], { jour: r.jour, type: x.type, actions: 1, ajout: 0, sortie: 0, portage: 0, mesure: 0 });
    }
    const { parts, images: vues } = repartir(l), deja = new Set();
    for (const x of parts) ajouter(s.types, it, [x.requete.jour, x.type], { jour: x.requete.jour, type: x.type, actions: 0, ajout: x.sens === 'ajout' ? x.tokens : 0, sortie: x.sens === 'sortie' ? x.tokens : 0, portage: x.portage, mesure: x.mesure ? x.tokens : 0 });
    for (const m of vues) { const encore = deja.has(m.empreinte); deja.add(m.empreinte); const tranche = TRANCHES.findIndex(([max]) => m.largeur * m.hauteur < max); ajouter(s.images, ii, [m.requete.jour, tranche], { jour: m.requete.jour, tranche, nombre: 1, pixels: m.largeur * m.hauteur, tokens: m.tokens, mesure: m.mesure ? m.tokens : 0, encore: encore ? 1 : 0, encore_tokens: encore ? m.tokens : 0 }); }
    const { pages, hors } = parPage(l, p); for (const x of pages) s.pages.push({ jour: jourDe(x.le), agent, nature: x.nature, commune: x.commune, cote: x.cote, vue: x.vue, actes: x.actes, entree: x.entree, sortie: x.sortie, cache_ecrit: x.cache_ecrit, cache_lu: x.cache_lu });
    if (pages.length) s.hors.push({ jour: jourDe(l.at(-1).le), agent, ...hors });
  }
  // Une décimale de token n'apporte rien : la page reste légère.
  for (const l of Object.values(s)) for (const x of l) for (const k in x) if (typeof x[k] === 'number') x[k] = Math.round(x[k]);
  return { ...s, tranches: TRANCHES.map(([, n]) => n), jours: [...new Set(s.usage.map((u) => u.jour))].sort() };
}
