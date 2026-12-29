// Normalisation des noms : sans accents, et clé phonétique française pour les variantes d'orthographe.

const BARRE = { œ: 'oe', æ: 'ae', ß: 'ss', ł: 'l', ø: 'o', đ: 'd', ð: 'd', þ: 'th', ı: 'i' };
/** Lettres qu'Unicode ne décompose pas, dans un texte en minuscules : « michał » → « michal ». */
export const sansBarre = (t) => t.replace(/[œæßłøđðþı]/g, (c) => BARRE[c]);
/** « Lefèvre-Dœuf » → « lefevre doeuf » */
export function plat(s) {
  return sansBarre(String(s ?? '').toLowerCase())
    .normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Lefèvre, Lefebvre, Lefaivre → même clé. Volontairement large : c'est un filtre, pas une preuve. */
export function phonetique(s) {
  let t = plat(s).replace(/ /g, '');
  if (!t) return '';
  t = t.replace(/bv/g, 'v').replace(/ph/g, 'f').replace(/sch|sh|ch/g, '8')
    .replace(/gn/g, '9').replace(/h/g, '')
    .replace(/c(?=[eiy])/g, 's').replace(/qu|ck|c|q/g, 'k').replace(/z/g, 's')
    .replace(/g(?=[eiy])/g, 'j').replace(/gu(?=[eiy])/g, 'g')
    .replace(/w/g, 'v').replace(/y/g, 'i')
    .replace(/eaul?|aul?/g, 'o')
    .replace(/[ae]in|[ae]im|im(?=[bp]|$)/g, 'in').replace(/e[nm](?=[^aeiounm]|$)|am(?=[bp])/g, 'an')
    .replace(/ai|ei/g, 'e')
    .replace(/(.)\1+/g, '$1');
  return t.replace(/(?<=..)(?:e?[stxdp]|e)+$/, '') || t;
}

/** Nom de l'enfant né sous le nom de sa mère, puis reconnu, légitimé ou nommé comme son père ; null sinon. « ne » : fiche lue sans ses faits. */
export function nomNaissance(i) {
  const v = i.ne ?? i.faits?.find((f) => f.type === 'NOM_NAISSANCE' && f.valeur)?.valeur;
  return v && plat(v) !== plat(i.nom) ? v : null;
}
/** Tous les patronymes sous lesquels chercher ou reconnaître une personne. */
export const nomsDe = (i) => [i.nom, nomNaissance(i)].filter(Boolean);
/** « Pierre Louis Bagot (né Nodel) ». Le site a la même règle dans web/outils.js. @returns {string} vide si rien n'est connu */
export function nomAffiche(i, casse = (t) => t) {
  const ne = nomNaissance(i), e = { M: '', F: 'e' }[i.sexe] ?? '(e)';
  return [i.prenoms, i.nom && casse(i.nom), ne && `(né${e} ${casse(ne)})`].filter(Boolean).join(' ');
}
