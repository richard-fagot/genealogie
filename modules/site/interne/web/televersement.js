// Version locale seulement : déposer un document sur une fiche (module televersement). Claude le lit à côté ; l'acte arrive à valider, comme les autres.
(() => {
  const { h } = window.GEN, src = window.GEN_SOURCE, local = window.GEN.local;
  const ACCEPTE = '.jpg,.jpeg,.png,.webp,.tif,.tiff,.pdf,image/jpeg,image/png,image/webp,image/tiff,application/pdf', attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const bouton = (t, faire, classe) => h('button', { type: 'button', class: classe, onclick: faire }, t), liste = (l) => l.map((x) => `« ${x} »`).join(', ');
  // Un fichier lâché à côté de la zone remplacerait la page par le fichier.
  const fichiers = (e) => [...e.dataTransfer?.types ?? []].includes('Files');
  for (const t of ['dragover', 'drop']) addEventListener(t, (e) => { if (fichiers(e)) { e.preventDefault(); if (t === 'dragover' && !e.target.closest?.('.zone-depot')) e.dataTransfer.dropEffect = 'none'; } });
  /** L’utilisateur écrit, prépare un autre dépôt, ou regarde un acte en plein écran : on ne redessine pas sous ses yeux. */
  const occupe = () => !!document.querySelector('dialog[open], .zone-depot form') || [...document.querySelectorAll('main textarea, main input:not([type=checkbox]):not([type=file])')].some((c) => c === document.activeElement || (c.value !== c.defaultValue && c.value.trim()));

  /**
   * Les dépôts d'une personne. zone(cible) : où déposer, ou l'état de ce qui l'est déjà ; mot(cible) : cet état en un mot, pour la liste ; suivis : seulement ce qui demande l’utilisateur, un échec ou un acte rangé ailleurs.
   * rafraichir : à appeler quand une zone vient d'être posée dans la page.
   * @returns {Promise<{zone:(cible:{element?:string, avec?:string, libelle?:string, acte?:number})=>Node, mot:(cible:object)=>string|null, suivis:Node, rafraichir:()=>void, change:()=>void}>}
   */
  local.depots = async (personne) => {
    let depots = await src.depots(personne).catch(() => []), suit = false; const peintres = new Map(), aVenir = new Map(), arrives = new Map(), suivis = h('div', { class: 'depots-suivis', role: 'status' });
    const cle = (d) => d.vise ? `A${d.vise}` : [d.element, d.avec, d.libelle].map((x) => x ?? '').join('|'), noms = (d) => liste([...new Set(d.pages.map((p) => p.nom))]);
    const cleDe = (x) => cle({ ...x, vise: x.acte }), sortie = { change: () => {} };
    /** demande : c'est l’utilisateur qui le demande, on ne vérifie rien. */
    const montrer = async (n, demande) => { src.oublier(); await window.GEN.recharger(); await local.actualiser(); const avant = location.hash, ouvert = () => document.querySelector('.ligne-acte[aria-pressed=true]')?.dataset.cle, la = ouvert(); history.replaceState(null, '', `#/personne/${personne}/${n}`);
      // Le temps de relire la base, l’utilisateur a pu ouvrir autre chose ou se mettre à écrire : la page ne bouge plus.
      if (await window.GEN.relire(undefined, demande ? null : () => suivis.isConnected && !occupe() && ouvert() === la) === false) { if (suivis.isConnected) history.replaceState(null, '', avant); return; } document.querySelector('#documents')?.focus({ preventScroll: true }); };
    const recevoir = (l) => { const lus = l.filter((d) => d.etat === 'lu' && depots.some((e) => e.id === d.id && e.etat !== 'lu')); depots = l; for (const d of lus) if (d.sien) arrives.set(cle(d), d.acte); peindre(); const mien = lus.filter((d) => d.sien).at(-1); if (!mien || occupe() || !suivis.isConnected) return;
      // L'acte s'ouvre à la place de sa zone ; si l’utilisateur en regarde un autre, celui-là reste ouvert.
      const devant = [...peintres.keys()].some((n) => n.isConnected && n.dataset.cle === cle(mien)); montrer(devant ? mien.acte : document.querySelector('.ligne-acte[aria-pressed=true]')?.dataset.cle ?? mien.acte).catch(() => {}); };
    const geste = async (d, g, e) => { e.currentTarget.disabled = true; try { recevoir(await src.envoyer('geste-depot', { id: d.id, geste: g, pour: personne })); suivre(); } catch (x) { peindre(); suivis.append(h('p', { class: 'alerte', role: 'alert' }, x.message)); } };
    /** Où en est un dépôt, en une phrase, avec ses gestes. */
    const dire = (d) => {
      const retirer = () => bouton('Retirer', (e) => geste(d, 'retirer', e));
      return { en_cours: () => ['Reçu. Claude lit le document : tu peux continuer, ou fermer la page.'], en_file: () => ['Reçu. Claude le lira dès qu’il aura fini le précédent.', retirer()], arrete: () => ['Reçu et gardé. La lecture automatique est arrêtée : dis « lis mes dépôts » à Claude.', retirer()],
        echec: () => [`Claude n’a pas pu le lire (${d.erreur}). Le document est gardé.`, bouton('Réessayer', (e) => geste(d, 'relancer', e)), retirer()],
        lu: () => [['C’est ', h('a', { href: `#/acte/${d.acte}`, onclick: () => { src.envoyer('geste-depot', { id: d.id, geste: 'vu' }).catch(() => {}); } }, `l’acte A${d.acte}`), ', qui ne cite pas cette personne : il est rangé avec celles qu’il cite.']] }[d.etat]();
    };
    const ligne = (d) => { const [t, ...gestes] = dire(d); return h('div', { class: `depot-suivi ${d.etat === 'echec' ? 'echec' : ''}` }, h('p', {}, h('b', {}, noms(d)), ' : ', t), gestes.length ? h('div', { class: 'actions' }, gestes) : null); };
    // Ce qui attend dans la zone affichée n'est pas répété au-dessus.
    const peindre = () => { const visibles = new Set(); for (const [n, f] of peintres) if (n.isConnected) { f(); visibles.add(n.dataset.cle); } else peintres.delete(n); suivis.replaceChildren(...depots.filter((d) => d.etat === 'lu' ? !d.sien : ['echec', 'arrete'].includes(d.etat) && !visibles.has(cle(d))).map(ligne)); sortie.change(); };
    /** Tant que Claude lit, on demande où il en est. */
    async function suivre() {
      if (suit) return; suit = true;
      while (depots.some((d) => ['en_cours', 'en_file'].includes(d.etat))) { await attendre(4000); if (!suivis.isConnected) break; try { recevoir(await src.depots(personne)); } catch { /* le site redémarre : on redemande */ } }
      suit = false;
    }

    const zone = (cible = {}) => {
      const k = cleDe(cible), n = h('div', { class: 'zone-depot', 'data-cle': k }); let choisis = [], note = '', dejaVu = null;
      const dit = h('p', { class: 'message', role: 'status' }), dire = (t, alerte) => { dit.className = `message ${alerte ? 'alerte' : ''}`; dit.replaceChildren(...[t].flat()); };
      const choisir = (l) => { if (!l.length) return; choisis = [...choisis, ...l]; dire(''); peindreZone(); n.querySelector('input[type=text]')?.focus({ preventScroll: true }); };
      const champ = h('input', { type: 'file', multiple: true, accept: ACCEPTE, hidden: true, onchange: () => { choisir([...champ.files]); champ.value = ''; } });
      const envoyer = async () => {
        n.setAttribute('aria-busy', 'true'); for (const b of n.querySelectorAll('button,input')) b.disabled = true;
        try {
          const l = []; for (const [i, f] of choisis.entries()) { dire(`Envoi ${choisis.length > 1 ? `${i + 1} sur ${choisis.length} ` : ''}en cours…`); try { l.push(await src.fichier(f)); } catch (e) { throw new Error(`« ${f.name} » : ${e.message}`); } }
          const r = await src.envoyer('depot', { id: personne, ...cible, provenance: note, fichiers: l.map(({ cle, nom }) => ({ cle, nom })) });
          choisis = []; note = ''; if (r.connus.length) dire(['Ce document est déjà là, rien à refaire : ', ...r.connus.map((a) => h('a', { href: `#/personne/${personne}/${a}` }, `acte A${a}`)).flatMap((a, i) => i ? [', ', a] : [a]), '.']); else dire('');
          depots = r.depots; peindreZone(); peindre(); suivre(); n.querySelector('a,button')?.focus({ preventScroll: true });
        } catch (e) { peindreZone(); dire(e.message, true); } finally { n.removeAttribute('aria-busy'); }
      };
      const peindreZone = () => {
        const d = depots.find((x) => x.etat !== 'lu' && cle(x) === k), lu = !d && arrives.get(k), etat = d ? `${d.id} ${d.etat}` : lu && `lu ${lu}`; if (etat && dejaVu === etat) return; dejaVu = etat; n.classList.toggle('occupee', !!etat || choisis.length > 0);
        if (d) return n.replaceChildren(window.GEN.visionneuse(d.images.map((vue, i) => ({ vue, numero: i + 1 })), noms(d)), ligne(d));
        // Lu pendant que l’utilisateur écrivait : la page n'a pas bougé, c'est lui qui la rafraîchit.
        if (lu) return n.replaceChildren(h('div', { class: 'depot-suivi' }, h('p', {}, `Document lu : c’est l’acte A${lu}.`), h('div', { class: 'actions' }, bouton('Afficher l’acte', () => montrer(lu, true), 'principal'))));
        const ouvrir = (t) => bouton(t, () => champ.click(), choisis.length ? null : 'principal');
        if (!choisis.length) return n.replaceChildren(h('p', { class: 'invite' }, 'Glisse ton document ici'), h('p', { class: 'discret' }, 'ou'), ouvrir('Ouvrir un fichier'), h('p', { class: 'petit discret' }, 'JPEG, PNG, TIFF ou PDF. Plusieurs fichiers : les pages d’un même acte, dans l’ordre.'), dit, champ);
        const source = h('input', { type: 'text', id: `provenance-${k}`, maxlength: 1000, value: note, placeholder: 'Ex. : mairie de Fictidouai ; ou AD59, 3 E 1234, vue 56 ; ou un lien', oninput: () => { note = source.value; } });
        n.replaceChildren(h('form', { onsubmit: (e) => { e.preventDefault(); envoyer(); } },
          h('ol', { class: 'fichiers' }, choisis.map((f, i) => h('li', {}, h('span', {}, f.name, h('span', { class: 'discret' }, ` (${(f.size / 1e6).toLocaleString('fr', { maximumFractionDigits: 1 })} Mo)`)), h('button', { type: 'button', class: 'lien', 'aria-label': `Enlever ${f.name}`, onclick: () => { choisis = choisis.filter((_, j) => j !== i); peindreZone(); n.querySelector('button')?.focus(); } }, 'Enlever')))),
          h('label', { for: source.id }, 'D’où vient-il ? ', h('span', { class: 'discret' }, '(facultatif)')), source,
          h('div', { class: 'actions' }, h('button', { class: 'principal' }, 'Déposer'), ouvrir('Ajouter une page'), bouton('Annuler', () => { choisis = []; dire(''); peindreZone(); n.querySelector('button')?.focus(); }))), dit, champ);
      };
      let dedans = 0; const survol = (d) => { dedans = Math.max(0, d); n.classList.toggle('survol', dedans > 0); }, libre = () => !depots.some((x) => x.etat !== 'lu' && cle(x) === k) && !n.hasAttribute('aria-busy');
      n.addEventListener('dragenter', (e) => { if (fichiers(e) && libre()) survol(dedans + 1); }); n.addEventListener('dragleave', (e) => { if (fichiers(e)) survol(dedans - 1); });
      n.addEventListener('drop', (e) => { if (!fichiers(e)) return; e.preventDefault(); survol(0); if (libre()) choisir([...e.dataTransfer.files]); });
      peindreZone(); aVenir.set(n, () => { if (!choisis.length) peindreZone(); }); return n;
    };
    // Un acte de la personne est dans sa liste, comme les autres : son dépôt n'a plus rien à dire.
    for (const d of depots) if (d.etat === 'lu' && d.sien) src.envoyer('geste-depot', { id: d.id, geste: 'vu' }).catch(() => {});
    peindre(); queueMicrotask(suivre);
    const mot = (x) => arrives.has(cleDe(x)) ? 'lu' : ['en_cours', 'en_file'].includes(depots.find((d) => cle(d) === cleDe(x))?.etat) ? 'en lecture' : null;
    return Object.assign(sortie, { zone, mot, suivis, rafraichir: () => { for (const [n, f] of aVenir) peintres.set(n, f); aVenir.clear(); peindre(); } });
  };
})();
