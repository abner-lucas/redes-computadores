/*
 * Gera labs/arquivos/avaliativo-modelo.bin: o XML da atividade avaliativa com marcadores §…§,
 * compactado com zlib. A página do laboratório troca os marcadores pelos valores de cada aluno.
 * Base: Laboratório 04 (roteador 2811, dois switches 2960, PC e servidor).
 * Uso: node ferramentas/modelo-avaliativo.cjs
 */
const fs = require('fs');
const zlib = require('zlib');
const path = require('path');
const PKA = require('../labs/pka.js');

const raiz = path.join(__dirname, '..');
const origem = path.join(raiz, 'labs/arquivos/Laboratorio_04_Conectar_Servidor_Web.pka');
const destino = path.join(raiz, 'labs/arquivos/avaliativo-modelo.bin');
let xml = zlib.inflateSync(Buffer.from(PKA.abrir(fs.readFileSync(origem)).subarray(4))).toString('utf8');

function troca(de, para) { if (!xml.includes(de)) throw new Error('não achei: ' + de); xml = xml.split(de).join(para); }

/* 1. nomes em português (a rede da rádio) */
troca('Roteador-Central', 'Roteador-Radio');
troca('PC-Cliente', 'PC-Estudio');
troca('Servidor-Web', 'Servidor-Radio');
xml = xml.replace(/>Switch0</g, '>Switch-Estudio<').replace(/>Switch1</g, '>Switch-Servidor<');
// itens de ligação do gabarito levam o nome do vizinho ("Link to Switch0")
xml = xml.replace(/Link to Switch0\b/g, 'Link to Switch-Estudio').replace(/Link to Switch1\b/g, 'Link to Switch-Servidor');

/* 2. valores do lab 04 viram marcadores (em todo o arquivo) */
troca('172.33.100.50', '§SRV_IP§');
troca('172.33.100.1', '§RT_SRV§');
troca('192.168.1.100', '§PC_IP§');
troca('192.168.1.2', '§SRV_IP§');        // DNS do PC aponta para o servidor
xml = xml.split('192.168.1.1<').join('§RT_EST§<').split('192.168.1.1 ').join('§RT_EST§ ').split('192.168.1.1"').join('§RT_EST§"');
// o que sobrou das duas redes (pool DHCP automático do servidor etc.) vira prefixo
troca('172.33.100.', '§P_SRV§.');
if (xml.includes('192.168.1.')) troca('192.168.1.', '§P_EST§.');
// ACL do lab 04 (bloqueava ICMP): sai
xml = xml.replace(/\s*<LINE> ip access-group 100 in<\/LINE>/g, '').replace(/\s*<LINE>access-list 100 [^<]*<\/LINE>/g, '');

