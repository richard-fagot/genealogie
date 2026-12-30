import './schema.js';
import { existsSync, readdirSync, readFileSync, statSync, unlinkSync } from 'node:fs';
import { join, extname } from 'node:path';
import { inserer, modifier, dossierDepot, transaction } from '../../../commun/base.js';
import { geste, retenir } from '../../audit/contrat.js';
import { plat, phonetique, sansBarre } from '../../../commun/noms.js';
import { lireDate } from '../../../commun/dates.js';
import { dejaCitees } from '../../../commun/ressemblance.js';
import { ranger, assembler, recadrer, reduire, empreinte } from './images.js';
import { verifierZone, englober, manqueLieu, localiser, seRecouvrent } from './localisation.js';

const un = (a, sql, ...p) => a.db.prepare(sql).get(...p);
const tous = (a, sql, ...p) => a.db.prepare(sql).all(...p);
function exiger(a, table, id, nom) {
  const r = un(a, `SELECT * FROM ${table} WHERE id=?`, id);
  if (!r) throw new Error(`${nom} ${id} inconnu`);
  return r;
}
const choisir = (o, cles) => Object.fromEntries(cles.filter((c) => o[c] !== undefined).map((c) => [c, o[c]]));

/** Ce qui est encore vide, pour compléter sans rien écraser. */
const manquants = (ancien, o) => Object.fromEntries(Object.entries(o).filter(([c, v]) => (ancien[c] == null || ancien[c] === '') && v != null));

/** completer : ne remplit que les champs vides d'un registre connu. */
export function enregistrerRegistre(a, r) {
  const o = choisir(r, ['site', 'depot', 'cote', 'commune', 'type', 'debut', 'fin', 'url', 'reserve', 'note']);
  if (r.commune !== undefined) o.commune_plat = plat(r.commune);
  if (r.id) { exiger(a, 'registres', r.id, 'Registre'); modifier(a.db, 'registres', r.id, o); return r.id; }
  const deja = (r.url && un(a, 'SELECT id FROM registres WHERE url=?', r.url))
    || (r.cote && un(a, 'SELECT id FROM registres WHERE cote=? AND commune_plat=? AND site IS ?', r.cote, plat(r.commune), r.site ?? null));
  if (deja) { modifier(a.db, 'registres', deja.id, r.completer ? manquants(exiger(a, 'registres', deja.id, 'Registre'), o) : o); return deja.id; }
  return inserer(a.db, 'registres', o);
}

const RELEVE = ['aucun', 'partiel', 'complet'];
/** completer : ne remplit que les champs vides, ajoute la note à la suite, ne fait jamais reculer « releve ». */
export async function enregistrerVue(a, v) {
  const o = choisir(v, ['numero', 'url', 'reference', 'date_debut', 'date_fin', 'releve', 'reserve', 'note']);
  if (v.registre) {
    const reg = exiger(a, 'registres', v.registre, 'Registre');
    o.registre_id = v.registre;
    if (reg.reserve) o.reserve = 1;
  }
  for (const d of ['date_debut', 'date_fin']) lireDate(v[d]);
  const deja = v.id ? exiger(a, 'vues', v.id, 'Vue') : v.registre && v.numero != null && un(a, 'SELECT * FROM vues WHERE registre_id=? AND numero=?', v.registre, v.numero);
  // Une réserve posée ne se lève que sur demande explicite portant sur la vue elle-même (id).
  if (deja?.reserve && !v.id) o.reserve = 1;
  let alerte = null;
  if (v.fichier || v.tuiles) {
    const r = await ranger(a, v.tuiles ? await assembler(v.tuiles, v.colonnes, v.lignes) : v.fichier);
    alerte = r.alerte;
    // On garde la meilleure définition obtenue.
    if (!deja?.image || (r.largeur ?? 0) * (r.hauteur ?? 0) >= (deja.largeur ?? 0) * (deja.hauteur ?? 0)) Object.assign(o, { image: r.image, largeur: r.largeur, hauteur: r.hauteur });
  }
  if (deja && v.completer) {
    const { image, largeur, hauteur, releve, note, ...reste } = o, neuf = manquants(deja, reste);
    if (image) Object.assign(neuf, { image, largeur, hauteur });
    if (releve && RELEVE.indexOf(releve) > RELEVE.indexOf(deja.releve)) neuf.releve = releve;
    if (note && !deja.note?.includes(note)) neuf.note = [deja.note, note].filter(Boolean).join(' ; ');
    for (const c of Object.keys(o)) delete o[c]; Object.assign(o, neuf);
  }
  const id = geste(a, () => deja ? (modifier(a.db, 'vues', deja.id, o), deja.id) : inserer(a.db, 'vues', o));
  return { id, alerte };
}

