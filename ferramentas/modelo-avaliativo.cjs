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

/* 3d. Wi-Fi do estúdio: notebook nas 3 redes; roteador Wi-Fi e cabo só no gabarito (o aluno coloca e liga) */
const WIFI = require('./wifi-radio.cjs');
xml = WIFI.equipamentos(xml);
xml = WIFI.comparacoes(xml);

/* 4. notas na topologia (as 3 redes): só português, com a assinatura */
xml = xml.replace(/<NOTES>([\s\S]*?)<\/NOTES>/g, (bloco) => {
    let n = 0, k = 0;
    bloco = bloco.replace(/<X>[^<]*<\/X>\s*<Y>[^<]*<\/Y>/g, () => (k++ === 0 ? '<X>790</X>\n     <Y>250</Y>' : '<X>60</X>\n     <Y>250</Y>'));
    return bloco.replace(/<TEXT translate="true">[\s\S]*?<\/TEXT>/g, () => (n++ === 0
        ? '<TEXT translate="true">Servidor-Radio\nRede do servidor: §REDE_SRV§</TEXT>'
        : '<TEXT translate="true">Estudio da Radio Comunitaria Marajo\nRede do estudio: §REDE_EST§\nAtividade de: §ALUNO§</TEXT>'));
});

/* 5. gabarito: 23 itens (15 da rede com fio + 8 do Wi-Fi), com nomes em português */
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
    ['Roteador-Radio', 'Ports', 'FastEthernet0/1', 'Link to Switch-Estudio', 'Connects to FastEthernet0/2', 'Cabo até o Switch-Estudio (Fa0/2)'],
    ...WIFI.ALVOS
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
// cada item corrigido (folha com checkType 2) vale 1 ponto: sem isso os itens do lab 04 valiam 0 e a nota vinha só do Wi-Fi
{
    const a = xml.indexOf('<COMPARISONS>'), b = xml.indexOf('</COMPARISONS>');
    let n = 0;
    const c = xml.slice(a, b).replace(/(<NAME [^>]*checkType="2"[^>]*>[^<]*<\/NAME>\s*<ID[^>]*>[^<]*<\/ID>\s*<COMPONENTS>[^<]*<\/COMPONENTS>\s*<POINTS>)[^<]*(<\/POINTS>\s*<\/NODE>)/g, (m, p1, p2) => { n++; return p1 + '1' + p2; });
    if (n !== ALVOS.length) throw new Error('pontos: ' + n + ' itens, esperava ' + ALVOS.length);
    xml = xml.slice(0, a) + c + xml.slice(b);
}

/* 6. instruções em várias páginas, perfil e metadados */
// ---- referências visuais nas orientações do arquivo (o Packet Tracer 8 desenha as orientações com o Chromium do Qt WebEngine)
// Tudo conferido com o Packet Tracer 8.2.2 aberto: ícones reais, abas com traço azul-escuro, campos brancos sobre fundo cinza.
const icoPT = (f) => 'data:image/png;base64,' + fs.readFileSync(path.join(raiz, 'labs/img/av', f)).toString('base64');
const ui = (f, t) => '<b class="ui"><img src="' + icoPT('pt/' + f) + '" alt="" width="20" height="20">' + t + '</b>';
const dsp = (f, t) => '<b class="ui"><img src="' + icoPT(f) + '" alt="" height="17">' + t + '</b>';
const aba = (t) => '<span class="aba">' + t + '</span>';
const prt = (t, f) => '<b class="ui"><img src="' + icoPT('pt/' + (f || 'porta-eth.png')) + '" alt="" width="16" height="14">' + t + '</b>';
const chk = (t) => '<b class="chk"><i>✓</i>' + t + '</b>';
const rad = (t) => '<b class="rad"><i></i>' + t + '</b>';
const botao = (t) => '<span class="botao">' + t + '</span>';
const btn = (t) => '<span class="btn">' + t + '</span>';
// campos como na janela do programa: rótulo e campo branco já com o valor
const campos = (...c) => '<table class="form">' + c.map(([r, v]) => '<tr><td>' + r + '</td><td><span>' + v + '</span></td></tr>').join('') + '</table>';
const MASC = '255.255.255.0';
const PC = dsp('pt-pc.png', 'PC-Estudio'), SWE = dsp('pt-switch.png', 'Switch-Estudio'), RT = dsp('pt-roteador.png', 'Roteador-Radio'), SRV = dsp('pt-servidor.png', 'Servidor-Radio');
const CABO = ui('CopperStraight.png', 'Copper Straight-Through');
const WF = dsp('pt-wifi.png', 'Roteador-WiFi'), NBK = dsp('pt-notebook.png', 'Notebook-Locutor');

