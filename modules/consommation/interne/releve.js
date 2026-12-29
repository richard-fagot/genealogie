// Relevé : lit la suite de chaque journal et enregistre des nombres. Relancé autant qu'on veut, il ne compte rien deux fois.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { transaction } from '../../../commun/base.js';
import { evenements, identite, listerJournaux } from './journaux.js';
import { classer } from './classer.js';

const DEPOT = /Déposé : (\d{4}-\d\d-\d\dT\d+Z-\w+-[0-9a-f]{6}\.json)/g, PERIME = 10 * 60000;

/** Un relevé à la fois. Rend null si un autre tourne ; un verrou vieux de dix minutes est repris. */
export function verrou(base) {
  const f = `${base.fichier}.verrou`;
  if (existsSync(f) && Date.now() - statSync(f).mtimeMs > PERIME) unlinkSync(f);
  try { writeFileSync(f, String(process.pid), { flag: 'wx' }); } catch (e) { if (e.code === 'EEXIST') return null; throw e; }
  return () => { if (existsSync(f) && readFileSync(f, 'utf8') === String(process.pid)) unlinkSync(f); };
}

/** Requêtes d'un journal à partir d'une position. La première d'une reprise est « partielle » : ce qui la précède est déjà en base. */
async function lire(chemin, debut, agent) {
  const requetes = []; let r = null, recus = [], autre = 0, coupure = 0; const deposants = new Set();
  for await (const e of evenements(chemin, debut)) {
    if (e.quoi === 'coupure') { coupure = 1; continue; }
    if (e.quoi === 'texte') { autre += e.longueur; continue; }
    if (e.quoi === 'resultat') {
      const images = []; for (const t of e.images) { const m = await sharp(t).metadata().catch(() => ({})); images.push({ largeur: m.width ?? 0, hauteur: m.height ?? 0, empreinte: createHash('sha256').update(t).digest('hex').slice(0, 16) }); }
      recus.push({ action: e.action, longueur: e.longueur, images, // Un agent dépose parfois par un script : seul le résultat le dit. La session principale peut citer un dépôt sans l'avoir fait.
        depots: agent || deposants.has(e.action) ? [...e.texte.matchAll(DEPOT)].map((m) => m[1]) : [] }); continue;
    }
    if (r?.id !== e.id) { r = { ...e, rang: e.pos, texte: 0, actions: [], recus, autre, coupure, partielle: debut > 0 && !requetes.length }; requetes.push(r); recus = []; autre = 0; coupure = 0; }
    else Object.assign(r, { entree: e.entree, sortie: e.sortie, reflexion: e.reflexion, cache_lu: e.cache_lu, cache_ecrit: e.cache_ecrit });
    for (const b of e.blocs) {
      if (b.texte != null) { r.texte += b.texte; continue; }
      if (/(^|[;&|(]\s*)\.\/gen collecte deposer/m.test(b.entree.command ?? '')) deposants.add(b.action);
      r.actions.push({ id: b.action, outil: b.outil, type: classer(b.outil, b.entree), longueur: JSON.stringify(b.entree).length });
    }
  }
  return requetes;
}

/** `page(depot)` dit de quelle page il s'agit ; fourni par `collecte`. */
export async function relever(base, dossier, { page = () => null, tout = false } = {}) {
  const { db } = base, connu = db.prepare('SELECT * FROM fichiers WHERE fichier=?'), bilan = { fichiers: 0, requetes: 0 };
  const q = {
    aQui: db.prepare('SELECT fichier FROM requetes WHERE id=?'),
    requete: db.prepare(`INSERT INTO requetes(id,fichier,rang,le,modele,entree,sortie,reflexion,cache_lu,cache_ecrit,texte,autre,coupure) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET entree=excluded.entree,sortie=excluded.sortie,reflexion=excluded.reflexion,cache_lu=excluded.cache_lu,cache_ecrit=excluded.cache_ecrit,texte=excluded.texte`),
    action: db.prepare('INSERT INTO actions(id,requete,outil,type,longueur) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET type=excluded.type,longueur=excluded.longueur'),
    oublier: db.prepare('DELETE FROM pages WHERE action IN (SELECT a.id FROM actions a JOIN requetes r ON r.id=a.requete WHERE r.fichier=?)'),
    recue: db.prepare('UPDATE actions SET recue_par=?,resultat=? WHERE id=?'),
    image: db.prepare('INSERT OR REPLACE INTO images VALUES(?,?,?,?,?)'), page: db.prepare('INSERT OR IGNORE INTO pages VALUES(?,?,?,?,?,?,?,?)'),
    fichier: db.prepare('INSERT INTO fichiers VALUES(?,?,?,?,?) ON CONFLICT(fichier) DO UPDATE SET position=excluded.position,taille=excluded.taille,nom=excluded.nom,type=excluded.type'),
  };
  for (const { fichier, taille } of listerJournaux(dossier)) {
    const f = connu.get(fichier); if (f && f.taille === taille && !tout) continue;
    // Journal plus court qu'avant : réécrit, donc relu en entier.
    const debut = !tout && f && taille > f.taille ? f.position : 0, requetes = await lire(join(dossier, fichier), debut, fichier.includes('/')), qui = identite(dossier, fichier);
    transaction(base, () => {
      if (!debut) q.oublier.run(fichier);
      for (const r of requetes) {
        const deja = q.aQui.get(r.id); if (deja && deja.fichier !== fichier) continue;
        if (!deja) bilan.requetes++;
        q.requete.run(r.id, fichier, r.rang, r.le, r.modele, r.entree, r.sortie, r.reflexion, r.cache_lu, r.cache_ecrit, r.texte, r.autre, r.coupure);
        for (const x of r.actions) q.action.run(x.id, r.id, x.outil, x.type, x.longueur);
        if (r.partielle) continue;
        for (const x of r.recus) {
          q.recue.run(r.id, x.longueur, x.action); x.images.forEach((m, n) => q.image.run(x.action, n, m.largeur, m.hauteur, m.empreinte));
          for (const d of x.depots) { const p = page(d) ?? {}; q.page.run(d, x.action, p.agent ?? null, /Z-local-/.test(d) ? 'relecture' : 'en ligne', p.commune ?? null, p.cote ?? null, p.vue == null ? null : String(p.vue), p.actes ?? 0); }
        }
      }
      q.fichier.run(fichier, requetes.at(-1)?.rang ?? debut, taille, qui.nom, qui.type);
    });
    bilan.fichiers++;
  }
  return bilan;
}
