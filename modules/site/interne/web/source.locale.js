// Version ouverte par ./gen site ouvrir : lit la base en direct et enregistre les décisions.
(() => {
  const promesses = new Map(), jeton = document.querySelector('meta[name=jeton]').content;
  const demander = async (url, o) => {
    let r; try { r = await fetch(url, o); } catch { throw new Error('Le site local est arrêté. Relance ./gen site ouvrir'); }
    const x = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(x.erreur ?? `Erreur ${r.status}`), { statut: r.status }); return x;
  };
  window.GEN_SOURCE = {
    pret: () => Promise.resolve(),
    lire(nom) { if (!promesses.has(nom)) { const p = demander(`donnees/${nom}`); promesses.set(nom, p); p.catch(() => promesses.delete(nom)); } return promesses.get(nom); },
    image: (nom) => Promise.resolve(`images/${nom}`), vignette: (nom) => Promise.resolve(`vignettes/${nom}`),
    oublier: () => promesses.clear(), /** Change dès que la base change. */ version: () => demander('version'),
    file: () => demander('file'), signatures: () => demander('signatures'), actes: () => demander('actes'), aFaire: () => demander('a-faire'), acte: (id) => demander(`acte/${id}`), carnet: (id) => demander(`carnet/${id}`), indices: (id) => demander(`indices/${id}`), report: (id) => demander(`report/${id}`), reportActe: (n) => demander(`report/acte/${n}`), avis: (quoi) => demander(`avis/${quoi}`), entourage: (id) => demander(`entourage/${id}`), reperage: (id) => demander(`reperage/${id}`), oublis: (n) => demander(`reperage/acte/${n}`), dossiers: (id) => demander(`dossiers/${id}`), dossier: (id) => demander(`dossier/${id}`), depots: (id) => demander(`depots/${id}`), audit: (o) => demander(`audit?${new URLSearchParams(o)}`), auditDetail: (arbre, id) => demander(`audit-detail/${arbre}/${id}`), avancement: (id) => demander(id ? `avancement/${id}` : 'avancement'),
    /** Un fichier part tel quel ; son nom est seulement montré. */
    fichier: (f) => demander('fichier', { method: 'POST', headers: { 'content-type': 'application/octet-stream', 'x-jeton': jeton, 'x-nom': encodeURIComponent(f.name) }, body: f }),
    envoyer: (quoi, x) => demander(quoi, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton }, body: JSON.stringify(x) }),
  };
})();
