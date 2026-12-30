// La file : un fichier par page lue. Les agents déposent, un seul programme écrit dans la base.
import './schema.js';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join } from 'node:path';
import { ouvrirArbre, inserer } from '../../../commun/base.js';
import { agir, geste } from '../../audit/contrat.js';
import { trouverRegistre, enregistrerRegistre, enregistrerVue, garderRelecture, lireActe, vuesAvecImage, actesDeVue } from '../../memoire/contrat.js';
import { enregistrer } from '../../lecture/contrat.js';
import { ELEMENTS, noterRecherche, trouverId } from '../../validation/contrat.js';
import { omissions } from '../../entourage/contrat.js';
import { dossierFile, exigerTenant } from './sites.js';

// « site » seul : recherche sans registre (index en panne, site qui bloque).
const CLES = ['site', 'registre', 'vue', 'actes', 'recherche'], CHAMPS = ['type', 'date', 'lieu', 'texte', 'lecture', 'doutes', 'reference', 'url', 'langue', 'traduction', 'traduit_par', 'mentions', 'zone', 'zones', 'id', 'donnees', 'absentes', 'famille'];

/** Écrit un dépôt dans une base. Rejouable : ce qui existe est complété, jamais doublé ni écrasé. */
async function integrer(a, d, { blanc = false } = {}) {
  const registre = d.registre ? enregistrerRegistre(a, { ...d.registre, completer: true }) : null, registres = registre ? [registre] : [], bilan = { registre, nouveaux: [], connus: [], alertes: [] };
  const vues = new Map(), vue = async (v) => { const { id } = await enregistrerVue(a, { ...v, registre, completer: true }); vues.set(+v.numero, id); return id; };
  if (d.vue) bilan.vue = await vue(d.vue);
  // Un acte à cheval sur deux vues les nomme par leur numéro.
  for (const n of new Set((d.actes ?? []).flatMap((x) => Object.keys(x.zones ?? {}).map(Number)))) if (!vues.has(n)) await vue({ numero: n });
  geste(a, () => {
    for (const { zone, zones, famille, ...x } of d.actes ?? []) {
      const z = Object.fromEntries(Object.entries(zones ?? { [d.vue.numero]: zone }).map(([n, q]) => [vues.get(+n), q])), ids = Object.keys(z).map(Number);
      if (x.id) { if (!blanc) enregistrer(a, { id: x.id, vues: ids, zones: z }); bilan.connus.push(x.id); continue; }
      try {
        const memes = actesDeVue(a, ids[0]).filter((y) => y.type === x.type && x.date && y.date === x.date);
        const { id } = enregistrer(a, { ...x, vues: ids, zones: z }, { famille: !!famille }); bilan.nouveaux.push(id);
        if (memes.length) bilan.alertes.push(`A${id} ressemble à ${memes.map((y) => `A${y.id}`).join(', ')} (même vue, type et date)`);
      } catch (e) {
        const deja = +(e.message.match(/^Acte déjà relevé : A(\d+)/)?.[1] ?? 0); if (!deja) throw e;
        garderRelecture(a, deja, x.texte);
        // L'acte connu garde son texte ; seule sa place, si elle manquait, est ajoutée.
        if (lireActe(a, deja).vues.some((v) => ids.includes(v.id) && !v.zone)) enregistrer(a, { id: deja, zones: z });
        bilan.connus.push(deja);
      }
    }
    if (d.recherche) bilan.recherche = blanc ? noterRecherche(a, { ...d.recherche, individus: [], pour: [], sans_personne: 'essai', registres }) : noterRecherche(a, { ...d.recherche, registres });
    if (!blanc) inserer(a.db, 'collectes', { empreinte: d.empreinte, agent: d.agent, bilan: JSON.stringify(bilan) });
  });
  return bilan;
}
/** Vérifie un dépôt en l'écrivant pour de vrai dans une base jetable, puis le met dans la file. Une erreur revient tout de suite à l'agent. */
export async function deposer(a, d, agent, { source, local = false, relu = false } = {}) {
  const inconnues = Object.keys(d).filter((c) => !CLES.includes(c)); if (inconnues.length) throw new Error(`Clés inconnues : ${inconnues.join(', ')}. Attendu : ${CLES.join(', ')}`);
  // Relecture d'une image déjà gardée : aucune page n'est ouverte, donc aucun site à réserver.
  if (local) {
    if (!agent) throw new Error('Indique --agent <nom>'); const g = vuesAvecImage(a).find((v) => v.id === d.vue?.id); if (!g) throw new Error('--local : « vue.id » d\'une vue dont l\'image est gardée');
    const { id, ...reste } = d.vue; d = { ...d, registre: { id: g.registre_id, site: g.site, cote: g.cote, commune: g.commune }, vue: { ...reste, numero: g.numero } };
  }
  const s = local ? { code: 'local' } : exigerTenant(a, d.registre?.site ?? d.site, agent, source);
  if (d.vue && !d.registre) throw new Error('Une vue demande son registre');
  if (d.registre && (!d.registre.cote || !d.registre.commune)) throw new Error('Registre : « cote » et « commune » exigées');
  if (d.registre) trouverRegistre(a, d.registre); // un registre à trancher revient tout de suite à l'agent
  if (!d.vue && !d.recherche) throw new Error('Rien à déposer : ni vue, ni recherche'); if (d.vue && d.vue.numero == null) throw new Error('Vue : « numero » exigé'); if (d.actes?.length && !d.vue) throw new Error('Des actes sans vue');
  for (const x of d.actes ?? []) {
    const trop = Object.keys(x).filter((c) => !CHAMPS.includes(c)); if (trop.length) throw new Error(`Acte : clés inconnues ${trop.join(', ')}`);
    if (x.id) { const y = lireActe(a, x.id); if (!y) throw new Error(`Acte inconnu : A${x.id}`); if (Object.keys(x).some((c) => !['id', 'zone', 'zones'].includes(c))) throw new Error(`A${x.id} existe : seule sa zone peut être ajoutée`); }
    else if (!x.texte?.trim()) throw new Error('Acte sans texte : ce qui n\'est pas déchiffré ne se dépose pas');
    // Un mot peut tromper : l'agent relit, puis passe outre avec --relu.
    const manque = x.id || relu ? [] : omissions(x); if (manque.length) throw new Error(`Acte ${[x.type, x.date].filter(Boolean).join(' du ')} : ${manque.join(' ; ')}. Complète ses « mentions » (rôle temoin, parrain ou declarant ; parenté mot pour mot dans « note »). Si rien ne manque après relecture : --relu`);
    if (!x.zone === !x.zones) throw new Error('Acte : donne « zone », ou « zones » par numéro de vue');
  }
  if (d.vue?.releve === 'complet' && !d.actes?.length && !d.vue.note) throw new Error('Page complète sans acte : dis pourquoi dans « note »');
  if (d.recherche) {
    // La base jetable n'a personne : « individus » et « pour » se vérifient ici, dans la vraie.
    const { individus = [], pour } = d.recherche, faux = pour?.find((x) => !ELEMENTS.includes(x.element)); if (faux) throw new Error(`Élément inconnu : « ${faux.element} ». Attendu : ${ELEMENTS.join(', ')}`);
    d = { ...d, recherche: { par: 'Claude', ...d.recherche, individus: individus.map((i) => trouverId(a, i)), ...(pour && { pour: pour.map((x) => ({ individu: trouverId(a, x.individu), element: x.element })) }) } };
  }
  if (d.vue?.fichier) {
    // L'image suit le dépôt : l'agent peut effacer la sienne.
    const tampon = readFileSync(d.vue.fichier), copie = join(dossierFile(a, 'images'), `${createHash('sha256').update(tampon).digest('hex')}${extname(d.vue.fichier).toLowerCase() || '.jpg'}`);
    if (!existsSync(copie)) writeFileSync(copie, tampon); d = { ...d, vue: { ...d.vue, fichier: copie } };
  }
  const essai = mkdtempSync(join(tmpdir(), 'collecte-')); let b;
  try { b = ouvrirArbre('blanc', essai, { ecriture: true }); await integrer(b, d.registre ? { ...d, registre: { ...d.registre, id: undefined, distinct_de: undefined } } : d, { blanc: true }); } finally { b?.db.close(); rmSync(essai, { recursive: true, force: true }); }
  const contenu = JSON.stringify({ ...d, agent }), empreinte = createHash('sha256').update(JSON.stringify(d)).digest('hex'), attente = dossierFile(a, 'attente');
  const nom = `${new Date().toISOString().replace(/[:.]/g, '')}-${s.code}-${randomBytes(3).toString('hex')}.json`;
  // Écrit à côté, puis renommé : l'écrivain ne voit jamais un fichier à moitié écrit.
  const tmp = join(dossierFile(a, 'tmp'), nom); writeFileSync(tmp, contenu); renameSync(tmp, join(attente, nom));
  return { nom, empreinte };
}