/**
 * Le même acte, déjà lu sur cette vue : même type, même jour, et sa première personne au même titre. Le nom peut être écrit autrement si les deux zones se recouvrent : deux jumeaux ont chacun la leur.
 * @returns {number|undefined}
 */
function dejaReleve(a, { type, date, vues: [vue], mentions: [m] = [] }, { jour_min = null, jour_max = null }, zones) {
  if (!m) return; const place = zones.get(vue), memes = tous(a, `SELECT a.id,z.zone,m.role,m.nom,m.prenoms FROM actes a JOIN actes_vues v ON v.acte_id=a.id JOIN mentions m ON m.acte_id=a.id LEFT JOIN actes_zones z ON z.acte_id=a.id AND z.vue_id=v.vue_id
    WHERE v.vue_id=? AND a.type=? AND (a.date IS ? OR (a.jour_min=? AND a.jour_max=?)) ORDER BY a.id`, vue, type, date ?? null, jour_min, jour_max).filter((y) => y.nom && y.prenoms && m.nom && m.prenoms && plat(y.role) === plat(m.role));
  return memes.find((y) => (plat(y.nom) === plat(m.nom) && plat(y.prenoms) === plat(m.prenoms)) || ((!place || !y.zone || seRecouvrent(place, JSON.parse(y.zone))) && dejaCitees(m, [y]).length))?.id;
}

/** Crée un acte, ou complète celui dont l'id est donné. Les mentions existantes ne sont jamais supprimées. */
export function enregistrerActe(a, acte) {
  return geste(a, () => {
    const o = choisir(acte, ['type', 'date', 'lieu', 'texte', 'lecture', 'doutes', 'seconde_lecture', 'reference', 'url', 'reserve']);
    if (acte.date !== undefined) {
      const d = lireDate(acte.date);
      Object.assign(o, { jour_min: d && Number.isFinite(d.min) ? d.min : null, jour_max: d && Number.isFinite(d.max) ? d.max : null });
    }
    if (acte.lieu !== undefined) o.lieu_plat = plat(acte.lieu);
    const vues = acte.vues ?? [];
    for (const v of vues) if (exiger(a, 'vues', v, 'Vue').reserve) o.reserve = 1;
    const zones = Object.entries(acte.zones ?? {}).map(([v, z]) => [+v, verifierZone(z)]);
    let id = acte.id;
    if (id) { exiger(a, 'actes', id, 'Acte'); modifier(a.db, 'actes', id, o); }
    else {
      if (!acte.type) throw new Error('Type d\'acte manquant');
      const deja = vues.length && dejaReleve(a, acte, o, new Map(zones));
      if (deja) throw new Error(`Acte déjà relevé : A${deja}. Donne son id pour le compléter.`);
      // Un acte qu'on ne saurait pas retrouver sur le site est refusé, sauf raison écrite.
      if (!acte.sans_localisation) for (const v of vues) {
        const z = zones.find(([n]) => n === v)?.[1], r = un(a, 'SELECT v.numero,r.site,r.depot,r.cote FROM vues v LEFT JOIN registres r ON r.id=v.registre_id WHERE v.id=?', v), manque = manqueLieu({ ...r, zone: z });
        if (manque.length) throw new Error(`Vue ${v} : il manque ${manque.join(', ')}. Donne « zones »: {"${v}":[g,h,l,h en %]} et un registre avec sa cote, ou « sans_localisation »: "raison"`);
      }
      id = inserer(a.db, 'actes', o);
    }
    if (acte.traduction !== undefined || acte.langue !== undefined) {
      const t = { ...un(a, 'SELECT langue,traduction,par FROM actes_traductions WHERE acte_id=?', id), ...choisir({ langue: acte.langue, traduction: acte.traduction, par: acte.traduit_par }, ['langue', 'traduction', 'par']) };
      if (!t.langue) throw new Error('Une traduction demande la langue de l\'acte : « langue »');
      a.db.prepare('INSERT OR REPLACE INTO actes_traductions(acte_id,langue,traduction,par) VALUES(?,?,?,?)').run(id, t.langue, t.traduction ?? null, t.par ?? null);
    }
    // Motif vide : la transcription est redevenue possible.
    if (acte.sans_transcription !== undefined) {
      a.db.prepare('DELETE FROM actes_sans_transcription WHERE acte_id=?').run(id);
      if (acte.sans_transcription) inserer(a.db, 'actes_sans_transcription', { acte_id: id, motif: acte.sans_transcription });
    }
    for (const v of vues) a.db.prepare('INSERT OR IGNORE INTO actes_vues(acte_id,vue_id) VALUES(?,?)').run(id, v);
    for (const [v, z] of zones) {
      if (!un(a, 'SELECT 1 FROM actes_vues WHERE acte_id=? AND vue_id=?', id, v)) throw new Error(`La vue ${v} n'est pas une vue de l'acte`);
      a.db.prepare('INSERT OR REPLACE INTO actes_zones(acte_id,vue_id,zone) VALUES(?,?,?)').run(id, v, JSON.stringify(z));
    }
    if (acte.sans_localisation !== undefined) {
      a.db.prepare('DELETE FROM actes_sans_localisation WHERE acte_id=?').run(id);
      if (acte.sans_localisation) inserer(a.db, 'actes_sans_localisation', { acte_id: id, motif: acte.sans_localisation });
    }
    if (vues.length) for (const v of vues) a.db.prepare("UPDATE vues SET releve='partiel' WHERE id=? AND releve='aucun'").run(v);
    const mentions = (acte.mentions ?? []).map((m) => {
      const c = choisir(m, ['role', 'nom', 'prenoms', 'sexe', 'age', 'metier', 'lieu', 'note']);
      if (m.nom !== undefined) Object.assign(c, { nom_plat: plat(m.nom), nom_phon: phonetique(m.nom) });
      if (m.prenoms !== undefined) c.prenoms_plat = plat(m.prenoms);
      if (m.id) {
        if (exiger(a, 'mentions', m.id, 'Mention').acte_id !== id) throw new Error(`La mention ${m.id} appartient à un autre acte`);
        modifier(a.db, 'mentions', m.id, c); return m.id;
      }
      return inserer(a.db, 'mentions', { ...c, acte_id: id });
    });
    indexer(a, id);
    return { id, mentions };
  });
}

