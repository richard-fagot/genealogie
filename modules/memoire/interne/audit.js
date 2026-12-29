// Ce qui se trace dans la mémoire, et comment cela se raconte (module audit).
import { suivre, nommer, enMots, enDate, compter } from '../../audit/contrat.js';

const un = (a, sql, ...p) => a.db.prepare(sql).get(...p);
nommer('acte', (a, id) => { const x = un(a, 'SELECT type,date,lieu FROM actes WHERE id=?', +id); return x ? `A${id} ${[enMots(x.type), enDate(x.date), x.lieu].filter(Boolean).join(', ')}` : `A${id}`; });

const acte = (x, o) => o.nom('acte', x.acte_id), cible = (x) => ({ actes: [x.acte_id] }), ancien = (l, o) => l.filter((x) => !o.nouveau('actes', (x.apres ?? x.avant).acte_id));
const vue = (o, id) => { const v = un(o.a, 'SELECT v.numero,v.image,r.commune,r.cote FROM vues v LEFT JOIN registres r ON r.id=v.registre_id WHERE v.id=?', id); return { ...v, nom: v ? [v.commune, v.cote, v.numero != null && `vue ${v.numero}`].filter(Boolean).join(', ') || `V${id}` : `V${id}` }; };
const fichier = (f) => `fichier ${f.split('/').pop().slice(0, 12)}`;
const actesDe = (o, id) => o.a.db.prepare('SELECT acte_id n FROM actes_vues WHERE vue_id=? ORDER BY acte_id').all(id).map((x) => x.n);
/** Ajouté, retiré ou corrigé, sur un acte déjà connu : un acte nouveau le dit déjà. */
const simple = (nom, f = '') => (l, o) => { const x = ancien(l, o)[0]; return x && `${nom} ${!x.avant ? 'ajouté' : !x.apres ? 'retiré' : 'corrigé'}${f}`; };

