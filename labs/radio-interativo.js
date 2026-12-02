/* Recursos interativos da Atividade Avaliativa · Rádio Comunitária Marajó:
   1. Clique-para-copiar nos endereços da ficha-resumo
   2. Siglas interativas com balão flutuante + Glossário visual em gaveta com filtros */
(function () {
    'use strict';
    var $ = function (s, r) { return (r || document).querySelector(s); };
    var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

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
        'SSID': 'Nome da rede Wi-Fi. O notebook só se conecta se o nome for igual ao do roteador.',
        'WPA2-PSK': 'Tipo de proteção do Wi-Fi com senha compartilhada: quem não sabe a senha não entra.',
        'DHCP': 'Serviço que entrega o endereço IP automaticamente, sem digitar nada no aparelho.',
        'Check Results': 'Botão na janela da atividade do Packet Tracer que mostra sua porcentagem e quais itens já foram cumpridos.'
    };

    var IGNORAR = 'svg, code, kbd, abbr, script, style, .marca, .menu, .rodape-serigrafia, .titulo-secao, .numero-vazado, summary, input, button, .ficha-resumo, .glossario-gaveta, .alvo-passo, .tela-pt, .pt-form, .pt-ui, .pt-porta, .pt-aba, .pt-chk, .pt-radio, .pt-btn, .pt-botao';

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
            termo: 'Subnet Mask', cat: 'enderecos', etiqueta: '255.255.255.0',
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
})();
