// Éprouver un contrôle : il se tait quand tout va bien, et réagit à l'erreur qu'on injecte, lui et pas les autres (décision 032).
import assert from 'node:assert/strict';

/**
 * @param {{controler:(x:object)=>{regle:string}[], sain:()=>object, erreurs:Object<string,{abimer:(x:object)=>void, attendues:string[]}>, limites?:Object<string,(x:object)=>void>}} o
 *   sain : fabrique un cas neuf où tout est juste ; erreurs : une seule faute par cas ; limites : cas rares mais justes, qui ne doivent rien déclencher
 */
export function eprouver({ controler, sain, erreurs, limites = {} }) {
  const lire = (x) => [...new Set(controler(x).map((y) => y.regle))].sort();
  assert.deepEqual(lire(sain()), [], 'cas conforme : aucune règle ne réagit');
  for (const [nom, changer] of Object.entries(limites)) { const x = sain(); changer(x); assert.deepEqual(lire(x), [], `cas limite : ${nom}`); }
  for (const [nom, { abimer, attendues }] of Object.entries(erreurs)) { const x = sain(); abimer(x); assert.deepEqual(lire(x), [...attendues].sort(), `erreur injectée : ${nom}`); }
}
/** Une règle sans erreur injectée n'est pas acceptée. */
export const toutesEprouvees = (regles, erreurs) => assert.deepEqual(regles.map((r) => r.id).filter((id) => !Object.values(erreurs).some((e) => e.attendues.includes(id))), [], 'règles sans erreur injectée');
