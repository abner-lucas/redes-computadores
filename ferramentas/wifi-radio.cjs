/*
 * Wi-Fi do estúdio na atividade avaliativa: roteador sem fio (HomeRouter-PT-AC) ligado ao Switch-Estudio
 * e um notebook que recebe endereço por DHCP e abre a página do Servidor-Radio.
 * Equipamentos e nós do gabarito vêm do Laboratório 03 (mesmo modelo de roteador e de notebook).
 * - rede do aluno e inicial: só o Notebook-Locutor, com placa sem fio e sem configuração
 * - gabarito: Roteador-WiFi configurado + cabo Internet → Switch-Estudio Fa0/3 + notebook conectado
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const PKA = require('../labs/pka.js');

const SSID = 'RadioMarajo', SENHA = 'marajo2026', MASC = '255.255.255.0';
const RT = 'Roteador-WiFi', NB = 'Notebook-Locutor';
const POS = { [RT]: [320, 430], [NB]: [140, 430] };

const lab03 = (() => {
    const arq = path.join(__dirname, '..', 'labs/arquivos/Laboratorio_03_Roteador_Sem_Fio_e_Clientes.pka');
    return zlib.inflateSync(Buffer.from(PKA.abrir(fs.readFileSync(arq)).subarray(4))).toString('utf8');
})();
function redes(xml) {
    const out = []; let i = 0;
    while ((i = xml.indexOf('<PACKETTRACER5>', i)) >= 0) { const f = xml.indexOf('</PACKETTRACER5>', i); out.push([i, f]); i = f; }
    return out;
}
function dispositivo(rede, nome) {
    const d = rede.split('<DEVICE>').slice(1).find((x) => (x.match(/<NAME[^>]*>([^<]*)/) || [])[1] === nome);
    if (!d) throw new Error('lab 03 sem ' + nome);
    return '<DEVICE>' + d.slice(0, d.indexOf('</DEVICE>') + '</DEVICE>'.length);
}
// equipamentos criados no próprio Packet Tracer 8.2.2 (os do lab 03 abriam, mas o notebook não se associava ao Wi-Fi):
// wifi-notebook.pkt = Laptop0 com a placa WPC300N, sem configurar
// wifi-gabarito.pkt = Wireless Router0 (Internet estática 10.77.77.250/24, gw 10.77.77.1, DNS 10.66.66.77, SSID e senha) + Laptop0 conectado por DHCP
const nativo = (f) => { const x = zlib.inflateSync(Buffer.from(PKA.abrir(fs.readFileSync(path.join(__dirname, f))).subarray(4))).toString('utf8'); return x.slice(x.indexOf('<PACKETTRACER5>'), x.indexOf('</PACKETTRACER5>')); };
const nAluno = nativo('wifi-notebook.pkt'), nGab = nativo('wifi-gabarito.pkt');
const ORIGEM = { rtResp: dispositivo(nGab, 'Wireless Router0'), nbResp: dispositivo(nGab, 'Laptop0'), nbAluno: dispositivo(nAluno, 'Laptop0') };

function trocar(t, de, para) { if (!t.includes(de)) throw new Error('wifi: não achei ' + de); return t.split(de).join(para); }
const guid = () => '{' + crypto.randomUUID() + '}';

// ---- compatibilidade: os equipamentos foram criados no 8.2.2; tira o que só o formato 8.2 conhece
// (estado do DHCPv6, CONTAINER_ID da vista física e concessões de DHCP já registradas). Nada disso é usado na atividade.
function semTags82(d) {
    const s = d.replace(/<ENABLED_PORTS>[\s\S]*?<\/ENABLED_PORTS>/g, (b) => (/<DHCPV6_CLIENT>/.test(b) ? '<ENABLED_PORTS/>' : b))
        .replace(/\s*<CONTAINER_ID>[^<]*<\/CONTAINER_ID>/g, '')
        .replace(/<DHCP_POOL_LEASES>[\s\S]*?<\/DHCP_POOL_LEASES>/g, '<DHCP_POOL_LEASES/>');
    if (/<(DHCPV6_CLIENT|CONTAINER_ID|DHCP_POOL_LEASE)>/.test(s)) throw new Error('wifi: sobrou tag do formato 8.2');
    return s;
}

// ---- vista física: cada equipamento tem um nó (com UUID) na árvore física da sua rede
function inicioDoNo(t, i) {
    const re = /<\/?NODE>/g; const toks = []; let m;
    while ((m = re.exec(t)) && m.index < i) toks.push(m);
    let d = 0;
    for (let k = toks.length - 1; k >= 0; k--) { if (toks[k][0] === '</NODE>') d++; else { if (d === 0) return toks[k].index; d--; } }
    throw new Error('nó físico sem início');
}
function noFisico(rede, uuid) {
    const i = rede.indexOf('<UUID_STR>' + uuid + '</UUID_STR>');
    if (i < 0) throw new Error('nó físico ' + uuid + ' não achado');
    const s = inicioDoNo(rede, i), re = /<\/?NODE>/g; re.lastIndex = s; let d = 0, m;
    while ((m = re.exec(rede))) { d += m[0] === '<NODE>' ? 1 : -1; if (d === 0) return rede.slice(s, m.index + 7); }
    throw new Error('nó físico sem fim');
}
// põe "no" como filho do nó físico "pai" (logo antes do </CHILDREN> do próprio pai)
function inserirFilho(rede, pai, no) {
    const i = rede.indexOf('<UUID_STR>' + pai + '</UUID_STR>');
    const s = inicioDoNo(rede, i), c = rede.indexOf('<CHILDREN', s);
    if (rede.startsWith('<CHILDREN/>', c)) return rede.slice(0, c) + '<CHILDREN>' + no + '</CHILDREN>' + rede.slice(c + 11);
    const re = /<CHILDREN>|<CHILDREN\/>|<\/CHILDREN>/g; re.lastIndex = c; let d = 0, m;
    while ((m = re.exec(rede))) {
        if (m[0] === '<CHILDREN/>') continue;
        d += m[0] === '<CHILDREN>' ? 1 : -1;
        if (d === 0) return rede.slice(0, m.index) + no + rede.slice(m.index);
    }
    throw new Error('CHILDREN do nó físico pai');
}

// posição lógica e física (na mesma sala dos outros equipamentos, para o sinal alcançar)
// sala = caminho físico até o Main Wiring Closet da rede de destino; origem = rede do lab 03 de onde o equipamento veio
function posicionar(dev, nome, sala, origem) {
    const [x, y] = POS[nome];
    dev = dev.replace(/(<LOGICAL>\s*<X>)[^<]*(<\/X>\s*<Y>)[^<]*(<\/Y>\s*<DEVCLUSTERID>)[^<]*/, '$1' + x + '$2' + y + '$3' + '1-1')
        .replace(/<CUSTOM_IMAGE_PHYSICAL>[^<]*<\/CUSTOM_IMAGE_PHYSICAL>/, '<CUSTOM_IMAGE_PHYSICAL></CUSTOM_IMAGE_PHYSICAL>')
        .replace(/<CUSTOM_IMAGE_LOGICAL>[^<]*<\/CUSTOM_IMAGE_LOGICAL>/, '<CUSTOM_IMAGE_LOGICAL></CUSTOM_IMAGE_LOGICAL>');
    const fisico = (dev.match(/<PHYSICAL>([^<]*)<\/PHYSICAL>/) || [])[1];
    const antigo = fisico.split(',').pop(), novo = guid();
    // o roteador novo do aluno aparece no Corporate Office perto de (86, 344); o notebook fica ao lado, dentro do alcance de 250 m
    const fx = nome === RT ? 86 : 140, fy = nome === RT ? 344 : 320;
    const no = noFisico(origem, antigo).split(antigo).join(novo)
        .replace(/^<NODE>\s*<X>[^<]*<\/X>\s*<Y>[^<]*<\/Y>/, '<NODE>\n<X>' + fx + '</X>\n<Y>' + fy + '</Y>')
        .replace(/(<NAME translate="true">)[^<]*(<\/NAME>)/, '$1' + nome + '$2');
    dev = dev.replace(/<PHYSICAL>[^<]*<\/PHYSICAL>/, '<PHYSICAL>' + sala + ',' + novo + '</PHYSICAL>')
        .replace(/<PARENT_PATH>[^<]*<\/PARENT_PATH>/, '<PARENT_PATH>' + sala + '</PARENT_PATH>')
        .replace(/<CONTAINER_ID>[^<]*<\/CONTAINER_ID>/, '<CONTAINER_ID>' + sala.split(',').pop() + '</CONTAINER_ID>')
        .replace(/(<PHYSICAL_CPUR>\s*<X_PN>)[^<]*(<\/X_PN>\s*<Y_PN>)[^<]*(<\/Y_PN>\s*<X>)[^<]*(<\/X>\s*<Y>)[^<]*/, '$10$20$3' + fx + '$4' + fy)
        .replace(/<SAVE_REF_ID>[^<]*<\/SAVE_REF_ID>/, '<SAVE_REF_ID>save-ref-id:' + BigInt('0x' + crypto.randomBytes(8).toString('hex')).toString() + '</SAVE_REF_ID>');
    return { dev: semTags82(dev), no };
}

