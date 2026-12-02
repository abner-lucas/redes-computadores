/*
 * Site da Rádio Marajó que fica no Servidor-Radio (serviço HTTP do Packet Tracer).
 * O navegador do Packet Tracer entende HTML simples (tabelas, cores, fontes, links entre arquivos do servidor);
 * não roda JavaScript nem formulários, então a interação é navegar pelos links.
 * Os marcadores §…§ são trocados pelos dados do aluno na geração do arquivo.
 */
const AZUL = '#1c2f8a', AMARELO = '#ffc83d', CINZA = '#5a6478';

function moldura(atual, corpo) {
    const itens = [['index.html', 'Início'], ['programacao.html', 'Programação'], ['mural.html', 'Mural dos ouvintes'], ['caminho.html', 'Como você chegou aqui']];
    const menu = itens.map(([f, t]) => f === atual
        ? '<td bgcolor="' + AMARELO + '" align="center"><b><font color="#1a1200">' + t + '</font></b></td>'
        : '<td bgcolor="#2b3fae" align="center"><a href="' + f + '"><font color="#ffffff">' + t + '</font></a></td>').join('');
    return '<html><body bgcolor="#eef3ff" style="font-family: Arial, Helvetica, sans-serif">'
        + '<table width="100%" cellpadding="14" cellspacing="0"><tr><td bgcolor="' + AZUL + '">'
        + '<font color="' + AMARELO + '" size="2"><b>● NO AR · RÁDIO COMUNITÁRIA</b></font><br>'
        + '<font color="#ffffff" size="6"><b>Rádio Marajó</b></font> <font color="#c9d4ff" size="4">· a voz do rio em Breves</font>'
        + '</td></tr></table>'
        + '<table width="100%" cellpadding="8" cellspacing="2"><tr>' + menu + '</tr></table>'
        + '<table width="100%" cellpadding="16" cellspacing="0"><tr><td bgcolor="#ffffff">' + corpo + '</td></tr></table>'
        + '<p align="center"><font color="' + CINZA + '" size="2">Página guardada no Servidor-Radio (§SRV_IP§) · atividade de §ALUNO§</font></p>'
        + '</body></html>';
}

