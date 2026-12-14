// Gera labs/avaliacao/index.html (página do professor) com a identidade do portal
const fs = require('fs');
const R = 'c:/Users/abner/Downloads/redes-computadores/';
const topo = fs.readFileSync(__dirname + '/pagina-avaliacao-topo.html', 'utf8')
    .split('href="../index.html#packet-tracer"').join('href="../../index.html#packet-tracer"')
    .split('href="../index.html"').join('href="../../index.html"');
const V = '2026.12.13b';

// laboratórios: só os que têm "corrige" ficam ativos no painel
const LABS = [
    { id: '01', curto: 'Rede local', nome: 'Criação de Rede Física Local', par: 'azul' },
    { id: '02', curto: 'WAN + DNS', nome: 'Rede WAN com Servidor DNS e Web', par: 'verde' },
    { id: '03', curto: 'Sem fio', nome: 'Configurar Roteador Sem Fio e Clientes', par: 'laranja' },
    { id: '04', curto: 'Servidor web', nome: 'Conectar-se a um Servidor Web', par: 'marrom' },
    { id: '05', curto: 'DHCP', nome: 'DHCP em um Roteador Wireless', par: 'fibra' },
    { id: '06', curto: 'Rádio Marajó', nome: 'Rádio Comunitária Marajó no ar', par: 'marrom', ativo: true,
        texto: 'Estúdio, sala do servidor e Wi-Fi da rádio. Cada arquivo traz gravados o nome, a matrícula e os endereços do aluno ou da dupla.',
        spec: [['Itens corrigidos', '23 por arquivo'], ['Assinatura', '7 conferências'], ['Entrega', 'individual ou dupla']] }
];
const ativo = LABS.filter((l) => l.ativo).pop();
const portas = LABS.map((l) => `<button class="porta${l.ativo ? '' : ' porta-off'}" type="button" role="radio" data-lab="${l.id}" data-par="${l.par}" aria-checked="${l === ativo}" aria-selected="${l === ativo}"${l.ativo ? '' : ' aria-disabled="true"'}${l === ativo ? '' : ' tabindex="-1"'}>`
    + `<span class="porta-buraco" aria-hidden="true"><span class="porta-led"></span></span><span class="porta-num">${l.id}</span>`
    + `<span class="porta-nome" aria-hidden="true">${l.curto}</span>${l.ativo ? '' : '<span class="porta-breve-tag" aria-hidden="true">em breve</span>'}`
    + `<span class="sr-only">Laboratório ${l.id}: ${l.nome}${l.ativo ? '' : ' (ainda sem correção automática)'}</span></button>`).join('\n                    ');
const fichas = LABS.filter((l) => l.ativo).map((l) => `<div class="ficha-lab aval-ficha" id="ficha-${l.id}" data-par="${l.par}"${l === ativo ? '' : ' hidden'}>
                    <p class="ficha-cabeca"><span>LAB ${l.id}</span><span>correção automática</span></p>
                    <h3>${l.nome}</h3>
                    <p class="ficha-texto">${l.texto}</p>
                    <dl class="ficha-spec">${l.spec.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
                </div>`).join('\n');