/** De quelle page parle un dépôt, d'après son nom : pour les statistiques. Lecture seule ; null si le dépôt n'existe plus. */
export function pageDeposee(a, nom) {
  const f = ['faits', 'attente', 'refuses'].map((d) => join(a.dossier, 'file', d, nom)).find((x) => existsSync(x)); if (!f) return null;
  const d = JSON.parse(readFileSync(f, 'utf8')); return { agent: d.agent, commune: d.registre?.commune, cote: d.registre?.cote, vue: d.vue?.numero, actes: d.actes?.length ?? 0 };
}

const vivant = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
/** Un seul écrivain. Un verrou laissé par un programme mort est repris. */
export function verrouiller(a) {
  const f = join(dossierFile(a), 'ecrivain.lock');
  for (let essai = 0; essai < 2; essai++) try { writeFileSync(f, String(process.pid), { flag: 'wx' }); return () => { if (existsSync(f) && readFileSync(f, 'utf8') === String(process.pid)) unlinkSync(f); }; }
    catch (e) { if (e.code !== 'EEXIST') throw e; const pid = +readFileSync(f, 'utf8'); if (pid && vivant(pid)) throw new Error(`Un écrivain tourne déjà (processus ${pid})`); unlinkSync(f); }
  throw new Error('Verrou impossible à prendre');
}
const enAttente = (a) => readdirSync(dossierFile(a, 'attente')).filter((f) => f.endsWith('.json')).sort();
/** Vide la file, dans l'ordre d'arrivée. Une page fautive est mise à part avec sa raison ; les suivantes passent. */
export async function vider(a, dire = () => {}) {
  const r = { faits: 0, dejaLus: 0, refuses: 0 };
  for (const nom of enAttente(a)) {
    const f = join(dossierFile(a, 'attente'), nom); let ou = 'faits';
    try {
      const { agent, ...d } = JSON.parse(readFileSync(f, 'utf8')), empreinte = createHash('sha256').update(JSON.stringify(d)).digest('hex');
      if (a.db.prepare('SELECT 1 FROM collectes WHERE empreinte=?').get(empreinte)) { r.dejaLus++; } else {
        const b = await agir({ auteur: 'Claude', contexte: 'agent de recherche', agent }, () => integrer(a, { ...d, agent, empreinte })); r.faits++;
        // Rangée dans l'arbre : la copie de la file ne sert plus, sauf à un autre dépôt en attente.
        const image = d.vue?.fichier; if (image && dirname(image) === dossierFile(a, 'images') && existsSync(image) && !enAttente(a).some((n) => n !== nom && readFileSync(join(dossierFile(a, 'attente'), n), 'utf8').includes(image))) unlinkSync(image);
        dire(`${agent} : ${b.registre ? `R${b.registre}` : 'sans registre'}${b.vue ? ` V${b.vue}` : ''}, ${b.nouveaux.length} nouveau(x)${b.nouveaux.length ? ` ${b.nouveaux.map((n) => `A${n}`).join(' ')}` : ''}${b.connus.length ? `, déjà connus ${b.connus.map((n) => `A${n}`).join(' ')}` : ''}${b.recherche ? `, recherche ${b.recherche}` : ''}${b.alertes.length ? `. ATTENTION ${b.alertes.join(' ; ')}` : ''}`);
      }
    } catch (e) {
      // Base occupée : rien n'est perdu, le dépôt attend le prochain passage.
      if (/locked|busy/i.test(e.message)) { dire(`${nom} : base occupée, à reprendre`); continue; }
      ou = 'refuses'; r.refuses++; writeFileSync(join(dossierFile(a, 'refuses'), `${nom}.raison.txt`), e.message); dire(`REFUSÉ ${nom} : ${e.message}`);
    }
    renameSync(f, join(dossierFile(a, ou), nom));
  }
  return r;
}
export const etatFile = (a) => ({ attente: enAttente(a).length, faits: readdirSync(dossierFile(a, 'faits')).length, refuses: readdirSync(dossierFile(a, 'refuses')).filter((f) => f.endsWith('.txt')).map((f) => ({ nom: f.replace('.raison.txt', ''), raison: readFileSync(join(dossierFile(a, 'refuses'), f), 'utf8') })) });