/* 3. redes do aluno (0) e inicial (1): tudo sem configurar */
function partes() {
    const pos = []; let i = 0;
    while ((i = xml.indexOf('<PACKETTRACER5>', i)) >= 0) { const f = xml.indexOf('</PACKETTRACER5>', i); pos.push([i, f]); i = f; }
    if (pos.length !== 3) throw new Error('esperava 3 redes, achei ' + pos.length);
    return pos;
}
function editarRede(k, fn) { const p = partes()[k]; xml = xml.slice(0, p[0]) + fn(xml.slice(p[0], p[1])) + xml.slice(p[1]); }
function semConfiguracao(rede) {
    // portas do roteador: desligadas e sem IP
    rede = rede.replace(/<PORT>[\s\S]*?<\/PORT>/g, (porta) => /<IP>§RT_(EST|SRV)§<\/IP>/.test(porta)
        ? porta.replace('<POWER>true</POWER>', '<POWER>false</POWER>').replace(/<IP>§RT_(EST|SRV)§<\/IP>/, '<IP></IP>').replace('<SUBNET>255.255.255.0</SUBNET>', '<SUBNET></SUBNET>')
        : porta);
    rede = rede.replace(/<LINE> ip address §RT_(EST|SRV)§ 255\.255\.255\.0<\/LINE>/g, '<LINE> no ip address</LINE>\n<LINE> shutdown</LINE>');
    // PC e servidor: sem IP, máscara, gateway e DNS
    rede = rede.replace(/<GATEWAY>§RT_(EST|SRV)§<\/GATEWAY>/g, '<GATEWAY>0.0.0.0</GATEWAY>');
    rede = rede.replace(/<PORT>[\s\S]*?<\/PORT>/g, (porta) => /<IP>§(PC|SRV)_IP§<\/IP>/.test(porta)
        ? porta.replace(/<IP>§(PC|SRV)_IP§<\/IP>/, '<IP></IP>').replace('<SUBNET>255.255.255.0</SUBNET>', '<SUBNET></SUBNET>')
        : porta);
    rede = rede.replace(/<PORT_GATEWAY>§RT_(EST|SRV)§<\/PORT_GATEWAY>/g, '<PORT_GATEWAY/>').replace(/<PORT_DNS>§SRV_IP§<\/PORT_DNS>/g, '<PORT_DNS/>')
        .replace(/<SERVER_IP>§SRV_IP§<\/SERVER_IP>/g, '<SERVER_IP>0.0.0.0</SERVER_IP>');
    rede = rede.replace(/§P_(SRV|EST)§\.\d+/g, '0.0.0.0');
    const semNotas = rede.replace(/<NOTES>[\s\S]*?<\/NOTES>/g, '');
    const i = semNotas.search(/§(PC_IP|SRV_IP|RT_EST|RT_SRV|P_SRV|P_EST)§/);
    if (i >= 0) throw new Error('sobrou marcador na rede sem configuração: ' + semNotas.slice(i - 300, i + 80));
    return rede;
}
editarRede(0, semConfiguracao);
editarRede(1, semConfiguracao);
// a configuração inicial guardada para "reiniciar atividade" também começa vazia
{
    const a = xml.indexOf('<INITIALSETUP>'), b = xml.indexOf('</INITIALSETUP>');
    let ini = xml.slice(a, b).replace(/nodeValue="§(PC_IP|SRV_IP|RT_EST|RT_SRV)§"/g, 'nodeValue=""').replace(/§P_(SRV|EST)§\.\d+/g, '0.0.0.0');
    xml = xml.slice(0, a) + ini + xml.slice(b);
}

