// Contrat public du module collecte. Plusieurs agents lisent, un seul programme écrit.
import { deposer, vider, verrouiller, etatFile, pageDeposee } from './interne/file.js';
import { prendre, rendre, ouvrirPage, sitesPris, compterPages, vuesDeSuite, lireSite, lireAccords, accorder } from './interne/sites.js';

export { deposer, vider, verrouiller, etatFile, pageDeposee, prendre, rendre, ouvrirPage, sitesPris, vuesDeSuite, lireSite, lireAccords, accorder };

/** Tient la file à jour jusqu'à Ctrl+C. Le disque partagé ne signale pas les nouveaux fichiers : on regarde chaque seconde. */
export async function veiller(a, dire, { pas = 1000, signal } = {}) {
  const liberer = verrouiller(a); let fin = false; const arreter = () => { fin = true; };
  for (const s of ['SIGINT', 'SIGTERM']) process.once(s, arreter); signal?.addEventListener('abort', arreter);
  try { while (!fin) { await vider(a, dire); if (!fin) await new Promise((r) => setTimeout(r, pas)); } await vider(a, dire); } finally { liberer(); }
}
/** Demande l'accord au clavier. Hors d'un vrai terminal, Claude pourrait répondre à la place de l'utilisateur. */
async function demanderAccord(a, nom) {
  const s = lireSite(nom); if (s.mode !== 'ASSISTÉ') throw new Error(`${s.adresse} est en mode ${s.mode} dans le catalogue : lis pourquoi dans docs/sites.md`);
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error(`À lancer par l’utilisateur dans son propre terminal : ./gen collecte autoriser ${s.code}`);
  console.log(`${s.code} : lis d'abord les conditions du site (« Mentions légales », « Réutilisation ») : https://${s.adresse}\nTon accord permet à Claude de le consulter dans ton navigateur, une page à la fois, et de garder sur ta machine l'image des actes de ta famille. Tu en portes la responsabilité.`);
  const { createInterface } = await import('node:readline/promises'), r = createInterface({ input: process.stdin, output: process.stdout });
  try { if (!/^oui$/i.test((await r.question('Ouvrir ce site à Claude ? (oui / non) ')).trim())) return 'Rien de changé.'; } finally { r.close(); }
  accorder(a, nom, true); return `${s.code} est ouvert à Claude. Pour le refermer : ./gen collecte fermer ${s.code}`;
}
/** Cinq vues d'affilée : plus que l'intervalle final d'une dichotomie. */
const feuilleter = (a, s, agent) => { const n = vuesDeSuite(a, s, agent); return n > 4 && `ATTENTION : ${n} vues ouvertes à la suite. Hors de l’intervalle final, demande la prochaine : ./gen memoire prochaine-vue <registre> <date>`; };
export const commandes = {
  autoriser: { aide: '<site> ouvre un site à Claude ; par l’utilisateur seul, dans son terminal', faire: (a, o, [s]) => demanderAccord(a, s) },
  fermer: { aide: '<site> le referme', faire: (a, o, [s]) => `${accorder(a, s, false).code} est fermé à Claude.` },
  autorises: { aide: 'sites ouverts à Claude', faire: (a) => Object.entries(lireAccords(a)).map(([s, x]) => `${s} (${x.le})`).join('\n') || 'Aucun site ouvert. ./gen collecte autoriser <site>' },
  prendre: { aide: '<site> --agent <nom> [--limite <pages de la mission>] [--accord <pages en plus, accordées par l’utilisateur, pour cette réservation>] réserve un site : un seul agent à la fois', faire: (a, o, [s]) => { const r = prendre(a, s, o.agent, undefined, o.limite, o.accord); return `${r.code} pris par ${o.agent} : ${r.reste} page(s) possible(s) aujourd'hui`; } },
  rendre: { aide: '<site> [--agent <nom>] libère un site', faire: (a, o, [s]) => `${rendre(a, s, o.agent).code} libre` },
  page: { aide: '<site> --agent <nom> --page <adresse> avant chaque ouverture : attend 5 s, décompte, refuse une page déjà ouverte', faire: async (a, o, [s]) => [`Tu peux l'ouvrir. Reste ${await ouvrirPage(a, s, o.agent, o.page)} page(s) aujourd'hui.`, feuilleter(a, s, o.agent)] },
  deposer: { aide: '<fichier.json> --agent <nom> [--suivante <page> : déclare aussitôt la page d\'après] [--local : image déjà gardée, vue:{id}] [--relu : témoins et parentés revus, rien ne manque] {registre,vue,actes:[{…,zone}],recherche} vérifie puis met dans la file', faire: async (a, o, [f]) => { const { readFileSync } = await import('node:fs'); const d = JSON.parse(readFileSync(f && f !== '-' ? f : 0, 'utf8')), r = await deposer(a, d, o.agent, { local: !!o.local, relu: !!o.relu }); return [`Déposé : ${r.nom}`, o.suivante && `Tu peux ouvrir la suivante. Reste ${await ouvrirPage(a, d.registre?.site ?? d.site, o.agent, o.suivante)} page(s) aujourd'hui.`, o.suivante && feuilleter(a, d.registre?.site ?? d.site, o.agent)]; } },
  ecrire: {
    aide: '[--veille] vide la file dans la base ; --veille : en continu, jusqu\'à Ctrl+C', long: true,
    faire: async (a, o) => {
      if (o.veille) { console.log('Écrivain en veille.'); await veiller(a, (t) => console.log(t)); return 'Écrivain arrêté.'; }
      const liberer = verrouiller(a), l = []; try { const r = await vider(a, (t) => l.push(t)); return [...l, `${r.faits} dépôt(s) écrit(s), ${r.dejaLus} déjà écrit(s), ${r.refuses} refusé(s)`]; } finally { liberer(); }
    },
  },
  etat: { aide: 'file, refus, sites pris, pages du jour', faire: (a) => { const e = etatFile(a); return [`${e.attente} en attente, ${e.faits} écrit(s), ${e.refuses.length} refusé(s)`, ...e.refuses.map((r) => `REFUSÉ ${r.nom} : ${r.raison}`), ...sitesPris(a).map((s) => `${s.code} : ${s.agent} depuis ${s.depuis.slice(0, 16)}`), ...compterPages(a).map((p) => `${p.adresse} : ${p.n} page(s) aujourd'hui`)]; } },
};