function roteadorGabarito(sala) {
    // valores de teste do arquivo nativo viram os marcadores de cada aluno
    const d = trocar(ORIGEM.rtResp, ">Wireless Router0<", ">" + RT + "<")
        .split("10.77.77.250").join("§WIFI_IP§").split("10.77.77.1").join("§RT_EST§").split("10.66.66.77").join("§SRV_IP§")
        .split("10.77.77.0").join("§P_EST§.0");
    if (/10.77.77|10.66.66/.test(d)) throw new Error("wifi: sobrou endereço de teste no roteador");
    return posicionar(d, RT, sala, nGab);
}
function notebook(sala, gabarito) {
    let d = trocar(gabarito ? ORIGEM.nbResp : ORIGEM.nbAluno, ">Laptop0<", ">" + NB + "<").split("Wireless Router0").join(RT);
    // o Laptop nativo vem com DHCP ligado no perfil sem fio; o aluno é quem liga (senão o item vem de graça)
    if (!gabarito) {
        d = d.replace(/(<SSID>Default<\/SSID>[\s\S]*?<DHCP_ENABLED>)1(<\/DHCP_ENABLED>)/g, '$10$2')
            .replace(/(<DHCP_CLIENT>\s*<PORT_DATA_MAP>)\s*<PORT_DATA_ENTRY>\s*<PORT>Wireless0<\/PORT>\s*<\/PORT_DATA_ENTRY>/, '$1');
        if (/<DHCP_CLIENT>\s*<PORT_DATA_MAP>\s*<PORT_DATA_ENTRY>\s*<PORT>Wireless0/.test(d)) throw new Error('wifi: DHCP do notebook continua ligado');
    }
    return posicionar(d, NB, sala, gabarito ? nGab : nAluno);
}

