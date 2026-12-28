// A rede das marcas: cada círculo é uma marca, e a ligação é a afinidade entre os produtos das duas
// (vizinhança observada ÷ a que o tamanho delas daria por acaso). O cálculo e a posição vêm de analise.js (D.redeM).
window.montaMarcas = function (H) {
  const { D, fmt, esc } = H, M = D.redeM, raiz = document.querySelector('#rede'); if (!M || !raiz) return;
  const SOM = window.SOM || { toca() { } }, $ = s => raiz.querySelector(s), svg = $('#mcSvg'), painel = $('#mcPainel');
  const COR = { 'Farmácia': '#789de9', 'Ativo no rótulo': '#7c4ddb', 'Coreanas': '#56c9a2', 'Japonesas': '#ad3f7f', 'Brasileiras': '#3d650e', 'Luxo': '#da8659' };
  const cor = g => COR[D.grupos[g].nome] || '#8a9399', nm = D.marcas.length, vezes = l => fmt(l, 1) + '×';
  const viz = M.viz, ligs = M.lig, ord = [...ligs.map(l => l[2])].sort((a, b) => a - b), teto = Math.log(ord[Math.floor(ord.length * .95)] || 2);
  const forca = l => Math.max(.08, Math.min(1, Math.log(l) / teto));           // 0 a 1, em escala logarítmica
  const irmas = x => D.marcas.map((m, y) => y).filter(y => y !== x && D.marcas[y].dono === D.marcas[x].dono);
  let sel = -1, grupoSel = -1, sobre = -1, verDono = false, alto = null;
  // ícone de cada marca (o que o site oficial dela publica), numa folha só; quem não tem ganha as iniciais
  let LG = null; const logoDe = new Map();
  fetch('logos.json').then(r => r.ok ? r.json() : null).then(j => { if (!j) return; const im = new Image(); im.onload = () => { LG = j; D.marcas.forEach((m, x) => { const k = j.nomes.indexOf(m.nome); if (k >= 0) logoDe.set(x, k); }); desenha(); pintaPainel(); }; im.src = 'logos.jpg'; }).catch(() => { });
  const iniciais = nome => { const p = nome.replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/); return (p.length > 1 ? p[0][0] + p[1][0] : nome.slice(0, 2)).toUpperCase(); };
  const claro = hex => { const v = parseInt(hex.slice(1), 16); return (.299 * (v >> 16) + .587 * (v >> 8 & 255) + .114 * (v & 255)) > 150; };

  // ---------------- desenho
  function desenha() {
    const larg = svg.parentNode.clientWidth || 600; alto = larg < 640;
    const W = alto ? M.largT : M.larg, Hh = alto ? M.altT : M.alt, pos = alto ? M.posT : M.pos, e = larg / W, fpx = larg < 640 ? 11.5 : 12.5, f = fpx / e;
    svg.setAttribute('viewBox', `0 0 ${W} ${Hh}`);
    const foco = sel >= 0 ? sel : sobre, perto = new Set(foco >= 0 ? [foco, ...viz[foco].map(v => v[0]), ...ligs.filter(l => l[0] === foco || l[1] === foco).map(l => l[0] === foco ? l[1] : l[0])] : []);
    const vivo = x => foco >= 0 ? perto.has(x) : grupoSel >= 0 ? D.marcas[x].g === grupoSel : true;
    // linhas: a transparência acompanha a afinidade
    let h = '<g class="mc-ligs">' + ligs.map(([a, b, l]) => { const t = forca(l), meu = foco >= 0 && (a === foco || b === foco), apaga = foco >= 0 ? !meu : grupoSel >= 0 && !(vivo(a) && vivo(b));
      return `<line x1="${pos[a][0]}" y1="${pos[a][1]}" x2="${pos[b][0]}" y2="${pos[b][1]}" stroke-width="${((1 + 2.6 * t) / e).toFixed(2)}" opacity="${(apaga ? .05 : meu ? .35 + .6 * t : .1 + .62 * t).toFixed(2)}"/>`; }).join('') + '</g>';
    // com uma marca escolhida, as seis mais parecidas ganham linha mesmo fora da rede desenhada
    if (foco >= 0) h += '<g class="mc-ligs">' + viz[foco].filter(([y]) => !ligs.some(l => (l[0] === foco && l[1] === y) || (l[1] === foco && l[0] === y))).map(([y, l]) => `<line x1="${pos[foco][0]}" y1="${pos[foco][1]}" x2="${pos[y][0]}" y2="${pos[y][1]}" stroke-width="${((1 + 2.6 * forca(l)) / e).toFixed(2)}" opacity="${(.3 + .6 * forca(l)).toFixed(2)}"/>`).join('') + '</g>';
    if (verDono) h += '<g class="mc-donos">' + D.donos.grupos.map(g => g.marcas.map((a, j) => g.marcas.slice(j + 1).map(b => `<line x1="${pos[a][0]}" y1="${pos[a][1]}" x2="${pos[b][0]}" y2="${pos[b][1]}" stroke-width="${(2.2 / e).toFixed(2)}" stroke-dasharray="${(2 / e).toFixed(1)} ${(5 / e).toFixed(1)}"/>`).join('')).join('')).join('') + '</g>';
    // o anel fica com a cor do grupo; dentro dele, o ícone da marca sobre a cor de fundo do próprio ícone
    let defs = '';
    h += '<g class="mc-nos">' + D.marcas.map((m, x) => { const [px, py, r] = pos[x], rr = Math.max(r, 9 / e), anel = Math.max(2.6 / e, rr * .17), ri = rr - anel, k = logoDe.get(x);
      let miolo;
      if (LG && k != null) { const L = LG.lado, lado = ri * 2 * .84, fd = LG.fundo[k] || '#ffffff';
        defs += `<clipPath id="mcc${x}"><circle cx="${px}" cy="${py}" r="${ri.toFixed(1)}"/></clipPath>`;
        miolo = `<circle cx="${px}" cy="${py}" r="${ri.toFixed(1)}" fill="${fd}"/><g clip-path="url(#mcc${x})"><svg x="${(px - lado / 2).toFixed(1)}" y="${(py - lado / 2).toFixed(1)}" width="${lado.toFixed(1)}" height="${lado.toFixed(1)}" viewBox="${(k % LG.cols) * L} ${Math.floor(k / LG.cols) * L} ${L} ${L}"><image href="logos.jpg" width="${LG.cols * L}" height="${LG.linhas * L}"/></svg></g>`; }
      else miolo = `<circle cx="${px}" cy="${py}" r="${ri.toFixed(1)}" fill="#fff"/><text class="mc-ini" x="${px}" y="${(py + ri * .34).toFixed(1)}" font-size="${(ri * .95).toFixed(1)}">${esc(iniciais(m.nome))}</text>`;
      return `<g class="mc-no${x === sel ? ' sel' : ''}${vivo(x) ? '' : ' fora'}" data-m="${x}" tabindex="0" role="button" aria-label="${esc(m.nome)}, ${esc(D.grupos[m.g].nome)}, ${fmt(m.n)} fórmulas"><circle class="alvo" cx="${px}" cy="${py}" r="${(Math.max(rr, 16 / e)).toFixed(1)}"/><g class="miolo"><circle class="bola" cx="${px}" cy="${py}" r="${rr.toFixed(1)}" fill="${cor(m.g)}" stroke-width="${((x === sel ? 3 : 1.3) / e).toFixed(2)}"/>${miolo}</g></g>`; }).join('') + '</g>';
    h = `<defs>${defs}</defs>` + h;
    // rótulos: as maiores primeiro; só entra o que não bate em outro rótulo. A marca escolhida e as vizinhas entram sempre.
    const caixas = [], cabe = c => !caixas.some(d => c[0] < d[2] && c[2] > d[0] && c[1] < d[3] && c[3] > d[1]);
    const ordem = D.marcas.map((m, x) => x).sort((a, b) => (perto.has(b) - perto.has(a)) || D.marcas[b].n - D.marcas[a].n);
    h += '<g class="mc-rot">' + ordem.map(x => { const m = D.marcas[x], [px, py, r] = pos[x], w = m.nome.length * f * .56 + 6 / e, y = py + Math.max(r, 5 / e) + f * 1.05;
      const cx = Math.max(w / 2 + 2 / e, Math.min(W - w / 2 - 2 / e, px)), c = [cx - w / 2, y - f, cx + w / 2, y + f * .3], obrig = perto.has(x);
      if (!obrig && (!cabe(c) || (foco >= 0 || grupoSel >= 0) && !vivo(x))) return ''; caixas.push(c);
      return `<text x="${cx.toFixed(1)}" y="${y.toFixed(1)}" font-size="${f.toFixed(1)}" stroke-width="${(3.2 / e).toFixed(2)}" class="${x === foco ? 'sel' : ''}">${esc(m.nome)}</text>`; }).join('') + '</g>';
    svg.innerHTML = h;
  }

  // ---------------- painel
  // nas linhas do painel, o nome leva à página da marca e o resto da linha a escolhe na rede
  const nomeM = y => `<span data-marca="${y}">${esc(D.marcas[y].nome)}</span>`;
  const chip = g => `<span class="mc-chip"><i style="background:${cor(g)}"></i>${esc(D.grupos[g].nome)}</span>`;
  function pintaPainel() {
    if (sel < 0) {
      const s = M.surpresas.slice(0, 4);
      painel.innerHTML = `<h3>Como ler</h3><ul class="mc-ler"><li><strong>Círculo</strong>: uma marca. Quanto maior, mais fórmulas dela entraram no mapa.</li><li><strong>Linha</strong>: os produtos das duas se parecem mais do que o acaso explicaria. Quanto mais escura, mais forte o parentesco.</li><li><strong>Anel colorido</strong>: o grupo em que pusemos a marca antes de olhar as receitas. Dentro dele, o ícone da marca.</li></ul>
<h3>O que aparece</h3><p><strong>${fmt(M.grupo[0], 0)}% das linhas</strong> ligam marcas do mesmo grupo. Se as linhas caíssem ao acaso, seriam ${fmt(M.grupo[1], 0)}%.</p>
<p>Das ${M.dono[1]} duplas de marcas com o mesmo dono, <strong>${M.dono[0]} aparecem ligadas</strong>.</p>
${s.length ? `<p>E há parentescos que nem grupo nem dono explicam:</p><ul class="mc-rank">${s.map(([a, b, l]) => `<li><button type="button" data-m="${a}"><span>${nomeM(a)} e ${nomeM(b)}</span><b>${vezes(l)}</b></button></li>`).join('')}</ul>` : ''}
<p class="mc-dica">Toque num círculo para ver com quem a marca mais se parece. Toque no nome dela para abrir a página.</p>`; return; }
    const m = D.marcas[sel], v = viz[sel], ir = irmas(sel), max = Math.max(...v.map(x => forca(x[1])), .01);
    const lk = logoDe.get(sel), T = 40 * .84, O = (40 - T) / 2, selo = LG && lk != null ? `<i class="mc-selo" style="background-color:${LG.fundo[lk]};background-image:url(logos.jpg);background-size:${(LG.cols * T).toFixed(1)}px ${(LG.linhas * T).toFixed(1)}px;background-position:${(O - (lk % LG.cols) * T).toFixed(1)}px ${(O - Math.floor(lk / LG.cols) * T).toFixed(1)}px;border-color:${cor(m.g)}"></i>` : '';
    painel.innerHTML = `<div class="mc-cab">${selo}<h3>${window.linkMarca(D, sel)}</h3><button type="button" class="mc-x" data-fecha aria-label="Fechar">×</button></div>
<p class="mc-meta">${chip(m.g)}<span>${fmt(m.n)} fórmulas</span></p>
<p class="mc-dono"><strong>Dono:</strong> ${window.linkDono(D, m.dono, sel)}${m.pais ? ` (${esc(m.pais)})` : ''}.${m.donoObs ? ' ' + esc(m.donoObs) : ''}${ir.length ? ` Do mesmo dono no mapa: ${ir.map(y => `${window.linkMarca(D, y)}`).join(', ')}.` : ''}</p>
<h4>Com quem mais se parece</h4>
${v.length ? `<ul class="mc-rank">${v.map(([y, l]) => `<li><button type="button" data-m="${y}"><span><i style="background:${cor(D.marcas[y].g)}"></i>${nomeM(y)}${D.marcas[y].dono === m.dono ? '<em>mesmo dono</em>' : ''}</span><b>${vezes(l)}</b><u style="width:${Math.round(100 * forca(l) / max)}%"></u></button></li>`).join('')}</ul>
<p class="mc-nota">O número diz quantas vezes mais os produtos das duas são vizinhos, comparado ao que o tamanho delas daria por acaso.</p>` : '<p class="mc-nota">Nenhuma outra marca chega perto o bastante: as receitas dela ficam à parte.</p>'}
<p class="mc-meta2">${fmt(D.dentro[sel], 0)}% dos vizinhos de um produto ${esc(m.nome)} são da própria marca.</p>
<div class="acoes"><a href="#m-${window.slugMarca(m.nome)}" data-marca="${sel}">Abrir a página da marca</a><button type="button" data-mapa-m="${sel}">Ver a marca no mapa dos produtos</button></div>`;
  }
  function legenda() {
    const ng = D.grupos.map((g, k) => D.marcas.filter(m => m.g === k).length);
    $('#mcLeg').innerHTML = D.grupos.map((g, k) => ng[k] ? `<button type="button" class="mc-g${grupoSel === k ? ' on' : ''}" data-grupo="${k}" aria-pressed="${grupoSel === k}"><i style="background:${cor(k)}"></i>${esc(g.nome)} <span>${ng[k]}</span></button>` : '').join('');
    $('#mcCount').textContent = `${nm} marcas · ${ligs.length} ligações`;
  }
  function escolhe(x, som) { sel = x === sel ? -1 : x; grupoSel = -1; if (som) SOM.toca('vidro'); legenda(); desenha(); pintaPainel(); }

  // ---------------- tabela (a mesma informação, sem depender da figura)
  $('#mcTab').innerHTML = `<table><thead><tr><th>Marca</th><th>Tipo de marca</th><th>Dono</th><th>Fórmulas</th><th>Mais parecida</th><th>2ª</th><th>3ª</th></tr></thead><tbody>${D.marcas.map((m, x) => [m, x]).sort((a, b) => a[0].g - b[0].g || b[0].n - a[0].n).map(([m, x]) => `<tr><td>${window.linkMarca(D, x)}</td><td>${esc(D.grupos[m.g].nome)}</td><td>${window.linkDono(D, m.dono, x)}</td><td>${fmt(m.n)}</td>${[0, 1, 2].map(j => viz[x][j] ? `<td>${window.linkMarca(D, viz[x][j][0])} ${vezes(viz[x][j][1])}</td>` : '<td>—</td>').join('')}</tr>`).join('')}</tbody></table>`;

  // ---------------- eventos
  svg.addEventListener('click', e => { const g = e.target.closest('.mc-no'); if (g) escolhe(+g.dataset.m, true); else if (sel >= 0) escolhe(sel, false); });
  svg.addEventListener('keydown', e => { const g = e.target.closest('.mc-no'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); escolhe(+g.dataset.m, true); const n = svg.querySelector(`.mc-no[data-m="${sel}"]`); if (n) n.focus(); } });
  svg.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse' || sel >= 0) return; const g = e.target.closest('.mc-no'), x = g ? +g.dataset.m : -1; if (x !== sobre) { sobre = x; desenha(); } });
  svg.addEventListener('pointerleave', () => { if (sobre >= 0) { sobre = -1; desenha(); } });
  raiz.addEventListener('click', e => { const b = e.target.closest('#mcPainel [data-m]'); if (b) { const x = +b.dataset.m; sel = -1; escolhe(x, true); return; }
    if (e.target.closest('[data-fecha]')) { escolhe(sel, false); return; }
    const g = e.target.closest('[data-grupo]'); if (g) { const k = +g.dataset.grupo; grupoSel = grupoSel === k ? -1 : k; sel = -1; SOM.toca('toque'); legenda(); desenha(); pintaPainel(); } });
  $('#mcDono').addEventListener('change', e => { verDono = e.target.checked; SOM.toca('toque'); desenha(); });
  let tR = 0, ultL = svg.parentNode.clientWidth; new ResizeObserver(() => { const l = svg.parentNode.clientWidth; if (l === ultL) return; ultL = l; clearTimeout(tR); tR = setTimeout(desenha, 120); }).observe(svg.parentNode);
  legenda(); desenha(); pintaPainel();
};