/* 3b. sem nuvem: tudo na área principal, em linha */
xml = xml.replace(/<DEVCLUSTERID>2-1#1<\/DEVCLUSTERID>/g, '<DEVCLUSTERID>1-1</DEVCLUSTERID>')
    .replace(/<CLUSTER>\s*<NAME translate="true">Internet<\/NAME>[\s\S]*?<\/CLUSTER>/g, '');
const POS = { 'PC-Estudio': 120, 'Switch-Estudio': 300, 'Roteador-Radio': 480, 'Switch-Servidor': 660, 'Servidor-Radio': 840 };
xml = xml.replace(/<DEVICE>[\s\S]*?<\/DEVICE>/g, (d) => {
    const nome = (d.match(/<NAME[^>]*>([^<]*)/) || [])[1];
    if (!(nome in POS)) return d;
    return d.replace(/(<WORKSPACE>\s*<LOGICAL>\s*<X>)[^<]*(<\/X>\s*<Y>)[^<]*(<\/Y>)/, '$1' + POS[nome] + '$2' + 200 + '$3');
});

/* 3c. arquivo do aluno: sem o PC-Estudio e sem os cabos do estúdio (o aluno adiciona e liga) */
function semEstudio(rede) {
    const devs = rede.split('<DEVICE>');
    let refPc = '', refSw = '', refRt = '';
    const ficam = [devs[0]];
    devs.slice(1).forEach((d) => {
        const nome = (d.match(/<NAME[^>]*>([^<]*)/) || [])[1], ref = (d.match(/<SAVE_REF_ID>([^<]*)/) || [])[1];
        if (nome === 'Switch-Estudio') refSw = ref;
        if (nome === 'Roteador-Radio') refRt = ref;
        if (nome === 'PC-Estudio') { refPc = ref; const fim = d.indexOf('</DEVICE>') + '</DEVICE>'.length; ficam.push(d.slice(fim)); return; }
        ficam.push('<DEVICE>' + d);
    });
    if (!refPc || !refSw || !refRt) throw new Error('equipamentos não encontrados na rede');
    rede = ficam.join('');
    const tira = (a, b) => (l) => {
        const f = (l.match(/<FROM>([^<]*)/) || [])[1], t = (l.match(/<TO>([^<]*)/) || [])[1];
        return [a, b].includes(f) && [a, b].includes(t) || (a === b && (f === a || t === a));
    };
    const sairPc = (l) => new RegExp(refPc).test(l);
    const sairSwRt = tira(refSw, refRt);
    rede = rede.replace(/<LINK>[\s\S]*?<\/LINK>/g, (l) => sairPc(l) || sairSwRt(l) ? '' : l);
    if (rede.includes(refPc)) throw new Error('sobrou referência ao PC-Estudio');
    return rede;
}
editarRede(0, semEstudio);
editarRede(1, semEstudio);

/* 4. notas na topologia (as 3 redes): só português, com a assinatura */
xml = xml.replace(/<NOTES>([\s\S]*?)<\/NOTES>/g, (bloco) => {
    let n = 0, k = 0;
    bloco = bloco.replace(/<X>[^<]*<\/X>\s*<Y>[^<]*<\/Y>/g, () => (k++ === 0 ? '<X>790</X>\n     <Y>250</Y>' : '<X>60</X>\n     <Y>250</Y>'));
    return bloco.replace(/<TEXT translate="true">[\s\S]*?<\/TEXT>/g, () => (n++ === 0
        ? '<TEXT translate="true">Servidor-Radio\nRede do servidor: §REDE_SRV§</TEXT>'
        : '<TEXT translate="true">Estudio da Radio Comunitaria Marajo\nRede do estudio: §REDE_EST§\nAtividade de: §ALUNO§</TEXT>'));
});

/* 5. gabarito: 15 itens, com nomes em português */
const ALVOS = [
    ['Roteador-Radio', 'Ports', 'FastEthernet0/0', 'Power', 'Porta ligada (servidor)'],
    ['Roteador-Radio', 'Ports', 'FastEthernet0/0', 'IP Address', 'Endereço IP (servidor)'],
    ['Roteador-Radio', 'Ports', 'FastEthernet0/0', 'Subnet Mask', 'Máscara (servidor)'],
    ['Roteador-Radio', 'Ports', 'FastEthernet0/1', 'Power', 'Porta ligada (estúdio)'],
    ['Roteador-Radio', 'Ports', 'FastEthernet0/1', 'IP Address', 'Endereço IP (estúdio)'],
    ['Roteador-Radio', 'Ports', 'FastEthernet0/1', 'Subnet Mask', 'Máscara (estúdio)'],
    ['Servidor-Radio', 'Ports', 'FastEthernet0', 'IP Address', 'Endereço IP'],
    ['Servidor-Radio', 'Ports', 'FastEthernet0', 'Subnet Mask', 'Máscara de sub-rede'],
    ['Servidor-Radio', 'Default Gateway', 'Gateway padrão'],
    ['PC-Estudio', 'Ports', 'FastEthernet0', 'IP Address', 'Endereço IP'],
    ['PC-Estudio', 'Ports', 'FastEthernet0', 'Subnet Mask', 'Máscara de sub-rede'],
    ['PC-Estudio', 'Default Gateway', 'Gateway padrão'],
    ['PC-Estudio', 'DNS Server', 'Servidor DNS'],
    ['PC-Estudio', 'Ports', 'FastEthernet0', 'Link to Switch-Estudio', 'Connects to FastEthernet0/1', 'Cabo até o Switch-Estudio (Fa0/1)'],
    ['Roteador-Radio', 'Ports', 'FastEthernet0/1', 'Link to Switch-Estudio', 'Connects to FastEthernet0/2', 'Cabo até o Switch-Estudio (Fa0/2)']
];
const NOMES_PAIS = { 'Network': 'Rede', 'Ports': 'Portas' };
{
    const a = xml.indexOf('<COMPARISONS>'), b = xml.indexOf('</COMPARISONS>');
    let c = xml.slice(a, b).replace(/checkType="\d"/g, 'checkType="0"');
    // percorre a árvore guardando a posição de cada <NAME> e o ID de cada nível
    const re = /<NODE>|<\/NODE>|(<NAME [^>]*>)([^<]*)<\/NAME>\s*<ID[^>]*>([^<]*)<\/ID>/g;
    const pilha = []; const edicoes = new Map(); let m; const achados = new Set();
    while ((m = re.exec(c))) {
        if (m[0] === '<NODE>') { pilha.push(null); continue; }
        if (m[0] === '</NODE>') { pilha.pop(); continue; }
        pilha[pilha.length - 1] = { id: m[3], ini: m.index, abre: m[1], nome: m[2] };
        const ids = pilha.map((p) => p.id);
        ALVOS.forEach((alvo, k) => {
            const cam = alvo.slice(0, -1), rotulo = alvo[alvo.length - 1];
            if (ids.length !== cam.length + 1 || ids.slice(1).join('>') !== cam.join('>')) return;
            achados.add(k);
            edicoes.set(pilha[pilha.length - 1].ini, { tipo: 2, nome: rotulo });
            pilha.slice(0, -1).forEach((p) => { if (!edicoes.has(p.ini)) edicoes.set(p.ini, { tipo: 1, nome: NOMES_PAIS[p.id] || p.nome }); });
        });
    }
    if (achados.size !== ALVOS.length) throw new Error('itens do gabarito não encontrados: ' + ALVOS.filter((_, k) => !achados.has(k)).map((x) => x.join('>')).join(' | '));
    // aplica de trás para frente
    [...edicoes.keys()].sort((x, y) => y - x).forEach((ini) => {
        const e = edicoes.get(ini);
        const fim = c.indexOf('</NAME>', ini);
        const abre = c.slice(ini, c.indexOf('>', ini) + 1).replace(/checkType="\d"/, 'checkType="' + e.tipo + '"');
        c = c.slice(0, ini) + abre + e.nome + c.slice(fim);
    });
    xml = xml.slice(0, a) + c + xml.slice(b);
}

/* 6. instruções em várias páginas, perfil e metadados */
// ---- referências visuais nas orientações do arquivo (o Packet Tracer 8 desenha as orientações com o Chromium do Qt WebEngine)
const icoPT = (f) => 'data:image/png;base64,' + fs.readFileSync(path.join(raiz, 'labs/img/av', f)).toString('base64');
const ui = (f, t) => '<span class="ui"><img src="' + icoPT('pt/' + f) + '" alt="" width="20" height="20">' + t + '</span>';
const dsp = (f, t) => '<span class="ui"><img src="' + icoPT(f) + '" alt="" height="18">' + t + '</span>';
const aba = (t) => '<span class="aba">' + t + '</span>';
const btn = (t) => '<span class="btn">' + t + '</span>';
const prt = (t) => '<span class="prt"><i></i>' + t + '</span>';
const chk = (t) => '<span class="chk"><i>✓</i>' + t + '</span>';
const rad = (t) => '<span class="rad"><i></i>' + t + '</span>';
const cmp = (t) => '<span class="cmp">' + t + '</span>';
const PC = dsp('pt-pc.png', 'PC-Estudio'), SWE = dsp('pt-switch.png', 'Switch-Estudio'), RT = dsp('pt-roteador.png', 'Roteador-Radio'), SRV = dsp('pt-servidor.png', 'Servidor-Radio');
// mapa em SVG de onde clicar (esquema, não captura de tela)
function mapa(larg, alt, corpo, legenda) {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + larg + '" height="' + alt + '" viewBox="0 0 ' + larg + ' ' + alt + '" font-family="Arial,Helvetica,sans-serif" font-size="11">' + corpo + '</svg>';
    return '<div class="mapa"><img src="data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64') + '" alt="' + legenda + '" width="' + larg + '" height="' + alt + '"><p>' + legenda + '</p></div>';
}
const anel = (x, y, r, n) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="rgba(224,162,0,.15)" stroke="#e0a200" stroke-width="3"/><circle cx="' + (x + r + 3) + '" cy="' + (y - r) + '" r="9" fill="#e0a200"/><text x="' + (x + r + 3) + '" y="' + (y - r + 4) + '" text-anchor="middle" font-weight="bold" fill="#1a1200">' + n + '</text>';
const caixa = (x, y, w, h, cor, borda) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + (cor || '#fff') + '" stroke="' + (borda || '#8a94a3') + '"/>';
const txt = (x, y, t, extra) => '<text x="' + x + '" y="' + y + '"' + (extra || '') + '>' + t + '</text>';
// tela inteira: onde fica cada área
const mapaTela = mapa(420, 210,
    caixa(1, 1, 418, 208, '#f0f0f0') + caixa(1, 1, 418, 34, '#e4e8ee') + txt(8, 14, 'File  Edit  Options  View ...', ' fill="#333"')
    + '<rect x="330" y="20" width="12" height="12" fill="#444"/>' + anel(336, 26, 10, 3)
    + caixa(8, 40, 404, 118, '#fff') + txt(14, 54, 'área de trabalho (Logical)', ' fill="#8a929c"')
    + '<rect x="160" y="88" width="34" height="14" rx="2" fill="#4a9bb5"/><rect x="250" y="86" width="30" height="18" rx="9" fill="#4a9bb5"/><line x1="194" y1="95" x2="250" y2="95" stroke="#111" stroke-width="2"/>'
    + caixa(8, 162, 404, 44, '#fff') + [0, 1, 2, 3, 4, 5].map((k) => '<rect x="' + (14 + k * 22) + '" y="168" width="18" height="18" rx="3" fill="' + (k === 1 || k === 3 ? '#9fdcf0' : '#d5dde6') + '" stroke="#8a94a3"/>').join('')
    + anel(45, 177, 12, 1) + anel(89, 177, 12, 2) + txt(150, 190, 'painel do canto inferior esquerdo', ' fill="#555"'),
    '1 = End Devices · 2 = Connections (o raio) · 3 = X (Delete), para apagar um cabo errado');
