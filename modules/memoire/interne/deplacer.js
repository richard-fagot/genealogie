// Un acte rattaché à la mauvaise page passe sur la bonne : la seule façon de retirer un lien entre un acte et une vue.
import './schema.js';
import { geste } from '../../audit/contrat.js';
import { sauvegarder } from './sauvegarde.js';

/**
 * Tout passe ou rien. La zone suit l'acte ; ce qui a été découpé ou placé dans l'ancienne image fait refuser.
 * @param {{acte:number, de:number, vers:number}[]} liste
 * @returns {Promise<{deplaces:number, archive:string}>}
 */
export async function deplacerActes(a, liste, dossier) {
  if (!Array.isArray(liste) || !liste.length) throw new Error('Attendu : une liste [{"acte","de","vers"}]');
  const un = (sql, ...p) => a.db.prepare(sql).get(...p), vus = new Set();
  for (const { acte, de, vers } of liste) {
    const lien = (v) => un('SELECT * FROM actes_vues WHERE acte_id=? AND vue_id=?', acte, v), l = lien(de), cle = `${acte}/${de}`;
    if (!l) throw new Error(`A${acte} n'est pas sur la vue V${de}`);
    if (!un('SELECT 1 FROM vues WHERE id=?', vers ?? null)) throw new Error(`Vue ${vers} inconnue`);
    if (lien(vers) || vus.has(cle) || vus.has(`>${acte}/${vers}`)) throw new Error(`A${acte} est déjà sur la vue V${vers}, ou déplacé deux fois`);
    vus.add(cle).add(`>${acte}/${vers}`);
    const r = un('SELECT blocs FROM actes_reperes WHERE acte_id=?', acte);
    const tient = [l.recadrage && 'un recadrage', un('SELECT 1 FROM signatures WHERE acte_id=? AND vue_id=?', acte, de) && 'une signature', r && JSON.parse(r.blocs).some((b) => b.vue === de) && 'des repères'].filter(Boolean);
    if (tient.length) throw new Error(`A${acte} : ${tient.join(', ')} vient de la vue V${de}, rien n'est déplacé`);
  }
  const { archive } = await sauvegarder(a, dossier);
  geste(a, () => { for (const { acte, de, vers } of liste) {
    a.db.prepare('INSERT INTO actes_vues(acte_id,vue_id) VALUES(?,?)').run(acte, vers);
    a.db.prepare('INSERT OR REPLACE INTO actes_zones(acte_id,vue_id,zone) SELECT acte_id,?,zone FROM actes_zones WHERE acte_id=? AND vue_id=?').run(vers, acte, de);
    for (const t of ['actes_zones', 'actes_vues']) a.db.prepare(`DELETE FROM ${t} WHERE acte_id=? AND vue_id=?`).run(acte, de);
  } });
  return { deplaces: liste.length, archive };
}
