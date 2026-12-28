// Motor do Mapa das Fórmulas: carrega rede.json, desenha o palco (canvas) e liga os passos da história.
(async function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const fmt = (v, d = 0) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SOM = window.SOM || { toca() { }, alterna() { return true; }, mudo: true };

  let D;
  try { D = await fetch('rede.json').then(r => r.json()); }
  catch (e) { $('#figCount').textContent = 'não foi possível carregar os dados'; return; }

  const NOS = D.nos.map((a, i) => ({ i, s: a[0], n: a[1], m: a[2], t: a[3], c: a[4], x: a[5], y: a[6], v: a[7], l: a[8], rep: a[9], fr: a[10], al: a[11], ik: a[12], mk: a[13] || 0, outros: a[14] || [], rf: a[15] || 0, fs: a[16] || 0, rs: a[17] || [], vc: a[18] || null, tx: a[19] ?? -1, ano: a[20] || 0, irm: a[21] || [], p100: a[22] || 0, pr: a[23] || 0, nh: a[24] ?? -1, nm: a[25] ?? -1, na: a[26] ?? -1, ns: a[27] ?? -1, sus: a[28] || 0, susN: a[29] || '', sb: a[30] || 0, nl: a[31] ?? -1, dp: a[32] || [], nc: a[33] ?? -1, nx: a[34] ?? -1, ge: a[35] ?? -1, gp: a[36] ?? -1, g: D.marcas[a[2]].g, q: a[8].length }));
  const ING = D.ing.map(a => ({ n: a[0], f: a[1], av: a[2], irr: a[3], com: a[4], df: a[5], s: a[6], rg: a[7] ?? -1, ex: a[8] || '', se: a[9] || 0 }));
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  // preços no Brasil (quando a análise os traz): ofertas por fórmula e preço típico de quem leva cada ingrediente
  const PRE = new Map(D.precos ? D.precos.itens : []), PING = new Map(D.precos ? D.precos.porIng.map(x => [x[0], x]) : []), reais = v => 'R$ ' + fmt(v, 2);
  const dataBR = d => { const [a, m, dd] = d.split('-'); return `${+dd} ${MES[+m - 1]} ${a}`; };
  const regraHTML = r => `<div class="regra"><b>${esc(r.j)}</b><span>${esc(r.texto)}${r.desde ? (r.desde > D.reg.hoje ? '. Vale a partir de ' : '. Em vigor desde ') + dataBR(r.desde) : ''}${r.prateleira ? '; estoque pode ser vendido até ' + dataBR(r.prateleira) : ''}. <a href="${esc(r.fonte)}" target="_blank" rel="noopener">${esc(r.ato)}</a></span></div>`;
  const N = NOS.length, ZMAX = Math.max(40, Math.round(Math.sqrt(N) * .5));
  // fotos de frente: folhas de miniaturas na ordem dos pontos (fotos-N.jpg), se existirem
  let FT = null; const FIMG = []; let redesenha = () => { };
  try { FT = await fetch('fotos.json').then(r => r.ok ? r.json() : null); } catch (e) { FT = null; }
  // cada folha de fotos só é baixada quando algum ponto dela vai aparecer (zoom no explorador, passo com embalagens, perfil, busca)
  const folha = f => { let im = FIMG[f]; if (!im) { im = FIMG[f] = new Image(); im.onload = () => { im.ok = true; redesenha(); }; im.src = `fotos-${f}.jpg`; } return im; };
  // fotos de 240 px para o zoom de perto: folhas próprias, baixadas só quando a miniatura de 80 px ficaria borrada
  const FGR = [], folhaG = f => { let im = FGR[f]; if (!im) { im = FGR[f] = new Image(); im.onload = () => { im.ok = true; redesenha(); }; im.src = `fotos-g-${f}.webp`; } im.uso = vezG; return im; }; let vezG = 0;
  // guarda no máximo 6 folhas grandes na memória, e só descarta as que não estão na tela agora
  const limpaG = () => { const l = FGR.map((x, k) => [x, k]).filter(([x]) => x && x.ok).sort((a, b) => a[0].uso - b[0].uso); for (const [x, k] of l.slice(0, Math.max(0, l.length - 6))) if (x.uso < vezG) delete FGR[k]; };
  const vaga = i => FT.ordem ? FT.ordem[i] : i;
  const cheia = () => document.documentElement.classList.contains('cheia');
  const temFoto = i => !!FT && FT.tem[i] === '1';
  function foto(i, t) { if (!temFoto(i)) return FT ? `<span class="ft vazio" style="width:${t}px;height:${t}px"></span>` : ''; const q = vaga(i), j = q % FT.porFolha, f = Math.floor(q / FT.porFolha); return `<span class="ft" style="width:${t}px;height:${t}px;background-image:url(fotos-${f}.jpg);background-size:${FT.cols * t}px auto;background-position:-${(j % FT.cols) * t}px -${Math.floor(j / FT.cols) * t}px"></span>`; }
  const porSlug = new Map(NOS.map(n => [n.s, n.i]));
  const ingSlug = new Map(ING.map((g, i) => [g.s, i]));

  const FUNC = { 'solvent': 'solvente', 'moisturizer/humectant': 'umectante', 'emollient': 'emoliente', 'preservative': 'conservante', 'surfactant/cleansing': 'tensoativo', 'emulsifying': 'emulsificante', 'viscosity controlling': 'espessante', 'perfuming': 'fragrância', 'antioxidant': 'antioxidante', 'skin-identical ingredient': 'idêntico à pele', 'soothing': 'calmante', 'sunscreen': 'filtro solar', 'chelating': 'quelante', 'buffering': 'ajuste de pH', 'colorant': 'corante', 'exfoliant': 'esfoliante', 'anti-acne': 'antiacne', 'cell-communicating ingredient': 'comunicador celular', 'skin brightening': 'clareador', 'antimicrobial/antibacterial': 'antimicrobiano', 'emulsion stabilising': 'estabilizante', 'abrasive/scrub': 'abrasivo', 'absorbent/mattifier': 'matificante', 'astringent': 'adstringente', 'deodorant': 'desodorante', 'antistatic': 'antiestático', 'hair conditioning': 'condicionante', 'film forming': 'formador de filme', 'skin conditioning': 'condicionante', 'propellant': 'propelente', 'denaturant': 'desnaturante' };
  const AVAL = ['', 'bom', 'estrela', 'alerta'];
  // o que cada função faz, em português comum
  const FUNCEX = { 'solvente': 'dissolve os outros ingredientes', 'umectante': 'puxa água para a pele', 'emoliente': 'amacia e ajuda a segurar a água', 'conservante': 'impede que o produto estrague', 'tensoativo': 'faz espuma e limpa', 'emulsificante': 'mistura a água com o óleo', 'espessante': 'dá corpo à textura', 'fragrância': 'dá cheiro', 'antioxidante': 'protege da oxidação a pele ou a própria fórmula', 'idêntico à pele': 'já existe naturalmente na pele', 'calmante': 'acalma vermelhidão e ardor', 'filtro solar': 'absorve ou reflete a radiação do sol', 'quelante': 'prende metais da água para a fórmula durar', 'ajuste de pH': 'acerta a acidez da fórmula', 'corante': 'dá cor', 'esfoliante': 'solta células mortas', 'antiacne': 'ajuda contra cravos e espinhas', 'comunicador celular': 'sinaliza para a pele se renovar', 'clareador': 'atenua manchas', 'antimicrobiano': 'combate microrganismos', 'estabilizante': 'mantém a mistura estável', 'abrasivo': 'esfolia por atrito', 'matificante': 'tira o brilho', 'adstringente': 'dá sensação de poro fechado', 'desodorante': 'reduz odor', 'condicionante': 'deixa pele ou cabelo macios', 'formador de filme': 'deixa uma película sobre a pele' };
  // nome comum dos ingredientes mais frequentes
  const APELIDO = { 'water': 'água', 'glycerin': 'glicerina', 'butylene-glycol': 'butilenoglicol', 'pentylene-glycol': 'pentilenoglicol', 'propylene-glycol': 'propilenoglicol', 'propanediol': 'propanodiol', '1-2-hexanediol': 'hexanodiol', 'caprylyl-glycol': 'caprililglicol', 'niacinamide': 'niacinamida, vitamina B3', 'tocopherol': 'vitamina E', 'tocopheryl-acetate': 'vitamina E (acetato)', 'sodium-hyaluronate': 'ácido hialurônico (sal)', 'hyaluronic-acid': 'ácido hialurônico', 'panthenol': 'pantenol, pró-vitamina B5', 'dimethicone': 'silicone', 'cyclopentasiloxane': 'silicone volátil', 'parfum': 'fragrância', 'alcohol-denat': 'álcool', 'phenoxyethanol': 'fenoxietanol, conservante', 'ethylhexylglycerin': 'auxiliar de conservante', 'titanium-dioxide': 'dióxido de titânio', 'zinc-oxide': 'óxido de zinco', 'caprylic-capric-triglyceride': 'óleo leve derivado de coco', 'cetearyl-alcohol': 'álcool graxo, não resseca', 'cetyl-alcohol': 'álcool graxo, não resseca', 'petrolatum': 'vaselina', 'paraffinum-liquidum': 'óleo mineral', 'squalane': 'esqualano', 'butyrospermum-parkii-butter': 'manteiga de karité', 'salicylic-acid': 'ácido salicílico', 'glycolic-acid': 'ácido glicólico', 'lactic-acid': 'ácido lático', 'citric-acid': 'ácido cítrico', 'ascorbic-acid': 'vitamina C pura', 'retinol': 'retinol, vitamina A', 'urea': 'ureia', 'allantoin': 'alantoína', 'xanthan-gum': 'goma xantana', 'carbomer': 'espessante', 'sodium-hydroxide': 'soda, ajusta a acidez', 'disodium-edta': 'EDTA', 'sodium-chloride': 'sal de cozinha', 'cholesterol': 'colesterol', 'ceramide-np': 'ceramida', 'ceramide-ap': 'ceramida', 'ceramide-eop': 'ceramida', 'butyl-methoxydibenzoylmethane': 'avobenzona, filtro solar', 'homosalate': 'homosalato, filtro solar', 'octocrylene': 'octocrileno, filtro solar', 'ethylhexyl-salicylate': 'octisalato, filtro solar', 'benzophenone-3': 'oxibenzona, filtro solar', 'bis-ethylhexyloxyphenol-methoxyphenyl-triazine': 'Tinosorb S, filtro solar', 'cocamidopropyl-betaine': 'tensoativo suave', 'sodium-laureth-sulfate': 'lauril éter sulfato', 'kaolin': 'argila branca', 'limonene': 'componente de perfume', 'linalool': 'componente de perfume', 'centella-asiatica-extract': 'centela asiática', 'madecassoside': 'ativo da centela', 'adenosine': 'adenosina', 'betaine': 'betaína', 'bht': 'antioxidante da fórmula', 'sodium-benzoate': 'conservante', 'potassium-sorbate': 'conservante', 'glyceryl-stearate': 'emulsionante', 'stearic-acid': 'ácido graxo', 'helianthus-annuus-seed-oil': 'óleo de girassol', 'mannitol': 'manitol, um açúcar', 'xylitol': 'xilitol, um açúcar', 'arginine': 'arginina, um aminoácido' };
  // notas por família (régua de quatro critérios, de 1 a 5)
  // um ingrediente pode ter nota em mais de uma família (a niacinamida em manchas, em acne e em antissinais)
  const NOTA = new Map(); (D.ingNota || []).forEach(([i, f, k]) => { if (!NOTA.has(i)) NOTA.set(i, []); NOTA.get(i).push([f, k]); });
  const CRIT = [['e', 'Provas em pessoas'], ['p', 'Chega aonde age'], ['s', 'Aguenta na fórmula'], ['t', 'Tolerância']];
  const pontos = v => '<span class="pts" aria-label="' + v + ' de 5">' + [1, 2, 3, 4, 5].map(k => `<i${k <= v ? ' class="on"' : ''}></i>`).join('') + '</span>';
  // estabilidade e tolerância não baixam a nota: viram avisos ao lado do ingrediente
  const cuidados = f => [f.s <= 2 ? 'instável na fórmula' : '', f.t === 1 ? 'tem limite por lei em algum mercado' : f.t === 2 ? 'há relatos de alergia' : ''].filter(Boolean);
  const juntaE = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1];
  const catsFam = id => MOTOR ? MOTOR.categorias.filter(C => (C.familias || C.pilares.flatMap(P => P.familias)).includes(id)) : [], usoFam = id => catsFam(id).map(C => C.nome.toLowerCase());
  // linha de nota que abre o detalhe: nome, número, barra e uma frase; serve ao produto e ao ingrediente
  const linhaNota = (grupo, nome, nota, frase, abrir, aberto) => `<details class="nf" name="${grupo}"${aberto ? ' open' : ''}><summary><span class="nfN">${nome}</span><b>${fmt(nota, 1)}</b><i class="nfB" style="--w:${Math.round(nota * 10)}%"></i><small data-a="${abrir}">${frase}</small></summary><div class="nfD">`;
  function blocoNota(g) { const rs = (NOTA.get(g) || []).slice().sort((a, b) => D.notas[b[0]].formas[b[1]].nota - D.notas[a[0]].formas[a[1]].nota); if (!rs.length) return '';
    let h = `<h4>Nota do ingrediente${rs.length > 1 ? ', por uso' : ''}</h4>` + (rs.length > 1 ? '<p class="dica">O mesmo ingrediente recebe uma nota para cada uso, porque os estudos de um uso não valem para o outro.</p>' : '') + '<div class="nfs">';
    rs.forEach(r => { const F = D.notas[r[0]], f = F.formas[r[1]], uso = usoFam(F.id);
      h += linhaNota('nfi', uso.length ? 'Para ' + esc(juntaE(uso)) : esc(F.familia), f.nota, `${esc(F.familia)} · ${esc(f.nome)}`, 'ver detalhes', rs.length === 1);
      const crit = l => '<div class="crit">' + l.map(([c, t]) => `<div><span>${t}</span>${pontos(f[c])}</div>`).join('') + '</div>', cu = cuidados(f);
      h += '<p class="pc"><strong>O que entra na nota</strong></p>' + crit(CRIT.slice(0, 2)) + '<p class="pc"><strong>Cuidados, que não entram na nota</strong></p>' + crit(CRIT.slice(2)) + (cu.length ? `<p class="plR">${cu.map(x => x[0].toUpperCase() + x.slice(1)).join('. ')}.</p>` : '');
      { const cam = catsFam(F.id).filter(C => C.caminhos && f.mec && f.mec[C.id]).map(C => { const P = C.pilares.find(P => P.id === f.mec[C.id]); return P ? `<li><strong>${esc(P.nome)}</strong>${catsFam(F.id).filter(C => C.caminhos).length > 1 ? ' (' + esc(C.nome.toLowerCase()) + ')' : ''}${f.mecF && f.mecF[C.id] ? ': ' + esc(f.mecF[C.id]) : ''}</li>` : ''; }).join('');
        if (cam) h += '<p class="pc"><strong>Por qual caminho age</strong></p><ul class="pcl">' + cam + '</ul>'; }
      if (f.pros.length) h += '<p class="pc"><strong>A favor</strong></p><ul class="pcl">' + f.pros.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>';
      if (f.contras.length) h += '<p class="pc"><strong>Contra</strong></p><ul class="pcl">' + f.contras.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>';
      if (f.custo) h += `<p class="dica">Custo: ${esc(f.custo)}</p>`;
      if (f.patente) h += `<p class="dica">Patente: ${esc(f.patente)}</p>`;
      if (F.limite) h += `<p class="selo">${esc(F.limite)}</p>`;
      const alt = F.formas.map((x, k) => [x, k]).filter(([x, k]) => k !== r[1] && x.ing.length).sort((a, b) => b[0].nota - a[0].nota);
      if (alt.length) h += '<p class="pc"><strong>Alternativas da mesma família</strong></p><div class="viz">' + alt.map(([x]) => `<button type="button" data-g="${x.ing[0]}"><span><small>${fmt(x.n)} fórmulas</small><span>${esc(x.nome)}</span></span><b>${fmt(x.nota, 1)}</b></button>`).join('') + '</div>';
      if (f.fontes.length) h += `<p class="dica">Fontes: ${f.fontes.map((u, k) => `<a href="${esc(u)}" target="_blank" rel="noopener">${k + 1}</a>`).join(', ')}.</p>`;
      h += '</div></details>'; });
    return h + '</div><p class="dica">A nota mede eficácia e vale para o ingrediente, não para o produto: no frasco, tudo depende da dose.</p>'; }
  // nota da fórmula por categoria: a conta é a de nota.js, a mesma que gerou os números do mapa
  const NF = window.NotaFormula, MOTOR = NF && D.notas ? NF.cria(D.notas) : null, CONC = new Map(D.concDecl || []), ALEG = new Map(D.alegadas || []), VERS = new Map(((D.versoes || {}).itens || []).map(v => [v[0], v]));
  // a frase ao lado da nota situa a fórmula no catálogo (faixas calculadas na análise), sem prometer resultado
  const FAIXA = new Map((D.resumoNotas || []).map(r => [r.id, r]));
  const FRASE = (cat, v) => { const q = FAIXA.get(cat); if (!q) return ''; return v >= q.q90 ? 'entre as 10% mais altas do catálogo' : v >= q.q75 ? 'no quarto de cima do catálogo' : v >= q.q50 ? 'na metade de cima do catálogo' : v >= q.q25 ? 'na metade de baixo do catálogo' : 'entre as mais baixas do catálogo'; };
  // cadastro com cara de erro: kit ou lista que não fecha fica sem nota; lista em ordem alfabética conta só o que tem porcentagem declarada
  function notasDe(n) { return MOTOR && !(n.sus & (D.semNotaSusp || 0)) ? MOTOR.avalia(n.l.map(g => ING[g].s), CONC.get(n.i) || {}, n.n, D.tipos[n.t], n.sus & 8 ? 1 : n.sus & D.preparo ? 2 : 0) : null; }
  function blocoSuspeita(n) { if (!n.sus || !D.suspeitas) return ''; const l = D.suspeitas.filter(([b]) => n.sus & b).map(([b, t]) => b === 16 && n.susN ? `O nome do produto cita ${esc(n.susN)}, que não está na lista.` : t);
    if (n.sus === D.igualOutra) { const ig = n.dp.filter(([q, s]) => s >= 90 && D.marcas[NOS[q].m].dono !== D.marcas[n.m].dono); return `<div class="alerta"><strong>Esta lista pode ser de outro produto</strong><p>Ela é praticamente igual à de ${ig.slice(0, 2).map(([q]) => `${window.linkMarca(D, NOS[q].m)} <button type="button" class="lk" data-p="${q}">${esc(NOS[q].n)}</button>`).join(' e à de ')}</p><p>São empresas diferentes. As duas marcas podem usar a mesma fábrica, mas o mais comum é a lista ter sido cadastrada no produto errado. Não dá para saber qual dos dois está certo: compare com o frasco.</p></div>`; }
    if (n.sus === D.preparo) return `<div class="alerta"><strong>Nesta lista, a ordem não indica a quantidade</strong><p>${l[0]} Nesses casos, usamos na nota a dose mais comum do ingrediente em outras fórmulas. A nota fica menos precisa.</p></div>`;
    return `<div class="alerta"><strong>Este cadastro tem cara de erro</strong><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul><p>O catálogo é preenchido por usuários. Compare com o frasco antes de confiar nesta lista.${n.sus & (D.semNotaSusp || 0) ? ' Por isso este produto ficou sem nota.' : ''}</p></div>`; }
  // como os grupos viram a nota da categoria, em uma frase com os números do próprio produto
  function comoJunta(C, c) { const ps = c.pilares;
    if (C.id === 'hidratar') { const base = (ps.umectar.nota + ps.selar.nota) / 2, extra = Math.round((c.nota - base) * 10) / 10;
      return `É a média de puxar água (${fmt(ps.umectar.nota, 1)}) e segurar a água (${fmt(ps.selar.nota, 1)})${extra >= .1 ? `, mais ${fmt(extra, 1)} por repor a barreira` : ''}.`; }
    const at = C.pilares.filter(P => ps[P.id].nota >= 1), teto = fmt(10 * (C.teto || 1), 0);
    if (!at.length) return '';
    if (C.id === 'antissinais') { const livre = P => !!P.livres && ps[P.id].det.some(d => d.livre && d.soma >= .5), L = at.filter(livre), por = 'para antissinais, só o retinol e a vitamina C, que têm a prova mais forte, podem passar disso sozinhos';
      if (at.length === 1) return `Esta fórmula age por um caminho só: ${esc(at[0].curto)}. ${livre(at[0]) ? 'O retinol e a vitamina C têm a prova mais forte e podem passar do limite dos outros.' : `Sozinho, ele chega no máximo a ${teto}: ${por}.`}`;
      return `Esta fórmula age por ${at.length} caminhos: ${esc(juntaE(at.map(P => P.curto)))}. ${L.length === at.length ? 'Eles contam inteiros' : L.length ? `${L.length > 1 ? 'Os caminhos' : 'O caminho'} ${esc(juntaE(L.map(P => P.curto)))} ${L.length > 1 ? 'contam inteiros' : 'conta inteiro'}, e cada um dos outros chega no máximo a ${teto}` : `Cada um sozinho chega no máximo a ${teto}: ${por}`}; juntos, cada um soma sobre o que falta para 10.`; }
    if (!(C.teto < 1)) return at.length > 1 ? `Esta fórmula age por ${at.length} caminhos: ${esc(juntaE(at.map(P => P.curto)))}. O maior conta inteiro, e cada outro soma só sobre o que falta para 10.` : '';
    return at.length === 1 ? `Esta fórmula age por um caminho só: ${esc(at[0].curto)}. Um caminho sozinho, por mais forte que seja, chega no máximo a ${teto}: ${C.id === 'acalmar' ? 'no eczema, tratar a inflamação e cuidar da barreira ao mesmo tempo rendeu mais que só tratar a inflamação' : C.id === 'textura' ? 'nenhum ingrediente tem, para textura, prova forte o bastante para passar disso sozinho' : `para ${esc(C.nome.toLowerCase())}, os estudos mostram que combinar ativos de caminhos diferentes rende mais que um ativo sozinho`}.`
      : `Esta fórmula age por ${at.length} caminhos: ${esc(juntaE(at.map(P => P.curto)))}. Cada caminho sozinho chega no máximo a ${teto}; juntos, cada um soma sobre o que falta para 10.`; }
  // por que a parte da dose é a que é: o marco que limita o ingrediente (só quando ele pesa na conta)
  const NOME_SLUG = new Map(ING.map(I => [I.s, I.n])); (D.notas || []).forEach(F => F.formas.forEach(f => f.slugs.forEach(s => NOME_SLUG.set(s, f.nome.split(' (')[0].toLowerCase()))));
  const nomeIng = s => esc(NOME_SLUG.get(s) || s), pc = v => fmt(v, v % 1 ? 1 : 0) + '%';
  // o que a marca informou e não entrou inteiro na nota: [ingrediente(s), alegado, usado, motivo]
  const alegaDe = (n, s) => (ALEG.get(n.i) || []).find(a => a[0] === s && a[3] !== 's');
  function doseDita(n, d) { const a = alegaDe(n, d.slug);
    if (a && a[3] === 't') return `a marca diz ${pc(a[1])}, contamos ${pc(a[2])}`;
    if (a && a[3] === 'x') return `a marca diz ${pc(a[1])}, mas de um complexo ou encapsulado: dose incerta`;
    if (a && a[3] === 'o') return `a marca diz ${pc(a[1])}, mas a lista está fora de ordem: dose incerta`;
    return d.declarada ? pc(d.declarada) + ', diz a marca' + (d.fator < 100 ? '; abaixo da dose dos estudos' : '') : d.fator >= 99 ? 'deve ter a dose dos estudos' : `estimamos ${d.fator}% da dose dos estudos`; }
  function blocoAlegado(n, L) { const l = L || []; if (!l.length) return ''; const lug = s => n.l.findIndex(g => ING[g].s === s) + 1, nm = s => esc(ING[n.l[lug(s) - 1]].n);
    const t = l.map(([s, v, u, m, md]) => m === 's' ? `A marca diz <b>${pc(v)} de vitamina C</b>. São ${s.split(' ').length} formas na lista, a primeira em ${lug(s.split(' ')[0])}º lugar. Pela posição, o mais provável é que somem perto de ${pc(Math.round(md))}, e dificilmente passam de ${pc(Math.round(u))}.`
      : m === 't' ? `A marca diz <b>${pc(v)} de ${nm(s)}</b>, que está em ${lug(s)}º lugar na lista. Nessa posição, o mais provável é ${pc(u)} ou menos. É isso que a nota conta.`
      : m === 'x' ? `A marca fala em <b>${pc(v)}</b> de um complexo ou de um ingrediente encapsulado. Isso inclui o que vem junto, então não dá para saber quanto há de ${nm(s)}. A nota trata a dose como incerta.`
      : `A marca diz <b>${pc(v)} de ${nm(s)}</b>, mas a lista não está em ordem de quantidade, então não dá para conferir. A nota trata a dose como incerta.`);
    return `<div class="orig alega"><p class="orig-t">O que a marca diz e o que a lista sugere</p>${t.map(x => `<p>${x}</p>`).join('')}${l.some(a => a[3] !== 'x') ? '<p>Não prova que a marca esteja errada: ela pode contar o peso da matéria-prima inteira, e a lista do cadastro pode estar fora de ordem.</p>' : ''}</div>`; }
  function motivoDose(d) { if (d.declarada || d.semProva || d.complexo) return '';
    if (d.semTipica) return 'A posição nesta lista não indica a quantidade, e poucas fórmulas o usam para comparar: contamos sempre 30% da dose dos estudos.';
    if (d.tipica) return 'A posição nesta lista não indica a quantidade: contamos a dose mais comum dele em outras fórmulas.';
    if (d.abaixo && d.abaixo === d.slug) return 'Quase nunca passa de 1% em cosmético, em qualquer lugar da lista.';
    if (d.abaixo) return `Vem depois de ${nomeIng(d.abaixo)}: daí para baixo, quase tudo tem menos de 1%.`;
    const med = NF.DOSE.a * Math.pow(d.pos, -NF.DOSE.b), l = [];
    if (d.teto && d.teto <= med * 2 && d.teto < 100 / d.pos) l.push(`vem depois de ${nomeIng(d.tetoPor)}, então não passa de ${pc(d.teto)}`);
    if (d.piso) l.push(`vem antes de ${nomeIng(d.pisoPor)}, então tem pelo menos ${pc(d.piso)}`);
    const s = l.join('; '); return s ? s[0].toUpperCase() + s.slice(1) + '.' : ''; }
  // limpeza: suavidade do sistema de tensoativos (a conta é a de nota.js; as famílias vêm de duas fichas às cegas)
  const LIMP = NF && NF.criaLimpeza && D.limpeza ? NF.criaLimpeza(D.limpeza) : null, TENS_ING = new Map();
  if (LIMP) D.limpeza.formas.forEach((f, k) => f.ing.forEach(g => TENS_ING.set(g, k)));
  const provaTxt = p => p >= 5 ? 'dois ou mais estudos em pessoas, com comparação direta' : p === 4 ? 'um estudo em pessoas, com comparação direta' : p === 3 ? 'dados em pessoas, mas sem comparação direta' : p === 2 ? 'só testes de laboratório' : 'sem dado: nota posta por semelhança química';
  function blocoLimpeza(n) { if (!LIMP || D.tipos[n.t] !== 'Limpeza' || n.sus & ((D.semNotaSusp || 0) | 8)) return '';
    const r = LIMP.avalia(n.l.map(g => ING[g].s), 'Limpeza', !!(n.sus & D.preparo)), L = D.limpeza, q = L.resumo, nm = d => L.formas[d.forma].nome.split(' (')[0];
    let h = '<h4>Suavidade da limpeza <a class="rasc" href="#notas" title="O que isso quer dizer">rascunho</a></h4>';
    const peq = r.det.filter(d => !d.peso);
    if (r.semEspuma) return h + `<p class="dica">Este produto não tem tensoativo de espuma em quantidade que conte: limpa por óleo, emulsão ou micelas. Fica fora desta escala, que só compara tensoativos de espuma.${peq.length ? ' Abaixo da linha do 1%, tem ' + esc(juntaE(peq.map(nm))).toLowerCase() + '.' : ''}</p>`;
    if (r.pouca) return h + `<p class="dica">Este produto tem pouco tensoativo de espuma: ${esc(juntaE(r.conta.map(d => nm(d).split(' (')[0].toLowerCase() + ' na ' + d.pos + 'ª posição')))}. Com tão pouco, a suavidade depende mais do resto da fórmula, e ele fica fora desta escala.</p>`;
    const frase = r.nota > q.q75 ? 'no quarto mais suave dos produtos de limpeza' : r.nota > q.q50 ? 'acima do meio dos produtos de limpeza' : r.nota === q.q50 ? 'bem no meio dos produtos de limpeza' : r.nota >= q.q25 ? 'abaixo do meio dos produtos de limpeza' : 'entre os menos suaves dos produtos de limpeza';
    h += '<div class="nfs">' + linhaNota('nfl', 'Suavidade', r.nota, frase, 'ver por quê', false);
    h += '<p class="nfC">É a média das famílias de tensoativo que estão acima da linha do 1%, pesada pela quantidade típica de cada posição da lista. A escala vai do lauril sulfato de sódio, o irritante de referência dos testes de pele (0), à água (10).</p><div class="pl">';
    r.conta.forEach(d => { const f = L.formas[d.forma];
      h += `<button type="button" class="in" data-g="${n.l[d.pos - 1]}"><span class="inN">${esc(nm(d))}</span><span class="inS">${fmt(d.nota, 1)}</span><span class="inM">${d.pos}º da lista · pesa ${fmt(Math.round(d.parte * 100))}% na conta${f.prova <= 2 ? ' · nota provisória' : ''}</span>${d.feito ? '<span class="inM">Sabão feito na própria fórmula, com ácido graxo e soda ou potassa.</span>' : ''}${f.aviso ? `<span class="inM">${esc(f.aviso)}</span>` : ''}${f.alergia && f.alergia.tem ? '<span class="inM inC">Cuidado: há relatos de alergia de contato</span>' : ''}</button>`; });
    if (peq.length) h += `<p class="plR">Em quantidade pequena demais para contar: ${esc(juntaE(peq.map(nm))).toLowerCase()}.</p>`;
    if (r.provisoria) h += '<p class="plR">Mais da metade desta nota vem de famílias sem estudo em pessoas.</p>';
    return h + '</div><p class="plR plV">O rótulo não traz o pH nem a concentração total de tensoativo, e os dois pesam na suavidade.</p></div></details></div>'; }
  function blocoTens(g) { if (!LIMP || !TENS_ING.has(g)) return ''; const f = D.limpeza.formas[TENS_ING.get(g)];
    let h = '<h4>Suavidade como tensoativo de limpeza <a class="rasc" href="#notas" title="O que isso quer dizer">rascunho</a></h4><div class="nfs">' + linhaNota('nft', esc(f.nome), f.nota, provaTxt(f.prova), 'ver detalhes', true);
    h += `<p class="nfC">A escala vai do lauril sulfato de sódio, o irritante de referência dos testes de pele (0), à água (10). Costuma entrar na fórmula como tensoativo ${f.papel === 'apoio' ? 'de apoio, em quantidade menor' : 'principal'}; lidera ${fmt(f.lidera)} produtos de limpeza do catálogo.</p>`;
    if (f.pros.length) h += '<p class="pc"><strong>A favor</strong></p><ul class="pcl">' + f.pros.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>';
    if (f.contras.length) h += '<p class="pc"><strong>Contra</strong></p><ul class="pcl">' + f.contras.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>';
    if (f.alergia && f.alergia.tem) h += `<p class="selo">Cuidado, que não entra na nota: ${esc(f.alergia.texto)}</p>`;
    if (f.aviso) h += `<p class="selo">${esc(f.aviso)}</p>`;
    if (f.sabao && f.ph) h += `<p class="selo">${esc(f.ph)}</p>`;
    if (f.fontes.length) h += `<p class="dica">Fontes: ${f.fontes.map((u, k) => `<a href="${esc(u)}" target="_blank" rel="noopener">${k + 1}</a>`).join(', ')}.</p>`;
    return h + '</div></details></div><p class="dica">A nota compara famílias de tensoativo. No frasco, a suavidade também depende do pH e da quantidade.</p>'; }
  // pele sensível: não é nota, é a contagem do que a lista traz e que regulador manda declarar ou restringe por alergia
  // cuidados de uso: calculados na hora, a partir da lista (nota.js, cuidadoUso)
  const USO = new Map(); function usoDe(n) { let u = USO.get(n.i); if (!u) { u = NF && NF.cuidadoUso ? NF.cuidadoUso(n.l.map(g => ING[g].s), CONC.get(n.i) || {}, n.n, D.tipos[n.t]) : { gravidez: [], noite: [], sol: [], irrita: [] }; USO.set(n.i, u); } return u; }
  function blocoUso(n) { const u = usoDe(n), l = [], lk = x => juntaE(x.map(([k, nome]) => `<button type="button" class="lk" data-g="${n.l[k]}">${esc(nome)}</button>`)), prot = D.tipos[n.t] === 'Protetor solar';
    if (u.gravidez.length) { const ret = u.gravidez.filter(x => x[2] === 'ret'), so = ret.length === u.gravidez.length;
      l.push(`<b>Gravidez:</b> evite. Leva ${lk(u.gravidez)}${so ? `, ${ret.length > 1 ? 'que são retinoides' : 'que é um retinoide'} (derivado da vitamina A)` : ''}, e a <a href="https://www.aad.org/public/everyday-care/skin-care-secrets/routine/pregnancy-skin-care" target="_blank" rel="noopener">Academia Americana de Dermatologia</a> orienta não usar ${so ? 'retinoides' : ret.length ? 'retinoides nem hidroquinona' : 'hidroquinona'} nessa fase. Se você está tentando engravidar ou amamentando, fale antes com quem acompanha você.`); }
    if (!prot && (u.noite.length || u.sol.length)) l.push(`<b>Sol:</b> ${u.noite.length ? `leva ${lk(u.noite)}, que dermatologistas costumam indicar à noite, com protetor solar durante o dia. ` : ''}${u.sol.length ? `${u.noite.length ? 'Leva também' : 'leva'} ${lk(u.sol)}, que deixa a pele mais sensível ao sol: a <a href="https://www.fda.gov/cosmetics/cosmetic-ingredients/alpha-hydroxy-acids" target="_blank" rel="noopener">FDA</a> recomenda protetor durante o uso e por uma semana depois.` : ''}`);
    return l.length ? `<div class="alerta uso"><strong>Antes de usar</strong><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul></div>` : ''; }
  const SENS = D.sensivel || null, FICA = new Set(['Hidratante', 'Sérum', 'Protetor solar', 'Olhos', 'Lábios', 'Tônico e água', 'Desodorante']);
  const nomeCurto = g => ING[g].n.split('/')[0].split(' (')[0].trim();
  function blocoSensivel(n) { if (!SENS) return '';
    const de = c => n.l.map((g, k) => [g, k]).filter(([g, k]) => ING[g].se === c && (c !== 5 || k < 5)), cl = c => SENS.classes.find(x => x.id === c);
    const pf = de(1), al = n.sb & 32 ? [] : de(2), bz = n.sb & 32 ? de(2) : [], mi = de(3), fo = de(4), ac = de(5), linhas = [];
    const lk = l => juntaE(l.map(([g]) => `<button type="button" class="lk" data-g="${g}">${esc(nomeCurto(g))}</button>`));
    if (pf.length) linhas.push(['Perfume', `Na ${pf[0][1] + 1}ª posição de ${n.q}. ${esc(cl(1).texto)}${al.length ? '' : n.mk === 1 ? ' Este rótulo segue o padrão dos EUA, que não exige listar os alérgenos do perfume.' : ' Este rótulo não detalha os alérgenos do perfume.'}`]);
    if (al.length) linhas.push([al.length === 1 ? 'Alérgeno de perfume' : `${al.length} alérgenos de perfume`, `${lk(al)}. ${al.length === 1 ? 'É uma substância' : 'São substâncias'} de perfume que a União Europeia manda escrever pelo nome, por ser${al.length === 1 ? '' : 'em'} causa conhecida de alergia de contato.${al.some(([g]) => ING[g].s === 'benzyl-alcohol') ? ' O álcool benzílico também é usado como conservante.' : ''}${pf.length ? '' : ' Não há “parfum” na lista: aqui elas vêm de óleo essencial, de extrato ou de outra função na fórmula.'}`]);
    if (mi.length) linhas.push(['Conservante', `${lk(mi)}. ${esc(cl(3).texto)}${FICA.has(D.tipos[n.t]) ? ' Este é um produto que fica na pele.' : ''}`]);
    if (fo.length) linhas.push(['Libera formol', `${lk(fo)}. ${esc(cl(4).texto)}`]);
    if (bz.length) linhas.push(['Álcool benzílico', `Na ${bz[0][1] + 1}ª posição de ${n.q}. É um conservante comum, que também está na lista de alérgenos de perfume da União Europeia. Sem perfume na fórmula, aqui ele deve estar como conservante; alergia a ele é rara.`]);
    if (ac.length) linhas.push(['Álcool', `Na ${ac[0][1] + 1}ª posição de ${n.q}. ${esc(cl(5).texto)}`]);
    const serio = pf.length + al.length + mi.length + fo.length;
    let h = '<h4>Para pele sensível</h4>';
    const irr = usoDe(n).irrita.map(x => x[1]);
    if (!serio) h += `<div class="orig"><p class="orig-t">Sem perfume e sem os conservantes que mais dão alergia<span>Também não há alérgeno de perfume declarado na lista.</span></p>${n.q < 8 || n.sus ? '<p>A lista deste cadastro é curta ou tem cara de erro: confira no frasco.</p>' : ''}</div>`;
    h += linhas.map(([t, x]) => `<div class="regra sens"><b>${t}</b><span>${x}</span></div>`).join('');
    if (irr.length) h += `<div class="regra sens"><b>Pode arder</b><span>${serio ? 'Leva' : 'Mas leva'} ${esc(juntaE(irr))}, que ${irr.length > 1 ? 'costumam' : 'costuma'} arder, ressecar ou descamar no começo.</span></div>`;
    return h + `<p class="dica">É uma contagem do que a lista traz, não uma nota. A nota geral, quando existe, desconta uma parte. ${serio ? 'A maioria das pessoas usa esses ingredientes sem problema; o quadro serve para quem tem pele sensível ou alergia conhecida.' : 'Não garante que o produto não irrite: óleos essenciais fora da lista da União Europeia, por exemplo, não entram.'}</p>`; }
  function blocoSensIng(g) { const c = SENS && ING[g].se ? SENS.classes.find(x => x.id === ING[g].se) : null; if (!c) return '';
    return `<div class="orig"><p class="orig-t">Para pele sensível<span>${esc(c.nome)}</span></p><p>${esc(c.texto)}</p>${c.id === 2 ? `<p>${esc(SENS.limite)}</p>` : ''}</div>`; }
  const REMEDIO = { adapalene: 'adapaleno', tretinoin: 'tretinoína', hydroquinone: 'hidroquinona', clindamycin: 'clindamicina', 'clindamycin-phosphate': 'clindamicina' };
  // nota geral: a posição já vem calculada (precisa do catálogo inteiro); a conta que a ficha mostra é refeita aqui com as regras de nota.js
  const SEMGERAL = { 1: 'Protetor solar não recebe nota geral. O que mais importa nele é quanto protege, e a lista de ingredientes não diz isso.', 2: 'Este produto leva vários filtros solares. O que mais importa nele é quanto protege, e a lista de ingredientes não diz isso.',
    3: 'A lista deste cadastro tem um problema, descrito no aviso no alto da ficha. Uma nota geral aqui seria comparação injusta.', 5: 'Nenhuma nota desta fórmula chegou a 1. Pode ser um produto com outra finalidade, que esta página não avalia.', 6: 'A fórmula contém remédio, e as notas daqui só cobrem ingredientes cosméticos.', 7: 'Este produto não tem nota de suavidade, que é a base da nota geral na limpeza.' };
  function blocoGeral(n) { if (!NF || !NF.GERAL || !D.geralR) return ''; const t = D.tipos[n.t], cab = '<h4>Nota geral <a class="rasc" href="#notas" title="O que isso quer dizer">rascunho</a></h4>';
    if (n.gp === -4 && t === 'Outros') return `${cab}<p class="dica gerS">Não identificamos o tipo deste produto, e a nota geral só compara produtos do mesmo tipo.</p>`;
    if (n.ge < 0) return SEMGERAL[-n.gp] ? `${cab}<p class="dica gerS">${SEMGERAL[-n.gp]}</p>` : '';
    const limp = t === 'Limpeza', nome = NF.GERAL.tipos[t], tot = (D.geralR.por.find(p => p[0] === t) || [])[1], ds = NF.descontos(n.sb, limp), pct = Math.floor(n.gp * 10 + 1e-6), NM = c => esc((MOTOR.categorias.find(C => C.id === c) || {}).nome || c);
    let como; if (limp) como = `Na limpeza, a comparação usa a nota de suavidade, que aqui é ${fmt(n.nl, 1)}.`;
    else { const e = NF.eficacia({ hidratar: n.nh, manchas: n.nm, acne: n.na, antissinais: n.ns, acalmar: n.nc, textura: n.nx });
      como = `Pesa 70% a nota mais alta da fórmula (${NM(e.melhor)}, ${fmt(e.notaMelhor, 1)}) e 30% ${e.outro && e.notaOutro > 0 ? `a mais alta do outro grupo (${NM(e.outro)}, ${fmt(e.notaOutro, 1)})` : 'o outro grupo de notas, que aqui ficou em zero'}. Um grupo trata: manchas, acne, antissinais e textura. O outro cuida: hidratar e acalmar.`; }
    return `${cab}<div class="nfs ger">${linhaNota('nfg', `Entre os ${esc(nome)}`.replace('Entre os máscaras', 'Entre as máscaras'), n.ge, `${pct ? `à frente de ${pct}% das ${fmt(tot)} fórmulas do tipo` : `entre as últimas das ${fmt(tot)} fórmulas do tipo`}${ds.length ? ', menos os avisos' : ''}`, 'ver a conta', false)}`
      + `<div class="gerC"><div><span>Posição entre ${limp ? 'os produtos de limpeza' : t === 'Máscara' ? 'as máscaras' : `os ${esc(nome)}`}</span><b>${fmt(n.gp, 1)}</b></div>${ds.map(d => `<div><span>${esc(d.nome)}</span><b>−${fmt(d.v, d.v * 10 % 1 ? 2 : 1)}</b></div>`).join('')}<div class="gerT"><span>Nota geral</span><b>${fmt(n.ge, 1)}</b></div></div>`
      + `<p class="nfC">${como}</p><p class="plR plV">${ds.length ? `O tamanho dos descontos é escolha nossa.${limp ? ' Em produto de enxaguar, eles valem a metade.' : ''} ` : 'Nenhum aviso que desconte. '}A nota compara listas de ingredientes. Não diz se o produto serve para a sua pele, e diferenças de menos de 1 ponto não querem dizer nada.</p></div></details></div>`; }
  function blocoNotas(n) { const r = notasDe(n); if (!r) return ''; const com = MOTOR.categorias.filter(C => r[C.id].nota >= 1), quase = MOTOR.categorias.filter(C => r[C.id].nota != null && r[C.id].nota < 1), sem = MOTOR.categorias.filter(C => r[C.id].nota == null); if (!com.length && !quase.length && !n.l.some(g => REMEDIO[ING[g].s])) return '';
    const nomes = l => esc(juntaE(l.map(d => D.notas[d.fam].formas[d.forma].nome)));
    let h = '<h4>Notas da fórmula <a class="rasc" href="#notas" title="O que isso quer dizer">rascunho</a></h4><div class="nfs">';
    com.forEach(C => { const c = r[C.id], junta = comoJunta(C, c), vazios = [];
      h += linhaNota('nfp', esc(C.nome), c.nota, FRASE(C.id, c.nota), 'ver por quê', false) + (junta ? `<p class="nfC">${junta}</p>` : '');
      C.pilares.forEach(P => { const p = c.pilares[P.id]; if (!p.det.length) { vazios.push(P.curto); return; }
        const conta = p.det.filter(d => d.soma >= .1), ver = conta.slice(0, 5), mais = conta.slice(5), baixa = p.det.filter(d => d.soma < .1 && !d.semProva && d.fator < 30), cheio = p.det.filter(d => d.soma < .1 && !d.semProva && d.fator >= 30), semP = p.det.filter(d => d.semProva);
        h += `<div class="pl"><div class="plH"><span>${esc(P.nome)}</span><b>${fmt(p.nota, 1)}</b></div>`;
        ver.forEach(d => { const f = D.notas[d.fam].formas[d.forma];
          h += `<button type="button" class="in" data-g="${n.l[d.pos - 1]}"><span class="inN">${esc(f.nome)}</span><span class="inS">+${fmt(d.soma, 1)}</span><span class="inM">${d.pos}º da lista · nota ${fmt(f.nota, 1)} · ${doseDita(n, d)}</span>${motivoDose(d) ? `<span class="inM">${motivoDose(d)}</span>` : ''}${cuidados(f).length ? `<span class="inM inC">Cuidado: ${cuidados(f).join(' · ')}</span>` : ''}</button>`; });
        if (mais.length) h += `<p class="plR">Outros ${mais.length} somam +${fmt(mais.reduce((s, d) => s + d.soma, 0), 1)}.</p>`;
        if (cheio.length) h += `<p class="plR">Também ${cheio.length === 1 ? 'está' : 'estão'} em dose que conta, mas o grupo já chegou ao teto da nota: ${nomes(cheio)}.</p>`;
        if (baixa.length) h += `<p class="plR">Dose provável baixa demais para contar: ${nomes(baixa)}.</p>`;
        if (semP.length) h += `<p class="plR">Ainda sem prova em pessoas: ${nomes(semP)}.</p>`;
        h += '</div>'; });
      if (vazios.length) h += `<p class="plR plV">${C.caminhos ? 'Caminhos que esta fórmula não usa' : 'Sem ingrediente com nota'}: ${esc(vazios.join(', '))}.</p>`;
      if (C.id === 'acne') h += '<p class="plR plV">Acne moderada ou grave se trata com médico: os remédios mais comprovados não são cosméticos.</p>';
      if (C.id === 'antissinais' && D.tipos[n.t] === 'Protetor solar') h += '<p class="plR plV">Este é um protetor solar. O filtro é o antissinais mais comprovado que existe, e não entra nesta nota.</p>';
      if (C.id === 'acalmar') { const t = [n.sb & 1 && 'perfume', n.sb & 2 && 'alérgeno de perfume', n.sb & 4 && 'conservante que mais dá alergia', n.sb & 8 && 'conservante que libera formol'].filter(Boolean);
        if (t.length) h += `<p class="plR plV">Atenção se a sua pele é sensível: esta fórmula também tem ${esc(juntaE(t))}. A nota não desconta isso; o quadro de pele sensível mostra.</p>`;
        const irr = usoDe(n).irrita.map(x => x[1]); if (irr.length) h += `<p class="plR plV">Tem calmantes, mas também ${esc(juntaE(irr))}, que ${irr.length > 1 ? 'podem' : 'pode'} irritar. A nota não desconta isso.</p>`;
        h += '<p class="plR plV">Alguns cremes para dermatite foram testados inteiros. A nota só soma ingredientes e pode ficar abaixo do que o creme merece.</p><p class="plR plV">Rosácea, dermatite e coceira que não passa se tratam com médico.</p>'; }
      if (C.id === 'textura') { const ps = c.pilares, e = ps.esfolia.nota >= 1, r = ps.retinoide.nota >= 1, nx = n.n.match(/(?:aha|bha|pha|lha|glycolic|lactic)\D{0,14}(\d\d)(?!\d|\s*(?:days|ml|g\b))|(\d\d)\s*%\s*(?:aha|glycolic|lactic)/i), pc2 = nx ? +(nx[1] || nx[2]) : 0;
        if (e && (D.tipos[n.t] === 'Máscara' || /peeling solution/i.test(n.n))) h += '<p class="plR plV">Os estudos desta nota são de produto que fica na pele e se usa todo dia. Peeling e máscara de enxaguar podem render menos do que a nota mostra.</p>';
        if (e && pc2 > 10) h += '<p class="plR plV">Este produto parece ter mais de 10% de ácidos. Em 2001, um parecer da Anvisa recomendou, para os ácidos do tipo do glicólico, até 10%, com pH de 3,5 ou mais. O rótulo não traz o pH. Mais ácido também irrita mais.</p>';
        if (e && r) h += '<p class="plR plV">Esfoliante e retinoide na mesma fórmula tendem a irritar mais. A nota não desconta isso.</p>';
        if (r) h += '<p class="plR plV">Achamos poucos estudos de retinoide cosmético que mediram textura, e por isso ele pesa menos aqui do que em antissinais.</p>';
        if (e || r) h += '<p class="plR plV">Esfoliantes e retinoides pedem protetor solar durante o dia.</p>'; }
      h += '</div></details>'; });
    h += '</div>';
    const rem = n.l.map(g => ING[g].s).filter(s => REMEDIO[s]); if (rem.length) h += `<p class="dica">Contém ${esc(juntaE(rem.map(s => REMEDIO[s])))}, que é remédio: as notas daqui só cobrem ingredientes cosméticos.</p>`;
    if (quase.length) h += `<p class="dica">Nota abaixo de 1 para ${esc(juntaE(quase.map(C => C.nome.toLowerCase())))}: há ingrediente com nota, mas em dose baixa demais para contar.</p>`;
    if (sem.length) h += `<p class="dica">Sem ingrediente com nota para ${esc(juntaE(sem.map(C => C.nome.toLowerCase())))}.</p>`;
    return h + '<p class="selo">Como ler: cada ingrediente soma a nota dele (quanto há de prova em pessoas e se ele chega aonde age) vezes a parte da dose dos estudos que o produto deve ter. Menos de metade dessa dose não conta. A quantidade é estimada pela posição no rótulo e pelos marcos da lista: porcentagens informadas pela marca que cabem na lista, tetos legais e os ingredientes que quase nunca passam de 1%. Ser instável ou irritar não baixa a nota: aparece como cuidado ao lado do ingrediente. A nota olha só a lista de ingredientes. Não mede textura nem como o produto se sai na sua pele, e ainda não foi revista por dermatologista ou formulador.</p>'; }
  const apelido = g => APELIDO[ING[g].s] || '';
  const ap = g => apelido(g) ? ` <small class="ap">${esc(apelido(g))}</small>` : '';
  const palavra = v => v >= .9 ? 'quase idênticas' : v >= .7 ? 'muito parecidas' : v >= .45 ? 'parecidas em parte' : v >= .2 ? 'pouco em comum' : 'quase nada em comum';
  const legFamilias = () => '<span>cor do fundo:</span>' + D.familias.map((f, k) => `<span><i class="sw" style="background:var(--t${k + 1});outline:1px solid var(--line-2)"></i>${esc(f.toLowerCase())}</span>`).join('');
  function amostra(c, q) { const l = NOS.filter(n => n.c === c && temFoto(n.i)); if (!l.length) return []; const cx = D.clusters[c].rot[0], cy = D.clusters[c].rot[1]; const esc0 = [l.reduce((a, n) => (n.x - cx) ** 2 + (n.y - cy) ** 2 < (a.x - cx) ** 2 + (a.y - cy) ** 2 ? n : a)]; while (esc0.length < Math.min(q + 1, l.length)) { let best = null, bd = -1; for (const n of l) { let d = 1e9; for (const e of esc0) d = Math.min(d, (n.x - e.x) ** 2 + (n.y - e.y) ** 2); if (d > bd) { bd = d; best = n; } } esc0.push(best); } return esc0.slice(1).map(n => n.i); }
  const regioes = rx => D.clusters.filter(k => rx.test(k.curto) || rx.test(k.nome)).map(k => k.c);
  // a vitrine da farmácia: os mesmos produtos, arrumados por tipo em prateleiras, com algumas embalagens à mostra
  function vitrine() { const estreito = innerWidth < 860;
    const GR = [['Limpeza', ['Limpeza']], ['Séruns, tônicos e máscaras', ['Sérum', 'Tônico e água', 'Máscara', 'Olhos']], ['Hidratantes', ['Hidratante', 'Lábios']], ['Protetores solares', ['Protetor solar']], ['Maquiagem, cabelo e outros', ['Maquiagem', 'Cabelo', 'Desodorante', 'Outros']]];
    const tipoG = new Map(); GR.forEach(([, ts], g) => ts.forEach(t => tipoG.set(D.tipos.indexOf(t), g)));
    const ng = GR.length, alt = 1 / ng, lay = new Float32Array(2 * N), porG = GR.map(() => []), fotos = [], cont = [];
    NOS.forEach(n => porG[tipoG.get(n.t) ?? ng - 1].push(n));
    porG.forEach((l, g) => { l.sort((a, b) => a.m - b.m || a.i - b.i); cont.push(l.length); const comFoto = l.filter(n => temFoto(n.i)), q = Math.min(comFoto.length, estreito ? 6 : 10), esc0 = new Map();
      for (let k = 0; k < q; k++) esc0.set(comFoto[Math.floor((k + .5) * comFoto.length / q)].i, k);
      l.forEach((n, j) => { if (esc0.has(n.i)) { lay[2 * n.i] = .05 + .9 * (esc0.get(n.i) + .5) / q; lay[2 * n.i + 1] = g * alt + alt * .65; fotos.push(n.i); } else { lay[2 * n.i] = .02 + .96 * (j + .5) / l.length; lay[2 * n.i + 1] = g * alt + alt * (.27 + .1 * acaso(n.i)); } }); });
    const sel = new Set(fotos), hpx = $('#palco').clientHeight || 500;
    return { esticar: true, layout: lay, pad: { l: 10, r: 10, t: 2, b: 6 }, fotos, fotoTam: Math.max(26, Math.min(60, hpx / ng * .42)), estilo: n => sel.has(n.i) ? [0, .9, 1] : [0, .3, .7],
      fundo(m, c) { for (let g = 0; g < ng; g++) { const y = m.pj.oy + (g * alt + alt * .87) * m.pj.ky; c.fillStyle = COR.ink; c.fillRect(m.pj.ox, y, m.pj.kx, 4); c.fillStyle = COR.n[1]; c.fillRect(m.pj.ox, y + 4, m.pj.kx, 5); } },
      frente(m, c) { for (let g = 0; g < ng; g++) { const y = m.pj.oy + g * alt * m.pj.ky + 11; m.texto(GR[g][0].toUpperCase(), m.pj.ox + 4, y, { peso: 700, tam: 11.5 }); m.texto(fmt(cont[g]) + ' produtos', m.pj.ox + m.pj.kx - 4, y, { al: 'right', tam: 11.5, cor: COR.muted }); } } }; }
  const peso = k => 1 / Math.sqrt(k + 1);
  function sem(a, b) { const wa = new Map(); let ta = 0, tb = 0, c = 0; a.l.forEach((i, k) => { wa.set(i, peso(k)); ta += peso(k); }); b.l.forEach((i, k) => { tb += peso(k); if (wa.has(i)) c += Math.min(peso(k), wa.get(i)); }); return c / (ta + tb - c); }
  const acaso = i => { let t = (i + 1) * 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const acaso2 = i => acaso(i * 7 + 3);
  function nomeCluster(c, longo) { const k = D.clusters[c]; return (longo ? k.nome : k.curto) || k.nome || D.tipos[k.tipos[0][0]]; }

  function cores() { const cs = getComputedStyle(document.documentElement), g = n => cs.getPropertyValue(n).trim(); return { bg: g('--bg'), ink: g('--ink'), ink2: g('--ink-2'), muted: g('--muted'), line: g('--line'), line2: g('--line-2'), t: [1, 2, 3, 4, 5, 6, 7].map(k => g('--t' + k)), n: [g('--n1'), g('--n2')], card: g('--card'), a: [g('--dot'), g('--a1'), g('--a2'), g('--a3'), g('--ink')], label: g('--canvas') }; }
  let COR = cores();

  // ------------------------------------------------------------------ palco
  class Mapa {
    constructor(cv, o = {}) {
      this.cv = cv; this.ctx = cv.getContext('2d'); this.o = o; this.W = 0; this.H = 0;
      this.x = new Float32Array(N); this.y = new Float32Array(N); this.sx = new Float32Array(N); this.sy = new Float32Array(N); this.tx = new Float32Array(N); this.ty = new Float32Array(N);
      this.al = new Float32Array(N); this.sal = new Float32Array(N); this.tal = new Float32Array(N); this.rr = new Float32Array(N).fill(1); this.srr = new Float32Array(N); this.trr = new Float32Array(N).fill(1);
      this.cor = new Uint8Array(N); this.anel = new Uint8Array(N); this.pj = { ox: 0, oy: 0, kx: 1, ky: 1 }; this.spj = null; this.tpj = null; this.regA = 0; this.sreg = 0; this.treg = 0; this.c = null; this.t = 1; this.zoomU = null; this.sel = -1;
      NOS.forEach(n => { this.x[n.i] = n.x; this.y[n.i] = n.y; });
      new ResizeObserver(() => this.resize()).observe(cv);
      cv.addEventListener('pointermove', e => this.hover(e)); cv.addEventListener('pointerleave', () => tip(null));
      cv.addEventListener('click', e => { const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, cx = (this.caixas || []).find(b => mx >= b[0] && mx <= b[0] + b[2] && my >= b[1] && my <= b[1] + b[3]); if (cx && o.onRegiao) return o.onRegiao(cx[4]); const i = this.perto(e); if (o.onPick && i >= 0) o.onPick(i); else if (i < 0 && o.onVazio) o.onVazio(); });
      if (o.interativo) this.gestos();
    }
    resize() { const r = this.cv.getBoundingClientRect(); if (!r.width || !r.height) return; const d = Math.min(2, devicePixelRatio || 1); this.W = r.width; this.H = r.height; this.cv.width = Math.round(r.width * d); this.cv.height = Math.round(r.height * d); this.d = d; if (this.c) { this.tpj = this.alvoPj(this.c); if (this.t >= 1) this.pj = { ...this.tpj }; } this.draw(); }
    caixa(x0, y0, x1, y1, pad) { const w = this.W - pad.l - pad.r, h = this.H - pad.t - pad.b, k = Math.min(w / Math.max(1e-6, x1 - x0), h / Math.max(1e-6, y1 - y0)); return { kx: k, ky: k, ox: pad.l + w / 2 - (x0 + x1) / 2 * k, oy: pad.t + h / 2 - (y0 + y1) / 2 * k }; }
    alvoPj(c) {
      if (c.esticar) { const p = c.pad || { l: 12, r: 14, t: 10, b: 30 }; return { ox: p.l, oy: p.t, kx: this.W - p.l - p.r, ky: this.H - p.t - p.b }; }
      const pad = { l: 14, r: c.zonas && this.W < 600 ? 58 : 14, t: 14, b: 14 };   // com zonas, os botões do canto não podem tapar os números
      if (c.foco && c.foco.length) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const i of c.foco) { x0 = Math.min(x0, NOS[i].x); x1 = Math.max(x1, NOS[i].x); y0 = Math.min(y0, NOS[i].y); y1 = Math.max(y1, NOS[i].y); } const mg = c.focoMargem ?? .35, m = Math.max(18, (x1 - x0) * mg, (y1 - y0) * mg); return this.caixa(x0 - m, y0 - m, x1 + m, y1 + m, pad); }
      const p = this.caixa(0, 0, D.larg, D.alt, pad);
      if (this.zoomU) { const z = this.zoomU; return { kx: p.kx * z.k, ky: p.ky * z.k, ox: this.W / 2 - z.cx * p.kx * z.k, oy: this.H / 2 - z.cy * p.ky * z.k }; }
      return p;
    }
    cena(c, imediato) { this.toque();
      this.c = c; if (!this.W) { const r = this.cv.getBoundingClientRect(); this.W = r.width; this.H = r.height; }
      for (let i = 0; i < N; i++) {
        this.sx[i] = this.x[i]; this.sy[i] = this.y[i]; this.sal[i] = this.al[i]; this.srr[i] = this.rr[i];
        if (c.layout) { this.tx[i] = c.layout[2 * i]; this.ty[i] = c.layout[2 * i + 1]; } else { this.tx[i] = NOS[i].x; this.ty[i] = NOS[i].y; }
        const e = c.estilo ? c.estilo(NOS[i]) : [0, .8, 1]; this.cor[i] = e[0]; this.tal[i] = e[1]; this.trr[i] = e[2] || 1; this.anel[i] = e[3] ? 1 : 0;
      }
      this.spj = { ...this.pj }; this.tpj = this.alvoPj(c); this.sreg = this.regA; this.treg = c.regioes ? 1 : 0;
      // quando o palco troca de "espaço" (mapa <-> gráfico), os pontos viajam em coordenadas de tela
      this.troca = !!this.ultEst !== !!c.esticar; this.ultEst = !!c.esticar;
      if (this.troca) for (let i = 0; i < N; i++) { this.sx[i] = this.spj.ox + this.sx[i] * this.spj.kx; this.sy[i] = this.spj.oy + this.sy[i] * this.spj.ky; }
      if (imediato || reduz) { this.t = 1; this.fim(); this.draw(); return; }
      this.t = 0; const t0 = performance.now(), dur = c.dur || 850;
      cancelAnimationFrame(this.raf);
      const passo = now => { this.t = Math.min(1, (now - t0) / dur); const e = this.t < .5 ? 4 * this.t ** 3 : 1 - (-2 * this.t + 2) ** 3 / 2;
        for (let i = 0; i < N; i++) { this.al[i] = this.sal[i] + (this.tal[i] - this.sal[i]) * e; this.rr[i] = this.srr[i] + (this.trr[i] - this.srr[i]) * e;
          if (this.troca) { const ax = this.tpj.ox + this.tx[i] * this.tpj.kx, ay = this.tpj.oy + this.ty[i] * this.tpj.ky; this.x[i] = this.sx[i] + (ax - this.sx[i]) * e; this.y[i] = this.sy[i] + (ay - this.sy[i]) * e; }
          else { this.x[i] = this.sx[i] + (this.tx[i] - this.sx[i]) * e; this.y[i] = this.sy[i] + (this.ty[i] - this.sy[i]) * e; } }
        if (this.troca) this.pj = { ox: 0, oy: 0, kx: 1, ky: 1 }; else for (const k of ['ox', 'oy', 'kx', 'ky']) this.pj[k] = this.spj[k] + (this.tpj[k] - this.spj[k]) * e;
        this.regA = this.sreg + (this.treg - this.sreg) * e; this.fase = e;
        if (this.t >= 1) this.fim(); this.draw(); if (this.t < 1) this.raf = requestAnimationFrame(passo); };
      this.raf = requestAnimationFrame(passo);
    }
    fim() { for (let i = 0; i < N; i++) { this.x[i] = this.tx[i]; this.y[i] = this.ty[i]; this.al[i] = this.tal[i]; this.rr[i] = this.trr[i]; } this.pj = { ...this.tpj }; this.regA = this.treg; this.fase = 1; this.troca = false; }
    P(x, y) { return [this.pj.ox + x * this.pj.kx, this.pj.oy + y * this.pj.ky]; }
    raio() { const base = Math.max(1.15, Math.min(3.1, Math.sqrt(this.W * this.H / N) * .17)); if (this.c && this.c.esticar) return base * .9; const fit = Math.min((this.W - 28) / D.larg, (this.H - 28) / D.alt); return base * Math.max(1, Math.min(3.2, Math.sqrt(this.pj.kx / fit))); }
    texto(t, x, y, o = {}) { const c = this.ctx; c.font = `${o.peso || 500} ${o.tam || 12.5}px ${COR.label}`; c.textAlign = o.al || 'left'; c.textBaseline = o.base || 'middle'; if (o.halo !== false) { c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = COR.card; c.strokeText(t, x, y); } c.fillStyle = o.cor || COR.ink; c.fillText(t, x, y); }
    draw() {
      const c = this.ctx, s = this.c; if (!s || !this.W) return; c.setTransform(this.d, 0, 0, this.d, 0, 0); c.clearRect(0, 0, this.W, this.H);
      if (s.multiplos) return this.drawMult(s);
      const P = (x, y) => this.P(x, y), R = this.raio(), estavel = this.t >= 1 || !this.troca;
      this.caixas = [];
      // regiões: tons neutros de azulejo; a cor da família só entra quando o passo é sobre as regiões
      if (this.regA > .02 && !s.esticar && estavel) { const dest = new Set(s.destaque || []);
        D.regioes.forEach((aneis, k) => { c.beginPath(); for (const a of aneis) { a.forEach(([x, y], j) => { const [px, py] = P(x, y); j ? c.lineTo(px, py) : c.moveTo(px, py); }); c.closePath(); }
          const on = dest.has(k); c.globalAlpha = this.regA * (dest.size && !on ? .5 : 1); c.fillStyle = s.tons ? COR.t[D.clusters[k].familia ?? 0] : COR.n[(D.clusters[k].cor ?? k) % 2]; c.fill(); c.lineWidth = on ? 2.5 : 2; c.strokeStyle = on ? COR.ink : COR.card; c.stroke(); }); c.globalAlpha = 1; }
      if (s.fundo && this.t >= 1) s.fundo(this, c);
      // zonas dos mais bem colocados: três faixas que se fecham uma dentro da outra; a de dentro é o núcleo (conta em zonas.js)
      if (s.zonas && estavel) { const F = [.15, .2, .3], alfa = this.fase ?? 1; for (let k = 0; k < 3; k++) { c.beginPath(); for (const [q, aneis] of s.zonas.z) if (q === k) for (const a of aneis) { a.forEach(([x, y], j) => { const [px, py] = P(x, y); j ? c.lineTo(px, py) : c.moveTo(px, py); }); c.closePath(); }
          c.fillStyle = COR.a[1]; c.globalAlpha = F[k] * alfa; c.fill('evenodd'); c.strokeStyle = COR.a[1]; c.lineJoin = 'round'; c.globalAlpha = [.35, .5, 1][k] * alfa; c.lineWidth = 1; c.stroke(); } c.globalAlpha = 1; }
      // ligações
      // Cada ligação é [a, b, semelhança de 0 a 100]. A opacidade da linha é proporcional à semelhança: o teto (ligA) vale para
      // receitas idênticas e uma semelhança de 0,40 desenha a 40% dele. Sem o terceiro valor, a linha sai no teto.
      // Desenhadas em dez faixas de opacidade, para não abrir um traço por linha.
      const tracaLig = (ligs, teto, larg, cor) => { if (!ligs || !ligs.length || !estavel) return; const NB = 10, lotes = Array.from({ length: NB }, () => []), Wc = this.W, Hc = this.H;
        for (const l of ligs) { const sv = l[2] == null ? 100 : l[2]; lotes[Math.min(NB - 1, Math.max(0, Math.ceil(sv / 100 * NB) - 1))].push(l); }
        c.lineWidth = larg; c.strokeStyle = cor; lotes.forEach((lt, k) => { if (!lt.length) return; c.globalAlpha = teto * (k + 1) / NB * (this.fase ?? 1); c.beginPath();
          for (const [a, b] of lt) { const [x1, y1] = P(this.x[a], this.y[a]), [x2, y2] = P(this.x[b], this.y[b]); if ((x1 < 0 && x2 < 0) || (y1 < 0 && y2 < 0) || (x1 > Wc && x2 > Wc) || (y1 > Hc && y2 > Hc)) continue; c.moveTo(x1, y1); c.lineTo(x2, y2); } c.stroke(); }); c.globalAlpha = 1; };
      tracaLig(s.rede, s.redeA || .5, s.redeL || .7, COR.ink);
      tracaLig(s.lig, s.ligA || .35, s.ligL || 1, s.ligCor != null ? COR.a[s.ligCor] : COR.ink);
      // pontos, em lotes por cor e opacidade
      const lotes = new Map(), aneis = [[], []];
      for (let i = 0; i < N; i++) { const a = this.al[i]; if (a < .03) continue; if (this.anel[i]) { aneis[a > .4 ? 1 : 0].push(i); continue; } const q = a > .8 ? 4 : a > .5 ? 3 : a > .25 ? 2 : 1, k = this.cor[i] * 8 + q; let l = lotes.get(k); if (!l) lotes.set(k, l = []); l.push(i); }
      const NIV = [0, .16, .38, .65, .95];
      // sem nota: só o contorno, para não parecer nota zero
      aneis.forEach((l, k) => { if (!l.length) return; c.globalAlpha = k ? .5 : .2; c.lineWidth = 1; c.strokeStyle = COR.a[0]; c.beginPath(); for (const i of l) { const [px, py] = this.troca && this.t < 1 ? [this.x[i], this.y[i]] : P(this.x[i], this.y[i]); if (px < -5 || py < -5 || px > this.W + 5 || py > this.H + 5) continue; const r = R * this.rr[i]; c.moveTo(px + r, py); c.arc(px, py, r, 0, 6.2832); } c.stroke(); });
      for (const k of [...lotes.keys()].sort((a, b) => (a >> 3 === 0 ? -1 : 0) - (b >> 3 === 0 ? -1 : 0) || a - b)) { c.globalAlpha = NIV[k & 7]; c.fillStyle = COR.a[k >> 3]; c.beginPath();
        for (const i of lotes.get(k)) { let px, py; if (this.troca && this.t < 1) { px = this.x[i]; py = this.y[i]; } else[px, py] = P(this.x[i], this.y[i]); if (px < -5 || py < -5 || px > this.W + 5 || py > this.H + 5) continue; const r = R * this.rr[i]; c.moveTo(px + r, py); c.arc(px, py, r, 0, 6.2832); } c.fill(); }
      c.globalAlpha = 1;
      if (!estavel) return;
      // miniaturas: nos passos que pedem, ou no explorador quando o zoom deixa espaço
      const fl = s.fotos || (this.o.interativo && this.zoomU && this.zoomU.k >= 6.5 ? 'visiveis' : null);
      this.tFoto = 0;
      if (fl && FT) { const t = fl === 'visiveis' ? this.ladoFoto(R) : (s.fotoTam || (this.W < 480 ? 38 : 50)); let cont = 0; if (fl === 'visiveis') { this.tFoto = t; vezG++; }
        const poe = i => { if (!temFoto(i)) return; const [px, py] = P(this.x[i], this.y[i]); if (px < -t || py < -t || px > this.W + t || py > this.H + t) return; cont++; const q = vaga(i), j = q % FT.porFolha, im = folha(Math.floor(q / FT.porFolha)); const g = fl === 'visiveis' && FT.g && t * Math.min(2, window.devicePixelRatio || 1) > 90 ? folhaG(Math.floor(q / FT.g.porFolha)) : null; if (!im.ok && !(g && g.ok)) return;
          const x0 = px - t / 2, y0 = py - t / 2, rd = Math.min(20, t * .24); const caixa = () => { c.beginPath(); if (c.roundRect) c.roundRect(x0, y0, t, t, rd); else c.rect(x0, y0, t, t); };
          c.save(); c.shadowColor = 'rgba(42, 24, 56, .22)'; c.shadowBlur = 8; c.shadowOffsetY = 2; caixa(); c.fillStyle = '#ffffff'; c.fill(); c.restore();
          c.save(); caixa(); c.clip(); if (g && g.ok) { const jg = q % FT.g.porFolha, L = FT.g.lado; c.drawImage(g, (jg % FT.g.cols) * L, Math.floor(jg / FT.g.cols) * L, L, L, x0, y0, t, t); } else c.drawImage(im, (j % FT.cols) * FT.lado, Math.floor(j / FT.cols) * FT.lado, FT.lado, FT.lado, x0, y0, t, t); c.restore();
          caixa(); c.lineWidth = this.cor[i] ? 2.5 : 1; c.strokeStyle = this.cor[i] ? COR.a[this.cor[i]] : COR.line2; c.stroke(); };
        if (fl === 'visiveis') { for (let i = 0; i < N && cont < 320; i++) if (this.al[i] > .5) poe(i); limpaG(); } else fl.forEach(poe); }
      // selecionado
      if (this.sel >= 0) { const [px, py] = P(this.x[this.sel], this.y[this.sel]); c.lineWidth = 2; c.strokeStyle = COR.ink; c.beginPath(); const t = this.tFoto && temFoto(this.sel) ? this.tFoto + 8 : 0; if (t && c.roundRect) c.roundRect(px - t / 2, py - t / 2, t, t, Math.min(24, t * .24)); else c.arc(px, py, R * 2.2 + 3, 0, 6.2832); c.stroke(); }
      // rótulos das regiões
      if (this.regA > .5 && !s.esticar && s.rotulos !== false) { const dest = new Set(s.destaque || []), usadas = [];
        const ordem = D.clusters.map((k, i) => i).sort((a, b) => (dest.has(b) - dest.has(a)) || D.clusters[b].n - D.clusters[a].n);
        for (const k of ordem) { if (Array.isArray(s.rotulos) && !s.rotulos.includes(k)) continue; if (dest.size && !dest.has(k) && s.soDestaque) continue;
          const [px, py] = P(D.clusters[k].rot[0], D.clusters[k].rot[1]); if (px < 10 || py < 10 || px > this.W - 10 || py > this.H - 10) continue; const linhas = quebra(nomeCluster(k), 16); c.font = `600 12.5px ${COR.label}`; const w = Math.max(...linhas.map(l => c.measureText(l).width)) + 8, h = linhas.length * 15 + 4;
          const x = Math.max(4, Math.min(this.W - w - 4, px - w / 2)), y = Math.max(4, Math.min(this.H - h - 4, py - h / 2));
          if (usadas.some(u => x < u[0] + u[2] && x + w > u[0] && y < u[1] + u[3] && y + h > u[1])) continue; usadas.push([x, y, w, h, k]); this.caixas = usadas;
          c.globalAlpha = this.regA * .9; c.fillStyle = COR.card; c.beginPath(); if (c.roundRect) c.roundRect(x - 3, y - 2, w + 6, h + 3, 7); else c.rect(x - 3, y - 2, w + 6, h + 3); c.fill(); c.globalAlpha = this.regA; linhas.forEach((l, j) => this.texto(l, x + w / 2, y + 9 + j * 15, { al: 'center', peso: 600, halo: false, cor: dest.size && !dest.has(k) ? COR.muted : COR.ink })); c.globalAlpha = 1; } }
      if (s.zonas && estavel) { c.beginPath(); for (const [q, aneis] of s.zonas.z) if (q === 2) for (const a of aneis) { a.forEach(([x, y], j) => { const [px, py] = P(x, y); j ? c.lineTo(px, py) : c.moveTo(px, py); }); c.closePath(); } c.strokeStyle = COR.ink; c.lineJoin = 'round'; c.lineWidth = 2; c.globalAlpha = this.fase ?? 1; c.stroke(); c.globalAlpha = 1; }
      // número de cada núcleo, o mesmo da lista embaixo do mapa: fica ao lado da curva, onde não tapa outro núcleo nem outro número; tocar aproxima
      if (s.zonas && this.t >= 1) { const r = this.W < 600 ? 10 : 12, cx = s.zonas.nuc.map(z => { const b = [1e9, 1e9, -1e9, -1e9]; z.a.forEach(a => a.forEach(([x, y]) => { const [px, py] = P(x, y); b[0] = Math.min(b[0], px); b[1] = Math.min(b[1], py); b[2] = Math.max(b[2], px); b[3] = Math.max(b[3], py); })); return b; }), postos = [];
        s.zonas.nuc.forEach((z, k) => { const b = cx[k], mx = (b[0] + b[2]) / 2, my = (b[1] + b[3]) / 2, d = r + 3; if (b[2] < 0 || b[3] < 0 || b[0] > this.W || b[1] > this.H) return;
          const cands = [[mx, b[1] - d], [b[2] + d, my], [b[0] - d, my], [mx, b[3] + d], [b[2] + d * .7, b[1] - d * .7], [b[2] + d * .7, b[3] + d * .7], [b[0] - d * .7, b[1] - d * .7], [b[0] - d * .7, b[3] + d * .7]];
          const custo = ([x, y]) => (x < r || y < r || x > this.W - r || y > this.H - r ? 50 : 0) + (this.W < 600 && x > this.W - 58 - r && y < 200 ? 20 : 0) + postos.reduce((q, [u, w]) => q + (Math.hypot(u - x, w - y) < 2 * r + 2 ? 10 : 0), 0) + cx.reduce((q, c2, o) => q + (o !== k && x + r > c2[0] && x - r < c2[2] && y + r > c2[1] && y - r < c2[3] ? 5 : 0), 0);
          const [px, py] = cands.map((q, o) => [custo(q) + o * .01, q]).sort((a, c2) => a[0] - c2[0])[0][1]; postos.push([px, py]);
          c.beginPath(); c.arc(px, py, r, 0, 6.2832); c.fillStyle = COR.a[1]; c.fill(); c.lineWidth = 2; c.strokeStyle = COR.card; c.stroke(); this.texto(k + 1, px, py + .5, { al: 'center', peso: 700, tam: r + 1, halo: false, cor: '#ffffff' }); this.caixas.push([px - 16, py - 16, 32, 32, -1 - k]); }); }
      // notas
      for (const n of s.notas || []) { const [px, py] = n.i != null ? P(this.x[n.i], this.y[n.i]) : P(n.x, n.y); if (n.i != null) { c.lineWidth = 1.5; c.strokeStyle = COR.ink; c.beginPath(); c.arc(px, py, R * (this.rr[n.i] || 1) + 3, 0, 6.2832); c.stroke(); }
        const dir = n.lado || (px > this.W * .62 ? 'e' : 'd'); const linhas = quebra(n.t, n.larg || 22); c.font = `600 12.5px ${COR.label}`; const w = Math.max(...linhas.map(l => c.measureText(l).width));
        let x = dir === 'd' ? px + R + 8 : dir === 'e' ? px - R - 8 - w : px - w / 2; x = Math.max(4, Math.min(this.W - w - 4, x)); let y = (dir === 'c' ? py - R - 8 - linhas.length * 15 : dir === 'b' ? py + R + 10 : py - (linhas.length - 1) * 7.5); y = Math.max(9, Math.min(this.H - linhas.length * 15, y));
        linhas.forEach((l, j) => this.texto(l, x, y + j * 15, { peso: 600, cor: n.cor != null ? COR.a[n.cor] : COR.ink })); }
      if (s.frente && this.t >= 1) s.frente(this, c);
    }
    drawMult(s) { const c = this.ctx, cel = s.multiplos, cols = this.W < 520 ? 2 : Math.min(3, cel.length), lin = Math.ceil(cel.length / cols), cw = this.W / cols, ch = this.H / lin; c.globalAlpha = Math.min(1, (this.fase ?? 1) * 1.2);
      cel.forEach((m, j) => { const x0 = (j % cols) * cw, y0 = Math.floor(j / cols) * ch, k = Math.min((cw - 20) / D.larg, (ch - 46) / D.alt), ox = x0 + cw / 2 - D.larg * k / 2, oy = y0 + 36 + (ch - 46 - D.alt * k) / 2;
        c.fillStyle = COR.a[0]; c.globalAlpha = .3; for (let i = 0; i < N; i++) if (!m.sel[i]) c.fillRect(ox + NOS[i].x * k - .6, oy + NOS[i].y * k - .6, 1.2, 1.2);
        c.globalAlpha = .95; c.fillStyle = COR.a[m.cor ?? 2]; for (let i = 0; i < N; i++) if (m.sel[i]) c.fillRect(ox + NOS[i].x * k - 1, oy + NOS[i].y * k - 1, 2, 2);
        c.globalAlpha = 1; this.texto(m.t, x0 + 10, y0 + 13, { peso: 600, tam: 13.5, halo: false }); this.texto(m.sub, x0 + 10, y0 + 28, { tam: 12, cor: COR.muted, halo: false }); });
      c.globalAlpha = 1; }
    perto(e) { if (!this.c || this.c.multiplos || this.t < 1) return -1; const r = this.cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top; let best = -1, bd = Math.max(14, this.c.fotos && this.c.fotos !== 'visiveis' ? (this.c.fotoTam || 44) * .55 : 14, (this.tFoto || 0) * .56) ** 2; for (let i = 0; i < N; i++) { if (this.al[i] < .12) continue; const [px, py] = this.P(this.x[i], this.y[i]), d = (px - mx) ** 2 + (py - my) ** 2; if (d < bd || (d === bd && this.al[i] > this.al[best])) { bd = d; best = i; } } return best; }
    hover(e) { const r0 = this.cv.getBoundingClientRect(), hx = e.clientX - r0.left, hy = e.clientY - r0.top; if (this.o.onRegiao && (this.caixas || []).some(b => hx >= b[0] && hx <= b[0] + b[2] && hy >= b[1] && hy <= b[1] + b[3])) { this.cv.style.cursor = 'pointer'; return tip('<span>Toque para ver o que há neste bairro</span>', e.clientX, e.clientY); }
      const i = this.perto(e); this.cv.style.cursor = i >= 0 && this.o.onPick ? 'pointer' : ''; if (i < 0) return tip(null); const n = NOS[i], extra = this.c.dica ? this.c.dica(n) : D.tipos[n.t] + ' · ' + n.q + ' ingredientes'; tip(`${foto(i, 46)}<span><b>${esc(D.marcas[n.m].nome)}</b>${esc(n.n)}<br>${esc(extra)}<br><i>${esc(origemLinha(n))}</i></span>`, e.clientX, e.clientY); }
    // com zoom, um dedo anda pelo mapa (sem zoom, o dedo rola a página)
    toque() { const ta = this.o.interativo && (this.zoomU || cheia()) ? 'none' : 'pan-y'; if (this.cv.style.touchAction !== ta) this.cv.style.touchAction = ta; }
    // o zoom vai até 80 px por unidade do mapa, em qualquer tela: os vizinhos mais próximos ficam a uns 200 px, e cabe uma foto de 164 px
    zmax() { return Math.max(ZMAX, 80 / Math.min((this.W - 28) / D.larg, (this.H - 28) / D.alt)); }
    ladoFoto(R) { return Math.max(24, Math.min(78, R * 4.6 * Math.max(1, Math.sqrt(this.zoomU.k / 12))), Math.min(170, this.W * .42, this.pj.kx * 2.05)); }
    zoom(f, ax, ay) { const z = this.zoomU || { k: 1, cx: D.larg / 2, cy: D.alt / 2 }; const k = Math.max(1, Math.min(this.zmax(), z.k * f)); if (ax != null) { const fx = (ax - this.pj.ox) / this.pj.kx, fy = (ay - this.pj.oy) / this.pj.ky; z.cx = fx + (z.cx - fx) * (z.k / k); z.cy = fy + (z.cy - fy) * (z.k / k); } z.k = k; this.zoomU = k <= 1.001 ? null : z; this.toque(); this.pj = this.tpj = this.alvoPj(this.c); this.draw(); }
    // aproximar pelo botão num pedaço vazio: a vista vai para o produto mais próximo do centro
    achaPerto() { const z = this.zoomU; if (!z || z.k < 6.5) return; let b = -1, bd = 1e18; for (let i = 0; i < N; i++) { if (this.al[i] < .5) continue; const [px, py] = this.P(this.x[i], this.y[i]), dx = px - this.W / 2, dy = py - this.H / 2; if (Math.abs(dx) < this.W * .4 && Math.abs(dy) < this.H * .4) return; const d = dx * dx + dy * dy; if (d < bd) { bd = d; b = i; } }
      if (b >= 0) { z.cx = this.x[b]; z.cy = this.y[b]; this.pj = this.tpj = this.alvoPj(this.c); this.draw(); } }
    ir(i, k = 5) { this.zoomU = { k, cx: NOS[i].x, cy: NOS[i].y }; this.cena(this.c); }
    gestos() { const cv = this.cv, pts = new Map(); let arr = null; this.toque();
      cv.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey && !(this.o.interativo && cheia())) return; e.preventDefault(); const r = cv.getBoundingClientRect(); this.zoom(e.deltaY < 0 ? 1.25 : .8, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
      cv.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); if (e.pointerType === 'mouse') { arr = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); } });
      cv.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; const ant = pts.get(e.pointerId); if ((e.pointerType === 'mouse' ? arr : pts.size === 1) && this.zoomU) { this.zoomU.cx -= (e.clientX - ant[0]) / this.pj.kx; this.zoomU.cy -= (e.clientY - ant[1]) / this.pj.ky; this.pj = this.tpj = this.alvoPj(this.c); this.draw(); this.moveu = true; }
        else if (pts.size === 2) { const o = [...pts.entries()].find(([id]) => id !== e.pointerId)[1], d0 = Math.hypot(ant[0] - o[0], ant[1] - o[1]), d1 = Math.hypot(e.clientX - o[0], e.clientY - o[1]), r = cv.getBoundingClientRect(); if (d0 > 0) this.zoom(d1 / d0, (e.clientX + o[0]) / 2 - r.left, (e.clientY + o[1]) / 2 - r.top); if (this.zoomU) { this.zoomU.cx -= (e.clientX - ant[0]) / 2 / this.pj.kx; this.zoomU.cy -= (e.clientY - ant[1]) / 2 / this.pj.ky; } }
        pts.set(e.pointerId, [e.clientX, e.clientY]); });
      const solta = e => { pts.delete(e.pointerId); arr = null; setTimeout(() => this.moveu = false, 0); }; cv.addEventListener('pointerup', solta); cv.addEventListener('pointercancel', solta);
      cv.addEventListener('click', e => { if (this.moveu) e.stopImmediatePropagation(); }, true); }
  }
  function quebra(t, max) { const out = []; for (const parte of String(t).split('\n')) { let l = ''; for (const w of parte.split(' ')) { if (l && (l + ' ' + w).length > max) { out.push(l); l = w; } else l = l ? l + ' ' + w : w; } if (l) out.push(l); } return out; }
  const tipEl = $('#tip'); function tip(h, x, y) { if (!h) { tipEl.style.opacity = 0; return; } tipEl.innerHTML = h; tipEl.style.opacity = 1; const w = tipEl.offsetWidth, hh = tipEl.offsetHeight; tipEl.style.transform = `translate(${Math.max(6, Math.min(innerWidth - w - 6, x + 12))}px, ${y + hh + 24 > innerHeight ? y - hh - 12 : y + 16}px)`; }

  // ------------------------------------------------------------------ gráficos em faixas (um grupo por faixa)
  // o: { x: nó -> valor ou null, dom: [min, max], ticks, fmtTick, cor: nó -> chave, marca: g -> {v, t}, eixo }
  function faixas(o) { const ng = D.grupos.length, lay = new Float32Array(2 * N), alt = 1 / ng;
    for (const n of NOS) { const v = o.x(n); lay[2 * n.i] = v == null ? .5 : Math.max(0, Math.min(1, (v - o.dom[0]) / (o.dom[1] - o.dom[0]))); lay[2 * n.i + 1] = n.g * alt + alt * (.3 + .62 * acaso(n.i)); }
    return { esticar: true, layout: lay, pad: { l: 12, r: 16, t: 6, b: 34 }, estilo: n => o.x(n) == null ? [0, 0, 1] : [o.cor ? o.cor(n) : 0, o.alfa || .6, 1], dica: o.dica,
      fundo(m, c) { const X = v => m.pj.ox + (v - o.dom[0]) / (o.dom[1] - o.dom[0]) * m.pj.kx, y1 = m.pj.oy + m.pj.ky;
        c.lineWidth = 1; for (const t of o.ticks) { const x = X(t); c.strokeStyle = COR.line; c.beginPath(); c.moveTo(x, m.pj.oy); c.lineTo(x, y1 + 4); c.stroke(); m.texto(o.fmtTick ? o.fmtTick(t) : String(t), x, y1 + 14, { al: 'center', cor: COR.muted, tam: 12, halo: false }); }
        if (o.eixo) m.texto(o.eixo, m.pj.ox + m.pj.kx, y1 + 28, { al: 'right', cor: COR.muted, tam: 12, halo: false });
        for (let g = 0; g < ng; g++) { const y = m.pj.oy + g * alt * m.pj.ky; c.strokeStyle = COR.line2; c.beginPath(); c.moveTo(m.pj.ox, y); c.lineTo(m.pj.ox + m.pj.kx, y); c.stroke(); } },
      frente(m, c) { const X = v => m.pj.ox + (v - o.dom[0]) / (o.dom[1] - o.dom[0]) * m.pj.kx;
        for (let g = 0; g < ng; g++) { const y = m.pj.oy + g * alt * m.pj.ky; m.texto(D.grupos[g].nome, m.pj.ox + 2, y + 11, { peso: 600, tam: 13 });
          const mk = o.marca && o.marca(g); if (mk) { const x = X(mk.v); c.strokeStyle = COR.ink; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y + alt * m.pj.ky * .26); c.lineTo(x, y + alt * m.pj.ky * .96); c.stroke(); const dir = x > m.W * .7; m.texto(mk.t, x + (dir ? -6 : 6), y + 11 + (m.W < 480 ? 15 : 0), { al: dir ? 'right' : 'left', peso: 600, tam: 12.5 }); } } } }; }
  // faixa proporcional: quem "tem" fica à esquerda, até a fração p do grupo
  function proporcao(tem, o = {}) { const p = D.grupos.map((_, g) => { const l = NOS.filter(n => n.g === g); return l.filter(tem).length / l.length; });
    return faixas({ x: n => tem(n) ? p[n.g] * acaso2(n.i) : p[n.g] + (1 - p[n.g]) * acaso2(n.i), dom: [0, 1], ticks: [0, .25, .5, .75, 1], fmtTick: t => Math.round(t * 100) + '%', cor: n => tem(n) ? (o.cor || 2) : 0, alfa: .7,
      marca: g => ({ v: p[g], t: fmt(p[g] * 100) + '% ' + (o.rot || '') }), dica: o.dica }); }

  // ------------------------------------------------------------------ rótulos lado a lado
  const rot = $('#rot'), rotA = $('#rotA'), rotB = $('#rotB'), rotL = $('#rotL'), rotSim = $('#rotSim');
  let rotAtual = null;
  function colRot(el, n, outro, linhas) { const comuns = outro ? new Set(outro.l) : null; let h = `<h3>${foto(n.i, 42)}<span class="tx"><small>${window.linkMarca(D, n.m)}</small><span>${esc(n.n)}</span></span></h3><button type="button" class="og" data-p="${n.i}" aria-label="De onde é esta lista: ${esc(origemLinha(n))}. Abrir a ficha do produto.">${esc(origem(n).curto)}${n.ano ? `<span> · <i>lista de </i>${n.ano}</span>` : ''}</button>`;
    n.l.slice(0, linhas).forEach((i, k) => { h += `<div class="r${comuns && comuns.has(i) ? ' c' : ''}" data-i="${i}" data-g="${i}"><span class="p">${k + 1}</span><span class="nm" style="--w:${Math.round(peso(k) * 100)}%">${esc(ING[i].n)}</span></div>`; });
    if (n.l.length > linhas) h += `<div class="r mais"><span class="p"></span><span class="nm">e mais ${n.l.length - linhas}</span></div>`; el.innerHTML = h; }
  function mostraRot(a, b) { if (a == null) { rot.classList.remove('on'); rotAtual = null; return; } rotAtual = [a, b]; const A = NOS[a], B = b != null ? NOS[b] : null;
    const estreito = innerWidth < 860;
    rot.classList.toggle('um', !B);
    rotSim.innerHTML = B ? `<b>${fmt(sem(A, B), 2)}</b><span><strong>${palavra(sem(A, B))}</strong> · numa escala de 0 (nada em comum) a 1 (mesma lista) · ${A.l.filter(i => B.l.includes(i)).length} ingredientes em comum</span>` : `<span>${A.l.length} ingredientes · a barra mostra o peso de cada posição</span>`;
    rotA.innerHTML = '<h3><span class="tx"></span></h3>'; const linhas = Math.max(4, Math.min(22, Math.floor((rotA.clientHeight - (estreito ? 86 : 94)) / (estreito ? 20 : 22)) - 1));
    colRot(rotA, A, B, linhas); if (B) colRot(rotB, B, A, linhas); else rotB.innerHTML = '';
    if (!B) { $('#frLista').textContent = A.l.map(i => ING[i].n).join(', ') + '.'; const vf = $('#viraFrente'), ka = FT && FT.armario ? FT.armario.indexOf(a) : -1; if (ka >= 0) { vf.style.backgroundImage = 'url(armario.jpg)'; vf.style.backgroundSize = (FT.armario.length * 100) + '% auto'; vf.style.backgroundPosition = (FT.armario.length > 1 ? ka / (FT.armario.length - 1) * 100 : 0) + '% 50%'; } else if (temFoto(a)) { const j = a % FT.porFolha, f = Math.floor(a / FT.porFolha), t = vf.clientWidth || 120; vf.style.backgroundImage = `url(fotos-${f}.jpg)`; vf.style.backgroundSize = `${FT.cols * t}px auto`; vf.style.backgroundPosition = `-${(j % FT.cols) * t}px ${(vf.clientHeight - t) / 2 - Math.floor(j / FT.cols) * t}px`; } }
    rot.classList.add('on'); requestAnimationFrame(() => linhasRot(B)); }
  // O frasco vira sozinho uma única vez. Voltar ao passo não repete o giro; quem quiser rever usa o botão.
  // A volta para a frente é instantânea (sem animação de desvirar) e a legenda troca no meio do giro, quando o verso aparece.
  let tGira = 0, tLeg = 0, tLida = 0, jaVirou = false;
  function gira() { const fr = $('#frasco'); jaVirou = true; clearTimeout(tGira); clearTimeout(tLeg); clearTimeout(tLida);
    fr.classList.add('semt'); fr.classList.remove('gira', 'verso'); void fr.offsetWidth; fr.classList.remove('semt');
    tGira = setTimeout(() => { fr.classList.add('gira'); SOM.toca('vira'); tLeg = setTimeout(() => fr.classList.add('verso'), reduz ? 0 : 650); tLida = setTimeout(() => fr.classList.add('lida'), reduz ? 0 : 1300); }, reduz ? 0 : 900); }
  $('#frDeNovo').onclick = gira;
  let viraPendente = false, figVisivel = false; const tentaVirar = () => { if (viraPendente && figVisivel) { viraPendente = false; gira(); } };
  new IntersectionObserver(es => { figVisivel = es[0].intersectionRatio >= .6; tentaVirar(); }, { threshold: [0, .6, 1] }).observe($('#fig'));
  function linhasRot(B) { rotL.innerHTML = ''; if (!B) return; const r0 = rotL.getBoundingClientRect(); if (!r0.width) return; let h = '';
    rotA.querySelectorAll('.r.c').forEach(ra => { const rb = rotB.querySelector(`.r[data-i="${ra.dataset.i}"]`); if (!rb) return; const a = ra.getBoundingClientRect(), b = rb.getBoundingClientRect(), y1 = a.top + a.height / 2 - r0.top, y2 = b.top + b.height / 2 - r0.top, w = r0.width; h += `<path d="M0 ${y1.toFixed(1)} C ${w * .5} ${y1.toFixed(1)}, ${w * .5} ${y2.toFixed(1)}, ${w} ${y2.toFixed(1)}"/>`; }); rotL.innerHTML = h; }
  let figTam = ''; addEventListener('resize', () => { const f = $('#fig'), t = f.offsetWidth + 'x' + f.offsetHeight; if (t === figTam) return; figTam = t; if (rotAtual) mostraRot(...rotAtual); });

  // ------------------------------------------------------------------ história
  const H = { D, NOS, ING, N, fmt, esc, sem, faixas, proporcao, porSlug, ingSlug, nomeCluster, acaso, amostra, regioes, palavra, temFoto, legFamilias, vitrine };
  const HIST = window.montaHistoria(H);
  // lista dos pontos cujas fotos a história e a abertura mostram: o gerador das folhas põe essas fotos juntas, na primeira folha
  window.__fotosHistoria = () => { const v = new Set(); const de = el => el && el.querySelectorAll('[data-p]').forEach(b => v.add(+b.dataset.p)); HIST.passos.forEach(p => { try { const c = p.cena(); if (Array.isArray(c.fotos)) c.fotos.forEach(i => v.add(i)); if (c.rot) c.rot.forEach(i => i != null && v.add(i)); } catch (e) { } }); de($('#prat')); de($('#atalhos')); de($('#steps')); return [...v]; };
  if (window.montaRotina) window.montaRotina(H);
  if (window.montaMarcas) window.montaMarcas(H);
  if (D.meta.marcas < D.meta.marcasPrevistas) { const pv = $('#previa'); pv.hidden = false; pv.textContent = `Prévia: ${D.meta.marcas} de ${D.meta.marcasPrevistas} marcas no mapa. As outras estão sendo coletadas, e os números mudam quando elas entrarem.`; }
  document.querySelectorAll('[data-f]').forEach(e => { let v = D; for (const k of e.dataset.f.split('.')) v = v?.[k]; if (v != null) e.textContent = typeof v === 'number' ? fmt(v) : v; });
  { const n = NOS[HIST.caso]; if (n && $('#inci')) $('#inci').innerHTML = `<b>Ingredients / Ingredientes · ${window.linkMarca(D, n.m)} ${esc(n.n)}</b>` + n.l.map((i, k) => `<span data-g="${i}" style="opacity:${(.28 + .72 * peso(k)).toFixed(2)};font-weight:${k < 3 ? 600 : k < 8 ? 500 : 400}">${esc(ING[i].n)}</span>`).join(', ') + '.'; }
  { const n = NOS[HIST.caso]; if (n && FT && $('#prat')) $('#prat').innerHTML = '<span>As mais parecidas com ele, de 0 a 1:</span>' + n.v.slice(0, 5).map(([q, s]) => `<button type="button" data-p="${q}" aria-label="${esc(D.marcas[NOS[q].m].nome + ' ' + NOS[q].n)}">${foto(q, 66)}<b>${fmt(s / 100, 2)}</b></button>`).join(''); }
  { const arm = $('#armario'), ids = FT && FT.armario ? FT.armario : [];
    if (ids.length >= 8) { const q = Math.floor(ids.length / 4) * 4, usa = ids.slice(0, q); $('#armIn').style.gridTemplateRows = `repeat(${q / 4}, 1fr)`;
      $('#armIn').innerHTML = Array.from({ length: q / 4 }, (_, r) => `<div class="arm-prat">${usa.slice(r * 4, r * 4 + 4).map((i, k) => `<button type="button" class="arm-p${i === HIST.caso ? ' caso' : ''}" ${i === HIST.caso ? 'data-vira' : 'data-p'}="${i}" style="--n:${ids.length * 100}%;--d:${(r * 4 + k) * 70}ms;background-position:${(ids.indexOf(i) / (ids.length - 1) * 100).toFixed(3)}% 0" aria-label="${esc(D.marcas[NOS[i].m].nome + ' ' + NOS[i].n)}"></button>`).join('')}</div>`).join('');
      arm.querySelectorAll('.arm-porta').forEach(p => p.onclick = () => { arm.classList.toggle('aberto'); SOM.toca('porta'); });
      const io = new IntersectionObserver(es => { if (es[0].intersectionRatio >= .55) { io.disconnect(); setTimeout(() => { arm.classList.add('aberto'); SOM.toca('porta'); }, reduz ? 0 : 700); } }, { threshold: [0, .55, 1] }); io.observe(arm); }
    else { arm.hidden = true; $('#armLeg').hidden = true; } }
  if (D.texturas && D.texturas.length) { const T = D.texturas, by = n => T.find(t => t.nome === n) || {};
    const AM = ['linear-gradient(160deg, rgba(190, 222, 240, .35), rgba(215, 236, 248, .7))', 'linear-gradient(160deg, rgba(200, 226, 236, .5), rgba(226, 240, 240, .85))', 'linear-gradient(160deg, rgba(246, 232, 190, .7), rgba(252, 244, 216, .95))', 'linear-gradient(160deg, rgba(196, 232, 224, .75), rgba(222, 244, 238, .95))', 'linear-gradient(160deg, #e6f2ee, #f7fbf8)', 'linear-gradient(160deg, #f3f1ea, #fdfcf8)', 'linear-gradient(160deg, #f6efe0, #fffdf6)', 'linear-gradient(160deg, #ecd9a8, #f6e9c6)', 'linear-gradient(160deg, #e2b24a, #f2d27e)'];
    const to = by('Tônico'), se = by('Sérum e ampola'), cr = by('Creme');
    $('#texSub').innerHTML = `A textura é o veículo do produto: diz quanto de água e quanto de óleo ele tem, não o que ele trata. Nos rótulos que lemos, a niacinamida (vitamina B3) aparece em <strong>${fmt(to.nia)}% dos tônicos</strong>, ${fmt(se.nia)}% dos séruns e ${fmt(cr.nia)}% dos cremes, quase sempre entre os primeiros ingredientes da lista. De um lado estão as texturas de água; do outro, as de óleo.`;
    $('#texGrid').innerHTML = T.map((t, k) => `<article class="tx"><div class="tx-am" style="background:${AM[k] || AM[0]}" aria-hidden="true"></div><h3>${esc(t.nome)}<small>${fmt(t.n)} produtos</small></h3><p>${esc(t.expl)}</p>
      <div class="tx-bar" role="img" aria-label="${t.agua}% de água e umectantes, ${t.oleo}% de óleos"><i class="ag" style="width:${t.agua}%"></i><i class="ol" style="width:${t.oleo}%"></i></div>
      <div class="tx-leg"><span><i class="sw s3"></i>água e umectantes ${fmt(t.agua)}%</span><span><i class="sw s2"></i>óleos ${fmt(t.oleo)}%</span></div>
      <p class="tx-fato">${fmt(t.ativo)}% levam algum ativo conhecido${t.semAgua >= 25 ? ` · ${fmt(t.semAgua)}% nem têm água no topo da lista` : ''} · lista típica de ${fmt(t.medIng)} ingredientes</p>
      <button type="button" data-mapa-tx="${k}">Ver no mapa</button></article>`).join('');
    $('#texNota').textContent = 'Como lemos isso: a textura vem do nome do produto (por exemplo, "toner", "serum", "cream"), só entre os que ficam na pele; limpadores e protetores ficaram de fora. As porcentagens de água e de óleo somam o peso das posições dos ingredientes de cada tipo na lista, não a quantidade real, que as marcas não publicam. "Ativo conhecido" é um ingrediente que o site de origem classifica como clareador, esfoliante, antiacne ou comunicador celular.'; }
  else $('#texturas').hidden = true;
  // A história é contínua e mora na aba "Início". Os blocos de página inteira (rotina, texturas, marcas, lei) ficam em
  // outras abas, e os passos levam a eles por link. O código de `pausa` (blocos no meio da história) segue aqui, sem uso.
  let trecho = $('#historia'), stepsEl = $('#steps');
  HIST.passos.forEach((p, k) => { const s = document.createElement('section'); s.className = 'step'; s.dataset.k = k; s.innerHTML = `<div class="card"><span class="micro">N° ${String(k + 1).padStart(2, '0')} · ${esc(p.ato)}</span><h2>${p.h}</h2>${p.html}</div>`; stepsEl.appendChild(s);
    if (p.pausa && k < HIST.passos.length - 1) { let ant = trecho; p.pausa.map(id => document.getElementById(id)).filter(Boolean).forEach(b => { ant.after(b); ant = b; });
      trecho = document.createElement('div'); trecho.className = 'story'; stepsEl = document.createElement('div'); stepsEl.className = 'steps'; trecho.appendChild(stepsEl); ant.after(trecho); } });
  $('#metodoTxt').innerHTML = HIST.metodo;
  const mapa = new Mapa($('#cv'), { onPick: i => abre('p', i), onRegiao: k => abre('r', k) });
  let ativo = -1;
  function ativa(k, imediato) { if (k === ativo) return; ativo = k; document.querySelectorAll('.step').forEach((e, j) => e.classList.toggle('on', j === k)); const p = HIST.passos[k], c = p.cena();
    { const sg = document.querySelectorAll('.step')[k].closest('.story'), fg = $('#fig'); if (fg.parentNode !== sg) { fg.parentNode.classList.remove('tem-fig'); sg.appendChild(fg); sg.classList.add('tem-fig'); mapa.resize(); } }
    $('#figTit').textContent = c.tit || 'O mapa das fórmulas'; $('#figCount').textContent = c.count || ''; $('#leg').innerHTML = c.leg || '';
    if (c.rot) { mostraRot(c.rot[0], c.rot[1]); if (c.rot[1] == null) { if (!jaVirou) { viraPendente = true; tentaVirar(); } } else viraPendente = false; } else { mostraRot(null); viraPendente = false; }
    mapa.cena(c, imediato); if (p.som && !imediato) SOM.toca(p.som); }
  function medeAtivo() { if (document.documentElement.dataset.aba !== 'historia') return; const fb = ((document.querySelector('.topbar') || {}).offsetHeight || 57) + $('#fig').offsetHeight;      // base do palco quando ele está preso no topo (celular)
    const alvo = innerWidth < 860 ? fb + (innerHeight - fb) * .45 : innerHeight * .5; let best = 0, bd = 1e9; document.querySelectorAll('.step .card').forEach((e, j) => { const r = e.getBoundingClientRect(), d = Math.abs((r.top + r.bottom) / 2 - alvo); if (d < bd) { bd = d; best = j; } }); ativa(best); }
  let tick = false; addEventListener('scroll', () => { if (tick) return; tick = true; requestAnimationFrame(() => { tick = false; medeAtivo(); }); }, { passive: true });
  mapa.resize(); ativa(0, true); medeAtivo();
  document.fonts && document.fonts.ready.then(() => { mapa.draw(); mapa2.draw(); });
  const tema = () => { COR = cores(); mapa.draw(); mapa2.draw(); };
  redesenha = () => { mapa.draw(); mapa2.draw(); };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', tema); new MutationObserver(tema).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // ------------------------------------------------------------------ explorador
  const lente = $('#lente'); let lenteIng = -1;
  lente.innerHTML = '<option value="">Bairros (padrão)</option>' + `<optgroup label="Tipo de marca">${D.grupos.map((g, i) => `<option value="g${i}">${esc(g.nome)}</option>`).join('')}</optgroup>` + `<optgroup label="Marca">${D.marcas.map((m, i) => [m.nome, i]).sort((a, b) => a[0].localeCompare(b[0])).map(([n, i]) => `<option value="m${i}">${esc(n)}</option>`).join('')}</optgroup>` + `<optgroup label="De onde é a lista (padrão do rótulo)"><option value="k1">Padrão dos EUA</option><option value="k2">Padrão da Europa e do Brasil</option><option value="k3">Rótulo internacional</option><option value="k0">Origem sem pista</option></optgroup>` + (MOTOR ? `<optgroup label="Nota da fórmula (rascunho)"><option value="nh7">Hidratar: nota 7 ou mais</option><option value="nh-3">Hidratar: nota abaixo de 3</option><option value="nm7">Manchas: nota 7 ou mais</option><option value="nm-2">Manchas: tem clareador, mas nota abaixo de 2</option>${FAIXA.has('acne') ? '<option value="na7">Acne: nota 7 ou mais</option><option value="na-2">Acne: tem ativo, mas nota abaixo de 2</option>' : ''}${FAIXA.has('antissinais') ? '<option value="ns7">Antissinais: nota 7 ou mais</option><option value="ns-2">Antissinais: tem ativo, mas nota abaixo de 2</option>' : ''}${FAIXA.has('acalmar') ? '<option value="nc7">Acalmar e barreira: nota 7 ou mais</option><option value="nc-2">Acalmar e barreira: tem ativo, mas nota abaixo de 2</option>' : ''}${FAIXA.has('textura') ? '<option value="nx7">Textura: nota 7 ou mais</option><option value="nx-2">Textura: tem ativo, mas nota abaixo de 2</option>' : ''}${D.limpeza ? '<option value="nl7">Limpeza: suavidade 7 ou mais</option><option value="nl-4">Limpeza: suavidade abaixo de 4</option>' : ''}</optgroup>` : '') + (D.precos ? `<optgroup label="Preço"><option value="p1">Com preço no Brasil (${esc(D.precos.loja)})</option></optgroup>` : '') + (D.sensivel ? '<optgroup label="Pele sensível"><option value="z0">Sem perfume, alérgeno de perfume nem conservante da lista</option><option value="z1">Com perfume</option><option value="z2">Com alérgeno de perfume declarado</option><option value="z12">Com conservante que mais dá alergia</option><option value="z16">Com álcool entre os cinco primeiros</option></optgroup>' : '') + (D.suspeitas ? '<optgroup label="Qualidade do cadastro"><option value="e1">Cadastros com cara de erro</option></optgroup>' : '') + `<optgroup label="Regulação"><option value="r1">Com ingrediente proibido na UE</option><option value="r2">Com ingrediente proibido no Brasil</option><option value="r4">Com silicone cíclico (sai da UE em 2027)</option><option value="s2">Com filtro solar fora da lista dos EUA</option><option value="s1">Com filtro solar, só os aceitos nos EUA</option></optgroup>` + `<optgroup label="Textura">${(D.texturas || []).map((t, i) => `<option value="x${i}">${esc(t.nome)}</option>`).join('')}</optgroup>` + `<optgroup label="Tipo de produto">${D.tipos.map((t, i) => `<option value="t${i}">${esc(t)}</option>`).join('')}</optgroup>`;
  $('#ingLista').innerHTML = ING.map((g, i) => [g, i]).filter(([g]) => g.df >= 15 && g.s).sort((a, b) => b[0].df - a[0].df).slice(0, 700).map(([g]) => `<option value="${esc(g.n)}">`).join('');
  const LEG_LIG = '<span class="leg-lig"><i></i>linha mais forte = receitas mais parecidas</span>';
  const mapa2 = new Mapa($('#cv2'), { interativo: true, onPick: i => i === mapa2.sel ? largaSel() : escolhe(i), onVazio: () => largaSel(), onRegiao: k => k < 0 ? vaiNucleo(-1 - k) : abre('r', k) }); window.__mapa2 = mapa2;
  // tamanho dos pontos pela nota: a área cresce com a nota, e quem não tem nota vira um contorno pequeno
  const TAMS = [['g', 'ge', 'Nota geral'], ['h', 'nh', 'Hidratar'], ['m', 'nm', 'Manchas'], ['a', 'na', 'Acne'], ['s', 'ns', 'Antissinais'], ['c', 'nc', 'Acalmar e barreira'], ['x', 'nx', 'Textura'], ['l', 'nl', 'Suavidade na limpeza']], tamR = v => .4 + 2.8 * Math.pow(v / 10, 2);
  const selTam = $('#tamanho'); selTam.innerHTML = '<option value="">Todos iguais</option>' + TAMS.map(([k, , t]) => `<option value="${k}">${t}</option>`).join(''); selTam.value = D.geralR ? 'g' : '';
  const verZonas = $('#verZonas'), nucleos = $('#nucleos'); let nucDe = null;
  function zonaAtual() { const t = TAMS.find(x => x[0] === selTam.value) || TAMS[0], z = D.zonas && D.zonas.crit[t[1]]; return z ? Object.assign(z, { campo: t[1], nome: t[2] }) : null; }
  // lista dos núcleos embaixo do mapa: o que há em cada um, com o mesmo número do mapa
  function pintaNucleos(z) { const ch = z ? z.campo : null; if (ch === nucDe) return; nucDe = ch; nucleos.hidden = !z; if (!z) { nucleos.innerHTML = ''; return; }
    const tipo = t => D.tipos[t].toLowerCase().replace(' e água', '');
    nucleos.innerHTML = `<h3>${z.nuc.length === 1 ? 'O núcleo' : 'Os núcleos'}: ${esc(z.nome.toLowerCase())}</h3><p>Uma zona junta produtos de receita parecida em que a nota alta é mais comum. No mapa todo, 2 de cada 10 avaliados estão no topo (nota ${fmt(z.corte, 1)} ou mais). No núcleo, metade ou mais. Quanto mais escuro, mais concentrado. ${z.antes > z.nuc.length ? `Refizemos o desenho do mapa ${fmt(D.zonas.desenhos)} vezes: de ${fmt(z.antes)} núcleos, ${z.nuc.length === 1 ? 'só este se repetiu' : `só estes ${fmt(z.nuc.length)} se repetiram`} em pelo menos ${fmt(D.zonas.minimo)}.` : ''}</p><ol>${z.nuc.map((q, k) => { const dona = q.m[0][1] / q.n >= .75;
      return `<li><button type="button" data-nuc="${k}"><b>${k + 1}</b><span><strong>${esc(nomeCluster(q.r))}</strong><small>${fmt(q.t)} de ${fmt(q.n)} no topo. Mais comuns: ${esc(juntaE(q.y.map(([t]) => tipo(t))))}. </small></span></button><p>${dona ? `Quase tudo é ${window.linkMarca(D, q.m[0][0])}` : `Marcas: ${juntaE(q.m.map(([m, n]) => `${window.linkMarca(D, m)} (${n})`))}`}.</p><p>Exemplos do topo:</p>${q.is.map(i => `<span class="nucEx">${window.linkMarca(D, NOS[i].m)} <button type="button" class="lk" data-np="${i}">${esc(NOS[i].n)}</button></span>`).join('')}</li>`; }).join('')}</ol>${z.nuc.length > 3 ? `<button type="button" class="nuc-mais">Mostrar ${z.nuc.length === 4 ? 'o outro núcleo' : `os outros ${z.nuc.length - 3} núcleos`}</button>` : ''}<p class="peq">Fora das zonas também há nota alta: ${fmt(z.fora)} dos ${fmt(z.topo)} do topo estão espalhados pelo mapa. E estar na zona não garante nota: veja a de cada produto.</p>`; }
  function vaiNucleo(k) { const z = zonaAtual().nuc[k]; if (!z) return; const X = z.a.flat().map(q => q[0]), Y = z.a.flat().map(q => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
    const p = mapa2.caixa(0, 0, D.larg, D.alt, { l: 14, r: 14, t: 14, b: 14 }), f = .55 * Math.min(mapa2.W / ((x1 - x0) * p.kx), mapa2.H / ((y1 - y0) * p.ky));
    mapa2.sel = -1; mapa2.zoomU = { k: Math.max(1.5, Math.min(mapa2.zmax(), f)), cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 }; atualiza(); }
  nucleos.addEventListener('click', e => { if (e.target.closest('.nuc-mais')) { const o = nucleos.querySelector('ol'); o.classList.add('tudo'); o.children[3].querySelector('button').focus({ preventScroll: true }); return; } const b = e.target.closest('[data-nuc]'), p = e.target.closest('[data-np]'); if (p) return escolhe(+p.dataset.np); if (!b) return; vaiNucleo(+b.dataset.nuc); $('#fig2').scrollIntoView({ block: 'center', behavior: reduz ? 'auto' : 'smooth' }); });
  verZonas.addEventListener('change', () => atualiza());
  function cenaExp() { const v = lente.value, sel = mapa2.sel, ligs = sel >= 0 ? NOS[sel].v.map(([q, sv]) => [sel, q, sv]) : [], verLig = $('#verLig').checked;
    let c = { regioes: true, tons: true, estilo: n => [0, .7, 1], lig: ligs, ligA: 1, ligL: 1.8, rede: verLig ? D.lig : null, redeA: .3, redeL: .6, tit: 'Todas as fórmulas', count: fmt(N) + ' fórmulas', leg: legFamilias() };
    const destaca = (f, nome, cor) => { const l = NOS.filter(f), pos = lenteIng >= 0 ? l.map(n => n.l.indexOf(lenteIng) + 1).sort((a, b) => a - b) : null; c.estilo = n => f(n) ? [cor, .95, 1.25] : [0, .22, .85]; c.rotulos = false; c.tons = false; c.redeA = .16; c.count = `${fmt(l.length)} de ${fmt(N)} fórmulas (${fmt(100 * l.length / N, 1)}%)`; c.leg = `<span><i class="sw s${cor}"></i>${esc(nome)}</span><span><i class="sw s0"></i>as demais</span>` + (pos && pos.length ? `<span>posição mediana na lista: ${pos[pos.length >> 1]}ª</span>` : ''); c.tit = nome; };
    if (lenteIng >= 0) destaca(n => n.l.includes(lenteIng), 'Contêm ' + ING[lenteIng].n, 1);
    else if (v[0] === 'g') destaca(n => n.g === +v.slice(1), D.grupos[+v.slice(1)].nome, 2);
    else if (v[0] === 'm') destaca(n => n.m === +v.slice(1), D.marcas[+v.slice(1)].nome, 2);
    else if (v[0] === 'p') destaca(n => n.pr === 1, 'Com preço no Brasil', 2);
    else if (v[0] === 'n') { const campo = { h: 'nh', m: 'nm', a: 'na', s: 'ns', c: 'nc', x: 'nx', l: 'nl' }[v[1]], lim = +v.slice(2); destaca(n => n[campo] >= 0 && (lim < 0 ? n[campo] < -lim : n[campo] >= lim), lente.selectedOptions[0].textContent, 2); }
    else if (v[0] === 'r') destaca(n => n.rf & +v.slice(1), lente.selectedOptions[0].textContent, 2);
    else if (v[0] === 'e') destaca(n => n.sus > 0, lente.selectedOptions[0].textContent, 2);
    else if (v[0] === 'z') { const b = +v.slice(1); destaca(n => b ? (n.sb & b) > 0 : !(n.sb & 15), lente.selectedOptions[0].textContent, 2); }
    else if (v[0] === 's') destaca(n => n.fs === +v.slice(1), lente.selectedOptions[0].textContent, 2);
    else if (v[0] === 'x') destaca(n => n.tx === +v.slice(1), 'Textura: ' + D.texturas[+v.slice(1)].nome, 2);
    else if (v[0] === 'k') destaca(n => n.mk === +v.slice(1), lente.selectedOptions[0].textContent, 2);
    else if (v[0] === 't') destaca(n => n.t === +v.slice(1), D.tipos[+v.slice(1)], 2);
    // zonas: seguem o critério do tamanho dos pontos (sem critério, a nota geral). Com um destaque escolhido, ele continua por cima.
    const zc = verZonas.checked && zonaAtual(); if (zc) { const livre = lenteIng < 0 && !v, noTopo = n => n[zc.campo] >= zc.corte && !(n.sus & (1 | 2 | 4 | 256));
      c.zonas = zc; c.tons = false; c.rotulos = false; if (livre) { c.estilo = n => noTopo(n) ? [1, .95, .7] : [0, .3, .6]; c.tit = 'Zonas dos mais bem colocados'; c.count = `${fmt(zc.nuc.length)} ${zc.nuc.length === 1 ? 'núcleo' : 'núcleos'} · ${zc.nome.toLowerCase()}`; c.leg = ''; }
      c.leg = `<span class="zL">De cada 10 avaliados, no topo: <i class="z0"></i>3 <i class="z1"></i>4 <i class="z2"></i>5 ou mais: núcleo</span>` + (livre ? `<span><i class="sw s1"></i>entre os 20% de nota mais alta</span><span><i class="sw s0"></i>os demais</span>` : c.leg); }
    pintaNucleos(zc);
    const tm = TAMS.find(x => x[0] === selTam.value); if (tm) { const [, campo, nomeT] = tm, est = c.estilo, com = NOS.filter(n => n[campo] >= 0).length;
      c.estilo = n => { const e = est(n), v = n[campo]; return v < 0 ? [e[0], e[1], .6, 1] : [e[0], Math.min(.95, e[1] * (.55 + .085 * v)), zc && lenteIng < 0 && !lente.value ? Math.max(e[0] ? .7 : .4, tamR(v) * .5) : tamR(v)]; }; c.dica = n => n[campo] >= 0 ? `${D.tipos[n.t]} · ${nomeT.toLowerCase()} ${fmt(n[campo], 1)}` : `${D.tipos[n.t]} · sem nota neste critério`;
      const bola = v => { const d = Math.max(4, Math.round(tamR(v) * 5.6)); return `<i class="tamB" style="width:${d}px;height:${d}px"></i>`; };
      c.leg = `<span class="tamL">${esc(nomeT)}: ${bola(1)}1 ${bola(5)}5 ${bola(9)}9 <i class="tamB vaz"></i>sem nota</span>` + c.leg; if (c.tit === 'Todas as fórmulas') c.count = `${fmt(com)} de ${fmt(N)} com nota`; }
    if (sel >= 0) c.notas = [{ i: sel, t: D.marcas[NOS[sel].m].nome + ' ' + NOS[sel].n, larg: 26 }];
    { const b = $('#selMapa'); b.hidden = sel < 0; if (sel >= 0) { const nm = D.marcas[NOS[sel].m].nome + ' ' + NOS[sel].n; b.querySelector('span').textContent = nm; b.setAttribute('aria-label', 'Tirar a seleção de ' + nm); } }
    $('#fig2Tit').textContent = c.tit; $('#fig2Count').textContent = c.count; $('#leg2').innerHTML = c.leg + (verLig || sel >= 0 ? LEG_LIG : ''); return c; }
  function atualiza(im) { mapa2.cena(cenaExp(), im); const o = s => s.selectedOptions[0] ? s.selectedOptions[0].textContent.trim() : '', x = $('#ajusTxt'); if (x) x.textContent = [`tamanho: ${o(selTam).toLowerCase()}`, lenteIng >= 0 ? 'destaque: ' + ING[lenteIng].n : lente.value ? 'destaque: ' + o(lente) : '', $('#verZonas').checked ? 'zonas ligadas' : 'zonas desligadas'].filter(Boolean).join(' · '); }
  // no celular os ajustes ficam recolhidos, para o mapa caber na primeira tela; no computador ficam sempre à mostra
  { const a = $('#ajusta'), mq = matchMedia('(min-width: 860px)'), p = () => { a.open = mq.matches; }; p(); mq.addEventListener('change', p); }
  $('#verLig').addEventListener('change', () => atualiza(true)); selTam.addEventListener('change', () => atualiza());
  lente.addEventListener('change', () => { lenteIng = -1; $('#ingBusca').value = ''; $('#ingSim').hidden = true; atualiza(); });
  // aceita o nome do rótulo e o nome em português que a página usa; se não acha, avisa
  const semAc = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  let ptIng = null; function achaIng(t, ate) { const q = semAc(t); if (!q) return -1; const df = i => ING[i].df, maior = l => l.length ? l.reduce((a, b) => df(b) > df(a) ? b : a) : -1;
    if (!ptIng) { ptIng = []; ING.forEach((g, i) => { if (APELIDO[g.s]) APELIDO[g.s].split(/,\s*/).forEach(x => ptIng.push([semAc(x), i])); }); D.notas.forEach(F => F.formas.forEach(f => { if (f.ing.length) ptIng.push([semAc(f.nome.replace(/ \(.*/, '')), maior(f.ing)]); })); }
    const onde = f => maior(ING.map((g, i) => i).filter(i => f(semAc(ING[i].n)))), pt = f => maior(ptIng.filter(x => f(x[0])).map(x => x[1]));
    for (const f of [x => x === q, x => x.replace(/ \(.*/, '') === q, x => x.startsWith(q), x => x.includes(q)].slice(0, ate || 4)) { const a = pt(f), b = onde(f), r = a < 0 ? b : b < 0 ? a : df(a) >= df(b) ? a : b; if (r >= 0) return r; } return -1; }
  $('#ingBusca').addEventListener('change', e => { const t = e.target.value.trim(); lenteIng = achaIng(t); if (lenteIng >= 0) lente.value = ''; const av = $('#ingNada'); av.hidden = !t || lenteIng >= 0; if (!av.hidden) av.textContent = `Não encontramos “${t}”. Tente o nome que está no rótulo.`; { const ok = $('#ingSim'); ok.hidden = lenteIng < 0; ok.innerHTML = lenteIng < 0 ? '' : `Aceso no mapa. <button type="button" class="lk" data-g="${lenteIng}">Abrir a ficha de ${esc(ING[lenteIng].n)}</button>`; } atualiza(); if (lenteIng >= 0 && innerWidth < 860) $('#fig2').scrollIntoView({ block: 'center', behavior: reduz ? 'auto' : 'smooth' }); });
  $('#zmais').onclick = () => { mapa2.zoom(1.6, mapa2.W / 2, mapa2.H / 2); mapa2.achaPerto(); }; $('#zmenos').onclick = () => mapa2.zoom(1 / 1.6, mapa2.W / 2, mapa2.H / 2); $('#zfit').onclick = () => { mapa2.zoomU = null; atualiza(); };
  // Tela cheia do mapa: ocupa a janela por CSS (funciona em qualquer aparelho) e pede a tela inteira ao navegador onde ele deixa.
  // Sai pelo botão do alto, pelo mesmo botão que abriu, por Esc e pelo "voltar" do celular.
  function telaCheia(abrir, doVoltar) { const h = document.documentElement, exp = $('.exp'), b = $('#zcheia'); if (abrir === cheia()) return;
    if (abrir) { exp.style.minHeight = exp.offsetHeight + 'px'; h.classList.add('cheia'); try { history.pushState({ cheia: 1 }, ''); } catch (e) { } if (h.requestFullscreen) h.requestFullscreen().catch(() => { }); $('#saiCheia').focus({ preventScroll: true }); }
    else { h.classList.remove('cheia'); exp.style.minHeight = ''; if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); try { if (!doVoltar && history.state && history.state.cheia) history.back(); } catch (e) { } b.focus({ preventScroll: true }); }
    b.setAttribute('aria-pressed', abrir); b.setAttribute('aria-label', abrir ? 'Sair da tela cheia' : 'Abrir em tela cheia'); b.title = abrir ? 'Sair da tela cheia' : 'Tela cheia'; mapa2.toque(); }
  $('#zcheia').onclick = () => telaCheia(!cheia()); $('#saiCheia').onclick = () => telaCheia(false);
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) telaCheia(false); }); 
  // tirar a seleção: tocar de novo no mesmo ponto, tocar numa parte vazia do mapa, a etiqueta com ✕ ou Esc (com a ficha já fechada)
  function largaSel() { if (mapa2.sel < 0) return; const era = mapa2.sel; mapa2.sel = -1; atualiza(); if (fic && fic.t === 'p' && fic.id === era) fecha(); }
  $('#selMapa').onclick = () => largaSel();
  function escolhe(i, centra, semPerfil) { mapa2.sel = i; if (centra) mapa2.zoomU = { k: 5, cx: NOS[i].x, cy: NOS[i].y }; atualiza(); if (!semPerfil) abre('p', i); }

  // ------------------------------------------------------------------ perfis de produto e de ingrediente
  const gav = $('#perfil'), gavIn = $('#perfilIn'); let fic = null, quemAbriu = null;
  // fic = a ficha na tela: { t: 'p' | 'i' | 'r', id, n }. Cada ficha é uma casa no histórico; n diz quantas estão empilhadas sobre a tela de trás.
  NOS.forEach(n => { let t = 0; for (let k = 0; k < n.q; k++) t += peso(k); n.sp = t; });
  let INV = null; const inv = () => { if (!INV) { INV = ING.map(() => []); for (const n of NOS) n.l.forEach((g, k) => INV[g].push([n.i, k])); } return INV; };
  // linha do 1%: o primeiro ingrediente que, por lei ou na prática, não passa de 1% da fórmula
  // (a lista dos marcos mora em nota.js, a mesma que a conta da nota usa)
  NOS.forEach(n => { n.l1 = window.NotaFormula ? n.l.findIndex(g => window.NotaFormula.eMarco1(ING[g].s)) : -1; });
  // De onde é a lista. A fonte não informa o país da compra: a pista é o padrão de escrita do rótulo, lido junto com o país da marca.
  function pCorF() { if (pCorF.v == null) { const l = NOS.filter(n => D.grupos[n.g].nome === 'Coreanas'); pCorF.v = l.length ? Math.round(100 * l.filter(n => n.mk === 1).length / l.length) : 0; } return pCorF.v; }
  function origem(n) { const g = D.grupos[n.g].nome, cor = g === 'Coreanas', br = g === 'Brasileiras';
    const curto = ['origem sem pista', 'padrão EUA', br ? 'padrão Brasil/Europa' : 'padrão Europa/Brasil', 'rótulo internacional', 'mais de um padrão'][n.mk];
    const titulo = ['Não deu para saber de onde é', cor ? 'Rótulo em inglês, no padrão dos Estados Unidos' : 'Rótulo no padrão dos Estados Unidos', br ? 'Rótulo no padrão do Brasil e da Europa' : 'Rótulo no padrão da Europa e do Brasil', 'Rótulo internacional, feito para vários países', 'A mesma lista em rótulos de mais de um padrão'][n.mk];
    const pista = [
      'O cadastro original não traz o sinal que usamos para reconhecer o padrão do rótulo.',
      'No cadastro original, os nomes dos ingredientes estão escritos do jeito dos rótulos americanos.' + (cor ? ` Marcas coreanas também escrevem assim nas listas em inglês: é o caso de ${pCorF()}% das fórmulas coreanas deste mapa. Pode ser a versão vendida na Coreia ou a de exportação.` : ''),
      'No cadastro original, os nomes dos ingredientes estão escritos do jeito dos rótulos europeus, que o Brasil também segue.' + (br ? ' Como a marca é brasileira, deve ser a versão vendida aqui.' : ' Pode ser a versão da Europa, a do Brasil ou a de outro país que siga esse padrão.'),
      'No cadastro original, os nomes vêm nos dois jeitos ao mesmo tempo, o americano e o europeu, o que é comum em embalagens que servem a vários países. Não dá para dizer de qual deles é este frasco.',
      `Esta mesma lista foi cadastrada ${n.rep} vezes, em rótulos escritos de jeitos diferentes. É sinal de que a mesma receita circula em mais de um mercado.`][n.mk];
    return { curto, titulo, pista, br: br && n.mk === 2, ano: n.ano }; }
  function origemLinha(n) { const o = origem(n); return o.curto + (o.ano ? ' · lista de ' + o.ano : ''); }
  // a mesma fórmula com outra lista no Open Beauty Facts: o que muda, e a outra lista inteira para comparar com o frasco
  const PAIS = { brazil: 'no Brasil', 'united-states': 'nos Estados Unidos', canada: 'no Canadá', france: 'na França', germany: 'na Alemanha', belgium: 'na Bélgica', 'united-kingdom': 'no Reino Unido', italy: 'na Itália', switzerland: 'na Suíça', greece: 'na Grécia', croatia: 'na Croácia', australia: 'na Austrália', india: 'na Índia', morocco: 'no Marrocos', iceland: 'na Islândia' };
  const eLista = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1];
  function blocoVersao(n) { const v = VERS.get(n.i); if (!v) return ''; const [, nome, cod, paises, l] = v, nm = x => typeof x === 'number' ? ING[x].n : x;
    const la = l.filter(x => !n.l.includes(x)), aqui = n.l.filter(x => !l.includes(x)), comum = l.length - la.length, onde = eLista(paises.map(p => PAIS[p]).filter(Boolean));
    const alguns = a => a.slice(0, 5).map(x => esc(nm(x))).join(', ') + (a.length > 5 ? ` e mais ${a.length - 5}` : '');
    return `<div class="vers"><p class="orig-v">Outra fonte traz uma lista diferente</p>
      <p>No Open Beauty Facts, uma base aberta feita por consumidores, o produto “${esc(nome)}” está registrado como vendido <strong>${onde}</strong>. As duas listas têm ${comum} ingrediente${comum === 1 ? '' : 's'} em comum.</p>
      <p><strong>Só lá (${la.length}):</strong> ${alguns(la)}.</p><p><strong>Só aqui (${aqui.length}):</strong> ${alguns(aqui)}.</p>
      <details><summary>Ver a outra lista inteira</summary><p>${l.map(x => n.l.includes(x) ? esc(nm(x)) : `<b>${esc(nm(x))}</b>`).join(', ')}.</p><p class="dica">Em negrito, o que não está na lista daqui.</p></details>
      <p>Pode ser a receita de outro país, uma fórmula mais nova ou mais antiga, ou um erro de cadastro. As notas desta ficha usam só a lista daqui. <a href="https://world.openbeautyfacts.org/product/${encodeURIComponent(cod)}" target="_blank" rel="noopener">Abrir no Open Beauty Facts</a></p></div>`; }
  function blocoOrigem(n) { const o = origem(n);
    let h = `<div class="orig" id="fOrig"><span class="micro">De onde é esta lista</span><p class="orig-t">${o.titulo}${o.ano ? `<span>Lista cadastrada em ${o.ano}</span>` : ''}</p><p>${o.pista}</p>`;
    h += `<p>${o.br ? '' : '<strong>A versão vendida no Brasil pode ter outra receita.</strong> '}Quem cadastrou a lista no site não informou onde comprou o frasco${o.ano ? `, e a marca pode ter mudado a fórmula depois de ${o.ano}` : ''}. Na dúvida, compare com a lista do frasco que você tem em mãos.</p>`;
    h += blocoVersao(n);
    if (n.irm.length) h += `<p class="orig-v">Outras versões deste produto no mapa <span>(o número diz quanto cada uma se parece com esta, de 0 a 1)</span></p><div class="viz">` + n.irm.map(([q, s]) => linhaProd(q, `${fmt(s / 100, 2)}<small>${esc(origem(NOS[q]).curto)}</small>`)).join('') + '</div>';
    return h + '</div>'; }
  const fnPT = I => I.f.map(f => FUNC[D.funcoes[f]] || D.funcoes[f]);
  const linhaProd = (q, extra, sub) => { const n = NOS[q]; return `<button type="button" class="lp" data-p="${q}">${foto(q, 38)}<span><small data-marca="${n.m}">${esc(D.marcas[n.m].nome)}</small><span>${esc(n.n)}</span>${sub ? `<em class="lps">${sub}</em>` : ''}</span><b>${extra}</b></button>`; };
  // provável dupe: o porquê (lista ou ativos) e o que ajuda a ler o par (mesmo grupo dono, dose diferente, preço por 100 ml ou g)
  const dupeSub = (n, [q, s, tipo, dif]) => { const o = NOS[q], l = [], da = D.marcas[n.m].dono, db = D.marcas[o.m].dono;
    if (da && da === db) l.push('as duas marcas são do mesmo grupo: ' + esc(da));
    if (dif) l.push('as notas das duas diferem em alguma categoria');
    if (n.p100 > 0 && o.p100 > 0 && Math.abs(o.p100 - n.p100) / n.p100 >= .15) l.push(o.p100 < n.p100 ? `${fmt(Math.round(100 * (1 - o.p100 / n.p100)))}% mais barato por 100 ml ou g` : `${fmt(Math.round(100 * (o.p100 / n.p100 - 1)))}% mais caro por 100 ml ou g`);
    return l.join(' · '); };
  const dupeRot = ([, s, tipo]) => tipo === 1 ? (s >= 90 ? 'lista quase idêntica' : 'lista muito parecida') : 'mesmos ativos, base parecida';
  const precoLista = q => { const of = PRE.get(q); if (!of) return ''; const o = of.slice().sort((x, y) => (y[5] ? 1 : 0) - (x[5] ? 1 : 0) || x[0] - y[0])[0]; return `<small class="pz">${reais(o[0])}${o[1] ? ` · ${fmt(o[1], o[1] % 1 ? 1 : 0)} ${o[2]}` : ''}</small>`; };
  // ---- o que o texto da marca promete, ao lado do que a lista sustenta. O texto não é copiado: só a etiqueta (prepara_promessas.py)
  const PROMO = [[1, 'hidratar', 'Hidratar'], [2, 'manchas', 'Clarear manchas ou uniformizar o tom'], [4, 'acne', 'Combater a acne'], [8, 'antissinais', 'Suavizar rugas ou firmar'], [16, 'acalmar', 'Acalmar ou proteger a barreira'], [32, 'textura', 'Renovar a textura ou os poros']], CAMPOC = { hidratar: 'nh', manchas: 'nm', acne: 'na', antissinais: 'ns', acalmar: 'nc', textura: 'nx' };
  function blocoPromessa(n) { const p = (D.prom || [])[n.i] || 0; if (!p) return ''; const r = notasDe(n), l = [], valem = r && !(n.sus & ((D.semOrdem || 0) | 32 | D.igualOutra)), PS = D.tipos[n.t] === 'Protetor solar';
    if (valem) PROMO.forEach(([b, id, t]) => { if (!(p & b)) return; const v = n[CAMPOC[id]]; l.push([t, v >= 5 ? 'a lista sustenta bem' : v >= 1 ? 'a lista sustenta em parte' : 'não achamos na lista o que sustente', v >= 1 ? fmt(v, 1) : '–']); });
    if (p & 128) l.push(n.sb & 1 ? ['Não ter perfume', 'a lista traz perfume: pode ser de outra versão', '–'] : ['Não ter perfume', n.sb & 2 ? 'a lista não traz perfume, mas traz um alérgeno de perfume' : 'a lista confirma', n.sb & 2 ? '–' : '✓']);
    if (valem && p & 64 && !(p & 2)) l.push(['Dar luminosidade', 'não temos nota para isso', '–']);
    if (!l.length) return ''; return `<h4>O que promete e o que a lista sustenta</h4><div class="prom">${l.map(([a, b, c]) => `<div><span>${a}<small>${b}</small></span><b>${c}</b></div>`).join('')}</div><p class="dica">As promessas saem do texto de apresentação cadastrado no INKEEDecoder, que costuma vir da marca. O número é a nota da fórmula nesse objetivo: 5 ou mais, sustenta bem.${p & 256 ? ' O texto também cita testes, mas não traz o estudo.' : ''}${PS ? ' A proteção contra o sol não dá para conferir pela lista.' : ''} Lista fraca não prova que o produto não funciona.</p>`; }
  // ---- embalagem: só aparece nos produtos com vitamina C pura, retinol, retinal ou HPR, os que mais sofrem com ar e luz. Não entra na nota.
  const EMBAL = new Map(D.embalagem || []), EMBT = { P: 'um pote', B: 'uma bisnaga', V: 'um frasco com válvula ou spray', C: 'um frasco com conta-gotas ou bico', F: 'um frasco de tampa', A: 'doses separadas (ampola ou cápsula)', S: 'um bastão', D: 'máscara, disco ou adesivo', Y: 'um pote de pó seco' }, FRAGIL = /^(ascorbic-acid|retinol|retinal|hydroxypinacolone-retinoate)$/;
  function blocoEmbalagem(n) { const t = EMBAL.get(n.i); if (!t) return ''; const at = n.l.filter(g => FRAGIL.test(ING[g].s)).map(g => `<button type="button" class="lk" data-g="${g}">${esc(formaCurta(g))}</button>`), um = at.length === 1, quem = juntaE(at);
    const fim = t === 'P' ? `Cada vez que o pote abre, o creme todo encosta no ar e na luz. Bisnaga e frasco com válvula protegem mais.` : t === 'C' || t === 'F' ? 'O ar entra cada vez que o frasco abre. Feche logo depois de usar e guarde longe da luz.' : t === 'V' || t === 'B' ? 'É um tipo de embalagem que deixa entrar pouco ar.' : t === 'A' ? 'Cada dose só abre na hora do uso.' : t === 'Y' ? 'Seca, a vitamina C dura mais; depois de misturada, use logo.' : '';
    return `<h4>A embalagem</h4><p class="nota">Pela foto, vem em ${EMBT[t]}. Aqui isso importa porque ${quem} ${um ? 'perde' : 'perdem'} força com ar e luz. ${fim} Não muda a nota: não temos estudo que diga quanto se perde em cada embalagem.</p>`; }
  const formaCurta = g => { const r = (NOTA.get(g) || [])[0]; return r ? D.notas[r[0]].formas[r[1]].nome.replace(/ \(.*/, '').toLowerCase() : ING[g].n; };
  // ---- ingredientes não ativos: a ficha de cada um e o resumo da base do produto
  const BAS = new Map(); (D.basicos || []).forEach((F, a) => F.itens.forEach((f, b) => f.ing.forEach(g => { if (!BAS.has(g)) BAS.set(g, []); BAS.get(g).push([a, b]); }))); const basDe = g => (BAS.get(g) || []).map(([a, b]) => [D.basicos[a], D.basicos[a].itens[b]]);
  const NIVS = ['', 'é dos que mais dão alergia, ou é proibido em produto que fica na pele', 'dá alergia com frequência ou enfraqueceu a barreira da pele em testes', 'irrita ou dá alergia em parte das pessoas', 'raramente irrita ou dá alergia', 'quase nunca irrita'], COB = ['não segura', 'segura pouco', 'segura bem'], cinco = v => `${fmt(v)} de 5`;
  function blocoBase(g) { const v = new Set(), l = basDe(g).filter(([, f]) => (f.s != null || f.d != null || f.frase) && !v.has(f.nome) && v.add(f.nome)).filter((x, i, t) => x[1].s != null || x[1].d != null || !t.some(y => y !== x && (y[1].s != null || y[1].d != null))); if (!l.length) return ''; return l.map(([F, f]) => { const jaTem = (NOTA.get(g) || []).length > 0, q = [f.s != null && !jaTem ? `<div><b>${cinco(f.s)}</b><span>suavidade: ${NIVS[f.s]}</span></div>` : '', f.d != null ? `<div><b>${cinco(f.d)}</b><span>desempenho entre os ${esc(F.nome.toLowerCase())}</span></div>` : ''].filter(Boolean);
      return `<h4>O papel dele na fórmula</h4>${f.frase ? `<p class="nota">${esc(f.frase)}</p>` : ''}${q.length ? `<div class="nums" style="grid-template-columns: repeat(${q.length}, minmax(0, 1fr))">${q.join('')}</div>` : ''}${f.cobre ? `<p class="nota">Contra bactérias, ${COB[f.cobre[0]]}; contra leveduras, ${COB[f.cobre[1]]}; contra mofo, ${COB[f.cobre[2]]}.${f.ph ? ` Faixa de pH: ${esc(f.ph)}.` : ''}</p>` : ''}${f.lim && (f.lim[0] || f.lim[1]) ? `<p class="nota">Limite: ${esc((f.lim[1] && f.lim[1] === f.lim[0] ? ['na Europa e no Brasil, ' + f.lim[0]] : F.id === 'conservantes' ? [f.lim[0] ? 'na Europa, ' + f.lim[0] : '', f.lim[1] ? 'no Brasil, ' + f.lim[1] : ''] : [f.lim[0]]).filter(Boolean).join('; '))}</p>` : ''}${f.al ? `<p class="nota">Alergia: ${esc(f.al.replace(/^([^:.,]{3,24}): /, (_, x) => x[0].toLowerCase() + x.slice(1) + ', '))}</p>` : ''}<p class="dica">${q.length ? 'Notas de 1 a 5, em rascunho, comparando só ingredientes do mesmo papel. Não entram na nota do produto.' : jaTem ? 'A tolerância dele está na nota do ingrediente, acima.' : 'Ainda sem nota: não achamos prova suficiente, ou o papel dele aqui é outro.'}${f.fontes.length ? ` Fontes: ${f.fontes.map((u, k) => `<a href="${esc(u)}" target="_blank" rel="noopener">${k + 1}</a>`).join(', ')}.` : ''}</p>`; }).join(''); }
  // ingrediente sem nota, mas com a busca de estudos feita: diz o que achamos
  const TRI = new Map(D.triagem || []), TRIT = { nenhum: '', so_combinado: 'Só achamos estudo em pessoas com fórmulas que juntam outros ativos. Não dá para saber quanto é dele.', sem_controle: 'Há estudo em pessoas, mas sem comparar com um creme sem ele.', controlado: 'Há estudo em pessoas que compara com um produto sem ele, mas em feridas, e não em pele inteira.' };
  function blocoTriagem(g) { const t = TRI.get(g); if (!t || (NOTA.get(g) || []).length) return ''; return `<h4>Ainda sem nota</h4><p class="nota">${esc(t.o)}${/[.!?]$/.test(t.o) ? '' : '.'} ${TRIT[t.e] || ''}</p>${t.r ? `<p class="nota">${esc(t.r)}</p>` : ''}${t.al ? `<p class="nota">Atenção: ${esc(t.al)}</p>` : ''}${t.f.length ? `<p class="dica">Fontes: ${t.f.map((u, k) => `<a href="${esc(u)}" target="_blank" rel="noopener">${k + 1}</a>`).join(', ')}.</p>` : ''}`; }
  function blocoBaseProduto(n) { if (!BAS.size) return ''; const cob = [0, 0, 0], cons = [], sens = []; n.l.forEach(g => basDe(g).forEach(([F, f]) => { if (f.cobre && /conservante|refor/i.test(f.papel)) { f.cobre.forEach((c, k) => cob[k] = Math.max(cob[k], c)); if (!cons.includes(g)) cons.push(g); } if (f.s != null && f.s <= 2 && !sens.some(x => x[0] === g)) sens.push([g, f]); }));
    if (!cons.length && !sens.length) return ''; const lk = g => `<button type="button" class="lk" data-g="${g}">${esc(ING[g].n)}</button>`, falta = ['bactérias', 'leveduras', 'mofo'].filter((_, k) => cob[k] < 2), enx = D.tipos[n.t] === 'Limpeza' || D.tipos[n.t] === 'Cabelo';
    return `<h4>A base da fórmula</h4>${cons.length ? `<p class="nota">Conserva com ${juntaE(cons.slice(0, 6).map(lk))}. ${falta.length ? `Pelas fichas, nenhum deles sozinho segura bem ${juntaE(falta)}. Isso é comum: a mistura, o pH e a embalagem completam a proteção, e o rótulo não mostra tudo.` : 'Juntos, cobrem bactérias, leveduras e mofo.'}</p>` : ''}${sens.length ? `<p class="nota">Na base, ${sens.length === 1 ? 'este ingrediente tem' : 'estes ingredientes têm'} suavidade baixa: ${juntaE(sens.map(([g]) => lk(g)))}.${enx ? ' Em produto de enxaguar, o contato é curto.' : ''}</p>` : ''}`; }
  // ---- procurar o produto nas lojas: para quem não tem preço aqui. Só abre a busca da loja; nenhum dado da pessoa vai junto
  function blocoBusca(n) { if (PRE.has(n.i)) return ''; const q = encodeURIComponent((D.marcas[n.m].nome + ' ' + n.n).replace(/\([^)]*\)/g, ' ').replace(/[^\p{L}\p{N}%.+ ]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 90)); return `<div class="orig preco"><p class="orig-t">Procurar nas lojas</p><p>Não temos o preço deste produto. Estes botões abrem a busca pelo nome; pode não haver resultado, ou vir outro produto.</p><div class="busL"><a href="https://www.epocacosmeticos.com.br/pesquisa?q=${q}" target="_blank" rel="noopener">Época Cosméticos</a><a href="https://www.google.com/search?tbm=shop&amp;hl=pt-BR&amp;gl=br&amp;q=${q}" target="_blank" rel="noopener">Google Shopping</a></div></div>`; }
  function blocoPreco(n) { const of = PRE.get(n.i); if (!of) return ''; const P = D.precos;
    return '<div class="orig preco"><p class="orig-t">Preço no Brasil</p>' + of.map(o => `<p class="pr-l"><b>${reais(o[0])}</b>${o[1] ? `<span>${fmt(o[1], o[1] % 1 ? 1 : 0)} ${o[2]} · ${reais(o[0] / o[1] * 100)} por 100 ${o[2]}</span>` : ''}${o[5] ? '' : '<em>sem estoque na consulta</em>'}<a href="${esc(o[4])}" target="_blank" rel="noopener">${esc((P.lojas && P.lojas[o[6]]) || P.loja)}: ${esc(o[3])}</a></p>`).join('')
      + `<p>${of.some(o => o[1]) ? 'O valor em destaque é o preço da embalagem. A conta por 100 ml ou 100 g ao lado só serve para comparar embalagens de tamanhos diferentes. ' : ''}Preços consultados em ${dataBR(P.data)} (${esc(P.loja)}). O produto da loja foi ligado a esta fórmula pelo nome: confira se é o mesmo. A lista de ingredientes daqui pode ser de outra versão do produto.</p></div>`; }
  // as fórmulas do mesmo tipo mais próximas em outras marcas, com a mesma conta de semelhança do mapa
  function perto(n) { const c = new Map(), t = NOS[n.i].sp; n.l.forEach((g, k) => { const w = peso(k); inv()[g].forEach(([i, j]) => { const o = NOS[i]; if (o.t === n.t && o.m !== n.m && !(o.sus & 7)) c.set(i, (c.get(i) || 0) + Math.min(w, peso(j))); }); });
    return [...c].map(([i, v]) => [i, v / (t + NOS[i].sp - v)]).filter(([, s]) => s >= .2).sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 3); }
  function perfilProduto(i) { const n = NOS[i], m = D.marcas[n.m];
    let h = `<div class="fcab">${foto(i, 92)}<div><span class="micro">Produto · ${window.linkMarca(D, n.m)}</span><h3>${esc(n.n)}</h3></div></div>`;
    h += `<p class="fsub">${esc(D.tipos[n.t])} · ${n.q} ingrediente${n.q === 1 ? '' : 's'}</p>`;
    const sobre = `<p>${esc(D.tipos[n.t])} de marca do tipo ${esc(D.grupos[n.g].nome)}, com ${n.q} ingrediente${n.q === 1 ? '' : 's'}. No mapa, fica no bairro <button type="button" class="lk" data-r="${n.c}">${esc(nomeCluster(n.c, true))}</button>.${n.q < 5 ? ' É uma lista curta: poucos produtos se parecem com ela, e por isso o ponto costuma ficar solto, na beira do bairro.' : ''}${m.dono && m.dono !== m.nome ? ' A marca pertence a ' + window.linkDono(D, m.dono) + '.' : ''}${n.rep > 1 ? ` ${n.rep} cadastros trazem esta mesma lista.` : ''}${n.outros.length ? ' Também aparece como ' + n.outros.map(esc).join('; ') + '.' : ''}</p>`;
    const bN = blocoNotas(n), limp = D.tipos[n.t] === 'Limpeza', res = [];
    if (n.ge >= 0) res.push([fmt(n.ge, 1), 'nota geral']); if (limp) { if (n.nl >= 0) res.push([fmt(n.nl, 1), 'suavidade']); } else if (bN) { const r = notasDe(n), C = MOTOR.categorias.filter(c => r[c.id].nota >= 1).sort((x, y) => r[y.id].nota - r[x.id].nota)[0]; if (C) res.push([fmt(r[C.id].nota, 1), `melhor nota: ${esc(C.nome.toLowerCase())}`]); }
    { const of = PRE.get(i); if (of) { const o = of.slice().sort((x, y) => (y[5] ? 1 : 0) - (x[5] ? 1 : 0) || x[0] - y[0])[0]; res.push([reais(o[0]), o[5] ? 'menor preço no Brasil' : 'preço, sem estoque']); } }
    if (res.length) h += `<div class="nums fres" style="--k:${res.length}">${res.map(([b, t]) => `<div><b>${b}</b><span>${t}</span></div>`).join('')}</div>`;
    h += blocoSuspeita(n);
    if (n.q <= 12) { const lim = s => s.toLowerCase().replace(/\([^)]*\)/g, '').replace(/[^a-z0-9à-ú%]+/g, ' ').trim(), nm = lim(n.n), o = NOS.filter(x => x.m === n.m && x.i !== i && x.q >= 2.5 * n.q && lim(x.n) === nm).sort((a, b) => b.q - a.q)[0];
      if (o) h += `<div class="alerta"><strong>Esta lista pode estar incompleta</strong><p>Ela tem ${n.q} ingredientes. Há <button type="button" class="lk" data-p="${o.i}">outro cadastro com o mesmo nome</button> e ${o.q} ingredientes. Pode ser uma versão diferente ou um cadastro pela metade: compare com o frasco.</p></div>`; }
    h += blocoUso(n);
    // proibido em algum país fica no alto, com os alertas; o que só tem teto vai para depois das notas
    const reg = (l, t) => l.length ? `<h4>${t}</h4>` + l.map(k => { const s = D.reg.subs[k], g = s.ing.find(x => n.l.includes(x)); const pro = s.regras.filter(r => r.status === 'proibido'); return `<div class="regra"><button type="button" class="lk" data-g="${g}">${esc(s.nome)}</button><span>${s.presenca ? pro.map(r => `${esc(r.j)}: ${r.desde > D.reg.hoje ? 'sai em ' : 'proibido desde '}${dataBR(r.desde)}`).join(' · ') : 'Tem teto de concentração em algum mercado; o rótulo não permite conferir a dose.'}</span></div>`; }).join('') : '';
    const pre = k => D.reg.subs[k].presenca; h += reg(n.rs.filter(pre), 'Atenção regulatória');
    { const o = origem(n); h += `<p class="proc">${o.ano ? `Lista cadastrada em ${o.ano}. ` : ''}${o.br ? 'Rótulo no padrão do Brasil.' : 'A versão vendida no Brasil pode ser outra.'} <button type="button" class="lk" data-ir="fOrig">Ver de onde veio</button></p>`; }
    h += `<div class="acoes"><button type="button" data-ir="fPar">Ver parecidos</button><button type="button" class="sec" data-mapa-p="${i}">Ver no mapa</button></div>`;
    h += blocoGeral(n) + bN + blocoLimpeza(n) + blocoPromessa(n) + blocoSensivel(n) + blocoEmbalagem(n) + blocoBaseProduto(n) + reg(n.rs.filter(k => !pre(k)), 'Tem limite de dose em algum país') + '<div id="fPar"></div>';
    if (n.dp.length) h += '<h4>Prováveis dupes em outras marcas</h4><div class="viz dup">' + n.dp.map(d => linhaProd(d[0], `${fmt(d[1] / 100, 2)}<small>${dupeRot(d)}</small>${precoLista(d[0])}`, dupeSub(n, d))).join('') + '</div><p class="dica">Dupe, aqui, é um produto de outra marca com a lista de ingredientes muito parecida, ou com os mesmos ativos e nota próxima numa base parecida. O número vai de 0 a 1 e mede o quanto as duas listas coincidem. Não garante a mesma textura nem o mesmo resultado na pele: o rótulo não traz as quantidades exatas.' + (D.tipos[n.t] === 'Protetor solar' ? ' <strong>Lista parecida não quer dizer proteção igual:</strong> compare o FPS e a proteção UVA no rótulo.' : '') + '</p>';
    // sem dupe, as três fórmulas do mesmo tipo mais próximas em outras marcas; o número e a palavra dizem o quanto são distantes
    const deFora = n.dp.length ? [] : perto(n), daCasa = n.v.filter(([q]) => !n.dp.some(d => d[0] === q) && !deFora.some(d => d[0] === q)), irm = new Set(n.irm.map(x => x[0]));
    if (!n.dp.length) h += '<h4>Parecidos em outras marcas</h4>' + (deFora.length ? `<p class="dica">Não achamos um provável dupe em outra marca. ${deFora.length > 1 ? 'As fórmulas do mesmo tipo que chegam mais perto são estas' : 'A fórmula do mesmo tipo que chega mais perto é esta'}:</p><div class="viz fora">` + deFora.map(([q, s]) => linhaProd(q, `${fmt(s, 2)}<small>${palavra(s)}</small>${precoLista(q)}`)).join('') + '</div>' : '<p class="dica">Nenhuma fórmula do mesmo tipo, em outra marca, chega perto desta lista.</p>');
    const mesma = daCasa.filter(([q]) => NOS[q].m === n.m && !irm.has(q)), outras = n.dp.length ? daCasa.filter(([q]) => NOS[q].m !== n.m) : [], lv = l => '<div class="viz">' + l.map(([q, s]) => linhaProd(q, `${fmt(s / 100, 2)}<small>${palavra(s / 100)}</small>${precoLista(q)}`)).join('') + '</div>';
    if (outras.length) h += '<h4>Outras fórmulas parecidas</h4>' + lv(outras); if (mesma.length) h += '<h4>Parecidos da mesma marca</h4>' + lv(mesma);
    h += (n.v.some(([q]) => PRE.has(q)) || n.dp.some(([q]) => PRE.has(q)) || deFora.some(([q]) => PRE.has(q)) ? '<p class="dica">O valor em reais é o preço do produto na loja brasileira onde ele sai mais barato, com o tamanho da embalagem ao lado.</p>' : '');
    // faixas prováveis de quantidade: três bandas (mais de 5%, de 1% a 5%, menos de 1%), pela posição, pela linha do 1% e pelos marcos
    const semOrd = !!(n.sus & (D.semOrdem || 0)), DS = MOTOR && !semOrd ? MOTOR.doses(n.l.map(g => ING[g].s), CONC.get(n.i) || {}, n.n) : null, temLinha = DS && DS.M.linha > 0;
    const LI = window.ListaIng, NBAN = ['Provavelmente mais de 5% cada', 'Provavelmente de 1% a 5% cada', temLinha ? 'Provavelmente menos de 1% cada' : 'Quantidades pequenas (esta lista não tem um marco do 1%)'];
    const sl = n.l.map(g => ING[g].s), PV = DS ? LI.provaveis(sl, DS, NF) : null, pesa = pesaNaNota(n), tipoN = D.tipos[n.t]; let bAtual = -1; const conta = {}; let nPesa = 0, nAt = 0;
    const linhas = n.l.map((g, k) => { const I = ING[g], b = DS ? DS.bandas[k] : -1, al = alegaDe(n, I.s), dc = al ? al[1] : DS ? DS.dec[I.s] : 0, ps = pesa.get(I.s) || [], at = SENS && I.se ? SENS.classes.find(x => x.id === I.se && !x.info) : null, pv = PV && PV[k];
      const pap = LI.papel(I.s, I.f.map(f => D.funcoes[f]), tipoN, ps.some(x => x !== 'Hidratar'), TEMNOTA.has(g)), P = LI.PAPEIS.find(x => x[0] === pap), f = pap === 'ativo' && I.f.length && LI.papel(I.s, I.f.map(f => D.funcoes[f]), tipoN, false) !== 'ativo' ? fnPT(I).find(x => ['clareador', 'antiacne', 'esfoliante', 'calmante', 'comunicador celular', 'antioxidante'].includes(x)) || 'ativo' : fnPT(I)[0] || (pap === 'sem' ? '' : P[1].toLowerCase());
      conta[pap] = (conta[pap] || 0) + 1; if (ps.length) nPesa++; if (at) nAt++; let div = '';
      if (b > bAtual) { bAtual = b; div = `<div class="l1 b${b}">${NBAN[b]}</div>`; }
      const tit = pv ? (pv.dec ? '' : `quantidade provável: de ${pctq(pv.lo)} a ${pctq(pv.hi)}`) : '';
      return div + `<button type="button" class="li ig${at ? ' at' : ps.length ? ' ps' : ''}" data-g="${g}" data-pp="${pap}${ps.length ? ' pesa' : ''}${at ? ' atencao' : ''}"${pv ? ` style="--wn:${LI.barra(pv.v).toFixed(3)}"` : ''}${tit ? ` title="${tit}"` : ''}><span class="p">${k + 1}</span><span class="ic" title="${esc(P[1])}">${P[3]}<span class="so">${esc(P[1])}. </span></span><span class="nm">${esc(I.n)}${ap(g)}${dc ? ` <small class="dec${al ? ' al' : ''}" title="${al ? 'a marca diz isso, mas a posição na lista não sustenta' : 'porcentagem informada pela marca'}">${al ? 'a marca diz ' : ''}${fmt(dc, dc < 10 && dc % 1 ? (dc * 10 % 1 ? 2 : 1) : 0)}%</small>` : ''}${ps.length || at ? `<span class="tg">${ps.length ? `<span class="tP">pesa em ${esc(juntaE(ps.map(x => x === 'Acalmar e barreira' ? 'acalmar' : x.toLowerCase())))}</span>` : ''}${at ? `<span class="tA">atenção: ${esc(at.nome[0].toLowerCase() + at.nome.slice(1).replace('mi ou mci', 'MI ou MCI'))}</span>` : ''}</span>` : ''}</span><span class="fn" title="${esc(FUNCEX[f] || '')}">${esc(f)}</span></button>`; }).join('');
    const chip = (id, nome, q, ic, cl) => `<button type="button" class="pch ${cl || ''}" data-pap="${id}" aria-pressed="false">${ic}<span>${nome}</span><b>${q}</b></button>`;
    h += `<h4>Ingredientes, na ordem do rótulo</h4><p class="dica">${semOrd ? 'Nesta lista a ordem não indica a quantidade, então não há barras nem faixas. ' : 'Quem vem primeiro entra em maior quantidade. A barra mostra a quantidade provável; é uma estimativa. '}Toque num ingrediente para saber mais, ou num símbolo abaixo para destacar quem tem aquele papel.</p>${blocoAlegado(n, ALEG.get(n.i))}<div class="paps" role="group" aria-label="Destacar na lista">${nPesa ? chip('pesa', 'Pesa na nota', nPesa, '<i class="pt"></i>', 'cP') : ''}${nAt ? chip('atencao', 'Pede atenção', nAt, '<i class="pt"></i>', 'cA') : ''}${LI.PAPEIS.filter(p => conta[p[0]]).map(p => chip(p[0], p[1], conta[p[0]], p[3])).join('')}</div><p class="papX" id="papX" aria-live="polite" hidden></p><div class="lista ilista">${linhas}</div>`;
    h += blocoPreco(n) + blocoBusca(n) + blocoOrigem(n) + `<div class="sobre">${sobre}<p><a href="https://inkeedecoder.com/products/${encodeURI(n.s)}" target="_blank" rel="noopener">Ver o cadastro no INKEEDecoder</a></p></div>`;
    return h; }
  // quem mais conta em cada nota (soma 1 ponto ou mais num objetivo que chegou a 1), com os objetivos pelo nome
  const pctq = v => v < 1 ? (v < .1 ? 'menos de 0,1%' : fmt(v, 1) + '%') : fmt(v, v < 10 && v % 1 ? 1 : 0) + '%';
  const TEMNOTA = new Set((D.ingNota || []).filter(([, F]) => !/Umectantes|Oclusivos/.test(D.notas[F].familia)).map(([g]) => g));
  function pesaNaNota(n) { const m = new Map(), r = ['Maquiagem', 'Cabelo', 'Desodorante'].includes(D.tipos[n.t]) ? null : notasDe(n); if (!r) return m;
    MOTOR.categorias.forEach(C => { if (!(r[C.id].nota >= 1)) return; Object.values(r[C.id].pilares).forEach(p => p.det.forEach(d => { if (d.soma < 1) return; const l = m.get(d.slug) || []; if (!l.includes(C.nome)) l.push(C.nome); m.set(d.slug, l); })); }); return m; }
  function destacaPapel(b) { const cx = b.closest('.paps'), lis = cx.parentElement.querySelector('.ilista'), x = cx.parentElement.querySelector('.papX'), on = b.getAttribute('aria-pressed') !== 'true', id = b.dataset.pap;
    cx.querySelectorAll('.pch').forEach(c => c.setAttribute('aria-pressed', String(on && c === b))); lis.classList.toggle('foco', on); lis.querySelectorAll('.li').forEach(l => l.classList.toggle('sim', on && l.dataset.pp.split(' ').includes(id)));
    const P = window.ListaIng.PAPEIS.find(p => p[0] === id); x.hidden = !on; x.textContent = !on ? '' : id === 'pesa' ? 'Pesa na nota: soma 1 ponto ou mais em pelo menos um objetivo.' : id === 'atencao' ? 'Pede atenção: perfume, alérgeno de perfume ou conservante que mais dá alergia. Só importa para quem é sensível a eles.' : `${P[1]}: ${P[2]}.`; }
  function perfilIngrediente(g) { const I = ING[g], oc = inv()[g], n = oc.length, pos = oc.map(o => o[1] + 1).sort((a, b) => a - b), base = n / N > .5;
    const acima = oc.filter(([i, k]) => NOS[i].l1 < 0 || k < NOS[i].l1).length;
    let h = `<span class="micro">Ingrediente</span><h3>${esc(I.n)}</h3>${apelido(g) ? `<p class="apelido">em português: ${esc(apelido(g))}</p>` : ''}`;
    const fs = fnPT(I); h += `<p>${fs.length ? 'Para que serve: ' + fs.map(f => `<strong>${esc(f)}</strong>${FUNCEX[f] ? ' (' + esc(FUNCEX[f]) + ')' : ''}`).join('; ') + '.' : 'O site de origem não registra para que ele serve.'}${I.av ? ` Nota do site: ${AVAL[I.av]}.` : ''}${I.irr || I.com ? ` Irritação ${esc(I.irr || '—')}, comedogenicidade ${esc(I.com || '—')} (escala de 0 a 5 do site).` : ''}</p>`;
    if (I.ex) h += `<p class="selo">Aparece quase só em marcas de <strong>${esc(I.ex)}</strong>. Isso costuma indicar ativo próprio da casa, mas não prova patente.</p>`;
    h += blocoSensIng(g);
    if (I.rg >= 0) h += '<h4>Regulação</h4>' + D.reg.subs[I.rg].regras.map(regraHTML).join('');
    h += blocoNota(g) + blocoTriagem(g) + blocoBase(g);
    h += blocoTens(g);
    h += `<div class="nums"><div><b>${fmt(n)}</b><span>fórmulas (${fmt(100 * n / N, 1)}%)</span></div><div><b>${pos[pos.length >> 1]}ª</b><span>posição típica na lista</span></div><div><b>${fmt(100 * acima / n)}%</b><span>das vezes em dose de 1% ou mais</span></div></div>`;
    { const pi = PING.get(g); if (pi) h += `<p class="dica"><strong>Preço de quem leva:</strong> os ${pi[2]} produtos de cuidado com a pele que têm este ingrediente e preço no Brasil custam ${reais(pi[1])} por 100 ml, no valor do meio. Entre todos os que têm preço, o valor do meio é ${reais(D.precos.mediana)}. Isso mostra em que faixa de preço o ingrediente costuma aparecer, não quanto ele custa.</p>`; }
    h += `<div class="acoes"><button type="button" data-mapa-g="${g}">Acender no mapa</button></div>`;
    // em que altura da lista
    const FX = [[1, 1], [2, 2], [3, 3], [4, 5], [6, 8], [9, 12], [13, 18], [19, 26], [27, 99]], cont = FX.map(([a, b]) => pos.filter(p => p >= a && p <= b).length), mx = Math.max(...cont);
    h += '<h4>Em que altura da lista ele aparece</h4><div class="hist">' + FX.map(([a, b], k) => `<div title="${fmt(cont[k])} fórmulas"><i style="height:${Math.max(2, Math.round(64 * cont[k] / mx))}px"></i><span>${a === b ? a + 'º' : b > 90 ? a + '+' : a + '–' + b}</span></div>`).join('') + '</div>';
    // por grupo e por marca
    const pg = D.grupos.map((gr, k) => [gr.nome, oc.filter(([i]) => NOS[i].g === k).length / gr.n]), pm = D.marcas.map((m, k) => [m.nome, oc.filter(([i]) => NOS[i].m === k).length / m.n, k]).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const barras = l => { const m = Math.max(.0001, ...l.map(x => x[1])); return '<div class="bars">' + l.map(([t, v, k]) => `<div><span>${k == null ? esc(t) : window.linkMarca(D, k)}</span><i style="--w:${(100 * v / m).toFixed(1)}%"></i><b>${fmt(100 * v, v < .1 ? 1 : 0)}%</b></div>`).join('') + '</div>'; };
    if (D.grupos.length > 1) h += '<h4>Em cada tipo de marca, quantas fórmulas o usam</h4>' + barras(pg);
    h += '<h4>Marcas que mais usam</h4>' + barras(pm);
    // ranking pela fatia da fórmula
    const rk = oc.map(([i, k]) => [i, k, peso(k) / NOS[i].sp]).sort((a, b) => b[2] - a[2] || NOS[a[0]].q - NOS[b[0]].q);
    h += `<h4>Produtos em que ele vem mais alto na lista</h4><p class="nota">${base ? `Ele está em ${fmt(100 * n / N)}% das fórmulas e quase sempre no topo da lista, então ordenar pela posição empataria tudo. ` : ''}A ordem é pela fatia da fórmula: o peso da posição dele dividido pelo peso da lista inteira. Quanto menos ingredientes dividem o topo com ele, maior a fatia.</p>`;
    h += '<div class="viz rank">' + rk.slice(0, 40).map(([i, k, f], r) => `<div class="rk${r >= 12 ? ' mais' : ''}"><em>${r + 1}</em>${linhaProd(i, `${k + 1}º de ${NOS[i].q}<small>fatia ${fmt(100 * f, f < .1 ? 1 : 0)}%</small>`)}</div>`).join('') + '</div>' + (rk.length > 12 ? '<button type="button" class="vermais" data-vermais>Mostrar até 40</button>' : '');
    if (base) { const sem = N - n, tipos = {}; const tem = new Set(oc.map(o => o[0])); NOS.forEach(x => { if (!tem.has(x.i)) tipos[D.tipos[x.t]] = (tipos[D.tipos[x.t]] || 0) + 1; }); const tt = Object.entries(tipos).sort((a, b) => b[1] - a[1]).slice(0, 3);
      h += `<h4>Onde ele não entra</h4><p>${fmt(sem)} fórmulas não o listam. Os tipos mais comuns entre elas: ${tt.map(([t, v]) => `${esc(t.toLowerCase())} (${fmt(v)})`).join(', ')}.</p>`; }
    return h; }
  function perfilRegiao(c) { const k = D.clusters[c], barras = l => { const m = Math.max(.0001, ...l.map(x => x[1])); return '<div class="bars">' + l.map(([t, v, k]) => `<div><span>${k == null ? esc(t) : window.linkMarca(D, k)}</span><i style="--w:${(100 * v / m).toFixed(1)}%"></i><b>${fmt(100 * v)}%</b></div>`).join('') + '</div>'; };
    let h = `<span class="micro">Bairro do mapa · ${esc(D.familias[k.familia] || '')}</span><h3>${esc(k.nome)}</h3><p>${esc(k.resumo)}</p>`;
    h += `<p class="selo">Um bairro junta <strong>fórmulas parecidas</strong>, não um tipo de produto. Por isso um limpador pode morar ao lado de um creme: os dois saíram da mesma receita de base.</p>`;
    h += `<div class="nums"><div><b>${fmt(k.n)}</b><span>fórmulas</span></div><div><b>${fmt(k.medIng)}</b><span>ingredientes numa fórmula típica</span></div><div><b>${fmt(k.pMarca)}%</b><span>são da ${window.linkMarca(D, k.marcasTodas[0][0])}</span></div></div>`;
    h += `<div class="acoes"><button type="button" data-mapa-r="${c}">Ver no mapa</button></div>`;
    h += '<h4>Que tipos de produto tem aqui dentro</h4>' + barras(k.tiposTodos.map(([t, v]) => [D.tipos[t], v / k.n]));
    h += '<h4>De que marcas</h4>' + barras(k.marcasTodas.map(([m, v]) => [D.marcas[m].nome, v / k.n, m]));
    h += '<h4>O que estas fórmulas têm em comum</h4><p class="dica">Ingredientes muito mais frequentes aqui do que no resto do mapa.</p><div class="lista">' + k.dist.slice(0, 8).map(d => `<button type="button" class="li" data-g="${d[0]}" style="--wn:${(d[1] / 100).toFixed(2)}"><span class="p"></span><span class="nm">${esc(ING[d[0]].n)}${ap(d[0])}</span><span class="fn">${d[1]}% aqui · ${d[2]}% fora</span></button>`).join('') + '</div>';
    h += '<h4>Alguns produtos deste bairro</h4><div class="viz">' + k.exemplos.map(i => linhaProd(i, esc(D.tipos[NOS[i].t]))).join('') + '</div>';
    return h; }
  const slugDe = (t, id) => { const s = t === 'p' ? NOS[id].s : t === 'r' ? '' : ING[id].s; return /^[a-z0-9-]{1,120}$/.test(s) ? '#' + t + '-' + s : ''; };
  const semHash = () => location.pathname + location.search;
  function mostraFicha(t, id, n) { if (!fic && gav.hidden) quemAbriu = document.activeElement; fic = { t, id, n };
    gavIn.innerHTML = (n > 1 ? '<button type="button" class="volta" data-volta>← voltar</button>' : '') + (t === 'p' ? perfilProduto(id) : t === 'r' ? perfilRegiao(id) : perfilIngrediente(id)); gav.hidden = false; gavIn.scrollTop = 0; tip(null);
    const h = gavIn.querySelector('h3'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
  function escondeFicha() { const aberta = !gav.hidden; gav.hidden = true; fic = null; if (aberta && quemAbriu && quemAbriu !== document.body && quemAbriu.isConnected && quemAbriu.offsetParent && quemAbriu.tagName !== 'INPUT') quemAbriu.focus({ preventScroll: true }); quemAbriu = null; return aberta; }
  const estadoF = (t, id, n) => ({ f: [t, id], n, base: abaAtual, mk: abaAtual === 'marca' && window.PagMarca ? window.PagMarca.qual() : -1 });
  function abre(t, id) { if (fic && fic.t === t && fic.id === id) return; const n = fic ? fic.n + 1 : 1; try { history.pushState(estadoF(t, id, n), '', slugDe(t, id) || location.hash || semHash()); } catch (e) { } mostraFicha(t, id, n); }
  // fechar volta para a tela de onde a primeira ficha foi aberta; se o histórico não tiver tantas casas, põe o endereço da tela que está atrás
  let fechando = false;
  function fecha() { const n = fic ? fic.n : 0; escondeFicha(); if (!n) return; fechando = true; try { history.go(-n); } catch (e) { }
    setTimeout(() => { fechando = false; if (gav.hidden && /^#[pi]-/.test(location.hash)) { try { history.replaceState(null, '', abaAtual === 'marca' ? '#m-' + window.PagMarca.slug() : abaAtual === 'historia' ? semHash() : '#' + abaAtual); } catch (e) { } } }, 500); }
  $('#perfilX').onclick = fecha; addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!gav.hidden) fecha(); else if (mapa2.sel >= 0 && abaAtual === 'produtos') largaSel(); else if (cheia()) telaCheia(false); });
  // som: botão do topo
  { const b = $('#somBtn'); if (b) { const pinta = () => { b.setAttribute('aria-pressed', String(!SOM.mudo)); b.setAttribute('aria-label', SOM.mudo ? 'Ligar o som' : 'Desligar o som'); b.title = SOM.mudo ? 'Som desligado' : 'Som ligado'; }; pinta(); b.onclick = () => { SOM.alterna(); pinta(); setTimeout(() => SOM.toca('gota'), 120); }; } }
  const SOM_GESTO = { limpar: 'limpar', tratar: 'gotas', hidratar: 'creme', proteger: 'spray' };
  document.addEventListener('click', e => { const pc = e.target.closest('[data-pap]'); if (pc) { destacaPapel(pc); return; } const ge = e.target.closest('.gesto'); if (ge) { const sv = ge.querySelector('svg'), novo = sv.cloneNode(true); ge.classList.add('toca'); sv.replaceWith(novo); SOM.toca(SOM_GESTO[ge.dataset.gesto]); return; }
    if (e.target.closest('.arm-p')) SOM.toca('vidro');
    const ls = e.target.closest('[data-lista]'); if (ls && window.__rk) { const [id, tp, vem] = ls.dataset.lista.split('|'); try { history.pushState(null, '', '#rankings'); } catch (er) { } window.__rk.vai(id, tp, vem); vaiAba('rankings', null, true); scrollTo(0, Math.max(0, scrollY + document.querySelector('#rankings .rkCx').getBoundingClientRect().top - 72)); return; }
    const mt = e.target.closest('[data-mapa-t]'); if (mt) { lente.value = 't' + mt.dataset.mapaT; lenteIng = -1; $('#ingBusca').value = ''; atualiza(); noMapa(); return; }
    const mm = e.target.closest('[data-mapa-m]'); if (mm) { lente.value = 'm' + mm.dataset.mapaM; lenteIng = -1; $('#ingBusca').value = ''; atualiza(); noMapa(); return; }
    const tv = e.target.closest('[data-vira]'); if (tv) { try { history.pushState(null, '', '#historia'); } catch (x) { } escondeFicha(); vaiAba('historia', null, true); const st = document.querySelector('.step .card'); if (st) st.scrollIntoView({ behavior: reduz ? 'auto' : 'smooth', block: 'center' }); return; }
    const tx = e.target.closest('[data-mapa-tx]'); if (tx) { lente.value = 'x' + tx.dataset.mapaTx; lenteIng = -1; $('#ingBusca').value = ''; atualiza(); noMapa(); return; }
    const t = e.target.closest('[data-p],[data-g],[data-r],[data-volta],[data-ir],[data-mapa-p],[data-mapa-g],[data-mapa-r],[data-vermais]'); if (!t) return;
    if (t.dataset.volta != null) history.back();
    else if (t.dataset.ir) { const a = gavIn.querySelector('#' + t.dataset.ir); if (a) { a.scrollIntoView({ block: 'start', behavior: reduz ? 'auto' : 'smooth' }); a.tabIndex = -1; a.focus({ preventScroll: true }); } }
    else if (t.dataset.vermais != null) { gavIn.querySelectorAll('.rk.mais').forEach(x => x.classList.remove('mais')); t.remove(); }
    else if (t.dataset.mapaP != null) { const i = +t.dataset.mapaP; if (innerWidth < 860) escondeFicha(); escolhe(i, true, true); noMapa(); }
    else if (t.dataset.mapaG != null) { lenteIng = +t.dataset.mapaG; lente.value = ''; $('#ingBusca').value = ING[lenteIng].n; if (innerWidth < 860) escondeFicha(); atualiza(); noMapa(); }
    else if (t.dataset.mapaR != null) { const c = +t.dataset.mapaR, l = NOS.filter(n => n.c === c); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; l.forEach(n => { x0 = Math.min(x0, n.x); x1 = Math.max(x1, n.x); y0 = Math.min(y0, n.y); y1 = Math.max(y1, n.y); }); mapa2.zoomU = { k: Math.max(1.3, Math.min(8, .8 * Math.min(D.larg / (x1 - x0 + 1), D.alt / (y1 - y0 + 1)))), cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 }; lente.value = ''; lenteIng = -1; if (innerWidth < 860) escondeFicha(); atualiza(); noMapa(); }
    else if (t.dataset.r != null) abre('r', +t.dataset.r);
    else if (t.dataset.p != null) abre('p', +t.dataset.p);
    else if (t.dataset.g != null) abre('i', +t.dataset.g); });
  // ------------------------------------------------------------------ abas
  // Sete vistas (história, produtos, rankings, marcas, fórmulas, rotina, método), mais a página de cada marca. O endereço escolhe a vista: #produtos abre a aba, #lei abre a
  // aba Guia já na seção da lei, #p-<produto> abre a ficha por cima da vista atual. Cada vista lembra onde a pessoa parou.
  const ABA_DE = window.ABA_DE || {}, rolado = {}; let abaAtual = document.documentElement.dataset.aba || 'historia';
  function vaiAba(nome, alvo, semRolar) {
    if (nome !== 'produtos' && cheia()) telaCheia(false, true);
    const mudou = nome !== abaAtual; if (mudou) { rolado[abaAtual] = scrollY; abaAtual = nome; document.documentElement.dataset.aba = nome; }
    document.querySelectorAll('a.aba').forEach(a => { if (a.getAttribute('href') === '#' + (nome === 'marca' ? 'marcas' : nome)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (mudou) { if (nome === 'historia') { mapa.resize(); mapa.draw(); } if (nome === 'produtos') { mapa2.resize(); atualiza(true); } tip(null); }
    if (!/^#[pim]-/.test(location.hash) && (ABA_DE[location.hash.slice(1)] || 'historia') !== nome) { try { history.replaceState(null, '', location.pathname + location.search + '#' + nome); } catch (e) { } }
    if (semRolar) return;
    const el = alvo && alvo !== nome && document.getElementById(alvo), topo = ((document.querySelector('.topbar') || {}).offsetHeight || 57) + 8;
    scrollTo(0, el ? Math.max(0, scrollY + el.getBoundingClientRect().top - topo) : mudou ? rolado[nome] || 0 : 0);
    if (nome === 'historia') medeAtivo(); }
  // "Ver no mapa" cria uma casa no histórico: o voltar do celular devolve a tela de onde a pessoa veio. No computador a ficha segue aberta ao lado do mapa.
  function noMapa() { const veio = abaAtual !== 'produtos'; if (veio || !fic) { if (location.hash !== '#produtos') { try { history.pushState(null, '', '#produtos'); } catch (e) { } } vaiAba('produtos', null, true);
      if (fic) { try { history.pushState(estadoF(fic.t, fic.id, 1), '', slugDe(fic.t, fic.id) || '#produtos'); } catch (e) { } mostraFicha(fic.t, fic.id, 1); } }
    $('#fig2').scrollIntoView({ block: 'center' }); }
  // O endereço e o estado do histórico dizem o que mostrar: uma ficha sobre a tela de onde ela foi aberta, a página de uma marca ou uma aba.
  function daHash(inicio) { const st = history.state || {}, h = location.hash.slice(1), m = /^([pi])-([a-z0-9-]+)$/.exec(h);
    const saiu = cheia() && !st.cheia && !st.f && !m; if (saiu) telaCheia(false, true);
    let f = null; if (st.f && st.f[0] === 'r') f = D.clusters[st.f[1]] ? st.f : null; else if (m) { const id = m[1] === 'p' ? porSlug.get(m[2]) : ingSlug.get(m[2]); if (id != null) f = [m[1], id]; }
    if (f) { let n = st.n || 0;
      if (n && st.base) { if (st.base === 'marca' && window.PagMarca && D.marcas[st.mk]) window.PagMarca.mostra(st.mk); else if (st.base !== abaAtual) vaiAba(ABA_DE[st.base] || 'historia', null); }
      else { n = fic ? fic.n + 1 : 1; try { if (inicio) { history.replaceState(null, '', semHash()); history.pushState(estadoF(f[0], f[1], n), '', slugDe(f[0], f[1])); } else history.replaceState(estadoF(f[0], f[1], n), '', location.hash); } catch (e) { } }
      mostraFicha(f[0], f[1], n); return; }
    const havia = escondeFicha() || fechando || saiu; fechando = false;
    if (window.PagMarca && window.PagMarca.rota()) return;
    const a = location.hash.slice(1), nome = a ? ABA_DE[a] : 'historia'; if (!nome || (havia && nome === abaAtual)) return;
    // voltando da página de uma marca, cada aba reaparece onde a pessoa estava, e não no começo da seção do endereço
    vaiAba(nome, !h || h === 'topo' || (abaAtual === 'marca' && rolado[nome] != null) ? null : h); }
  // hashchange vem depois de o navegador rolar até a âncora, por isso é ele que manda quando o endereço muda. popstate só serve quando o endereço é o mesmo (região, tela cheia).
  let ultH = location.hash; ['pushState', 'replaceState'].forEach(k => { const o = history[k].bind(history); history[k] = (...a) => { o(...a); ultH = location.hash; }; });
  function aoVoltar() { if (location.hash === ultH) daHash(); }
  function aoMudar() { ultH = location.hash; daHash(); }
  // tocar na aba em que já se está volta ao começo dela (o endereço não muda, então não há hashchange)
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; const h = a.getAttribute('href').slice(1); if (ABA_DE[h] && location.hash === '#' + h) { e.preventDefault(); vaiAba(ABA_DE[h], h === 'topo' ? null : h); } });
  // guia de leitura da ficha (aba Guia)
  if ($('#guia')) { const du = D.dupes, ex = NOS[D.caso];
    $('#guia').innerHTML = `<article><h3>A nota da fórmula</h3><p>Vai de 0 a 10 e existe uma para cada objetivo: hidratar, manchas, acne${FAIXA.has('textura') ? ', antissinais, acalmar a pele e renovar a textura' : FAIXA.has('acalmar') ? ', antissinais e acalmar a pele' : ' e antissinais'}. Nos limpadores, a nota é de suavidade. Ela junta duas coisas: quanta prova em pessoas cada ingrediente tem e quanto da dose dos estudos o produto deve ter. Quem leva menos de metade dessa dose não conta.</p><p>Em manchas, acne${FAIXA.has('textura') ? ', acalmar e textura' : ' e acalmar'}, um jeito de agir sozinho chega no máximo a 7. Para passar disso, a fórmula precisa combinar ativos que agem por caminhos diferentes. Em antissinais vale o mesmo, menos para o retinol e a vitamina C, que têm a prova mais forte.</p><p class="ex">É um rascunho, ainda sem revisão de dermatologista ou formulador.</p></article>
      <article><h3>As três faixas de quantidade</h3><p>O rótulo não diz quanto há de cada ingrediente, só a ordem. Na lista de cada produto, linhas separam três faixas prováveis: mais de 5%, de 1% a 5% e menos de 1%. A barra debaixo de cada nome dá uma ideia melhor da quantidade, mas é uma estimativa.</p><p>Quando a marca informa a porcentagem, ela aparece ao lado do ingrediente. Só conta na nota se couber na posição em que ele está na lista.</p><p class="ex">Em 440 porcentagens escritas em rótulos, a faixa acertou 86% das vezes. Nas marcas que deixamos de fora para a prova final, acertou 82%.</p></article>
      ${D.prom ? `<article><h3>O que promete e o que sustenta</h3><p>Pegamos o que o texto do produto promete, como clarear manchas ou combater a acne, e olhamos a nota da fórmula nesse mesmo objetivo. Nota 5 ou mais: a lista sustenta bem. Abaixo de 1: não achamos nada na lista que explique a promessa.</p><p class="ex">Lista fraca não prova que o produto não funciona. Só quer dizer que não achamos na lista um ingrediente estudado e em boa quantidade.</p></article>` : ''}
      ${(D.basicos || []).length ? `<article><h3>A base da fórmula</h3><p>A maior parte do frasco não é ativo: é o que dissolve, engrossa, mistura água com óleo e conserva. Esses ingredientes têm notas próprias, de 1 a 5, comparadas entre os que fazem o mesmo papel. Elas aparecem na ficha do ingrediente e não entram na nota do produto.</p></article>` : ''}
      <article><h3>As zonas do mapa</h3><p>Pontos próximos têm receitas parecidas. Para cada lugar do mapa, contamos os produtos avaliados ali perto e quantos deles estão entre os 20% de nota mais alta. No mapa todo, são 2 em cada 10. Onde passa de 3, começa uma zona; onde chega a 5 ou mais, é o núcleo.</p><p>Um núcleo quer dizer: aqui mora um tipo de receita que a nossa régua premia. Como receitas parecidas têm notas parecidas, é natural que as notas altas se juntem. Só desenhamos as manchas maiores do que as de um sorteio ao acaso; o sorteio não prova que os produtos sejam bons.</p><p>O lugar de um núcleo depende também do desenho do mapa. Por isso refizemos o desenho ${fmt(D.zonas.desenhos)} vezes, mudando o ponto de partida, e só ficou o núcleo que se repetiu em pelo menos ${fmt(D.zonas.minimo)} delas: ${fmt(Object.values(D.zonas.crit).reduce((s, c) => s + c.nuc.length, 0))} de ${fmt(Object.values(D.zonas.crit).reduce((s, c) => s + c.antes, 0))}, somando todas as notas. Use a zona como ponto de partida para explorar, não como ranking.</p><p class="ex">O que a zona não diz: que todo produto dela é bom, ou que fora dela não há bons. Na nota geral, ${fmt(D.zonas.crit.ge.fora)} dos ${fmt(D.zonas.crit.ge.topo)} mais bem colocados estão fora das zonas. E alguns núcleos são quase de uma marca só, porque ela repete a mesma base em vários produtos.</p></article>
      <article><h3>Os símbolos e as cores</h3><p>Cada ingrediente leva um símbolo do papel que tem na fórmula: base, hidrata, ativo, dá textura, conserva, perfuma e outros. Os botões acima da lista contam quantos há de cada um e destacam os que você escolher.</p><p>A cor só aparece em dois casos, sempre com uma etiqueta escrita: roxo em quem pesa numa das notas, vermelho em quem pede atenção de pele sensível.</p><p class="ex">O papel vem do site de origem, que registra a função de 90% dos ingredientes das listas. Alguns têm mais de um papel; mostramos o principal.</p></article>
      ${du ? `<article><h3>Os prováveis dupes</h3><p>É um produto de outra marca com a lista de ingredientes muito parecida, ou com os mesmos ativos e nota próxima numa base parecida. A ficha avisa quando as duas marcas são do mesmo dono e, se houver preço, quanto um sai mais barato.</p><p>Não garante a mesma textura nem o mesmo resultado na pele.</p><p class="ex">${fmt(du.n)} fórmulas têm um provável dupe. Nos pares de lista quase igual, ${fmt(Math.round(du.donoLista))}% são de marcas do mesmo dono.</p></article>` : ''}`;
    $('#guia').insertAdjacentHTML('afterend', `<p class="guia-pe">${ex ? `Para ver tudo isso numa ficha de verdade, <button type="button" class="lk" data-p="${D.caso}">abra o ${esc(ex.n)}</button>, da ${window.linkMarca(D, ex.m)}. ` : ''}Para mexer nas contas, abra <a href="#modelos">Como pensamos</a>. As fontes estão em <a href="#referencias">Referências</a>, e os limites, em <a href="#metodo">Como foi feito</a>.</p>`); }
  if (window.montaModelos) window.montaModelos({ ...H, foto, notasDe }); if (window.montaReferencias) window.montaReferencias(H);
  if (window.montaRankings) window.montaRankings({ ...H, foto, notasDe, usoDe, reais, noMapaCom(k, t) { selTam.value = k; lente.value = t >= 0 ? 't' + t : ''; if (t >= 0 && !lente.value) lente.value = ''; lenteIng = -1; $('#ingBusca').value = ''; mapa2.zoomU = null; atualiza(); noMapa(); } });
  if (window.montaPaginaMarca) window.montaPaginaMarca({ ...H, foto, reais, ap, fnPT, dataBR, juntaE, vaiAba, aba: () => abaAtual, escondePerfil: escondeFicha });
  addEventListener('popstate', aoVoltar); addEventListener('hashchange', aoMudar); vaiAba(abaAtual, null, true); daHash(true);
  // busca: a mesma lógica serve a abertura (abre o perfil) e o explorador (centra no mapa)
  const chato = x => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’‘`´]/g, '').replace(/\bvc(?=\d)/g, 'vitamina c ').replace(/\bvit(amin)?\.? ?c\b|\bvc\b/g, 'vitamina c').replace(/[-–]/g, ' ').replace(/\s+/g, ' '); let IDX = null;
  function ligaBusca(inp, sug, aoEscolher) {
    const LIM = 12; inp.addEventListener('input', () => { const q = chato(inp.value).trim(); if (q.length < 2) { sug.hidden = true; return; } const ps = q.split(' '), tem = x => ps.every(p => x.includes(p));
      // ordem: nome igual, começa com, contém seguido, contém solto; por último os que só batem por outro nome do cadastro, e a lista diz qual
      if (!IDX) IDX = NOS.map(n => { const m = chato(D.marcas[n.m].nome).trim(), a = chato(n.n).trim(); return [m + ' ' + a, a, n.outros.map(o => chato(o).trim())]; });
      const r = []; NOS.forEach((n, k) => { const [x, a, o] = IDX[k]; let p = -1; if (a === q || x === q) p = 0; else if (a.startsWith(q) || x.startsWith(q)) p = 1; else if (x.includes(q)) p = 2; else if (tem(x)) p = 3; else if (o.length && tem(x + ' ' + o.join(' '))) p = 4; if (p >= 0) r.push([n, p, p === 4 ? n.outros[o.findIndex(y => ps.some(w => y.includes(w) && !x.includes(w)))] : '']); });
      r.sort((a, b) => a[1] - b[1] || (temFoto(b[0].i) ? 1 : 0) - (temFoto(a[0].i) ? 1 : 0) || a[0].n.length - b[0].n.length || a[0].i - b[0].i);
      // a marca procurada pelo nome vem antes dos produtos dela; o ingrediente, antes se for o nome exato
      const mk = D.marcas.map((m, k) => [chato(m.nome).trim(), k, m.n]).filter(([x]) => tem(x)).sort((a, b) => b[2] - a[2]).slice(0, 3).map(([, k]) => `<button type="button" class="sugM" data-marca="${k}"><span><small>Página da marca</small><strong>${esc(D.marcas[k].nome)}</strong></span></button>`).join('');
      const ex = q.length > 2 ? achaIng(q, 2) : -1, g = ex >= 0 ? ex : q.length > 3 ? achaIng(q, 3) : -1, ig = g < 0 ? '' : `<button type="button" class="sugM sugI" data-g="${g}"><span><small>Ingrediente</small><strong>${esc(ING[g].n)}</strong>${apelido(g) ? `<em>${esc(apelido(g))}</em>` : ''}</span></button>`;
      sug.innerHTML = mk + (ex >= 0 ? ig : '') + r.slice(0, LIM).map(([n, , o]) => `<button type="button" data-i="${n.i}"><span class="ftw" data-fi="${n.i}">${FT ? '<span class="ft vazio" style="width:40px;height:40px"></span>' : ''}</span><span><small data-marca="${n.m}">${esc(D.marcas[n.m].nome)}</small>${esc(n.n)}${o ? `<em>também aparece como ${esc(o)}</em>` : ''}</span></button>`).join('') + (ex < 0 ? ig : '')
        + (r.length > LIM ? `<p class="sugN">Mostrando ${LIM} de ${fmt(r.length)} produtos. Escreva mais para afinar.</p>` : r.length ? '' : `<p class="sugN">${mk || ig ? 'Nenhum produto com esse nome.' : `Não temos esse produto. O mapa tem ${D.marcas.length} marcas: <a href="#marcas">ver a lista</a>.`}</p>`); sug.hidden = false; sug.scrollTop = 0;
      // as fotos das sugestões só entram quando a pessoa para de digitar, e só nas seis primeiras: cada foto pode custar uma folha inteira
      clearTimeout(inp._tF); inp._tF = setTimeout(() => sug.querySelectorAll('[data-fi]').forEach((e, k) => { if (k < 6) e.innerHTML = foto(+e.dataset.fi, 40); }), 450);
      sug.querySelectorAll('button[data-g], a').forEach(b => b.addEventListener('click', () => { sug.hidden = true; }));
      sug.querySelectorAll('button[data-i]').forEach(b => b.onclick = () => { sug.hidden = true; inp.value = NOS[+b.dataset.i].n; aoEscolher(+b.dataset.i); }); });
    inp.addEventListener('keydown', e => { if (sug.hidden) return; const b = sug.querySelector('button'); if (!b) return; if (e.key === 'Enter') { e.preventDefault(); b.click(); } else if (e.key === 'ArrowDown') { e.preventDefault(); b.focus(); } });
    sug.addEventListener('keydown', e => { if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; e.preventDefault(); const l = [...sug.querySelectorAll('button')], k = l.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1); if (k < 0) inp.focus(); else if (l[k]) l[k].focus(); }); }
  ligaBusca($('#busca'), $('#sug'), i => escolhe(i, true));
  ligaBusca($('#buscaH'), $('#sugH'), i => escolhe(i));
  document.addEventListener('click', e => { if (!e.target.closest('.busca')) document.querySelectorAll('.sug').forEach(x => x.hidden = true); });
  // atalhos da abertura: produtos conhecidos que existem na base
  { const quer = [['cerave', 'moisturizing cream'], ['ordinary', 'niacinamide 10%'], ['roche', 'cicaplast', 'b5'], ['cosrx', 'snail', 'essence'], ['paula', '2% bha', 'liquid'], ['joseon', 'relief sun'], ['neutrogena', 'hydro boost', 'water gel'], ['bioderma', 'sensibio h2o']], ach = [];
    for (const ps of quer) { const c = NOS.filter(x => temFoto(x.i) && ps.every(p => (D.marcas[x.m].nome + ' ' + x.n).toLowerCase().includes(p))).sort((a, b) => a.n.length - b.n.length), n = c[0]; if (n) ach.push(n); if (ach.length >= 5) break; }
    if (ach.length) $('#atalhos').innerHTML = '<span>ou comece por</span>' + ach.map(n => `<button type="button" data-p="${n.i}">${foto(n.i, 30)}<span><span data-marca="${n.m}">${esc(D.marcas[n.m].nome)}</span> ${esc(n.n.length > 26 ? n.n.slice(0, 25) + '…' : n.n)}</span></button>`).join(''); }
  mapa2.resize(); atualiza(true);
  // tabela das marcas
  $('#tabela').innerHTML = '<table><thead><tr><th>Marca</th><th>Dono</th><th>Fórmulas</th><th>Ingredientes (mediana)</th><th>Com fragrância</th><th>Com álcool</th><th>Com ingrediente de alerta</th><th>Vizinhos da própria marca</th><th>Com gêmea em outra marca</th><th>Com proibido na UE</th><th>Com silicone que sai em 2027</th></tr></thead><tbody>' +
    D.marcas.map((m, i) => [m, i]).sort((a, b) => a[0].g - b[0].g || b[0].n - a[0].n).map(([m, i]) => `<tr><td>${window.linkMarca(D, i)}</td><td>${window.linkDono(D, m.dono || m.nome, i)}</td><td>${fmt(m.n)}</td><td>${fmt(m.medIng)}</td><td>${fmt(m.pFrag)}%</td><td>${fmt(m.pAlc)}%</td><td>${fmt(m.pIcky)}%</td><td>${fmt(D.dentro[i])}%</td><td>${fmt(m.pGem)}%</td><td>${fmt(D.reg.porMarca[i][0])}%</td><td>${fmt(D.reg.porMarca[i][2])}%</td></tr>`).join('') + '</tbody></table>';
})();