const abas = (nomes, ativa, x0) => { let x = x0, s = ''; nomes.forEach((n) => { const w = n.length * 7 + 14; s += txt(x + 7, 50, n, n === ativa ? ' font-weight="bold"' : '') + (n === ativa ? '<rect x="' + x + '" y="54" width="' + w + '" height="3" fill="#1c3f6e"/>' : ''); x += w + 6; }); return s; };
const janela = (t) => caixa(1, 1, 418, 218, '#f0f0f0') + caixa(1, 1, 418, 26, '#fff') + txt(10, 18, t, ' font-size="12"') + caixa(6, 34, 408, 24, '#fff', '#fff');
const mapaRoteador = mapa(420, 220,
    janela('Roteador-Radio') + abas(['Physical', 'Config', 'CLI', 'Attributes'], 'Config', 8) + anel(112, 46, 13, 1)
    + caixa(8, 64, 110, 150, '#fff') + ['GLOBAL', 'Settings', 'ROUTING', 'INTERFACE', 'FastEthernet0/0', 'FastEthernet0/1'].map((n, k) => (k === 5 ? '<rect x="11" y="' + (68 + k * 24) + '" width="104" height="20" fill="#dbe9f9"/>' : '') + txt(16, 82 + k * 24, n, n === n.toUpperCase() ? ' font-weight="bold"' : '')).join('')
    + anel(60, 198, 12, 2) + caixa(126, 64, 288, 150, '#f0f0f0') + txt(134, 84, 'Port Status') + '<rect x="372" y="73" width="13" height="13" rx="2" fill="#1f6fd1"/>' + txt(389, 84, 'On') + anel(378, 79, 11, 3)
    + txt(134, 140, 'IPv4 Address') + caixa(232, 128, 172, 18) + txt(134, 168, 'Subnet Mask') + caixa(232, 156, 172, 18) + anel(318, 150, 26, 4),
    'Roteador-Radio: 1 aba Config · 2 a porta em INTERFACE · 3 Port Status On · 4 endereço e máscara');
