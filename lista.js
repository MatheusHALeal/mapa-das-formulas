// A lista de ingredientes da ficha: um símbolo pelo papel na fórmula, cor só em quem pesa na nota ou pede atenção,
// e uma barra com a quantidade provável. O símbolo nunca depende da cor: quem é colorido também leva uma etiqueta escrita.
(function () {
  const T = (d, x) => `<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}${x || ''}</svg>`;
  // [id, nome, o que faz, desenho]
  const PAPEIS = [
    ['base', 'Base', 'a água e os outros líquidos que dissolvem o resto', T('<path d="M2 6.5c2.7-2.4 5.3-2.4 8 0s5.3 2.4 8 0M2 13c2.7-2.4 5.3-2.4 8 0s5.3 2.4 8 0"/>')],
    ['hidrata', 'Hidrata e amacia', 'puxa água para a pele ou ajuda a segurá-la', T('<path d="M10 2.5c3.2 3.9 5 6.5 5 9a5 5 0 0 1-10 0c0-2.5 1.8-5.1 5-9z"/>')],
    ['ativo', 'Ativo', 'age na pele: clareia, acalma, renova ou protege da oxidação', T('<path d="M10 2l1.9 6.1L18 10l-6.1 1.9L10 18l-1.9-6.1L2 10l6.1-1.9z"/>')],
    ['filtro', 'Filtro solar', 'absorve ou reflete a radiação do sol', T('<circle cx="10" cy="10" r="3.4"/><path d="M10 1.8v2M10 16.2v2M1.8 10h2M16.2 10h2M4.2 4.2l1.4 1.4M14.4 14.4l1.4 1.4M15.8 4.2l-1.4 1.4M5.6 14.4l-1.4 1.4"/>')],
    ['limpa', 'Limpa', 'solta a sujeira e faz espuma', T('<circle cx="7.5" cy="12" r="4.5"/><circle cx="14.5" cy="6" r="2.7"/><circle cx="15.3" cy="14.3" r="1.5"/>')],
    ['textura', 'Dá textura', 'engrossa ou mistura a água com o óleo', T('<path d="M10 2.5l7.5 4-7.5 4-7.5-4zM2.5 10.2l7.5 4 7.5-4M2.5 13.7l7.5 4 7.5-4"/>')],
    ['conserva', 'Conserva', 'impede que o produto estrague ou mude com o tempo', T('<path d="M10 2.2l6.5 2.3v5c0 4-2.7 6.8-6.5 8.3-3.8-1.5-6.5-4.3-6.5-8.3v-5z"/>')],
    ['perfume', 'Perfuma', 'dá cheiro', T('<circle cx="10" cy="10" r="2"/><path d="M10 8c-2.6-1.8-2.6-5.5 0-6 2.6.5 2.6 4.2 0 6zM10 12c-2.6 1.8-2.6 5.5 0 6 2.6-.5 2.6-4.2 0-6zM8 10c-1.8-2.6-5.5-2.6-6 0 .5 2.6 4.2 2.6 6 0zM12 10c1.8-2.6 5.5-2.6 6 0-.5 2.6-4.2 2.6-6 0z"/>')],
    ['cor', 'Dá cor', 'tinge o produto ou a pele', T('<circle cx="10" cy="10" r="7"/>', '<path d="M10 3a7 7 0 0 1 0 14z" fill="currentColor"/>')],
    ['sem', 'Sem papel registrado', 'o site de origem não diz para que serve; quase sempre é extrato de planta', T('<circle cx="10" cy="10" r="6.5" stroke-dasharray="2.2 3"/>')]];
  const DE = { 'solvent': 'base', 'moisturizer/humectant': 'hidrata', 'skin-identical ingredient': 'hidrata', 'emollient': 'hidrata', 'sunscreen': 'filtro', 'surfactant/cleansing': 'textura', 'emulsifying': 'textura', 'viscosity controlling': 'textura', 'abrasive/scrub': 'textura', 'preservative': 'conserva', 'antimicrobial/antibacterial': 'conserva', 'chelating': 'conserva', 'buffering': 'conserva', 'perfuming': 'perfume', 'colorant': 'cor' };
  const RX = [[/^alcohol(-denat)?$|^sd-alcohol|^ethanol$/, 'base'], [/^(phenethyl-alcohol|caprylhydroxamic-acid|hydroxyacetophenone|bht|bha|pentaerythrityl-tetra-di-t-butyl-hydroxyhydrocinnamate)$/, 'conserva'], [/thermal.*water|spring-water/, 'base']];
  const RXSEM = /crosspolymer|copolymer|polyquaternium|polyacryl|methacrylate|silsesquioxane|silox|silylate|methicone|polysilicone|starch|distarch|cellulose|maltodextrin|pullulan|perlite|boron-nitride|(^|-)gum(-|$)|guar|caprylylsilane|^polyglyceryl-|^c\d+-\d+-alcohols$/, RXHID = /hyaluron|hydrolyzed-collagen|^lysine$|^glycine$|creatine/;
  // papel de um ingrediente numa fórmula. fs: funções no site de origem, na ordem dele; pesa: conta na nota de algum objetivo que não seja só hidratar
  // temNota: tem ficha nossa como ativo (serve para quem o site de origem deixou sem função)
  function papel(slug, fs, tipo, pesa, temNota) {
    for (const [rx, p] of RX) if (rx.test(slug)) return p;
    if (fs.includes('sunscreen') && fs.includes('colorant') && tipo === 'Maquiagem') return 'cor';
    if (fs[0] === 'sunscreen') return 'filtro';
    if (pesa && DE[fs[0]] !== 'hidrata' && !RXHID.test(slug)) return 'ativo';
    if (!fs.length) return RXSEM.test(slug) ? 'textura' : RXHID.test(slug) ? 'hidrata' : temNota ? 'ativo' : 'sem';
    if (tipo === 'Limpeza' && fs.includes('surfactant/cleansing') && (fs[0] === 'surfactant/cleansing' || fs[0] === 'emulsifying')) return 'limpa';
    return DE[fs[0]] || 'ativo';
  }
  // comprimento da barra: escala de multiplicação, de 0,05% (vazia) a 100% (cheia), porque as quantidades vão de décimos a dezenas
  const barra = v => Math.max(.04, Math.min(1, Math.log(Math.max(v, .05) / .05) / Math.log(2000)));
  // quantidade provável de cada um: a declarada que cabe na lista, ou o meio da faixa que a posição permite; nunca sobe de um para o próximo
  function provaveis(slugs, DS, NF) { let ant = 100; return slugs.map((s, i) => { const d = DS.dec[s], b = DS.bandas[i]; if (d) { ant = Math.min(ant, Math.max(d, .01)); return { v: d, dec: true }; } if (b < 0) return null;
    const f = NF.faixa(i + 1, DS.M.linha, DS.M.teto[i], DS.M.piso[i]); let v = f.md; if (b === 2) v = Math.min(v, .95); else if (b === 1) v = Math.min(4.95, Math.max(1, v)); else v = Math.max(5, v); v = Math.min(v, ant); ant = v; return { v, lo: Math.min(f.lo, v), hi: Math.max(f.hi, v) }; }); }
  window.ListaIng = { PAPEIS, papel, barra, provaveis };
  if (typeof module !== 'undefined') module.exports = window.ListaIng;
})();