// sala de uma rede: caminho físico até o Corporate Office (onde o Packet Tracer põe os equipamentos novos do aluno)
function salaDe(rede) {
    const sv = rede.split('<DEVICE>').slice(1).find((x) => /<NAME[^>]*>Servidor-Radio</.test(x));
    return (sv.match(/<PARENT_PATH>([^<]*)<\/PARENT_PATH>/) || [])[1].split(',').slice(0, 3).join(',');
}
function refDe(rede, nome) {
    const d = rede.split('<DEVICE>').slice(1).find((x) => (x.match(/<NAME[^>]*>([^<]*)/) || [])[1] === nome);
    return (d.match(/<SAVE_REF_ID>([^<]*)/) || [])[1];
}

/* coloca os equipamentos nas 3 redes (k = 0 aluno, 1 inicial, 2 gabarito) */
function equipamentos(xml) {
    const pos = redes(xml);
    for (let k = pos.length - 1; k >= 0; k--) {
        const [a, b] = pos[k];
        let rede = xml.slice(a, b);
        const sala = salaDe(rede);
        const pai = sala.split(',').pop();
        const n = notebook(sala, k === 2);
        let novos = n.dev;
        rede = inserirFilho(rede, pai, n.no);
        if (k === 2) {
            const g = roteadorGabarito(sala), rt = g.dev;
            rede = inserirFilho(rede, pai, g.no);
            novos = rt + novos;
            const refRt = (rt.match(/<SAVE_REF_ID>([^<]*)/) || [])[1], refSw = refDe(rede, 'Switch-Estudio');
            const modelo = rede.match(/<LINK>[\s\S]*?<\/LINK>/)[0];
            const cabo = modelo.replace(/<FROM>[^<]*<\/FROM>\s*<PORT>[^<]*<\/PORT>\s*<TO>[^<]*<\/TO>\s*<PORT>[^<]*<\/PORT>/,
                '<FROM>' + refRt + '</FROM>\n      <PORT>Internet</PORT>\n      <TO>' + refSw + '</TO>\n      <PORT>FastEthernet0/3</PORT>');
            rede = rede.replace('</LINKS>', cabo + '\n</LINKS>');
        }
        const fimDev = rede.lastIndexOf('</DEVICES>');
        rede = rede.slice(0, fimDev) + novos + '\n' + rede.slice(fimDev);
        xml = xml.slice(0, a) + rede + xml.slice(b);
    }
    return xml;
}