const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="robots" content="noindex, nofollow">
    <title>Avaliação dos laboratórios · Redes de Computadores</title>
    <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%231b2230'/%3E%3Cpath d='M8 11h16v11h-4v3h-8v-3H8z' fill='none' stroke='%237fd39c' stroke-width='2'/%3E%3C/svg%3E">
    <script>
        (function () {
            var h = document.documentElement;
            function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
            var tema = ler('rc:tema');
            h.dataset.tema = (tema ? tema === 'escuro' : true) ? 'escuro' : 'claro';
            h.dataset.calmo = ler('rc:calmo') || 'nao';
            h.dataset.texto = ler('rc:texto') || 'normal';
            h.classList.add('js'); h.dataset.visitado = '';
        })();
    </script>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400&family=IBM+Plex+Mono:wght@400;500&family=Lexend:wght@500;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="../../style.css?v=2026.12.02g">
    <style>
        .aval { width: min(var(--largura), calc(100% - 40px)); margin: 0 auto; padding: 34px 0 90px; }
        .aval h1 { margin: 6px 0 8px; }
        .aval-passo { display: flex; align-items: baseline; gap: 12px; margin: 34px 0 14px; }
        .aval-passo b { font: 500 .8rem var(--fonte-mono); color: var(--fundo); background: var(--fibra); border-radius: 999px; padding: 2px 10px; }
        .aval-passo h2 { font-size: 1.25rem; margin: 0; }
        /* portas sem correção: tampa cinza, sem plugue */
        .porta-off { cursor: not-allowed; opacity: .55; }
        .porta-off:hover { border-color: transparent; }
        .porta-off .porta-buraco { background: repeating-linear-gradient(135deg, #1b2335 0 5px, #121a2b 5px 10px); }
        .porta-breve-tag { font: 500 .62rem var(--fonte-mono); letter-spacing: .08em; text-transform: uppercase; color: #8e9ab4; }
        .aval-ficha { margin-top: 16px; }
        /* bandeja de entrega */
        .aval-bandeja { position: relative; display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 18px 24px; padding: 26px 28px; border-radius: var(--raio);
            border: 2px dashed var(--linha-forte); background: var(--cartao); cursor: pointer; transition: border-color .25s, background .25s, transform .25s var(--easing); }
        .aval-bandeja:hover, .aval-bandeja.sobre { border-color: var(--par-fio, var(--fibra)); background: color-mix(in srgb, var(--par-fio, var(--fibra)) 7%, var(--cartao)); }
        .aval-bandeja.sobre { transform: scale(1.01); }
        .aval-bandeja input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
        .aval-bandeja svg { width: 64px; height: 64px; }
        .aval-bandeja b { display: block; font: 600 1.15rem var(--fonte-titulo); }
        .aval-bandeja small { color: var(--tinta-suave); }
        .aval-bandeja .botao { pointer-events: none; }
        .aval-privado { display: flex; gap: 8px; align-items: center; margin-top: 10px; font-size: .9rem; color: var(--tinta-suave); }
        /* resumo da turma */
        .aval-resumo { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-top: 8px; }
        .aval-resumo div { padding: 14px 16px; border-radius: 12px; background: var(--cartao); border: 1px solid var(--linha); }
        .aval-resumo dt { font: 500 .74rem var(--fonte-mono); color: var(--tinta-suave); text-transform: uppercase; letter-spacing: .06em; }
        .aval-resumo dd { margin: 4px 0 0; font: 700 1.7rem var(--fonte-titulo); }
        .aval-resumo .alerta dd { color: #c2410c; } [data-tema="escuro"] .aval-resumo .alerta dd { color: #f0a067; }
        .aval-dica { margin: 12px 0 0; font-size: .92rem; color: var(--tinta-suave); }
        .aval-acoes .aval-dica { margin: 0; }
        .aval-acoes { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-top: 14px; flex-wrap: wrap; }
        .aval-dup { margin-top: 14px; padding: 12px 16px; border-radius: 12px; border-left: 4px solid #c2410c; background: color-mix(in srgb, #f2a7a0 16%, transparent); }
        /* resultado de cada arquivo */
        .aval-lista { display: grid; gap: 12px; margin-top: 16px; }
        .aval-item { border: 1px solid var(--linha); border-radius: 14px; background: var(--cartao); overflow: hidden; }
        .aval-item summary { list-style: none; display: grid; grid-template-columns: 1fr auto auto; align-items: center; gap: 8px 18px; padding: 14px 18px; cursor: pointer; }
        .aval-item summary::-webkit-details-marker { display: none; }
        .aval-quem b { display: block; font: 600 1.05rem var(--fonte-titulo); }
        .aval-quem small { font: 400 .8rem var(--fonte-mono); color: var(--tinta-suave); overflow-wrap: anywhere; }
        .aval-selo { font: 500 .75rem var(--fonte-mono); padding: 3px 10px; border-radius: 999px; white-space: nowrap; }
        .aval-selo.ok { background: color-mix(in srgb, #7fd39c 28%, transparent); }
        .aval-selo.ruim { background: color-mix(in srgb, #f2a7a0 40%, transparent); }
        .aval-nota { display: grid; justify-items: end; gap: 4px; min-width: 92px; }
        .aval-nota b { font: 700 1.4rem var(--fonte-titulo); }
        .aval-barra { width: 92px; height: 6px; border-radius: 3px; background: var(--linha); overflow: hidden; }
        .aval-barra i { display: block; height: 100%; background: linear-gradient(90deg, var(--par-fio, var(--fibra)), var(--ok, #2f9e55)); }
        .aval-corpo { padding: 0 18px 16px; border-top: 1px solid var(--linha); }
        .aval-conf { display: flex; flex-wrap: wrap; gap: 6px; padding: 12px 0 4px; margin: 0; list-style: none; }
        .aval-conf li { font-size: .82rem; padding: 3px 10px; border-radius: 999px; border: 1px solid var(--linha); }
        .aval-conf li.nao { border-color: #c2410c; color: #c2410c; } [data-tema="escuro"] .aval-conf li.nao { color: #f0a067; border-color: #f0a067; }
        .aval table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: .93rem; }
        .aval th, .aval td { text-align: left; padding: 7px 10px; border-bottom: 1px solid var(--linha); vertical-align: top; }
        .aval th { font: 500 .76rem var(--fonte-mono); color: var(--tinta-suave); }
        .aval td.ok::before { content: '✓ '; color: #2f8a53; font-weight: 700; }
        .aval td.nao::before { content: '✗ '; color: #c23b30; font-weight: 700; }
        [data-tema="escuro"] .aval td.ok::before { color: #7fd39c; } [data-tema="escuro"] .aval td.nao::before { color: #f2a7a0; }
        .aval-item.invalido summary { grid-template-columns: 1fr auto; }
        @media (max-width: 760px) {
            .aval-bandeja { grid-template-columns: 1fr; text-align: center; justify-items: center; }
            .aval-resumo { grid-template-columns: repeat(2, minmax(0, 1fr)); }
            .aval-item summary { grid-template-columns: 1fr auto; } .aval-item summary .aval-selo { grid-column: 1; justify-self: start; }
            .aval table, .aval thead, .aval tbody, .aval tr, .aval td { display: block; } .aval thead { display: none; } .aval td { border: 0; padding: 2px 0; } .aval tr { border-bottom: 1px solid var(--linha); padding: 8px 0; }
        }
    </style>
</head>
<body>
${topo}
    <!-- PÁGINA DO PROFESSOR (oculta): não há link para ela no portal. Os arquivos são lidos só neste navegador. -->
    <main class="aval" id="conteudo">
        <p class="etiqueta"><span class="etiqueta-salto">área do professor</span><span class="etiqueta-nome">avaliação dos laboratórios</span></p>
        <h1 class="titulo-secao">Corrigir os arquivos entregues</h1>
        <p class="secao-intro">Escolha o laboratório no painel, solte os arquivos dos alunos na bandeja e veja a nota de cada um e o resumo da turma.</p>

        <div class="aval-passo"><b>1</b><h2>Qual laboratório?</h2></div>
        <div class="painel-patch">
            <div class="patch-frente" role="radiogroup" aria-label="Laboratório a corrigir">
                <span class="patch-orelha" aria-hidden="true"></span>
                    ${portas}
                <span class="patch-marca" aria-hidden="true">LABORATÓRIOS · CORREÇÃO</span>
                <span class="patch-orelha" aria-hidden="true"></span>
            </div>
        </div>
        ${fichas}

        <div class="aval-passo"><b>2</b><h2>Solte os arquivos</h2></div>
        <label class="aval-bandeja" id="aval-bandeja">
            <input type="file" id="aval-arquivos" multiple accept=".pka,.pkt" aria-describedby="aval-dica">
            <svg viewBox="0 0 64 64" aria-hidden="true"><path d="M14 6h26l12 12v40H14z" fill="var(--cartao-2)" stroke="var(--par-fio, var(--fibra))" stroke-width="3" stroke-linejoin="round"/><path d="M40 6v12h12" fill="none" stroke="var(--par-fio, var(--fibra))" stroke-width="3" stroke-linejoin="round"/><text x="33" y="44" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="600" fill="var(--tinta)">.pka</text></svg>
            <span><b>Arraste os arquivos dos alunos para cá</b><small id="aval-dica">Pode soltar vários de uma vez. Laboratório escolhido: <span id="aval-qual">${ativo.id} · ${ativo.nome}</span></small></span>
            <span class="botao botao-cheio">Escolher arquivos</span>
        </label>
        <p class="aval-privado"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" stroke-width="2"/><rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor"/></svg>Os arquivos são lidos só neste navegador: nada é enviado para a internet.</p>

        <section id="aval-resultado" hidden>
            <div class="aval-passo"><b>3</b><h2>Resultado</h2></div>
            <dl class="aval-resumo">
                <div><dt>Arquivos</dt><dd id="r-qtd">0</dd></div>
                <div><dt>Média</dt><dd id="r-media">–</dd></div>
                <div><dt>Notas máximas</dt><dd id="r-max">0</dd></div>
                <div class="alerta"><dt>Alertas</dt><dd id="r-alerta">0</dd></div>
            </dl>
            <div id="aval-dup"></div>
            <div class="aval-acoes"><span class="aval-dica">Clique em um aluno para ver os itens.</span><button type="button" class="botao botao-linha botao-peq" id="aval-limpar">Limpar resultados</button></div>
            <div class="aval-lista" id="aval-lista"></div>
        </section>
    </main>

    <script src="../../script.js?v=2026.12.02e"></script>
    <script src="../pka.js?v=2026.12.13"></script>
    <script src="../avaliativo.js?v=2026.12.13"></script>
    <script>
    (function () {
        'use strict';
        // corretores por laboratório (para incluir outro: acrescente aqui e marque "ativo" no gerador)
        var CORRIGE = { '06': Avaliativo.auditar };
        var NOMES = ${JSON.stringify(Object.fromEntries(LABS.map((l) => [l.id, l.nome])))};
        var $ = function (s) { return document.querySelector(s); };
        var bandeja = $('#aval-bandeja'), entrada = $('#aval-arquivos'), lista = $('#aval-lista'), area = $('#aval-resultado'), dupEl = $('#aval-dup');
        var portas = Array.prototype.slice.call(document.querySelectorAll('.patch-frente .porta'));
        var atual = '${ativo.id}', vistos = [];
        function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

        function escolher(p) {
            if (p.getAttribute('aria-disabled') === 'true') return;
            portas.forEach(function (q) { var sim = q === p; q.setAttribute('aria-checked', sim); q.setAttribute('aria-selected', sim); q.tabIndex = sim ? 0 : -1; });
            atual = p.dataset.lab;
            document.querySelectorAll('.aval-ficha').forEach(function (f) { f.hidden = f.id !== 'ficha-' + atual; });
            bandeja.dataset.par = p.dataset.par;
            $('#aval-qual').textContent = atual + ' · ' + NOMES[atual];
        }
        portas.forEach(function (p) {
            p.addEventListener('click', function () { escolher(p); });
            p.addEventListener('keydown', function (e) {
                if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
                var ativas = portas.filter(function (q) { return q.getAttribute('aria-disabled') !== 'true'; });
                var i = ativas.indexOf(p); if (i < 0) return;
                var n = ativas[(i + (e.key === 'ArrowRight' ? 1 : -1) + ativas.length) % ativas.length]; escolher(n); n.focus(); e.preventDefault();
            });
        });
        bandeja.dataset.par = '${ativo.par}';

        function lerXml(buf) {
            var z = PKA.abrir(new Uint8Array(buf));
            return new Response(new Blob([z.subarray(4)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer().then(function (x) { return new TextDecoder().decode(x); });
        }
        function item(nome, r) {
            var d = el('details', 'aval-item'), s = el('summary');
            if (r.erro) {
                d.classList.add('invalido'); var q0 = el('span', 'aval-quem'); q0.appendChild(el('b', '', nome)); q0.appendChild(el('small', '', r.erro));
                s.appendChild(q0); s.appendChild(el('span', 'aval-selo ruim', 'inválido')); d.appendChild(s); return d;
            }
            var integro = r.conferencias.every(function (x) { return x.ok; });
            var quem = el('span', 'aval-quem');
            quem.appendChild(el('b', '', r.identidade.pessoas.map(function (p) { return p.nome; }).join(' e ')));
            quem.appendChild(el('small', '', r.identidade.pessoas.map(function (p) { return p.matricula; }).join(' / ') + ' · ' + nome));
            s.appendChild(quem);
            s.appendChild(el('span', 'aval-selo ' + (integro ? 'ok' : 'ruim'), integro ? 'assinatura íntegra' : 'assinatura alterada'));
            var nota = el('span', 'aval-nota'); nota.appendChild(el('b', '', r.certos + '/' + r.total));
            var barra = el('span', 'aval-barra'), i = el('i'); i.style.width = Math.round(100 * r.certos / r.total) + '%'; barra.appendChild(i); nota.appendChild(barra);
            s.appendChild(nota); d.appendChild(s);
            var corpo = el('div', 'aval-corpo');
            corpo.appendChild(el('p', 'aval-dica', (r.identidade.modo === 'dupla' ? 'Dupla' : 'Individual') + ' · código ' + r.identidade.codigo + ' · estúdio ' + r.parametros.REDE_EST + ' · servidor ' + r.parametros.REDE_SRV));
            var ul = el('ul', 'aval-conf'); r.conferencias.forEach(function (x) { ul.appendChild(el('li', x.ok ? '' : 'nao', (x.ok ? '✓ ' : '✗ ') + x.texto)); }); corpo.appendChild(ul);
            var t = el('table'), th = el('thead'), tr = el('tr');
            ['Item', 'Equipamento', 'Esperado', 'No arquivo'].forEach(function (h) { tr.appendChild(el('th', '', h)); }); th.appendChild(tr); t.appendChild(th);
            var tb = el('tbody');
            r.itens.forEach(function (x) { var l = el('tr'); l.appendChild(el('td', x.ok ? 'ok' : 'nao', x.item)); l.appendChild(el('td', '', x.dispositivo));
                var a = el('td'); a.appendChild(el('code', '', x.esperado)); l.appendChild(a); var b = el('td'); b.appendChild(el('code', '', x.encontrado)); l.appendChild(b); tb.appendChild(l); });
            t.appendChild(tb); corpo.appendChild(t); d.appendChild(corpo);
            return d;
        }
        function resumir() {
            var bons = vistos.filter(function (v) { return !v.r.erro; });
            $('#r-qtd').textContent = vistos.length;
            $('#r-media').textContent = bons.length ? (bons.reduce(function (a, v) { return a + v.r.certos / v.r.total; }, 0) / bons.length * 10).toFixed(1).replace('.', ',') : '–';
            $('#r-max').textContent = bons.filter(function (v) { return v.r.certos === v.r.total; }).length;
            var por = {}; bons.forEach(function (v) { (por[v.r.identidade.codigo] = por[v.r.identidade.codigo] || []).push(v.nome); });
            var dups = Object.keys(por).filter(function (k) { return por[k].length > 1; });
            var alertas = vistos.filter(function (v) { return v.r.erro || !v.r.conferencias.every(function (x) { return x.ok; }); }).length + dups.length;
            $('#r-alerta').textContent = alertas;
            dupEl.textContent = '';
            dups.forEach(function (k) { dupEl.appendChild(el('p', 'aval-dup', 'O código ' + k + ' aparece em mais de um arquivo (' + por[k].join(', ') + '): é a mesma atividade entregue por pessoas diferentes ou enviada duas vezes.')); });
        }
        function processar(arquivos) {
            var corrige = CORRIGE[atual]; if (!corrige) return;
            var fila = Array.prototype.slice.call(arquivos); if (!fila.length) return;
            area.hidden = false;
            Promise.all(fila.map(function (f) {
                return f.arrayBuffer().then(lerXml).then(corrige)
                    .catch(function () { return { erro: 'Não foi possível abrir: o arquivo não é do Packet Tracer ou está corrompido.' }; })
                    .then(function (r) { return { nome: f.name, r: r }; });
            })).then(function (res) {
                res.forEach(function (x) { vistos.push(x); lista.appendChild(item(x.nome, x.r)); });
                resumir();
                area.scrollIntoView({ behavior: document.documentElement.dataset.calmo === 'sim' ? 'auto' : 'smooth', block: 'start' });
            });
        }
        entrada.addEventListener('change', function () { processar(entrada.files); entrada.value = ''; });
        ['dragover', 'dragenter'].forEach(function (t) { bandeja.addEventListener(t, function (e) { e.preventDefault(); bandeja.classList.add('sobre'); }); });
        ['dragleave', 'drop'].forEach(function (t) { bandeja.addEventListener(t, function () { bandeja.classList.remove('sobre'); }); });
        bandeja.addEventListener('drop', function (e) { e.preventDefault(); processar(e.dataTransfer.files); });
        $('#aval-limpar').addEventListener('click', function () { vistos = []; lista.textContent = ''; dupEl.textContent = ''; area.hidden = true; });
    })();
    </script>
</body>
</html>
`;
fs.writeFileSync(R + 'labs/avaliacao/index.html', html);
console.log('ok');
