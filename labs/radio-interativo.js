/* Recursos interativos da Atividade Avaliativa · Rádio Comunitária Marajó:
   1. Maquete 3D da topologia (Three.js) com animação de montagem, ligar roteador e teste de ping / rádio no ar
   2. Clique-para-copiar nos endereços da ficha-resumo
   3. Siglas interativas com balão flutuante + Glossário visual em gaveta com filtros */
(function () {
    'use strict';
    var $ = function (s, r) { return (r || document).querySelector(s); };
    var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
    var calmo = function () {
        return document.documentElement.dataset.calmo === 'sim' || matchMedia('(prefers-reduced-motion: reduce)').matches;
    };

    /* ------------------------------------------------------
       1. Clique-para-copiar nos chips da Ficha-Resumo
       ------------------------------------------------------ */
    $$('.copiar-chip').forEach(function (btn) {
        btn.addEventListener('click', function () {
            var span = $('span', btn);
            var val = span ? span.textContent.trim() : '';
            if (!val || val === '?') return;
            var tag = $('small', btn);
            var ok = function () {
                btn.classList.add('copiado');
                if (tag) tag.textContent = 'copiado!';
                setTimeout(function () {
                    btn.classList.remove('copiado');
                    if (tag) tag.textContent = 'copiar';
                }, 1600);
            };
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(val).then(ok, function () {});
            }
        });
    });

    /* ------------------------------------------------------
       2. Siglas interativas com balão estilizado + Glossário visual
       ------------------------------------------------------ */
    var SIGLAS = {
        'IPv4': 'Endereço numérico de 4 blocos (ex.: 192.168.10.20) que identifica cada equipamento na rede.',
        'Subnet Mask': 'Máscara de sub-rede (255.255.255.0): separa qual parte do IP é a rede e qual é o equipamento.',
        'Default Gateway': 'A porta do roteador por onde o equipamento envia pacotes para alcançar outra rede.',
        'DNS': 'Domain Name System: serviço que traduz nomes de sites em endereços IP.',
        'FastEthernet': 'Porta de rede cabeada (100 Mbps) usada para conectar cabos Ethernet no PC, switch e roteador.',
        'Copper Straight-Through': 'Cabo de par trançado direto (linha preta contínua no Packet Tracer) para ligar equipamentos diferentes.',
        'Port Status': 'Chave liga/desliga de uma interface do roteador. No Packet Tracer ela começa desligada (triângulo vermelho).',
        'ping': 'Comando que envia pacotes ICMP de teste até outro endereço IP para verificar se há resposta (Reply from).',
        'Check Results': 'Botão na janela da atividade do Packet Tracer que mostra sua porcentagem e quais itens já foram cumpridos.'
    };

    var IGNORAR = 'svg, code, kbd, abbr, script, style, .marca, .menu, .rodape-serigrafia, .titulo-secao, .numero-vazado, summary, input, button, .ficha-resumo, .glossario-gaveta, .alvo-passo';

    function marcarSiglas(raiz) {
        if (!raiz) return;
        var termos = Object.keys(SIGLAS).sort(function (a, b) { return b.length - a.length; });
        var esc = termos.map(function (t) { return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
        var re = new RegExp('\\b(' + esc.join('|') + ')\\b', 'g');
        var walker = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {
            acceptNode: function (n) {
                return n.parentElement && !n.parentElement.closest(IGNORAR) && n.nodeValue.trim()
                    ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
            }
        });
        var nos = [];
        while (walker.nextNode()) nos.push(walker.currentNode);
        nos.forEach(function (no) {
            var txt = no.nodeValue;
            if (!re.test(txt)) return;
            re.lastIndex = 0;
            var frag = document.createDocumentFragment();
            var last = 0, m;
            while ((m = re.exec(txt)) !== null) {
                if (m.index > last) frag.appendChild(document.createTextNode(txt.slice(last, m.index)));
                var ab = document.createElement('abbr');
                ab.dataset.termo = m[1];
                ab.dataset.dica = SIGLAS[m[1]];
                ab.textContent = m[1];
                ab.tabIndex = 0;
                frag.appendChild(ab);
                last = re.lastIndex;
            }
            if (last < txt.length) frag.appendChild(document.createTextNode(txt.slice(last)));
            no.parentNode.replaceChild(frag, no);
        });
    }
    marcarSiglas($('main'));

    // Balão estilizado flutuante (hover, foco ou clique)
    (function iniciarBalao() {
        var balao = document.createElement('div');
        balao.className = 'balao-sigla';
        balao.id = 'balao-sigla';
        balao.setAttribute('role', 'tooltip');
        balao.hidden = true;
        balao.innerHTML = '<strong class="balao-termo"></strong><span class="balao-texto"></span>';
        document.body.appendChild(balao);

        var elTermo = $('.balao-termo', balao), elTexto = $('.balao-texto', balao);
        var alvoAtual = null, fixado = false;

        function posicionar(alvo) {
            if (!alvo || balao.hidden) return;
            var r = alvo.getBoundingClientRect(), b = balao.getBoundingClientRect(), margem = 12;
            var topo = r.top - b.height - 10, abaixo = false;
            if (topo < margem) { topo = r.bottom + 10; abaixo = true; }
            var centroX = r.left + r.width / 2;
            var esq = Math.min(window.innerWidth - b.width - margem, Math.max(margem, centroX - b.width / 2));
            var setaX = Math.min(b.width - 18, Math.max(18, centroX - esq));
            balao.style.left = Math.round(esq) + 'px';
            balao.style.top = Math.round(topo) + 'px';
            balao.style.setProperty('--seta-x', Math.round(setaX) + 'px');
            balao.classList.toggle('abaixo', abaixo);
        }
        function mostrar(alvo, fixar) {
            if (!alvo || !alvo.dataset.dica) return;
            if (alvoAtual && alvoAtual !== alvo) alvoAtual.classList.remove('ativo');
            alvoAtual = alvo;
            if (fixar) fixado = true;
            alvo.classList.add('ativo');
            alvo.setAttribute('aria-describedby', 'balao-sigla');
            elTermo.textContent = alvo.dataset.termo || alvo.textContent;
            elTexto.textContent = alvo.dataset.dica;
            balao.hidden = false;
            posicionar(alvo);
        }
        function esconder() {
            if (alvoAtual) { alvoAtual.classList.remove('ativo'); alvoAtual.removeAttribute('aria-describedby'); }
            alvoAtual = null; fixado = false; balao.hidden = true;
        }
        document.addEventListener('pointerover', function (e) {
            if (e.pointerType !== 'mouse') return;
            var a = e.target.closest('abbr[data-dica]');
            if (a && !fixado) mostrar(a, false);
        });
        document.addEventListener('pointerout', function (e) {
            if (e.pointerType !== 'mouse' || fixado) return;
            var a = e.target.closest('abbr[data-dica]');
            if (a && a === alvoAtual && !a.contains(e.relatedTarget)) esconder();
        });
        document.addEventListener('focusin', function (e) {
            var a = e.target.closest('abbr[data-dica]');
            if (a) mostrar(a, false);
        });
        document.addEventListener('focusout', function (e) {
            var a = e.target.closest('abbr[data-dica]');
            if (a && !fixado) esconder();
        });
        document.addEventListener('click', function (e) {
            var a = e.target.closest('abbr[data-dica]');
            if (a) {
                e.preventDefault();
                if (alvoAtual === a && fixado) esconder();
                else mostrar(a, true);
                return;
            }
            if (!e.target.closest('.balao-sigla')) esconder();
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && !balao.hidden) esconder();
        });
        window.addEventListener('scroll', function () { if (!balao.hidden) posicionar(alvoAtual); }, { passive: true });
        window.addEventListener('resize', function () { if (!balao.hidden) posicionar(alvoAtual); });
    })();

    // Glossário visual em gaveta com filtros
    var GLOSSARIO = [
        {
            termo: 'Roteador', cat: 'equipamentos', etiqueta: 'Camada 3 · Roteamento',
            desc: 'Equipamento que interliga redes diferentes (estúdio e sala do servidor) e encaminha pacotes entre elas.',
            onde: 'Etapa 2 · Roteador-Radio (Fa0/1 e Fa0/0)',
            svg: '<svg viewBox="0 0 56 40"><ellipse cx="28" cy="24" rx="18" ry="8" fill="#1b3a6b" stroke="#7fd6ff" stroke-width="1.5"/><ellipse cx="28" cy="17" rx="18" ry="8" fill="#2b5ca8" stroke="#7fd6ff" stroke-width="1.5"/><path d="M20 17h16M28 13v8" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>'
        },
        {
            termo: 'Switch', cat: 'equipamentos', etiqueta: 'Camada 2 · Rede Local',
            desc: 'Concentra os cabos dos computadores dentro da mesma rede local, encaminhando quadros entre portas.',
            onde: 'Etapa 1 · Switch-Estudio e Switch-Servidor',
            svg: '<svg viewBox="0 0 56 40"><rect x="8" y="13" width="40" height="15" rx="3" fill="#16355e" stroke="#7fd39c" stroke-width="1.5"/><path d="M15 18h10M31 23h10" stroke="#7fd39c" stroke-width="1.8" stroke-linecap="round"/><circle cx="42" cy="18" r="2" fill="#7fd39c"/></svg>'
        },
        {
            termo: 'Copper Straight-Through', cat: 'equipamentos', etiqueta: 'Cabo Direto · UTP',
            desc: 'Cabo Ethernet de linha preta contínua usado para ligar PC ao Switch e Switch ao Roteador.',
            onde: 'Etapa 1 · Connections (3º cabo)',
            svg: '<svg viewBox="0 0 56 40"><line x1="8" y1="20" x2="48" y2="20" stroke="#e8eef8" stroke-width="3" stroke-linecap="round"/><rect x="6" y="15" width="9" height="10" rx="2" fill="#f0a067"/><rect x="41" y="15" width="9" height="10" rx="2" fill="#f0a067"/></svg>'
        },
        {
            termo: 'IPv4 Address', cat: 'enderecos', etiqueta: 'Identidade na Rede',
            desc: 'Número único de cada equipamento dentro da sua sub-rede. Nenhum aparelho pode repetir o mesmo IP na mesma rede.',
            onde: 'Etapas 2, 3 e 4 · IP Configuration',
            svg: '<svg viewBox="0 0 56 40"><rect x="5" y="10" width="46" height="20" rx="4" fill="#0d1b33" stroke="#7fd6ff" stroke-width="1.4"/><text x="28" y="23" fill="#7fd6ff" font-family="monospace" font-size="8.5" font-weight="700" text-anchor="middle">192.168.x.y</text></svg>'
        },
        {
            termo: 'Default Gateway', cat: 'enderecos', etiqueta: 'Porta de Saída',
            desc: 'É o endereço IP da porta do roteador ligada à sua rede. Sem ele, o PC não consegue falar com o servidor da outra rede.',
            onde: 'Etapas 3 e 4 · Servidor e PC-Estudio',
            svg: '<svg viewBox="0 0 56 40"><rect x="16" y="7" width="24" height="26" rx="3" fill="none" stroke="#f0a067" stroke-width="2"/><path d="M8 20h22m-5-5 5 5-5 5" fill="none" stroke="#7fd39c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
        },
        {
            termo: 'Subnet Mask', cat: 'enderecos', etiqueta: '255.255.255.0 (/24)',
            desc: 'Define o tamanho da rede. Com 255.255.255.0, os 3 primeiros números identificam a rede e o último identifica o equipamento.',
            onde: 'Etapas 2, 3 e 4 · Todos os equipamentos',
            svg: '<svg viewBox="0 0 56 40"><rect x="6" y="12" width="30" height="16" rx="3" fill="#2b5ca8"/><rect x="38" y="12" width="12" height="16" rx="3" fill="#3fa45b"/><text x="21" y="23" fill="#fff" font-family="monospace" font-size="7.5" text-anchor="middle">REDE</text><text x="44" y="23" fill="#fff" font-family="monospace" font-size="7" text-anchor="middle">ID</text></svg>'
        },
        {
            termo: 'Port Status: On', cat: 'enderecos', etiqueta: 'Ligar Interface',
            desc: 'As portas do roteador começam desligadas (triângulo vermelho). Marcar On acende os links verdes.',
            onde: 'Etapa 2 · Roteador-Radio → Config',
            svg: '<svg viewBox="0 0 56 40"><rect x="10" y="12" width="36" height="16" rx="8" fill="#3fa45b"/><circle cx="38" cy="20" r="6" fill="#fff"/></svg>'
        },
        {
            termo: 'ping (ICMP)', cat: 'testes', etiqueta: 'Teste de Caminho',
            desc: 'Envia 4 pacotes de teste ao servidor. Se voltar "Reply from", o roteador e os endereços estão corretos.',
            onde: 'Etapa 5 · Command Prompt',
            svg: '<svg viewBox="0 0 56 40"><rect x="6" y="7" width="44" height="26" rx="4" fill="#050912" stroke="#7fd39c" stroke-width="1.4"/><text x="12" y="19" fill="#7fd39c" font-family="monospace" font-size="8">C:\&gt;ping</text><text x="12" y="28" fill="#7fd6ff" font-family="monospace" font-size="7">Reply OK</text></svg>'
        },
        {
            termo: 'Check Results', cat: 'testes', etiqueta: 'Avaliação 100%',
            desc: 'Mostra exatamente o que já foi cumprido e o que ainda falta antes de salvar e entregar o arquivo.',
            onde: 'Etapa 5 · Rodapé da janela PT Activity',
            svg: '<svg viewBox="0 0 56 40"><circle cx="28" cy="20" r="13" fill="none" stroke="#7fd39c" stroke-width="2.2"/><path d="M21 20l5 5 10-10" fill="none" stroke="#7fd39c" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
        }
    ];

    var listaGlos = $('#lista-siglas-radio');
    if (listaGlos) {
        GLOSSARIO.forEach(function (item) {
            var card = document.createElement('article');
            card.className = 'g-card';
            card.dataset.categoria = item.cat;
            card.setAttribute('role', 'listitem');
            card.innerHTML =
                '<div class="g-topo">' +
                '<div class="g-arte" aria-hidden="true">' + item.svg + '</div>' +
                '<div class="g-titulos"><span class="g-badge">' + item.etiqueta + '</span><h3 class="g-termo">' + item.termo + '</h3></div>' +
                '</div>' +
                '<p class="g-desc">' + item.desc + '</p>' +
                '<p class="g-onde">' + item.onde + '</p>';
            listaGlos.appendChild(card);
        });
        var filtros = $$('.glossario-filtro');
        filtros.forEach(function (btn) {
            btn.addEventListener('click', function () {
                var f = btn.dataset.gfiltro;
                filtros.forEach(function (b) {
                    var at = b === btn;
                    b.classList.toggle('ativo', at);
                    b.setAttribute('aria-pressed', String(at));
                });
                $$('.g-card', listaGlos).forEach(function (c) {
                    c.hidden = f !== 'todos' && c.dataset.categoria !== f;
                });
            });
        });
    }

    /* ------------------------------------------------------
       3. Maquete 3D Interativa da Rádio Comunitária Marajó (Three.js)
       ------------------------------------------------------ */
    var caixa = $('#v3d'), canvas = $('#v3d-canvas');
    var T = window.THREE;
    if (!caixa || !canvas) return;
    var gl = null;
    try { gl = T && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')); } catch (e) { gl = null; }
    if (!T || !gl) {
        var fb = $('.v3d-fallback', caixa);
        if (fb) fb.hidden = false;
        return;
    }

    var renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    var cena = new T.Scene();
    var camera = new T.PerspectiveCamera(32, 16 / 8.5, 1, 1000);
    camera.position.set(0, 48, 86);
    camera.lookAt(0, 2, 0);

    cena.add(new T.HemisphereLight(0xdbeafe, 0x1e293b, 0.95));
    var luzDir = new T.DirectionalLight(0xffffff, 0.85);
    luzDir.position.set(42, 78, 52);
    cena.add(luzDir);

    var raiz = new T.Group();
    cena.add(raiz);

    function mat(cor, extra) {
        return new T.MeshStandardMaterial(Object.assign({ color: cor, roughness: 0.48, metalness: 0.14 }, extra || {}));
    }

    // Base da maquete (Estúdio à esquerda + Sala do Servidor à direita)
    var base = new T.Mesh(new T.BoxGeometry(84, 2, 34), mat(0x132038, { roughness: 0.65 }));
    base.position.y = -1;
    raiz.add(base);

    var pisoEstudio = new T.Mesh(new T.BoxGeometry(36, 0.25, 24), mat(0x1b355c));
    pisoEstudio.position.set(-22, 0.12, -1.5);
    raiz.add(pisoEstudio);

    var pisoServidor = new T.Mesh(new T.BoxGeometry(36, 0.25, 24), mat(0x163830));
    pisoServidor.position.set(22, 0.12, -1.5);
    raiz.add(pisoServidor);

    // Placa de texto frontal na base (atualizada com nome/sub-redes do aluno)
    var cvPlaca = document.createElement('canvas');
    cvPlaca.width = 1024; cvPlaca.height = 140;
    var texPlaca = new T.CanvasTexture(cvPlaca);
    var placaNome = new T.Mesh(new T.PlaneGeometry(76, 8.5), new T.MeshBasicMaterial({ map: texPlaca, transparent: true }));
    placaNome.rotation.x = -Math.PI / 2;
    placaNome.position.set(0, 0.18, 12.2);
    raiz.add(placaNome);

    function desenharPlaca(linha1, linha2) {
        var c = cvPlaca.getContext('2d');
        c.clearRect(0, 0, cvPlaca.width, cvPlaca.height);
        c.fillStyle = '#7fd6ff';
        c.font = '700 42px "IBM Plex Mono", Consolas, monospace';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(linha1, cvPlaca.width / 2, 46, cvPlaca.width - 30);
        c.fillStyle = '#cbd5e1';
        c.font = '500 30px "IBM Plex Mono", Consolas, monospace';
        c.fillText(linha2, cvPlaca.width / 2, 102, cvPlaca.width - 30);
        texPlaca.needsUpdate = true;
    }
    desenharPlaca('RÁDIO COMUNITÁRIA MARAJÓ · BREVES/PA', 'PREENCHA SUA IDENTIFICAÇÃO PARA PERSONALIZAR A MAQUETE');

    window.addEventListener('av:identidade', function (ev) {
        var d = ev.detail;
        if (!d || !d.parametros) return;
        var nomes = d.identidade.pessoas.map(function (p) { return (p.nome || '').trim().toUpperCase(); }).filter(Boolean).join(' & ');
        desenharPlaca(nomes || 'RÁDIO COMUNITÁRIA MARAJÓ', 'ESTÚDIO ' + d.parametros.REDE_EST + '  ↔  SERVIDOR ' + d.parametros.REDE_SRV);
        pedir();
    });

    // Peças 3D (cada equipamento em um grupo para animação de queda na montagem)
    var pecas = [];
    function criarPeca(x, z) {
        var g = new T.Group();
        g.userData.base = new T.Vector3(x, 0.25, z);
        g.position.copy(g.userData.base);
        raiz.add(g);
        pecas.push(g);
        return g;
    }

    // 1. PC-Estudio
    var pc = criarPeca(-32, -2);
    var monitor = new T.Mesh(new T.BoxGeometry(9, 6.2, 1.1), mat(0x283a56));
    monitor.position.set(0, 6.2, -1);
    pc.add(monitor);
    var telaMat = mat(0x1f6fd1, { emissive: 0x0b3b75, emissiveIntensity: 0.7 });
    var tela = new T.Mesh(new T.BoxGeometry(7.8, 4.9, 0.2), telaMat);
    tela.position.set(0, 6.2, -0.4);
    pc.add(tela);
    var pe = new T.Mesh(new T.BoxGeometry(2, 2.8, 1.4), mat(0x1c273b));
    pe.position.set(0, 1.6, -1);
    pc.add(pe);
    var basePc = new T.Mesh(new T.BoxGeometry(9.5, 1.2, 5.2), mat(0x334766));
    basePc.position.set(0, 0.6, 1.2);
    pc.add(basePc);

    // 2. Switch-Estudio
    var sw1 = criarPeca(-16, -2);
    var sw1Corpo = new T.Mesh(new T.BoxGeometry(10.5, 2.2, 6.5), mat(0x254b7a));
    sw1Corpo.position.y = 1.1;
    sw1.add(sw1Corpo);
    var sw1LedMat = mat(0x7fd39c, { emissive: 0x3fa45b, emissiveIntensity: 0.9 });
    for (var i = 0; i < 4; i++) {
        var ld = new T.Mesh(new T.BoxGeometry(0.9, 0.5, 0.3), sw1LedMat);
        ld.position.set(-3.2 + i * 2.1, 1.2, 3.3);
        sw1.add(ld);
    }

    // 3. Roteador-Radio (centro)
    var rt = criarPeca(0, -2);
    var rtCorpo = new T.Mesh(new T.CylinderGeometry(5.6, 5.6, 3.2, 28), mat(0x1d4e89, { metalness: 0.25 }));
    rtCorpo.position.y = 1.6;
    rt.add(rtCorpo);
    var rtTopo = new T.Mesh(new T.CylinderGeometry(4.8, 4.8, 0.2, 28), mat(0x2b6cb0));
    rtTopo.position.y = 3.25;
    rt.add(rtTopo);
    var rtLedEsqMat = mat(0xe85d5d, { emissive: 0xd9262c, emissiveIntensity: 1.1 });
    var rtLedDirMat = mat(0x7fd39c, { emissive: 0x3fa45b, emissiveIntensity: 0.9 });
    var rtLedEsq = new T.Mesh(new T.SphereGeometry(0.85, 16, 16), rtLedEsqMat);
    rtLedEsq.position.set(-4.9, 2.8, 1.8);
    rt.add(rtLedEsq);
    var rtLedDir = new T.Mesh(new T.SphereGeometry(0.85, 16, 16), rtLedDirMat);
    rtLedDir.position.set(4.9, 2.8, 1.8);
    rt.add(rtLedDir);

    // 4. Switch-Servidor
    var sw2 = criarPeca(16, -2);
    var sw2Corpo = new T.Mesh(new T.BoxGeometry(10.5, 2.2, 6.5), mat(0x1e5c4c));
    sw2Corpo.position.y = 1.1;
    sw2.add(sw2Corpo);
    for (var j = 0; j < 4; j++) {
        var ld2 = new T.Mesh(new T.BoxGeometry(0.9, 0.5, 0.3), sw1LedMat);
        ld2.position.set(-3.2 + j * 2.1, 1.2, 3.3);
        sw2.add(ld2);
    }

    // 5. Servidor-Radio + Torre de Transmissão no Ar
    var srv = criarPeca(32, -2);
    var srvCorpo = new T.Mesh(new T.BoxGeometry(6.6, 11.5, 8.2), mat(0x1e2c44, { metalness: 0.3 }));
    srvCorpo.position.y = 5.75;
    srv.add(srvCorpo);
    for (var k = 0; k < 3; k++) {
        var baia = new T.Mesh(new T.BoxGeometry(5.2, 1.2, 0.3), mat(0x0f172a));
        baia.position.set(0, 3 + k * 2.5, 4.15);
        srv.add(baia);
    }
    var mastro = new T.Mesh(new T.CylinderGeometry(0.28, 0.55, 7.5, 12), mat(0x94a3b8, { metalness: 0.7 }));
    mastro.position.set(0, 15.2, 0);
    srv.add(mastro);
    var farolMat = mat(0x64748b, { emissive: 0x000000, emissiveIntensity: 0 });
    var farol = new T.Mesh(new T.SphereGeometry(0.95, 18, 18), farolMat);
    farol.position.set(0, 19.2, 0);
    srv.add(farol);
    var luzNoAr = new T.PointLight(0xf0a067, 0, 42);
    luzNoAr.position.set(0, 19.5, 0);
    srv.add(luzNoAr);

    // Anéis de ondas de rádio (pulsam quando a rádio está NO AR)
    var ondas = [];
    for (var o = 0; o < 3; o++) {
        var anel = new T.Mesh(
            new T.TorusGeometry(2.2 + o * 1.6, 0.16, 10, 36),
            new T.MeshBasicMaterial({ color: 0xf0a067, transparent: true, opacity: 0 })
        );
        anel.rotation.x = Math.PI / 2;
        anel.position.set(0, 19.2, 0);
        srv.add(anel);
        ondas.push(anel);
    }

    // Cabos 3D conectando os equipamentos
    var matCabo = mat(0x7fd6ff, { emissive: 0x1d4e89, emissiveIntensity: 0.35 });
    var matCaboOff = mat(0xe85d5d, { emissive: 0x8a1c1c, emissiveIntensity: 0.4 });
    var cabos = [];
    function criarCabo(x1, x2, material) {
        var c = new T.Mesh(new T.CylinderGeometry(0.32, 0.32, Math.abs(x2 - x1), 10), material);
        c.rotation.z = Math.PI / 2;
        c.position.set((x1 + x2) / 2, 1.1, -2);
        raiz.add(c);
        cabos.push(c);
        return c;
    }
    criarCabo(-27, -21, matCabo);
    var caboRoteador = criarCabo(-10.5, -5.5, matCaboOff);
    criarCabo(5.5, 10.5, matCabo);
    criarCabo(21.5, 28.5, matCabo);

    // Pacote luminoso de Ping / HTTP
    var pacoteMat = new T.MeshBasicMaterial({ color: 0xf0a067 });
    var pacote = new T.Mesh(new T.BoxGeometry(2.2, 1.4, 2.2), pacoteMat);
    pacote.visible = false;
    raiz.add(pacote);

    // Estados interativos
    var roteadorLigado = false;
    var radioNoAr = false;
    var pingInicio = -1;
    var inicioMontagem = calmo() ? -1e9 : performance.now();

    var statusEl = $('#v3d-status'), statusTxt = $('#v3d-status-txt');
    var btnLigar = $('#v3d-ligar'), btnPing = $('#v3d-ping'), btnMontar = $('#v3d-montar');

    function atualizarStatus() {
        if (!statusEl || !statusTxt) return;
        if (radioNoAr && roteadorLigado) {
            statusEl.dataset.estado = 'noar';
            statusTxt.textContent = 'RÁDIO NO AR · PING & HTTP OK';
        } else if (roteadorLigado) {
            statusEl.dataset.estado = 'link';
            statusTxt.textContent = 'ROTEADOR ON · LINKS VERDES';
        } else {
            statusEl.dataset.estado = 'off';
            statusTxt.textContent = 'FA0/1 DESLIGADA (VERMELHO)';
        }
    }

    function aplicarRoteador() {
        rtLedEsqMat.color.set(roteadorLigado ? 0x7fd39c : 0xe85d5d);
        rtLedEsqMat.emissive.set(roteadorLigado ? 0x3fa45b : 0xd9262c);
        caboRoteador.material = roteadorLigado ? matCabo : matCaboOff;
        if (!roteadorLigado) {
            radioNoAr = false;
            if (btnPing) btnPing.setAttribute('aria-pressed', 'false');
            farolMat.color.set(0x64748b); farolMat.emissive.set(0x000000); farolMat.emissiveIntensity = 0;
            luzNoAr.intensity = 0;
            ondas.forEach(function (a) { a.material.opacity = 0; });
            telaMat.emissive.set(0x0b3b75);
        }
        atualizarStatus();
        pedir();
    }

    if (btnMontar) btnMontar.addEventListener('click', function () { inicioMontagem = performance.now(); pedir(); });
    if (btnLigar) btnLigar.addEventListener('click', function () {
        roteadorLigado = !roteadorLigado;
        btnLigar.setAttribute('aria-pressed', String(roteadorLigado));
        btnLigar.textContent = roteadorLigado ? 'Desligar porta Fa0/1' : 'Ligar Roteador (Port Status: On)';
        aplicarRoteador();
    });
    if (btnPing) btnPing.addEventListener('click', function () {
        if (!roteadorLigado) {
            // Mostra o pacote parando na porta desligada do roteador
            pingInicio = performance.now();
            if (statusTxt) statusTxt.textContent = 'REQUEST TIMED OUT · LIGUE O ROTEADOR!';
            pedir();
            return;
        }
        radioNoAr = !radioNoAr;
        btnPing.setAttribute('aria-pressed', String(radioNoAr));
        btnPing.textContent = radioNoAr ? 'Parar transmissão' : 'Enviar Ping e colocar no ar';
        pingInicio = radioNoAr ? performance.now() : -1;
        farolMat.color.set(radioNoAr ? 0xf0a067 : 0x64748b);
        farolMat.emissive.set(radioNoAr ? 0xf0a067 : 0x000000);
        farolMat.emissiveIntensity = radioNoAr ? 1.2 : 0;
        luzNoAr.intensity = radioNoAr ? 2.4 : 0;
        telaMat.emissive.set(radioNoAr ? 0x16a34a : 0x0b3b75);
        if (!radioNoAr) ondas.forEach(function (a) { a.material.opacity = 0; });
        atualizarStatus();
        pedir();
    });

    // Arrastar para girar a maquete
    var rotY = -0.22, rotX = 0.06, alvoY = rotY, arrastando = false, px = 0, py = 0;
    caixa.addEventListener('pointerdown', function (e) { arrastando = true; px = e.clientX; py = e.clientY; caixa.setPointerCapture(e.pointerId); });
    caixa.addEventListener('pointermove', function (e) {
        if (!arrastando) return;
        alvoY += (e.clientX - px) * 0.009;
        rotX = Math.max(-0.22, Math.min(0.45, rotX + (e.clientY - py) * 0.005));
        px = e.clientX; py = e.clientY; pedir();
    });
    ['pointerup', 'pointercancel'].forEach(function (ev) { caixa.addEventListener(ev, function () { arrastando = false; }); });

    function redimensionar() {
        var r = caixa.getBoundingClientRect();
        if (!r.width || !r.height) return;
        renderer.setSize(r.width, r.height, false);
        camera.aspect = r.width / r.height;
        camera.updateProjectionMatrix();
    }
    if ('ResizeObserver' in window) new ResizeObserver(function () { redimensionar(); pedir(); }).observe(caixa);

    var suave = function (t) { return 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3); };
    var raf = 0, visivel = true;

    function quadro(agora) {
        raf = 0;
        var t = (agora - inicioMontagem) / 1000;
        pecas.forEach(function (p, idx) {
            var k = suave((t - 0.15 - idx * 0.18) / 0.55);
            p.position.y = p.userData.base.y + (1 - k) * 26;
            p.visible = k > 0;
        });
        cabos.forEach(function (c, idx) { c.visible = t > 0.9 + idx * 0.12; });
        placaNome.material.opacity = suave((t - 1.35) / 0.55);

        // Animação do pacote Ping / Ondas da Rádio
        if (pingInicio > 0) {
            var tp = (agora - pingInicio) / 1000;
            if (!roteadorLigado) {
                // Bate na porta Fa0/1 do roteador (-6) e some
                if (tp < 1.2) {
                    pacote.visible = true;
                    pacoteMat.color.set(0xe85d5d);
                    pacote.position.set(-32 + Math.min(1, tp / 0.9) * 26, 2.2, -2);
                } else {
                    pacote.visible = false;
                    pingInicio = -1;
                }
            } else if (radioNoAr) {
                var ciclo = (tp % 2.4) / 2.4;
                var ida = ciclo < 0.5 ? ciclo * 2 : (1 - ciclo) * 2;
                pacote.visible = true;
                pacoteMat.color.set(ciclo < 0.5 ? 0xf0a067 : 0x7fd39c);
                pacote.position.set(-32 + ida * 64, 2.4 + Math.sin(ida * Math.PI) * 1.4, -2);
                ondas.forEach(function (a, idx) {
                    var ph = ((tp * 0.8 + idx * 0.33) % 1);
                    var sc = 0.6 + ph * 2.1;
                    a.scale.set(sc, sc, 1);
                    a.material.opacity = (1 - ph) * 0.75;
                });
            } else {
                pacote.visible = false;
            }
        } else {
            pacote.visible = false;
        }

        if (!arrastando && !calmo()) alvoY += 0.0018;
        rotY += (alvoY - rotY) * 0.14;
        raiz.rotation.set(rotX, rotY, 0);
        renderer.render(cena, camera);

        var animando = t < 2.5 || pingInicio > 0 || radioNoAr || Math.abs(alvoY - rotY) > 0.001 || !calmo();
        if (visivel && animando) pedir();
    }
    function pedir() { if (!raf && visivel) raf = requestAnimationFrame(quadro); }
    if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (es) { visivel = es[0].isIntersecting; if (visivel) pedir(); }).observe(caixa);
    }
    document.addEventListener('visibilitychange', function () { visivel = !document.hidden; if (visivel) pedir(); });

    atualizarStatus();
    redimensionar();
    pedir();
})();
