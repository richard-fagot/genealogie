// Ce que Claude reçoit pour un acte : le fil complet, l'acte, les personnes liées, l'image déjà recadrée.
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { nomZone, recadrerVers } from '../../../commun/images.js';
import { lireActe, lireVue, localiser } from '../../memoire/contrat.js';
import { informations } from '../../validation/contrat.js';

/** Fils où l’utilisateur a eu le dernier mot. Ses brouillons ne sont jamais montrés. */
export const filsEnAttente = (a, acte) => informations(a, acte).commentaires.map((f) => ({ ...f, messages: f.messages.filter((m) => m.transmis) })).filter((f) => !f.regle && f.messages.at(-1)?.auteur === 'Utilisateur');
export const dossierImages = (a) => join(a.dossier, 'cache', 'relecture');

/** Recadre une image gardée dans le dossier de travail, sans toucher à la base. zone = gauche, haut, largeur, hauteur en %. */
export async function zoomer(a, vue, zone = [0, 0, 100, 100], largeur = 1500) {
  const v = lireVue(a, vue); if (!v?.image || !v.largeur) throw new Error(`Vue ${vue} sans image`);
  return recadrerVers({ fichier: join(a.dossier, v.image), largeur: v.largeur, hauteur: v.hauteur }, zone, largeur, join(dossierImages(a), nomZone(`v${vue}`, zone, largeur)));
}
export const viderImages = (a) => rmSync(dossierImages(a), { recursive: true, force: true });

const CHAMPS = ['type', 'date', 'lieu', 'texte', 'doutes', 'lecture', 'langue', 'traduction', 'reference', 'seconde_lecture', 'sans_transcription'];
/** Ce que Claude peut corriger, tel qu'il l'a lu : sert aussi à voir si l'acte a changé entre-temps. */
export const cliche = (a, id) => { const x = lireActe(a, id); return { ...Object.fromEntries(CHAMPS.map((c) => [c, x[c] ?? null])), mentions: x.mentions.map(({ id, role, nom, prenoms, sexe, age, metier, lieu, note }) => ({ id, role, nom, prenoms, sexe, age, metier, lieu, note })) }; };

export async function preparer(a, id) {
  const i = informations(a, id), fils = filsEnAttente(a, id), attendus = new Set(fils.map((f) => f.id)), images = [];
  const nommer = (cle) => { for (const g of i.groupes) { const d = g.donnees.find((y) => y.cle === cle); if (d) return `${g.nom}, ${d.libelle} : ${d.texte}`; } return cle ?? 'acte entier'; };
  for (const v of i.acte.vues) if (v.image) images.push({ vue: v.id, zone_de_l_acte: v.zone ?? null, fichier: await zoomer(a, v.id, v.zone ?? undefined) });
  const fil = (f) => ({ fil: f.id, sur: f.extrait ? `passage « ${f.extrait} »${f.cle ? ` (${f.cle})` : ''}` : nommer(f.cle), messages: f.messages.filter((m) => m.transmis).map((m) => `${m.auteur} : ${m.texte}`) });
  const acte = cliche(a, id);
  return { fils, acte, demande: JSON.stringify({ acte: { id, ...acte }, a_traiter: fils.map(fil), autres_fils: i.commentaires.filter((f) => !attendus.has(f.id)).map(fil).filter((f) => f.messages.length),
    ou: i.acte.vues.map(localiser).filter(Boolean), images,
    personnes: i.groupes.map((g) => ({ nom: g.nom, role: g.role, individu: g.individu, donnees: g.donnees.filter((d) => !d.miroir).map((d) => `${d.libelle} : ${d.texte}${d.etat ? ` [${d.etat === 'conteste' ? 'jugé FAUX par l’utilisateur' : 'validé par l’utilisateur'}]` : ''}${d.note ? ` (${d.note})` : ''}`) })) }, null, 1) };
}
