/*
 * script.js · interface do portal de Redes de Computadores
 * A lógica (modelo OSI e cabo UTP) está em logica.js (window.Redes).
 * Tudo aqui se protege contra elementos ausentes: o mesmo arquivo pode
 * ser usado por subpáginas.
 */
(function () {
    'use strict';
    var R = window.Redes;
    var html = document.documentElement;
    var $ = function (s, r) { return (r || document).querySelector(s); };
    var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
    function calmo() { return html.dataset.calmo === 'sim'; }
    function salvar(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* navegador sem armazenamento */ } }

    /* ---------- tema (botão do topo e chave do painel) ----------
       Durante a troca, as transições de cor ficam desligadas (html.sem-transicao) e há uma trava:
       sem isso a troca parecia precisar de dois cliques. */
    var trocandoTema = false;
    function sincronizarTema() {
        var escuro = html.dataset.tema === 'escuro';
        var b = $('#botao-tema');
        if (b) {
            b.setAttribute('aria-pressed', String(escuro));
            b.setAttribute('aria-label', escuro ? 'Ativar modo claro' : 'Ativar modo escuro');
        }
        $$('.chave[data-ajuste="tema"]').forEach(function (c) { c.setAttribute('aria-pressed', String(escuro)); });
    }
    function definirTema(escuro, ev) {
        if (trocandoTema) return;
        var aplicar = function () {
            html.dataset.tema = escuro ? 'escuro' : 'claro';
            salvar('rc:tema', html.dataset.tema);
            sincronizarTema();
        };
        if (!document.startViewTransition || calmo()) { aplicar(); return; }
        trocandoTema = true;
        html.classList.add('sem-transicao');
        var b = $('#botao-tema'), r = b ? b.getBoundingClientRect() : { left: innerWidth - 40, top: 30, width: 0, height: 0 };
        var x = (ev && ev.clientX) || r.left + r.width / 2, y = (ev && ev.clientY) || r.top + r.height / 2;
        var raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
        var vt = document.startViewTransition(aplicar);
        vt.ready.then(function () {
            html.animate({ clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + raio + 'px at ' + x + 'px ' + y + 'px)'] },
                { duration: 600, easing: 'cubic-bezier(0.16,1,0.3,1)', pseudoElement: '::view-transition-new(root)' });
        }).catch(function () {});
        vt.finished.finally(function () { html.classList.remove('sem-transicao'); trocandoTema = false; });
    }
    (function () {
        var b = $('#botao-tema');
        sincronizarTema();
        if (b) b.addEventListener('click', function (ev) { definirTema(html.dataset.tema !== 'escuro', ev); });
    })();

    /* ---------- menu móvel (abre em círculo) ---------- */
    (function () {
        var menu = $('#menu'), botao = $('#botao-menu');
        if (!menu || !botao) return;
        function abrir(on) {
            menu.classList.toggle('aberto', on);
            botao.setAttribute('aria-expanded', String(on));
            botao.setAttribute('aria-label', on ? 'Fechar menu' : 'Abrir menu');
            html.style.overflow = on ? 'hidden' : '';
        }
        botao.addEventListener('click', function () { abrir(!menu.classList.contains('aberto')); });
        menu.addEventListener('click', function (e) { if (e.target.closest('a')) abrir(false); });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && menu.classList.contains('aberto')) { abrir(false); botao.focus(); }
        });
    })();

    /* ---------- painel de conforto ---------- */
    (function () {
        var botao = $('#botao-conforto'), painel = $('#painel-conforto');
        if (!botao || !painel) return;
        var estado = {
            calmo: function () { return html.dataset.calmo === 'sim'; },
            texto: function () { return html.dataset.texto === 'maior'; },
            tema: function () { return html.dataset.tema === 'escuro'; }
        };
        var aplicar = {
            calmo: function (on) { html.dataset.calmo = on ? 'sim' : 'nao'; salvar('rc:calmo', html.dataset.calmo); atualizarCenas(); },
            texto: function (on) { html.dataset.texto = on ? 'maior' : 'normal'; salvar('rc:texto', html.dataset.texto); },
            tema: function (on) { definirTema(on); }
        };
        function sincronizar() {
            $$('.chave', painel).forEach(function (c) { c.setAttribute('aria-pressed', String(estado[c.dataset.ajuste]())); });
        }
        function abrir(on) {
            painel.hidden = !on;
            botao.setAttribute('aria-expanded', String(on));
            if (on) { sincronizar(); $('.chave', painel).focus(); }
        }
        botao.addEventListener('click', function () { abrir(painel.hidden); });
        $$('.chave', painel).forEach(function (c) {
            c.addEventListener('click', function () {
                var k = c.dataset.ajuste;
                aplicar[k](!estado[k]());
                sincronizar();
            });
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && !painel.hidden) { abrir(false); botao.focus(); }
        });
        document.addEventListener('click', function (e) {
            if (!painel.hidden && !painel.contains(e.target) && !botao.contains(e.target)) abrir(false);
        });
    })();

    /* ---------- rota (traceroute): salto atual, pacote que viaja, rótulo do topo ---------- */
    var cenas = $$('[data-cena]');
    var conexoes = $$('[data-conexao]');
    var rota = $('#rota');
    var saltos = rota ? $$('a[data-salto]', rota) : [];
    var secoes = saltos.map(function (a) { return $(a.getAttribute('href')); });
    var listaRota = rota ? $('ol', rota) : null;
    var topoSalto = $('#topo-salto'), topoNome = $('#topo-nome');
    var largo = window.matchMedia('(min-width: 1180px)');

    function atualizarCenas() {
        var vh = window.innerHeight;
        cenas.forEach(function (s) {
            var palco = s.classList.contains('secao-palco');
            var alvo = palco ? s : s.firstElementChild;
            var p = (vh - s.getBoundingClientRect().top) / (vh * 0.35);
            p = Math.max(0, Math.min(1, p));
            if (calmo() || p >= 1) { alvo.style.clipPath = alvo.style.transform = alvo.style.opacity = ''; return; }
            var q = 1 - p;
            alvo.style.clipPath = palco
                ? 'inset(' + (4 * q) + '% ' + (5 * q) + '% 0% ' + (5 * q) + '% round ' + (28 + 20 * q) + 'px)'
                : 'inset(' + (3 * q) + '% ' + (2 * q) + '% 0% ' + (2 * q) + '% round ' + (40 * q) + 'px)';
            alvo.style.transform = 'translateY(' + (48 * q) + 'px)';
            alvo.style.opacity = String(0.7 + 0.3 * Math.min(1, p / 0.4));
        });
        // plugue desce até encaixar quando a conexão passa de ~75% da tela
        conexoes.forEach(function (c) {
            var t = c.getBoundingClientRect().top;
            var p = calmo() ? 1 : Math.max(0, Math.min(1, (vh * 0.95 - t) / (vh * 0.25)));
            c.style.setProperty('--p', p.toFixed(3));
            c.classList.toggle('encaixado', p >= 0.98);
        });
    }

    function atualizarRota() {
        if (!rota || !secoes.length) return;
        var marco = window.innerHeight * 0.35;
        var atual = 0, frac = 0;
        for (var i = 0; i < secoes.length; i++) {
            if (secoes[i] && secoes[i].getBoundingClientRect().top <= marco) atual = i;
        }
        var s = secoes[atual], prox = secoes[atual + 1];
        if (s && prox) {
            var a = s.getBoundingClientRect().top, b = prox.getBoundingClientRect().top;
            frac = Math.max(0, Math.min(1, (marco - a) / Math.max(1, b - a)));
        }
        if (html.scrollHeight - window.innerHeight - window.scrollY < 4) { atual = secoes.length - 1; frac = 0; }

        saltos.forEach(function (lk, i) {
            lk.setAttribute('aria-current', String(i === atual));
            lk.classList.toggle('passou', i < atual);
        });

        // posição do pacote entre o nó atual e o próximo
        var nos = saltos.map(function (lk) { return $('.rota-no', lk); });
        var base = listaRota.getBoundingClientRect();
        var r1 = nos[atual].getBoundingClientRect();
        var r2 = nos[Math.min(atual + 1, nos.length - 1)].getBoundingClientRect();
        if (largo.matches) {
            var y1 = r1.top + r1.height / 2 - base.top, y2 = r2.top + r2.height / 2 - base.top;
            var y = y1 + (y2 - y1) * frac;
            rota.style.setProperty('--rota-y', Math.max(0, y - 8).toFixed(1) + 'px');
            rota.style.setProperty('--pac-y', (y - 5).toFixed(1) + 'px');
        } else {
            var x0 = nos[0].getBoundingClientRect().left;
            var x1 = r1.left - x0, x2 = r2.left - x0;
            var rx = x1 + (x2 - x1) * frac;
            rota.style.setProperty('--rota-x', rx.toFixed(1) + 'px');
            var rr = rota.getBoundingClientRect(), n0 = nos[0].getBoundingClientRect();
            rota.style.setProperty('--pac-x', (n0.left + n0.width / 2 - rr.left - 5 + rx).toFixed(1) + 'px');
        }
        var cores = ['#f0a067', '#7fd6ff', '#7fd39c', '#7fb2f0', '#d6a682'];
        var pac = $('#rota-pacote');
        if (pac) { pac.style.background = cores[atual]; pac.style.boxShadow = '0 0 12px ' + cores[atual]; }

        if (topoSalto) topoSalto.textContent = 'salto ' + (atual + 1) + ' de ' + saltos.length;
        if (topoNome) topoNome.textContent = $('.rota-nome', saltos[atual]).textContent.toLowerCase();
    }

    /* ---------- divisores: cabo que se desenha com a tomada da próxima seção no meio ---------- */
    var divisores = $$('.divisor');
    divisores.forEach(function (d) {
        // fio fino que cresce do centro + corte do cabo UTP (8 vias T568B) no meio + pulso de luz
        d.innerHTML = '<span class="div-fio div-esq"><i class="div-pulso"></i></span><span class="div-corte"></span><span class="div-fio div-dir"><i class="div-pulso"></i></span>';
    });
    if ('IntersectionObserver' in window) {
        var obsDiv = new IntersectionObserver(function (es) {
            es.forEach(function (e) {
                if (e.isIntersecting) e.target.classList.add('visivel');
                e.target.classList.toggle('na-tela', e.isIntersecting); // o pulso só corre enquanto aparece
            });
        }, { rootMargin: '0px 0px -12% 0px' });
        divisores.forEach(function (d) { obsDiv.observe(d); });
    } else divisores.forEach(function (d) { d.classList.add('visivel'); });

    var barraLeitura = $('#progresso-barra');
    var linksMenu = $$('#menu a').filter(function (a) { return a.getAttribute('href').charAt(0) === '#'; });
    var secoesMenu = linksMenu.map(function (a) { return $(a.getAttribute('href')); });
    function atualizarMenu() {
        if (barraLeitura) {
            var total = html.scrollHeight - window.innerHeight;
            barraLeitura.style.transform = 'scaleX(' + (total > 0 ? window.scrollY / total : 0) + ')';
        }
        var atual = -1;
        secoesMenu.forEach(function (sec, i) { if (sec && sec.getBoundingClientRect().top < window.innerHeight * 0.4) atual = i; });
        linksMenu.forEach(function (a, i) { if (i === atual) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    }

    var topoEl = $('#topo'), ultimoY = window.scrollY;
    var saltosTrace = $$('.traceroute li');
    function aoRolar() {
        atualizarCenas(); atualizarRota(); atualizarMenu();
        var y = window.scrollY;
        var painelAberto = $('#painel-conforto') && !$('#painel-conforto').hidden;
        var menuAberto = $('#menu') && $('#menu').classList.contains('aberto');
        if (topoEl) topoEl.classList.toggle('escondido', !calmo() && !painelAberto && !menuAberto && y > ultimoY && y > 400);
        if (topoEl) topoEl.classList.toggle('rolou', y > 10);
        ultimoY = y;
        saltosTrace.forEach(function (li) { li.classList.toggle('ativa', li.getBoundingClientRect().top < window.innerHeight * 0.75); });
    }
    var pedido = false;
    window.addEventListener('scroll', function () {
        if (pedido) return;
        pedido = true;
        requestAnimationFrame(function () { pedido = false; aoRolar(); });
    }, { passive: true });
    window.addEventListener('resize', aoRolar);
    aoRolar();

    /* ---------- revelação em cascata ---------- */
    (function () {
        var grupos = ['.boot > li', '.avisos > li', '.traceroute > li', '.mural-lado > *', '.aula-item', '.biblio > li', '.instrumentos > li', '.mapa-unidades > li'];
        var itens = [];
        grupos.forEach(function (g) {
            $$(g).forEach(function (el, i) { el.classList.add('revelar'); el.style.setProperty('--i', i); itens.push(el); });
        });
        if (!('IntersectionObserver' in window)) { itens.forEach(function (el) { el.classList.add('visivel'); }); return; }
        var obs = new IntersectionObserver(function (entradas) {
            entradas.forEach(function (e) {
                if (e.isIntersecting) { e.target.classList.add('visivel'); obs.unobserve(e.target); }
            });
        }, { rootMargin: '0px 0px -8% 0px' });
        itens.forEach(function (el) { obs.observe(el); });
    })();

    /* ---------- cortina: marca a visita da sessão ---------- */
    try { sessionStorage.setItem('rc:visitado', '1'); } catch (e) { /* sem armazenamento */ }

    /* ---------- títulos palavra a palavra (máscara) ---------- */
    (function () {
        var titulos = $$('[data-palavras]');
        titulos.forEach(function (t) {
            var texto = t.textContent.replace(/\s+/g, ' ').trim();
            t.setAttribute('aria-label', texto);
            t.textContent = '';
            texto.split(' ').forEach(function (p, i) {
                var m = document.createElement('span'); m.className = 'palavra'; m.setAttribute('aria-hidden', 'true');
                var d = document.createElement('span'); d.textContent = p; d.style.setProperty('--i', i);
                m.appendChild(d); t.appendChild(m); t.appendChild(document.createTextNode(' '));
            });
        });
        if (!('IntersectionObserver' in window)) { titulos.forEach(function (t) { t.classList.add('visivel'); }); return; }
        var obs = new IntersectionObserver(function (es) {
            es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('visivel'); obs.unobserve(e.target); } });
        }, { rootMargin: '0px 0px -8% 0px' });
        titulos.forEach(function (t) { obs.observe(t); });
    })();

    /* ---------- cursor deslizante dos filtros ---------- */
    function posicionarCursor(grupo) {
        var cursor = $('.seletor-cursor', grupo), b = $('.filtro[aria-pressed="true"]', grupo);
        if (!cursor || !b) return;
        cursor.style.width = b.offsetWidth + 'px';
        cursor.style.height = b.offsetHeight + 'px';
        cursor.style.transform = 'translate(' + b.offsetLeft + 'px, ' + b.offsetTop + 'px)';
    }
    $$('.seletor').forEach(function (g) {
        posicionarCursor(g);
        window.addEventListener('resize', function () { posicionarCursor(g); });
        if (document.fonts) document.fonts.ready.then(function () { posicionarCursor(g); });
    });

    /* ---------- filtros (vitrine e biblioteca) ---------- */
    $$('.filtros').forEach(function (grupo) {
        var alvo = $(grupo.dataset.filtroAlvo);
        if (!alvo) return;
        var botoes = $$('.filtro', grupo);
        botoes.forEach(function (b) {
            b.addEventListener('click', function () {
                var f = b.dataset.filtro;
                botoes.forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
                posicionarCursor(grupo);
                $$('[data-tipo]', alvo).forEach(function (item) {
                    var tipos = item.dataset.tipo.split(' ');
                    item.hidden = !(f === 'todos' || tipos.indexOf(f) >= 0);
                    if (!item.hidden) item.classList.add('visivel');
                });
            });
        });
    });

    /* ---------- abas genéricas (teclado: setas, Home, End) ---------- */
    function ligarAbas(lista, aoTrocar) {
        if (!lista) return null;
        var abas = $$('[role="tab"]', lista);
        function selecionar(aba, focar) {
            abas.forEach(function (a) {
                var sel = a === aba;
                a.setAttribute('aria-selected', String(sel));
                a.tabIndex = sel ? 0 : -1;
                var painel = document.getElementById(a.getAttribute('aria-controls'));
                if (painel) painel.hidden = !sel;
            });
            if (focar) aba.focus();
            if (aoTrocar) aoTrocar(aba);
        }
        abas.forEach(function (a, i) {
            a.addEventListener('click', function () { selecionar(a); });
            a.addEventListener('keydown', function (e) {
                var n = null;
                if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = abas[(i + 1) % abas.length];
                if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = abas[(i - 1 + abas.length) % abas.length];
                if (e.key === 'Home') n = abas[0];
                if (e.key === 'End') n = abas[abas.length - 1];
                if (n) { e.preventDefault(); selecionar(n, true); }
            });
        });
        return { abas: abas, selecionar: selecionar };
    }

    /* ---------- aulas: abas por unidade (lembra a última aberta) ---------- */
    (function () {
        var abas = ligarAbas($('#aulas .abas'), function (aba) { salvar('rc:unidade', aba.id); });
        if (!abas) return;
        var salva = null;
        try { salva = localStorage.getItem('rc:unidade'); } catch (e) { /* sem armazenamento */ }
        var aba = salva && document.getElementById(salva);
        if (aba && abas.abas.indexOf(aba) >= 0) abas.selecionar(aba);
    })();

    /* ---------- copiar código da Sala de Aula ---------- */
    (function () {
        var b = $('#copiar-codigo'), cod = $('#codigo-sala'), st = $('#copiar-status');
        if (!b || !cod) return;
        b.addEventListener('click', function () {
            var ok = function () { b.textContent = 'Copiado ✓'; if (st) st.textContent = 'Código copiado.'; setTimeout(function () { b.textContent = 'Copiar código'; }, 2200); };
            if (navigator.clipboard) navigator.clipboard.writeText(cod.textContent).then(ok, function () { b.textContent = 'Selecione e copie'; });
            else b.textContent = 'Selecione e copie';
        });
    })();

    /* ---------- laboratório: envio pelas camadas OSI ---------- */
    (function () {
        var raiz = $('#lab-envio');
        if (!raiz || !R) return;
        var entrada = $('#envio-texto'), pilha = $('#pilha-osi'), env = $('#envelope'),
            pdu = $('#envelope-pdu'), explica = $('#envelope-explica'), status = $('#envio-status'),
            bAv = $('#envio-avancar'), bVo = $('#envio-voltar'), bRe = $('#envio-reiniciar');
        var passo = -1; // -1 = mensagem ainda no aplicativo; 0..6 = camadas 7..1
        var dados;

        R.CAMADAS.forEach(function (c) {
            var li = document.createElement('li');
            li.innerHTML = '<span class="num"><span>' + c.n + '</span></span><span class="nome">' + c.nome + '</span>';
            li.title = c.nome;
            pilha.appendChild(li);
        });
        var itens = $$('li', pilha);

        function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

        function desenhar(animar) {
            dados = R.encapsular(entrada.value);
            itens.forEach(function (li, i) {
                li.classList.toggle('feita', i < passo);
                li.classList.toggle('atual', i === passo);
                if (i === passo) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
            });

            var p = passo >= 0 ? dados.passos[passo] : null;
            var partes = [];
            if (p && p.n === 1) {
                var b = p.bits;
                partes.push('<p class="bits">' + b.grupos.join(' ') + (b.cortado ? ' … (' + b.total + ' bytes no total)' : '') + '</p>');
            } else {
                // cabeçalhos da camada mais baixa (externa) para a mais alta
                for (var i = passo; i >= 0; i--) {
                    var c = dados.passos[i].cabecalho;
                    if (!c) continue;
                    partes.push('<span class="peca peca-' + dados.passos[i].n + (animar && i === passo ? ' nova' : '') + '"><b>' + esc(c.rotulo) + '</b>' + esc(c.valor) + '</span>');
                }
                partes.push('<span class="peca peca-dados"><b>dados</b>' + esc(dados.mensagem) + '</span>');
                if (passo >= 5) partes.push('<span class="peca peca-fcs' + (animar && passo === 5 ? ' nova' : '') + '"><b>final</b>FCS</span>');
            }
            env.innerHTML = partes.join('');

            if (!p) {
                pdu.innerHTML = 'No aplicativo · <b>Dados</b>';
                explica.textContent = 'Sua mensagem está pronta para sair. Toque em “Descer uma camada”.';
            } else {
                pdu.innerHTML = 'Camada ' + p.n + ' · ' + p.nome + ' · <b>' + p.pdu + '</b>';
                explica.textContent = p.funcao + (p.n === 1 ? ' No destino, o caminho é o inverso: sobe da camada 1 até a 7.' : '');
            }
            status.textContent = p
                ? 'Camada ' + p.n + ', ' + p.nome + '. ' + (p.cabecalho ? 'Acrescentou ' + p.cabecalho.rotulo + ': ' + p.cabecalho.valor + '. ' : 'Tudo virou bits. ') + 'Agora a unidade se chama ' + p.pdu + '.'
                : 'Mensagem no aplicativo.';
            bAv.disabled = passo >= 6;
            bVo.disabled = passo < 0;
        }

        bAv.addEventListener('click', function () { if (passo < 6) { passo++; desenhar(!calmo()); } });
        bVo.addEventListener('click', function () { if (passo > -1) { passo--; desenhar(false); } });
        bRe.addEventListener('click', function () { passo = -1; desenhar(false); });
        entrada.addEventListener('input', function () { desenhar(false); });
        desenhar(false);
    })();

    /* ---------- laboratório: cabo UTP ---------- */
    var FIOS = [
        { id: 'branco-laranja', nome: 'branco-laranja', cor: '#e8823a', listra: true },
        { id: 'laranja', nome: 'laranja', cor: '#e8823a' },
        { id: 'branco-verde', nome: 'branco-verde', cor: '#3fa45b', listra: true },
        { id: 'verde', nome: 'verde', cor: '#3fa45b' },
        { id: 'branco-azul', nome: 'branco-azul', cor: '#3b74c9', listra: true },
        { id: 'azul', nome: 'azul', cor: '#3b74c9' },
        { id: 'branco-marrom', nome: 'branco-marrom', cor: '#8b5a2b', listra: true },
        { id: 'marrom', nome: 'marrom', cor: '#8b5a2b' }
    ];
    (function () {
        var caixaFios = $('#fios'), conector = $('#conector');
        if (!caixaFios || !conector || !R) return;
        var resultado = $('#cabo-resultado'), dica = $('#dica-ordem'), bDica = $('#cabo-dica'),
            pontaB = $('#ponta-b'), selB = $('#ponta-b-padrao'), tipoB = $('#ponta-b-tipo');
        var seq = [null, null, null, null, null, null, null, null];
        var porId = {};
        FIOS.forEach(function (f) { porId[f.id] = f; });

        function padrao() { var r = $('input[name="padrao"]:checked'); return r ? r.value : 'T568B'; }

        FIOS.forEach(function (f) {
            var b = document.createElement('button');
            b.type = 'button'; b.className = 'fio'; b.dataset.fio = f.id;
            b.innerHTML = '<span class="amostra' + (f.listra ? ' listrada' : '') + '" style="--cor:' + f.cor + '"></span>' + f.nome;
            b.addEventListener('click', function () {
                var i = seq.indexOf(null);
                if (i < 0) return;
                seq[i] = f.id;
                desenhar();
                var prox = $('.fio:not([disabled])', caixaFios);
                if (prox) prox.focus(); else $('#cabo-conferir').focus();
            });
            caixaFios.appendChild(b);
        });

        for (var p = 0; p < 8; p++) {
            var li = document.createElement('li');
            li.className = 'pino';
            li.innerHTML = '<button type="button" data-pino="' + p + '"></button><span>' + (p + 1) + '</span>';
            conector.appendChild(li);
        }
        $$('button', conector).forEach(function (b) {
            b.addEventListener('click', function () {
                var i = +b.dataset.pino;
                if (!seq[i]) return;
                seq[i] = null;
                desenhar();
            });
        });

        function desenhar(marcas) {
            $$('button', conector).forEach(function (b, i) {
                var f = seq[i] ? porId[seq[i]] : null;
                b.className = f ? 'cheio' + (f.listra ? ' listrada' : '') : '';
                b.style.setProperty('--cor', f ? f.cor : 'transparent');
                b.setAttribute('aria-label', 'Pino ' + (i + 1) + ': ' + (f ? f.nome + ' (toque para tirar)' : 'vazio'));
                if (marcas) b.classList.add(marcas.erros.indexOf(i) >= 0 ? 'erro' : (f ? 'certo' : 'x'));
            });
            $$('.fio', caixaFios).forEach(function (b) { b.disabled = seq.indexOf(b.dataset.fio) >= 0; });
            if (!marcas) { resultado.innerHTML = ''; pontaB.hidden = true; }
        }

        function mostrarDica() {
            var on = bDica.getAttribute('aria-pressed') === 'true';
            dica.hidden = !on;
            dica.innerHTML = R.PADROES[padrao()].map(function (c) { return '<li>' + c + '</li>'; }).join('');
        }

        function atualizarPontaB() {
            var t = R.tipoCabo(seq, R.PADROES[selB.value]);
            tipoB.innerHTML = t.tipo === 'direto'
                ? '<b>Cabo direto</b> (' + t.a + ' nas duas pontas): liga computador ao switch.'
                : '<b>Cabo crossover</b> (' + t.a + ' numa ponta e ' + t.b + ' na outra): liga dois equipamentos iguais, como dois computadores.';
        }

        $('#cabo-conferir').addEventListener('click', function () {
            var v = R.verificarSequencia(seq, padrao());
            desenhar(v);
            if (!v.completa && v.erros.length === 0) {
                resultado.innerHTML = '<span class="falta">Faltam fios.</span> Preencha os 8 pinos e confira de novo.';
            } else if (v.correta) {
                resultado.innerHTML = '<span class="ok">Tudo certo!</span> Esta ponta está no padrão ' + padrao() + '.';
                pontaB.hidden = false; atualizarPontaB();
            } else {
                var pinos = v.erros.map(function (i) { return i + 1; }).join(', ');
                resultado.innerHTML = '<span class="falta">Quase.</span> Confira ' + (v.erros.length === 1 ? 'o pino ' : 'os pinos ') + pinos + '. Toque no pino para tirar o fio.';
            }
        });
        $('#cabo-limpar').addEventListener('click', function () { seq = [null, null, null, null, null, null, null, null]; desenhar(); });
        bDica.addEventListener('click', function () {
            bDica.setAttribute('aria-pressed', String(bDica.getAttribute('aria-pressed') !== 'true'));
            bDica.textContent = bDica.getAttribute('aria-pressed') === 'true' ? 'Esconder a ordem' : 'Mostrar a ordem';
            mostrarDica();
        });
        $$('input[name="padrao"]').forEach(function (r) { r.addEventListener('change', function () { desenhar(); mostrarDica(); }); });
        selB.addEventListener('change', atualizarPontaB);
        desenhar();
    })();

    /* ---------- laboratório: em qual camada? ---------- */
    (function () {
        var opcoes = $('#quiz-opcoes');
        if (!opcoes || !R) return;
        var termo = $('#quiz-termo'), prog = $('#quiz-progresso'), ret = $('#quiz-retorno'),
            bProx = $('#quiz-proximo'), bRe = $('#quiz-reiniciar');
        var lista, atual, acertos;

        R.CAMADAS.forEach(function (c) {
            var b = document.createElement('button');
            b.type = 'button'; b.className = 'opcao'; b.dataset.n = c.n;
            b.innerHTML = '<span class="num">' + c.n + '</span>' + c.nome;
            b.addEventListener('click', function () { responder(c.n, b); });
            opcoes.appendChild(b);
        });
        var botoes = $$('.opcao', opcoes);

        function iniciar() {
            lista = R.embaralhar(R.ITENS_CAMADA, Date.now() % 100000);
            atual = 0; acertos = 0; mostrar();
        }
        function mostrar() {
            var item = lista[atual];
            if (!item) {
                termo.textContent = 'Fim!';
                prog.textContent = 'Você acertou ' + acertos + ' de ' + lista.length + '.';
                ret.innerHTML = 'Quer tentar de novo? Toque em “Recomeçar”.';
                botoes.forEach(function (b) { b.disabled = true; b.className = 'opcao'; });
                bProx.disabled = true;
                return;
            }
            termo.textContent = item.termo;
            prog.textContent = 'Item ' + (atual + 1) + ' de ' + lista.length + ' · ' + acertos + (acertos === 1 ? ' acerto' : ' acertos');
            ret.innerHTML = '';
            botoes.forEach(function (b) { b.disabled = false; b.className = 'opcao'; });
            bProx.disabled = true;
        }
        function responder(n, botao) {
            var r = R.conferirCamada(lista[atual], n);
            if (r.certo) acertos++;
            botoes.forEach(function (b) {
                b.disabled = true;
                if (+b.dataset.n === r.correta) b.classList.add('certa');
            });
            if (!r.certo) botao.classList.add('errada');
            ret.innerHTML = '<b>' + (r.certo ? 'Isso mesmo!' : 'É a camada ' + r.correta + ' · ' + R.camada(r.correta).nome + '.') + '</b>' + r.porque;
            prog.textContent = 'Item ' + (atual + 1) + ' de ' + lista.length + ' · ' + acertos + (acertos === 1 ? ' acerto' : ' acertos');
            bProx.disabled = false;
            bProx.focus();
        }
        bProx.addEventListener('click', function () { atual++; mostrar(); });
        bRe.addEventListener('click', iniciar);
        iniciar();
    })();

    /* ---------- bancadas: abas do laboratório; #lab-... na URL abre a bancada certa ---------- */
    (function () {
        var abas = ligarAbas($('#laboratorio .abas'));
        if (!abas) return;
        function abrirPorEndereco() {
            var id = location.hash.slice(1);
            if (!/^lab-/.test(id)) return;
            var aba = abas.abas.filter(function (a) { return a.getAttribute('aria-controls') === id; })[0];
            if (!aba) return;
            abas.selecionar(aba);
            var sec = $('#laboratorio');
            if (sec) sec.scrollIntoView({ behavior: calmo() ? 'auto' : 'smooth', block: 'start' });
        }
        // links internos para #lab-... (ex.: "treinar na bancada")
        $$('a[href^="#lab-"]').forEach(function (a) {
            a.addEventListener('click', function (e) {
                e.preventDefault();
                history.replaceState(null, '', a.getAttribute('href'));
                abrirPorEndereco();
            });
        });
        window.addEventListener('hashchange', abrirPorEndereco);
        abrirPorEndereco();
    })();

    /* ---------- /disciplina/: trechos do mapa proporcionais ao número de aulas ---------- */
    (function () {
        var mapa = $('#mapa-unidades');
        if (!mapa) return;
        $$('li', mapa).forEach(function (li, i) {
            var n = $$('.aula-item', document.getElementById(li.dataset.unidade) || document).length;
            li.style.setProperty('--aulas', n || 1);
            li.style.setProperty('--i', i);
            var q = document.createElement('small');
            q.textContent = n + (n === 1 ? ' aula' : ' aulas');
            $('a', li).appendChild(q);
        });
        if (!('IntersectionObserver' in window)) { mapa.classList.add('visivel'); return; }
        new IntersectionObserver(function (es, o) {
            if (es[0].isIntersecting) { mapa.classList.add('visivel'); o.disconnect(); }
        }, { rootMargin: '0px 0px -10% 0px' }).observe(mapa);
    })();

    /* ---------- painel de conexão (Packet Tracer): cada porta mostra a ficha do laboratório ---------- */
    ligarAbas($('.patch-frente'));

    /* ---------- bancada: teste de ping ao vivo ----------
       Mede o tempo de ida e volta de pedidos HEAD ao próprio servidor do portal (sem cache). */
    (function () {
        var botao = $('#ping-medir');
        if (!botao || !R) return;
        var barras = $('#ping-barras'), ponteiro = $('#medidor-ponteiro'), veredito = $('#ping-veredito');
        var campos = { media: $('#ping-media'), min: $('#ping-min'), max: $('#ping-max'), jitter: $('#ping-jitter') };
        var medindo = false;
        function ms(v) { return Math.round(v).toLocaleString('pt-BR') + ' ms'; }
        function girar(v) {
            // -90° (0 ms) até +90° (400 ms ou mais)
            if (ponteiro) ponteiro.style.transform = 'rotate(' + (-90 + 180 * R.ponteiroMedidor(v)) + 'deg)';
        }
        function medirUm() {
            var t0 = performance.now();
            var url = (location.pathname.replace(/[^/]*$/, '') || '/') + 'logica.js?ping=' + Date.now() + Math.random();
            return fetch(url, { method: 'HEAD', cache: 'no-store' })
                .then(function () { return performance.now() - t0; })
                .catch(function () { return null; });
        }
        botao.addEventListener('click', function () {
            if (medindo) return;
            medindo = true; botao.disabled = true; botao.textContent = 'Medindo…';
            barras.innerHTML = '';
            veredito.textContent = 'Enviando 10 pedidos…';
            var tempos = [], i = 0;
            (function proximo() {
                if (i >= 10) return terminar();
                medirUm().then(function (t) {
                    i++;
                    var li = document.createElement('li');
                    if (t === null) { li.className = 'perdido'; li.title = 'sem resposta'; }
                    else {
                        tempos.push(t);
                        li.style.setProperty('--h', Math.max(6, R.ponteiroMedidor(t) * 100) + '%');
                        li.title = ms(t);
                        girar(t);
                        campos.media.textContent = Math.round(t);
                    }
                    barras.appendChild(li);
                    setTimeout(proximo, calmo() ? 0 : 180);
                });
            })();
            function terminar() {
                var e = R.estatisticasPing(tempos);
                medindo = false; botao.disabled = false; botao.textContent = 'Medir de novo';
                if (!e) { veredito.textContent = 'Sem resposta. Confira se você está conectado.'; return; }
                campos.media.textContent = Math.round(e.media);
                campos.min.textContent = ms(e.min);
                campos.max.textContent = ms(e.max);
                campos.jitter.textContent = ms(e.jitter);
                girar(e.media);
                var perdidos = 10 - e.n;
                veredito.textContent = 'Média de ' + ms(e.media) + '. ' + e.qualidade.texto + (perdidos ? ' ' + perdidos + ' pedido(s) sem resposta.' : '');
                veredito.dataset.nivel = e.qualidade.nivel;
            }
        });
    })();

    /* ---------- subpáginas de laboratório: navegador passo a passo + verificação detalhada ---------- */
    (function () {
        var roteiro = $('[data-roteiro]');
        if (!roteiro) return;
        var chave = 'rc:lab:' + roteiro.dataset.roteiro;
        var cards = $$('.etapa-card', roteiro);
        var checks = $$('input[type="checkbox"][data-etapa]', roteiro);
        var barra = $('#lab-progresso-barra'), txt = $('#lab-progresso-texto'), bLimpar = $('#lab-progresso-limpar');
        var salvos = {};
        try { salvos = JSON.parse(localStorage.getItem(chave) || '{}'); } catch (e) { salvos = {}; }

        var etapaAtiva = 0; // índice 0..cards.length-1, ou -1 para 'todas'
        var listaEl = $('.roteiro-lista', roteiro);

        // Cria barra de navegação de etapas e painel de diagnóstico (cumprido vs pendente)
        var navEl = document.createElement('div');
        navEl.className = 'etapas-nav';
        navEl.setAttribute('role', 'tablist');
        navEl.setAttribute('aria-label', 'Navegar pelas etapas do laboratório');

        var pilulas = cards.map(function (card, idx) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'etapa-pilula';
            b.setAttribute('role', 'tab');
            b.textContent = 'Etapa ' + (idx + 1);
            b.addEventListener('click', function () { irPara(idx); });
            navEl.appendChild(b);
            return b;
        });

        var bTodas = document.createElement('button');
        bTodas.type = 'button';
        bTodas.className = 'etapa-pilula';
        bTodas.setAttribute('role', 'tab');
        bTodas.textContent = 'Ver todas (' + cards.length + ')';
        bTodas.addEventListener('click', function () { irPara(-1); });
        navEl.appendChild(bTodas);

        if (listaEl) listaEl.parentNode.insertBefore(navEl, listaEl);

        // Adiciona rodapé de ação e avanço dentro de cada card de etapa
        cards.forEach(function (card, idx) {
            var chk = $('input[type="checkbox"][data-etapa]', card);
            var numPts = $('.etapa-num', card) ? $('.etapa-num', card).textContent : ('Etapa ' + (idx + 1));
            var verif = document.createElement('div');
            verif.className = 'etapa-verificacao';

            var statusSpan = document.createElement('span');
            statusSpan.className = 'etapa-verificacao-txt';

            var acoes = document.createElement('div');
            acoes.className = 'etapa-acoes';

            if (idx > 0) {
                var bAnt = document.createElement('button');
                bAnt.type = 'button';
                bAnt.className = 'botao botao-linha botao-peq';
                bAnt.textContent = '← Etapa anterior';
                bAnt.addEventListener('click', function () { irPara(idx - 1); });
                acoes.appendChild(bAnt);
            }

            var bMarcar = document.createElement('button');
            bMarcar.type = 'button';
            bMarcar.className = 'botao botao-cheio botao-peq';
            bMarcar.addEventListener('click', function () {
                if (chk) {
                    chk.checked = true;
                    atualizar();
                }
                if (idx < cards.length - 1) irPara(idx + 1);
            });
            acoes.appendChild(bMarcar);

            verif.appendChild(statusSpan);
            verif.appendChild(acoes);
            card.appendChild(verif);
            card._statusSpan = statusSpan;
            card._bMarcar = bMarcar;
            card._numPts = numPts;
        });

        // Cria painel de verificação geral (o que foi e o que não foi cumprido em detalhes)
        var resumoEl = document.createElement('div');
        resumoEl.className = 'resumo-verificacao';
        resumoEl.innerHTML = '<h3><span>Diagnóstico de Verificação das Etapas</span><small id="resumo-contador" style="font-family:var(--fonte-mono);font-size:.82rem;color:var(--tinta-suave)"></small></h3><ul class="resumo-itens" id="resumo-itens"></ul>';
        if (listaEl) listaEl.parentNode.appendChild(resumoEl);
        var resumoLista = $('#resumo-itens', resumoEl);
        var resumoContador = $('#resumo-contador', resumoEl);

        function irPara(idx) {
            etapaAtiva = idx;
            cards.forEach(function (c, i) {
                c.hidden = !(etapaAtiva === -1 || etapaAtiva === i);
            });
            pilulas.forEach(function (p, i) {
                p.setAttribute('aria-selected', String(etapaAtiva === i));
            });
            bTodas.setAttribute('aria-selected', String(etapaAtiva === -1));
        }

        function atualizar() {
            var feitos = 0;
            var htmlResumo = [];
            checks.forEach(function (c, i) {
                var card = cards[i];
                var tituloEtapa = $('span', c.parentNode) ? $('span', c.parentNode).textContent : ('Etapa ' + (i + 1));
                if (card) {
                    card.classList.toggle('concluida', c.checked);
                    if (card._statusSpan) {
                        card._statusSpan.innerHTML = c.checked
                            ? '<b>✓ Etapa cumprida</b> · Item verificado no roteiro (' + card._numPts + ').'
                            : 'Status: <b>Pendente</b> · Execute a ação acima no Packet Tracer e valide a etapa.';
                    }
                    if (card._bMarcar) {
                        if (i < cards.length - 1) {
                            card._bMarcar.textContent = c.checked ? 'Próxima etapa →' : 'Concluir e avançar →';
                        } else {
                            card._bMarcar.textContent = c.checked ? '✓ Etapa final concluída' : 'Concluir laboratório ✓';
                        }
                    }
                }
                if (pilulas[i]) pilulas[i].classList.toggle('feita', c.checked);
                if (c.checked) feitos++;
                salvos[c.dataset.etapa] = c.checked;
                htmlResumo.push(
                    '<li class="resumo-item' + (c.checked ? ' cumprido' : '') + '">' +
                    '<i>' + (c.checked ? '✓' : (i + 1)) + '</i>' +
                    '<div><b style="display:block;color:var(--tinta)">' + (c.checked ? 'Cumprido: ' : 'Pendente: ') + 'Etapa ' + (i + 1) + '</b>' +
                    '<span>' + tituloEtapa + '</span></div></li>'
                );
            });
            try { localStorage.setItem(chave, JSON.stringify(salvos)); } catch (e) { /* sem armazenamento */ }
            var pct = checks.length ? Math.round((feitos / checks.length) * 100) : 0;
            if (barra) barra.style.width = pct + '%';
            if (txt) txt.textContent = feitos + ' de ' + checks.length + ' etapas cumpridas (' + pct + '%)';
            if (resumoLista) resumoLista.innerHTML = htmlResumo.join('');
            if (resumoContador) resumoContador.textContent = feitos + '/' + checks.length + ' cumpridas · ' + (checks.length - feitos) + ' pendente(s)';
        }

        checks.forEach(function (c) {
            if (salvos[c.dataset.etapa]) c.checked = true;
            c.addEventListener('change', atualizar);
        });
        if (bLimpar) {
            bLimpar.addEventListener('click', function () {
                checks.forEach(function (c) { c.checked = false; });
                atualizar();
                irPara(0);
            });
        }
        atualizar();
        irPara(0);
    })();
})();