const mapaDesktop = (nome, abaNomes, marcas, legenda) => mapa(420, 150,
    caixa(1, 1, 418, 148, '#f0f0f0') + caixa(1, 1, 418, 26, '#fff') + txt(10, 18, nome, ' font-size="12"') + caixa(6, 34, 408, 24, '#fff', '#fff')
    + abas(abaNomes, 'Desktop', 8) + caixa(6, 62, 408, 82, '#0f2342', '#0f2342')
    + ['IP Configuration', 'Dial-up', 'Terminal', 'Command Prompt', 'Web Browser'].map((n, k) => '<rect x="' + (18 + k * 80) + '" y="70" width="44" height="44" fill="#4fbfd8"/><text x="' + (40 + k * 80) + '" y="130" text-anchor="middle" fill="#fff" font-size="9.5">' + n + '</text>').join('')
    + marcas, legenda);

const css = '<style>body{font-family:Arial,Helvetica,sans-serif;font-size:14pt;color:#162033;line-height:1.55;margin:14px 16px}'
    + '.k{font-size:11pt;color:#1d5fa8;font-weight:bold;margin:0 0 2px}h1{font-size:18pt;margin:0 0 8px;border-bottom:2px solid #1d5fa8;padding-bottom:5px}'
    + '.e{font-size:14pt;background:#e8f1fc;color:#124888;font-weight:bold;padding:4px 8px;border-left:4px solid #1d5fa8;margin:8px 0}'
    + 'code{font-family:Consolas,monospace;font-weight:bold;color:#0b3c78;background:#f0f5fc;padding:1px 4px}'
    + 'ol{margin:6px 0;padding-left:20px}li{margin-bottom:8px}.v{background:#eefaf2;border:1px solid #9fd4b4;padding:10px 12px;margin-top:12px;font-size:13pt;color:#154d2b}'
    + '.a{font-size:11pt;color:#52637a;margin-top:10px}'
    + '.ui{display:inline-block;white-space:nowrap;font-weight:bold;border:1px solid #c5ccd6;border-radius:6px;padding:0 6px 0 3px;background:#f4f7fb}.ui img{vertical-align:-4px;margin-right:4px}'
    + '.aba{font-family:"Segoe UI",Arial,sans-serif;background:#fff;border:1px solid #c5ccd6;border-bottom:3px solid #1c3f6e;padding:0 7px;border-radius:4px 4px 0 0;white-space:nowrap}'
    + '.btn{font-family:"Segoe UI",Arial,sans-serif;background:#13294b;color:#fff;border-radius:12px;padding:1px 10px;white-space:nowrap}'
    + '.prt{font-weight:bold;white-space:nowrap}.prt i{display:inline-block;width:13px;height:10px;background:#f2c230;border:1px solid #8a6d00;border-radius:2px;margin-right:4px}'
    + '.chk{font-weight:bold;white-space:nowrap}.chk i{display:inline-block;width:15px;height:15px;line-height:15px;text-align:center;font-style:normal;font-size:11px;color:#fff;background:#1f6fd1;border-radius:3px;margin-right:4px}'
    + '.rad{font-weight:bold;white-space:nowrap}.rad i{display:inline-block;width:10px;height:10px;border:3px solid #1f6fd1;border-radius:50%;margin-right:4px;vertical-align:-1px}'
    + '.cmp{font-weight:bold;white-space:nowrap}.cmp:after{content:"";display:inline-block;width:26px;height:13px;border:1px solid #9aa4b2;background:#fff;margin-left:4px;vertical-align:-2px}'
    + '.mapa{margin:10px 0 6px}.mapa img{max-width:100%;height:auto;border-radius:6px}.mapa p{margin:2px 0 0;font-size:11pt;color:#52637a}</style>';