/* nós do gabarito (Assessment Items) para os dois equipamentos novos */
function subarvore(nome) {
    const c = lab03.slice(lab03.indexOf('<COMPARISONS>'), lab03.indexOf('</COMPARISONS>'));
    const i = c.indexOf('>' + nome + '</NAME>'), s = c.lastIndexOf('<NODE>', i);
    const re = /<NODE>|<\/NODE>/g; re.lastIndex = s; let d = 0, m;
    while ((m = re.exec(c))) { d += m[0] === '<NODE>' ? 1 : -1; if (d === 0) return c.slice(s, m.index + 7); }
    throw new Error('subárvore ' + nome);
}
function comparacoes(xml) {
    let rt = subarvore('Roteador-Sem-Fio').split('Roteador-Sem-Fio').join(RT).split('Notebook-Sala').join(NB)
        .split('Modem-a-Cabo').join('Switch-Estudio').split('Connects to Port 1').join('Connects to FastEthernet0/3')
        .split('MyHome').join(SSID).split('MyPassPhrase1!').join(SENHA).split('10.10.10.11').join('§WIFI_IP§')
        .split('10.10.10.1"').join('§RT_EST§"').split('209.165.200.230').join('§SRV_IP§');
    rt = rt.replace(/(>Internet Connection<\/NAME>)/, '$1').replace(/nodeValue="0"(([^>]*)>Internet Connection<)/, 'nodeValue="2"$1');
    const nb = subarvore('Notebook-Sala').split('Notebook-Sala').join(NB).split('Roteador-Sem-Fio').join(RT)
        .split('MyHome').join(SSID).split('MyPassPhrase1!').join(SENHA).split('209.165.200.230').join('§SRV_IP§');
    // entra logo depois do Servidor-Radio, dentro do nó "Network"
    const a = xml.indexOf('<COMPARISONS>');
    const j = xml.indexOf('>Servidor-Radio</NAME>', a), s = xml.lastIndexOf('<NODE>', j);
    const re = /<NODE>|<\/NODE>/g; re.lastIndex = s; let d = 0, m, fim = -1;
    while ((m = re.exec(xml))) { d += m[0] === '<NODE>' ? 1 : -1; if (d === 0) { fim = m.index + 7; break; } }
    if (fim < 0) throw new Error('nó Servidor-Radio no gabarito');
    return xml.slice(0, fim) + '\n' + rt + '\n' + nb + xml.slice(fim);
}

const ALVOS = [
    [RT, 'Ports', 'Internet', 'Link to Switch-Estudio', 'Connects to FastEthernet0/3', 'Cabo Internet até o Switch-Estudio (Fa0/3)'],
    [RT, 'Ports', 'Internet', 'IP Address', 'Internet · endereço IP'],
    [RT, 'Ports', 'Internet', 'Subnet Mask', 'Internet · máscara'],
    [RT, 'Default Gateway', 'Internet · gateway'],
    [RT, 'Wireless 2.4G', 'SSID', 'Nome da rede Wi-Fi (SSID)'],
    [RT, 'Wireless 2.4G', 'Security Mode', 'PassPhrase', 'Senha do Wi-Fi (WPA2)'],
    [NB, 'Ports', 'Wireless0', 'DHCP client enable', 'Endereço por DHCP'],
    [NB, 'Ports', 'Wireless0', 'Wireless Links', 'Wireless Link to ' + RT, 'Connects to Wireless 1', 'Conectado ao Wi-Fi do estúdio']
];

module.exports = { equipamentos, comparacoes, ALVOS, SSID, SENHA, RT, NB };
