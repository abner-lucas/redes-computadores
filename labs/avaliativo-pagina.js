/* Página da atividade avaliativa: identificação, valores do aluno na página e montagem do arquivo para baixar. */
(function () {
    'use strict';
    var AV = window.Avaliativo, PKA = window.PKA;
    var form = document.getElementById('av-form');
    if (!form || !AV || !PKA) return;
    var p2 = document.getElementById('av-pessoa2'), erros = document.getElementById('av-erros'),
        btn = document.getElementById('av-baixar'), info = document.getElementById('av-codigo');
    var CHAVE = 'rc:avaliativo:id';

    function identidade() {
        var f = new FormData(form), dupla = f.get('modo') === 'dupla';
        var pessoas = [{ nome: f.get('nome1'), matricula: f.get('mat1') }];
        if (dupla) pessoas.push({ nome: f.get('nome2'), matricula: f.get('mat2') });
        return { modo: dupla ? 'dupla' : 'individual', pessoas: pessoas };
    }

    function mostrarValores(p) {
        var v = {
            PC_IP: p.PC_IP, SRV_IP: p.SRV_IP, RT_EST: p.RT_EST, RT_SRV: p.RT_SRV, WIFI_IP: p.WIFI_IP,
            GW_PC: 'gateway · ' + p.RT_EST, DNS_PC: 'DNS · ' + p.SRV_IP, GW_SRV: 'gateway · ' + p.RT_SRV,
            REDE_EST_TXT: 'rede ' + p.REDE_EST, REDE_SRV_TXT: 'rede ' + p.REDE_SRV,
            NOTA_EST: 'Rede do estudio: ' + p.REDE_EST, NOTA_SRV: 'Rede do servidor: ' + p.REDE_SRV
        };
        document.querySelectorAll('[data-v]').forEach(function (el) {
            var k = el.dataset.v; if (!(k in v)) return;
            el.textContent = (k === 'PC_IP' || k === 'SRV_IP') && el.tagName.toLowerCase() === 'text' ? 'IP · ' + v[k] : v[k];
        });
        var sub = document.getElementById('av-diagrama-sub');
        if (sub) sub.textContent = 'Os seus endereços · estúdio ' + p.REDE_EST + ' · servidor ' + p.REDE_SRV;
        try {
            var idAtual = identidade();
            window.dispatchEvent(new CustomEvent('av:identidade', { detail: { parametros: p, identidade: idAtual } }));
        } catch (e) { /* sem evento */ }
    }

    // atualiza os valores da página enquanto o aluno digita (sem baixar nada)
    function atualizar() {
        var id = identidade();
        if (AV.validar(id).length) return;
        AV.codigo(id).then(function (r) {
            mostrarValores(r.parametros);
            info.textContent = 'Os endereços da página já são os seus.';
        });
    }

    form.addEventListener('change', function () { p2.hidden = new FormData(form).get('modo') !== 'dupla'; atualizar(); });
    form.addEventListener('input', atualizar);

    // lembra a identificação neste navegador
    try {
        var salvo = JSON.parse(localStorage.getItem(CHAVE) || 'null');
        if (salvo) {
            form.modo.value = salvo.modo;
            p2.hidden = salvo.modo !== 'dupla';
            ['nome1', 'mat1', 'nome2', 'mat2'].forEach(function (k) { if (salvo[k]) form[k].value = salvo[k]; });
            atualizar();
        }
    } catch (e) { /* sem armazenamento */ }

    // Radio_Marajo_Maria_Teste.pka (dupla: Radio_Marajo_Maria_Teste_e_Joao_Lima.pka)
    function nomeArquivo(id) {
        var nomes = id.pessoas.map(function (p) {
            return AV.limpar(p.nome).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 ]/g, '').trim().replace(/\s+/g, '_');
        });
        return 'Radio_Marajo_' + nomes.join('_e_') + '.pka';
    }

    function bytes(stream) { return new Response(stream).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }

    form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var id = identidade(), lista = AV.validar(id);
        erros.hidden = !lista.length;
        erros.textContent = lista.join(' ');
        if (lista.length) return;
        if (typeof CompressionStream === 'undefined') { erros.hidden = false; erros.textContent = 'Este navegador é antigo demais para gerar o arquivo. Use o Chrome, o Edge ou o Firefox atualizados.'; return; }
        try { localStorage.setItem(CHAVE, JSON.stringify({ modo: id.modo, nome1: form.nome1.value, mat1: form.mat1.value, nome2: form.nome2.value, mat2: form.mat2.value })); } catch (e) { /* sem armazenamento */ }

        btn.disabled = true; btn.textContent = 'Gerando…';
        var codigo;
        Promise.all([fetch('./arquivos/avaliativo-modelo.bin?v=2026.12.02c').then(function (r) { if (!r.ok) throw new Error('modelo'); return r.arrayBuffer(); }), AV.codigo(id)])
            .then(function (res) {
                codigo = res[1];
                return bytes(new Blob([res[0]]).stream().pipeThrough(new DecompressionStream('deflate')));
            })
            .then(function (modelo) {
                var xml = new TextEncoder().encode(AV.preencher(new TextDecoder().decode(modelo), id, codigo));
                return bytes(new Blob([xml]).stream().pipeThrough(new CompressionStream('deflate'))).then(function (z) { return PKA.fechar(PKA.comTamanho(z, xml.length)); });
            })
            .then(function (arquivo) {
                var a = document.createElement('a');
                a.href = URL.createObjectURL(new Blob([arquivo], { type: 'application/octet-stream' }));
                a.download = nomeArquivo(id);
                document.body.appendChild(a); a.click(); a.remove();
                setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
                mostrarValores(codigo.parametros);
                info.textContent = 'Arquivo gerado: ' + a.download + '.';
            })
            .catch(function () { erros.hidden = false; erros.textContent = 'Não foi possível gerar o arquivo. Recarregue a página e tente de novo.'; })
            .then(function () { btn.disabled = false; btn.textContent = 'Baixar arquivo'; });
    });
})();