// mapa em SVG de onde clicar: esquema fiel da tela, com os ícones reais embutidos (não é captura)
function mapa(larg, alt, corpo, legenda) {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' + larg + '" height="' + alt + '" viewBox="0 0 ' + larg + ' ' + alt + '" font-family="Arial,Helvetica,sans-serif" font-size="11">' + corpo + '</svg>';
    return '<div class="mapa"><img src="data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64') + '" alt="' + legenda.replace(/<[^>]+>/g, '') + '" width="' + larg + '" height="' + alt + '"><p>' + legenda + '</p></div>';
}
const img = (f, x, y, w, h) => '<image x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" href="' + icoPT(f) + '" xlink:href="' + icoPT(f) + '"/>';
const anel = (x, y, r, n) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="rgba(224,162,0,.12)" stroke="#e0a200" stroke-width="3"/><circle cx="' + (x + r + 2) + '" cy="' + (y - r + 2) + '" r="9" fill="#e0a200"/><text x="' + (x + r + 2) + '" y="' + (y - r + 6) + '" text-anchor="middle" font-weight="bold" fill="#1a1200">' + n + '</text>';
const caixa = (x, y, w, h, cor, borda) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + (cor || '#fff') + '" stroke="' + (borda || '#b5b5b5') + '"/>';
const txt = (x, y, t, extra) => '<text x="' + x + '" y="' + y + '"' + (extra || '') + '>' + t + '</text>';
const leg = (...it) => it.map((t, k) => '<span class="n">' + (k + 1) + '</span> ' + t).join(' &nbsp; ');

// tela principal: barra de cima (Delete é o 3º ícone da 2ª barra) e painel do canto inferior esquerdo
const mapaTela = mapa(440, 232,
    caixa(1, 1, 438, 230, '#f0f0f0') + txt(8, 15, 'File  Edit  Options  View  Tools  Extensions  Window  Help', ' fill="#333"')
    + caixa(1, 22, 438, 22, '#f7f7f7', '#ddd')
    + caixa(1, 46, 438, 24, '#f7f7f7', '#ddd') + img('pt/selecionar.png', 8, 49, 18, 18) + img('pt/inspecionar.png', 32, 49, 18, 18) + img('pt/apagar.png', 56, 49, 20, 18) + anel(66, 58, 13, 3)
    + '<rect x="1" y="72" width="438" height="16" fill="#13294b"/>' + txt(8, 84, 'Logical   Physical', ' fill="#fff" font-weight="bold"')
    + caixa(1, 88, 438, 76, '#fff', '#ddd') + txt(150, 128, 'área de trabalho', ' fill="#9aa1ab"')
    + '<rect x="1" y="164" width="438" height="12" fill="#13294b"/>'
    + caixa(1, 176, 200, 54, '#fff', '#ccc') + ['grupo0.png', 'grupo1.png', 'grupo2.png', 'grupo3.png', 'grupo4.png', 'grupo5.png'].map((f, k) => img('pt/' + f, 6 + k * 32, 180, 26, 26)).join('')
    + caixa(6, 210, 188, 16, '#fff', '#ccc') + txt(10, 222, '[End Devices]', ' fill="#111"')
    + caixa(204, 176, 234, 54, '#fff', '#ccc') + txt(214, 222, '(Select a Device to Drag and Drop...)', ' fill="#555" font-size="9.5"')
    + anel(51, 193, 15, 1) + anel(115, 193, 15, 2),
    leg('End Devices', 'Connections (o raio)', 'Delete, para apagar um cabo errado'));
