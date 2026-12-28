// Nota da fórmula por categoria, a partir das notas dos ingredientes. Um arquivo só, usado pelo analise.js (Node) e pela
// página (navegador), para a conta ser a mesma nos dois lugares.
//
// Como funciona:
// 1. Cada ingrediente com nota entra com a nota dele (0 a 10) vezes a parte da dose estudada que ele deve ter (fatorDose).
//    A dose sai da porcentagem declarada, depois de conferida contra a lista (alegacoes); sem ela, da posição na lista e da "linha do 1%"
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
  // Retinoides (explora_retinol.js, 27/12/2026): em 40 rótulos de 19 marcas com a porcentagem, nenhum passa de 1% (mediana perto de
  // 0,2%), e a União Europeia limita retinol, acetato e palmitato a 0,3% no rosto (Regulamento 2024/996). Depois deles sobra de 0% a
  // 13% da base da lista, como nos outros marcos. A posição sozinha sugeria de 1% a 10%. Além de marco, o próprio retinoide fica
  // abaixo de 1% mesmo quando aparece no alto de uma lista fora de ordem (até o 3º lugar ele é a estrela na frente, e não serve de marco).
  var RETINOIDE = /^(retinol|retinal|hydroxypinacolone-retinoate|retinyl-(palmitate|acetate|propionate|linoleate|retinoate))$/;
  function linhaDe(s, k, linha) { return RETINOIDE.test(s) && (linha < 0 || linha > k) ? k : linha; }
  var m1 = {}; MARCO1.forEach(function (s) { m1[s] = 1; });
  function eMarco1(s) { return !!m1[s] || MARCO1_RX.test(s) || RETINOIDE.test(s); }
  // 2. Tetos legais: o máximo permitido para o próprio ingrediente (o maior entre União Europeia e Estados Unidos).
  //    Quem vem depois dele na lista não passa disso.
  var TETO_LEGAL = { 'salicylic-acid': 2, 'butyl-methoxydibenzoylmethane': 5, 'ethylhexyl-salicylate': 5, 'octocrylene': 10, 'homosalate': 15, 'ethylhexyl-methoxycinnamate': 10, 'benzophenone-3': 6, 'titanium-dioxide': 25, 'zinc-oxide': 25,
    'bis-ethylhexyloxyphenol-methoxyphenyl-triazine': 10, 'methylene-bis-benzotriazolyl-tetramethylbutylphenol': 10, 'diethylamino-hydroxybenzoyl-hexyl-benzoate': 10, 'ethylhexyl-triazone': 5, 'phenylbenzimidazole-sulfonic-acid': 8, 'diethylhexyl-butamido-triazone': 10,
    'drometrizole-trisiloxane': 15, 'terephthalylidene-dicamphor-sulfonic-acid': 10, 'tris-biphenyl-triazine': 10, 'polysilicone-15': 10 };
  // 3. Vizinhos com porcentagem declarada (no rótulo ou no nome): quem vem depois não passa dela, quem vem antes não fica abaixo.
  //    É o marco que mais ajuda. Testado em marcas fora do ajuste, o erro da estimativa (Brier) caiu de 0,079 para 0,065 com
  //    os três marcos juntos. "Tetos típicos" tirados dos dados (depois da glicerina, até 5%) pioraram a previsão e ficaram de fora.
  // Um marco só vale se a lista estiver em ordem ali. Muitas marcas põem o ingrediente-estrela na frente (Q10 ou ácido hialurônico
  // antes da água): marco antes da água, ou seguido de vários ingredientes de base, está fora de ordem e é pulado.
  var DE_BASE = {}; ['glycerin', 'butylene-glycol', 'propanediol', 'dipropylene-glycol', 'dimethicone', 'cyclopentasiloxane', 'caprylic-capric-triglyceride', 'cetearyl-alcohol', 'glyceryl-stearate', 'butyrospermum-parkii-butter', 'squalane', 'paraffinum-liquidum',
    'c12-15-alkyl-benzoate', 'dicaprylyl-carbonate', 'cetyl-ethylhexanoate', 'niacinamide', 'alcohol-denat', 'isononyl-isononanoate', 'petrolatum', 'octyldodecanol', 'diisopropyl-sebacate'].forEach(function (s) { DE_BASE[s] = 1; });
  var BASE_MAX = 5, AGUA_ALTA = 6;   // água depois do 6º lugar não é a base: é resto de extrato, e a lista antes dela está em ordem
  function foraDeOrdem(slugs, i, agua) { if (i < agua && agua < AGUA_ALTA) return true; for (var n = 0, j = i + 1; j < slugs.length; j++) if (DE_BASE[slugs[j]] && ++n >= BASE_MAX) return true; return false; }
  // Lista na ordem de preparo (explora_preparo.js, 27/12/2026). Algumas marcas escrevem os ingredientes na ordem em que entram no tanque:
  // água, quelante, espessante, e só depois os solventes, os óleos e os ativos. Aí a posição não diz quanto há de cada um. O sinal é
  // o quelante (EDTA, gliconato, fitato: décimos de 1%) até o 4º lugar, com solventes, óleos, tensoativos ou filtros depois dele.
  // O espessante no alto, sozinho, também acontece em sérum simples e em ordem: só serve de sinal no conjunto da marca.
  // Devolve 2 (quelante no alto), 1 (só espessante no alto, com base oleosa depois) ou 0.
  var QUELANTE = /^(disodium-edta|tetrasodium-edta|sodium-gluconate|sodium-phytate|trisodium-ethylenediamine-disuccinate|tetrasodium-glutamate-diacetate)$/;
  var ESPESSA = /^(xanthan-gum|carbomer|acrylates-c10-30-alkyl-acrylate-crosspolymer|polyacrylate-crosspolymer-6|sodium-polyacryloyldimethyl-taurate|hydroxyethylcellulose)$/;
  var OLEOSO = /^(caprylic-capric-triglyceride|cetearyl-alcohol|cetyl-alcohol|glyceryl-stearate|peg-100-stearate|steareth-2|steareth-21|butyrospermum-parkii-butter|squalane|paraffinum-liquidum|c12-15-alkyl-benzoate|dicaprylyl-carbonate|coco-caprylate-caprate|cetyl-ethylhexanoate|isononyl-isononanoate|petrolatum|octyldodecanol|diisopropyl-sebacate|sodium-laureth-sulfate|cocamidopropyl-betaine|decyl-glucoside|coco-glucoside|butyl-methoxydibenzoylmethane|ethylhexyl-salicylate|octocrylene|homosalate|bis-ethylhexyloxyphenol-methoxyphenyl-triazine|phenylbenzimidazole-sulfonic-acid|helianthus-annuus-seed-oil|cyclopentasiloxane|dimethicone)$/;
  var AGUADO = /^(glycerin|butylene-glycol|propanediol|dipropylene-glycol|pentylene-glycol|ethoxydiglycol|dimethyl-isosorbide|niacinamide|alcohol-denat|urea|glycolic-acid|lactic-acid)$/;
  // onde a posição deixa de valer numa lista de preparo: o primeiro quelante ou espessante até o 4º lugar, ou o primeiro marco do 1%
  function corteDoPreparo(slugs, linha) { for (var j = Math.max(1, slugs.indexOf('water') + 1); j < 4 && j < slugs.length; j++) if (QUELANTE.test(slugs[j]) || ESPESSA.test(slugs[j]) || m1[slugs[j]]) return linha < 0 ? j + 1 : Math.min(linha, j + 1); return linha; }
  function ordemDePreparo(slugs) {
    var w = slugs.indexOf('water'), k = -1, quel = false, j, ol = 0, ag = 0;
    if (slugs.length < 8 || w < 0 || w > 1) return 0;
    for (j = w + 1; j < 4; j++) { if (QUELANTE.test(slugs[j])) { quel = true; if (k < 0) k = j; } else if (ESPESSA.test(slugs[j]) && k < 0) k = j; }
    if (k < 0) return 0;
    for (j = k + 1; j < slugs.length; j++) { if (OLEOSO.test(slugs[j])) ol++; else if (AGUADO.test(slugs[j])) ag++; }
    if (quel) return ol + ag >= 3 || (ol && ol + ag >= 2) ? 2 : 0;
    return ol >= 2 && ol + ag >= 3 ? 1 : 0;
  }
  // Lista inteira em ordem alfabética (explora_alfabeto.js, 27/12/2026), com no máximo um item solto na frente: a posição não diz nada.
  // Exemplo: a loção da Eucerin com 10% de ureia no nome traz "urea" em último lugar, e a conta por posição dava 0,84%.
  // Quando só o FINAL da lista está em ordem alfabética, ele provavelmente já está abaixo de 1%, mas nenhuma porcentagem declarada
  // cai no pedaço que mudaria de lado (empate em 440): por isso a linha do 1% não usa esse sinal.
  function todaAlfabetica(slugs) {
    var n = slugs.length, K, j, i, t, a, b, m, livres;
    if (n < 12) return false;
    K = slugs.map(function (s) { return s === 'water' ? 'aqua' : s === 'parfum' || s === 'fragrance' ? '' : s.replace(/^[\d,-]+/, '').replace(/[^a-z0-9]/g, ''); });   // perfume tem dois nomes: não conta
    for (j = 0; j < 2; j++) { if (!K[j]) continue;
      for (a = K[j], m = 0, i = j + 1; i < n && m < 4; i++) if (K[i]) { if (K[i] < a) break; a = K[i]; m++; } if (m < 4) continue;   // os cinco primeiros têm de estar em ordem, sem folga
      t = [K[j]]; livres = 0;
      for (i = j + 1; i < n; i++) { if (!K[i]) { livres++; continue; } if (K[i] < K[j]) continue; a = 1; b = t.length; while (a < b) { m = (a + b) >> 1; if (t[m] <= K[i]) a = m + 1; else b = m; } t[a] = K[i]; }
      if (t.length >= 10 && t.length + livres >= .9 * (n - j)) return true; }
    return false;
  }
  // dec: { slug: % declarada }. Devolve, por posição, o teto e o piso que os marcos impõem, e a linha do 1%.
  function marcos(slugs, dec) {
    var n = slugs.length, agua = slugs.indexOf('water'), ini = -1, i, v, s;
    var cabe = function (i, v) { return i === 0 || v <= 100 / (i + 1) * 1.05; };
    // rótulo de remédio de balcão americano: os ativos vêm num bloco antes da água, fora de ordem. Marcos desse bloco não valem.
    if (agua > 0) for (i = 0; i < agua; i++) if (dec[slugs[i]] && dec[slugs[i]] < 30) ini = agua - 1;
    var linha = -1, linhaPor = null;
    for (i = ini + 1; i < n; i++) { v = dec[slugs[i]]; if ((eMarco1(slugs[i]) && !(i < 3 && RETINOIDE.test(slugs[i])) && !foraDeOrdem(slugs, i, agua)) || (v && v <= 1 && cabe(i, v))) { linha = i + 1; linhaPor = slugs[i]; break; } }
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
    'arbutin': 'arbutin', 'azelaic-acid': 'azelaic(?: acid)?|azelaico', 'kojic-acid': 'kojic(?: acid)?|k[oó]jico', 'urea': 'urea-?repair|urea|ureia|ur[eé]e', 'glycerin': 'glycerin|glicerina',
    'squalane': 'squalane|esqualano', 'panthenol': 'panthenol|pantenol|b5', 'petrolatum': 'petrolatum|petroleum jelly|vaselina',
    'salicylic-acid': 'salicylic(?: acid)?|salic[ií]lico|bha', 'glycolic-acid': 'glycolic(?: acid)?|glic[oó]lico', 'lactic-acid': 'lactic(?: acid)?|l[aá]ctico', 'mandelic-acid': 'mandelic(?: acid)?|mand[eé]lico',
    'gluconolactone': 'gluconolactone|gluconolactona|pha', 'retinol': 'retinol', 'retinal': 'retinal(?:dehyde)?|retinalde[ií]do', 'bakuchiol': 'bakuchiol', 'benzoyl-peroxide': 'benzoyl peroxide|per[oó]xido de benzo[ií]la',
    'hydroxypropyl-tetrahydropyrantriol': 'pro-?xylane', 'ubiquinone': 'coq10|q10|coenzyme q10',
  };
  // na vitamina C o nome costuma dizer só "Vitamin C 15%", qualquer que seja a forma: só vale se a lista tiver uma forma só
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
      { id: 'retinoide', nome: 'Retinoide: renova e estimula colágeno', curto: 'retinoide', teto: 1, livres: ['retinoides'] },
      { id: 'colageno', nome: 'Sinaliza a fabricação de colágeno', curto: 'sinalizar colágeno' },
      { id: 'antioxidante', nome: 'Protege da oxidação', curto: 'antioxidante', teto: 1, livres: ['vitamina-c'] },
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
    // achamos ensaio que compare esfoliante e retinoide juntos contra cada um sozinho; o teto vem da força da prova: nenhum ingrediente
    // chegou à evidência 5, e em nenhum ensaio contado deu para confirmar independência do fabricante. Vale para os quatro caminhos
    // (decisão de 27/12/2026; na v38 os caminhos com evidência 4 contavam inteiros).
    { id: 'textura', nome: 'Textura', caminhos: true, teto: TETO_CAMINHO, familias: ['textura'], pilares: [
      { id: 'esfolia', nome: 'Solta as células mortas da superfície', curto: 'soltar as células mortas' },
      { id: 'retinoide', nome: 'Retinoide: acelera a renovação', curto: 'acelerar a renovação com retinoide' },
      { id: 'poro', nome: 'Reduz o que deixa o poro aparente', curto: 'reduzir o que deixa o poro aparente' },
      { id: 'estrutura', nome: 'Alisa sem esfoliar', curto: 'alisar sem esfoliar' }] },
  ];

  // Nota do ingrediente (0 a 10): só eficácia, isto é, prova em pessoas e chegada à pele, com os pesos da régua (prova pesa o dobro).
  // Estabilidade e tolerância não entram na nota: são cuidados, mostrados ao lado (régua, versão 3).
  function notaDe(f, pesos) { var m = (f.evidencia * pesos.evidencia + f.entrega * pesos.entrega) / (pesos.evidencia + pesos.entrega); return Math.round((m - 1) / 4 * 100) / 10; }
  // nota antiga, com os quatro critérios (régua versão 2); fica para comparação
  function notaGeral(f, pesos) { var m = 0; ['evidencia', 'entrega', 'estabilidade', 'tolerancia'].forEach(function (c) { m += f[c] * pesos[c]; }); return Math.round((m - 1) / 4 * 100) / 10; }

  // Que parte da dose estudada o ingrediente tem, de 0 a 1: min(1, concentração ÷ dose). Com a porcentagem declarada, a conta é direta; sem ela,
  // é a média da mesma conta sobre todas as concentrações possíveis naquela posição. Até a v52, quem não declarava recebia a chance de PASSAR da
  // dose, e perdia de 0,2 a 0,5 ponto por nota só por não declarar (decisão de 27/12/2026: a mesma régua para os dois).
  // Menos de metade da dose estudada não conta (DOSE.parteMin): sem esse mínimo, migalhas de muitos ativos somavam e a lista longa ganhava nota
  // (explora_minimo.js: a relação entre tamanho da lista e eficácia nos séruns vai de 0,37 para 0,31; antes da troca era 0,23).
  // k = posição (1 = primeiro), linha = posição da linha do 1% (−1 se não há), dose = menor concentração (%) com benefício em estudo;
  // null = não se sabe (conta pela metade); teto e piso vêm dos marcos.
  // Acima da linha do 1%, a concentração segue uma curva log-normal com mediana a × k^(−b), cortada entre o piso e o teto.
  // Abaixo da linha, a mediana é de 0,18%. Os números foram ajustados com 440 concentrações escritas na lista de ingredientes (as do nome do produto ficam fora: são alegação; com elas a curva sai igual)
  // (explora_marcos_valida.js): quem vem em 2º lugar tem cerca de 11% na mediana, em 3º 7%, em 5º 4% e em 10º menos de 2%.
  // Abaixo de 0,01% o rótulo não diz nada: um peptídeo estudado em partes por milhão pode estar na dose ou em traço, e a
  // posição não separa os dois casos. Aí vale o mesmo que para dose desconhecida.
  var DOSE = { a: 24, b: 1.15, s: .65, baixo: .18, sBaixo: 1.2, minimo: .01, parteMin: .5 };
  function Phi(z) { var t = 1 / (1 + .2316419 * Math.abs(z)), d = .3989423 * Math.exp(-z * z / 2), p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; }
  function fatorDose(k, linha, dose, declarada, teto, piso) {
    var acima = linha < 0 ? k <= 13 : k < linha;
    if (dose != null && declarada) return declarada < DOSE.parteMin * dose ? 0 : Math.min(1, declarada / dose);
    if (dose == null || dose < DOSE.minimo) return acima ? .5 : .3;
    if (!acima) return parteMedia(DOSE.baixo, DOSE.sBaixo, dose, 0, Infinity);
    return parteMedia(Math.min(100 / k, DOSE.a * Math.pow(k, -DOSE.b)), DOSE.s, dose, piso || 0, Math.min(teto || 1e9, 100 / k));
  }
  // média de min(1, C ÷ dose), zero abaixo da parte mínima, com C log-normal (mediana med, desvio s) cortada entre piso e teto
  function parteMedia(med, s, dose, piso, teto) {
    if (piso && dose <= piso) return 1;
    var mu = Math.log(med), F = function (x) { return x === Infinity ? 1 : x > 0 ? Phi((Math.log(x) - mu) / s) : 0; }, E = function (x) { return x > 0 ? Math.exp(mu + s * s / 2) * Phi((Math.log(x) - mu - s * s) / s) : 0; };
    var den = F(teto) - F(piso); if (den < 1e-4) { var r = Math.max(piso, Math.min(teto, med)) / dose; return r < DOSE.parteMin ? 0 : Math.min(1, r); }
    var x = Math.min(dose, teto), lo = Math.min(x, Math.max(piso, DOSE.parteMin * dose)), soma = (E(x) - E(lo)) / dose + (dose < teto ? F(teto) - F(dose) : 0);
    return Math.max(0, Math.min(1, soma / den));
  }
  // Faixa provável da concentração (%) na posição k: os pontos de 10%, 50% e 90% da mesma curva que o fatorDose usa.
  function PhiInv(p) { var a = -8, b = 8, i, m; for (i = 0; i < 50; i++) { m = (a + b) / 2; if (Phi(m) < p) a = m; else b = m; } return (a + b) / 2; }
  // alarga: a faixa mostrada na página usa 1,15, porque com o desvio da conta ela continha 75% dos casos, e não 80% (explora_dose_v2.js, 28/12/2026)
  function faixa(k, linha, teto, piso, alarga) { var S = DOSE.s * (alarga || 1), SB = DOSE.sBaixo * (alarga || 1);
    var acima = linha < 0 ? k <= 13 : k < linha, q;
    if (!acima) { q = function (f) { return Math.exp(Math.log(DOSE.baixo) + SB * PhiInv(f)); }; return { lo: q(.1), md: q(.5), hi: Math.min(1, q(.9)), acima: false }; }
    var med = Math.min(100 / k, DOSE.a * Math.pow(k, -DOSE.b)), cdf = function (x) { return Phi((Math.log(x) - Math.log(med)) / S); };
    var tt = Math.min(teto || 1e9, 100 / k), pi = piso && piso < tt ? piso : 0, FU = cdf(tt), FL = pi ? cdf(pi) : 0, den = Math.max(1e-6, FU - FL);
    q = function (f) { return Math.exp(Math.log(med) + S * PhiInv(Math.min(.9999, Math.max(.0001, FL + f * den)))); };
    return { lo: q(.1), md: q(.5), hi: q(.9), acima: true };
  }
  // Bandas desenhadas na lista do produto: 0 = provavelmente mais de 5%; 1 = entre 1% e 5%; 2 = menos de 1%; -1 = sem faixa
  // (bloco de ativos de remédio de balcão, que vem fora de ordem). Quem declara a porcentagem entra pela declarada.
  // Conferido em 440 porcentagens escritas na lista (explora_bandas.js; em 11 marcas reservadas, 82% de 77: prova_dose_v2.js): 86% caem na banda da posição e 99% na banda ou na vizinha.
  // Com cortes em 10%, 3% e 1% o acerto cai para 76%, por isso são só três bandas.
  var BANDA_CORTE = 5;
  function bandas(slugs, dec, M) {
    var out = [], i, k, v, acima, md;
    for (i = 0; i < slugs.length; i++) { k = i + 1; v = dec[slugs[i]]; acima = M.linha < 0 ? k <= 13 && !RETINOIDE.test(slugs[i]) : k < M.linha;
      if (i <= M.ini) out.push(-1);
      else if (v) out.push(v >= BANDA_CORTE ? 0 : v >= 1 ? 1 : 2);
      else if (!acima) out.push(2);
      else if (i === 0) out.push(0);
      else { md = faixa(k, M.linha, M.teto[i], M.piso[i]).md; if (M.linha > 0) md = Math.max(1, md); out.push(md >= BANDA_CORTE ? 0 : 1); } }
    return out;
  }
  // PORCENTAGENS ALEGADAS. O que a marca escreve no nome ou na lista é alegação, não medida: há "20% de vitamina C" que a própria
  // lista desmente, e porcentagem de complexo ou de encapsulado contada como se fosse do ativo. Regra (27/12/2026):
  // 1. filtro solar, ativo de remédio de balcão (bloco antes da água, ou ácido salicílico até 2%) contam inteiros: a quantidade é regulada;
  // 2. porcentagem de complexo, mistura ou encapsulado não conta como porcentagem do ativo. Como não dá para saber quanto há do ativo,
  //    ele entra com 30% da dose estudada, no máximo (o mesmo que se usa em lista fora de ordem). Vai em dec com sinal negativo;
  // 3. as outras contam só até o topo da faixa que a lista permite para aquela posição (faixa(...).hi, sem usar a própria alegação), com folga de 1,5 vez, que é o erro típico da estimativa. Até o 3º lugar vale só o limite físico (o 2º não passa de 50%, o 3º de 33%);
  // 4. a nota nunca lê o nome do produto: recebe só o que saiu daqui (analise.js chama alegacoes uma vez por produto).
  var REGULADO = /^(zinc-oxide|titanium-dioxide|butyl-methoxydibenzoylmethane|homosalate|octocrylene|benzophenone-[34]|ethylhexyl-(salicylate|methoxycinnamate|triazone|dimethyl-paba)|phenylbenzimidazole-sulfonic-acid|benzoyl-peroxide|sulfur|adapalene|bis-ethylhexyloxyphenol.*|methylene-bis-benzo.*|diethylamino-hydroxybenzoyl.*|diethylhexyl-butamido.*|drometrizole-.*|terephthalylidene.*|tris-biphenyl.*|polysilicone-15|menthyl-anthranilate|aluminum-(chlorohydrate|zirconium.*)|alcohol(-denat)?)$/;
  // Lê as porcentagens do nome. Cada número tem um dono só: o ativo escrito logo depois ("10% Niacinamide") ou, sem ele, o escrito
  // logo antes ("Lactic Acid 5%"). Entre os dois só pode haver palavra neutra. Com dois números ou mais, se todos têm ativo
  // antes ("Niacinamide 10% TXA 4%"), vale o de antes para todos.
  var ANTES = '(?:\\s+(?:acid|[aá]cido|topical|serum|s[eé]rum|solution|suspension|emulsion|essence|mist|skin|cream|creme|cr[eè]me|creamserum|gel|lotion|loci[oó]n|milk|lait|balm|toner|mask|ampoule|treatment|booster|exfoliant|peel|oil|spray|body|face|day|night|nacht|gesichtscreme|foot|fu(?:ß|ss)creme|pure|concentrate|repair|plus|original|power|super|deep))*\\s*[:\\-–(]?\\s*', DEPOIS = '\\s*(?:(?:de|of|pure|puro|pura|stabilized|vegan|advanced|d\'|l-)\\s*)*';
  function lerNome(nome) {
    var out = [], rx = /(\d+(?:[.,]\d+)?)\s*%/g, m, alvos = [];
    for (var s in NO_NOME) alvos.push([s, NO_NOME[s]]); for (var f in NO_NOME_FAMILIA) alvos.push(['@' + f, NO_NOME_FAMILIA[f]]);
    var nums = []; while ((m = rx.exec(nome))) { var dep = nome.slice(m.index + m[0].length), ant = nome.slice(0, m.index), x = { v: parseFloat(m[1].replace(',', '.')), dep: null, ant: null };
      alvos.forEach(function (a) { if (!x.dep && new RegExp('^' + DEPOIS + '(?:' + a[1] + ')(?![a-zà-ú])', 'i').test(dep)) x.dep = a[0]; if (!x.ant && new RegExp('(?:^|[^a-zà-ú])(?:' + a[1] + ')' + ANTES + '$', 'i').test(ant)) x.ant = a[0]; }); nums.push(x); }
    var soAntes = nums.length > 1 && nums.every(function (x) { return x.ant; });
    nums.forEach(function (x) { var a = soAntes ? x.ant : x.dep || x.ant; if (a) out.push({ alvo: a, v: x.v }); });
    if (!out.some(function (o) { return o.alvo === '@vitamina-c'; }) && (m = /\bc\s?(10|15|20)\b/i.exec(nome))) out.push({ alvo: '@vitamina-c', v: +m[1] });
    // "Retinol 0.5", sem o sinal de %: nos quatro rótulos que trazem também a porcentagem na lista, os dois números batem
    if (!out.some(function (o) { return /^retin/.test(o.alvo); }) && (m = /\b(retinol|retinal)(?: puro| pure)? (0[.,]\d+|1[.,]0)(?![\d.,]*\s*%)/i.exec(nome))) out.push({ alvo: m[1].toLowerCase(), v: parseFloat(m[2].replace(',', '.')) });
    return out;
  }
  var BALCAO = /^(salicylic-acid|colloidal-oatmeal|allantoin|dimethicone|petrolatum|glycerin|mineral-oil|paraffinum-liquidum|lanolin|menthol|camphor|hydrocortisone|pramoxine.*|lidocaine.*|resorcinol|hydroquinone|zinc-acetate|calamine|cocos-nucifera-oil)$/, FOLGA = 1.5;
  // a porcentagem v é de um complexo, mistura ou encapsulado? (texto = nome + descrição da marca)
  function deComplexo(texto, v) {
    var n = String(v).replace('.', '[.,]'), PAL = '(?:complex|complexo|blend|encapsul|encapsulad|liposs?om|nano|microsponge|micro-?capsul)';
    var liga = '(?:(?!\\band\\b|\\bwith\\b|\\bplus\\b|\\be\\b|\\bcom\\b)[^.|%,+&;]){0,28}?';
    return new RegExp('(?:^|[^\\d.,])' + n + '\\s*%' + liga + PAL, 'i').test(texto) || new RegExp(PAL + '\\w*' + liga + '(?:^|[^\\d.,])' + n + '\\s*%', 'i').test(texto);
  }
  // slugs: lista em ordem; conc: { slug: % escrita na lista }; familiaDe: slug -> 'vitamina-c' ou null.
  // Devolve dec (o que a nota usa) e aleg: [slug, alegado, usado, motivo, origem]; motivo: r regulado, c cabe na lista, t cortado no topo, x complexo, o lista fora de ordem, s soma de várias formas que não cabe.
  function alegacoes(slugs, conc, nome, texto, ehVitC, semOrdem) {
    var dec = {}, aleg = [], ditas = [], soma = null, s, agua = slugs.indexOf('water'), c = conc || {};
    for (s in c) if (c[s] > 0 && s !== 'water' && slugs.indexOf(s) >= 0) ditas.push([s, +c[s], 'lista']);
    lerNome(nome || '').forEach(function (o) { var d = o.alvo;
      if (d === '@vitamina-c') { var f = slugs.filter(function (x, i) { return ehVitC(x) && slugs.indexOf(x) === i; }); if (f.length > 1) soma = [f, o.v]; if (f.length !== 1) return; d = f[0]; }   // "20% de vitamina C" com várias formas é soma: não é de nenhuma
      if (slugs.indexOf(d) < 0 || c[d] || ditas.some(function (x) { return x[0] === d; })) return; ditas.push([d, o.v, 'nome']); });
    var bloco = -1; if (agua > 0) for (var i = 0; i < agua; i++) if (c[slugs[i]] && c[slugs[i]] < 30) bloco = agua - 1;
    var reg = function (x) { return REGULADO.test(x[0]) || (x[0] === 'salicylic-acid' && x[1] <= 2) || (x[2] === 'lista' && slugs.indexOf(x[0]) <= bloco && BALCAO.test(x[0])); };
    ditas.filter(reg).forEach(function (x) { dec[x[0]] = x[1]; aleg.push([x[0], x[1], x[1], 'r', x[2]]); });
    var M = marcos(slugs, dec), novas = {};
    ditas.filter(function (x) { return !reg(x); }).forEach(function (x) {
      var k = slugs.indexOf(x[0]) + 1, f;
      if (deComplexo(texto || nome || '', x[1])) { aleg.push([x[0], x[1], 0, 'x', x[2]]); novas[x[0]] = -x[1]; return; }
      if (semOrdem) { aleg.push([x[0], x[1], 0, 'o', x[2]]); return; }
      f = faixa(k, linhaDe(x[0], k, M.linha), M.teto[k - 1], M.piso[k - 1]);
      if (x[1] <= 100 / k * 1.05 && ((k <= 3 && f.acima) || k === 1 || x[1] <= f.hi * FOLGA)) { novas[x[0]] = x[1]; aleg.push([x[0], x[1], x[1], 'c', x[2]]); }
      else { var u = Math.round(f.hi * 100) / 100; novas[x[0]] = u; aleg.push([x[0], x[1], u, 't', x[2]]); } });
    // várias formas somadas: a alegação não entra na nota; se nem somando o topo da faixa de cada uma se chega nela, a ficha mostra
    if (soma && !semOrdem) { var hi = 0, md = 0; soma[0].forEach(function (x) { var k = slugs.indexOf(x), f = faixa(k + 1, M.linha, M.teto[k], M.piso[k]); hi += f.hi; md += f.md; }); if (soma[1] > hi) aleg.push([soma[0].join(' '), soma[1], Math.round(hi * 10) / 10, 's', 'nome', Math.round(md * 10) / 10]); }
    for (s in novas) dec[s] = novas[s];
    return { dec: dec, aleg: aleg };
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

    // conc já vem conferida (alegacoes): o nome do produto não entra na conta
    function declara(slugs, conc) { var dec = {}; for (var k in (conc || {})) if (conc[k] > 0) dec[k] = +conc[k]; return dec; }
    // para a lista do produto: as declaradas, os marcos e a banda de cada posição
    function doses(slugs, conc, nome) { var dec = declara(slugs, conc), M = marcos(slugs, dec); return { dec: dec, M: M, bandas: bandas(slugs, dec, M) }; }
    // semOrdem: 1 ou true = ordem alfabética (nenhuma posição vale); 2 = ordem de preparo (a posição vale até o corte; depois dele, a chance típica)
    function avalia(slugs, conc, nome, tipo, semOrdem) {
      var preparo = semOrdem === 2; if (preparo) semOrdem = false;
      if (tipo && SEM_NOTA.indexOf(tipo) >= 0) return null;
      var pil = {}, dec = declara(slugs, conc);
      var M = semOrdem ? { linha: -1, teto: [], piso: [], tetoPor: [], pisoPor: [] } : marcos(slugs, dec), linha = preparo ? corteDoPreparo(slugs, M.linha) : M.linha;
      slugs.forEach(function (s, i) {
        (porSlug[s] || []).forEach(function (r) {
          var F = familias[r[0]], f = F.formas[r[1]], cps = chaves(F, f); if (!cps.length) return;
          var decl = dec[s] || null;
          var ev = f.e != null ? f.e : f.evidencia, semProva = ev === 1;   // sem nenhum dado positivo em pessoas: aparece, mas não soma
          var solto = semOrdem || (preparo && linha > 0 && i + 1 >= linha);   // a posição não diz nada sobre este
          var fd = semProva ? 0 : solto && !decl ? (preparo && f.tip && f.tip[s] != null ? f.tip[s] : .3) : fatorDose(i + 1, linhaDe(s, i + 1, linha), f.dose == null ? null : f.dose, decl, M.teto[i], M.piso[i]);
          var complexo = conc && conc[s] < 0; if (complexo) fd = Math.min(fd, .3);
          var lk = linhaDe(s, i + 1, linha), acima = lk < 0 ? i + 1 <= 13 : i + 1 < lk;
          var d = { fam: r[0], forma: r[1], slug: s, pos: i + 1, fator: Math.round(fd * 100), fd: fd, declarada: decl || 0, complexo: complexo ? -conc[s] : 0, semProva: semProva, nota: f.nota,
            tipica: !!solto && preparo && !decl, semTipica: !!solto && preparo && !decl && !semProva && !(f.tip && f.tip[s] != null), abaixo: !solto && !acima ? (lk !== linha ? s : M.linhaPor || '') : '', teto: acima && M.teto[i] != null ? M.teto[i] : 0, tetoPor: acima && M.teto[i] != null ? M.tetoPor[i] : '', piso: acima && M.piso[i] != null ? M.piso[i] : 0, pisoPor: acima && M.piso[i] != null ? M.pisoPor[i] : '' };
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
          // caminho que pode passar do teto (antissinais): só as famílias de prova mais forte contam inteiras; as outras do mesmo caminho seguem com teto
          var rL = 1, rO = 1; if (P.livres) det.forEach(function (d) { var v = d.nota / 10 * d.fd; d.livre = P.livres.indexOf(familias[d.fam].id) >= 0; if (d.livre) rL *= 1 - v; else rO *= 1 - v; });
          ps[P.id] = { nota: Math.round(100 * (1 - resto)) / 10, det: det, rL: rL, rO: rO };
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
    var resto = 1; C.pilares.forEach(function (P) { var p = ps[P.id]; if (P.livres && p.det.length) { resto *= p.rL * (1 - (C.teto || 1) * (1 - p.rO)); return; } resto *= 1 - (P.teto || C.teto || 1) * ps[P.id].nota / 10; });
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
    function avalia(slugs, tipo, preparo) {
      if (tipo !== 'Limpeza') return null;
      // linha do 1% própria da limpeza: ácido graxo e polissorbato 20 são marcos em creme, mas em limpador entram em quantidade alta
      var linha = -1, j; for (j = preparo ? 4 : 0; j < slugs.length; j++) if (eMarco1(slugs[j]) && !FORA_MARCO.test(slugs[j])) { linha = j + 1; break; }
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

  // Nota geral (explora_geral2.js, 27/12/2026). Eficácia = 70% do melhor objetivo + 30% do melhor do outro grupo; média simples contaria o mesmo
  // ativo várias vezes (manchas e antissinais andam juntas). A eficácia vira a posição entre os produtos do mesmo tipo, e os avisos descontam.
  // Trocar 70/30 por 60/40 ou 80/20 muda 2% a 3% dos produtos em mais de 1 ponto. O tamanho de cada desconto é escolha nossa; a ordem vem das fontes.
  var GERAL = { peso: .7, minimo: 1, tratar: ['manchas', 'acne', 'antissinais', 'textura'], cuidar: ['hidratar', 'acalmar'], filtros: 3,
    tipos: { 'Sérum': 'séruns', 'Hidratante': 'hidratantes', 'Tônico e água': 'tônicos e águas', 'Máscara': 'máscaras', 'Lábios': 'produtos para os lábios', 'Olhos': 'produtos para os olhos', 'Limpeza': 'produtos de limpeza' },
    enxague: .5, descontos: [
      { bits: 3, v: .5, nome: 'Perfume ou alérgeno de perfume' },   // conta uma vez só: somar os dois puniria o rótulo que detalha o perfume
      { bits: 4, v: 1, nome: 'Conservante MI ou MCI' },
      { bits: 8, v: .5, nome: 'Conservante que libera formol' }] };
  function eficacia(notas) {
    var melhor = function (l) { var m = null; l.forEach(function (c) { if (notas[c] != null && notas[c] >= 0 && (m == null || notas[c] > notas[m])) m = c; }); return m; };
    var t = melhor(GERAL.tratar), u = melhor(GERAL.cuidar), nt = t ? notas[t] : 0, nu = u ? notas[u] : 0, a = nt > nu ? t : u, b = nt > nu ? u : t, na = Math.max(nt, nu), nb = Math.min(nt, nu);
    return { v: GERAL.peso * na + (1 - GERAL.peso) * nb, melhor: a, outro: b, notaMelhor: na, notaOutro: nb };
  }
  function descontos(bits, enxagua) { return GERAL.descontos.filter(function (d) { return bits & d.bits; }).map(function (d) { return { nome: d.nome, v: enxagua ? d.v * GERAL.enxague : d.v }; }); }
  // quantos por cento dos produtos do tipo têm eficácia menor, em nota de 0 a 9,9 (sempre arredondada para baixo)
  function posicao(v, ordenada) { var a = 0, b = ordenada.length; while (a < b) { var m = (a + b) >> 1; if (ordenada[m] < v - 1e-9) a = m + 1; else b = m; } return Math.min(9.9, Math.floor(100 * a / ordenada.length + 1e-9) / 10); }

  // CUIDADO DE USO: o que dermatologistas e agências pedem para saber antes de usar. Não entra em nota nenhuma. Fontes: gravidez, Academia
  // Americana de Dermatologia (retinoides e hidroquinona); ácidos e sol, FDA (protetor durante o uso e por uma semana depois).
  // O retinoide conta em qualquer posição (age em décimos de 1%); os ácidos, só acima da linha do 1%, com porcentagem declarada ou no nome
  // do produto, porque no fim da lista eles só acertam o pH.
  var USO_RET = { 'retinol': 'retinol', 'retinal': 'retinal', 'hydroxypinacolone-retinoate': 'retinoato de hidroxipinacolona', 'adapalene': 'adapaleno', 'tretinoin': 'tretinoína', 'tazarotene': 'tazaroteno', 'isotretinoin': 'isotretinoína', 'retinyl-retinoate': 'retinoato de retinila' },
    USO_RET2 = { 'retinyl-palmitate': 'palmitato de retinila', 'retinyl-acetate': 'acetato de retinila', 'retinyl-propionate': 'propionato de retinila', 'retinyl-linoleate': 'linoleato de retinila' },
    USO_AHA = { 'glycolic-acid': ['ácido glicólico', /glycol|glic[oó]l|\baha/i], 'lactic-acid': ['ácido lático', /lactic|l[aá]ctico|l[aá]tico/i], 'mandelic-acid': ['ácido mandélico', /mandel/i] },
    USO_BHA = { 'salicylic-acid': ['ácido salicílico', /salic|\bbha/i], 'betaine-salicylate': ['salicilato de betaína', /salic|\bbha/i], 'capryloyl-salicylic-acid': ['LHA', /\blha\b/i] };
  function cuidadoUso(slugs, dec, nome, tipo) {
    var L = marcos(slugs, dec || {}).linha, o = { gravidez: [], noite: [], sol: [], irrita: [] }, enx = tipo === 'Limpeza' || tipo === 'Cabelo';
    slugs.forEach(function (s, i) { var k = i + 1, d = dec && dec[s], conta = function (x, min) { return d > 0 ? d >= min : (L < 0 ? k <= 13 : k < L) || x[1].test(nome || ''); };
      if (USO_RET[s] || USO_RET2[s]) { o.gravidez.push([i, USO_RET[s] || USO_RET2[s], 'ret']); if (USO_RET[s] && !enx) { o.noite.push([i, USO_RET[s]]); o.irrita.push([i, USO_RET[s]]); } }
      else if (s === 'hydroquinone') { o.gravidez.push([i, 'hidroquinona', 'hq']); o.irrita.push([i, 'hidroquinona']); }
      else if (s === 'benzoyl-peroxide') o.irrita.push([i, 'peróxido de benzoíla']);
      else if (!enx && USO_AHA[s] && conta(USO_AHA[s], 1)) { o.sol.push([i, USO_AHA[s][0]]); o.irrita.push([i, USO_AHA[s][0]]); }
      else if (!enx && USO_BHA[s] && conta(USO_BHA[s], .5)) o.irrita.push([i, USO_BHA[s][0]]); });
    return o;
  }

  var api = { cuidadoUso: cuidadoUso, GERAL: GERAL, eficacia: eficacia, descontos: descontos, posicao: posicao, ordemDePreparo: ordemDePreparo, todaAlfabetica: todaAlfabetica, corteDoPreparo: corteDoPreparo, faixa: faixa, bandas: bandas, criaLimpeza: criaLimpeza, cria: cria, notaDe: notaDe, notaGeral: notaGeral, fatorDose: fatorDose, lerNome: lerNome, alegacoes: alegacoes, deComplexo: deComplexo, REGULADO: REGULADO, BALCAO: BALCAO, marcos: marcos, eMarco1: eMarco1, CATEGORIAS: CATEGORIAS, TETO_CAMINHO: TETO_CAMINHO, SEM_NOTA: SEM_NOTA, TETO1: MARCO1, TETO_LEGAL: TETO_LEGAL, DOSE: DOSE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.NotaFormula = api;
})(typeof window !== 'undefined' ? window : this);
