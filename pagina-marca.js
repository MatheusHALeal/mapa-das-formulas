// Página de cada marca, em endereço próprio (#m-cosrx). Ocupa a tela inteira, como uma aba; a ficha do produto abre por cima dela.
// Tudo sai de rede.json. As regras de quem entra nas listas são as de rankings.js (window.__rk), para os números baterem.
// Quem escreve o nome de uma marca em outro arquivo usa linkMarca(D, k) ou põe data-marca="k" no elemento: o toque é tratado aqui.
window.slugMarca = nome => nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
window.linkMarca = (D, k, rotulo) => `<a class="lkM" href="#m-${window.slugMarca(D.marcas[k].nome)}" data-marca="${k}">${(rotulo || D.marcas[k].nome).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))}</a>`;
// dono com o mesmo nome de uma marca do mapa também leva à página dela; k é a marca de que se fala, que não aponta para si mesma
window.linkDono = (D, nome, k) => { const j = D.marcas.findIndex(m => m.nome === nome); return j >= 0 && j !== k ? window.linkMarca(D, j) : nome.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); };

window.montaPaginaMarca = function (H) {
  const { D, NOS, ING, fmt, esc, foto, reais, ap, fnPT, dataBR, juntaE } = H, raiz = document.querySelector('#marca'), RK = window.__rk; if (!raiz || !RK) return;
  const corpo = raiz.querySelector('#pmCorpo'), troca = raiz.querySelector('#pmTroca'), volta = raiz.querySelector('#pmVolta'), TITULO = document.title;
  const MIN = 15, PASSO = 5, tipo = n => D.tipos[n.t], RUIM = (D.semNotaSusp || 0) | 8 | 32 | (D.igualOutra || 0) | (D.semEspuma || 0), rk = id => RK.RK.find(r => r.id === id);
  const link = (k, t) => window.linkMarca(D, k, t), pl = (n, um, varios) => `${fmt(n)} ${n === 1 ? um : varios}`;
  const porSlug = new Map(D.marcas.map((m, k) => [window.slugMarca(m.nome), k])), slug = k => window.slugMarca(D.marcas[k].nome);
  // mesma conta das faixas do catálogo (resumoNotas, em analise.js): o valor que está na fração f da lista em ordem
  const quantil = (v, f) => v.length ? v[Math.min(v.length - 1, Math.floor(f * v.length))] : null;
  const meio = v => { const s = [...v].sort((a, b) => a - b), h = s.length >> 1; return !s.length ? null : s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
  const NOTAS = [['geral', 'Nota geral', 'ge'], ['hidratar', 'Hidratar', 'nh'], ['manchas', 'Manchas', 'nm'], ['acne', 'Acne', 'na'], ['antissinais', 'Antissinais', 'ns'], ['acalmar', 'Acalmar e barreira', 'nc'], ['textura', 'Renovar a textura', 'nx'], ['limpeza', 'Limpeza suave', 'nl']];
  const notas = (l, campo) => l.filter(n => n[campo] >= 0).map(n => n[campo]).sort((a, b) => a - b);
  const CAT = Object.fromEntries(NOTAS.map(([id, , campo]) => { const v = notas(NOS, campo); return [id, { n: v.length, q25: quantil(v, .25), q50: quantil(v, .5), q75: quantil(v, .75) }]; }));
  const DA = D.marcas.map(() => []); NOS.forEach(n => DA[n.m].push(n));
  let atual = -1, ordem = 'geral', quantos = PASSO, quantosD = [PASSO, PASSO];

  // ---------------- logo: a mesma folha de ícones da rede das marcas; quem não tem ganha as iniciais
  let LG = null; fetch('logos.json').then(r => r.ok ? r.json() : null).then(j => { LG = j; if (atual >= 0) { const e = corpo.querySelector('.pmLogo'); if (e) e.outerHTML = logo(atual); } pintaLista(); }).catch(() => { });
  function logo(k, T = 58) { const nome = D.marcas[k].nome, j = LG ? LG.nomes.indexOf(nome) : -1;
    if (j < 0) { const p = nome.replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/); return `<i class="pmLogo" aria-hidden="true">${esc((p.length > 1 ? p[0][0] + p[1][0] : nome.slice(0, 2)).toUpperCase())}</i>`; }
    return `<i class="pmLogo" aria-hidden="true" style="background-color:${LG.fundo[j]}"><b style="width:${T}px;height:${T}px;background:url(logos.jpg) -${(j % LG.cols) * T}px -${Math.floor(j / LG.cols) * T}px / ${LG.cols * T}px ${LG.linhas * T}px no-repeat"></b></i>`; }

  // ---------------- blocos
  const cartao = (id, titulo, ler, h) => `<section class="pmC" id="pm-${id}"><h3>${titulo}</h3>${ler ? `<p class="pmLer">${ler}</p>` : ''}${h}</section>`;
  const irmas = k => D.marcas.map((m, y) => y).filter(y => y !== k && D.marcas[y].dono === D.marcas[k].dono);
  function cabeca(k, l) { const m = D.marcas[k], ir = irmas(k), ge = l.filter(n => n.ge >= 0).length;
    return `<header class="pmCab"><div class="pmId">${logo(k)}<div><span class="micro">Marca · ${esc(D.grupos[m.g].nome)}</span><h2 tabindex="-1">${esc(m.nome)}</h2></div></div>
<p><strong>Dono:</strong> ${window.linkDono(D, m.dono, k)}${m.pais ? ` (${esc(m.pais)})` : ''}. ${m.donoObs ? esc(m.donoObs[0].toUpperCase() + m.donoObs.slice(1)).replace(/\.?$/, '. ') : ''}${ir.length ? `Do mesmo dono, aqui no mapa: ${juntaE(ir.map(y => link(y)))}.` : ''}</p>
${m.hist ? `<p class="pmHist">${m.hist.ano || m.hist.lugar ? `<strong>${[m.hist.ano || '', m.hist.lugar ? esc(m.hist.lugar) : ''].filter(Boolean).join(', ')}.</strong> ` : ''}${esc(m.hist.frase)} <a href="${esc(m.hist.fonte)}" target="_blank" rel="noopener">Fonte</a></p>` : ''}
<div class="nums"><div><b>${fmt(l.length)}</b><span>${l.length === 1 ? 'produto' : 'produtos'} no mapa</span></div><div><b>${fmt(ge)}</b><span>com nota geral</span></div><div><b>${fmt(l.filter(n => n.sus).length)}</b><span>com aviso no cadastro</span></div></div>
${m.rep > l.length ? `<p class="dica">São ${fmt(m.rep)} cadastros. Os que trazem a mesma lista de ingredientes contam como um produto só.</p>` : ''}
<div class="acoes"><button type="button" data-mapa-m="${k}">Ver a marca no mapa</button></div></header>`; }

  function tipos(k, l) { const c = D.tipos.map((t, i) => [t === 'Outros' ? 'Outros ou sem tipo' : t, l.filter(n => n.t === i).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]), mx = c[0][1];
    return cartao('tipos', 'Que produtos ela faz', 'Barra maior, mais produtos daquele tipo no catálogo.', `<div class="bars">${c.map(([t, v]) => `<div><span>${esc(t)}</span><i style="--w:${(100 * v / mx).toFixed(1)}%"></i><b>${fmt(v)}</b></div>`).join('')}</div>`); }

  function mapinha(k) { return cartao('mapa', 'Onde ela fica no mapa', `Cada ponto é um produto, e os coloridos são desta marca. Pontos juntos têm fórmulas parecidas.`, `<canvas class="pmMapa" role="img" aria-label="Mapa das fórmulas com os produtos da ${esc(D.marcas[k].nome)} em destaque" style="aspect-ratio:${D.larg}/${D.alt}"></canvas>`); }
  function pintaMapinha() { const cv = corpo.querySelector('.pmMapa'); if (!cv || !cv.clientWidth) return; const d = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, f = w / D.larg, c = cv.getContext('2d'), cor = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
    cv.width = Math.round(w * d); cv.height = Math.round(D.alt * f * d); c.scale(d, d); c.fillStyle = cor('--line-2'); NOS.forEach(n => c.fillRect(n.x * f - .5, n.y * f - .5, 1.1, 1.1));
    c.fillStyle = cor('--a2'); c.globalAlpha = .85; const r = DA[atual].length < 60 ? 3 : 2; DA[atual].forEach(n => { c.beginPath(); c.arc(n.x * f, n.y * f, r, 0, 6.2832); c.fill(); }); }

  // por que tantos produtos ficam sem nota geral (os motivos são os de analise.js)
  const SEM = { 1: ['é protetor solar', 'são protetores solares'], 2: ['leva vários filtros solares', 'levam vários filtros solares'], 3: ['tem a lista incompleta ou fora de ordem', 'têm a lista incompleta ou fora de ordem'], 4: ['é de um tipo que não avaliamos', 'são de tipos que não avaliamos'], 5: ['não chegou a 1 em nenhum objetivo', 'não chegaram a 1 em nenhum objetivo'], 6: ['leva remédio', 'levam remédio'], 7: ['é de limpeza sem nota de suavidade', 'são de limpeza sem nota de suavidade'] };
  function semNota(l) { const c = {}; l.forEach(n => { if (n.ge < 0) c[-n.gp] = (c[-n.gp] || 0) + 1; }); const t = Object.values(c).reduce((a, b) => a + b, 0); if (!t) return '';
    return `<p class="dica">${t === l.length ? (t === 1 ? 'O único produto ficou' : `Os ${fmt(t)} produtos ficaram`) : t === 1 ? '1 produto ficou' : `${fmt(t)} produtos ficaram`} sem nota geral: ${t > 1 && Object.keys(c).length === 1 ? 'todos ' + (SEM[Object.keys(c)[0]] || ['', 'por outro motivo'])[1] : juntaE(Object.entries(c).sort((a, b) => b[1] - a[1]).map(([g, v]) => SEM[g] ? `${fmt(v)} ${SEM[g][v === 1 ? 0 : 1]}` : `${fmt(v)} por outro motivo`))}.</p>`; }
  function quadroNotas(k, l) { const ge = notas(l, 'ge'), pouco = ge.length < MIN;
    let achado = false, compara = false; const linhas = NOTAS.map(([id, nome, campo]) => { const v = notas(l, campo), c = CAT[id], x = quantil(v, .5), cab = `<span class="pmN"><b>${nome}</b><small>${v.length ? pl(v.length, 'produto', 'produtos') : 'nenhum produto avaliado'}</small></span>`;
      if (v.length < MIN) return `<div class="pmF pouco" data-nota="${id}">${cab}${v.length ? '<span class="pmP">Poucos produtos para comparar</span>' : ''}</div>`;
      compara = true; const fora = x < c.q25 || x > c.q75; if (fora) achado = true;
      return `<div class="pmF${fora ? ' fora' : ''}" data-nota="${id}">${cab}<span class="pmV"><b>${fmt(x, 1)}</b><small>catálogo ${fmt(c.q50, 1)}</small></span><span class="pmR" aria-hidden="true"><i class="fx" style="left:${c.q25 * 10}%;width:${((c.q75 - c.q25) * 10).toFixed(1)}%"></i><i class="md" style="left:${c.q50 * 10}%"></i><i class="pt" style="left:${x * 10}%"></i></span></div>`; }).join('');
    const altas = ge.filter(v => v >= 7.5).length, ca = NOS.filter(n => n.ge >= 7.5).length / CAT.geral.n;
    const aviso = pouco ? `<div class="alerta"><strong>Poucos produtos avaliados</strong><p>${ge.length ? `Só ${fmt(ge.length)} dos ${fmt(l.length)} produtos ${ge.length === 1 ? 'tem' : 'têm'} nota geral` : `Nenhum dos ${fmt(l.length)} produtos tem nota geral`}. Com menos de ${MIN}, não comparamos esta nota com a do catálogo.</p></div>` : '';
    return cartao('notas', `As notas da marca e as do catálogo <a class="rasc" href="#notas" title="O que isso quer dizer">rascunho</a>`, !compara ? 'Quantos produtos da marca receberam cada nota.' : `A bolinha é a nota do meio da marca: metade dos produtos fica acima, metade abaixo. O traço é a do catálogo. A faixa cinza guarda a metade do meio do catálogo${achado ? ', e a bolinha fica roxa quando sai dela' : ''}.`,
      `${aviso}<div class="pmFs">${linhas}${compara ? '<div class="pmE" aria-hidden="true"><span>0</span><span>5</span><span>10</span></div>' : ''}</div>
${pouco ? '' : `<p class="dica">Nota geral 7,5 ou mais: ${fmt(altas)} de ${fmt(ge.length)} produtos (${fmt(100 * altas / ge.length)}%). No catálogo, ${fmt(100 * ca)}%.</p>`}${semNota(l)}
<p class="dica">O número depende do que a marca vende. Quem faz séruns de um ativo só, por exemplo, tende a ficar mais baixo na nota geral. As notas olham só a lista de ingredientes.</p>`); }

  const linha = (n, rotulo, b, sub, vers) => `<button type="button" class="lp" data-p="${n.i}">${foto(n.i, 44)}<span>${rotulo}<span>${esc(n.n)}</span>${sub || vers > 1 ? `<em class="lps">${[sub, vers > 1 ? `${vers} versões cadastradas` : ''].filter(Boolean).join(' · ')}</em>` : ''}</span><b>${b}</b></button>`;
  const doTopo = (l, id) => { const r = rk(id); return RK.agrupa(l.filter(n => RK.base(r, n)).sort((a, b) => b[r.campo] - a[r.campo] || a.i - b.i)); };
  function melhores(l) { const op = NOTAS.map(([id, nome]) => [id, nome, doTopo(l, id).length]).filter(x => x[2]); if (!op.length) return cartao('topo', 'Os mais bem colocados', '', '<p class="pmVazio">Nenhum produto desta marca tem nota para entrar aqui.</p>');
    if (!op.some(x => x[0] === ordem)) ordem = op[0][0]; const r = rk(ordem), gs = doTopo(l, ordem);
    return cartao('topo', 'Os mais bem colocados', 'Os produtos da marca, da nota mais alta para a mais baixa. Toque num deles para abrir a ficha.', `<label class="pmSel">Pela nota de<select id="pmOrdem">${op.map(([id, nome, q]) => `<option value="${id}"${id === ordem ? ' selected' : ''}>${nome} (${fmt(q)})</option>`).join('')}</select></label>
<div class="viz">${gs.slice(0, quantos).map(g => linha(g[0], `<small>${esc(tipo(g[0]))}</small>`, fmt(g[0][r.campo], 1), r.sub(g[0]), g.length)).join('')}</div>${gs.length > quantos ? `<button type="button" class="vermais" data-pm-mais>Mostrar mais (${fmt(gs.length - quantos)})</button>` : ''}
<p class="dica">Ficam de fora os cadastros com cara de erro. Diferença de poucos décimos não quer dizer nada, e isto não é indicação de uso: retinol e ácidos podem irritar, e retinoides ficam de fora na gravidez e na amamentação.</p>`); }

  function ingredientes(k, l) { const v = D.marcas[k].ass.filter(([, a, b]) => a >= b + 5); if (!v.length) return '';
    return cartao('ing', 'O que ela usa mais que as outras', 'A barra mostra em quantos dos produtos da marca o ingrediente aparece. O traço mostra o mesmo nas outras marcas.', `<div class="pmIs">${v.map(([g, a, b]) => { const f0 = fnPT(ING[g])[0], f = f0 && !ap(g).includes(f0) ? f0 : ''; return `<button type="button" class="pmI" data-g="${g}"><span>${esc(ING[g].n)}${ap(g)}${f ? `<em>${esc(f)}</em>` : ''}</span><b>${a}%<small>nas outras ${b}%</small></b><u style="--w:${a}%;--o:${b}%"></u></button>`; }).join('')}</div>${l.length < 40 ? `<p class="dica">A marca tem só ${fmt(l.length)} produtos aqui: um ou dois já mudam estas porcentagens.</p>` : ''}<p class="dica">Aparecer mais não quer dizer que seja melhor. Muitos servem para dar textura ou conservar.</p>`); }

  function parecidas(k) { const v = D.redeM.viz[k] || [], nome = esc(D.marcas[k].nome); if (!v.length) return cartao('viz', 'Marcas com fórmulas parecidas', '', '<p class="pmVazio">Nenhuma outra marca chega perto o bastante.</p>'); const mx = Math.max(...v.map(x => x[1]));
    return cartao('viz', 'Marcas com fórmulas parecidas', `${fmt(v[0][1], 1)}× quer dizer que os produtos de ${nome} e ${link(v[0][0])} são vizinhos no mapa ${fmt(v[0][1], 1)} vezes o que se esperaria por acaso.`, `<ul class="pmVs">${v.map(([y, q]) => `<li><a href="#m-${slug(y)}" data-marca="${y}"><span>${esc(D.marcas[y].nome)}${D.marcas[y].dono === D.marcas[k].dono ? '<em>mesmo dono</em>' : ''}</span><b>${fmt(q, 1)}×</b><u style="--w:${Math.round(100 * q / mx)}%"></u></a></li>`).join('')}</ul>`); }

  // pares com outras marcas, com as mesmas exclusões do ranking de dupes. Lá só entram donos diferentes; aqui, os do mesmo dono vão à parte.
  function pares(k) { const v = new Set(), l = []; NOS.forEach(n => n.dp.forEach(d => { const o = NOS[d[0]]; if (n.m !== k && o.m !== k) return; const c = Math.min(n.i, o.i) + '-' + Math.max(n.i, o.i); if (v.has(c) || n.sus & RUIM || o.sus & RUIM || Math.min(n.q, o.q) < 8) return; v.add(c); l.push(n.m === k ? [n, o, d[1]] : [o, n, d[1]]); }));
    l.sort((a, b) => b[2] - a[2] || a[0].i - b[0].i || a[1].i - b[1].i);
    return [false, true].map(mesmo => { const u = new Set(), nome = n => RK.agrupaChave(n); return l.filter(([a, b]) => (D.marcas[a.m].dono === D.marcas[b.m].dono) === mesmo).filter(([a, b]) => { const c = [nome(a), nome(b)]; if (c.some(x => u.has(x))) return false; c.forEach(x => u.add(x)); return true; }); }); }
  function dupes(k) { const ps = pares(k), nomes = ['Com marcas de outros donos', 'Com marcas do mesmo dono'];
    if (!ps[0].length && !ps[1].length) return cartao('dupes', 'Possíveis dupes', '', '<p class="pmVazio">Não achamos produto de outra marca com lista parecida o bastante.</p>');
    return cartao('dupes', 'Possíveis dupes', 'Dupe, aqui, é um produto de outra marca com a lista muito parecida ou com os mesmos ativos. O número mede a semelhança das listas, de 0 a 1.', ps.map((l, j) => l.length ? `<h4>${nomes[j]} <span>${fmt(l.length)}</span></h4>${l.slice(0, quantosD[j]).map(([a, b, s]) => `<div class="rkPar" data-s="${s}"><div class="rkS"><b>${fmt(s / 100, 2)}</b></div><div class="viz">${linha(a, `<small>${esc(D.marcas[a.m].nome)}</small>`, '')}${linha(b, `<small data-marca="${b.m}">${esc(D.marcas[b.m].nome)}</small>`, '')}</div></div>`).join('')}${l.length > quantosD[j] ? `<button type="button" class="vermais" data-pm-dupes="${j}">Mostrar mais (${fmt(l.length - quantosD[j])})</button>` : ''}` : '').join('') + '<p class="dica">Lista parecida não garante a mesma textura nem o mesmo resultado. O rótulo não traz as quantidades. Deixamos de fora as listas praticamente iguais entre donos diferentes: quase sempre são de cadastro trocado.</p>'); }

  // pele sensível: em quantos produtos aparece cada coisa que costuma incomodar. É contagem da lista, não nota da marca.
  const SENS = [[1, 'Perfume', '“parfum” ou “fragrance” no rótulo'], [2, 'Alérgeno de perfume', 'como linalol e limoneno, que alguns rótulos listam à parte'], [32, 'Álcool benzílico', 'conservante que dá alergia em poucas pessoas'], [4, 'MI ou MCI', 'conservantes que a Europa proíbe em produto que fica na pele'], [8, 'Conservante que libera formol', 'pode incomodar quem tem alergia a formol']];
  function sensivel(k, l) { if (l.length < MIN) return ''; const v = SENS.map(([b, t, s]) => [t, s, l.filter(n => n.sb & b).length, NOS.filter(n => n.sb & b).length / NOS.length]).filter((x, i) => i < 2 || x[2]);
    return cartao('sens', 'Para pele sensível', 'Em quantos produtos da marca aparece cada ingrediente que costuma incomodar. O traço mostra o catálogo.', `<div class="pmIs">${v.map(([t, s, q, c]) => { const a = 100 * q / l.length, d = x => fmt(x, x > 0 && x < 1 ? 1 : 0); return `<div class="pmI"><span>${t}<em>${s}</em></span><b>${d(a)}%<small>catálogo ${d(100 * c)}%</small></b><u style="--w:${a.toFixed(1)}%;--o:${(100 * c).toFixed(1)}%"></u></div>`; }).join('')}</div><p class="dica">A maioria das pessoas usa esses ingredientes sem problema. Uma marca com porcentagem alta também pode ter produtos sem nada disso: confira na ficha de cada um.</p>`); }

  function preco(k, l) { const P = D.precos; if (!P) return ''; const com = l.filter(n => n.p100 > 0), onde = `${esc(P.loja)}, em ${dataBR(P.data)}`;
    if (!com.length) return cartao('preco', 'Preço por 100 ml ou g', '', `<p class="pmVazio">Não achamos preço por 100 ml ou g para esta marca nas lojas que consultamos (${onde}).</p>`);
    const ls = D.tipos.map((t, i) => [t, com.filter(n => n.t === i).map(n => n.p100), NOS.filter(n => n.t === i && n.p100 > 0).map(n => n.p100)]).filter(x => x[1].length).sort((a, b) => b[1].length - a[1].length);
    return cartao('preco', 'Preço por 100 ml ou g', 'O preço do meio em cada tipo de produto: metade custa mais, metade custa menos. Ao lado, o do catálogo.', `<div class="pmPs">${ls.map(([t, a, b]) => `<div data-tipo="${esc(t)}"><span><b>${esc(t)}</b><small>${pl(a.length, 'produto', 'produtos')}</small></span><span><b>${reais(meio(a))}</b><small>catálogo ${reais(meio(b))}</small></span></div>`).join('')}</div>
${com.length < MIN ? `<div class="alerta"><strong>São poucos preços</strong><p>Só ${com.length === 1 ? '1 produto da marca tem' : `${fmt(com.length)} produtos da marca têm`} preço aqui. Use como ideia, não como retrato da marca.</p></div>` : ''}<p class="dica">${fmt(com.length)} de ${fmt(l.length)} produtos com preço. Lojas: ${onde}. Ligamos o produto da loja à fórmula pelo nome.</p>`); }

  const AV = { 1: 'O nome parece de um kit, com mais de um produto', 2: 'As porcentagens informadas passam de 100%', 4: 'Uma porcentagem não cabe no lugar que o ingrediente ocupa na lista', 8: 'A lista está em ordem alfabética, não de quantidade', 16: 'O nome cita um ingrediente que não está na lista', 32: 'Faltam ingredientes para ser a fórmula inteira', 64: 'A porcentagem informada é alta demais para o lugar na lista', 128: 'A lista parece seguir a ordem de preparo, não a de quantidade', 256: 'A lista é quase igual à de um produto de outra empresa', 512: 'O nome promete espuma, mas a lista não tem o que faça espuma' };
  function avisos(l) { const c = l.filter(n => n.sus); if (!c.length) return cartao('avisos', 'Avisos no cadastro', '', `<p class="pmVazio">Nenhum dos ${fmt(l.length)} produtos tem aviso. Isso não garante que as listas estejam certas: compare com o frasco.</p>`);
    const ls = D.suspeitas.map(([b, t]) => [AV[b] || esc(t), c.filter(n => n.sus & b).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
    return cartao('avisos', 'Avisos no cadastro', `${fmt(c.length)} de ${fmt(l.length)} produtos ${c.length === 1 ? 'tem' : 'têm'} algum aviso: a lista pode estar errada, incompleta ou fora da ordem de quantidade. O catálogo é preenchido por usuários, então a falha pode não ser da marca.`, `<ul class="pmAv">${ls.map(([t, v]) => `<li><b>${fmt(v)}</b><span>${t}</span></li>`).join('')}</ul><details><summary>Ver ${c.length === 1 ? 'o produto' : `os ${fmt(c.length)} produtos`}</summary><div class="viz">${c.map(n => linha(n, `<small>${esc(tipo(n))}</small>`, '')).join('')}</div></details>`); }

  // ---------------- tela
  function pinta() { const k = atual, l = DA[k];
    // com avaliados que bastem, os mais bem colocados abrem a página; com poucos, vêm depois do quadro que explica por quê
    const cheio = notas(l, 'ge').length >= MIN;
    corpo.innerHTML = cabeca(k, l) + `<div class="pmG"><div>${cheio ? melhores(l) : ''}${tipos(k, l)}${quadroNotas(k, l)}${cheio ? '' : melhores(l)}${mapinha(k)}</div><div>${ingredientes(k, l)}${sensivel(k, l)}${dupes(k)}${preco(k, l)}${parecidas(k)}${avisos(l)}</div></div>`; pintaMapinha(); }
  const refaz = (id, h) => { const e = corpo.querySelector('#pm-' + id); e.outerHTML = h; };
  troca.innerHTML = D.marcas.map((m, k) => [m.nome, k]).sort((a, b) => a[0].localeCompare(b[0], 'pt')).map(([n, k]) => `<option value="${k}">${esc(n)}</option>`).join('');

  // ---------------- aba Marcas: a lista de todas, com busca, ordem e grupo
  const $m = s => document.querySelector('#marcas ' + s), lista = $m('#mlLista'), limpo = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’.]/g, ''); let todas = false;
  function pintaLista() { if (!lista) return; const t = limpo($m('#mlBusca').value.trim()), g = $m('#mlGrupo').value, az = $m('#mlOrdem').value === 'az', celular = innerWidth <= 480;
    const l = D.marcas.map((m, k) => k).filter(k => (!g || D.marcas[k].g === +g) && (!t || limpo(D.marcas[k].nome + ' ' + D.marcas[k].dono).includes(t))).sort((a, b) => (az ? 0 : DA[b].length - DA[a].length) || D.marcas[a].nome.localeCompare(D.marcas[b].nome, 'pt'));
    const corte = todas || t || g ? l.length : celular ? 12 : 25;
    lista.innerHTML = l.slice(0, corte).map(k => `<a class="mlC" href="#m-${slug(k)}" data-marca="${k}">${logo(k, celular ? 28 : 34)}<span><strong>${esc(D.marcas[k].nome)}</strong><small>${pl(DA[k].length, 'produto', 'produtos')}</small></span></a>`).join('');
    $m('#mlN').textContent = !l.length ? 'Nenhuma marca com esse nome.' : corte < l.length ? `${fmt(corte)} de ${fmt(l.length)} marcas` : pl(l.length, 'marca', 'marcas');
    const b = $m('#mlMais'); b.hidden = corte >= l.length; b.textContent = `Mostrar todas as ${fmt(l.length)} marcas`; }
  if (lista) { $m('#mlGrupo').innerHTML = '<option value="">Todos os tipos</option>' + D.grupos.map((g, k) => D.marcas.some(m => m.g === k) ? `<option value="${k}">${esc(g.nome)}</option>` : '').join('');
    $m('#mlBusca').addEventListener('input', pintaLista); $m('#mlOrdem').addEventListener('change', pintaLista); $m('#mlGrupo').addEventListener('change', pintaLista);
    $m('#mlMais').onclick = () => { const n = lista.children.length; todas = true; pintaLista(); lista.children[n].focus({ preventScroll: true }); }; let era = innerWidth <= 480; addEventListener('resize', () => { if (era !== (innerWidth <= 480)) { era = !era; pintaLista(); } }); pintaLista(); }

  // ---------------- endereço, voltar e avançar
  const ROLOU = new Map(), aberta = () => H.aba() === 'marca';
  function mostra(k, topo) { const nova = !aberta() || k !== atual; H.escondePerfil(); if (!nova) return;
    if (k !== atual) { atual = k; ordem = 'geral'; quantos = PASSO; quantosD = [PASSO, PASSO]; corpo.innerHTML = ''; }
    H.vaiAba('marca', null, true); if (!corpo.innerHTML) pinta(); else pintaMapinha(); troca.value = k; document.title = `${D.marcas[k].nome} · ${TITULO}`; try { history.scrollRestoration = 'manual'; } catch (e) { }
    const veio = !!(history.state && history.state.marca); volta.textContent = veio ? '← Voltar' : '← Todas as marcas'; volta.dataset.veio = veio ? '1' : ''; scrollTo(0, topo ? 0 : ROLOU.get(k) || 0); }
  function vai(k) { document.querySelectorAll('.sug').forEach(x => x.hidden = true); if (aberta() && k === atual && location.hash === '#m-' + slug(k)) return;
    try { history.pushState({ marca: 1 }, '', '#m-' + slug(k)); } catch (e) { location.hash = '#m-' + slug(k); } mostra(k, true); const t = corpo.querySelector('h2'); if (t && document.activeElement !== troca) t.focus({ preventScroll: true }); }
  // chamada por daHash() em mapa.js; devolve true quando o endereço é de marca
  function rota() { const h = location.hash, m = /^#m-([a-z0-9-]+)$/.exec(h);
    if (m) { const k = porSlug.get(m[1]); if (k != null) { mostra(k); return true; } try { history.replaceState(null, '', '#marcas'); } catch (e) { } return false; }
    return false; }
  addEventListener('scroll', () => { if (aberta() && /^#[mpi]-/.test(location.hash)) ROLOU.set(atual, scrollY); }, { passive: true });
  new MutationObserver(() => { if (!aberta()) { document.title = TITULO; try { history.scrollRestoration = 'auto'; } catch (e) { } } }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-aba'] });
  let largura = 0; new ResizeObserver(() => { const w = corpo.clientWidth; if (w && w !== largura && aberta() && atual >= 0) { largura = w; pintaMapinha(); } }).observe(corpo);

  // o toque num nome de marca vale em qualquer lugar da página; vem antes dos outros cliques porque às vezes está dentro do botão de um produto
  document.addEventListener('click', e => { if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const b = e.target.closest('[data-marca]'); if (b) { e.preventDefault(); e.stopPropagation(); vai(+b.dataset.marca); } }, true);
  raiz.addEventListener('click', e => { if (e.target.closest('[data-pm-mais]')) { quantos += 20; refaz('topo', melhores(DA[atual])); }
    const d = e.target.closest('[data-pm-dupes]'); if (d) { quantosD[+d.dataset.pmDupes] += 20; refaz('dupes', dupes(atual)); } });
  raiz.addEventListener('change', e => { if (e.target.id === 'pmOrdem') { ordem = e.target.value; quantos = PASSO; refaz('topo', melhores(DA[atual])); corpo.querySelector('#pmOrdem').focus({ preventScroll: true }); } if (e.target === troca) vai(+troca.value); });
  volta.onclick = () => { if (volta.dataset.veio) history.back(); else location.hash = '#marcas'; };
  window.PagMarca = { rota, mostra, vai, qual: () => atual, slug: () => slug(atual), CAT, pares };
};
