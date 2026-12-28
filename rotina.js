// Três peças do tema "banheiro": os sons (sintetizados na hora, sem arquivo de áudio), o rosto que faz o gesto de cada
// passo da rotina, e a entrevista curta que monta uma rotina básica. Carregado antes de historia.js e mapa.js.

// ---------------------------------------------------------------- sons
// O navegador só deixa tocar depois de um toque ou tecla da pessoa; antes disso toca() não faz nada.
// A preferência (ligado ou mudo) fica no aparelho.
window.SOM = (function () {
  let ctx = null, saida = null, ruidoBuf = null, mudo = false;
  try { mudo = localStorage.getItem('som') === '0'; } catch (e) { }
  function liga() { if (ctx) return; try { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ctx = new C(); saida = ctx.createGain(); saida.gain.value = .8; saida.connect(ctx.destination);
    ruidoBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = ruidoBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch (e) { ctx = null; } }
  ['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => { if (mudo) return; liga(); if (ctx && ctx.state === 'suspended') ctx.resume(); }, { passive: true, capture: true }));
  // nota curta: frequência desliza de f0 a f1, volume sobe em 6 ms e cai até o fim
  function tom(f0, f1, dur, vol, tipo, t) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = tipo || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(saida); o.start(t); o.stop(t + dur + .02); }
  // sopro: ruído branco filtrado, com o filtro podendo deslizar de f0 a f1
  function sopro(dur, vol, f0, f1, tipo, q, t) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = ruidoBuf; s.loop = true; f.type = tipo || 'bandpass'; f.Q.value = q || 1;
    f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.05, dur * .3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(saida); s.start(t); s.stop(t + dur + .02); }
  const gota = (t, k = 0) => tom(470 + k * 80, 1150 + k * 130, .11, .15, 'sine', t);
  const SONS = {
    gota: t => gota(t),
    gotas: t => [.55, 1.35, 2.15].forEach((d, k) => gota(t + d + .4, k)),                       // sérum: três gotas, no tempo da animação
    limpar: t => { for (let k = 0; k < 10; k++) tom(520 + Math.random() * 900, 950 + Math.random() * 1300, .05 + Math.random() * .04, .06, 'sine', t + .1 + k * .12 + Math.random() * .05); sopro(.9, .05, 2400, 700, 'bandpass', .7, t + 2.5); },
    creme: t => [0, .25, .5, .75, 1].forEach(d => tom(290, 200, .08, .11, 'sine', t + .15 + d)),  // cinco pontinhos
    spray: t => { sopro(.2, .06, 5200, 0, 'highpass', .8, t + .2); sopro(.17, .05, 5200, 0, 'highpass', .8, t + .55); },
    vidro: t => { tom(2100, 2085, .32, .07, 'sine', t); tom(3350, 3325, .22, .045, 'sine', t + .004); tom(5200, 5160, .12, .02, 'sine', t); },
    porta: t => { sopro(.5, .04, 500, 1500, 'bandpass', 1.2, t); tom(125, 72, .16, .18, 'sine', t + .45); },
    vira: t => sopro(.36, .045, 800, 2700, 'bandpass', .8, t),
    toque: t => tom(640, 860, .05, .07, 'triangle', t),
    pronto: t => [784, 988, 1175, 1568].forEach((f, k) => tom(f, f, .3, .055, 'sine', t + k * .1)),
  };
  return {
    toca(nome) { if (mudo || !ctx || ctx.state !== 'running' || !SONS[nome]) return; try { SONS[nome](ctx.currentTime + .02); } catch (e) { console.error('som', nome, String(e)); } },
    get estado() { return ctx ? ctx.state : 'sem contexto'; }, nomes: Object.keys(SONS),
    get mudo() { return mudo; },
    alterna() { mudo = !mudo; try { localStorage.setItem('som', mudo ? '0' : '1'); } catch (e) { } if (!mudo) { liga(); if (ctx && ctx.state === 'suspended') ctx.resume(); } return mudo; },
  };
})();