/**
 * Un acte connu a été relu : sa transcription ne change pas, mais l'autre version, si elle diffère, est gardée dans l'audit.
 * @param {string} texte ce que la nouvelle lecture donne
 */
export function garderRelecture(a, id, texte) {
  const x = exiger(a, 'actes', id, 'Acte'), net = (t) => String(t ?? '').replace(/\s+/g, ' ').trim(); if (!net(texte) || !net(x.texte) || net(texte) === net(x.texte)) return;
  retenir(a, { phrase: 'seconde transcription gardée', titre: `A${id}, transcription inchangée et seconde lecture`, actes: [id], champs: [['Transcription', x.texte, texte]] });
}

function indexer(a, id) {
  const { texte, lieu } = exiger(a, 'actes', id, 'Acte');
  const m = tous(a, 'SELECT nom,prenoms,metier,lieu,note FROM mentions WHERE acte_id=?', id).flatMap(Object.values);
  a.db.prepare('DELETE FROM actes_fts WHERE rowid=?').run(id);
  a.db.prepare('INSERT INTO actes_fts(rowid,texte) VALUES(?,?)').run(id, sansBarre([texte, lieu, ...m].filter(Boolean).join(' \n ').toLowerCase()));
}
/** Refait tout ce qui sert à chercher un nom ou un lieu, après un changement de `plat` ou `phonetique`. Rien de ce qui a été lu ne change. À appeler par le module lecture, qui ouvre la porte. @returns {number} lignes changées */
export function reindexer(a) {
  const PLATS = [['registres', 'commune', 'commune_plat', plat], ['actes', 'lieu', 'lieu_plat', plat], ['mentions', 'nom', 'nom_plat', plat], ['mentions', 'nom', 'nom_phon', phonetique], ['mentions', 'prenoms', 'prenoms_plat', plat], ['recherches', 'nom', 'nom_phon', phonetique], ['recherches', 'prenoms', 'prenoms_plat', plat], ['recherches', 'lieu', 'lieu_plat', plat], ['recherches', 'ou', 'ou_plat', plat]];
  return transaction(a, () => {
    let n = 0; for (const [t, de, vers, f] of PLATS) { const ecrire = a.db.prepare(`UPDATE ${t} SET ${vers}=? WHERE id=?`); for (const x of tous(a, `SELECT id,${de} v,${vers} w FROM ${t} WHERE ${de} IS NOT NULL`)) if (f(x.v) !== x.w) { ecrire.run(f(x.v), x.id); n++; } }
    for (const { id } of tous(a, 'SELECT id FROM actes')) indexer(a, id); return n;
  });
}