// roteador: aba Config, porta na lista INTERFACE, Port Status On, endereço e máscara
const abas = (nomes, ativa, x0) => { let x = x0, s = ''; nomes.forEach((n) => { const w = n.length * 6.6 + 16; s += txt(x + 8, 50, n, n === ativa ? ' fill="#000"' : ' fill="#111"') + (n === ativa ? '<rect x="' + (x + 2) + '" y="55" width="' + (w - 4) + '" height="3" fill="#13294b"/>' : ''); x += w; }); return s; };
const janela = (t, alt) => caixa(1, 1, 438, alt - 2, '#f0f0f0') + caixa(1, 1, 438, 28, '#fff', '#fff') + img('pt/pt-app.png', 8, 7, 16, 16) + txt(30, 20, t, ' font-size="12.5"') + txt(392, 20, '–   ☐   ✕', ' fill="#333"') + caixa(8, 34, 424, 26, '#fff', '#fff');
const mapaRoteador = mapa(440, 236,
    janela('Roteador-Radio', 236) + abas(['Physical', 'Config', 'CLI', 'Attributes'], 'Config', 8) + anel(105, 47, 14, 1)
    + caixa(8, 66, 116, 164, '#fff', '#333') + ['GLOBAL', 'Settings', 'Algorithm Settings', 'ROUTING', 'Static', 'RIP', 'SWITCHING', 'VLAN Database', 'INTERFACE', 'FastEthernet0/0', 'FastEthernet0/1'].map((n, k) => {
        const cab = n === n.toUpperCase(), y = 69 + k * 14.5;
        return caixa(11, y, 110, 13, '#fff', '#c8c8c8') + '<text x="66" y="' + (y + 10.5) + '" text-anchor="middle" font-size="9.5"' + (cab ? ' font-weight="bold"' : '') + '>' + n + '</text>';
    }).join('') + '<rect x="9" y="212" width="114" height="17" rx="3" fill="none" stroke="#e0a200" stroke-width="3"/><circle cx="122" cy="210" r="9" fill="#e0a200"/><text x="122" y="214" text-anchor="middle" font-weight="bold" fill="#1a1200">2</text>'
    + caixa(132, 66, 300, 164, '#f0f0f0', '#999') + '<text x="282" y="80" text-anchor="middle">FastEthernet0/1</text>'
    + txt(138, 100, 'Port Status') + '<rect x="388" y="90" width="12" height="12" rx="2" fill="#1f6fd1"/><path d="M391 96l2.5 2.5 4-5" stroke="#fff" stroke-width="1.8" fill="none"/>' + txt(404, 100, 'On') + anel(396, 96, 12, 3)
    + txt(138, 116, 'Bandwidth', ' fill="#666"') + txt(138, 130, 'MAC Address', ' fill="#666"')
    + caixa(140, 142, 286, 56, '#f0f0f0', '#aaa') + txt(148, 156, 'IP Configuration', ' font-size="10"') + txt(148, 172, 'IPv4 Address') + caixa(282, 162, 138, 14) + txt(148, 190, 'Subnet Mask') + caixa(282, 180, 138, 14) + anel(350, 178, 24, 4),
    leg('aba Config', 'a porta, embaixo de INTERFACE', 'Port Status On', 'IPv4 Address e Subnet Mask'));
// aba Desktop: a ordem dos ícones muda entre PC e servidor (conferido no programa)
const ICONES = { PC: [['ipconfig.png', 'IP Configuration'], ['dialup.png', 'Dial-up'], ['terminal.png', 'Terminal'], ['cmdprompt.png', 'Command Prompt'], ['browser.png', 'Web Browser']],
    SRV: [['ipconfig.png', 'IP Configuration'], ['terminal.png', 'Terminal'], ['cmdprompt.png', 'Command Prompt'], ['browser.png', 'Web Browser'], ['wireless.png', 'PC Wireless']] };
const mapaDesktop = (nome, abaNomes, tipo, alvos, legenda) => mapa(440, 160,
    janela(nome, 160) + abas(abaNomes, 'Desktop', 8) + caixa(8, 64, 424, 90, '#0f2342', '#0f2342')
    + ICONES[tipo].map(([f, n], k) => '<rect x="' + (22 + k * 84) + '" y="70" width="52" height="52" fill="#4fbfd8"/>' + img('pt/' + f, 24 + k * 84, 72, 48, 48) + '<text x="' + (48 + k * 84) + '" y="138" text-anchor="middle" fill="#fff" font-size="9.5">' + n + '</text>').join('')
    + alvos.map(([qual, n]) => {
        if (qual === 'aba') { let x = 8; for (const a of abaNomes) { const w = a.length * 6.6 + 16; if (a === 'Desktop') return anel(x + w / 2, 47, 15, n); x += w; } }
        const k = ICONES[tipo].findIndex(([, t]) => t === qual); return anel(48 + k * 84, 96, 30, n);
    }).join(''), legenda);
const ABAS_PC = ['Physical', 'Config', 'Desktop', 'Programming', 'Attributes'], ABAS_SRV = ['Physical', 'Config', 'Services', 'Desktop', 'Programming', 'Attributes'];

