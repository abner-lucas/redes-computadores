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
const POS = { [RT]: [300, 360], [NB]: [120, 360] };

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
const [r0, , r2] = redes(lab03).map(([a, b]) => lab03.slice(a, b));
const ORIGEM = { rtResp: dispositivo(r2, 'Roteador-Sem-Fio'), nbResp: dispositivo(r2, 'Notebook-Sala'), nbAluno: dispositivo(r0, 'Notebook-Sala') };

function trocar(t, de, para) { if (!t.includes(de)) throw new Error('wifi: não achei ' + de); return t.split(de).join(para); }
const guid = () => '{' + crypto.randomUUID() + '}';

// posição lógica e física (na mesma sala dos outros equipamentos, para o sinal alcançar)
function posicionar(dev, nome, sala) {
    const [x, y] = POS[nome];
    dev = dev.replace(/(<LOGICAL>\s*<X>)[^<]*(<\/X>\s*<Y>)[^<]*(<\/Y>\s*<DEVCLUSTERID>)[^<]*/, '$1' + x + '$2' + y + '$3' + '1-1')
        .replace(/<CUSTOM_IMAGE_PHYSICAL>[^<]*<\/CUSTOM_IMAGE_PHYSICAL>/, '<CUSTOM_IMAGE_PHYSICAL></CUSTOM_IMAGE_PHYSICAL>')
        .replace(/<CUSTOM_IMAGE_LOGICAL>[^<]*<\/CUSTOM_IMAGE_LOGICAL>/, '<CUSTOM_IMAGE_LOGICAL></CUSTOM_IMAGE_LOGICAL>');
    const fisico = (dev.match(/<PHYSICAL>([^<]*)<\/PHYSICAL>/) || [])[1], pai = (dev.match(/<PARENT_PATH>([^<]*)<\/PARENT_PATH>/) || [])[1];
    const proprios = fisico.slice(pai.length).split(',').filter(Boolean).map(guid);
    return dev.replace(/<PHYSICAL>[^<]*<\/PHYSICAL>/, '<PHYSICAL>' + [sala].concat(proprios).join(',') + '</PHYSICAL>')
        .replace(/<PARENT_PATH>[^<]*<\/PARENT_PATH>/, '<PARENT_PATH>' + sala + '</PARENT_PATH>')
        .replace(/(<PHYSICAL_CPUR>\s*<X_PN>)[^<]*(<\/X_PN>\s*<Y_PN>)[^<]*(<\/Y_PN>\s*<X>)[^<]*(<\/X>\s*<Y>)[^<]*/, '$1' + (nome === RT ? '0.30' : '0.36') + '$2' + '0.40' + '$3' + (nome === RT ? 300 : 360) + '$4' + 300)
        .replace(/<SAVE_REF_ID>[^<]*<\/SAVE_REF_ID>/, '<SAVE_REF_ID>save-ref-id:' + BigInt('0x' + crypto.randomBytes(8).toString('hex')).toString() + '</SAVE_REF_ID>');
}

function roteadorGabarito(sala) {
    let d = trocar(ORIGEM.rtResp, '>Roteador-Sem-Fio<', '>' + RT + '<');
    // Internet com IP fixo na rede do estúdio (1ª porta = Internet)
    const p = d.indexOf('<PORT>'), q = d.indexOf('</PORT>', p);
    const porta = d.slice(p, q).replace(/<UP_METHOD>\d+<\/UP_METHOD>/, '<UP_METHOD>5</UP_METHOD>')
        .replace('<IP/>', '<IP>§WIFI_IP§</IP>').replace('<SUBNET/>', '<SUBNET>' + MASC + '</SUBNET>')
        .replace('<PORT_GATEWAY/>', '<PORT_GATEWAY>§RT_EST§</PORT_GATEWAY>').replace(/<PORT_DNS>[^<]*<\/PORT_DNS>/, '<PORT_DNS>§SRV_IP§</PORT_DNS>')
        .replace('<PORT_DHCP_ENABLE>true</PORT_DHCP_ENABLE>', '<PORT_DHCP_ENABLE>false</PORT_DHCP_ENABLE>').replace(/<DHCP_SERVER_IP>[^<]*<\/DHCP_SERVER_IP>/, '<DHCP_SERVER_IP></DHCP_SERVER_IP>');
    d = d.slice(0, p) + porta + d.slice(q);
    d = d.replace('<INTERNET_CONNECTION_TYPE>0</INTERNET_CONNECTION_TYPE>', '<INTERNET_CONNECTION_TYPE>2</INTERNET_CONNECTION_TYPE>')
        .replace(/<DEFAULT_GATEWAY>10\.10\.10\.1<\/DEFAULT_GATEWAY>/, '<DEFAULT_GATEWAY>§RT_EST§</DEFAULT_GATEWAY>')
        .replace(/<INTERNET_IP_ADDRESS>[^<]*<\/INTERNET_IP_ADDRESS>/, '<INTERNET_IP_ADDRESS>§WIFI_IP§</INTERNET_IP_ADDRESS>')
        .replace(/<INTERNET_SUBNET_MASK>[^<]*<\/INTERNET_SUBNET_MASK>/, '<INTERNET_SUBNET_MASK>' + MASC + '</INTERNET_SUBNET_MASK>')
        .split('209.165.200.230').join('§SRV_IP§')
        .split('10.10.10.11').join('§WIFI_IP§');
    d = trocar(d, '<SSID>MyHome</SSID>', '<SSID>' + SSID + '</SSID>');
    d = trocar(d, 'MyPassPhrase1!', SENHA);
    return posicionar(d, RT, sala);
}
function notebook(origem, sala, gabarito) {
    let d = trocar(origem, '>Notebook-Sala<', '>' + NB + '<').split('Roteador-Sem-Fio').join(RT);
    if (gabarito) {
        d = trocar(d, 'MyHome', SSID); d = trocar(d, 'MyPassPhrase1!', SENHA);
        d = d.split('209.165.200.230').join('§SRV_IP§');
    }
    return posicionar(d, NB, sala);
}

// sala (wiring closet) de uma rede: os 3 primeiros níveis do caminho físico do Servidor-Radio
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
        let novos = notebook(k === 2 ? ORIGEM.nbResp : ORIGEM.nbAluno, sala, k === 2);
        if (k === 2) {
            const rt = roteadorGabarito(sala);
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