export async function decouperActe(a, acteId, vueId, zone) {
  exiger(a, 'actes', acteId, 'Acte');
  const vue = exiger(a, 'vues', vueId, 'Vue');
  if (!vue.largeur) throw new Error(`Vue ${vueId} sans image exploitable`);
  const recadrage = await recadrer(a, vue, zone);
  geste(a, () => a.db.prepare('INSERT INTO actes_vues(acte_id,vue_id,recadrage) VALUES(?,?,?) ON CONFLICT DO UPDATE SET recadrage=excluded.recadrage').run(acteId, vueId, recadrage));
  return join(a.dossier, recadrage);
}

/**
 * Recadre une signature sur l'acte original et l'attribue. Même acte, vue et zone, ou id : complète.
 * Changer l'image, la lecture, l'attribution ou la confiance remet la signature à décider.
 * @param {{id?:number, acte?:number, vue?:number, zone?:number[], lu?:string, role?:string, mention?:number|null, confiance?:string, raison?:string}} s zone = gauche, haut, largeur, hauteur en % de la vue
 */
export async function enregistrerSignature(a, s) {
  const zone = s.zone && JSON.stringify(s.zone);
  const deja = s.id ? exiger(a, 'signatures', s.id, 'Signature') : un(a, 'SELECT * FROM signatures WHERE acte_id=? AND vue_id=? AND zone=?', s.acte ?? null, s.vue ?? null, zone ?? null);
  if (deja && ((s.acte && s.acte !== deja.acte_id) || (s.vue && s.vue !== deja.vue_id))) throw new Error(`La signature ${deja.id} appartient à un autre acte ou à une autre vue`);
  const o = { ...deja, ...choisir({ ...s, mention_id: s.mention }, ['lu', 'role', 'mention_id', 'confiance', 'raison']), acte_id: deja?.acte_id ?? s.acte, vue_id: deja?.vue_id ?? s.vue, zone: zone ?? deja?.zone };
  exiger(a, 'actes', o.acte_id, 'Acte'); const vue = exiger(a, 'vues', o.vue_id, 'Vue');
  if (!un(a, 'SELECT 1 FROM actes_vues WHERE acte_id=? AND vue_id=?', o.acte_id, o.vue_id)) throw new Error(`La vue ${o.vue_id} n'est pas une vue de l'acte A${o.acte_id}`);
  if (!['prouve', 'probable', 'possible'].includes(o.confiance) || !o.raison?.trim()) throw new Error('Une signature demande « confiance » (prouve, probable, possible) et « raison »');
  if (o.mention_id && exiger(a, 'mentions', o.mention_id, 'Mention').acte_id !== o.acte_id) throw new Error(`La mention ${o.mention_id} appartient à un autre acte`);
  if (!deja || o.zone !== deja.zone) {
    if (!o.zone) throw new Error('Zone manquante'); if (!vue.largeur) throw new Error(`Vue ${o.vue_id} sans image exploitable`);
    o.image = await recadrer(a, vue, JSON.parse(o.zone));
  }
  if (!deja) return geste(a, () => inserer(a.db, 'signatures', o));
  if (['image', 'lu', 'role', 'mention_id', 'confiance', 'raison'].some((c) => (o[c] ?? null) !== deja[c])) o.statut = 'propose';
  const { id, ...reste } = o; geste(a, () => modifier(a.db, 'signatures', id, reste)); return id;
}
export const lireSignature = (a, id) => exiger(a, 'signatures', id, 'Signature');
export const lireSignatures = (a) => tous(a, 'SELECT * FROM signatures ORDER BY acte_id,id');
/** Réservé à `validation`, qui applique la décision de l’utilisateur. */
export function statuerSignature(a, id, statut) { exiger(a, 'signatures', id, 'Signature'); geste(a, () => a.db.prepare('UPDATE signatures SET statut=? WHERE id=?').run(statut, id)); }

export async function apercuVue(a, vueId, largeur = 900) {
  const vue = exiger(a, 'vues', vueId, 'Vue');
  if (!vue.largeur) throw new Error(`Vue ${vueId} sans image exploitable`);
  return reduire(a, vue.image, largeur);
}