// ---- mapas da etapa Wi-Fi (telas conferidas no Packet Tracer 8.2.2)
const listaPT = (itens, sel, x0, y0, w) => itens.map((n, k) => {
    const y = y0 + k * 15.5, cab = n === n.toUpperCase() && n.length > 3;
    return caixa(x0 + 3, y, w - 6, 13.5, n === sel ? '#dbe9f9' : '#fff', '#c8c8c8') + '<text x="' + (x0 + w / 2) + '" y="' + (y + 10.5) + '" text-anchor="middle" font-size="9.5"' + (cab ? ' font-weight="bold"' : '') + '>' + n + '</text>';
}).join('');
const radioPT = (x, y, t, on) => '<circle cx="' + x + '" cy="' + y + '" r="5" fill="#fff" stroke="' + (on ? '#1f6fd1' : '#777') + '" stroke-width="' + (on ? 2 : 1) + '"/>' + (on ? '<circle cx="' + x + '" cy="' + y + '" r="2.4" fill="#1f6fd1"/>' : '') + txt(x + 9, y + 4, t);
const campoPT = (lx, fx, y, w, rot, val) => txt(lx, y + 11, rot) + caixa(fx, y, w, 15) + (val ? txt(fx + 4, y + 11, val, ' font-family="Consolas,monospace" font-weight="bold" fill="#0b3c78"') : '');
const ITR = ['GLOBAL', 'Settings', 'Algorithm Settings', 'INTERFACE', 'Internet', 'LAN', 'Wireless 2.4G', 'Wireless 5G(1)', 'Wireless 5G(2)', 'Wireless Guest 2.4G'];
const mapaPaletaWifi = mapa(440, 112,
    caixa(1, 1, 438, 110, '#fff', '#b5b5b5') + '<line x1="168" y1="1" x2="168" y2="110" stroke="#b5b5b5"/>'
    + ['grupo0', 'grupo1', 'grupo2', 'grupo3', 'grupo4', 'grupo5'].map((g, k) => img('pt/' + g + '.png', 5 + k * 27, 6, 24, 24)).join('')
    + caixa(5, 36, 158, 15, '#fff', '#c8c8c8') + txt(9, 47, '[Wireless Devices]', ' font-size="10"')
    + '<rect x="84" y="59" width="25" height="25" fill="#9fdcf0" stroke="#0b3c78"/>'
    + ['sub-router', 'sub-switch', 'sub-hub', 'sub-wireless', 'sub-security', 'sub-wan'].map((g, k) => img('pt/' + g + '.png', 6 + k * 27, 61, 21, 21)).join('')
    + ['Meraki', 'LAP-PT', '3702i', 'WLC', '3504', 'Home Router', 'AP-PT'].map((n, k) => {
        const x = 175 + k * 37;
        return caixa(x, 6, 34, 40, '#e9edf1', '#b5bcc5') + (n === 'Home Router' ? img('pt/HomeRouter.png', x + 8, 8, 18, 18) : '<rect x="' + (x + 6) + '" y="12" width="22" height="12" rx="2" fill="#4a9bb5"/>')
            + n.split(' ').map((p, i, a) => '<text x="' + (x + 17) + '" y="' + (a.length > 1 ? 34 + i * 8 : 40) + '" text-anchor="middle" font-size="7.5">' + p + '</text>').join('');
    }).join('')
    + anel(17, 18, 13, 1) + anel(96, 71, 14, 2) + anel(377, 26, 19, 3),
    leg('Network Devices', 'Wireless Devices', 'Home Router'));
const telaWifi = (sel, corpo, marcas, legenda) => mapa(440, 236,
    janela('Roteador-WiFi', 236) + abas(['Physical', 'Config', 'GUI', 'Attributes'], 'Config', 8)
    + caixa(8, 66, 116, 164, '#fff', '#333') + listaPT(ITR, sel, 8, 69, 116)
    + caixa(132, 66, 300, 164, '#f0f0f0', '#999') + corpo + marcas, legenda);
const mapaWifiInternet = telaWifi('Internet',
    '<text x="282" y="80" text-anchor="middle">Internet Settings</text>' + txt(140, 98, 'IP Configuration')
    + radioPT(146, 112, 'DHCP') + radioPT(146, 127, 'Static', true) + radioPT(146, 142, 'Media Bridge') + radioPT(146, 157, 'Wireless AP')
    + campoPT(140, 290, 166, 134, 'IPv4 Address', '') + campoPT(140, 290, 182, 134, 'Subnet Mask', '255.255.255.0')
    + campoPT(140, 290, 198, 134, 'Default Gateway', '') + campoPT(140, 290, 214, 134, 'DNS Server', ''),
    anel(112, 69 + 4 * 15.5 + 7, 8, 1) + anel(146, 127, 9, 2) + anel(418, 197, 12, 3),
    leg('Internet', 'Static', 'endereço, máscara, gateway e DNS'));