const ACTE = { type: ['Type', enMots], date: 'Date', lieu: 'Lieu', texte: 'Transcription', lecture: ['Lecture', (v) => v === 'complete' ? 'complète' : 'partielle'], doutes: 'Doutes', seconde_lecture: 'Seconde lecture', reference: 'Référence', url: 'Lien' };
suivre('actes', {
  rang: 20, champs: ACTE, surActe: true, titre: (x, o) => o.nom('acte', x.id), cibles: (x) => ({ actes: [x.id] }),
  dire: (l) => {
    const m = l.filter((x) => x.avant && x.apres), touche = (c) => m.filter((x) => (x.avant[c] ?? '') !== (x.apres[c] ?? '')), texte = touche('texte'), autres = Object.keys(ACTE).filter((c) => !['texte', 'doutes', 'lecture'].includes(c) && touche(c).length);
    return [compter(l.filter((x) => !x.avant).length, 'acte créé'), compter(texte.filter((x) => !x.avant.texte).length, 'transcription ajoutée'), compter(texte.filter((x) => x.avant.texte).length, 'transcription corrigée'), touche('doutes').length && 'doutes de lecture corrigés',
      touche('lecture').some((x) => x.apres.lecture === 'complete') && !texte.length && 'lecture dite complète', autres.length && `acte corrigé (${autres.map((c) => [ACTE[c]].flat()[0].toLowerCase()).join(', ')})`];
  },
  // Le contenu d'origine n'est connu nulle part : la ligne n'en dit rien.
  passe: (a) => a.db.prepare('SELECT id,cree FROM actes ORDER BY id').all().map((x) => ({ le: x.cree, changements: [{ table: 'actes', avant: null, apres: { id: x.id } }] })),
});
suivre('mentions', {
  rang: 21, surActe: true, cibles: cible, champs: { role: ['Rôle', enMots], nom: 'Nom', prenoms: 'Prénoms', sexe: 'Sexe', age: 'Âge', metier: 'Métier', lieu: 'Lieu', note: 'Note' },
  titre: (x) => `Personne de l’acte : ${[x.prenoms, x.nom].filter(Boolean).join(' ') || 'sans nom'}`,
  dire: (l, o) => { const n = ancien(l, o); return [compter(n.filter((x) => !x.avant).length, 'personne de l’acte ajoutée', 'personnes de l’acte ajoutées'), compter(n.filter((x) => x.avant && x.apres).length, 'personne de l’acte corrigée', 'personnes de l’acte corrigées')]; },
});
suivre('actes_traductions', { rang: 22, surActe: true, cibles: cible, champs: { langue: 'Langue', traduction: 'Traduction', par: 'Traduit par' }, titre: acte, dire: (l, o) => { const x = ancien(l, o)[0]; return x && (!x.avant?.traduction ? (x.apres?.traduction ? 'traduction ajoutée' : 'langue notée') : x.avant.traduction !== x.apres?.traduction ? 'traduction corrigée' : 'langue corrigée'); } });
suivre('actes_sans_transcription', { rang: 23, surActe: true, cibles: cible, champs: { motif: 'Transcription impossible' }, titre: acte, dire: (l, o) => { const x = ancien(l, o)[0]; return x && (x.apres ? 'transcription dite impossible' : 'transcription de nouveau possible'); } });
suivre('actes_sans_localisation', { rang: 24, surActe: true, cibles: cible, champs: { motif: 'Impossible à localiser' }, titre: acte, dire: simple('motif de localisation') });
suivre('vues', {
  rang: 25, surActe: true, cibles: (x, o) => ({ actes: actesDe(o, x.id) }), champs: { image: ['Image', fichier] }, titre: (x, o) => `Page : ${vue(o, x.id).nom}`,
  dire: (l, o) => { const n = l.filter((y) => (y.avant?.image ?? null) !== (y.apres?.image ?? null) && actesDe(o, (y.apres ?? y.avant).id).length), de = (f) => n.filter(f).length; return [compter(de((x) => !x.avant?.image), 'image ajoutée'), compter(de((x) => x.avant?.image && x.apres?.image), 'image remplacée'), compter(de((x) => !x.apres?.image), 'image retirée')]; },
});
suivre('actes_vues', {
  rang: 26, surActe: true, cibles: cible, champs: { vue_id: ['Page', (v, o) => { const x = vue(o, v); return `${x.nom}${x.image ? ', avec image' : ''}`; }], recadrage: ['Recadrage', fichier] }, titre: acte,
  dire: (l, o) => { const n = ancien(l, o), x = n.find((y) => !y.avant); return x ? (vue(o, x.apres.vue_id).image ? 'image ajoutée' : 'page ajoutée') : n.some((y) => y.apres?.recadrage) && 'recadrage ajouté'; },
});
suivre('actes_zones', { rang: 27, surActe: true, cibles: cible, champs: { zone: 'Place dans l’image (%)' }, titre: acte, dire: simple('emplacement dans l’image') });
suivre('actes_reperes', { rang: 28, surActe: true, cibles: cible, champs: { blocs: ['Lignes placées dans l’image', (v) => String(JSON.parse(v).reduce((n, b) => n + b.lignes.length, 0))], passages: ['Passages placés à la main', (v) => String(Object.keys(JSON.parse(v)).length)] }, titre: acte, dire: simple('repères dans l’image', 's') });
suivre('signatures', {
  rang: 12, surActe: true, cibles: cible, champs: { lu: 'Lue', role: 'Signataire', mention_id: ['Personne de l’acte', (v, o) => { const m = o.ligne('mentions', v); return m ? [m.prenoms, m.nom].filter(Boolean).join(' ') : `M${v}`; }], confiance: ['Attribution', enMots], raison: 'Raison', zone: 'Place dans l’image (%)', statut: ['Décision', (v) => ({ propose: 'à décider', valide: 'acceptée', ecarte: 'écartée' })[v]] },
  titre: (x) => `Signature « ${x.lu ?? 'illisible'} »`,
  dire: (l) => { const m = l.filter((x) => x.avant && x.apres), decidee = m.filter((x) => x.avant.statut !== x.apres.statut && ['lu', 'role', 'mention_id', 'confiance', 'raison', 'zone'].every((c) => x.avant[c] === x.apres[c])); return [compter(l.filter((x) => !x.avant).length, 'signature relevée'), ...decidee.map((x) => ({ valide: 'signature acceptée', ecarte: 'signature écartée', propose: 'décision sur une signature annulée' })[x.apres.statut]), compter(m.length - decidee.length, 'signature corrigée')]; },
});

const quoi = (x) => `Recherche : ${[[x.prenoms, x.nom].filter(Boolean).join(' '), enMots(x.type), x.lieu].filter(Boolean).join(', ')}`;
suivre('recherches', {
  rang: 13, cibles: () => ({}), titre: quoi, champs: { nom: 'Nom', prenoms: 'Prénoms', type: ['Acte cherché', enMots], lieu: 'Lieu', debut: 'De', fin: 'À', ou: 'Où', resultat: 'Résultat' },
  dire: (l) => [compter(l.filter((x) => !x.avant).length, 'recherche notée'), compter(l.filter((x) => x.avant && x.apres).length, 'recherche corrigée')],
});
suivre('recherches_suites', { rang: 14, cibles: () => ({}), titre: (x, o) => { const r = o.ligne('recherches', x.recherche_id); return r ? quoi(r) : 'Recherche'; }, champs: { issue: ['Issue', (v) => ({ trouve: 'trouvé', absent: 'absent', lacune: 'lacune', incomplet: 'incomplet' })[v]], par: 'Par' }, dire: (l, o) => o.de('recherches').length ? null : 'issue d’une recherche corrigée' });
