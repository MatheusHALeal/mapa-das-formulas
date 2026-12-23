// Nota da fórmula por categoria, a partir das notas dos ingredientes. Um arquivo só, usado pelo analise.js (Node) e pela
// página (navegador), para a conta ser a mesma nos dois lugares.
//
// Como funciona:
// 1. Cada ingrediente com nota entra com a nota dele (0 a 10) vezes a chance de estar na dose que funciona (fatorDose).
//    A dose sai da porcentagem declarada no rótulo ou no nome; sem ela, da posição na lista e da "linha do 1%"
//    (o primeiro conservante ou espessante com teto conhecido: quem vem antes tem mais de 1%, quem vem depois tem menos).
// 2. Dentro de um pilar (por exemplo "puxa água"), o melhor ingrediente pesa mais e os outros somam cada vez menos:
//    nota = 10 × (1 − produto de (1 − nota_i/10 × fator_i)).
// 3. A nota da categoria junta os pilares (ver CATEGORIAS).
(function (raiz) {
  // quem marca a linha do 1%: ingredientes que, por função ou por limite legal, quase nunca passam de 1% da fórmula
  var TETO1 = ['phenoxyethanol', 'chlorphenesin', 'methylparaben', 'propylparaben', 'ethylparaben', 'benzyl-alcohol', 'dehydroacetic-acid', 'potassium-sorbate', 'sodium-benzoate', 'bht', 'disodium-edta', 'tetrasodium-edta', 'xanthan-gum', 'carbomer', 'parfum', 'ethylhexylglycerin', 'sodium-hyaluronate', 'tocopherol', 'sodium-hydroxide', 'citric-acid'];
  var ACIDOS = { 'glycolic-acid': 1, 'lactic-acid': 1, 'mandelic-acid': 1, 'salicylic-acid': 1, 'ascorbic-acid': 1, 'azelaic-acid': 1, 'gluconolactone': 1, 'lactobionic-acid': 1 }, BASES = { 'sodium-hydroxide': 1, 'potassium-hydroxide': 1 };
  // tipos de produto que ficam na pele; os que saem com água (limpeza), cabelo, maquiagem e desodorante não recebem nota
  var SEM_NOTA = ['Limpeza', 'Cabelo', 'Maquiagem', 'Desodorante'];
  // como a porcentagem aparece no nome do produto ("Niacinamide 10% + Zinc 1%", "10% Azelaic Acid")
  var NO_NOME = {
    'niacinamide': 'niacinamide|niacinamida|vitamin b3|vitamina b3', 'tranexamic-acid': 'tranexamic(?: acid)?|tranex[aâ]mico|txa', 'alpha-arbutin': 'alpha[- ]?arbutin|alfa[- ]?arbutin',
    'arbutin': 'arbutin', 'azelaic-acid': 'azelaic(?: acid)?|azelaico', 'kojic-acid': 'kojic(?: acid)?|k[oó]jico', 'urea': 'urea|ureia|ur[eé]e', 'glycerin': 'glycerin|glicerina',
    'squalane': 'squalane|esqualano', 'panthenol': 'panthenol|pantenol|b5', 'petrolatum': 'petrolatum|petroleum jelly|vaselina',
  };
  // na vitamina C o nome costuma dizer só "Vitamin C 15%", qualquer que seja a forma: vale para a primeira forma da lista
  var NO_NOME_FAMILIA = { 'vitamina-c': '(?:pure\\s+)?(?:vitamin c|vitamina c|l-?ascorbic(?: acid)?|ascorbic(?: acid)?)' };
  var CATEGORIAS = [
    { id: 'hidratar', nome: 'Hidratar', pilares: [
      { id: 'umectar', nome: 'Puxa água para a pele', curto: 'Puxa água', familias: ['umectantes'] },
      { id: 'selar', nome: 'Segura a água na pele', curto: 'Segura a água', familias: ['oclusivos-emolientes'] },
      { id: 'reparar', nome: 'Repõe a barreira da pele', curto: 'Repõe a barreira', familias: ['ceramidas'] }] },
    { id: 'manchas', nome: 'Manchas', pilares: [
      { id: 'vitc', nome: 'Vitamina C', curto: 'Vitamina C', familias: ['vitamina-c'] },
      { id: 'clarear', nome: 'Outros clareadores', curto: 'Clareadores', familias: ['clareadores'] }] },
  ];

  function notaDe(f, pesos) { var m = 0; ['evidencia', 'entrega', 'estabilidade', 'tolerancia'].forEach(function (c) { m += f[c] * pesos[c]; }); return Math.round((m - 1) / 4 * 100) / 10; }

  // chance de o ingrediente estar na dose que funciona: k = posição (1 = primeiro), linha = posição da linha do 1% (−1 se não há)
  // dose = menor concentração (%) com benefício em estudo; null = não se sabe (conta pela metade)
  function fatorDose(k, linha, dose, declarada) {
    var acima = linha < 0 ? k <= 13 : k < linha;
    if (dose == null) return acima ? .5 : .3;
    if (declarada) return Math.min(1, declarada / dose);
    // abaixo da linha do 1% só tem chance quem funciona com pouco, e mais chance quanto menos precisa
    if (!acima) return dose <= .2 ? .6 : dose <= .5 ? .45 : dose <= 1 ? .3 : 0;
    if (dose <= 1) return 1;
    var teto = 100 / k;
    return teto > dose ? Math.max(0, (Math.log(teto) - Math.log(dose)) / Math.log(teto)) : 0;
  }
  function declaradaNoNome(nome, slug, familia) {
    var t = NO_NOME[slug] || NO_NOME_FAMILIA[familia]; if (!t) return null;
    var m = new RegExp('(\\d+(?:[.,]\\d+)?)\\s*%\\s*(?:' + t + ')\\b|\\b(?:' + t + ')[a-z\\s]{0,10}?(\\d+(?:[.,]\\d+)?)\\s*%', 'i').exec(nome);
    if (!m && familia === 'vitamina-c') { m = /\bc\s?(10|15|20)\b/i.exec(nome); return m ? parseFloat(m[1]) : null; }
    return m ? parseFloat((m[1] || m[2]).replace(',', '.')) : null;
  }

  // familias: [{ id, formas: [{ slugs: [...], nota, dose }] }]  (id = nome do arquivo sem .json)
  function cria(familias) {
    var porSlug = {}, teto = {}; TETO1.forEach(function (s) { teto[s] = 1; });
    familias.forEach(function (F, fi) { F.formas.forEach(function (f, k) { (f.slugs || []).forEach(function (s) { porSlug[s] = [fi, k]; }); }); });
    var pilarDe = {}; CATEGORIAS.forEach(function (C) { C.pilares.forEach(function (P) { P.familias.forEach(function (id) { pilarDe[id] = [C.id, P.id]; }); }); });

    // slugs: lista do rótulo em ordem; conc: { slug: % declarada }; devolve null se o tipo não recebe nota
    function avalia(slugs, conc, nome, tipo) {
      if (tipo && SEM_NOTA.indexOf(tipo) >= 0) return null;
      // a soda só marca a linha se não veio depois de um ácido: em fórmula ácida ela entra em quantidade, para neutralizar
      var linha = -1, acido = false;
      for (var i = 0; i < slugs.length; i++) { if (ACIDOS[slugs[i]]) acido = true; if (teto[slugs[i]] && !(acido && BASES[slugs[i]])) { linha = i + 1; break; } }
      var pil = {}, usouNome = {};
      slugs.forEach(function (s, i) {
        var r = porSlug[s]; if (!r) return; var F = familias[r[0]], f = F.formas[r[1]], cp = pilarDe[F.id]; if (!cp) return;
        var decl = (conc && conc[s]) || null;
        if (!decl && !usouNome[F.id]) { decl = declaradaNoNome(nome || '', s, F.id); if (decl) usouNome[F.id] = 1; }
        var ch = cp[0] + '/' + cp[1], ev = f.e != null ? f.e : f.evidencia, semProva = ev === 1;   // sem nenhum dado positivo em pessoas: aparece, mas não soma
        var fd = semProva ? 0 : fatorDose(i + 1, linha, f.dose == null ? null : f.dose, decl);
        (pil[ch] || (pil[ch] = { resto: 1, det: [] })).resto *= 1 - f.nota / 10 * fd;
        pil[ch].det.push({ fam: r[0], forma: r[1], slug: s, pos: i + 1, fator: Math.round(fd * 100), declarada: decl || 0, semProva: semProva });
      });
      var saida = {};
      CATEGORIAS.forEach(function (C) {
        var ps = {}, tem = false;
        C.pilares.forEach(function (P) { var x = pil[C.id + '/' + P.id]; ps[P.id] = x ? { nota: Math.round(100 * (1 - x.resto)) / 10, det: x.det } : { nota: 0, det: [] }; if (x) tem = true; });
        saida[C.id] = { nota: tem ? combina(C.id, ps) : null, pilares: ps };
      });
      return saida;
    }
    return { avalia: avalia };
  }

  // Junta os pilares de uma categoria.
  // Manchas: os dois pilares fazem o mesmo trabalho por caminhos diferentes, então somam com retorno decrescente.
  // Hidratar: puxar água e segurar a água são trabalhos diferentes e um não substitui o outro, então a base é a média
  // dos dois; repor a barreira entra como acréscimo sobre o que falta para 10.
  function combina(cat, ps) {
    var r1 = function (v) { return Math.round(v * 10) / 10; };
    if (cat === 'manchas') return r1(10 * (1 - (1 - ps.vitc.nota / 10) * (1 - ps.clarear.nota / 10)));
    var base = (ps.umectar.nota + ps.selar.nota) / 2;
    return r1(base + (10 - base) * ps.reparar.nota / 10 * .5);
  }

  var api = { cria: cria, notaDe: notaDe, fatorDose: fatorDose, declaradaNoNome: declaradaNoNome, CATEGORIAS: CATEGORIAS, SEM_NOTA: SEM_NOTA, TETO1: TETO1 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.NotaFormula = api;
})(typeof window !== 'undefined' ? window : this);