const mapaWifiSemFio = telaWifi('Wireless 2.4G',
    '<text x="282" y="80" text-anchor="middle">Wireless 2.4G Settings</text>'
    + campoPT(140, 290, 88, 134, 'SSID', 'RadioMarajo') + campoPT(140, 290, 106, 134, '2.4 GHz Channel', '6 - 2.437GHz')
    + txt(140, 136, 'Authentication') + radioPT(146, 150, 'Disabled') + radioPT(226, 150, 'WEP') + radioPT(146, 166, 'WPA-PSK') + radioPT(226, 166, 'WPA2-PSK', true) + radioPT(146, 182, 'WPA') + radioPT(226, 182, 'WPA2')
    + campoPT(300, 360, 158, 66, 'PSK Pass', 'marajo2026') + campoPT(140, 290, 204, 134, 'Encryption Type', 'AES'),
    anel(112, 69 + 6 * 15.5 + 7, 8, 1) + anel(418, 95, 9, 2) + anel(226, 166, 9, 3) + anel(418, 165, 9, 4),
    leg('Wireless 2.4G', 'SSID', 'WPA2-PSK', 'PSK Pass Phrase'));
const mapaNotebookWifi = mapa(440, 236,
    janela('Notebook-Locutor', 236) + abas(['Physical', 'Config', 'Desktop', 'Programming', 'Attributes'], 'Config', 8)
    + caixa(8, 66, 116, 164, '#fff', '#333') + listaPT(['GLOBAL', 'Settings', 'Algorithm Settings', 'INTERFACE', 'Wireless0', 'Bluetooth'], 'Wireless0', 8, 69, 116)
    + caixa(132, 66, 300, 164, '#f0f0f0', '#999') + '<text x="282" y="80" text-anchor="middle">Wireless0</text>'
    + campoPT(140, 290, 88, 134, 'SSID', 'RadioMarajo')
    + txt(140, 120, 'Authentication') + radioPT(146, 134, 'Disabled') + radioPT(226, 134, 'WEP') + radioPT(146, 150, 'WPA-PSK') + radioPT(226, 150, 'WPA2-PSK', true)
    + campoPT(300, 360, 142, 66, 'PSK Pass', 'marajo2026') + campoPT(140, 290, 168, 134, 'Encryption Type', 'AES')
    + txt(140, 198, 'IP Configuration') + radioPT(146, 210, 'DHCP', true) + radioPT(146, 224, 'Static') + campoPT(230, 300, 203, 124, 'IPv4', '192.168.0.x')
    + anel(112, 69 + 4 * 15.5 + 7, 8, 1) + anel(418, 95, 9, 2) + anel(226, 150, 9, 3) + anel(418, 149, 9, 4) + anel(146, 210, 9, 5),
    leg('Wireless0', 'SSID', 'WPA2-PSK', 'PSK Pass Phrase', 'DHCP'));

const css = '<style>body{font-family:Arial,Helvetica,sans-serif;font-size:14pt;color:#162033;line-height:1.6;margin:14px 16px}'
    + '.k{font-size:11pt;color:#1d5fa8;font-weight:bold;margin:0 0 2px}h1{font-size:18pt;margin:0 0 8px;border-bottom:2px solid #1d5fa8;padding-bottom:5px}'
    + '.e{font-size:14pt;color:#124888;font-weight:bold;margin:12px 0 6px}.s{font-weight:bold;color:#162033;margin:16px 0 4px;padding-bottom:2px;border-bottom:1px solid #d5dde8}.o{color:#3d4b60;font-size:13pt}'
    + 'ol{margin:4px 0 10px;padding-left:26px}li{margin:0 0 7px;padding-left:2px}li::marker{color:#1d5fa8;font-weight:bold}li .form{margin:6px 0 2px}'
    + 'p{margin:0 0 10px}code{font-family:Consolas,monospace;font-weight:bold;color:#0b3c78;background:#f0f5fc;padding:1px 4px}'
    + '.v{border-left:4px solid #2e9b5f;padding:2px 0 2px 10px;margin:12px 0;font-size:13pt;color:#154d2b}'
    + '.a{font-size:11pt;color:#52637a;margin-top:12px}'
    + '.ui{white-space:nowrap}.ui img{vertical-align:-4px;margin-right:4px}'
    + '.aba{font-family:"Segoe UI",Arial,sans-serif;border-bottom:3px solid #13294b;padding:0 2px;white-space:nowrap}'
    + '.btn{font-family:"Segoe UI",Arial,sans-serif;background:#13294b;color:#fff;border-radius:12px;padding:1px 10px;white-space:nowrap}'
    + '.botao{font-family:"Segoe UI",Arial,sans-serif;background:#f0f0f0;border:1px solid #adadad;border-radius:2px;padding:0 9px;white-space:nowrap}'
    + '.chk,.rad{white-space:nowrap}.chk i{display:inline-block;width:15px;height:15px;line-height:15px;text-align:center;font-style:normal;font-size:11px;color:#fff;background:#1f6fd1;border-radius:3px;margin-right:4px}'
    + '.rad i{display:inline-block;width:9px;height:9px;border:3px solid #1f6fd1;border-radius:50%;margin-right:4px;vertical-align:-1px;background:radial-gradient(#1f6fd1 40%,#fff 45%)}'
    + '.form{border-collapse:separate;border-spacing:10px 6px;background:#f0f0f0;border:1px solid #c8c8c8;margin:4px 0 12px;font-family:"Segoe UI",Arial,sans-serif;font-size:12.5pt}'
    + '.form td:first-child{color:#111;padding-right:6px;white-space:nowrap}.form span{display:inline-block;min-width:150px;background:#fff;border:1px solid #c8c8c8;border-bottom-color:#8a8a8a;padding:2px 8px;font-family:Consolas,monospace;font-weight:bold;color:#0b3c78}'
    + '.mapa{margin:8px 0 12px}.mapa img{max-width:100%;height:auto}.mapa p{margin:2px 0 0;font-size:11pt;color:#52637a}'
    + '.n{display:inline-block;width:17px;height:17px;line-height:17px;text-align:center;border-radius:50%;background:#e0a200;color:#1a1200;font-weight:bold;font-size:10pt}</style>';
