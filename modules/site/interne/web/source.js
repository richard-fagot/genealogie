// Version locale : les données sont des scripts, seule façon de les lire sans serveur. La publication remplace ce fichier.
(() => {
  const promesses = new Map(), attente = new Map();
  window.GEN_RECEVOIR = (nom, donnees) => attente.get(nom)?.(donnees);
  window.GEN_SOURCE = {
    pret: () => Promise.resolve(),
    lire(nom) {
      if (!promesses.has(nom)) promesses.set(nom, new Promise((ok, non) => {
        attente.set(nom, ok);
        const s = document.createElement('script'); s.src = `donnees/${nom}.js`; s.onerror = () => { promesses.delete(nom); non(new Error('Données introuvables')); };
        document.head.append(s);
      }));
      return promesses.get(nom);
    },
    image: (nom) => Promise.resolve(`images/${nom}`),
  };
})();
