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
  // MARCOS DE DOSE: ingredientes que dizem algo sobre a quantidade dos vizinhos na lista (explora_marcos.js e
  // explora_marcos_valida.js). A lista vem em ordem decrescente até 1%; abaixo de 1% a ordem é livre. Três tipos de marco:
  // 1. Marcos do 1%: ingredientes que, por lei ou por função, quase nunca passam de 1%. Quem vem depois do primeiro deles
  //    tem menos de 1%. Nos rótulos com porcentagem declarada, 2 de 129 ingredientes abaixo dessa linha passavam de 1%.
  //    Saíram da lista antiga o hialuronato, a soda e o ácido cítrico: depois deles 16% a 30% dos declarados passam de 1%.
  var MARCO1 = ['phenoxyethanol', 'chlorphenesin', 'methylparaben', 'propylparaben', 'ethylparaben', 'butylparaben', 'benzyl-alcohol', 'dehydroacetic-acid', 'sodium-dehydroacetate', 'potassium-sorbate', 'sorbic-acid', 'sodium-benzoate', 'benzoic-acid', 'caprylhydroxamic-acid', 'o-cymen-5-ol', 'bht',
    'disodium-edta', 'tetrasodium-edta', 'trisodium-ethylenediamine-disuccinate', 'sodium-phytate', 'tetrasodium-glutamate-diacetate', 'xanthan-gum', 'carbomer', 'acrylates-c10-30-alkyl-acrylate-crosspolymer', 'parfum', 'fragrance', 'ethylhexylglycerin', 'caprylyl-glycol',
    'tocopherol', 'tocopheryl-acetate', 'allantoin', 'tromethamine', 'hydrogenated-lecithin', 'bisabolol', 'stearic-acid', 'polysorbate-20', 'adenosine', 'dipotassium-glycyrrhizate', 'limonene', 'linalool',
    // Do levantamento de uso do CIR (fontes/tetos-cir.json): o máximo informado pela indústria em produto que fica na pele é de 0,5%
    // ou menos, e a ordem das listas confirma (explora_ordem_marcos.js: depois deles sobram de 4% a 17% dos ingredientes de base,
    // como nos marcos acima; em quem não é marco, 25% ou mais). Tetos do CIR acima de 1% ficaram de fora: são levantamento, não
    // limite (pantenol: 6% no CIR, 10% em rótulos), e nos extratos o rótulo conta a solução inteira.
    'ceramide-np', 'ceramide-ap', 'ceramide-ns', 'ceramide-1', 'cholesterol', 'hyaluronic-acid', 'hydrolyzed-hyaluronic-acid', 'hydrolyzed-sodium-hyaluronate',
    'sodium-acetylated-hyaluronate', 'sodium-hyaluronate-crosspolymer', 'capryloyl-salicylic-acid', 'ubiquinone', 'beta-glucan', 'dextran'];
  var MARCO1_RX = /peptide-\d|oligopeptide|polypeptide|^ci-\d/;   // peptídeos entram em partes por milhão; corantes, em frações de 1%
  var m1 = {}; MARCO1.forEach(function (s) { m1[s] = 1; });
  function eMarco1(s) { return !!m1[s] || MARCO1_RX.test(s); }
  // 2. Tetos legais: o máximo permitido para o próprio ingrediente (o maior entre União Europeia e Estados Unidos).
  //    Quem vem depois dele na lista não passa disso.
  var TETO_LEGAL = { 'salicylic-acid': 2, 'butyl-methoxydibenzoylmethane': 5, 'ethylhexyl-salicylate': 5, 'octocrylene': 10, 'homosalate': 15, 'ethylhexyl-methoxycinnamate': 10, 'benzophenone-3': 6, 'titanium-dioxide': 25, 'zinc-oxide': 25,
    'bis-ethylhexyloxyphenol-methoxyphenyl-triazine': 10, 'methylene-bis-benzotriazolyl-tetramethylbutylphenol': 10, 'diethylamino-hydroxybenzoyl-hexyl-benzoate': 10, 'ethylhexyl-triazone': 5, 'phenylbenzimidazole-sulfonic-acid': 8, 'diethylhexyl-butamido-triazone': 10,
    'drometrizole-trisiloxane': 15, 'terephthalylidene-dicamphor-sulfonic-acid': 10, 'tris-biphenyl-triazine': 10, 'polysilicone-15': 10 };
  // 3. Vizinhos com porcentagem declarada (no rótulo ou no nome): quem vem depois não passa dela, quem vem antes não fica abaixo.
  //    É o marco que mais ajuda. Testado em marcas fora do ajuste, o erro da estimativa (Brier) caiu de 0,087 para 0,067 com
  //    os três marcos juntos. "Tetos típicos" tirados dos dados (depois da glicerina, até 5%) pioraram a previsão e ficaram de fora.
  // Um marco só vale se a lista estiver em ordem ali. Muitas marcas põem o ingrediente-estrela na frente (Q10 ou ácido hialurônico
  // antes da água): marco antes da água, ou seguido de vários ingredientes de base, está fora de ordem e é pulado.
  var DE_BASE = {}; ['glycerin', 'butylene-glycol', 'propanediol', 'dipropylene-glycol', 'dimethicone', 'cyclopentasiloxane', 'caprylic-capric-triglyceride', 'cetearyl-alcohol', 'glyceryl-stearate', 'butyrospermum-parkii-butter', 'squalane', 'paraffinum-liquidum',
    'c12-15-alkyl-benzoate', 'dicaprylyl-carbonate', 'cetyl-ethylhexanoate', 'niacinamide', 'alcohol-denat', 'isononyl-isononanoate', 'petrolatum', 'octyldodecanol', 'diisopropyl-sebacate'].forEach(function (s) { DE_BASE[s] = 1; });
  var BASE_MAX = 5;
  function foraDeOrdem(slugs, i, agua) { if (i < agua) return true; for (var n = 0, j = i + 1; j < slugs.length; j++) if (DE_BASE[slugs[j]] && ++n >= BASE_MAX) return true; return false; }
  // dec: { slug: % declarada }. Devolve, por posição, o teto e o piso que os marcos impõem, e a linha do 1%.
  function marcos(slugs, dec) {
    var n = slugs.length, agua = slugs.indexOf('water'), ini = -1, i, v, s;
    var cabe = function (i, v) { return i === 0 || v <= 100 / (i + 1) * 1.05; };
    // rótulo de remédio de balcão americano: os ativos vêm num bloco antes da água, fora de ordem. Marcos desse bloco não valem.
    if (agua > 0) for (i = 0; i < agua; i++) if (dec[slugs[i]] && dec[slugs[i]] < 30) ini = agua - 1;
    var linha = -1, linhaPor = null;
    for (i = ini + 1; i < n; i++) { v = dec[slugs[i]]; if ((eMarco1(slugs[i]) && !foraDeOrdem(slugs, i, agua)) || (v && v <= 1 && cabe(i, v))) { linha = i + 1; linhaPor = slugs[i]; break; } }
    var U = [], UP = [], L = [], LP = [], u = null, up = null, l = null, lp = null, t;
    for (i = 0; i < n; i++) { U[i] = u; UP[i] = up; if (i <= ini) continue; s = slugs[i]; v = dec[s]; t = v && cabe(i, v) ? Math.max(1, v) : TETO_LEGAL[s] || null; if (t != null && (u == null || t < u)) { u = t; up = s; } }
    for (i = n - 1; i >= 0; i--) { L[i] = l; LP[i] = lp; if (i <= ini) continue; v = dec[slugs[i]]; if (v && v >= 1 && cabe(i, v) && (linha < 0 || i + 1 < linha) && (l == null || v > l)) { l = v; lp = slugs[i]; } }   // declarado depois da linha do 1% está fora de ordem (bloco de ativos no fim): não serve de piso
    for (i = 0; i < n; i++) if (U[i] != null && L[i] != null && L[i] > U[i]) { U[i] = L[i] = null; }   // marcos que se contradizem: a lista está fora de ordem
    return { linha: linha, linhaPor: linhaPor, teto: U, tetoPor: UP, piso: L, pisoPor: LP, ini: ini };
  }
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
  // Em manchas e acne, um caminho só, por mais forte que seja, chega no máximo a esta fração da nota (0,7 = nota 7). Para passar
  // disso a fórmula precisa agir por mais de um caminho. Vem do que diretriz e ensaios mostram (notas/mecanismos.json, campo
  // combinacao): em acne, a diretriz americana de 2024 recomenda combinar mecanismos, e nos ensaios o ativo sozinho rende de
  // 55% a 78% do que rende a combinação; em melasma, cerca de 63%. Em antissinais não achamos ensaio em pessoas que compare
  // a combinação com cada componente; o teto lá vem da força da prova. Ficam sem teto (campo teto do pilar) os dois caminhos dos
  // ingredientes com recomendação grau A na revisão sistemática de cosméticos antissinais de 2024 (PMID 38758222): retinol e vitamina
  // C. Os outros param em 7 sozinhos. A metanálise em rede de 2025 (PMC12289910) só achou efeito em rugas finas para retinoides.
  var TETO_CAMINHO = .7;
  var CATEGORIAS = [
    { id: 'hidratar', nome: 'Hidratar', pilares: [
      { id: 'umectar', nome: 'Puxa água para a pele', curto: 'Puxa água', familias: ['umectantes'] },
      { id: 'selar', nome: 'Segura a água na pele', curto: 'Segura a água', familias: ['oclusivos-emolientes'] },
      { id: 'reparar', nome: 'Repõe a barreira da pele', curto: 'Repõe a barreira', familias: ['ceramidas'] }] },
    // Manchas, acne e antissinais: os pilares são CAMINHOS (mecanismos de ação). Cada ingrediente entra no caminho principal
    // dele naquela categoria (campo mec da forma, consenso de duas fichas às cegas em notas/mecanismos.json).
    // Só entram os caminhos que têm ingrediente com nota: "desfazer a oxidação" (manchas) e "reduzir o óleo" (acne) estavam na ficha,
    // mas nenhum ingrediente ficou com eles como caminho principal no consenso.
    { id: 'manchas', nome: 'Manchas', caminhos: true, teto: TETO_CAMINHO, familias: ['vitamina-c', 'clareadores', 'manchas-renovar'], pilares: [
      { id: 'fabrica', nome: 'Freia a fabricação do pigmento', curto: 'frear a fabricação do pigmento' },
      { id: 'entrega', nome: 'Barra a entrega do pigmento à superfície', curto: 'barrar a entrega do pigmento' },
      { id: 'sinal', nome: 'Corta o sinal que manda fabricar pigmento', curto: 'cortar o sinal de inflamação' },
      { id: 'renova', nome: 'Renova a superfície da pele', curto: 'renovar a superfície' }] },
    { id: 'acne', nome: 'Acne', caminhos: true, teto: TETO_CAMINHO, familias: ['acne-desentupir', 'acne-acalmar'], pilares: [
      { id: 'poro', nome: 'Desentope o poro', curto: 'desentupir o poro' },
      { id: 'bacteria', nome: 'Reduz a bactéria da acne', curto: 'reduzir a bactéria' },
      { id: 'inflamacao', nome: 'Reduz a inflamação', curto: 'reduzir a inflamação' }] },
    { id: 'antissinais', nome: 'Antissinais', caminhos: true, teto: TETO_CAMINHO, familias: ['retinoides', 'vitamina-c', 'peptideos', 'antissinais-outros'], pilares: [
      { id: 'retinoide', nome: 'Retinoide: renova e estimula colágeno', curto: 'retinoide', teto: 1 },
      { id: 'colageno', nome: 'Sinaliza a fabricação de colágeno', curto: 'sinalizar colágeno' },
      { id: 'antioxidante', nome: 'Protege da oxidação', curto: 'antioxidante', teto: 1 },
      { id: 'renova', nome: 'Renova a superfície da pele', curto: 'renovar a superfície' },
      { id: 'musculo', nome: 'Relaxa a linha de expressão', curto: 'relaxar a linha de expressão' },
      { id: 'agua', nome: 'Hidrata e preenche', curto: 'hidratar e preencher' },
      { id: 'barreira', nome: 'Fortalece a barreira e a célula', curto: 'fortalecer a barreira' }] },
    // Acalmar e barreira: vermelhidão, ardor, coceira e barreira ferida. Só hidratar não conta aqui (já tem nota). O teto por caminho
    // apoia-se na revisão Cochrane de 2017 em eczema (PMID 28166390): tratamento ativo com hidratante venceu o ativo sozinho.
    { id: 'acalmar', nome: 'Acalmar e barreira', caminhos: true, teto: TETO_CAMINHO, familias: ['calmantes', 'barreira'], pilares: [
      { id: 'inflamacao', nome: 'Reduz a inflamação e a vermelhidão', curto: 'reduzir a inflamação' },
      { id: 'nervo', nome: 'Diminui o sinal de ardor e coceira', curto: 'diminuir o ardor e a coceira' },
      { id: 'barreira', nome: 'Refaz a barreira da pele', curto: 'refazer a barreira' }] },
    // Textura: aspereza, superfície irregular e poro aparente. Rugas, manchas e lesões de acne não contam (têm nota própria). Não
    // achamos ensaio que compare esfoliante e retinoide juntos contra cada um sozinho; o teto vem da força da prova, como em
    // antissinais. Regra fixada antes das fichas: só conta inteiro o caminho que tem ingrediente com evidência 4 ou 5 no consenso
    // (deu soltar células mortas, pelo ácido lático, e alisar sem esfoliar, pela niacinamida e pela vitamina C).
    { id: 'textura', nome: 'Textura', caminhos: true, teto: TETO_CAMINHO, familias: ['textura'], pilares: [
      { id: 'esfolia', nome: 'Solta as células mortas da superfície', curto: 'soltar as células mortas', teto: 1 },
      { id: 'retinoide', nome: 'Retinoide: acelera a renovação', curto: 'acelerar a renovação com retinoide' },
      { id: 'poro', nome: 'Reduz o que deixa o poro aparente', curto: 'reduzir o que deixa o poro aparente' },
      { id: 'estrutura', nome: 'Alisa sem esfoliar', curto: 'alisar sem esfoliar', teto: 1 }] },
  ];

  // Nota do ingrediente (0 a 10): só eficácia, isto é, prova em pessoas e chegada à pele, com os pesos da régua (prova pesa o dobro).
  // Estabilidade e tolerância não entram na nota: são cuidados, mostrados ao lado (régua, versão 3).
  function notaDe(f, pesos) { var m = (f.evidencia * pesos.evidencia + f.entrega * pesos.entrega) / (pesos.evidencia + pesos.entrega); return Math.round((m - 1) / 4 * 100) / 10; }
  // nota antiga, com os quatro critérios (régua versão 2); fica para comparação
  function notaGeral(f, pesos) { var m = 0; ['evidencia', 'entrega', 'estabilidade', 'tolerancia'].forEach(function (c) { m += f[c] * pesos[c]; }); return Math.round((m - 1) / 4 * 100) / 10; }

  // Chance de o ingrediente estar na dose que funciona. k = posição (1 = primeiro), linha = posição da linha do 1% (−1 se não há),
  // dose = menor concentração (%) com benefício em estudo; null = não se sabe (conta pela metade); teto e piso vêm dos marcos.
  // Acima da linha do 1%, a concentração segue uma curva log-normal com mediana a × k^(−b), cortada entre o piso e o teto.
  // Abaixo da linha, a mediana é de 0,18%. Os números foram ajustados com 558 concentrações declaradas no rótulo ou no nome
  // (explora_marcos_valida.js): quem vem em 2º lugar tem cerca de 11% na mediana, em 3º 7%, em 5º 4% e em 10º menos de 2%.
  // Abaixo de 0,01% o rótulo não diz nada: um peptídeo estudado em partes por milhão pode estar na dose ou em traço, e a
  // posição não separa os dois casos. Aí vale o mesmo que para dose desconhecida.
  var DOSE = { a: 24, b: 1.15, s: .65, baixo: .18, sBaixo: 1.2, minimo: .01 };
  function Phi(z) { var t = 1 / (1 + .2316419 * Math.abs(z)), d = .3989423 * Math.exp(-z * z / 2), p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; }
  function fatorDose(k, linha, dose, declarada, teto, piso) {
    var acima = linha < 0 ? k <= 13 : k < linha;
    if (dose != null && declarada) return Math.min(1, declarada / dose);
    if (dose == null || dose < DOSE.minimo) return acima ? .5 : .3;
    if (!acima) return Phi((Math.log(DOSE.baixo) - Math.log(dose)) / DOSE.sBaixo);
    var med = Math.min(100 / k, DOSE.a * Math.pow(k, -DOSE.b)), cdf = function (x) { return Phi((Math.log(x) - Math.log(med)) / DOSE.s); };
    var tt = Math.min(teto || 1e9, 100 / k), FU = cdf(tt), FL = piso ? cdf(piso) : 0;
    if (piso && dose <= piso) return 1; if (dose >= tt) return 0;
    var den = FU - FL; if (den < 1e-4) return 0;
    return Math.max(0, Math.min(1, (FU - cdf(dose)) / den));
  }
  // Faixa provável da concentração (%) na posição k: os pontos de 10%, 50% e 90% da mesma curva que o fatorDose usa.
  function PhiInv(p) { var a = -8, b = 8, i, m; for (i = 0; i < 50; i++) { m = (a + b) / 2; if (Phi(m) < p) a = m; else b = m; } return (a + b) / 2; }
  function faixa(k, linha, teto, piso) {
    var acima = linha < 0 ? k <= 13 : k < linha, q;
    if (!acima) { q = function (f) { return Math.exp(Math.log(DOSE.baixo) + DOSE.sBaixo * PhiInv(f)); }; return { lo: q(.1), md: q(.5), hi: Math.min(1, q(.9)), acima: false }; }
    var med = Math.min(100 / k, DOSE.a * Math.pow(k, -DOSE.b)), cdf = function (x) { return Phi((Math.log(x) - Math.log(med)) / DOSE.s); };
    var tt = Math.min(teto || 1e9, 100 / k), pi = piso && piso < tt ? piso : 0, FU = cdf(tt), FL = pi ? cdf(pi) : 0, den = Math.max(1e-6, FU - FL);
    q = function (f) { return Math.exp(Math.log(med) + DOSE.s * PhiInv(Math.min(.9999, Math.max(.0001, FL + f * den)))); };
    return { lo: q(.1), md: q(.5), hi: q(.9), acima: true };
  }
  // Bandas desenhadas na lista do produto: 0 = provavelmente mais de 5%; 1 = entre 1% e 5%; 2 = menos de 1%; -1 = sem faixa
  // (bloco de ativos de remédio de balcão, que vem fora de ordem). Quem declara a porcentagem entra pela declarada.
  // Conferido nas 558 porcentagens declaradas (explora_bandas.js): 84% caem na banda da posição e 99% na banda ou na vizinha.
  // Com cortes em 10%, 3% e 1% o acerto cai para 71%, por isso são só três bandas.
  var BANDA_CORTE = 5;
  function bandas(slugs, dec, M) {
    var out = [], i, k, v, acima, md;
    for (i = 0; i < slugs.length; i++) { k = i + 1; v = dec[slugs[i]]; acima = M.linha < 0 ? k <= 13 : k < M.linha;
      if (i <= M.ini) out.push(-1);
      else if (v) out.push(v >= BANDA_CORTE ? 0 : v >= 1 ? 1 : 2);
      else if (!acima) out.push(2);
      else if (i === 0) out.push(0);
      else { md = faixa(k, M.linha, M.teto[i], M.piso[i]).md; if (M.linha > 0) md = Math.max(1, md); out.push(md >= BANDA_CORTE ? 0 : 1); } }
    return out;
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
    var porSlug = {};
    familias.forEach(function (F, fi) { F.formas.forEach(function (f, k) { (f.slugs || []).forEach(function (s) { (porSlug[s] || (porSlug[s] = [])).push([fi, k]); }); }); });
    // uma categoria só entra se todas as famílias dela têm notas: sem isso a nota sairia pela metade
    var tem = {}; familias.forEach(function (F) { tem[F.id] = 1; });
    var famsDe = function (C) { return C.familias || [].concat.apply([], C.pilares.map(function (P) { return P.familias; })); };
    var ativas = CATEGORIAS.filter(function (C) { return famsDe(C).every(function (id) { return tem[id]; }); });
    // pilares de uma forma: nas categorias por família (hidratar), o pilar da família; nas categorias por caminho, o caminho da forma
    var pilarFam = {}, catsCam = {};
    ativas.forEach(function (C) {
      if (C.caminhos) C.familias.forEach(function (id) { (catsCam[id] || (catsCam[id] = [])).push(C); });
      else C.pilares.forEach(function (P) { P.familias.forEach(function (id) { (pilarFam[id] || (pilarFam[id] = [])).push(C.id + '/' + P.id); }); }); });
    function chaves(F, f) {
      var l = (pilarFam[F.id] || []).slice();
      (catsCam[F.id] || []).forEach(function (C) { var m = f.mec && f.mec[C.id]; if (m && C.pilares.some(function (P) { return P.id === m; })) l.push(C.id + '/' + m); });
      return l;
    }

    // porcentagens declaradas: as do rótulo e as do nome do produto. "25% Vitamin C" no nome pode ser a soma de várias
    // formas, por isso o padrão da família só vale quando a lista tem uma única forma dela.
    function declara(slugs, conc, nome) {
      var nForm = {}, dec = {}, k;
      slugs.forEach(function (s) { (porSlug[s] || []).forEach(function (r) { var id = familias[r[0]].id; (nForm[id] || (nForm[id] = {}))[r[1]] = 1; }); });
      for (k in (conc || {})) if (conc[k] > 0) dec[k] = +conc[k];
      slugs.forEach(function (s) { if (dec[s]) return; var fam = null; (porSlug[s] || []).forEach(function (r) { var id = familias[r[0]].id; if (NO_NOME_FAMILIA[id] && Object.keys(nForm[id]).length === 1) fam = id; });
        var v = declaradaNoNome(nome || '', s, fam); if (v) dec[s] = v; });
      return dec;
    }
    // para a lista do produto: as declaradas, os marcos e a banda de cada posição
    function doses(slugs, conc, nome) { var dec = declara(slugs, conc, nome), M = marcos(slugs, dec); return { dec: dec, M: M, bandas: bandas(slugs, dec, M) }; }
    function avalia(slugs, conc, nome, tipo, semOrdem) {
      if (tipo && SEM_NOTA.indexOf(tipo) >= 0) return null;
      var pil = {}, dec = declara(slugs, conc, nome);
      var M = semOrdem ? { linha: -1, teto: [], piso: [], tetoPor: [], pisoPor: [] } : marcos(slugs, dec), linha = M.linha;
      slugs.forEach(function (s, i) {
        (porSlug[s] || []).forEach(function (r) {
          var F = familias[r[0]], f = F.formas[r[1]], cps = chaves(F, f); if (!cps.length) return;
          var decl = dec[s] || null;
          var ev = f.e != null ? f.e : f.evidencia, semProva = ev === 1;   // sem nenhum dado positivo em pessoas: aparece, mas não soma
          var fd = semProva ? 0 : semOrdem && !decl ? .3 : fatorDose(i + 1, linha, f.dose == null ? null : f.dose, decl, M.teto[i], M.piso[i]);
          var acima = linha < 0 ? i + 1 <= 13 : i + 1 < linha;
          var d = { fam: r[0], forma: r[1], slug: s, pos: i + 1, fator: Math.round(fd * 100), fd: fd, declarada: decl || 0, semProva: semProva, nota: f.nota,
            abaixo: !semOrdem && !acima ? (M.linhaPor || '') : '', teto: acima && M.teto[i] != null ? M.teto[i] : 0, tetoPor: acima && M.teto[i] != null ? M.tetoPor[i] : '', piso: acima && M.piso[i] != null ? M.piso[i] : 0, pisoPor: acima && M.piso[i] != null ? M.pisoPor[i] : '' };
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
        saida[C.id] = { nota: tem ? combina(C, ps) : null, pilares: ps, caminhos: C.caminhos ? C.pilares.filter(function (P) { return ps[P.id].nota >= 1; }).length : 0 };
      });
      return saida;
    }
    return { avalia: avalia, doses: doses, categorias: ativas };
  }

  // Junta os pilares de uma categoria.
  // Hidratar: puxar água e segurar a água são trabalhos diferentes e um não substitui o outro, então a base é a média
  // dos dois; repor a barreira entra como acréscimo sobre o que falta para 10.
  // Manchas, acne e antissinais: cada pilar é um caminho de ação. Dentro do caminho, os ingredientes somam com retorno
  // decrescente. Entre caminhos também, mas em manchas e acne cada caminho entra com o teto da categoria: um caminho sozinho,
  // por mais forte, não passa de 7; dois caminhos fortes chegam a 9,1; três, a 9,7.
  function combina(C, ps) {
    var r1 = function (v) { return Math.round(v * 10) / 10; };
    if (C.id === 'hidratar') { var base = (ps.umectar.nota + ps.selar.nota) / 2; return r1(base + (10 - base) * ps.reparar.nota / 10 * .5); }
    var resto = 1; C.pilares.forEach(function (P) { resto *= 1 - (P.teto || C.teto || 1) * ps[P.id].nota / 10; });
    return r1(10 * (1 - resto));
  }

  // ---- limpeza: suavidade do sistema de tensoativos (régua em notas/regua-limpeza.json, famílias em notas/tensoativos.json) ----
  // Cada família de tensoativo tem uma suavidade de 1 a 5, com âncoras fixas (SLS = 1, SLES = 3, água = 5). A nota do produto é a
  // média das famílias que estão acima da linha do 1%, pesada pela quantidade típica de cada posição da lista. Produto sem
  // tensoativo de espuma acima da linha (óleo, bálsamo, leite, água micelar) fica fora da escala.
  var FORA_MARCO = /^(lauric|myristic|palmitic|stearic|oleic|behenic|arachidic)-acid$|^polysorbate-\d+$/;
  var GRAXO = /^(lauric|myristic|palmitic|stearic)-acid$/, GRAXO_C = /^(lauric|myristic)-acid$/, BASE = /^(potassium|sodium)-hydroxide$/;
  var CARGA_MIN = 5;   // em pontos de porcentagem estimados pela posição
  function criaLimpeza(T) {
    var por = {}, iSabao = -1;
    T.formas.forEach(function (f, k) { f.slugs.forEach(function (s) { por[s] = k; }); if (f.sabao) iSabao = k; });
    var de10 = function (m) { return Math.round((m - 1) / 4 * 100) / 10; };
    function avalia(slugs, tipo) {
      if (tipo !== 'Limpeza') return null;
      // linha do 1% própria da limpeza: ácido graxo e polissorbato 20 são marcos em creme, mas em limpador entram em quantidade alta
      var linha = -1, j; for (j = 0; j < slugs.length; j++) if (eMarco1(slugs[j]) && !FORA_MARCO.test(slugs[j])) { linha = j + 1; break; }
      var acima = function (k) { return linha < 0 ? k <= 13 : k < linha; };   // k = posição, a partir de 1
      var peso = function (k) { return Math.min(100 / k, DOSE.a * Math.pow(k, -DOSE.b)); };
      var fam = {}, ordem = [], graxos = [], i, s, k, f;
      var poe = function (f, k, slug, feito) { if (!fam[f]) { fam[f] = { forma: f, pos: k, slug: slug, peso: 0, abaixo: !acima(k), feito: !!feito }; ordem.push(f); } if (acima(k)) fam[f].peso += peso(k); };
      for (i = 0; i < slugs.length; i++) { s = slugs[i]; k = i + 1; if (por[s] != null) poe(por[s], k, s); else if (GRAXO.test(s) && k <= 8 && acima(k)) graxos.push(i); }
      // sabão feito na própria fórmula: dois ou mais ácidos graxos entre os oito primeiros (um deles láurico ou mirístico) e soda ou potassa na lista
      if (iSabao >= 0 && graxos.length >= 2 && graxos.some(function (g) { return GRAXO_C.test(slugs[g]); }) && slugs.some(function (x) { return BASE.test(x); }))
        graxos.forEach(function (g) { poe(iSabao, g + 1, slugs[g], true); });
      var det = ordem.map(function (f) { return fam[f]; }), conta = det.filter(function (d) { return d.peso > 0; });
      var tot = conta.reduce(function (a, d) { return a + d.peso; }, 0);
      if (!tot) return { nota: null, det: det, semEspuma: true, linha: linha };
      // pouco tensoativo (menos do que um único tensoativo em 3º lugar costuma ter): limpador cremoso, em que a suavidade
      // depende mais do resto da fórmula. Fica fora da escala, com o tensoativo descrito.
      if (tot < CARGA_MIN) { conta.sort(function (a, b) { return b.peso - a.peso; }); return { nota: null, det: det, conta: conta, pouca: true, semEspuma: false, linha: linha }; }
      var m = 0, fraca = 0; conta.forEach(function (d) { f = T.formas[d.forma]; d.parte = d.peso / tot; d.nota = de10(f.suavidade); m += d.parte * f.suavidade; if (f.prova <= 2) fraca += d.parte; });
      conta.sort(function (a, b) { return b.parte - a.parte; });
      return { nota: de10(m), det: det, conta: conta, provisoria: fraca > .5, linha: linha, semEspuma: false };
    }
    return { avalia: avalia, de10: de10 };
  }

  var api = { faixa: faixa, bandas: bandas, criaLimpeza: criaLimpeza, cria: cria, notaDe: notaDe, notaGeral: notaGeral, fatorDose: fatorDose, declaradaNoNome: declaradaNoNome, marcos: marcos, eMarco1: eMarco1, CATEGORIAS: CATEGORIAS, TETO_CAMINHO: TETO_CAMINHO, SEM_NOTA: SEM_NOTA, TETO1: MARCO1, TETO_LEGAL: TETO_LEGAL, DOSE: DOSE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.NotaFormula = api;
})(typeof window !== 'undefined' ? window : this);