function pagina(n, titulo, corpo, verif) {
    return '<PAGE translate="true" tabify="0" title=""><![CDATA[<html><head><meta charset="utf-8">' + css + '</head><body>'
        + '<p class="k">IFPA Campus Breves · Redes de Computadores · Atividade avaliativa</p>'
        + '<h1>Rádio Comunitária Marajó no ar</h1>'
        + '<div class="e">Etapa ' + n + ' de 5 · ' + titulo + '</div>' + corpo
        + (verif ? '<div class="v"><b>Verificação desta etapa:</b> em <b>Check Results → Assessment Items</b>, confira: ' + verif + '</div>' : '')
        + '<p class="a">Atividade de <b>§ALUNO§</b></p></body></html>]]></PAGE>';
}
const PAGINAS = [
    pagina(1, 'Montar o estúdio: computador e cabos',
        '<p><b>Dica:</b> marque a caixa ' + chk('Dock') + ', embaixo desta janela, para encaixar as orientações ao lado da rede.</p>'
        + mapaTela
        + '<p>O estúdio ainda não tem computador nem cabos. Monte assim:</p><ol>'
        + '<li>No canto inferior esquerdo, clique em ' + ui('grupo1.png', 'End Devices') + ', depois em ' + ui('ArtificialWorkstation.png', 'PC') + ', e clique na área de trabalho, à esquerda do ' + SWE + '.</li>'
        + '<li>Clique no PC novo → aba ' + aba('Config') + ' → em ' + cmp('Display Name') + ' apague <b>PC0</b> e escreva <code>PC-Estudio</code> (exatamente assim). Feche a janela.</li>'
        + '<li>Clique em ' + ui('grupo3.png', 'Connections') + ' → ' + ui('CopperStraight.png', 'Copper Straight-Through') + ' (linha preta contínua).</li>'
        + '<li>Clique no ' + PC + ' → ' + prt('FastEthernet0') + '; depois no ' + SWE + ' → ' + prt('FastEthernet0/1') + '.</li>'
        + '<li>Outro ' + ui('CopperStraight.png', 'Copper Straight-Through') + ': ' + SWE + ' → ' + prt('FastEthernet0/2') + '; depois ' + RT + ' → ' + prt('FastEthernet0/1') + '.</li></ol>'
        + '<p><b>Errou a porta?</b> A lista só mostra as portas livres. Clique no ' + ui('apagar.png', 'Delete') + ' da barra de cima, clique no cabo errado para apagá-lo e ligue de novo.</p>',
        'os 2 itens <b>Link to Switch-Estudio → Connects to</b> (um no PC-Estudio, outro no Roteador-Radio).'),
    pagina(2, 'Ligar o roteador às duas redes',
        '<p>Clique no ' + RT + ' e abra a aba ' + aba('Config') + '.</p>' + mapaRoteador + '<ol>'
        + '<li>Em <b>INTERFACE</b>, clique em ' + prt('FastEthernet0/1') + ' (estúdio): marque Port Status ' + chk('On') + ', ' + cmp('IPv4 Address') + ' <code>§RT_EST§</code>, ' + cmp('Subnet Mask') + ' <code>255.255.255.0</code>.</li>'
        + '<li>Clique em ' + prt('FastEthernet0/0') + ' (servidor): marque ' + chk('On') + ', ' + cmp('IPv4 Address') + ' <code>§RT_SRV§</code>, ' + cmp('Subnet Mask') + ' <code>255.255.255.0</code>.</li></ol>',
        'os 6 itens do <b>Roteador-Radio</b>.'),
    pagina(3, 'Endereçar o servidor da rádio',
        '<p>Clique no ' + SRV + ' → aba ' + aba('Desktop') + ' → ' + ui('ipconfig.png', 'IP Configuration') + ', com ' + rad('Static') + ' marcado:</p>'
        + mapaDesktop('Servidor-Radio', ['Physical', 'Config', 'Services', 'Desktop', 'Programming'], anel(253, 46, 14, 1) + anel(40, 92, 25, 2), '1 aba Desktop · 2 IP Configuration')
        + '<ol><li>' + cmp('IPv4 Address') + ': <code>§SRV_IP§</code></li><li>' + cmp('Subnet Mask') + ': <code>255.255.255.0</code></li>'
        + '<li>' + cmp('Default Gateway') + ': <code>§RT_SRV§</code></li></ol>',
        'os 3 itens do <b>Servidor-Radio</b>.'),
    pagina(4, 'Endereçar o computador do estúdio',
        '<p>Clique no ' + PC + ' → aba ' + aba('Desktop') + ' → ' + ui('ipconfig.png', 'IP Configuration') + ', com ' + rad('Static') + ' marcado:</p>'
        + mapaDesktop('PC-Estudio', ['Physical', 'Config', 'Desktop', 'Programming', 'Attributes'], anel(177, 46, 14, 1) + anel(40, 92, 25, 2), '1 aba Desktop · 2 IP Configuration')
        + '<ol><li>' + cmp('IPv4 Address') + ': <code>§PC_IP§</code></li><li>' + cmp('Subnet Mask') + ': <code>255.255.255.0</code></li>'
        + '<li>' + cmp('Default Gateway') + ': <code>§RT_EST§</code></li><li>' + cmp('DNS Server') + ': <code>§SRV_IP§</code></li></ol>',
        'os 4 itens de endereço do <b>PC-Estudio</b>.'),
    pagina(5, 'Testar e entregar',
        mapaDesktop('PC-Estudio', ['Physical', 'Config', 'Desktop', 'Programming', 'Attributes'], anel(280, 92, 25, 1) + anel(360, 92, 25, 2), '1 Command Prompt (ping) · 2 Web Browser (página da rádio)')
        + '<ol><li>No ' + PC + ', abra ' + aba('Desktop') + ' → ' + ui('cmdprompt.png', 'Command Prompt') + ' e digite <code>ping §SRV_IP§</code>. A primeira resposta pode falhar; as outras devem mostrar <b>Reply from</b>.</li>'
        + '<li>Abra ' + aba('Desktop') + ' → ' + ui('browser.png', 'Web Browser') + ', digite <code>§SRV_IP§</code> em ' + cmp('URL') + ' e clique em ' + btn('Go') + ': a página do servidor aparece.</li>'
        + '<li>Clique em ' + btn('Check Results') + ', embaixo desta janela: o total deve chegar a 100%.</li>'
        + '<li>Salve com <b>File → Save</b> e entregue o arquivo como o professor pedir.</li></ol>',
        'os 15 itens, com 100% de conclusão.')
];
xml = xml.replace(/<INSTRUCTIONS([^>]*)>[\s\S]*?<\/INSTRUCTIONS>/, (m, at) => '<INSTRUCTIONS' + at + '>' + PAGINAS.join('') + '</INSTRUCTIONS>');
xml = xml.replace(/<USER_PROFILE>\s*<NAME>[^<]*<\/NAME>\s*<EMAIL>[^<]*<\/EMAIL>\s*<ADDITIONAL_INFO>[^<]*<\/ADDITIONAL_INFO>\s*<\/USER_PROFILE>/g,
    '<USER_PROFILE>\n   <NAME>§ALUNO§</NAME>\n   <EMAIL>§IDENT§</EMAIL>\n   <ADDITIONAL_INFO>§ASSINATURA§</ADDITIONAL_INFO>\n  </USER_PROFILE>');
