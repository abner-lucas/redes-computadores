/*
 * avaliativo.js · atividade avaliativa "Rádio Comunitária Marajó no ar"
 * - codigo(): SHA-256 da identificação (modo + nomes + matrículas) → código e parâmetros exclusivos
 * - preencher(): troca os marcadores §…§ do modelo pelos valores do aluno/dupla
 * - auditar(): lê o XML de um arquivo entregue, confere a assinatura e corrige os 23 itens
 * Funciona no navegador (window.Avaliativo) e no Node (require), com crypto.subtle nos dois.
 */
(function (raiz, fabrica) {
    if (typeof module === 'object' && module.exports) module.exports = fabrica();
    else raiz.Avaliativo = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
    var VERSAO = 'AV1';
    var WIFI_SSID = 'RadioMarajo', WIFI_SENHA = 'marajo2026';
    var subtle = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : require('crypto').webcrypto.subtle;

    /* nomes e matrículas: só letras, números, espaço, hífen, ponto e apóstrofo (nada que quebre XML) */
    function limpar(t) { return String(t || '').normalize('NFC').replace(/[^\p{L}\p{N} .'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 60); }
    function chave(t) { return limpar(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }

    function validar(id) {
        var erros = [];
        var pessoas = id.modo === 'dupla' ? [0, 1] : [0];
        pessoas.forEach(function (i) {
            var p = id.pessoas[i] || {};
            if (limpar(p.nome).length < 3) erros.push('Informe o nome completo' + (pessoas.length > 1 ? ' da pessoa ' + (i + 1) : '') + '.');
            if (limpar(p.matricula).length < 3) erros.push('Informe a matrícula' + (pessoas.length > 1 ? ' da pessoa ' + (i + 1) : '') + '.');
        });
        if (id.modo === 'dupla' && chave(id.pessoas[0].matricula) === chave((id.pessoas[1] || {}).matricula)) erros.push('As duas matrículas são iguais.');
        return erros;
    }

    function hex(bytes) { return Array.prototype.map.call(bytes, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('').toUpperCase(); }

    /* mesma identificação → mesmo código, em qualquer ordem da dupla */
    function codigo(id) {
        var pessoas = (id.modo === 'dupla' ? id.pessoas.slice(0, 2) : id.pessoas.slice(0, 1))
            .map(function (p) { return chave(p.matricula) + ':' + chave(p.nome); }).sort();
        var texto = VERSAO + '|' + (id.modo === 'dupla' ? 'dupla' : 'individual') + '|' + pessoas.join('|');
        return subtle.digest('SHA-256', new TextEncoder().encode(texto)).then(function (h) {
            var b = new Uint8Array(h);
            return { codigo: hex(b.subarray(0, 4)), bytes: b, parametros: parametros(b) };
        });
    }

    function parametros(b) {
        var est = 10 + (b[4] % 240), o2 = 16 + (b[5] % 16), srv = 10 + (b[6] % 240);
        var pc = 20 + (b[7] % 200), sv = 20 + (b[8] % 200);
        var pEst = '192.168.' + est, pSrv = '172.' + o2 + '.' + srv;
        return {
            P_EST: pEst, P_SRV: pSrv, REDE_EST: pEst + '.0', REDE_SRV: pSrv + '.0',
            RT_EST: pEst + '.1', RT_SRV: pSrv + '.1', PC_IP: pEst + '.' + pc, SRV_IP: pSrv + '.' + sv,
            WIFI_IP: pEst + '.250',
            MASCARA: '255.255.255.0'
        };
    }

    /* senha do Activity Wizard: aleatória a cada arquivo e não guardada (ninguém destrava o assistente) */
    function senhaAleatoria() { var b = new Uint8Array(16); (typeof crypto !== 'undefined' && crypto.getRandomValues ? crypto : require('crypto').webcrypto).getRandomValues(b); return hex(b); }

    /* MD5 (RFC 1321): o Packet Tracer guarda a senha do Activity Wizard como MD5 em maiúsculas */
    function md5(texto) {
        var b = Array.prototype.slice.call(new TextEncoder().encode(texto)), n = b.length;
        b.push(0x80); while (b.length % 64 !== 56) b.push(0);
        var bits = n * 8; for (var i = 0; i < 8; i++) { b.push(bits & 255); bits = Math.floor(bits / 256); }
        var K = [], S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
        for (i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
        var a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
        for (var o = 0; o < b.length; o += 64) {
            var M = []; for (i = 0; i < 16; i++) M[i] = b[o + 4 * i] | (b[o + 4 * i + 1] << 8) | (b[o + 4 * i + 2] << 16) | (b[o + 4 * i + 3] << 24);
            var A = a0, B = b0, C = c0, D = d0;
            for (i = 0; i < 64; i++) {
                var F, g, r = i >> 4;
                if (r === 0) { F = (B & C) | (~B & D); g = i; } else if (r === 1) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
                else if (r === 2) { F = B ^ C ^ D; g = (3 * i + 5) % 16; } else { F = C ^ (B | ~D); g = (7 * i) % 16; }
                var t = (A + F + K[i] + M[g]) | 0, s = S[r * 4 + (i % 4)];
                A = D; D = C; C = B; B = (B + ((t << s) | (t >>> (32 - s)))) | 0;
            }
            a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
        }
        return [a0, b0, c0, d0].map(function (w) { var h = ''; for (var k = 0; k < 4; k++) h += ('0' + ((w >>> (8 * k)) & 255).toString(16)).slice(-2); return h; }).join('').toUpperCase();
    }

    function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

    /* id = { modo: 'individual'|'dupla', pessoas: [{nome, matricula}, …] } */
    function preencher(modelo, id, r) {
        var ps = (id.modo === 'dupla' ? id.pessoas.slice(0, 2) : id.pessoas.slice(0, 1)).map(function (p) { return { nome: limpar(p.nome), matricula: limpar(p.matricula) }; });
        var aluno = ps.map(function (p) { return p.nome; }).join(' e ');
        var ident = ps.map(function (p) { return p.matricula; }).join(' / ');
        var assinatura = [VERSAO, r.codigo, id.modo === 'dupla' ? 'dupla' : 'individual'].concat(ps.map(function (p) { return p.nome + ':' + p.matricula; })).join('|');
        var t = { ALUNO: aluno, IDENT: ident, CODIGO: r.codigo, ASSINATURA: assinatura, SENHA: md5(senhaAleatoria()) };
        Object.keys(r.parametros).forEach(function (k) { t[k] = r.parametros[k]; });
        var xml = modelo;
        Object.keys(t).sort(function (a, b) { return b.length - a.length; }).forEach(function (k) { xml = xml.split('§' + k + '§').join(esc(t[k])); });
        var sobra = xml.match(/§[A-Z_]+§/);
        if (sobra) throw new Error('marcador sem valor: ' + sobra[0]);
        return xml;
    }

    /* ---------------- auditoria ---------------- */
    function redes(xml) {
        var out = [], i = 0;
        while ((i = xml.indexOf('<PACKETTRACER5>', i)) >= 0) { var f = xml.indexOf('</PACKETTRACER5>', i); out.push(xml.slice(i, f)); i = f; }
        return out;
    }
    function dispositivo(rede, nome) {
        var partes = rede.split('<DEVICE>');
        for (var i = 1; i < partes.length; i++) {
            var m = partes[i].match(/<NAME[^>]*>([^<]*)<\/NAME>/);
            if (m && m[1] === nome) return partes[i];
        }
        return '';
    }
    function portas(dev) {
        return (dev.match(/<PORT>[\s\S]*?<\/PORT>/g) || []).filter(function (p) { return /<TYPE>eCopper(Fast|Gigabit)Ethernet<\/TYPE>/.test(p); });
    }
    function campo(t, tag) { var m = t.match(new RegExp('<' + tag + '>([^<]*)</' + tag + '>')); return m ? m[1] : ''; }
    function des(t) { return String(t).replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&'); }

    /* lê a rede do aluno (rede 0) e devolve os valores que importam */
    function lerConfiguracao(rede) {
        var rt = dispositivo(rede, 'Roteador-Radio'), pc = dispositivo(rede, 'PC-Estudio'), sv = dispositivo(rede, 'Servidor-Radio');
        var pr = portas(rt), pp = portas(pc)[0] || '', ps = portas(sv)[0] || '';
        var dnsPc = (pc.match(/<DNS_CLIENT>[\s\S]*?<SERVER_IP>([^<]*)<\/SERVER_IP>/) || [])[1] || campo(pp, 'PORT_DNS');
        // cabos: "save-ref-id" de cada equipamento → nome; cada ligação vira "A:porta|B:porta"
        var refs = {};
        rede.split('<DEVICE>').slice(1).forEach(function (d) {
            var n = (d.match(/<NAME[^>]*>([^<]*)<\/NAME>/) || [])[1], r = (d.match(/<SAVE_REF_ID>([^<]*)<\/SAVE_REF_ID>/) || [])[1];
            if (n && r) refs[r] = n;
        });
        var cabos = [];
        (rede.match(/<LINK>[\s\S]*?<\/LINK>/g) || []).forEach(function (l) {
            var m = l.match(/<FROM>([^<]*)<\/FROM>\s*<PORT>([^<]*)<\/PORT>\s*<TO>([^<]*)<\/TO>\s*<PORT>([^<]*)<\/PORT>/);
            if (m) cabos.push([(refs[m[1]] || '?') + ':' + m[2], (refs[m[3]] || '?') + ':' + m[4]].sort().join('|'));
        });
        function ligado(a, b) { return cabos.indexOf([a, b].sort().join('|')) >= 0; }
        // Wi-Fi: roteador sem fio (1ª porta = Internet) e notebook com placa sem fio
        var wf = dispositivo(rede, 'Roteador-WiFi'), nb = dispositivo(rede, 'Notebook-Locutor');
        var wfNet = (wf.match(/<PORT>[\s\S]*?<\/PORT>/) || [''])[0];
        var nbSem = (nb.match(/<PORT>[\s\S]*?<\/PORT>/g) || []).filter(function (p) { return /<TYPE>eHostWireless/.test(p); })[0] || '';
        return {
            cabos: { pcSw: ligado('PC-Estudio:FastEthernet0', 'Switch-Estudio:FastEthernet0/1'), swRt: ligado('Switch-Estudio:FastEthernet0/2', 'Roteador-Radio:FastEthernet0/1') },
            existe: { rt: !!rt, pc: !!pc, sv: !!sv },
            rtSrv: { power: campo(pr[0] || '', 'POWER'), ip: campo(pr[0] || '', 'IP'), mask: campo(pr[0] || '', 'SUBNET') },
            rtEst: { power: campo(pr[1] || '', 'POWER'), ip: campo(pr[1] || '', 'IP'), mask: campo(pr[1] || '', 'SUBNET') },
            sv: { ip: campo(ps, 'IP'), mask: campo(ps, 'SUBNET'), gw: campo(sv, 'GATEWAY') || campo(ps, 'PORT_GATEWAY') },
            pc: { ip: campo(pp, 'IP'), mask: campo(pp, 'SUBNET'), gw: campo(pc, 'GATEWAY') || campo(pp, 'PORT_GATEWAY'), dns: dnsPc },
            wifi: {
                existe: !!wf, cabo: ligado('Roteador-WiFi:Internet', 'Switch-Estudio:FastEthernet0/3'),
                ip: campo(wf, 'INTERNET_IP_ADDRESS') || campo(wfNet, 'IP'), mask: campo(wf, 'INTERNET_SUBNET_MASK') || campo(wfNet, 'SUBNET'),
                gw: campo(wf, 'DEFAULT_GATEWAY'), ssid: campo(wf, 'SSID'), senha: campo(wf, 'KEY')
            },
            nb: { dhcp: campo(nbSem, 'PORT_DHCP_ENABLE') === 'true', ssid: (nb.match(/<SSID>([^<]+)<\/SSID>/) || [])[1] || '', senha: (nb.match(/<(?:KEY|WEP_KEY)>([^<]+)<\/(?:KEY|WEP_KEY)>/) || [])[1] || '' }
        };
    }

    function itens(c, p) {
        var M = p.MASCARA;
        return [
            ['PC-Estudio', 'Cabo PC-Estudio Fa0 → Switch-Estudio Fa0/1', c.cabos.pcSw, 'ligado', c.existe.pc ? (c.cabos.pcSw ? 'ligado' : 'sem o cabo certo') : 'PC-Estudio não existe'],
            ['Switch-Estudio', 'Cabo Switch-Estudio Fa0/2 → Roteador-Radio Fa0/1', c.cabos.swRt, 'ligado', c.cabos.swRt ? 'ligado' : 'sem o cabo certo'],
            ['Roteador-Radio', 'FastEthernet0/1 (estúdio) ligada', c.rtEst.power === 'true', 'On', c.rtEst.power === 'true' ? 'On' : 'Off'],
            ['Roteador-Radio', 'FastEthernet0/1 · endereço IP', c.rtEst.ip === p.RT_EST, p.RT_EST, c.rtEst.ip],
            ['Roteador-Radio', 'FastEthernet0/1 · máscara', c.rtEst.mask === M, M, c.rtEst.mask],
            ['Roteador-Radio', 'FastEthernet0/0 (servidor) ligada', c.rtSrv.power === 'true', 'On', c.rtSrv.power === 'true' ? 'On' : 'Off'],
            ['Roteador-Radio', 'FastEthernet0/0 · endereço IP', c.rtSrv.ip === p.RT_SRV, p.RT_SRV, c.rtSrv.ip],
            ['Roteador-Radio', 'FastEthernet0/0 · máscara', c.rtSrv.mask === M, M, c.rtSrv.mask],
            ['Servidor-Radio', 'Endereço IP', c.sv.ip === p.SRV_IP, p.SRV_IP, c.sv.ip],
            ['Servidor-Radio', 'Máscara de sub-rede', c.sv.mask === M, M, c.sv.mask],
            ['Servidor-Radio', 'Gateway padrão', c.sv.gw === p.RT_SRV, p.RT_SRV, c.sv.gw],
            ['PC-Estudio', 'Endereço IP', c.pc.ip === p.PC_IP, p.PC_IP, c.pc.ip],
            ['PC-Estudio', 'Máscara de sub-rede', c.pc.mask === M, M, c.pc.mask],
            ['PC-Estudio', 'Gateway padrão', c.pc.gw === p.RT_EST, p.RT_EST, c.pc.gw],
            ['PC-Estudio', 'Servidor DNS', c.pc.dns === p.SRV_IP, p.SRV_IP, c.pc.dns],
            ['Roteador-WiFi', 'Cabo Internet → Switch-Estudio Fa0/3', c.wifi.cabo, 'ligado', c.wifi.existe ? (c.wifi.cabo ? 'ligado' : 'sem o cabo certo') : 'Roteador-WiFi não existe'],
            ['Roteador-WiFi', 'Internet · endereço IP', c.wifi.ip === p.WIFI_IP, p.WIFI_IP, c.wifi.ip],
            ['Roteador-WiFi', 'Internet · máscara', c.wifi.mask === M, M, c.wifi.mask],
            ['Roteador-WiFi', 'Internet · gateway', c.wifi.gw === p.RT_EST, p.RT_EST, c.wifi.gw],
            ['Roteador-WiFi', 'Nome da rede Wi-Fi (SSID)', c.wifi.ssid === WIFI_SSID, WIFI_SSID, c.wifi.ssid],
            ['Roteador-WiFi', 'Senha do Wi-Fi', c.wifi.senha === WIFI_SENHA, WIFI_SENHA, c.wifi.senha],
            ['Notebook-Locutor', 'Endereço por DHCP', c.nb.dhcp, 'DHCP', c.nb.dhcp ? 'DHCP' : 'Static'],
            ['Notebook-Locutor', 'Conectado ao Wi-Fi (SSID e senha)', c.nb.ssid === WIFI_SSID && c.nb.senha === WIFI_SENHA, WIFI_SSID, c.nb.ssid]
        ].map(function (x) { return { dispositivo: x[0], item: x[1], ok: x[2], esperado: x[3], encontrado: x[4] || '(vazio)' }; });
    }

    /* xml → promessa com { identidade, conferencias[], itens[], nota } */
    function auditar(xml) {
        var assinatura = des((xml.match(/<USER_PROFILE>[\s\S]*?<ADDITIONAL_INFO>([^<]*)<\/ADDITIONAL_INFO>/) || [])[1] || '');
        var partes = assinatura.split('|');
        if (partes[0] !== VERSAO || partes.length < 4) {
            return Promise.resolve({ erro: 'Este arquivo não é uma atividade avaliativa gerada pelo portal (sem assinatura).' });
        }
        var modo = partes[2], pessoas = partes.slice(3).map(function (s) { var k = s.lastIndexOf(':'); return { nome: s.slice(0, k), matricula: s.slice(k + 1) }; });
        var id = { modo: modo, pessoas: pessoas };
        return codigo(id).then(function (r) {
            var p = r.parametros, rs = redes(xml);
            var gabarito = rs[2] || '', perfilNome = des((xml.match(/<USER_PROFILE>\s*<NAME>([^<]*)<\/NAME>/) || [])[1] || '');
            var conf = [
                ['Código da assinatura confere com nomes e matrículas', r.codigo === partes[1]],
                ['Nome no perfil do Packet Tracer bate com a assinatura', perfilNome === pessoas.map(function (x) { return x.nome; }).join(' e ')],
                ['Nome gravado nas notas da topologia', (xml.match(/<NOTE[\s\S]*?<\/NOTE>/g) || []).some(function (n) { return n.indexOf(esc(perfilNome)) >= 0; })],
                ['Nome gravado nas instruções', /<INSTRUCTIONS[\s\S]*?<\/INSTRUCTIONS>/.test(xml) && xml.match(/<INSTRUCTIONS[\s\S]*?<\/INSTRUCTIONS>/)[0].indexOf(esc(perfilNome)) >= 0],
                ['Gabarito interno usa a rede deste aluno', gabarito.indexOf('<IP>' + p.PC_IP + '</IP>') >= 0 && gabarito.indexOf('<IP>' + p.SRV_IP + '</IP>') >= 0],
                ['Comparações usam os valores deste aluno', /<COMPARISONS>[\s\S]*<\/COMPARISONS>/.test(xml) && xml.slice(xml.indexOf('<COMPARISONS>'), xml.indexOf('</COMPARISONS>')).indexOf('nodeValue="' + p.RT_EST + '"') >= 0],
                ['Activity Wizard travado por senha', /<ACTIVITY [^>]*PASS="[0-9A-F]{32}"/.test(xml) && xml.indexOf('PASS="' + md5('') + '"') < 0]
            ].map(function (x) { return { texto: x[0], ok: !!x[1] }; });
            var lista = itens(lerConfiguracao(rs[0] || ''), p);
            var certos = lista.filter(function (x) { return x.ok; }).length;
            return { identidade: { modo: modo, pessoas: pessoas, codigo: partes[1], codigoCalculado: r.codigo }, parametros: p, conferencias: conf, itens: lista, certos: certos, total: lista.length };
        });
    }

    return { VERSAO: VERSAO, limpar: limpar, validar: validar, codigo: codigo, parametros: parametros, md5: md5, preencher: preencher, auditar: auditar, lerConfiguracao: lerConfiguracao };
});
