// Calcul commun à la page (recopié tel quel dans le HTML) et au bilan. Ni import, ni accès à la page.
export function agreger(d, de = '', a = '9999') {
  const ici = (l) => l.filter((x) => x.jour >= de && x.jour <= a), plus = (t, x, cles) => { for (const c of cles) t[c] = (t[c] ?? 0) + x[c]; return t; }, C = ['entree', 'sortie', 'cache_ecrit', 'cache_lu'];
  const neufs = (x) => x.entree + x.sortie + x.cache_ecrit, grouper = (l, cle, cles) => { const m = {}; for (const x of l) { const k = cle(x); plus(m[k] ??= { cle: k, ...Object.fromEntries(cles.map((c) => [c, 0])) }, x, cles); } return Object.values(m); };
  const mediane = (l) => { const t = [...l].sort((x, y) => x - y), n = t.length; return !n ? 0 : n % 2 ? t[n >> 1] : (t[n / 2 - 1] + t[n / 2]) / 2; };
  const usage = ici(d.usage), total = usage.reduce((t, x) => plus(t, x, [...C, 'reflexion', 'requetes']), Object.fromEntries([...C, 'reflexion', 'requetes'].map((c) => [c, 0])));
  const types = grouper(ici(d.types), (x) => x.type, ['actions', 'ajout', 'sortie', 'portage', 'mesure']).map((x) => ({ ...x, neufs: x.ajout + x.sortie })).sort((x, y) => y.neufs + y.portage - x.neufs - x.portage);
  const pages = ici(d.pages).map((p) => ({ ...p, neufs: neufs(p), nom: d.agents[p.agent].code ?? d.agents[p.agent].nom })).sort((x, y) => y.neufs - x.neufs);
  const natures = [...new Set(pages.map((p) => p.nature))].sort().map((n) => { const l = pages.filter((p) => p.nature === n), actes = l.reduce((s, p) => s + p.actes, 0), t = l.reduce((s, p) => s + p.neufs, 0); return { nature: n, pages: l.length, actes, mediane: mediane(l.map((p) => p.neufs)), moyenne: t / l.length, cache_lu: mediane(l.map((p) => p.cache_lu)), par_acte: actes ? t / actes : null }; });
  const images = grouper(ici(d.images), (x) => x.tranche, ['nombre', 'pixels', 'tokens', 'mesure', 'encore', 'encore_tokens']).map((x) => ({ ...x, nom: d.tranches[x.cle] })).sort((x, y) => x.cle - y.cle);
  const agents = d.agents.map((g, i) => {
    const l = usage.filter((x) => x.agent === i), p = pages.filter((x) => x.agent === i); if (!l.length) return null; const t = l.reduce((s, x) => plus(s, x, [...C, 'requetes']), {});
    return { ...g, ...t, neufs: neufs(t), modeles: [...new Set(l.map((x) => x.modele.replace('claude-', '')))].join(', '), minutes: (Date.parse(l.map((x) => x.fin).sort().at(-1)) - Date.parse(l.map((x) => x.debut).sort()[0])) / 60000, pages: p.length, par_page: p.length ? p.reduce((s, x) => s + x.neufs, 0) / p.length : null };
  }).filter(Boolean).sort((x, y) => y.neufs - x.neufs);
  // Contexte déjà envoyé, écrit une seconde fois parce que le cache avait expiré.
  const reecrit = Math.max(0, neufs(total) - types.reduce((s, x) => s + x.neufs, 0));
  return { total: { ...total, neufs: neufs(total), reecrit }, types, natures, pages, images, agents, hors: ici(d.hors).reduce((s, x) => s + neufs(x), 0) };
}