export function lireVue(a, id) { return exiger(a, 'vues', id, 'Vue'); }
export function lireActe(a, id) {
  const acte = un(a, 'SELECT x.*,t.langue,t.traduction,t.par traduit_par,s.motif sans_transcription,l.motif sans_localisation FROM actes x LEFT JOIN actes_sans_localisation l ON l.acte_id=x.id LEFT JOIN actes_traductions t ON t.acte_id=x.id LEFT JOIN actes_sans_transcription s ON s.acte_id=x.id WHERE x.id=?', id);
  if (!acte) return null;
  const z = new Map(tous(a, 'SELECT vue_id,zone FROM actes_zones WHERE acte_id=?', id).map((x) => [x.vue_id, JSON.parse(x.zone)])), r = un(a, 'SELECT blocs FROM actes_reperes WHERE acte_id=?', id), blocs = r ? JSON.parse(r.blocs).filter((b) => b.zone) : [];
  // Sans zone donnée, celle que couvrent les lignes déjà placées.
  const zone = (v) => z.get(v) ?? englober(blocs.filter((b) => b.vue === v).map((b) => b.zone));
  return {
    ...acte,
    mentions: tous(a, 'SELECT id,role,nom,prenoms,sexe,age,metier,lieu,note FROM mentions WHERE acte_id=? ORDER BY id', id),
    vues: tous(a, `SELECT v.id,v.numero,v.url,v.reference,v.image,v.reserve,av.recadrage,r.site,r.depot,r.cote,r.commune,r.type registre,r.debut,r.fin,r.url registre_url
      FROM actes_vues av JOIN vues v ON v.id=av.vue_id LEFT JOIN registres r ON r.id=v.registre_id WHERE av.acte_id=? ORDER BY v.numero`, id)
      .map((v) => ({ ...v, zone: zone(v.id), signatures: tous(a, 'SELECT id,image,lu,role,mention_id,confiance,raison,statut FROM signatures WHERE acte_id=? AND vue_id=? ORDER BY id', id, v.id) })),
  };
}
/** Actes qu'on ne saurait pas retrouver sans leur lien, avec ce qui manque. Un motif écrit les excuse. */
export const nonLocalises = (a) => tous(a, 'SELECT id FROM actes WHERE id NOT IN (SELECT acte_id FROM actes_sans_localisation) ORDER BY id').map(({ id }) => lireActe(a, id))
  .map((x) => ({ acte: x, manque: x.vues.length ? [...new Set(x.vues.flatMap(manqueLieu))] : ['vue'] })).filter((x) => x.manque.length);

/** Actes portés par une vue, en bref. */
export const actesDeVue = (a, vue) => tous(a, 'SELECT x.id,x.type,x.date FROM actes_vues v JOIN actes x ON x.id=v.acte_id WHERE v.vue_id=? ORDER BY x.id', vue);
/** Vues dont l'image est gardée, avec leurs actes. */
export const vuesAvecImage = (a) => tous(a, 'SELECT v.*,r.site,r.depot,r.cote,r.commune,r.type registre,r.debut,r.fin FROM vues v LEFT JOIN registres r ON r.id=v.registre_id WHERE v.image IS NOT NULL ORDER BY v.id')
  .map((v) => ({ ...v, actes: tous(a, 'SELECT acte_id id FROM actes_vues WHERE vue_id=? ORDER BY acte_id', v.id).map((x) => x.id) }));

/**
 * Efface l'image d'une ou de plusieurs vues et les recadrages de leurs actes, en un seul geste. Textes, zones et coordonnées restent. Définitif : décider est le rôle de « validation ».
 * @param {number|number[]} vues
 * @returns {number} octets libérés
 */
export function retirerImage(a, vues) {
  const l = [vues].flat().map((id) => exiger(a, 'vues', id, 'Vue')).filter((v) => v.image);
  for (const v of l) if (un(a, 'SELECT 1 FROM signatures WHERE vue_id=?', v.id)) throw new Error(`Vue ${v.id} : une signature en vient, l'image reste`);
  const noms = l.flatMap((v) => [v.image, ...tous(a, 'SELECT recadrage FROM actes_vues WHERE vue_id=? AND recadrage IS NOT NULL', v.id).map((x) => x.recadrage)]);
  geste(a, () => { for (const v of l) {
    a.db.prepare('INSERT OR REPLACE INTO vues_images_retirees(vue_id,empreinte) VALUES(?,?)').run(v.id, v.image.split('/').pop().split('.')[0]);
    a.db.prepare('UPDATE vues SET image=NULL,largeur=NULL,hauteur=NULL WHERE id=?').run(v.id); a.db.prepare('UPDATE actes_vues SET recadrage=NULL WHERE vue_id=?').run(v.id);
  } });
  let octets = 0;
  // Un même fichier peut servir à deux vues : il ne part qu'avec la dernière.
  for (const n of new Set(noms)) if (!un(a, 'SELECT 1 FROM vues WHERE image=? UNION SELECT 1 FROM actes_vues WHERE recadrage=? UNION SELECT 1 FROM signatures WHERE image=?', n, n, n)) {
    const f = join(a.dossier, n); if (existsSync(f)) { octets += statSync(f).size; unlinkSync(f); }
    const cache = join(a.dossier, 'cache'), debut = `${n.split('/').pop().slice(0, 16)}-`; if (existsSync(cache)) for (const c of readdirSync(cache)) if (c.startsWith(debut)) unlinkSync(join(cache, c));
  }
  return octets;
}

