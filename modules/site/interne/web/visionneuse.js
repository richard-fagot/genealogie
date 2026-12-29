// Image d'acte : glisser pour déplacer, pincer, double-cliquer ou boutons pour zoomer. Chargée quand elle approche de l'écran.
(() => {
  const { h } = window.GEN, MAX = 6;
  const guetteur = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) { guetteur.unobserve(e.target); e.target.charger(); } }, { rootMargin: '600px' });

  /** @param {{recadrage?:string, vue?:string, numero?:number}[]} images @param {string} alt
   * @param {Record<number,number[]>} cadres partie de chaque vue à montrer d'abord, en %. L'élément rendu sait éclairer des zones : eclairer([{vue, zone}]) */
  window.GEN.visionneuse = (images, alt, cadres = {}) => {
    // Un choix par image disponible : l'acte seul d'abord, la page entière ensuite.
    const choix = images.flatMap((v) => { const n = images.length > 1 ? ` ${v.numero ?? ''}` : ''; return [v.recadrage && [`Acte${n}`, v.recadrage, null], v.vue && [v.recadrage ? `Page entière${n}` : `Vue${n}`, v.vue, v.id]].filter(Boolean); });
    const src = window.GEN_SOURCE, img = h('img', { alt, draggable: 'false' }), calque = h('div', { class: 'calque', 'aria-hidden': 'true' }), toile = h('div', { class: 'toile', tabindex: 0, role: 'group', 'aria-label': `${alt}. Touches + et - pour zoomer, flèches pour se déplacer, 0 pour ajuster.` }, img, calque), etat = h('span', { class: 'niveau', 'aria-live': 'off' });
    let z = 1, x = 0, y = 0, mini = 1, courant = -1;
    const borner = (v, taille, cadre) => taille <= cadre ? (cadre - taille) / 2 : Math.min(0, Math.max(cadre - taille, v));
    const poser = () => {
      x = borner(x, img.naturalWidth * z, toile.clientWidth); y = borner(y, img.naturalHeight * z, toile.clientHeight);
      img.style.transform = `translate(${x}px,${y}px) scale(${z})`; calque.style.transform = `translate(${x}px,${y}px)`; calque.style.width = `${img.naturalWidth * z}px`; calque.style.height = `${img.naturalHeight * z}px`; etat.textContent = `${Math.round(z * 100)} %`; toile.classList.toggle('agrandie', z > mini * 1.01);
    };
    const ajuster = () => {
      if (!img.naturalWidth || !toile.clientWidth) return;
      // Une ligne de registre n'a pas besoin de la hauteur d'une page.
      const h = img.naturalHeight / img.naturalWidth * toile.clientWidth; toile.classList.toggle('basse', h < 420); toile.style.height = h < 420 ? `${Math.max(180, h + 40)}px` : '';
      mini = Math.min(toile.clientWidth / img.naturalWidth, toile.clientHeight / img.naturalHeight, 1.5); z = mini; x = y = 0; viser(cadres[choix[courant]?.[2]], true); poser(); };
    /** Place une zone au centre. entier : l'acte sur toute la largeur, depuis son début. */
    const viser = (c, entier) => { if (!c) return; const [g, t, l, H] = c.map((n, i) => n / 100 * (i % 2 ? img.naturalHeight : img.naturalWidth)); if (entier) z = Math.min(1.5, Math.max(mini, toile.clientWidth / l * 0.98)); x = toile.clientWidth / 2 - (g + l / 2) * z; y = entier && H * z > toile.clientHeight ? -t * z : toile.clientHeight / 2 - (t + H / 2) * z; };
    let zones = [];
    const peindre = () => calque.replaceChildren(...zones.filter((q) => q.vue === choix[courant]?.[2]).map(({ zone: [g, t, l, H] }) => h('i', { style: `left:${g}%;top:${t}%;width:${l}%;height:${H}%` })));
    const eclairer = async (l, suivre = true) => {
      zones = l; if (!l.length) return peindre();
      const ici = choix[courant]?.[2]; if (suivre && !l.some((q) => q.vue === ici)) { const i = choix.findIndex((c) => c[2] === l[0].vue); if (i >= 0) await montrer(i); }
      peindre(); const q = zones.find((k) => k.vue === choix[courant]?.[2]); if (!q || !suivre || !img.naturalWidth) return;
      // On ne déplace l'image que si la zone n'est pas visible.
      const [g, t, w, H] = q.zone.map((n, i) => n / 100 * (i % 2 ? img.naturalHeight : img.naturalWidth) * z); if (g + x < 0 || t + y < 0 || g + w + x > toile.clientWidth || t + H + y > toile.clientHeight) { viser(q.zone); poser(); }
    };
    const zoomer = (f, cx = toile.clientWidth / 2, cy = toile.clientHeight / 2) => { if (!img.naturalWidth) return; const n = Math.min(MAX, Math.max(mini, z * f)); x = cx - (cx - x) * n / z; y = cy - (cy - y) * n / z; z = n; poser(); };
    const lieu = (e) => { const r = toile.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

    const doigts = new Map(); let ecart = 0;
    toile.addEventListener('pointerdown', (e) => { if (e.button) return; doigts.set(e.pointerId, lieu(e)); toile.setPointerCapture(e.pointerId); ecart = 0; });
    toile.addEventListener('pointermove', (e) => {
      const avant = doigts.get(e.pointerId); if (!avant) return; const p = lieu(e); doigts.set(e.pointerId, p);
      if (doigts.size === 1) { x += p[0] - avant[0]; y += p[1] - avant[1]; return poser(); }
      const [a, b] = [...doigts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ecart) zoomer(d / ecart, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); ecart = d;
    });
    for (const t of ['pointerup', 'pointercancel']) toile.addEventListener(t, (e) => { doigts.delete(e.pointerId); ecart = 0; });
    toile.addEventListener('dblclick', (e) => zoomer(z > mini * 3.5 ? 0 : 2, ...lieu(e)));
    // Hors plein écran, la molette seule fait défiler la page ; pincer un pavé tactile envoie Ctrl.
    toile.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey && !toile.closest('dialog')) return; e.preventDefault(); zoomer(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)), ...lieu(e)); }, { passive: false });
    toile.addEventListener('keydown', (e) => {
      const f = { '+': () => zoomer(1.4), '=': () => zoomer(1.4), '-': () => zoomer(1 / 1.4), 0: ajuster, ArrowLeft: () => { x += 80; poser(); }, ArrowRight: () => { x -= 80; poser(); }, ArrowUp: () => { y += 80; poser(); }, ArrowDown: () => { y -= 80; poser(); } }[e.key];
      if (!f || (e.key.startsWith('Arrow') && z <= mini)) return; e.preventDefault(); f();
    });
    img.addEventListener('load', () => { toile.classList.remove('attente'); ajuster(); peindre(); });
    let large = 0; new ResizeObserver(() => { if (toile.clientWidth !== large) { large = toile.clientWidth; ajuster(); } else poser(); }).observe(toile);

    const onglets = choix.map(([t], i) => h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => montrer(i) }, t));
    async function montrer(i) {
      if (i === courant) return; courant = i; onglets.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j))); toile.classList.add('attente');
      try { const u = await src.image(choix[i][1]); if (courant === i) img.src = u; } catch { toile.replaceChildren(h('p', { class: 'vide' }, 'Image illisible.')); }
    }
    img.addEventListener('error', () => { if (img.getAttribute('src')) toile.replaceChildren(h('p', { class: 'vide' }, 'Image illisible.')); });
    const bouton = (t, nom, f) => h('button', { type: 'button', 'aria-label': nom, title: nom, onclick: f }, t);
    toile.charger = () => montrer(0); guetteur.observe(toile);
    return Object.assign(h('div', { class: 'visionneuse' }, toile, h('div', { class: 'outils' }, choix.length > 1 ? h('div', { class: 'choix-image', role: 'group', 'aria-label': 'Image affichée' }, onglets) : null,
      h('div', { class: 'zoom' }, bouton('−', 'Réduire', () => zoomer(1 / 1.4)), etat, bouton('+', 'Agrandir', () => zoomer(1.4)), bouton('Ajuster', 'Ajuster au cadre', ajuster)))), { eclairer });
  };
})();