const PAGINAS = {
    'index.html': moldura('index.html',
        '<h1><font color="' + AZUL + '">A rádio está no ar!</font></h1>'
        + '<p><font size="4">Parabéns, <b>§ALUNO§</b>. O computador do estúdio conversou com o servidor da rádio, '
        + 'passando pelo switch e pelo roteador que você configurou. Se esta página abriu, a rede está funcionando.</font></p>'
        + '<table width="100%" cellpadding="10" cellspacing="6"><tr>'
        + '<td bgcolor="#fff4d1" width="33%"><b>Programação</b><br>O que toca em cada horário.<br><a href="programacao.html">Ver a grade →</a></td>'
        + '<td bgcolor="#dff7ec" width="33%"><b>Mural dos ouvintes</b><br>Recados das comunidades do rio.<br><a href="mural.html">Ler os recados →</a></td>'
        + '<td bgcolor="#e3ebff" width="33%"><b>Como você chegou aqui</b><br>O caminho que esta página fez.<br><a href="caminho.html">Ver o caminho →</a></td>'
        + '</tr></table>'
        + '<p><font color="' + CINZA + '">Agora volte às orientações e clique em <b>Check Results</b> para conferir os 15 itens.</font></p>'),
    'programacao.html': moldura('programacao.html',
        '<h2><font color="' + AZUL + '">Programação de hoje</font></h2>'
        + '<table width="100%" cellpadding="8" cellspacing="1" bgcolor="#d5ddf2">'
        + [['06:00', 'Bom Dia, Marajó', 'notícias, previsão da maré e o horário dos barcos'],
            ['09:00', 'Saberes da Floresta', 'conversa com extrativistas, pescadores e parteiras'],
            ['12:00', 'Hora do Açaí', 'música paraense: carimbó, brega e guitarrada'],
            ['15:00', 'Escola no Ar', 'aula do IFPA Campus Breves para quem estuda longe'],
            ['18:00', 'Recado da Comunidade', 'avisos e mensagens enviadas pelos ouvintes'],
            ['20:00', 'Noite Ribeirinha', 'histórias, lendas e música até a hora de dormir']]
            .map(([h, p, d], k) => '<tr bgcolor="' + (k % 2 ? '#ffffff' : '#f6f8ff') + '"><td width="70"><b><font color="' + AZUL + '">' + h + '</font></b></td><td><b>' + p + '</b><br><font color="' + CINZA + '">' + d + '</font></td></tr>').join('')
        + '</table>'),
    'mural.html': moldura('mural.html',
        '<h2><font color="' + AZUL + '">Mural dos ouvintes</font></h2>'
        + [['Dona Raimunda', 'Rio Parauaú', 'Escuto a rádio na beira do rio enquanto debulho o açaí. Mandem um carimbó!'],
            ['Seu Benedito', 'Comunidade do Curumu', 'Aviso: o barco das 6 sai mais cedo amanhã por causa da maré.'],
            ['Jéssica', 'Bairro Castanheira', 'Assisti à Escola no Ar e consegui fazer a tarefa. Obrigada, professor!'],
            ['Turma de Redes', 'IFPA Campus Breves', 'Montamos a rede do estúdio no Packet Tracer e a rádio entrou no ar.']]
            .map(([n, l, m]) => '<table width="100%" cellpadding="10" cellspacing="0"><tr><td bgcolor="#f6f8ff"><b>' + n + '</b> <font color="' + CINZA + '">· ' + l + '</font><br>' + m + '</td></tr></table><br>').join('')),
    'caminho.html': moldura('caminho.html',
        '<h2><font color="' + AZUL + '">Como esta página chegou até você</font></h2>'
        + '<p>Quando você clicou em <b>Go</b>, o pedido saiu do computador do estúdio e atravessou a rede que você montou:</p>'
        + '<table width="100%" cellpadding="9" cellspacing="2">'
        + [['1', 'PC-Estudio', 'pede a página', '§PC_IP§'],
            ['2', 'Switch-Estudio', 'leva o pedido até o roteador', 'rede §REDE_EST§'],
            ['3', 'Roteador-Radio', 'passa de uma rede para a outra', '§RT_EST§ → §RT_SRV§'],
            ['4', 'Switch-Servidor', 'entrega ao servidor', 'rede §REDE_SRV§'],
            ['5', 'Servidor-Radio', 'devolve esta página', '§SRV_IP§']]
            .map(([n, e, f, ip]) => '<tr><td bgcolor="' + AMARELO + '" width="30" align="center"><b>' + n + '</b></td><td bgcolor="#f6f8ff"><b>' + e + '</b> · ' + f + '</td><td bgcolor="#f6f8ff" align="right"><tt><b>' + ip + '</b></tt></td></tr>').join('')
        + '</table>'
        + '<p>A resposta faz o caminho de volta. É por isso que o computador precisa do <b>gateway</b> §RT_EST§: '
        + 'sem ele, o pedido não saberia sair da rede do estúdio.</p>')
};

const xmlTexto = (h) => h.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const arquivo = (n, nome, html) => '<FILE class="CFile"><FILE_NUMBER>' + n + '</FILE_NUMBER><NAME>' + nome + '</NAME><DATE_TIME>0</DATE_TIME><PERMISSION>6</PERMISSION><FILE_CONTENT class="CHttpPage"><TEXT>' + xmlTexto(html) + '</TEXT></FILE_CONTENT></FILE>';

// troca index.html e helloworld.html de cada sistema de arquivos "http:" pelo site da rádio (mantém copyrights.html)
function aplicar(xml) {
    let n = 0;
    const re = /(<NAME>http:<\/NAME>[\s\S]*?<FILES>)([\s\S]*?)(<\/FILES>\s*<FILE_COUNTER>)\d+(<\/FILE_COUNTER>)/g;
    const saida = xml.replace(re, (m, a, files, c, d) => {
        const copy = (files.match(/<FILE class="CFile">\s*<FILE_NUMBER>\d+<\/FILE_NUMBER>\s*<NAME>copyrights\.html<\/NAME>[\s\S]*?<\/FILE>/) || [''])[0]
            .replace(/<FILE_NUMBER>\d+<\/FILE_NUMBER>/, '<FILE_NUMBER>3</FILE_NUMBER>');
        if (a.length > 400 || (!/Learn IP/.test(files) && !/Rádio Marajó/.test(files))) return m;
        n++;
        const novos = arquivo(1, 'index.html', PAGINAS['index.html']) + arquivo(2, 'programacao.html', PAGINAS['programacao.html'])
            + copy + arquivo(4, 'mural.html', PAGINAS['mural.html']) + arquivo(5, 'caminho.html', PAGINAS['caminho.html']);
        return a + novos + c + '6' + d;
    });
    return { xml: saida, trocados: n };
}

module.exports = { aplicar, PAGINAS };