function pagina(n, titulo, corpo, verif) {
    return '<PAGE translate="true" tabify="0" title=""><![CDATA[<html><head><meta charset="utf-8">' + css + '</head><body>'
        + '<p class="k">IFPA Campus Breves · Redes de Computadores · Atividade avaliativa</p>'
        + '<h1>Rádio Comunitária Marajó no ar</h1>'
        + '<p class="e">Etapa ' + n + ' de 6 · ' + titulo + '</p>' + corpo
        + (verif ? '<p class="v">Para conferir, clique em ' + btn('Check Results') + ' e abra <b>Assessment Items</b>: ' + verif + '</p>' : '')
        + '<p class="a">Atividade de <b>§ALUNO§</b></p></body></html>]]></PAGE>';
}
// cada etapa em tópicos: subtítulo curto por tarefa e uma ação por item numerado
const tarefa = (t) => '<p class="s">' + t + '</p>';
const passos = (...it) => '<ol>' + it.map((x) => '<li>' + x + '</li>').join('') + '</ol>';
const obs = (t) => '<p class="o">' + t + '</p>';
const PAGINAS = [
    pagina(1, 'Montar o estúdio: computador e cabos',
        obs('Dica: marque ' + chk('Dock') + ', embaixo desta janela, para encaixar estas orientações ao lado da rede.')
        + '<p>O estúdio ainda está vazio. Veja onde ficam as coisas na tela:</p>'
        + mapaTela
        + tarefa('1. Traga o computador')
        + passos('No canto de baixo, à esquerda, clique em ' + ui('grupo1.png', 'End Devices') + '.',
            'Clique em ' + ui('ArtificialWorkstation.png', 'PC') + '.',
            'Clique no espaço branco, à esquerda do ' + SWE + '. Aparece o PC0.')
        + tarefa('2. Dê o nome certo a ele')
        + passos('Clique no PC0 e abra a aba ' + aba('Config') + '.',
            'Apague PC0 e escreva o nome assim, com hífen e sem acento:' + campos(['Display Name', 'PC-Estudio']),
            'Feche a janela.')
        + tarefa('3. Ligue o computador ao switch')
        + passos('Clique em ' + ui('grupo3.png', 'Connections') + ' e escolha ' + CABO + ' (linha preta contínua).',
            'Clique no ' + PC + ' e escolha ' + prt('FastEthernet0') + '.',
            'Clique no ' + SWE + ' e escolha ' + prt('FastEthernet0/1') + '.')
        + tarefa('4. Ligue o switch ao roteador')
        + passos('Escolha outro ' + CABO + '.',
            'Clique no ' + SWE + ' e escolha ' + prt('FastEthernet0/2') + '.',
            'Clique no ' + RT + ' e escolha ' + prt('FastEthernet0/1') + '.')
        + obs('Errou a porta? Clique em ' + ui('apagar.png', 'Delete') + ' (3º ícone da segunda barra de cima), clique no cabo errado e ligue de novo.'),
        'os 2 itens <b>Link to Switch-Estudio</b> (um no PC-Estudio, outro no Roteador-Radio).'),
    pagina(2, 'Ligar o roteador às duas redes',
        '<p>As duas portas do roteador vêm desligadas. Você vai ligar cada uma e dar um endereço a ela.</p>'
        + mapaRoteador
        + tarefa('1. Porta do lado do estúdio')
        + passos('Clique no ' + RT + ' e abra a aba ' + aba('Config') + '.',
            'Embaixo de INTERFACE, clique em ' + prt('FastEthernet0/1') + '.',
            'Em Port Status, marque ' + chk('On') + '.',
            'Preencha:' + campos(['IPv4 Address', '§RT_EST§'], ['Subnet Mask', MASC]))
        + tarefa('2. Porta do lado do servidor')
        + passos('Clique em ' + prt('FastEthernet0/0') + '.',
            'Marque ' + chk('On') + '.',
            'Preencha:' + campos(['IPv4 Address', '§RT_SRV§'], ['Subnet Mask', MASC]))
        + obs('Ao ligar as portas, os triângulos nas pontas dos cabos ficam verdes.'),
        'os 6 itens do <b>Roteador-Radio</b>.'),
    pagina(3, 'Endereçar o servidor da rádio',
        mapaDesktop('Servidor-Radio', ABAS_SRV, 'SRV', [['aba', 1], ['IP Configuration', 2]], leg('aba Desktop', 'IP Configuration'))
        + passos('Clique no ' + SRV + ' e abra a aba ' + aba('Desktop') + '.',
            'Clique em ' + ui('ipconfig.png', 'IP Configuration') + '.',
            'Confira se ' + rad('Static') + ' está marcado.',
            'Preencha:' + campos(['IPv4 Address', '§SRV_IP§'], ['Subnet Mask', MASC], ['Default Gateway', '§RT_SRV§']))
        + obs('O DNS Server do servidor fica como está. Não tem botão de salvar: o valor vale assim que você sai do campo.'),
        'os 3 itens do <b>Servidor-Radio</b>.'),
    pagina(4, 'Endereçar o computador do estúdio',
        mapaDesktop('PC-Estudio', ABAS_PC, 'PC', [['aba', 1], ['IP Configuration', 2]], leg('aba Desktop', 'IP Configuration'))
        + passos('Clique no ' + PC + ' e abra a aba ' + aba('Desktop') + '.',
            'Clique em ' + ui('ipconfig.png', 'IP Configuration') + '.',
            'Deixe ' + rad('Static') + ' marcado.',
            'Preencha:' + campos(['IPv4 Address', '§PC_IP§'], ['Subnet Mask', MASC], ['Default Gateway', '§RT_EST§'], ['DNS Server', '§SRV_IP§']))
        + obs('O gateway do computador é a porta do roteador do lado do estúdio. O DNS Server é o servidor da rádio.'),
        'os 4 itens de endereço do <b>PC-Estudio</b>.'),
    pagina(5, 'Colocar o Wi-Fi no estúdio',
        '<p>O locutor quer usar o notebook sem fio. Você vai colocar um roteador Wi-Fi ligado ao ' + SWE + ' e conectar o ' + NBK + ' a ele. O notebook recebe o endereço sozinho, por DHCP.</p>'
        + mapaPaletaWifi
        + tarefa('1. Traga o roteador Wi-Fi')
        + passos('No canto de baixo, à esquerda, clique em ' + ui('grupo0.png', 'Network Devices') + ' e depois em ' + ui('sub-wireless.png', 'Wireless Devices') + '.',
            'Clique em ' + ui('HomeRouter.png', 'Home Router') + ' e depois no espaço branco, perto do ' + NBK + '. Ele aparece com o nome Wireless Router0.',
            'Clique no roteador novo, aba ' + aba('Config') + ', e troque o nome:' + campos(['Display Name', 'Roteador-WiFi']))
        + tarefa('2. Ligue o roteador ao switch')
        + passos('Escolha ' + CABO + '.',
            'Clique no ' + WF + ' e escolha ' + prt('Internet', 'porta-giga.png') + ' (a primeira da lista).',
            'Clique no ' + SWE + ' e escolha ' + prt('FastEthernet0/3') + '.')
        + tarefa('3. Dê ao roteador um endereço na rede do estúdio')
        + mapaWifiInternet
        + passos('No ' + WF + ', aba ' + aba('Config') + ', clique em <b>Internet</b> (embaixo de INTERFACE).',
            'Marque ' + rad('Static') + ' e preencha:' + campos(['IPv4 Address', '§WIFI_IP§'], ['Subnet Mask', MASC], ['Default Gateway', '§RT_EST§'], ['DNS Server', '§SRV_IP§']))
        + tarefa('4. Crie a rede Wi-Fi')
        + mapaWifiSemFio
        + passos('Ainda na aba ' + aba('Config') + ', clique em <b>Wireless 2.4G</b>.',
            'Preencha o nome da rede:' + campos(['SSID', 'RadioMarajo']),
            'Em Authentication, marque ' + rad('WPA2-PSK') + ' e escreva a senha:' + campos(['PSK Pass Phrase', 'marajo2026']))
        + tarefa('5. Conecte o notebook')
        + mapaNotebookWifi
        + passos('Clique no ' + NBK + ', aba ' + aba('Config') + ', e clique em <b>Wireless0</b> (embaixo de INTERFACE).',
            'Preencha o mesmo nome de rede e a mesma senha:' + campos(['SSID', 'RadioMarajo'], ['PSK Pass Phrase', 'marajo2026']) + 'com ' + rad('WPA2-PSK') + ' marcado.',
            'Mais embaixo, em IP Configuration, marque ' + rad('DHCP') + '.')
        + obs('Deu certo quando, em alguns segundos, o IPv4 Address do notebook vira <b>192.168.0.x</b>. Se ficar 169.254.x.x, confira o SSID e a senha: têm que ser iguais aos do roteador.'),
        'os 8 itens do <b>Roteador-WiFi</b> e do <b>Notebook-Locutor</b>.'),
    pagina(6, 'Testar e entregar',
        mapaDesktop('PC-Estudio', ABAS_PC, 'PC', [['Command Prompt', 1], ['Web Browser', 2]], leg('Command Prompt', 'Web Browser'))
        + tarefa('1. Teste com ping')
        + passos('No ' + PC + ', abra a aba ' + aba('Desktop') + ' e clique em ' + ui('cmdprompt.png', 'Command Prompt') + '.',
            'Digite <code>ping §SRV_IP§</code> e aperte Enter.',
            'Deu certo quando aparece <b>Reply from</b>. O primeiro “Request timed out” é normal.')
        + tarefa('2. Abra a página da rádio')
        + passos('Feche o Command Prompt e clique em ' + ui('browser.png', 'Web Browser') + '.',
            'Escreva o endereço do servidor:' + campos(['URL', '§SRV_IP§']),
            'Clique em ' + botao('Go') + '. A página da rádio aparece.')
        + tarefa('3. Teste pelo Wi-Fi')
        + passos('No ' + NBK + ', aba ' + aba('Desktop') + ', abra ' + ui('browser.png', 'Web Browser') + '.',
            'Escreva o mesmo endereço do servidor e clique em ' + botao('Go') + ':' + campos(['URL', '§SRV_IP§']),
            'A página da rádio aparece também no notebook, agora pelo Wi-Fi.')
        + tarefa('4. Confira e entregue')
        + passos('Clique em ' + btn('Check Results') + ', embaixo desta janela. O total deve chegar a 100%. Se faltar algo logo depois de conectar o notebook, espere uns segundos e clique de novo: o Wi-Fi demora um pouco para se conectar.',
            'Salve com <b>File › Save</b>.',
            'Entregue o arquivo na Sala de Aula.'),
        'os 23 itens, com 100% de conclusão.')
];
// site da rádio no Servidor-Radio (no lugar da página padrão 'Learn IP' do Packet Tracer)
{ const site = require('./site-radio.cjs').aplicar(xml); if (site.trocados !== 6) throw new Error('site da rádio: ' + site.trocados + ' de 6'); xml = site.xml; }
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
if (/Connect to a Web Server|<CLUSTER>\s*<NAME translate="true">Internet</.test(xml)) throw new Error('sobrou texto em inglês do lab 04');
const sobra = xml.match(/192\.168\.1\.\d+|172\.33\.\d+\.\d+/);
if (sobra) throw new Error('sobrou endereço do lab 04: ' + sobra[0]);
['§ALUNO§', '§ASSINATURA§', '§SENHA§', '§REDE_EST§', '§PC_IP§'].forEach((t) => { if (!xml.includes(t)) throw new Error('faltou marcador ' + t); });
fs.writeFileSync(destino, zlib.deflateSync(Buffer.from(xml, 'utf8'), { level: 9 }));
console.log('modelo gerado:', path.relative(raiz, destino), Math.round(fs.statSync(destino).size / 1024) + ' KB');