// ---------------------------------------------------------------- o rosto
// Um desenho em traço, com a faixa de cabelo de quem vai lavar o rosto. Cada passo da rotina põe por cima o seu gesto.
window.gestoRosto = function (k) {
  const G = {
    limpar: { leg: 'espuma, massagem leve, água', alt: 'Rosto com espuma de limpeza, que depois é enxaguada',
      svg: [[70, 122, 7], [79, 132, 5], [66, 134, 4], [130, 122, 7], [121, 132, 5], [134, 134, 4], [92, 76, 6], [104, 72, 5], [113, 78, 4], [97, 154, 5], [106, 151, 4]].map(([x, y, r], j) => `<circle class="bo" cx="${x}" cy="${y}" r="${r}" style="--d:${j * 80}ms"/>`).join('') +
        [[84, 96], [100, 88], [118, 98]].map(([x, y], j) => `<path class="ag" d="M${x} ${y} q-4 7 0 9.5 q4 -2.5 0 -9.5Z" style="--d:${2500 + j * 140}ms"/>`).join('') +
        `<path class="fa" d="M140 92 l2.2 6 6 2.2 -6 2.2 -2.2 6 -2.2 -6 -6 -2.2 6 -2.2Z"/><path class="fa" style="--d2:.18s" d="M60 88 l1.6 4.4 4.4 1.6 -4.4 1.6 -1.6 4.4 -1.6 -4.4 -4.4 -1.6 4.4 -1.6Z"/>` },
    tratar: { leg: 'poucas gotas, um ativo por vez', alt: 'Conta-gotas pinga sérum na bochecha',
      svg: `<ellipse class="ma" cx="128" cy="124" rx="9" ry="7"/><ellipse class="ab" cx="100" cy="112" rx="38" ry="50"/>` +
        [0, 1, 2].map(j => `<path class="go" d="M130.5 68 q-4.5 7 0 9.5 q4.5 -2.5 0 -9.5Z" style="--d:${550 + j * 800}ms"/>`).join('') +
        `<g transform="translate(136 50) rotate(20)"><g class="pip"><path class="tubo" d="M-4.5 -22 V8 L0 16 L4.5 8 V-22Z"/><path class="liq" d="M-3.2 -4 V7.6 L0 13.4 L3.2 7.6 V-4Z"/><rect class="pre" x="-9" y="-29" width="18" height="7" rx="2"/><rect class="pera" x="-7" y="-50" width="14" height="22" rx="7"/></g></g>` },
    hidratar: { leg: 'cinco pontinhos, depois espalhe', alt: 'Cinco pontos de creme no rosto, que depois são espalhados',
      svg: [[100, 76], [100, 118], [76, 126], [124, 126], [100, 156]].map(([x, y], j) => `<circle class="cr" cx="${x}" cy="${y}" r="5.5" style="--d:${150 + j * 250}ms"/>`).join('') +
        `<path class="lu" d="M67 120 q3 -9 12 -11"/><path class="lu" d="M133 120 q-3 -9 -12 -11"/><path class="lu" d="M92 72 q8 -4 16 0"/>` },
    proteger: { leg: 'por último, toda manhã', alt: 'Protetor solar em faixas no rosto, que viram uma película sob o sol',
      svg: `<g class="sol" transform="translate(30 34)"><g class="raios">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M0 -17 V-24" transform="rotate(${a})"/>`).join('')}</g><circle r="11"/></g>` +
        `<path class="pel" pathLength="100" d="M52 84 C52 132 73 172 100 172 C127 172 148 132 148 84"/>` +
        [[88, 72, 24, 7], [96, 104, 8, 18], [66, 122, 20, 7], [114, 122, 20, 7]].map(([x, y, w, h], j) => `<rect class="fx" x="${x}" y="${y}" width="${w}" height="${h}" rx="3.5" style="--d:${200 + j * 250}ms"/>`).join('') +
        `<path class="rf" d="M36 60 L53 96 L32 108"/><path class="rf" style="--d2:.2s" d="M30 84 L56 118 L36 132"/>` },
  }[k];
  if (!G) return '';
  return `<button type="button" class="gesto" data-gesto="${k}" aria-label="${G.alt}. Toque para ver de novo.">
<svg class="rosto g-${k}" viewBox="0 0 200 212" aria-hidden="true">
<g class="r-base">
<path class="cab" d="M46 106 C38 52 70 20 100 20 C130 20 162 52 154 106 L154 152 C154 172 148 188 141 198 L128 160 H72 L59 198 C52 188 46 172 46 152Z"/>
<path class="pele" d="M84 148 V178 C84 187 68 190 50 197 V212 H150 V197 C132 190 116 187 116 178 V148Z"/>
<path class="pele" d="M58 96 C49 93 49 111 58 113"/><path class="pele" d="M142 96 C151 93 151 111 142 113"/>
<path class="pele" d="M58 84 C58 128 76 166 100 166 C124 166 142 128 142 84 C142 58 124 44 100 44 C76 44 58 58 58 84Z"/>
<path class="cab" d="M57 86 C59 62 76 45 100 45 C124 45 141 62 143 86 C135 68 120 60 100 60 C80 60 65 68 57 86Z"/>
<path class="fx-c" d="M56 80 C64 59 81 50 100 50 C119 50 136 59 144 80"/><path class="fx-t" d="M56 80 C64 59 81 50 100 50 C119 50 136 59 144 80"/>
<ellipse class="laco" cx="89" cy="41" rx="9" ry="5.5" transform="rotate(-18 89 41)"/><ellipse class="laco" cx="111" cy="41" rx="9" ry="5.5" transform="rotate(18 111 41)"/><circle class="laco" cx="100" cy="44" r="4"/>
<circle class="bl" cx="76" cy="130" r="7"/><circle class="bl" cx="124" cy="130" r="7"/>
<path class="tr" d="M72 93 Q81 87 90 92 M110 92 Q119 87 128 93"/>
<path class="tr f" d="M73 105 Q81 111 89 105 M111 105 Q119 111 127 105 M75 108 l-3 3 M81 110 v4 M87 108 l3 3 M113 108 l-3 3 M119 110 v4 M125 108 l3 3"/>
<path class="tr f" d="M100 104 V122 Q100 127 94 126"/>
<path class="tr" d="M88 142 Q100 151 112 142"/>
</g>
<g class="r-gesto">${G.svg}</g>
</svg><span>${G.leg}</span></button>`;
};

// ---------------------------------------------------------------- a entrevista da rotina
// Quem pergunta é o espelho do banheiro, e o rosto refletido reage a cada resposta. São oito toques, sem jargão.
// O resultado fica no básico que as sociedades de dermatologia recomendam (limpar, hidratar, proteger), ajustado por
// tipo de pele, fototipo (reação ao sol), clima e sol do dia, e sugere no máximo um ativo, sempre dos mais suaves.
// Nada do que a pessoa responde sai da página.
window.montaRotina = function (H) {
  const { D, NOS, ING, fmt, esc, ingSlug } = H, el = document.querySelector('#quiz'); if (!el) return;
  const SOM = window.SOM, T = nome => D.tipos.indexOf(nome), nT = t => NOS.filter(n => n.t === t).length;
  const TX = nome => (D.texturas || []).findIndex(t => t.nome.toLowerCase().startsWith(nome));
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TONS = ['#fbe9df', '#f3d3bd', '#e3b48f', '#c68f65', '#9c6a45', '#7a5237'], BLUSH = ['#f3a79c', '#eb9a8c', '#d98672', '#a85a45', '#6e3a2a', '#56291d'], ROM = ['I', 'II', 'III', 'IV', 'V', 'VI'];
  // perguntas: [chave, título, subtítulo, o que o espelho responde]
  const P = [
    { id: 'ft', q: 'Primeiro, deixa eu te ver direito.', d: 'Meia hora de sol forte, sem protetor. O que acontece com a sua pele?', o: [
      ['1', 'Queima sempre', 'fica vermelha, nunca bronzeia', 'Pele que queima fácil é a que mais agradece um bom protetor. Anotei.'],
      ['2', 'Queima fácil', 'bronzeia bem pouco', 'Pele que queima fácil é a que mais agradece um bom protetor. Anotei.'],
      ['3', 'Queima um pouco', 'e bronzeia aos poucos', 'Queima um pouco, bronzeia um pouco: o sol vai somando sem avisar. Anotei.'],
      ['4', 'Quase não queima', 'bronzeia com facilidade', 'Não arder não quer dizer que o sol não chega: nessa pele ele costuma deixar mancha. Anotei.'],
      ['5', 'Raramente queima', 'bronzeia sempre', 'Não arder não quer dizer que o sol não chega: nessa pele ele costuma deixar mancha. Anotei.'],
      ['6', 'Não costuma queimar', 'pele negra', 'Não arder não quer dizer que o sol não chega: nessa pele ele costuma deixar mancha. Anotei.'],
      ['ns', 'Não sei dizer', 'tudo bem, protetor vale para toda pele', 'Sem problema. Protetor vale para toda pele, então você não perde nada.']] },
    { id: 'pele', q: 'São quatro da tarde e você passa a mão no rosto.', d: 'Como ele está?', o: [
      ['oleosa', 'Brilhando', 'dá para ver o reflexo, às vezes no rosto todo', 'Brilho das quatro da tarde: clássico. Dá para resolver sem brigar com a pele.'],
      ['seca', 'Repuxando', 'parece que a pele encolheu; às vezes descama', 'Repuxar é a pele pedindo água e um pouco de óleo. A gente dá.'],
      ['mista', 'Depende do lugar', 'brilho na testa e no nariz, bochechas tranquilas', 'Testa e nariz de um jeito, bochecha de outro: é o tipo mais comum que existe.'],
      ['normal', 'Igual a de manhã', 'nem brilho, nem repuxo', 'Pele tranquila. Então o plano é não atrapalhar.'],
      ['ns', 'Nunca reparei', 'tudo bem: seguimos pelo caminho mais suave', 'Tudo bem não saber. Vou pelo caminho mais suave.']] },
    { id: 'clima', q: 'Agora abre a janela do banheiro.', d: 'Que ar entra, na maior parte do ano?', o: [
      ['umido', 'Quente e abafado', 'a pele sua, o cabelo arma', 'Calor abafado: as texturas leves vão ser suas amigas.'],
      ['qseco', 'Quente e seco', 'sol forte, lábio rachando', 'Calor seco evapora tudo depressa. Vou caprichar na hidratação.'],
      ['frio', 'Frio e seco', 'ou ar-condicionado o dia inteiro', 'Ar seco rouba água da pele sem pedir licença. Vou subir um degrau na textura.'],
      ['ameno', 'Ameno', 'nem um, nem outro', 'Clima bonzinho. Menos uma coisa para a pele resolver.']] },
    { id: 'sol', q: 'E quanto desse sol chega em você', d: 'num dia comum?', o: [
      ['pouco', 'Quase nada', 'casa, escritório, janela', 'Pouco sol, mas a luz do dia atravessa a janela. O protetor continua na lista.'],
      ['medio', 'O do caminho', 'rua, ônibus, carro', 'O sol do caminho parece pouco, mas é o de todo dia.'],
      ['muito', 'Bastante', 'trabalho ou esporte ao ar livre', 'Bastante sol: o protetor vira o passo principal, com chapéu de reforço.']] },
    { id: 'sens', q: 'Chegou um produto novo no seu rosto.', d: 'O que costuma acontecer?', o: [
      ['nao', 'Nada demais', 'a pele aceita quase tudo', 'Pele que aceita novidade. Mesmo assim, uma de cada vez.'],
      ['sim', 'Às vezes arde ou avermelha', 'ou coça, ou descama', 'Então vamos de lista curta e sem perfume. Combinado.'],
      ['novo', 'Quase nunca passei nada', 'sem problema: a gente começa devagar', 'Começar do zero é ótimo: dá para acertar desde o primeiro frasco.']] },
    { id: 'pedido', q: 'Se a sua pele pudesse me pedir uma coisa só,', d: 'qual seria?', o: [
      ['acne', 'Menos cravos e espinhas', '', 'Anotado. Com calma e sem esfregar, que espinha não gosta de pressa.'],
      ['manchas', 'Tom mais uniforme', 'menos manchas', 'Anotado. Já adianto: quem mais segura mancha é o protetor.'],
      ['linhas', 'Linhas mais suaves', '', 'Anotado. Linha conta história; dá para suavizar sem apagar.'],
      ['seca', 'Parar de repuxar', '', 'Anotado. Água, e alguma coisa que segure a água.'],
      ['nada', 'Nada em especial', 'só quero cuidar', 'Só cuidar já é um ótimo pedido.']] },
    { id: 'tempo', q: 'De manhã, quanto tempo eu ganho de você?', d: '', o: [
      ['1', 'Um minuto', 'o mínimo que funciona', 'Um minuto bem usado resolve. Prometo.'],
      ['5', 'Uns cinco', 'dá para um passo a mais', 'Cinco minutos: cabe um passo a mais.'],
      ['r', 'Gosto do ritual', 'pode ter mais etapas', 'Adoro quem fica. Então vai ter ritual.']] },
    { id: 'tem', multi: true, q: 'Por último: o que já mora aqui na prateleira?', d: 'Toque no que você tem. Nada também vale.', o: [
      ['limp', 'Limpador para o rosto', ''], ['hid', 'Hidratante', ''], ['prot', 'Protetor solar', ''], ['ativo', 'Sérum ou ácido', ''], ['banho', 'Só o sabonete do banho', '']] },
  ];
  const OLA = 'Oi! Eu sou o espelho do banheiro. Vejo você todo dia e nunca perguntei nada.';
  const R = {}; let passo = -1, gest = false, fala = OLA, travado = false, tAi = 0, ai = false;
  const ing = (slug, nome) => { const i = ingSlug.get(slug); return i == null ? `<span class="qi">${esc(nome)}</span>` : `<button type="button" class="qi" data-g="${i}">${esc(nome)}</button>`; };
  const noMapa = (attr, v, txt) => v == null || v < 0 ? '' : `<button type="button" class="qm" ${attr}="${v}">${txt}</button>`;

  // ---- desenhos: frascos da prateleira, sinais de clima, sol
  const FR = {
    limp: '<rect x="8" y="20" width="20" height="30" rx="4"/><rect x="15" y="13" width="6" height="7"/><path d="M11 9 h13 v4 h-13z M24 9 h7 v4"/>',
    tonico: '<rect x="11" y="17" width="14" height="33" rx="3"/><rect x="13.5" y="8" width="9" height="9" rx="2"/>',
    ativo: '<rect x="10" y="25" width="16" height="25" rx="4"/><rect x="13" y="19" width="10" height="6"/><rect x="14.5" y="6" width="7" height="13" rx="3.5"/>',
    hid: '<rect x="5" y="29" width="26" height="21" rx="5"/><rect x="4" y="21" width="28" height="9" rx="3"/>',
    prot: '<path d="M10 9 h16 l-2 33 h-12z"/><rect x="12" y="42" width="12" height="8" rx="2"/><circle class="solz" cx="18" cy="23" r="4"/>',
    banho: '<rect x="4" y="37" width="28" height="13" rx="6"/><circle cx="11" cy="30" r="3.2"/><circle cx="18" cy="26" r="2.2"/>',
  };
  const frasco = (k, cls) => `<svg class="fr fr-${k}${cls ? ' ' + cls : ''}" viewBox="0 0 36 52" aria-hidden="true">${FR[k]}</svg>`;
  const GL = {
    umido: '<path d="M-6 -12 q-6 9 0 12 q6 -3 0 -12Z"/><path d="M8 -4 q-6 9 0 12 q6 -3 0 -12Z"/><path d="M-3 8 q-5 8 0 10.5 q5 -2.5 0 -10.5Z"/>',
    qseco: '<path d="M-9 14 q-5 -7 0 -14 q5 -7 0 -14"/><path d="M0 14 q-5 -7 0 -14 q5 -7 0 -14"/><path d="M9 14 q-5 -7 0 -14 q5 -7 0 -14"/>',
    frio: '<path d="M0 -13 V13 M-11.3 -6.5 L11.3 6.5 M-11.3 6.5 L11.3 -6.5"/><path d="M-3 -10 l3 3 3 -3 M-3 10 l3 -3 3 3"/>',
    ameno: '<path d="M-11 8 a6.5 6.5 0 0 1 1 -12.5 a8.5 8.5 0 0 1 16 -1 a6.8 6.8 0 0 1 2 13.5Z"/>',
  };
  const SOL = `<g class="raios">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M0 -13 V-19" transform="rotate(${a})"/>`).join('')}</g><circle r="9"/>`;
  const brilho = (x, y, s) => `<path d="M${x} ${y - s} l${s * .28} ${s * .72} ${s * .72} ${s * .28} ${-s * .72} ${s * .28} ${-s * .28} ${s * .72} ${-s * .28} ${-s * .72} ${-s * .72} ${-s * .28} ${s * .72} ${-s * .28}Z"/>`;
  const icone = (p, k) => p.id === 'ft' ? (k === 'ns' ? '<i class="q-ic tom ns">?</i>' : `<i class="q-ic tom" style="background:${TONS[k - 1]}"></i>`)
    : p.id === 'clima' ? `<svg class="q-ic gl gl-${k}" viewBox="-17 -17 34 37" aria-hidden="true">${GL[k]}</svg>`
    : p.id === 'sol' ? `<svg class="q-ic gl-sol s-${k}" viewBox="-21 -21 42 42" aria-hidden="true"><g>${SOL}</g></svg>`
    : p.id === 'tem' ? frasco(k) : '';

  // ---- o rosto no espelho: a base é a do desenho da rotina, de olhos abertos, com uma camada por resposta
  const espelho = `<svg class="rosto" viewBox="-30 0 260 212" aria-hidden="true">
<g transform="translate(2 60)"><g class="e-x x-sol gl-sol">${SOL}</g></g>
${Object.keys(GL).map(k => `<g transform="translate(199 58)"><g class="e-x x-c-${k} gl gl-${k}">${GL[k]}</g></g>`).join('')}
<g class="r-base">
<path class="cab" d="M46 106 C38 52 70 20 100 20 C130 20 162 52 154 106 L154 152 C154 172 148 188 141 198 L128 160 H72 L59 198 C52 188 46 172 46 152Z"/>
<path class="pele" d="M84 148 V178 C84 187 68 190 50 197 V212 H150 V197 C132 190 116 187 116 178 V148Z"/>
<path class="pele" d="M58 96 C49 93 49 111 58 113"/><path class="pele" d="M142 96 C151 93 151 111 142 113"/>
<path class="pele" d="M58 84 C58 128 76 166 100 166 C124 166 142 128 142 84 C142 58 124 44 100 44 C76 44 58 58 58 84Z"/>
<g class="e-x x-m"><ellipse cx="75" cy="128" rx="9" ry="6"/><ellipse cx="127" cy="121" rx="7" ry="5"/><ellipse cx="108" cy="72" rx="6" ry="3.5"/></g>
<path class="cab" d="M57 86 C59 62 76 45 100 45 C124 45 141 62 143 86 C135 68 120 60 100 60 C80 60 65 68 57 86Z"/>
<path class="fx-c" d="M56 80 C64 59 81 50 100 50 C119 50 136 59 144 80"/><path class="fx-t" d="M56 80 C64 59 81 50 100 50 C119 50 136 59 144 80"/>
<ellipse class="laco" cx="89" cy="41" rx="9" ry="5.5" transform="rotate(-18 89 41)"/><ellipse class="laco" cx="111" cy="41" rx="9" ry="5.5" transform="rotate(18 111 41)"/><circle class="laco" cx="100" cy="44" r="4"/>
<circle class="bl" cx="76" cy="130" r="7"/><circle class="bl" cx="124" cy="130" r="7"/>
<g class="e-x x-a"><circle cx="76" cy="130" r="11"/><circle cx="124" cy="130" r="11"/><path d="M66 117 l3 -3 3 3 3 -3 3 3 M122 117 l3 -3 3 3 3 -3 3 3"/></g>
<path class="tr" d="M72 93 Q81 87 90 92 M110 92 Q119 87 128 93"/>
<g class="olho-a"><ellipse cx="81" cy="105" rx="3.6" ry="4.4"/><ellipse cx="119" cy="105" rx="3.6" ry="4.4"/><circle class="br" cx="82.3" cy="103.3" r="1.2"/><circle class="br" cx="120.3" cy="103.3" r="1.2"/></g>
<path class="tr olho-f" d="M73 107 Q81 99 89 107 M111 107 Q119 99 127 107"/>
<path class="tr f" d="M100 104 V122 Q100 127 94 126"/>
<path class="tr boca-s" d="M88 142 Q100 151 112 142"/><path class="tr boca-r" d="M89 146 Q94 142 100 146 Q106 150 111 146"/><path class="tr boca-f" d="M86 140 Q100 157 114 140"/>
</g>
<g class="e-fx">
<g class="e-x x-t">${brilho(100, 72, 6)}${brilho(107, 115, 4.5)}${brilho(100, 158, 4)}</g>
<g class="e-x x-b">${brilho(70, 118, 5)}${brilho(131, 116, 5)}</g>
<g class="e-x x-r"><path d="M65 119 l5 4 -5 4 M135 119 l-5 4 5 4 M90 70 l5 -2 M106 69 l5 2 M96 76 l4 -1"/></g>
<text class="e-x x-q" x="-8" y="150">?</text>
<g class="e-x x-n"><path d="M100 21 V7"/><path d="M100 10 q-9 -7 -13 2 q8 5 13 -2Z"/><path d="M100 10 q9 -7 13 2 q-8 5 -13 -2Z"/></g>
<g class="e-x x-ac"><circle cx="72" cy="137" r="2.6"/><circle cx="128" cy="120" r="2.3"/><circle cx="93" cy="69" r="2.3"/><circle cx="121" cy="140" r="2"/></g>
<g class="e-x x-l"><path d="M86 68 q14 -4 28 0 M90 74 q10 -3 20 0 M66 100 l-5 -2 M66 104 l-6 1 M134 100 l5 -2 M134 104 l6 1"/></g>
<g transform="translate(174 152)"><path class="e-x x-h" d="M0 5 C-11 -4 -5 -12 0 -5 C5 -12 11 -4 0 5Z"/></g>
</g></svg>`;

  el.innerHTML = `<div class="q-cena" id="qCena"><div class="esp" id="qEsp"><div class="esp-vidro">${espelho}</div><div class="esp-prat">${['limp', 'ativo', 'hid', 'prot', 'banho'].map(k => frasco(k)).join('')}</div></div>
<p class="esp-fala" id="qFala" aria-live="polite"></p><div class="q-corpo" id="qCorpo"></div></div>`;
  const cena = el.querySelector('#qCena'), esp = el.querySelector('#qEsp'), falaEl = el.querySelector('#qFala'), corpo = el.querySelector('#qCorpo');

  // veste o reflexo com as respostas dadas (e, de passagem, com a opção sob o cursor)
  function veste(extra) {
    const r = Object.assign({}, R, extra || {}), ft = +r.ft || 0, c = ['esp'];
    if (r.pele) c.push('p-' + r.pele); if (r.clima) c.push('c-' + r.clima); if (r.sol) c.push('sol-' + r.sol); if (r.sens) c.push('s-' + r.sens); if (r.pedido) c.push('d-' + r.pedido);
    for (const k of r.tem || []) c.push('t-' + k);
    if (passo >= P.length) c.push('feliz'); else if (ai) c.push('ai');
    esp.className = c.join(' ');
    if (ft) { esp.style.setProperty('--tom', TONS[ft - 1]); esp.style.setProperty('--bl', BLUSH[ft - 1]); } else { esp.style.removeProperty('--tom'); esp.style.removeProperty('--bl'); }
  }
  function diz(t) { fala = t; falaEl.innerHTML = t; falaEl.classList.remove('pop'); void falaEl.offsetWidth; falaEl.classList.add('pop'); }

  function rotina() {
    const pele = R.pele === 'ns' ? 'normal' : R.pele, sens = R.sens === 'sim', cuid = R.sens !== 'nao', oleo = pele === 'oleosa' || pele === 'mista', tem = new Set(R.tem || []);
    const ft = +R.ft || 0, claro = ft === 1 || ft === 2, escuro = ft >= 4, umido = R.clima === 'umido', arSeco = R.clima === 'frio' || R.clima === 'qseco';
    const porque = { oleosa: 'sua pele brilha à tarde', seca: 'sua pele repuxa', mista: 'sua pele brilha só em parte do rosto', normal: R.pele === 'ns' ? 'você ainda não sabe como a pele reage' : 'sua pele fica estável ao longo do dia' }[pele];
    const S = [];
    // 1. limpar
    S.push({ k: 'limp', n: 'Limpar', q: 'noite, sempre · manhã, só água se preferir', ja: tem.has('limp'),
      f: oleo ? (sens ? 'Gel de limpeza suave, de pouca espuma' : 'Gel de limpeza') : pele === 'seca' ? 'Limpador cremoso ou leite de limpeza' : sens ? 'Limpador cremoso, de pouca espuma' : 'Limpador suave, em gel ou creme',
      p: (oleo ? `Porque ${porque}: o gel tira o excesso de oleosidade sem ressecar.${sens ? ' Como sua pele reclama fácil, quanto menos espuma, melhor.' : ''}` : `Porque ${sens ? 'sua pele reclama fácil' : porque}: quanto menos espuma, menos a pele repuxa depois.`)
        + (umido ? ' No calor abafado, vale lavar de novo depois de suar muito. Mais do que isso irrita.' : arSeco ? ' Com o ar seco, água morna, nunca quente.' : ''),
      r: sens ? 'No rótulo, prefira sem fragrância.' : '', m: noMapa('data-mapa-t', T('Limpeza'), `Ver os ${fmt(nT(T('Limpeza')))} limpadores no mapa`) });
    // 2. passo opcional de quem gosta de ritual
    if (R.tempo === 'r') S.push({ k: 'tonico', n: 'Tônico ou essência', op: true, q: 'manhã e noite', f: 'Tônico hidratante, sem álcool', p: 'É um passo de conforto, não de obrigação: uma camada líquida de hidratação antes do resto.',
      r: `No rótulo, procure ${ing('glycerin', 'glicerina')} ou ${ing('sodium-hyaluronate', 'ácido hialurônico')} perto do topo da lista.`, m: noMapa('data-mapa-tx', TX('tônico'), 'Ver os tônicos no mapa') });
    // 3. um ativo, no máximo
    const A = { acne: cuid || gest ? ['niacinamide', 'niacinamida', 'manhã ou noite', 'ajuda a controlar a oleosidade e é dos ativos mais bem tolerados'] : ['salicylic-acid', 'ácido salicílico (até 2%)', 'noite', 'desobstrui os poros; comece em noites alternadas'],
      manchas: cuid ? ['niacinamide', 'niacinamida', 'manhã ou noite', 'ajuda a uniformizar o tom e é dos ativos mais bem tolerados'] : ['ascorbic-acid', 'vitamina C', 'manhã, antes do protetor', 'antioxidante que ajuda a uniformizar o tom'],
      linhas: cuid ? ['niacinamide', 'niacinamida', 'manhã ou noite', 'melhora a textura e é dos ativos mais bem tolerados'] : ['ascorbic-acid', 'vitamina C', 'manhã, antes do protetor', 'antioxidante; ajuda na firmeza e no tom'],
      seca: ['sodium-hyaluronate', 'ácido hialurônico', 'manhã e noite, com a pele ainda úmida', 'segura água na pele, sem irritar'] }[R.pedido];
    if (A && R.tempo !== '1') S.push({ k: 'ativo', n: 'Tratar', op: true, q: A[2], ja: false, f: 'Sérum com ' + A[1].replace(/ \(.*/, ''), p: `Porque você pediu ${{ acne: 'menos cravos e espinhas', manchas: 'tom mais uniforme', linhas: 'linhas mais suaves', seca: 'que a pele pare de repuxar' }[R.pedido]}: ${A[3]}.`,
      r: `No rótulo, procure ${ing(A[0], A[1])}.${R.pedido === 'manchas' ? ' Para manchas, o passo que mais pesa é o protetor.' : ''}${escuro && (R.pedido === 'acne' || R.pedido === 'manchas') ? ' Na sua pele, espinha espremida ou pele irritada costuma virar mancha: mãos longe, e nada de esfregar.' : ''}${R.pedido === 'linhas' && !gest ? ' O retinol é o ativo mais estudado para linhas, mas pede começo lento: é conversa para ter com dermatologista.' : ''}`,
      m: noMapa('data-mapa-g', ingSlug.get(A[0]), 'Ver no mapa quem leva esse ativo') });
    // 4. hidratar: a pele escolhe o degrau da textura, o clima sobe ou desce um
    const NIV = [['Gel ou gel-creme bem leve', 'gel'], ['Gel-creme ou loção leve', 'gel-creme'], ['Loção ou creme leve', 'loção'], ['Creme', 'creme']];
    const base = { oleosa: 0, mista: 1, normal: 2, seca: 3 }[pele], niv = Math.max(0, Math.min(3, base + (umido ? -1 : arSeco ? 1 : 0))), hx = NIV[niv];
    const doClima = umido ? (niv < base ? ' No calor abafado a pele perde menos água, então dá para descer um degrau na textura.' : ' No calor abafado, fique na textura mais leve que encontrar.')
      : arSeco ? (niv > base ? (R.clima === 'frio' ? ' Frio e ar-condicionado secam o ar, e o ar seco puxa água da pele: por isso um degrau acima na textura.' : ' No calor seco a água da pele evapora depressa: por isso um degrau acima na textura.') : ' Com o ar seco, passe com a pele ainda úmida, logo depois de lavar.') : '';
    S.push({ k: 'hid', n: 'Hidratar', q: 'manhã e noite', ja: tem.has('hid'), f: hx[0], p: (pele === 'oleosa' ? 'Pele oleosa também precisa de hidratante: o que muda é a textura, mais água e menos óleo.' : pele === 'seca' ? 'Porque sua pele repuxa: quanto mais encorpada a textura, mais tempo ela segura a água.' : `Porque ${porque}: uma textura do meio do caminho resolve.`) + doClima,
      r: `No rótulo, ${pele === 'seca' || sens || arSeco ? `procure ${ing('ceramide-np', 'ceramidas')} ou ${ing('glycerin', 'glicerina')}` : `procure ${ing('glycerin', 'glicerina')}`}${sens ? ', e prefira lista curta, sem fragrância' : ''}.`, m: noMapa('data-mapa-tx', TX(hx[1]), 'Ver essa textura no mapa') });
    // 5. proteger: vale para toda pele; o fototipo e o sol do dia mudam o reforço
    const doFt = claro ? `Na escala que os dermatologistas usam (fototipos, de I a VI), você fica perto do ${ROM[ft - 1]}: é a pele que queima mais fácil e a que mais ganha com protetor alto, sombra e chapéu.`
      : ft === 3 ? 'Na escala que os dermatologistas usam (fototipos, de I a VI), você fica perto do III: queima um pouco, bronzeia um pouco. O bronzeado já é a pele se defendendo do sol.'
      : escuro ? `Na escala que os dermatologistas usam (fototipos, de I a VI), você fica perto do ${ROM[ft - 1]}. Pele que quase não queima também precisa de protetor: o sol pode não arder, mas mancha. O protetor com cor ainda barra a luz visível, que pesa nas manchas das peles mais escuras, e não deixa o rosto esbranquiçado.` : '';
    const doSol = R.sol === 'muito' ? 'Com muito sol no dia, é o passo que mais conta: reaplique a cada duas horas e some chapéu e roupa.' : R.sol === 'pouco' ? 'Mesmo com pouco sol, a luz do dia atravessa a janela, e é o protetor que segura manchas e linhas. Se for ficar ao ar livre, reaplique a cada duas horas.' : 'O sol do caminho soma ao longo dos anos. É o passo que mais protege contra manchas e linhas. Ao ar livre, reaplique a cada duas horas.';
    S.push({ k: 'prot', n: 'Proteger', q: 'toda manhã, por último', ja: tem.has('prot'),
      f: 'Protetor solar FPS 30 no mínimo' + (claro || R.sol === 'muito' ? ', de preferência 50 ou mais' : '') + (oleo || umido ? ', fluido ou em gel' : pele === 'seca' ? ', em creme' : '') + (escuro ? ', com cor se puder' : ''),
      p: (doFt ? doFt + ' ' : '') + doSol,
      r: 'No rótulo, procure “amplo espectro” ou proteção UVA e UVB.' + (escuro ? ` No protetor com cor, quem barra a luz visível são os ${ing('iron-oxides', 'óxidos de ferro')}, que aparecem na lista como CI 77491, CI 77492 ou CI 77499.` : '') + (umido || R.sol === 'muito' ? ' Se você sua muito, prefira um resistente à água.' : ''),
      m: noMapa('data-mapa-t', T('Protetor solar'), `Ver os ${fmt(nT(T('Protetor solar')))} protetores no mapa`) });
    // a lista de cada passo, em Rankings. Pele que reclama, quem nunca usou nada, gravidez e amamentação caem na lista sem perfume nem irritante comum.
    // O protetor não tem nota (a lista não diz quanto ele protege), então só leva ao mapa.
    const cau = cuid || gest, OB = { acne: 'acne', manchas: 'manchas', linhas: 'antissinais', seca: 'hidratar' }[R.pedido];
    const L = { limp: [cau ? 'semaviso' : 'limpeza', 'Limpeza', 'limpadores'], tonico: [cau ? 'semaviso' : 'hidratar', 'Tônico e água', 'tônicos'], ativo: [cau ? 'semaviso' : OB, 'Sérum', 'séruns'], hid: [cau ? 'semaviso' : 'hidratar', 'Hidratante', 'hidratantes'] };
    S.forEach(s => { const l = L[s.k]; s.m = `<div class="qbs">${l ? `<button type="button" class="qm pri" data-lista="${l[0]}|${l[1]}|${cau ? 'cuidado' : 'nota'}">Ver ${l[2]} em lista</button>` : ''}${s.m || ''}</div>`; });
    return { S, A, cuid, claro, tem, semAtivo: A && R.tempo === '1' };
  }

  function pinta() {
    cena.classList.toggle('res', passo >= P.length); veste(); falaEl.innerHTML = fala;
    if (passo < 0) { corpo.innerHTML = `<h3 class="q-q">Posso fazer oito perguntinhas? <span>É só tocar. Nenhuma tem resposta errada.</span></h3><p class="q-capa-p">No fim eu monto uma rotina básica, com as famílias de produto que combinam com você, e mostro onde encontrar cada uma.</p><label class="q-gest q-gest0"><input type="checkbox" data-q="gest"${gest ? ' checked' : ''}> Estou grávida, tentando engravidar ou amamentando</label><button type="button" class="q-ir" data-q="comeca">Pode perguntar</button><p class="q-nota">Nada do que você responder sai desta página.</p>`; return; }
    if (passo < P.length) { const p = P[passo], sel = new Set(p.multi ? (R[p.id] || []) : R[p.id] ? [R[p.id]] : []);
      corpo.innerHTML = `<div class="q-top"><div class="q-prog" role="img" aria-label="Pergunta ${passo + 1} de ${P.length}">${P.map((_, j) => `<i class="${j < passo ? 'ok' : j === passo ? 'on' : ''}"></i>`).join('')}</div>${passo ? '<button type="button" class="q-volta" data-q="volta">← voltar</button>' : ''}</div>
<h3 class="q-q">${p.q}${p.d ? ` <span>${p.d}</span>` : ''}</h3><div class="q-ops q-${p.id}${p.multi ? ' multi' : ''}">${p.o.map(([k, t, s]) => `<button type="button" class="q-op${sel.has(k) ? ' on' : ''}" data-q="op" data-k="${k}"${p.multi ? ` aria-pressed="${sel.has(k)}"` : ''}>${icone(p, k)}<span class="q-tx"><b>${t}</b>${s ? `<span>${s}</span>` : ''}</span></button>`).join('')}</div>${p.multi ? '<button type="button" class="q-ir" data-q="fim">Monta a minha rotina</button>' : ''}`; return; }
    const { S, A, cuid, claro, tem, semAtivo } = rotina();
    const ouvi = P.filter(p => !p.multi && R[p.id]).map(p => p.o.find(o => o[0] === R[p.id])[1]);
    corpo.innerHTML = `<div class="q-res"><div class="q-top"><span class="micro">Sua rotina, do primeiro ao último passo</span><button type="button" class="q-volta" data-q="refaz">↻ refazer</button></div>
<p class="q-eu"><span>O que eu ouvi</span>${ouvi.map(t => `<i>${esc(t)}</i>`).join('')}</p>
<div class="q-prat" role="img" aria-label="Sua prateleira: ${S.map(s => s.n + (s.ja ? ', você já tem' : s.op ? ', opcional' : ', falta')).join('; ')}">${S.map(s => `<div class="q-pf${s.ja ? ' tem' : ''}">${frasco(s.k, s.ja ? '' : 'falta')}<b>${s.n.replace(/ ou .*/, '')}</b><span>${s.ja ? 'você já tem' : s.op ? 'opcional' : 'falta'}</span></div>`).join('')}</div>
<ol class="q-passos">${S.map(s => `<li class="${s.op ? 'op' : ''}"><div class="q-cab"><b>${s.n}</b><span>${s.q}</span>${s.op ? '<em>opcional</em>' : s.ja ? '<em class="ja">você já tem</em>' : ''}</div><p class="q-f">${s.f}</p><p>${s.p}</p>${s.r ? `<p class="q-r">${s.r}</p>` : ''}${s.m || ''}</li>`).join('')}</ol>
${semAtivo ? `<p class="q-dica">Com um minuto por dia, fique nos três passos. Quando quiser dar o próximo, o ativo que combina com o seu pedido é ${esc(A[1])}.</p>` : ''}
<div class="q-cuid"><h4>Antes de comprar qualquer coisa</h4><ul>
<li><strong>Um produto novo por vez.</strong> Espere uns quinze dias antes do próximo: se algo irritar, você sabe quem foi.</li>
${cuid ? '<li><strong>Teste antes.</strong> Passe um pouco atrás da orelha ou no antebraço por alguns dias antes de levar ao rosto.</li>' : ''}
${claro ? '<li><strong>De olho nas pintas.</strong> Pele que queima fácil pede uma olhada de vez em quando: pinta que muda de cor, de forma ou de tamanho é assunto para dermatologista.</li>' : ''}
<li><strong>Procure dermatologista</strong> se as espinhas inflamam e não cedem, se uma mancha muda de cor ou de forma, ou se a pele coça e descama sem parar.</li>
<li><label class="q-gest"><input type="checkbox" data-q="gest"${gest ? ' checked' : ''}> Estou grávida, tentando engravidar ou amamentando</label>${gest ? '<span class="q-gestx">Nessa fase, retinol e outros retinoides ficam de fora, e ácido salicílico só com aval do obstetra ou do dermatologista. Limpar, hidratar e proteger seguem valendo. Confirme qualquer ativo com quem acompanha você.</span>' : ''}</li></ul></div>
<p class="q-nota">Isto não é consulta nem diagnóstico. É a rotina básica que sociedades de dermatologia recomendam (limpar, hidratar, proteger), ajustada ao que você contou. O fototipo aqui é só a sua resposta sobre o sol; quem classifica de verdade é o dermatologista. Não indicamos produto nem marca: os botões abrem a lista pelas notas da fórmula, ou o mapa, e a escolha é sua. Fontes: <a href="https://www.sbd.org.br/sociedade-brasileira-de-dermatologia-ressalta-os-cuidados-essenciais-com-a-pele-para-a-populacao-feminina/" target="_blank" rel="noopener">SBD, cuidados essenciais</a>, <a href="https://www.sbd.org.br/classificacao-dos-fototipos-de-pele/" target="_blank" rel="noopener">SBD, fototipos</a>, <a href="https://www.sbd.org.br/maneiras-de-proteger-a-pele-no-verao/" target="_blank" rel="noopener">SBD, fotoproteção</a>, <a href="https://www.aad.org/public/everyday-care/skin-care-basics/care/skin-care-tips-dermatologists-use" target="_blank" rel="noopener">AAD, rotina</a>, <a href="https://www.aad.org/public/everyday-care/skin-care-secrets/routine/fade-dark-spots" target="_blank" rel="noopener">AAD, manchas em peles mais escuras</a>, <a href="https://www.aad.org/public/everyday-care/skin-care-basics/dry/dermatologists-tips-relieve-dry-skin" target="_blank" rel="noopener">AAD, pele seca</a>, <a href="https://www.aad.org/public/everyday-care/skin-care-basics/dry/oily-skin" target="_blank" rel="noopener">AAD, pele oleosa</a>, <a href="https://www.aad.org/public/everyday-care/skin-care-secrets/routine/pregnancy-skin-care" target="_blank" rel="noopener">AAD, gravidez</a>.</p></div>`;
  }
  function fecha() {
    const { S } = rotina(), tem = new Set(R.tem || []), falta = S.filter(s => !s.op && !s.ja).map(s => s.n.toLowerCase());
    fala = 'Pronto! ' + (!tem.size || (tem.has('banho') && tem.size === 1) ? 'Você está começando do zero, que é o melhor jeito de começar: três frascos resolvem.' : falta.length ? `Você já tem parte do caminho. Falta ${falta.join(' e ')}.` : 'Você já tem o essencial. Olha como ele se encaixa.');
  }
  const somDe = (p, k) => p.id === 'clima' ? ({ umido: 'gotas', frio: 'spray' }[k] || 'gota') : p.id === 'ft' ? 'toque' : 'gota';
  el.addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (!b || b.tagName === 'INPUT' || travado) return; const a = b.dataset.q; let rola = true;
    if (a === 'comeca') { passo = 0; fala = 'Combinado. Lá vai a primeira.'; SOM.toca('vidro'); }
    else if (a === 'volta') { passo = Math.max(0, passo - 1); fala = 'Sem problema, a gente volta.'; SOM.toca('toque'); }
    else if (a === 'refaz') { for (const k in R) delete R[k]; gest = false; passo = 0; fala = 'De novo? Adoro. Lá vai a primeira.'; SOM.toca('vidro'); }
    else if (a === 'fim') { if (!R.tem) R.tem = []; passo = P.length; fecha(); SOM.toca('pronto'); }
    else if (a === 'op') { const p = P[passo], k = b.dataset.k;
      if (p.multi) { const s = new Set(R[p.id] || []); s.has(k) ? s.delete(k) : s.add(k); if (k === 'banho' && s.has('banho')) { s.clear(); s.add('banho'); } else s.delete('banho'); R[p.id] = [...s]; SOM.toca(s.has(k) ? 'vidro' : 'toque'); rola = false; }
      else { R[p.id] = k; SOM.toca(somDe(p, k)); const o = p.o.find(x => x[0] === k);
        ai = (p.id === 'pele' && k === 'seca') || (p.id === 'sens' && k === 'sim'); clearTimeout(tAi); if (ai) tAi = setTimeout(() => { ai = false; veste(); }, 1700);
        corpo.querySelectorAll('.q-op').forEach(x => x.classList.toggle('on', x === b)); veste(); diz(o[3]); travado = true;
        setTimeout(() => { travado = false; passo++; pinta(); }, reduz ? 0 : 750); return; } }
    pinta(); const r = el.getBoundingClientRect(); if (rola && r.top < 70) scrollTo({ top: scrollY + r.top - 84, behavior: reduz ? 'auto' : 'smooth' }); });
  // com mouse ou teclado, o reflexo experimenta a opção antes do toque
  const previa = e => { const b = e.target.closest && e.target.closest('.q-op'); if (!b || travado || passo < 0 || passo >= P.length || P[passo].multi) return; if (e.type === 'pointerover' && e.pointerType !== 'mouse') return; veste({ [P[passo].id]: b.dataset.k }); };
  const desfaz = e => { if (travado || !(e.target.closest && e.target.closest('.q-op'))) return; if (e.type === 'pointerout' && e.pointerType !== 'mouse') return; veste(); };
  el.addEventListener('pointerover', previa); el.addEventListener('focusin', previa); el.addEventListener('pointerout', desfaz); el.addEventListener('focusout', desfaz);
  el.addEventListener('change', e => { if (e.target.dataset.q === 'gest') { gest = e.target.checked; SOM.toca('toque'); pinta(); } });
  pinta();
};