export function lireMention(a, id) { return un(a, 'SELECT * FROM mentions WHERE id=?', id) ?? null; }
export function compter(a) {
  return un(a, `SELECT (SELECT count(*) FROM registres) registres,(SELECT count(*) FROM vues) vues,(SELECT count(*) FROM actes) actes,
    (SELECT count(*) FROM mentions) mentions,(SELECT count(*) FROM recherches) recherches`);
}

/** Vues datées et trous d'un registre, pour choisir la vue suivante. */
export function etatRegistre(a, id) {
  const registre = exiger(a, 'registres', id, 'Registre');
  const vues = tous(a, 'SELECT id,numero,date_debut,date_fin,releve,image IS NOT NULL AS image FROM vues WHERE registre_id=? ORDER BY numero', id);
  return { registre, vues };
}

const anJour = (an, fin) => an == null ? null : (fin ? lireDate(String(an)).max : lireDate(String(an)).min);
const expressionFts = (t) => plat(t).split(' ').filter(Boolean).map((x) => `"${x}"*`).join(' ');

/**
 * Actes répondant à tous les critères. Un nom est trouvé par orthographe, par son, ou dans le texte.
 * @param {{nom?:string,prenom?:string,lieu?:string,de?:number,a?:number,texte?:string,type?:string,limite?:number}} q
 */
export function chercher(a, q) {
  const ou = [], p = [];
  if (q.nom || q.prenom) {
    const m = [], mp = [];
    if (q.nom) { m.push('(m.nom_phon=? OR m.nom_plat LIKE ?)'); mp.push(phonetique(q.nom), `${plat(q.nom)}%`); }
    if (q.prenom) { m.push("(' '||m.prenoms_plat LIKE ?)"); mp.push(`% ${plat(q.prenom)}%`); }
    let c = `EXISTS(SELECT 1 FROM mentions m WHERE m.acte_id=x.id AND ${m.join(' AND ')})`;
    p.push(...mp);
    const mots = expressionFts([q.nom, q.prenom].filter(Boolean).join(' '));
    if (mots) { c = `(${c} OR x.id IN (SELECT rowid FROM actes_fts WHERE actes_fts MATCH ?))`; p.push(mots); }
    ou.push(c);
  }
  if (q.texte && expressionFts(q.texte)) { ou.push('x.id IN (SELECT rowid FROM actes_fts WHERE actes_fts MATCH ?)'); p.push(expressionFts(q.texte)); }
  if (q.lieu) { ou.push('(x.lieu_plat LIKE ? OR EXISTS(SELECT 1 FROM actes_vues av JOIN vues v ON v.id=av.vue_id JOIN registres r ON r.id=v.registre_id WHERE av.acte_id=x.id AND r.commune_plat LIKE ?))'); p.push(`%${plat(q.lieu)}%`, `%${plat(q.lieu)}%`); }
  if (q.type) { ou.push('x.type=?'); p.push(q.type); }
  // Un acte sans date n'est jamais écarté par la période.
  if (q.de != null) { ou.push('(x.jour_max IS NULL OR x.jour_max>=?)'); p.push(anJour(q.de)); }
  if (q.a != null) { ou.push('(x.jour_min IS NULL OR x.jour_min<=?)'); p.push(anJour(q.a, true)); }
  if (!ou.length) throw new Error('Donne au moins un critère : nom, prenom, lieu, de, a, texte, type');
  const cond = ou.join(' AND ');
  const total = un(a, `SELECT count(*) n FROM actes x WHERE ${cond}`, ...p).n;
  const lignes = tous(a, `SELECT x.id,x.type,x.date,x.lieu,x.lecture,x.reserve,(SELECT group_concat(coalesce(prenoms,'')||' '||coalesce(nom,''),', ')
    FROM (SELECT * FROM mentions WHERE acte_id=x.id ORDER BY id LIMIT 3)) personnes FROM actes x WHERE ${cond} ORDER BY x.jour_min LIMIT ?`, ...p, q.limite ?? 8);
  // Une vue survolée n'a pas d'acte : ce qui y a été déchiffré est dans sa note.
  const mots = plat([q.nom, q.texte].filter(Boolean).join(' ')).split(' ').filter(Boolean), lieu = plat(q.lieu);
  const vues = !mots.length || q.type ? [] : tous(a, `SELECT v.id,v.numero,v.url,v.reference,v.note,r.site,r.depot,r.cote,r.commune,r.commune_plat,r.type registre,r.debut,r.fin FROM vues v LEFT JOIN registres r ON r.id=v.registre_id WHERE v.note IS NOT NULL ORDER BY v.id`)
    .filter((v) => mots.every((m) => ` ${plat(v.note)}`.includes(` ${m}`)) && (!lieu || v.commune_plat?.includes(lieu)) && (q.de == null || v.fin == null || v.fin >= q.de) && (q.a == null || v.debut == null || v.debut <= q.a));
  return { total, actes: lignes.map((x) => ({ ...x, lieux: lireActe(a, x.id).vues.map(localiser) })), vues: vues.slice(0, q.limite ?? 8).map((v) => ({ id: v.id, note: v.note, lieu: localiser(v) })), totalVues: vues.length };
}

