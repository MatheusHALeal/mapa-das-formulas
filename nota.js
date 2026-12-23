// Nota da fórmula por categoria, a partir das notas dos ingredientes. Um arquivo só, usado pelo analise.js (Node) e pela
// página (navegador), para a conta ser a mesma nos dois lugares.
//
// Como funciona:
// 1. Cada ingrediente com nota entra com a nota dele (0 a 10) vezes a chance de estar na dose que funciona (fatorDose).
//    A dose sai da porcentagem declarada no rótulo ou no nome; sem ela, da posição na lista e da "linha do 1%"
//    (o primeiro conservante ou espessante com teto conhecido: quem vem depois dele quase sempre tem menos de 1%).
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
    'salicylic-acid': 'salicylic(?: acid)?|salic[ií]lico|bha', 'glycolic-acid': 'glycolic(?: acid)?|glic[oó]lico', 'lactic-acid': 'lactic(?: acid)?|l[aá]ctico', 'mandelic-acid': 'mandelic(?: acid)?|mand[eé]lico',
    'gluconolactone': 'gluconolactone|gluconolactona|pha', 'retinol': 'retinol', 'retinal': 'retinal(?:dehyde)?|retinalde[ií]do', 'bakuchiol': 'bakuchiol', 'benzoyl-peroxide': 'benzoyl peroxide|per[oó]xido de benzo[ií]la',
    'hydroxypropyl-tetrahydropyrantriol': 'pro-?xylane', 'ubiquinone': 'coq10|q10|coenzyme q10',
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
    { id: 'acne', nome: 'Acne', pilares: [
      { id: 'desentupir', nome: 'Desentope o poro', curto: 'Desentope o poro', familias: ['acne-desentupir'] },
      { id: 'acalmar', nome: 'Reduz bactéria, óleo e inflamação', curto: 'Bactéria e inflamação', familias: ['acne-acalmar'] }] },
    { id: 'antissinais', nome: 'Antissinais', pilares: [
      { id: 'retinoides', nome: 'Retinoides', curto: 'Retinoides', familias: ['retinoides'] },
      { id: 'vitc', nome: 'Vitamina C', curto: 'Vitamina C', familias: ['vitamina-c'] },
      { id: 'peptideos', nome: 'Peptídeos e proteínas', curto: 'Peptídeos', familias: ['peptideos'] },
      { id: 'outros', nome: 'Outros ativos', curto: 'Outros ativos', familias: ['antissinais-outros'] }] },
  ];

  // Nota do ingrediente (0 a 10): só eficácia, isto é, prova em pessoas e chegada à pele, com os pesos da régua (prova pesa o dobro).
  // Estabilidade e tolerância não entram na nota: são cuidados, mostrados ao lado (régua, versão 3).
  function notaDe(f, pesos) { var m = (f.evidencia * pesos.evidencia + f.entrega * pesos.entrega) / (pesos.evidencia + pesos.entrega); return Math.round((m - 1) / 4 * 100) / 10; }
  // nota antiga, com os quatro critérios (régua versão 2); fica para comparação
  function notaGeral(f, pesos) { var m = 0; ['evidencia', 'entrega', 'estabilidade', 'tolerancia'].forEach(function (c) { m += f[c] * pesos[c]; }); return Math.round((m - 1) / 4 * 100) / 10; }

  // Chance de o ingrediente estar na dose que funciona. k = posição (1 = primeiro), linha = posição da linha do 1% (−1 se não há),
  // dose = menor concentração (%) com benefício em estudo; null = não se sabe (conta pela metade).
  // A estimativa foi ajustada com 488 concentrações declaradas no rótulo ou no nome do produto (explora_dose.js), sem contar
  // filtros solares e ativos de remédio de balcão americano, que vêm no topo da lista fora de ordem. Nesses rótulos, quem vem
  // em 2º lugar tem 10% na mediana, em 3º tem 5%, em 5º tem 2% e do 8º em diante cerca de 1%. Quem vem acima da linha do 1%
  // tem mediana a × k^(−b); quem vem abaixo tem mediana de 0,18%. A chance é a de uma curva log-normal em torno da mediana.
  // Testado em marcas que não entraram no ajuste, o erro (Brier) caiu de 0,13 para 0,10 em relação à conta anterior.
  // Abaixo de 0,01% o rótulo não diz nada: um peptídeo estudado em partes por milhão pode estar na dose ou em traço, e a
  // posição não separa os dois casos. Aí vale o mesmo que para dose desconhecida.
  var DOSE = { a: 28, b: 1.45, s: .65, baixo: .18, sBaixo: 1.2, minimo: .01 };
  function Phi(z) { var t = 1 / (1 + .2316419 * Math.abs(z)), d = .3989423 * Math.exp(-z * z / 2), p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; }
  function fatorDose(k, linha, dose, declarada) {
    var acima = linha < 0 ? k <= 13 : k < linha;
    if (dose != null && declarada) return Math.min(1, declarada / dose);
    if (dose == null || dose < DOSE.minimo) return acima ? .5 : .3;
    var med = acima ? Math.min(100 / k, DOSE.a * Math.pow(k, -DOSE.b)) : DOSE.baixo;
    return Phi((Math.log(med) - Math.log(dose)) / (acima ? DOSE.s : DOSE.sBaixo));
  }
  function declaradaNoNome(nome, slug, familia) {
    var t = NO_NOME[slug] || NO_NOME_FAMILIA[familia]; if (!t) return null;
    var m = new RegExp('(\\d+(?:[.,]\\d+)?)\\s*%\\s*(?:' + t + ')\\b|\\b(?:' + t + ')[a-z\\s]{0,16}?(\\d+(?:[.,]\\d+)?)\\s*%', 'i').exec(nome);
    if (!m && familia === 'vitamina-c') { m = /\bc\s?(10|15|20)\b/i.exec(nome); return m ? parseFloat(m[1]) : null; }
    return m ? parseFloat((m[1] || m[2]).replace(',', '.')) : null;
  }

  // familias: [{ id, formas: [{ slugs: [...], nota, dose }] }]  (id = nome do arquivo sem .json)
  // Um mesmo ingrediente pode ter nota em mais de uma família (a niacinamida em manchas, acne e antissinais), e uma
  // família pode servir a mais de uma categoria (a vitamina C em manchas e em antissinais).
  function cria(familias) {
    var porSlug = {}, teto = {}; TETO1.forEach(function (s) { teto[s] = 1; });
    familias.forEach(function (F, fi) { F.formas.forEach(function (f, k) { (f.slugs || []).forEach(function (s) { (porSlug[s] || (porSlug[s] = [])).push([fi, k]); }); }); });
    // uma categoria só entra se todas as famílias dos seus grupos têm notas: sem isso a nota sairia pela metade
    var tem = {}; familias.forEach(function (F) { tem[F.id] = 1; });
    var ativas = CATEGORIAS.filter(function (C) { return C.pilares.every(function (P) { return P.familias.every(function (id) { return tem[id]; }); }); });
    var pilarDe = {}; ativas.forEach(function (C) { C.pilares.forEach(function (P) { P.familias.forEach(function (id) { (pilarDe[id] || (pilarDe[id] = [])).push(C.id + '/' + P.id); }); }); });

    // slugs: lista do rótulo em ordem; conc: { slug: % declarada }; devolve null se o tipo não recebe nota
    // semOrdem: a lista não está em ordem de quantidade (rótulo em ordem alfabética); aí só a porcentagem declarada diz a dose
    function avalia(slugs, conc, nome, tipo, semOrdem) {
      if (tipo && SEM_NOTA.indexOf(tipo) >= 0) return null;
      // a soda só marca a linha se não veio depois de um ácido: em fórmula ácida ela entra em quantidade, para neutralizar
      var linha = -1, acido = false;
      for (var i = 0; i < slugs.length; i++) { if (ACIDOS[slugs[i]]) acido = true; if (teto[slugs[i]] && !(acido && BASES[slugs[i]])) { linha = i + 1; break; } }
      var pil = {}, usouNome = {}, nForm = {};
      // "25% Vitamin C" no nome pode ser a soma de várias formas: só vale quando a lista tem uma única forma da família
      slugs.forEach(function (s) { (porSlug[s] || []).forEach(function (r) { var id = familias[r[0]].id; (nForm[id] || (nForm[id] = {}))[r[1]] = 1; }); });
      slugs.forEach(function (s, i) {
        (porSlug[s] || []).forEach(function (r) {
          var F = familias[r[0]], f = F.formas[r[1]], cps = pilarDe[F.id]; if (!cps) return;
          var decl = (conc && conc[s]) || null;
          if (!decl && (!usouNome[F.id] || usouNome[F.id] === s)) { decl = declaradaNoNome(nome || '', s, Object.keys(nForm[F.id]).length === 1 ? F.id : null); if (decl) usouNome[F.id] = s; }
          var ev = f.e != null ? f.e : f.evidencia, semProva = ev === 1;   // sem nenhum dado positivo em pessoas: aparece, mas não soma
          var fd = semProva ? 0 : semOrdem && !decl ? .3 : fatorDose(i + 1, linha, f.dose == null ? null : f.dose, decl);
          var d = { fam: r[0], forma: r[1], slug: s, pos: i + 1, fator: Math.round(fd * 100), fd: fd, declarada: decl || 0, semProva: semProva, nota: f.nota };
          cps.forEach(function (ch) {
            var P = pil[ch] || (pil[ch] = { por: {}, det: [] }), k = r[0] + '.' + r[1], a = P.por[k];
            // dois nomes de rótulo da mesma entrada (a dupla do Matrixyl 3000, dois extratos de alcaçuz) contam uma vez só: vale o de maior dose
            if (!a) { P.por[k] = d; P.det.push(d); } else if (d.fd > a.fd) { P.det[P.det.indexOf(a)] = d; P.por[k] = d; }
          });
        });
      });
      var saida = {};
      ativas.forEach(function (C) {
        var ps = {}, tem = false;
        C.pilares.forEach(function (P) {
          var x = pil[C.id + '/' + P.id]; if (!x) { ps[P.id] = { nota: 0, det: [] }; return; } tem = true;
          // quanto cada ingrediente soma: o que mais vale conta inteiro, e cada um dos seguintes soma só sobre o que falta para 10
          var det = x.det.slice().sort(function (a, b) { return b.nota * b.fd - a.nota * a.fd || a.pos - b.pos; }), resto = 1;
          det.forEach(function (d) { var v = d.nota / 10 * d.fd; d.soma = Math.round(resto * v * 100) / 10; resto *= 1 - v; });
          ps[P.id] = { nota: Math.round(100 * (1 - resto)) / 10, det: det };
        });
        saida[C.id] = { nota: tem ? combina(C, ps) : null, pilares: ps };
      });
      return saida;
    }
    return { avalia: avalia, categorias: ativas };
  }

  // Junta os pilares de uma categoria.
  // Hidratar: puxar água e segurar a água são trabalhos diferentes e um não substitui o outro, então a base é a média
  // dos dois; repor a barreira entra como acréscimo sobre o que falta para 10.
  // Nas outras categorias os pilares fazem o mesmo trabalho por caminhos diferentes, então somam com retorno decrescente:
  // cada pilar soma sobre o que falta para 10.
  function combina(C, ps) {
    var r1 = function (v) { return Math.round(v * 10) / 10; };
    if (C.id === 'hidratar') { var base = (ps.umectar.nota + ps.selar.nota) / 2; return r1(base + (10 - base) * ps.reparar.nota / 10 * .5); }
    var resto = 1; C.pilares.forEach(function (P) { resto *= 1 - ps[P.id].nota / 10; });
    return r1(10 * (1 - resto));
  }

  var api = { cria: cria, notaDe: notaDe, notaGeral: notaGeral, fatorDose: fatorDose, declaradaNoNome: declaradaNoNome, CATEGORIAS: CATEGORIAS, SEM_NOTA: SEM_NOTA, TETO1: TETO1 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.NotaFormula = api;
})(typeof window !== 'undefined' ? window : this);