xml = xml.replace('<USER_PROFILE_LOCKED>false</USER_PROFILE_LOCKED>', '<USER_PROFILE_LOCKED>true</USER_PROFILE_LOCKED>')
    .replace('<USER_PROFILE_NOGUEST>false</USER_PROFILE_NOGUEST>', '<USER_PROFILE_NOGUEST>true</USER_PROFILE_NOGUEST>');
xml = xml.replace(/<OVERALL_INCOMPLETE_FEEDBACK translate="true">[\s\S]*?<\/OVERALL_INCOMPLETE_FEEDBACK>/,
    '<OVERALL_INCOMPLETE_FEEDBACK translate="true">&lt;html>&lt;body>Ainda falta configurar algum item. Abra Check Results → Assessment Items para ver qual.&lt;/body>&lt;/html></OVERALL_INCOMPLETE_FEEDBACK>');
xml = xml.replace(/<OVERALL_COMPLETE_FEEDBACK translate="true">[\s\S]*?<\/OVERALL_COMPLETE_FEEDBACK>/,
    '<OVERALL_COMPLETE_FEEDBACK translate="true">&lt;html>&lt;body>Parabéns! A rádio está no ar: 100% da atividade concluída.&lt;/body>&lt;/html></OVERALL_COMPLETE_FEEDBACK>');
