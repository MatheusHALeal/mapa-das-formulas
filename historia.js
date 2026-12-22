// A jornada. Primeiro o frasco, depois a farmácia arrumada pela fórmula, depois a rotina passo a passo;
// só então os números mais densos. Cada passo devolve a cena que o palco deve mostrar.
window.montaHistoria = function (H) {
  const { D, NOS, ING, N, fmt, esc, sem, faixas, proporcao, ingSlug, nomeCluster, amostra, regioes, palavra, legFamilias } = H;
  const M = nome => D.marcas.findIndex(m => m.nome === nome);
  const T = nome => D.tipos.indexOf(nome);
  const pc = (v, d = 0) => fmt(v, d) + '%';
  const sw = (k, t) => `<span><i class="sw s${k}"></i>${t}</span>`;
  const LEG_LIG = '<span class="leg-lig"><i></i>linha mais forte = receitas mais parecidas</span>';
  const estreito = () => innerWidth < 860;
  const K = c => D.clusters[c];
  const nosDe = ids => NOS.filter(n => ids.includes(n.c)).map(n => n.i);
  const fam = nome => D.clusters.filter(k => D.familias[k.familia] === nome).sort((a, b) => b.n - a.n).map(k => k.c);
  const soma = ids => ids.reduce((a, c) => a + K(c).n, 0);
  const fotosDe = (ids, cada) => ids.flatMap(c => amostra(c, cada));

  // ---- personagens ----
  const caso = D.caso >= 0 ? D.caso : D.clusters[0].centro, C = NOS[caso];
  const parecido = (C.v.find(([q]) => NOS[q].n !== C.n) || C.v[0])[0];
  const tSolar = T('Protetor solar');
  const estranho = (() => { let best = -1, bs = 9; for (const k of D.clusters) { if (k.tipos[0][0] !== tSolar || NOS[k.centro].m === C.m) continue; const s = sem(C, NOS[k.centro]); if (s < bs) { bs = s; best = k.centro; } } return best >= 0 ? best : NOS.find(n => n.t === tSolar && n.m !== C.m).i; })();
  const viz = C.v.map(([q]) => q);
  const ne = D.naoEtipo;   // [limpador, vizinho de outro tipo, semelhança]

  // ---- paradas da rotina ----
  const rGel = regioes(/Géis de limpeza|Géis e xampus/i), rSab = regioes(/tipo sabão/i), rArg = regioes(/argila/i);
  const rAtivo = regioes(/enxutas|Fórmulas curtas/i), rCor = regioes(/Hidratação coreana/i);
  const casas = fam('Casas de marca').slice(0, 4);
  const prot = fam('Protetores solares');
  const gCor = D.grupos.findIndex(g => g.nome === 'Coreanas');
  const pCorSab = rSab.length ? Math.round(100 * NOS.filter(n => rSab.includes(n.c) && n.g === gCor).length / Math.max(1, soma(rSab))) : 0;
  const solar = D.reg.solar;

  // ---- quem escreve a receita ----
  const mLRP = M('La Roche-Posay'), mVichy = M('Vichy');
  const irmas = D.afin.find(a => (a[0] === mLRP && a[1] === mVichy) || (a[0] === mVichy && a[1] === mLRP));
  const gemLV = D.gem.filter(([a, b]) => { const x = NOS[a].m, y = NOS[b].m; return (x === mLRP && y === mVichy) || (x === mVichy && y === mLRP); });
  const dn = D.donos, pior = dn.pares.length ? [...dn.pares].sort((a, b) => a[2] - b[2])[0] : null;

  // ---- parte densa ----
  const mx = D.mercado, exM = mx.ex.find(e => /foaming facial cleanser/i.test(NOS[e[0]].n) && NOS[e[0]].q >= 12) || mx.ex.find(e => /hydro boost/i.test(NOS[e[0]].n) && NOS[e[1]].q >= 12) || mx.ex.find(e => NOS[e[0]].q >= 12 && NOS[e[1]].q >= 12) || mx.ex[0];
  const soEm = (a, b) => NOS[a].l.filter(i => !NOS[b].l.includes(i)).slice(0, 4).map(i => ING[i].n.split('/')[0].split(' (')[0].trim());
  const exComum = NOS[exM[0]].l.filter(i => NOS[exM[1]].l.includes(i)).length, exSoA = soEm(exM[0], exM[1]), exSoB = soEm(exM[1], exM[0]);
  const rg = D.reg, proib = rg.subs.filter(x => x.presenca && !x.futuro && x.n > 0 && x.regras.some(r => r.j === 'UE' && r.status === 'proibido')).sort((a, b) => b.n - a.n);
  const multGrupos = D.grupos.map((g, k) => { const sel = new Uint8Array(N); NOS.forEach(n => { if (n.g === k) sel[n.i] = 1; }); return { t: g.nome, sub: fmt(g.n) + ' fórmulas', sel, cor: 2 }; });
  const gemEntreGrupos = D.gem.filter(([a, b]) => NOS[a].g !== NOS[b].g);
  const gemNos = new Set(); D.gem.forEach(([a, b]) => { gemNos.add(a); gemNos.add(b); });
  const topGem = D.gem.find(([a, b, s]) => s < 100 && NOS[a].n !== NOS[b].n) || D.gem[0];
  const iNia = ingSlug.get('niacinamide'), aNia = D.ativos.find(a => a.i === iNia);
  const posNia = n => { const k = n.l.indexOf(iNia); return k < 0 ? null : Math.min(40, k + 1) + (H.acaso(n.i + 99) - .5) * .7; };
  const gMax = f => D.grupos.map((g, k) => [f(g), k]).sort((a, b) => b[0] - a[0]);
  const ingOrd = gMax(g => g.medIng), ickyOrd = gMax(g => g.pIcky);
  const mFragMax = [...D.marcas].sort((a, b) => b.pFrag - a.pFrag)[0], mFragMin = [...D.marcas].filter(m => m.n >= 25).sort((a, b) => a.pFrag - b.pFrag)[0];

  const base = (e = {}) => ({ regioes: true, estilo: n => [0, .7, 1], ...e });
  // parada: a câmera vai até as regiões, acende os pontos e mostra algumas embalagens
  const parada = (grupos, e = {}) => { const todos = grupos.flat(); return base({ foco: nosDe(todos), focoMargem: .1, destaque: todos, soDestaque: true, fotos: fotosDe(todos, Math.max(4, Math.round((estreito() ? 9 : 14) / Math.max(1, todos.length)))), fotoTam: estreito() ? 30 : 40,
    estilo: n => { const g = grupos.findIndex(x => x.includes(n.c)); return g >= 0 ? [g + 1, .85, 1] : [0, .16, .85]; }, ...e }); };

  const passos = [
    // ---------------- vire o frasco ----------------
    { ato: 'Vire o frasco', h: 'Todo rótulo conta a receita, na ordem',
      html: `<p>Pegue qualquer produto do seu banheiro e vire o frasco. Aquela lista em letra miúda é a receita, e ela tem uma regra: <strong>o ingrediente que entra em maior quantidade vem primeiro</strong>.</p><p>Neste creme da ${esc(D.marcas[C.m].nome)}, a água abre a fila e a glicerina vem logo atrás. A barra sob cada nome mostra o peso que demos à posição: o primeiro vale 1, o quarto vale metade.</p><p class="nota">Essa ordem é exigida por lei na Europa, nos Estados Unidos, na Coreia e no Japão. No Brasil ela é costume, não obrigação: <a href="#lei">veja o que cada país manda</a>. Toque em qualquer ingrediente para saber o que ele é.</p>`,
      cena: () => ({ rot: [caso, null], estilo: n => [0, 0, 1], tit: 'Um rótulo, de cima para baixo', count: C.q + ' ingredientes', leg: sw(1, 'quanto mais alto na lista, mais o ingrediente pesa') }) },
    { ato: 'Vire o frasco', h: 'Dois frascos da mesma linha são quase a mesma receita',
      html: `<p>Agora ponha ao lado um parente: <strong>${esc(NOS[parecido].n)}</strong>, da mesma marca. Cada linha liga um ingrediente que está nos dois rótulos.</p><p>Muitas linhas, e retas, querem dizer receitas parecidas. Resumimos isso num número de 0 a 1. Aqui deu <strong>${fmt(sem(C, NOS[parecido]), 2)}</strong>: ${palavra(sem(C, NOS[parecido]))}.</p>`,
      cena: () => ({ rot: [caso, parecido], estilo: n => [0, 0, 1], tit: 'Dois rótulos, lado a lado', count: palavra(sem(C, NOS[parecido])), leg: sw(1, 'ingrediente que está nos dois') + sw(0, 'só em um deles') }) },
    { ato: 'Vire o frasco', h: 'Com um protetor solar, quase nada bate',
      html: `<p>Troque o parente por um estranho: <strong>${esc(NOS[estranho].n)}</strong>, da ${esc(D.marcas[NOS[estranho].m].nome)}. Os dois ainda têm água e pouco mais, e em alturas diferentes da lista.</p><p>O número cai para <strong>${fmt(sem(C, NOS[estranho]), 2)}</strong>: ${palavra(sem(C, NOS[estranho]))}. Fizemos essa conta para todos os pares de produtos. Dela sai o mapa.</p>`,
      cena: () => ({ rot: [caso, estranho], estilo: n => [0, 0, 1], tit: 'Dois rótulos, lado a lado', count: palavra(sem(C, NOS[estranho])), leg: sw(1, 'ingrediente que está nos dois') + sw(0, 'só em um deles') }) },

    // ---------------- a farmácia arrumada pela fórmula ----------------
    { ato: 'A farmácia pela fórmula', h: 'Na farmácia, cada produto tem a sua prateleira',
      html: `<p>Numa loja, os produtos ficam arrumados pelo que prometem: limpeza numa prateleira, séruns em outra, protetores mais adiante. É assim que a gente procura.</p><p>Guarde essa imagem. Nos próximos passos vamos tirar tudo da prateleira e arrumar de outro jeito: pelo que está escrito no verso do frasco.</p><p class="nota">Toque numa embalagem para abrir o perfil dela. Os pontinhos em cima de cada prateleira são o resto do estoque.</p>`,
      cena: () => ({ ...H.vitrine(), tit: 'A farmácia, por prateleira', count: fmt(N) + ' produtos', leg: sw(0, 'cada ponto é um produto') + '<span>embalagens: uma amostra de cada prateleira</span>' }) },
    { ato: 'A farmácia pela fórmula', h: 'Cada frasco vai para perto dos seus parecidos',
      html: `<p>Agora tire tudo da prateleira. O creme do começo vai para perto dos seis produtos de receita mais parecida com a dele, quase todos da mesma marca.</p><p>Fizemos o mesmo com todos. Quem tem a receita parecida fica perto; quem não divide quase nada fica longe.</p>`,
      cena: () => ({ foco: [caso, ...viz], fotos: [...viz, caso], estilo: n => n.i === caso ? [1, .95, 1.7] : viz.includes(n.i) ? [1, .95, 1.2] : [0, .3, 1], lig: C.v.map(([q, sv]) => [caso, q, sv]), ligA: 1, ligL: 1.8, ligCor: 1, notas: [{ i: caso, t: D.marcas[C.m].nome + ' ' + C.n, larg: 20, lado: 'e' }], tit: 'Um produto e seus seis vizinhos', count: 'bem de perto', leg: sw(1, 'o creme e os seis mais parecidos') + sw(0, 'outros produtos') + LEG_LIG }) },
    { ato: 'A farmácia pela fórmula', h: 'Imagine a farmácia inteira arrumada assim',
      html: `<p>Este é o resultado: <strong>${fmt(D.meta.produtos)} produtos</strong> de ${D.meta.marcas} marcas, cada um num ponto.</p><p>Para ler, basta uma regra: <strong>perto quer dizer receita parecida</strong>. Não existe em cima nem embaixo, esquerda nem direita. Só a distância conta.</p><p class="nota">Passe o dedo ou o mouse sobre um ponto para ver qual produto é. Toque para abrir o perfil dele.</p>`,
      cena: () => ({ estilo: n => n.i === caso ? [1, .95, 1.8] : [0, .7, 1], notas: [{ i: caso, t: 'o creme do começo', larg: 18 }], count: fmt(N) + ' receitas diferentes', leg: sw(0, 'cada ponto é um produto') + '<span>perto = receita parecida</span>' }) },
    { ato: 'A farmácia pela fórmula', h: `Os pontos formam ${D.clusters.length} bairros`,
      html: `<p>Um programa procurou os grupos de pontos mais ligados entre si e achou <strong>${D.clusters.length} bairros</strong>. Ele não sabe a marca nem o tipo de produto: só leu as listas de ingredientes.</p><p>O nome de cada bairro diz o que as receitas de dentro têm em comum. A cor do fundo diz o que organiza o bairro: um tipo de produto, uma marca ou uma base de receita.</p><p class="nota">Toque no nome de um bairro para ver o que tem dentro.</p>`,
      cena: () => base({ tons: true, count: D.clusters.length + ' bairros', leg: legFamilias() }) },
    { ato: 'A farmácia pela fórmula', h: 'Um bairro não é uma prateleira de loja',
      html: ne ? `<p>Na loja, limpador fica com limpador e creme fica com creme. Aqui não. O limpador <strong>${esc(NOS[ne[0]].n)}</strong> mora no bairro “${esc(nomeCluster(NOS[ne[0]].c))}”, cheio de séruns e cremes.</p><p>O motivo está nos rótulos ao lado: ele e <strong>${esc(NOS[ne[1]].n)}</strong>, da mesma marca, saíram da mesma receita de base. A semelhança entre os dois é ${fmt(ne[2] / 100, 2)}.</p><p>Por isso há mais de um bairro de sérum e mais de um de hidratante. O tipo diz para que o produto serve. O bairro diz <strong>de que ele é feito</strong>.</p>` : '<p>Um bairro junta receitas parecidas, não tipos de produto.</p>',
      cena: () => ne ? ({ rot: [ne[0], ne[1]], estilo: n => [0, 0, 1], tit: 'Um limpador e um creme da mesma marca', count: palavra(ne[2] / 100), leg: sw(1, 'ingrediente que está nos dois') + sw(0, 'só em um deles') }) : base({ tons: true }) },

    // ---------------- a rotina, passo a passo ----------------
    { ato: 'A rotina · 1. Limpar', h: 'Existem duas receitas de espuma',
      som: 'limpar', html: `${window.gestoRosto ? window.gestoRosto('limpar') : ''}<p>Primeira parada da rotina: a limpeza. A câmera foi até os bairros dela, e há mais de um.</p><p>Em <span class="k1">violeta</span>, ${fmt(soma(rGel))} géis e xampus feitos com tensoativos, os ingredientes modernos que fazem espuma e tiram a oleosidade. Em <span class="k2">coral</span>, ${fmt(soma(rSab))} espumas feitas de gordura com potassa, a química do sabão em barra.${rSab.length && pCorSab >= 30 ? ` ${pc(pCorSab)} delas são de marcas coreanas.` : ''}</p><p class="nota">As duas limpam. A de sabão costuma deixar a pele mais “rangendo”; a de tensoativo tende a ser mais suave.</p>`,
      cena: () => parada([rGel, rSab, rArg], { tit: 'A rotina · limpar', count: fmt(soma([...rGel, ...rSab, ...rArg])) + ' produtos', leg: sw(1, 'espuma de tensoativo') + sw(2, 'espuma tipo sabão') + sw(3, 'com argila') }) },
    { ato: 'A rotina · 2. Tratar', h: 'Sérum enxuto ou sérum em camadas',
      som: 'gotas', html: `${window.gestoRosto ? window.gestoRosto('tratar') : ''}<p>Segunda parada: os séruns e tratamentos. Dois bairros grandes, duas filosofias.</p><p>Em <span class="k1">violeta</span>, as fórmulas enxutas, feitas para carregar um ativo: lista típica de <strong>${fmt(rAtivo.length ? K(rAtivo[0]).medIng : 0)} ingredientes</strong>. Em <span class="k2">coral</span>, a hidratação coreana: lista típica de <strong>${fmt(rCor.length ? K(rCor[0]).medIng : 0)}</strong>, com vários umectantes (ingredientes que puxam água para a pele) e extratos.</p><p>No bairro coreano moram séruns, tônicos, cremes e máscaras, todos da mesma base.</p>`,
      cena: () => parada([rAtivo, rCor], { tit: 'A rotina · tratar', count: fmt(soma([...rAtivo, ...rCor])) + ' produtos', leg: sw(1, 'fórmulas enxutas de ativo') + sw(2, 'hidratação coreana') }) },
    { ato: 'A rotina · 3. Hidratar', h: 'Cada marca tem uma receita da casa',
      som: 'creme', html: `${window.gestoRosto ? window.gestoRosto('hidratar') : ''}<p>Terceira parada: os hidratantes. Aqui a surpresa é que os bairros não são de “hidratante”. São de <strong>marca</strong>.</p><p>${casas.slice(0, 3).map((c, k) => `<span class="k${k + 1}">${esc(nomeCluster(c))}</span>`).join(', ')}: em cada um, creme, limpador e sérum moram juntos, porque a marca repete os mesmos ingredientes em quase tudo. É a assinatura da casa.</p><p class="nota">Vale abrir um desses bairros e ver a lista do que as fórmulas têm em comum.</p>`,
      cena: () => parada(casas.slice(0, 3).map(c => [c]), { tit: 'A rotina · hidratar', count: fmt(soma(casas.slice(0, 3))) + ' produtos', leg: casas.slice(0, 3).map((c, k) => sw(k + 1, esc(nomeCluster(c)))).join('') }) },
    { ato: 'A rotina · 4. Proteger', pausa: ['rotina', 'texturas'], h: 'O protetor muda de receita conforme o passaporte',
      som: 'spray', html: `${window.gestoRosto ? window.gestoRosto('proteger') : ''}<p>Última parada: o protetor solar, que ocupa ${prot.length} bairros só dele.</p><p>O que separa esses bairros é a lei. Os Estados Unidos só aceitam filtros solares antigos; Europa e Brasil aceitam os mais novos. Em <span class="k1">violeta</span>, os ${fmt(solar.soEUA)} protetores só com filtros aceitos lá. Em <span class="k2">coral</span>, os ${fmt(solar.fora)} que usam algum filtro que os americanos não aceitam.</p><p>A mesma marca faz as duas versões e elas caem em bairros diferentes.</p>`,
      cena: () => { const pr = nosDe(prot); return base({ foco: pr, focoMargem: .08, destaque: prot, soDestaque: true, rotulos: estreito() ? prot.slice(0, 3) : prot.slice(0, 7), fotos: fotosDe(prot.slice(0, estreito() ? 4 : 6), 2), fotoTam: estreito() ? 26 : 38, estilo: n => n.fs === 1 ? [1, .9, 1] : n.fs === 2 ? [2, .9, 1] : [0, .14, .85], tit: 'A rotina · proteger', count: fmt(solar.n) + ' protetores', leg: sw(1, 'só filtros aceitos nos EUA') + sw(2, 'tem filtro que os EUA não aceitam') }); } },

    // ---------------- quem escreve a receita ----------------
    { ato: 'Quem escreve a receita', h: 'A marca diz mais sobre a receita do que o tipo',
      html: `<p>Voltando ao mapa inteiro, dá para medir o que você viu na rotina. Olhe os cinco vizinhos mais próximos de cada produto: em <strong>${pc(D.viz.marca[0])}</strong> dos casos o vizinho é da mesma marca. Do mesmo tipo de produto, em ${pc(D.viz.tipo[0])}.</p><p>Em violeta, tudo que é ${esc(D.marcas[C.m].nome)}: hidratante, sabonete, protetor. Funções diferentes, o mesmo canto do mapa.</p>`,
      cena: () => base({ rotulos: false, estilo: n => n.m === C.m ? [1, .95, 1.15] : [0, .22, .9], count: fmt(D.marcas[C.m].n) + ' produtos da marca', leg: sw(1, D.marcas[C.m].nome) + sw(0, 'outras marcas') }) },
    { ato: 'Quem escreve a receita', pausa: ['marcas'], h: 'Marcas do mesmo dono dividem receitas',
      html: `<p><span class="k1">La Roche-Posay</span> e <span class="k2">Vichy</span> aparecem misturadas. As duas pertencem à L’Oréal, e há <strong>${gemLV.length} pares de produtos</strong> das duas com receitas quase idênticas. Em alguns protetores a lista é igual, ingrediente por ingrediente.</p><p>Vale para outros donos: entre marcas do mesmo grupo há ${dn.mediaOutros ? fmt(dn.mediaMesmo / dn.mediaOutros, 1) : '—'} vezes mais vizinhança do que entre marcas sem parentesco.${pior && pior[2] < 0.6 ? ` A exceção é ${esc(D.marcas[pior[0]].nome)} com ${esc(D.marcas[pior[1]].nome)}: mesmo dono, receitas à parte.` : ''}</p><p class="nota">O mapa não recebeu nenhuma informação sobre donos de marca. O parentesco aparece só pela receita.</p>`,
      cena: () => base({ rotulos: false, estilo: n => n.m === mLRP ? [1, .95, 1.1] : n.m === mVichy ? [2, .95, 1.1] : [0, .22, .9], lig: gemLV, ligA: .9, count: gemLV.length + ' pares quase iguais', leg: sw(1, 'La Roche-Posay') + sw(2, 'Vichy') + '<span>linha: par quase idêntico</span>' + LEG_LIG }) },

    // ---------------- para quem quer ir fundo ----------------
    { ato: 'Para quem quer ir fundo', h: 'Daqui para baixo, a conversa fica mais numérica',
      html: `<p>Você já tem o essencial: o rótulo conta a receita, receitas parecidas moram juntas, e quem manda na receita é a marca.</p><p>Os próximos passos trazem leis, mercados e contagens. Os pontos continuam sendo os mesmos produtos, só que às vezes saem do mapa e se alinham em gráficos. Se preferir, <a href="#explorar">pule direto para o mapa livre</a>.</p>`,
      cena: () => base({ tons: true, count: fmt(N) + ' produtos', leg: legFamilias() }) },
    { ato: 'Para quem quer ir fundo', h: 'O mesmo produto muda de receita ao cruzar o Atlântico',
      html: `<p>Marcas globais vendem o mesmo produto, com o mesmo nome e a mesma embalagem, em receitas diferentes para cada mercado. À esquerda, <strong>${esc(D.marcas[NOS[exM[0]].m].nome)} ${esc(NOS[exM[0]].n)}</strong> na versão com rótulo dos Estados Unidos; à direita, na versão com rótulo da Europa.</p><p>Só <strong>${exComum} ingredientes</strong> aparecem nos dois (${NOS[exM[0]].q} de um lado, ${NOS[exM[1]].q} do outro). ${exSoA.length ? `A versão americana leva ${exSoA.map(esc).join(', ')}, que a europeia não tem. ` : ''}${exSoB.length ? `A europeia leva ${exSoB.map(esc).join(', ')}.` : ''}</p><p>Não é caso isolado: achamos ${fmt(mx.pares)} pares assim. Entre versões de mercados diferentes a semelhança típica é ${fmt(mx.medEntre / 100, 2)}; entre versões vendidas no mesmo mercado, ${fmt(mx.medDentro / 100, 2)}.</p><p class="nota">Cada mercado tem a sua lista de ingredientes permitidos e os seus limites, e a marca reformula para caber em cada um. O caso mais visível é o do protetor solar, que você viu na rotina.</p>`,
      cena: () => ({ rot: [exM[0], exM[1]], estilo: n => [0, 0, 1], tit: 'Versão americana × versão europeia', count: palavra(exM[2] / 100), leg: sw(1, 'ingrediente que está nos dois') + sw(0, 'só em um deles') }) },
    { ato: 'Para quem quer ir fundo', pausa: ['lei'], h: `${fmt(rg.fut)} produtos levam um silicone que sai da Europa em 2027`,
      html: `<p>Em violeta, os produtos com silicones cíclicos, usados para dar toque seco. A União Europeia limita os dois a 0,1% em todos os cosméticos a partir de 6 de junho de 2027, o que na prática os tira das receitas. São <strong>${pc(100 * rg.fut / N, 1)}</strong> do mapa.</p><p>Em coral, os ${fmt(rg.ue)} produtos com algum ingrediente <strong>já proibido</strong> na Europa${proib.length ? `: ${proib.slice(0, 3).map(x => `${esc(x.nome.split(' (')[0].split(',')[0].toLowerCase())} (${fmt(x.n)})`).join(', ')}` : ''}. O catálogo guarda versões antigas, então parte deles já saiu das lojas.</p><p class="nota">Toque num ponto para ver qual ingrediente e qual regra. No Brasil, a Anvisa atualizou as listas em junho de 2026; ${fmt(rg.br)} produtos levam algo proibido aqui.</p>`,
      cena: () => base({ rotulos: false, estilo: n => n.rf & 1 ? [2, .95, 1.5] : n.rf & 4 ? [1, .9, 1.05] : [0, .2, .85], count: fmt(rg.fut + rg.ue) + ' produtos', leg: sw(1, 'silicone que sai em 2027') + sw(2, 'ingrediente já proibido na Europa') + sw(0, 'nenhum dos dois'), dica: n => n.rs.length ? n.rs.map(k => rg.subs[k].nome.split(' (')[0]).join('; ') : 'sem ingrediente da lista' }) },
    { ato: 'Para quem quer ir fundo', h: 'Onde mora cada grupo de marcas',
      html: `<p>O mesmo mapa, repetido ${D.grupos.length} vezes. Em cada cópia, um grupo de marcas aceso.</p><p>Se um grupo ocupa um canto só, as marcas dele têm um jeito próprio de formular. Se aparece espalhado, as receitas se parecem com as dos outros.</p>`,
      cena: () => ({ multiplos: multGrupos, estilo: n => [0, .7, 1], tit: 'Um mapa por grupo', count: D.grupos.length + ' grupos', leg: sw(2, 'produtos do grupo') + sw(0, 'os demais') }) },
    { ato: 'Para quem quer ir fundo', h: `${fmt(D.gem.length)} pares quase idênticos entre marcas diferentes`,
      html: `<p>As linhas ligam produtos de <strong>marcas diferentes</strong> com semelhança de 0,80 ou mais. ${gemEntreGrupos.length ? `Em ${fmt(gemEntreGrupos.length)} desses pares, as marcas são de grupos diferentes.` : 'Nenhum desses pares cruza de um grupo para outro.'}</p><p>Um exemplo: <strong>${esc(D.marcas[NOS[topGem[0]].m].nome)} ${esc(NOS[topGem[0]].n)}</strong> e <strong>${esc(D.marcas[NOS[topGem[1]].m].nome)} ${esc(NOS[topGem[1]].n)}</strong>, com ${fmt(topGem[2] / 100, 2)}.</p>`,
      cena: () => base({ rotulos: false, estilo: n => gemNos.has(n.i) ? [2, .95, 1.2] : [0, .2, .85], lig: D.gem, ligA: .9, ligCor: 2, count: fmt(D.gem.length) + ' pares', leg: sw(2, 'tem gêmea em outra marca') + sw(0, 'não tem') }) },
    { ato: 'Para quem quer ir fundo', h: `Uma receita típica tem ${fmt(D.geral.medIng)} ingredientes`,
      html: `<p>Os mesmos pontos saíram do mapa e se alinharam pelo tamanho da lista: quanto mais à direita, mais ingredientes. Cada faixa é um grupo de marcas; o traço escuro marca o valor do meio do grupo.</p><p>${esc(D.grupos[ingOrd[0][1]].nome)} tem as listas mais longas (${fmt(ingOrd[0][0])}); ${esc(D.grupos[ingOrd[ingOrd.length - 1][1]].nome)}, as mais curtas (${fmt(ingOrd[ingOrd.length - 1][0])}).</p>`,
      cena: () => ({ ...faixas({ x: n => Math.min(64, n.q) + (H.acaso(n.i + 7) - .5) * .8, dom: [0, 65], ticks: [10, 20, 30, 40, 50, 60], eixo: 'ingredientes na lista', marca: g => ({ v: D.grupos[g].medIng, t: fmt(D.grupos[g].medIng) }), dica: n => n.q + ' ingredientes' }), tit: 'Tamanho da lista de ingredientes', count: 'valor típico: ' + fmt(D.geral.medIng), leg: sw(0, 'cada ponto é um produto') + '<span>traço: valor do meio do grupo</span>' }) },
    { ato: 'Para quem quer ir fundo', h: `${pc(D.geral.pFrag)} dos produtos levam fragrância`,
      html: `<p>Em cada faixa, os pontos em coral foram empurrados para a esquerda. O traço mostra onde eles acabam: é a parcela do grupo que lista fragrância no rótulo.</p><p>Entre as marcas, a que mais usa é ${esc(mFragMax.nome)} (${pc(mFragMax.pFrag)}) e a que menos usa é ${esc(mFragMin.nome)} (${pc(mFragMin.pFrag, mFragMin.pFrag >= 1 || mFragMin.pFrag === 0 ? 0 : 1)}). Quando aparece, a fragrância fica perto do fim da lista: em geral, na ${fmt(D.geral.posFrag)}ª posição.</p>`,
      cena: () => ({ ...proporcao(n => n.fr > 0, { rot: 'com fragrância', dica: n => n.fr ? 'fragrância na posição ' + n.fr : 'sem fragrância' }), tit: 'Produtos com fragrância', count: pc(D.geral.pFrag) + ' no total', leg: sw(2, 'lista fragrância') + sw(0, 'não lista') }) },
    { ato: 'Para quem quer ir fundo', h: aNia ? `A niacinamida costuma ficar na ${fmt(aNia.pos)}ª posição` : 'Onde fica o ativo anunciado',
      html: aNia ? `<p>Ficaram só os <strong>${fmt(aNia.n)} produtos com niacinamida</strong>, a vitamina B3, um dos ativos mais anunciados na frente da embalagem. Cada ponto está na posição em que ela aparece no rótulo.</p><p>Quanto mais à esquerda, mais alto na lista e, em geral, maior a quantidade. O traço marca a posição típica em cada grupo.</p>` : '<p>Sem dados para este ativo.</p>',
      cena: () => ({ ...faixas({ x: posNia, dom: [0, 41], ticks: [1, 5, 10, 20, 30, 40], eixo: 'posição da niacinamida na lista', cor: () => 1, alfa: .8, marca: g => aNia && aNia.por[g][1] ? ({ v: aNia.por[g][1], t: fmt(aNia.por[g][1]) + 'ª · em ' + pc(aNia.por[g][0]) }) : null, dica: n => 'niacinamida na posição ' + (n.l.indexOf(iNia) + 1) + ' de ' + n.q }), tit: 'Posição da niacinamida', count: aNia ? fmt(aNia.n) + ' produtos' : '', leg: sw(1, 'produto com niacinamida') + '<span>traço: posição típica do grupo</span>' }) },
    { ato: 'Para quem quer ir fundo', h: `${pc(D.geral.pIcky)} têm ao menos um ingrediente em alerta`,
      html: `<p>O site de onde vêm os dados dá nota a parte dos ingredientes. A pior delas marca os que ele considera irritantes ou controversos, como álcool em alta quantidade e algumas fragrâncias.</p><p>${esc(D.grupos[ickyOrd[0][1]].nome)} lidera, com ${pc(ickyOrd[0][0])} dos produtos; ${esc(D.grupos[ickyOrd[ickyOrd.length - 1][1]].nome)} fecha a lista, com ${pc(ickyOrd[ickyOrd.length - 1][0])}.</p><p class="nota">A nota é a opinião do site, não uma avaliação de autoridade de saúde. Ter um ingrediente em alerta não quer dizer que o produto faça mal.</p>`,
      cena: () => ({ ...proporcao(n => n.ik > 0, { rot: 'com alerta', cor: 3, dica: n => n.ik ? n.ik + ' ingrediente(s) em alerta' : 'nenhum ingrediente em alerta' }), tit: 'Produtos com ingrediente em alerta', count: pc(D.geral.pIcky) + ' no total', leg: sw(3, 'tem ingrediente em alerta') + sw(0, 'não tem') }) },
    { ato: 'Agora é com você', h: 'Volte ao mapa e procure o que você usa',
      html: `<p>O resumo da viagem: o verso do frasco entrega primeiro <strong>quem fez</strong> o produto e só depois <strong>para que ele serve</strong>. E marcas do mesmo dono dividem receitas inteiras.</p><p>Logo abaixo, o mapa fica solto: busque um produto, acenda uma marca ou um ingrediente e abra o perfil de qualquer ponto ou bairro.</p>`,
      cena: () => base({ tons: true, count: fmt(N) + ' produtos', leg: legFamilias() }) },
  ];

  const metodo = `
  <div><h3>De onde vêm os dados</h3><p>As listas vêm do INKEEDecoder (o antigo INCIDecoder), um catálogo público em que usuários cadastram o rótulo dos produtos. Coletamos em dezembro de 2026 todos os produtos de ${D.meta.marcas} marcas: ${fmt(D.meta.produtos)} cadastros com lista de ingredientes.</p>
  <p><strong>De que país é cada lista?</strong> O site não diz onde o frasco foi comprado. A pista que temos é o padrão de escrita do rótulo: o americano e o europeu (que o Brasil também segue) dão nomes diferentes a alguns ingredientes, e nos Estados Unidos protetores e antiacne trazem os ativos num quadro à parte. Por esse sinal, ${Math.round(100 * D.mercado.n[1] / N)}% das fórmulas do mapa seguem o padrão dos Estados Unidos, ${Math.round(100 * D.mercado.n[2] / N)}% o da Europa e do Brasil, ${Math.round(100 * D.mercado.n[3] / N)}% vêm em rótulo internacional, que serve a vários países, e ${Math.round(100 * D.mercado.n[0] / N)}% não trazem pista. Cada ficha de produto mostra o padrão e o ano do cadastro. A versão vendida no Brasil pode ter outra receita: vale comparar com o frasco.</p>\n  <p>Quando dois cadastros da mesma marca tinham a lista idêntica, na mesma ordem, contamos como uma receita só. Sobraram ${fmt(N)}. ${D.meta.fora ? (D.meta.fora === 1 ? 'Um cadastro sem lista de ingredientes ficou' : fmt(D.meta.fora) + ' cadastros sem lista de ingredientes ficaram') + ' fora do mapa.' : ''} ${(c => c ? `${fmt(c)} fórmulas têm menos de cinco ingredientes (óleos puros, ativos em pó, águas termais). Elas estão no mapa, quase sempre soltas na beira de um bairro, porque poucas receitas se parecem com uma lista tão curta.` : '')(NOS.filter(n => n.q < 5).length)}</p>
  ${D.precos ? `<p><strong>De onde vêm os preços?</strong> De ${esc(D.precos.loja)}, em consulta de ${D.precos.data.split("-").reverse().join("/")}. Ligamos cada produto da loja a uma fórmula do mapa pelo nome e só ficamos com as ligações sem ambiguidade: ${fmt(D.precos.n)} fórmulas de ${D.precos.marcas} marcas têm preço. O preço por 100 ml usa o tamanho da embalagem informado pela loja. Duas ressalvas: a ligação é pelo nome, então pode haver engano; e a lista de ingredientes do mapa pode ser de outro país, com receita diferente da vendida aqui.</p>` : ""}</div>
  <div><h3>Como medimos a semelhança</h3><p>Cada ingrediente recebe um peso que cai com a posição no rótulo (1 dividido pela raiz quadrada da posição). Para dois produtos, somamos o peso dos ingredientes em comum e dividimos pelo peso total. O resultado vai de 0 (nada em comum) a 1 (mesma lista, mesma ordem). Listas de tamanhos muito diferentes saem com nota baixa mesmo quando dividem o ingrediente principal: um pó de vitamina C pura, com dois ingredientes, fica longe de um sérum de vinte que também leva vitamina C.</p>
  <p>Testamos outras formas de pesar a posição, inclusive ignorá-la. A posição ajuda pouco: os vizinhos mais próximos são do mesmo tipo de produto em cerca de 70% dos casos com ou sem ela. O conjunto de ingredientes já diz quase tudo; a ordem refina.</p></div>
  <div><h3>O mapa e os bairros</h3><p>Ligamos cada receita às ${D.meta.k} mais parecidas e usamos um método de detecção de comunidades, que encontra grupos com muitas ligações internas. A posição dos pontos vem de uma simulação em que ligações puxam e pontos se repelem.</p>
  <p>Os nomes dos bairros saem de regras escritas por nós sobre o que as receitas de dentro têm em comum. Para os contornos ficarem legíveis, pontos do mesmo bairro são levemente atraídos para o centro dele; a distância entre bairros vizinhos é aproximada.</p></div>
  <div><h3>O que este mapa não diz</h3><p>O catálogo é alimentado por usuários: há produtos antigos, versões de países diferentes e marcas com pouca cobertura, sobretudo as brasileiras. O tipo de produto foi deduzido do nome. As notas dos ingredientes são do próprio site.</p>
  <p>Não há preço nem quantidade exata: as marcas não publicam quanto de cada ingrediente usam, só a ordem. Receita parecida não garante o mesmo resultado na pele.</p></div>`;

  return { caso, passos, metodo };
};