const ISSUES = ['trouve', 'absent', 'lacune', 'incomplet'];
const RECHERCHE = `SELECT r.*, coalesce(s.issue, CASE r.trouve WHEN 1 THEN 'trouve' ELSE 'absent' END) issue, s.par FROM recherches r LEFT JOIN recherches_suites s ON s.recherche_id=r.id`;

/**
 * issue : trouve ; absent (lu, rien) ; lacune (registre perdu ou pas en ligne) ; incomplet (lu en partie). « trouve » vrai/faux reste accepté.
 * registres : ids lus ; leur nombre de vues est retenu, pour repérer celles qui seraient lues ensuite sans être notées. Avec id : remplace la recherche.
 * @param {{id?:number,nom?:string,prenoms?:string,type?:string,lieu?:string,de?:number,a?:number,ou?:string,issue?:string,trouve?:boolean,resultat:string,registres?:number[],par?:string,faite?:string}} r
 */
export function noterRecherche(a, r) {
  if (!r.nom && !r.lieu) throw new Error('Une recherche porte au moins sur un nom ou un lieu');
  const issue = r.issue ?? ([true, 1].includes(r.trouve) ? 'trouve' : [false, 0].includes(r.trouve) ? 'absent' : null);
  if (!ISSUES.includes(issue)) throw new Error(`Indique issue : ${ISSUES.join(', ')}`);
  if (r.id && !un(a, 'SELECT 1 FROM recherches WHERE id=?', r.id)) throw new Error(`Recherche inconnue : ${r.id}`);
  return geste(a, () => {
    const l = { nom: r.nom, nom_phon: phonetique(r.nom), prenoms: r.prenoms, prenoms_plat: plat(r.prenoms), type: r.type, lieu: r.lieu, lieu_plat: plat(r.lieu),
      debut: r.de, fin: r.a, ou: r.ou, ou_plat: plat(r.ou), trouve: issue === 'trouve', resultat: r.resultat, ...(r.faite && { faite: r.faite }) };
    const id = r.id ?? inserer(a.db, 'recherches', l);
    if (r.id) modifier(a.db, 'recherches', id, Object.fromEntries(Object.entries(l).map(([c, v]) => [c, v ?? null])));
    for (const s of ['suites', 'registres']) a.db.prepare(`DELETE FROM recherches_${s} WHERE recherche_id=?`).run(id);
    inserer(a.db, 'recherches_suites', { recherche_id: id, issue, par: r.par });
    for (const g of new Set(r.registres ?? [])) inserer(a.db, 'recherches_registres', { recherche_id: id, registre_id: g, vues: un(a, 'SELECT count(*) n FROM vues WHERE registre_id=?', g).n });
    return id;
  });
}
export const lireRecherche = (a, id) => un(a, `${RECHERCHE} WHERE r.id=?`, id);
/** Registres lus pendant une recherche, avec les vues enregistrées. */
export const registresDe = (a, id) => tous(a, 'SELECT g.* FROM recherches_registres x JOIN registres g ON g.id=x.registre_id WHERE x.recherche_id=? ORDER BY g.id', id)
  .map((g) => ({ ...g, vues: tous(a, 'SELECT numero,url,date_debut,date_fin,note FROM vues WHERE registre_id=? ORDER BY numero', g.id) }));
export const lireRecherches = (a) => tous(a, `${RECHERCHE} ORDER BY r.id`);