xml = xml.replace(/<AUTHOR>\s*<INFO>[^<]*<\/INFO>/, '<AUTHOR>\n  <INFO>IFPA Campus Breves · Redes de Computadores · Atividade avaliativa · §ASSINATURA§</INFO>');
// senha do Activity Wizard
xml = xml.replace(/(<ACTIVITY [^>]*?)PASS="[^"]*"/, '$1PASS="§SENHA§"');

// anotações herdadas do lab 04 (em inglês) saem; o grupo "Internet" vira a sala de equipamentos
xml = xml.replace(/<USER_NOTES([^>]*)><!\[CDATA\[[\s\S]*?\]\]><\/USER_NOTES>/g, '<USER_NOTES$1><![CDATA[]]></USER_NOTES>');
xml = xml.replace(/<CLUSTER>(\s*)<NAME translate="true">Internet<\/NAME>/g, '<CLUSTER>$1<NAME translate="true">Sala-de-Equipamentos</NAME>')
    .replace(/<ID>Internet<\/ID>(\s*)<TEXT translate="true">Internet<\/TEXT>/g, '<ID>Sala-de-Equipamentos</ID>$1<TEXT translate="true">Sala-de-Equipamentos</TEXT>');

// travas herdadas do lab 04: o aluno agora cria o PC e liga cabos, então essas ações ficam liberadas
// (a aba CLI continua travada: a atividade é toda por cliques)
const LIBERAR = ['Create Devices', 'Remove Devices', 'Move Devices', 'Connect Links', 'Disconnect Links', 'Port_Connect', 'Port_Disconnect', 'Device Move'];
xml = xml.replace(/<LOCKINGTREE[\s\S]*?<\/LOCKINGTREE>/, (arvore) => arvore.replace(/<NODE on="yes">(\s*<ID>([^<]*)<\/ID>)/g, (t, resto, id) => (LIBERAR.includes(id) ? '<NODE on="no">' + resto : t)));

// cabeçalho de versão antigo: o Packet Tracer recusa arquivos marcados com versão mais nova que a dele
xml = xml.replace(/<VERSION>8\.1\.1\.0022<\/VERSION>/g, '<VERSION>7.2.2.0418</VERSION>');

/* 7. conferências finais */
if (/Connect to a Web Server|>Internet</.test(xml)) throw new Error('sobrou texto em inglês do lab 04');
const sobra = xml.match(/192\.168\.1\.\d+|172\.33\.\d+\.\d+/);
if (sobra) throw new Error('sobrou endereço do lab 04: ' + sobra[0]);
['§ALUNO§', '§ASSINATURA§', '§SENHA§', '§REDE_EST§', '§PC_IP§'].forEach((t) => { if (!xml.includes(t)) throw new Error('faltou marcador ' + t); });
fs.writeFileSync(destino, zlib.deflateSync(Buffer.from(xml, 'utf8'), { level: 9 }));
console.log('modelo gerado:', path.relative(raiz, destino), Math.round(fs.statSync(destino).size / 1024) + ' KB');
