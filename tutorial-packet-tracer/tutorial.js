/* Tutorial do Packet Tracer: abas dos equipamentos, imagem ampliada, botão copiar e siglas.
   Tema, menu, conforto e divisores vêm de ../script.js. */
(function () {
    'use strict';
    var $ = function (s, r) { return (r || document).querySelector(s); };
    var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

    /* abas PC / Roteador / Servidor (setas do teclado trocam) */
    var abas = $$('.tt-abas [role="tab"]');
    function escolher(aba, focar) {
        abas.forEach(function (a) {
            var sel = a === aba;
            a.setAttribute('aria-selected', String(sel));
            a.tabIndex = sel ? 0 : -1;
            document.getElementById(a.getAttribute('aria-controls')).hidden = !sel;
        });
        if (focar) aba.focus();
    }
    abas.forEach(function (a, i) {
        a.addEventListener('click', function () { escolher(a); });
        a.addEventListener('keydown', function (e) {
            var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
            if (d) { e.preventDefault(); escolher(abas[(i + d + abas.length) % abas.length], true); }
        });
    });

    /* toque numa captura para ver em tamanho real */
    var zoom = $('#tt-zoom');
    if (zoom && zoom.showModal) {
        $$('img[data-ampliar]').forEach(function (img) {
            img.tabIndex = 0;
            img.setAttribute('role', 'button');
            var abrir = function () { $('img', zoom).src = img.currentSrc || img.src; $('img', zoom).alt = img.alt; zoom.showModal(); };
            img.addEventListener('click', abrir);
            img.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } });
        });
        zoom.addEventListener('click', function () { zoom.close(); });
    }

    /* botão copiar dos terminais */
    $$('.tt-copiar').forEach(function (b) {
        b.addEventListener('click', function () {
            var ok = function () { b.textContent = 'copiado'; setTimeout(function () { b.textContent = 'copiar'; }, 1800); };
            if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.copiar).then(ok, function () {});
        });
    });

    /* siglas: lista única; marca no texto corrido (fora de código, terminais e imagens) e monta o glossário */
    var SIGLAS = {
        'IP': 'Internet Protocol: o endereço de um equipamento na rede',
        'IPv4': 'versão 4 do IP, escrita como quatro números (192.168.0.1)',
        'DHCP': 'Dynamic Host Configuration Protocol: entrega IP automaticamente',
        'DNS': 'Domain Name System: troca nomes (www.site.com) por IP',
        'HTTP': 'HyperText Transfer Protocol: o protocolo das páginas web',
        'ICMP': 'Internet Control Message Protocol: o protocolo do ping',
        'ARP': 'Address Resolution Protocol: descobre o endereço físico (MAC) a partir do IP',
        'PDU': 'Protocol Data Unit: o pacote que viaja pela rede',
        'URL': 'o endereço digitado no navegador',
        'CLI': 'Command Line Interface: configuração por comandos (não usamos)',
        'UTP': 'Unshielded Twisted Pair: cabo de par trançado sem blindagem',
        'pka': 'arquivo de atividade do Packet Tracer, que confere sozinho o que você fez',
        'gateway': 'a porta do roteador por onde o PC sai para outras redes',
        'máscara': 'diz qual parte do IP é a rede e qual é o equipamento (ex.: 255.255.255.0)',
        'pool': 'a faixa de endereços que o DHCP pode entregar'
    };
    var R = window.Redes;
    if (R && R.marcarSiglas) {
        var andar = document.createTreeWalker($('main'), NodeFilter.SHOW_TEXT, {
            acceptNode: function (n) {
                return n.parentElement.closest('code, pre, kbd, abbr, .tt-terminal, figure, h1, h2, .numero-vazado, script, .tt-glossario, .tt-abas, a')
                    ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
            }
        });
        var nos = [];
        while (andar.nextNode()) nos.push(andar.currentNode);
        nos.forEach(function (n) {
            var partes = R.marcarSiglas(n.nodeValue, SIGLAS);
            if (partes.length < 2) return;
            var frag = document.createDocumentFragment();
            partes.forEach(function (p) {
                if (p.texto) { frag.appendChild(document.createTextNode(p.texto)); return; }
                var ab = document.createElement('abbr');
                ab.title = p.significado; ab.tabIndex = 0; ab.textContent = p.termo;
                frag.appendChild(ab);
            });
            n.parentNode.replaceChild(frag, n);
        });
    }
    var lista = $('#tt-glossario');
    if (lista) Object.keys(SIGLAS).sort(function (a, b) { return a.localeCompare(b, 'pt'); }).forEach(function (k) {
        var d = document.createElement('div');
        var dt = document.createElement('dt'); dt.textContent = k;
        var dd = document.createElement('dd'); dd.textContent = SIGLAS[k];
        d.appendChild(dt); d.appendChild(dd); lista.appendChild(d);
    });
})();