/** Registres dont des vues ont été lues sans qu'une recherche notée en rende compte. */
export const registresNonNotes = (a) => tous(a, `SELECT g.id,g.commune,g.type,g.cote,g.debut,g.fin, count(v.id) - coalesce((SELECT max(vues) FROM recherches_registres WHERE registre_id=g.id),0) nouvelles
  FROM registres g JOIN vues v ON v.registre_id=g.id GROUP BY g.id HAVING nouvelles>0`);

/** Recherches passées qui recoupent celle-ci. Un critère absent d'un côté ne sépare pas ; « couverte » = rien de neuf à attendre. */
export function dejaCherche(a, q) {
  const cond = ['nom_phon=?'], p = [phonetique(q.nom)];
  for (const [col, v] of [['lieu_plat', plat(q.lieu)], ['ou_plat', plat(q.ou)], ['type', q.type]]) if (v) { cond.push(`(${col} IS NULL OR ${col}='' OR ${col}=?)`); p.push(v); }
  if (q.prenoms) { cond.push("(prenoms_plat='' OR ' '||prenoms_plat||' ' LIKE ?)"); p.push(`% ${plat(q.prenoms).split(' ')[0]} %`); }
  if (q.de != null) { cond.push('(fin IS NULL OR fin>=?)'); p.push(q.de); }
  if (q.a != null) { cond.push('(debut IS NULL OR debut<=?)'); p.push(q.a); }
  return tous(a, `${RECHERCHE} WHERE ${cond.join(' AND ')} ORDER BY r.id DESC`, ...p).map((r) => ({
    ...r, couverte: r.issue !== 'incomplet' && (r.debut == null || (q.de != null && r.debut <= q.de)) && (r.fin == null || (q.a != null && r.fin >= q.a)),
  }));
}

/** Intègre les nouveaux fichiers du dépôt de cet arbre. Un fichier déjà connu (même contenu) est ignoré ; rien n'est supprimé. */
export async function integrerDepot(a, dossier = dossierDepot(a)) {
  const bilan = { ajoutes: [], connus: 0, refuses: [] };
  if (!existsSync(dossier)) return bilan;
  for (const f of readdirSync(dossier, { withFileTypes: true })) {
    if (!f.isFile() || f.name === 'LISEZMOI.md' || f.name.startsWith('.')) continue;
    const chemin = join(dossier, f.name), ext = extname(f.name).toLowerCase(), h = empreinte(readFileSync(chemin));
    if (un(a, 'SELECT 1 FROM depots WHERE empreinte=?', h)) { bilan.connus++; continue; }
    const base = f.name.slice(0, -ext.length || undefined), reserve = /_reserve$/i.test(base);
    try {
      let ligne;
      if (/^\.(jpe?g|png|tiff?|webp|gif|pdf)$/.test(ext)) {
        // site_commune_type_annees_vue
        const m = base.replace(/_reserve$/i, '').match(/^([^_]+)_([^_]+)_([^_]+)_(\d{4})(?:-(\d{4}))?_v?(\d+)$/i);
        let registre, numero;
        if (m) {
          numero = +m[6];
          const cote = `${m[3]} ${m[4]}-${m[5] ?? m[4]}`;
          registre = un(a, 'SELECT id FROM registres WHERE site=? AND commune_plat=? AND type=? AND debut=? AND fin=?', m[1], plat(m[2]), m[3], +m[4], +(m[5] ?? m[4]))?.id
            ?? enregistrerRegistre(a, { site: m[1], commune: m[2], type: m[3], debut: +m[4], fin: +(m[5] ?? m[4]), cote });
        }
        const v = await enregistrerVue(a, { registre, numero, fichier: chemin, reference: `depot/${f.name}`, ...(reserve && { reserve: 1 }) });
        ligne = { vue_id: v.id }; bilan.ajoutes.push(`V${v.id} ${f.name}${m ? ` (registre R${registre})` : ''}`);
      } else if (/^\.(txt|md)$/.test(ext)) {
        const { id } = enregistrerActe(a, { type: 'document', texte: readFileSync(chemin, 'utf8'), reference: `depot/${f.name}`, reserve });
        ligne = { acte_id: id }; bilan.ajoutes.push(`A${id} ${f.name}`);
      } else { bilan.refuses.push(`${f.name} : format non pris en charge`); continue; }
      inserer(a.db, 'depots', { empreinte: h, fichier: f.name, ...ligne });
    } catch (e) { bilan.refuses.push(`${f.name} : ${e.message}`); }
  }
  return bilan;
}
