// Version publiée : demande le mot de passe, puis ne télécharge et ne déchiffre que ce qui est affiché.
(() => {
  const enc = new TextEncoder(), C = crypto.subtle; let cles = null;
  const promesses = new Map(), TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf' };
  const octets = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  async function deriver(mot, { sel, iterations }) {
    const base = await C.importKey('raw', enc.encode(mot.toLowerCase().replace(/[^a-z0-9]/g, '')), 'PBKDF2', false, ['deriveBits']);
    const bits = await C.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: octets(sel), iterations }, base, 512);
    return { aes: await C.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['decrypt']), hmac: await C.importKey('raw', bits.slice(32), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']) };
  }
  async function brut(nom, avec = cles) {
    const f = [...new Uint8Array(await C.sign('HMAC', avec.hmac, enc.encode(`nom:${nom}`)))].map((o) => o.toString(16).padStart(2, '0')).join('').slice(0, 40);
    const r = await fetch(`d/${f}`, { cache: 'no-cache' }); if (!r.ok) throw Object.assign(new Error('Donnée absente du site'), { statut: r.status });
    const b = new Uint8Array(await r.arrayBuffer());
    return C.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: enc.encode(nom) }, avec.aes, b.subarray(12));
  }
  const unefois = (nom, f) => { if (!promesses.has(nom)) { const p = f(); promesses.set(nom, p); p.catch(() => promesses.delete(nom)); } return promesses.get(nom); };
  const e = (t, a = {}, ...x) => { const n = document.createElement(t); for (const [k, v] of Object.entries(a)) n.setAttribute(k, v); n.append(...x); return n; };

  function pret() {
    const tete = document.querySelector('header'), main = document.querySelector('#contenu');
    tete.hidden = true;
    if (!window.isSecureContext || !C) { main.replaceChildren(e('p', { class: 'erreur' }, 'Ce site ne fonctionne qu\'en HTTPS, avec un navigateur récent.')); return new Promise(() => {}); }
    return new Promise((ok) => {
      const champ = e('input', { type: 'password', id: 'mdp', autocomplete: 'current-password', required: '', autocapitalize: 'none', spellcheck: 'false' }), message = e('p', { class: 'erreur', role: 'alert' }), bouton = e('button', {}, 'Ouvrir');
      const forme = e('form', { class: 'connexion' }, e('h1', {}, 'Site familial privé'), e('label', { for: 'mdp' }, 'Mot de passe'), champ, bouton, message);
      forme.addEventListener('submit', async (evt) => {
        evt.preventDefault(); bouton.disabled = true; bouton.textContent = 'Vérification…'; message.textContent = '';
        try {
          const r = await fetch('verrou.json', { cache: 'no-cache' }); if (!r.ok) throw new Error('reseau');
          const essai = await deriver(champ.value, await r.json());
          await brut('index', essai); cles = essai; champ.value = ''; tete.hidden = false; main.replaceChildren(e('p', {}, 'Chargement…')); ok();
        } catch (x) {
          // Un mauvais mot de passe donne un nom de fichier qui n'existe pas (404) ou un sceau invalide.
          message.textContent = x.statut === 404 || x.name === 'OperationError' ? 'Mot de passe incorrect.' : 'Le site ne répond pas. Réessaie dans un instant.';
          bouton.disabled = false; bouton.textContent = 'Ouvrir'; champ.select();
        }
      });
      main.replaceChildren(forme); champ.focus();
    });
  }
  window.GEN_SOURCE = {
    pret,
    lire: (nom) => unefois(nom, async () => JSON.parse(new TextDecoder().decode(await brut(nom)))),
    image: (nom) => unefois(`images/${nom}`, async () => URL.createObjectURL(new Blob([await brut(`images/${nom}`)], { type: TYPES[nom.split('.').pop()] ?? 'application/octet-stream' }))),
  };
})();
