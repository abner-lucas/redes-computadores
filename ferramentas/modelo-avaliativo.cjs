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
        ? '<TEXT translate="true">Servidor-Radio\nRede do servidor: §REDE_SRV§/24</TEXT>'
        : '<TEXT translate="true">Estudio da Radio Comunitaria Marajo\nRede do estudio: §REDE_EST§/24\nAtividade de: §ALUNO§</TEXT>'));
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
const css = '<style>body{font-family:Arial,Helvetica,sans-serif;font-size:14pt;color:#162033;line-height:1.5;margin:14px 16px}'
    + '.k{font-size:11pt;color:#1d5fa8;font-weight:bold;margin:0 0 2px}h1{font-size:18pt;margin:0 0 8px;border-bottom:2px solid #1d5fa8;padding-bottom:5px}'
    + '.e{font-size:14pt;background:#e8f1fc;color:#124888;font-weight:bold;padding:4px 8px;border-left:4px solid #1d5fa8;margin:8px 0}'
    + 'code{font-family:Consolas,monospace;font-weight:bold;color:#0b3c78;background:#f0f5fc;padding:1px 4px}'
    + 'ol{margin:6px 0;padding-left:20px}li{margin-bottom:5px}.v{background:#eefaf2;border:1px solid #9fd4b4;padding:10px 12px;margin-top:12px;font-size:13pt;color:#154d2b}'
    + '.a{font-size:11pt;color:#52637a;margin-top:10px}</style>';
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
        '<p><b>Dica:</b> marque a caixa <b>Dock</b>, embaixo desta janela, para encaixar as orientações ao lado da rede.</p>'
        + '<p>O estúdio ainda não tem computador nem cabos. Monte assim:</p><ol>'
        + '<li>No canto inferior esquerdo, clique em <b>End Devices</b>, depois em <b>PC</b>, e clique na área de trabalho, à esquerda do <b>Switch-Estudio</b>.</li>'
        + '<li>Clique no PC novo → aba <b>Config</b> → em <b>Display Name</b> apague <b>PC0</b> e escreva <code>PC-Estudio</code> (exatamente assim). Feche a janela.</li>'
        + '<li>Clique em <b>Connections</b> (o raio) → <b>Copper Straight-Through</b> (linha preta contínua).</li>'
        + '<li>Clique no <b>PC-Estudio</b> → <b>FastEthernet0</b>; depois no <b>Switch-Estudio</b> → <b>FastEthernet0/1</b>.</li>'
        + '<li>Outro <b>Copper Straight-Through</b>: <b>Switch-Estudio</b> → <b>FastEthernet0/2</b>; depois <b>Roteador-Radio</b> → <b>FastEthernet0/1</b>.</li></ol>'
        + '<p><b>Errou a porta?</b> A lista só mostra as portas livres. Clique no <b>X</b> (Delete) da barra de cima, clique no cabo errado para apagá-lo e ligue de novo.</p>',
        'os 2 itens <b>Link to Switch-Estudio → Connects to</b> (um no PC-Estudio, outro no Roteador-Radio).'),
    pagina(2, 'Ligar o roteador às duas redes',
        '<p>Clique no <b>Roteador-Radio</b> e abra a aba <b>Config</b>.</p><ol>'
        + '<li>Em <b>INTERFACE</b>, clique em <b>FastEthernet0/1</b> (estúdio): marque <b>Port Status: On</b>, <b>IPv4 Address</b> <code>§RT_EST§</code>, <b>Subnet Mask</b> <code>255.255.255.0</code>.</li>'
        + '<li>Clique em <b>FastEthernet0/0</b> (servidor): marque <b>On</b>, <b>IPv4 Address</b> <code>§RT_SRV§</code>, <b>Subnet Mask</b> <code>255.255.255.0</code>.</li></ol>',
        'os 6 itens do <b>Roteador-Radio</b>.'),
    pagina(3, 'Endereçar o servidor da rádio',
        '<p>Clique no <b>Servidor-Radio</b> → aba <b>Desktop</b> → <b>IP Configuration</b>, modo <b>Static</b>:</p><ol>'
        + '<li><b>IPv4 Address</b>: <code>§SRV_IP§</code></li><li><b>Subnet Mask</b>: <code>255.255.255.0</code></li>'
        + '<li><b>Default Gateway</b>: <code>§RT_SRV§</code></li></ol>',
        'os 3 itens do <b>Servidor-Radio</b>.'),
    pagina(4, 'Endereçar o computador do estúdio',
        '<p>Clique no <b>PC-Estudio</b> → aba <b>Desktop</b> → <b>IP Configuration</b>, modo <b>Static</b>:</p><ol>'
        + '<li><b>IPv4 Address</b>: <code>§PC_IP§</code></li><li><b>Subnet Mask</b>: <code>255.255.255.0</code></li>'
        + '<li><b>Default Gateway</b>: <code>§RT_EST§</code></li><li><b>DNS Server</b>: <code>§SRV_IP§</code></li></ol>',
        'os 4 itens de endereço do <b>PC-Estudio</b>.'),
    pagina(5, 'Testar e entregar',
        '<ol><li>No <b>PC-Estudio</b>, abra <b>Desktop → Command Prompt</b> e digite <code>ping §SRV_IP§</code>. A primeira resposta pode falhar; as outras devem mostrar <b>Reply from</b>.</li>'
        + '<li>Abra <b>Desktop → Web Browser</b>, digite <code>§SRV_IP§</code> em <b>URL</b> e clique em <b>Go</b>: a página do servidor aparece.</li>'
        + '<li>Clique em <b>Check Results</b>: o total deve chegar a 100%.</li>'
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
