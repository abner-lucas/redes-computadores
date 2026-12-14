/**
 * Recuperação da 4ª Avaliação · Redes de Computadores (IFPA Campus Breves)
 * Cria um Google Formulário em modo TESTE, com gabarito, pontuação e imagens.
 *
 * Como usar:
 *   1. Acesse https://script.google.com, clique em "Novo projeto" e apague o código que aparece.
 *   2. Cole este arquivo inteiro e salve (Ctrl + S).
 *   3. No alto, escolha a função "criarProva" e clique em "Executar". Autorize o acesso quando pedir.
 *   4. Em "Registro de execução" aparecem os links para editar e para enviar aos alunos.
 *
 * 25 itens, 1 ponto cada (nota de 0 a 10 = pontos ÷ 2,5). Tipos de questão:
 * associação (listas), múltipla escolha com imagem, caixas de seleção (várias corretas),
 * completar lacuna (lista suspensa), asserção-razão, ordenação (listas), diagnóstico e verdadeiro ou falso.
 */
var IMAGENS = 'https://abner-lucas.github.io/redes-computadores/labs/img/form-recuperacao/';

function criarProva() {
  var form = FormApp.create('Recuperação · 4ª Avaliação · Redes de Computadores');
  form.setIsQuiz(true)
      .setTitle('Recuperação · 4ª Avaliação · Redes de Computadores')
      .setDescription('IFPA Campus Breves · Prof. Me. Ábner Pereira\n\n' +
        'Leia cada pergunta com calma e observe a imagem. Todas as questões são de marcar: ' +
        'não há perguntas para escrever. Cada questão vale 1 ponto (25 no total).')
      .setProgressBar(true)
      .setShuffleQuestions(false)
      .setCollectEmail(true)
      .setConfirmationMessage('Prova enviada! Confira sua pontuação e os comentários de cada questão.');

  // ---------- identificação ----------
  form.addTextItem().setTitle('Nome completo').setRequired(true);
  form.addTextItem().setTitle('Matrícula').setRequired(true);

  // ---------- 1. reconhecer a rede ----------
  secao(form, 'Parte 1 · Reconhecer a rede', 'Olhe o desenho e diga o nome de cada equipamento.');
  imagem(form, '01-topologia.png', 'Uma rede com quatro equipamentos, marcados com as letras A, B, C e D.');
  var APARELHOS = ['Computador', 'Switch', 'Roteador', 'Servidor'];
  lista(form, 'Associe: o equipamento A é um…', APARELHOS, 'Computador', 'A é o computador do usuário (monitor e gabinete).');
  lista(form, 'Associe: o equipamento B é um…', APARELHOS, 'Switch', 'B é o switch: liga vários aparelhos da mesma rede.');
  lista(form, 'Associe: o equipamento C é um…', APARELHOS, 'Roteador', 'C é o roteador: liga redes diferentes.');
  lista(form, 'Associe: o equipamento D é um…', APARELHOS, 'Servidor', 'D é o servidor: guarda e entrega a página.');
  imagem(form, '02-cabo.png', 'Um computador e um switch, com o cabo entre eles faltando.');
  escolha(form, 'Qual cabo do Packet Tracer liga o computador ao switch?',
    ['Copper Straight-Through (cabo direto)', 'Copper Cross-Over (cabo cruzado)', 'Console (cabo azul)', 'Fibra óptica'],
    'Copper Straight-Through (cabo direto)', 'Aparelhos diferentes (computador e switch) usam o cabo direto, a linha preta contínua.');

  // ---------- 2. endereços ----------
  secao(form, 'Parte 2 · Endereços IP', 'Endereço, máscara, gateway e DNS.');
  imagem(form, '03-ipconfig.png', 'Tela de configuração de IP com quatro campos numerados de 1 a 4.');
  escolha(form, 'Na tela acima, qual número mostra o campo que leva o computador para OUTRAS redes (a "porta de saída")?',
    ['1', '2', '3', '4'], '3', 'O campo 3 é o Default Gateway: o endereço do roteador.');
  lista(form, 'Complete: o campo 4 guarda o endereço do servidor que traduz nomes de sites em números IP. Esse serviço se chama ______.',
    ['DNS', 'DHCP', 'HTTP', 'ICMP'], 'DNS', 'O DNS traduz nomes, como www.radio.com, em endereços IP.');
  caixas(form, 'Marque TODOS os endereços IP válidos.',
    ['192.168.0.10', '10.0.0.25', '8.8.8.8', '172.16.300.1', '192.168.1.256', '192.168.0'],
    ['192.168.0.10', '10.0.0.25', '8.8.8.8'],
    'Um IP tem 4 partes, e cada parte vai de 0 a 255. 300 e 256 passam do limite; 192.168.0 tem só 3 partes.');
  imagem(form, '04-quatro-pcs.png', 'Quatro computadores ligados a um switch: 192.168.5.10, 192.168.5.20, 192.168.6.30 e 192.168.5.40.');
  escolha(form, 'Com a máscara 255.255.255.0, qual computador está em uma rede DIFERENTE dos outros?',
    ['PC 1', 'PC 2', 'PC 3', 'PC 4'], 'PC 3', 'Os três primeiros números mostram a rede: o PC 3 está na rede 192.168.6, e os outros na 192.168.5.');
  lista(form, 'Complete: o serviço que entrega o endereço IP automaticamente aos aparelhos é o ______.',
    ['DHCP', 'DNS', 'HTTP', 'ICMP'], 'DHCP', 'O DHCP distribui os endereços IP de forma automática.');
  imagem(form, '05-169.png', 'Notebook configurado em DHCP, com o endereço 169.254.30.148 e a máscara 255.255.0.0.');
  escolha(form, 'O notebook está em DHCP, mas ficou com o endereço 169.254.30.148. O que isso indica?',
    ['Ele não recebeu um endereço do servidor DHCP', 'Ele está funcionando normalmente', 'Ele recebeu um endereço da internet', 'Ele está ligado por cabo de rede'],
    'Ele não recebeu um endereço do servidor DHCP', 'Endereços 169.254.x.x aparecem quando o DHCP não respondeu.');

  // ---------- 3. testes ----------
  secao(form, 'Parte 3 · Testar a rede', 'Ping e navegador.');
  imagem(form, '06-ping-ok.png', 'Resultado do ping com quatro respostas "Reply from 172.31.61.77".');
  escolha(form, 'O resultado do ping acima mostra que:',
    ['O computador alcançou o servidor 172.31.61.77', 'O servidor está desligado', 'O cabo está com defeito', 'O DNS não funciona'],
    'O computador alcançou o servidor 172.31.61.77', '"Reply from" é a resposta do destino: a comunicação funcionou.');
  imagem(form, '07-ping-falha.png', 'Resultado do ping com quatro linhas "Request timed out".');
  escolha(form, 'Quando TODAS as linhas mostram "Request timed out", isso indica que:',
    ['O destino não respondeu', 'O servidor respondeu muito rápido', 'A página da internet abriu', 'O DNS traduziu o nome'],
    'O destino não respondeu', '"Request timed out" significa que o tempo acabou sem resposta.');
  escolha(form, 'Leia as duas frases:\nI. O comando ping é usado para testar se outro aparelho responde na rede.\nPORQUE\nII. O ping envia mensagens do protocolo ICMP, usado em testes de conexão.\n\nMarque a opção correta.',
    ['As duas são verdadeiras, e a II explica a I', 'As duas são verdadeiras, mas a II não explica a I', 'A I é verdadeira e a II é falsa', 'A I é falsa e a II é verdadeira'],
    'As duas são verdadeiras, e a II explica a I', 'O ping usa o ICMP; por isso ele serve para testar a conexão.');
  imagem(form, '11-sem-resposta.png', 'À esquerda, o servidor responde ao navegador. À direita, o servidor não responde.');
  escolha(form, 'Na situação da direita, o servidor não respondeu ao pedido do navegador. O que acontece?',
    ['O navegador mostra uma mensagem de erro', 'O navegador mostra uma versão antiga do site', 'O navegador procura sozinho outro servidor', 'A página abre normalmente'],
    'O navegador mostra uma mensagem de erro', 'Sem resposta do servidor, o navegador avisa que o site não pode ser acessado.');

  // ---------- 4. caminho ----------
  secao(form, 'Parte 4 · O caminho do pedido', 'Coloque os equipamentos na ordem.');
  imagem(form, '08-caminho.png', 'O PC-Estudio à esquerda, o Servidor-Radio à direita e, no meio, fora de ordem: Roteador-Radio, Switch-Servidor e Switch-Estudio.');
  var MEIO = ['Switch-Estudio', 'Roteador-Radio', 'Switch-Servidor'];
  lista(form, 'O pedido sai do PC-Estudio. Qual é o 2º equipamento do caminho?', MEIO, 'Switch-Estudio', 'O PC está ligado ao switch do estúdio.');
  lista(form, 'Qual é o 3º equipamento do caminho?', MEIO, 'Roteador-Radio', 'O roteador passa o pedido da rede do estúdio para a rede do servidor.');
  lista(form, 'Qual é o 4º equipamento do caminho, antes de chegar ao Servidor-Radio?', MEIO, 'Switch-Servidor', 'O switch da sala do servidor entrega o pedido ao servidor.');

  // ---------- 5. diagnóstico ----------
  secao(form, 'Parte 5 · Encontrar o problema', 'Situações do dia a dia de um técnico.');
  imagem(form, '09-pc2.png', 'PC 1, PC 2 e PC 3 ligados a um switch e a um roteador com internet. O PC 1 e o PC 3 funcionam; o PC 2 não.');
  caixas(form, 'O PC 1 e o PC 3 acessam a internet, mas o PC 2 não. Marque TODAS as causas possíveis.',
    ['O cabo de rede do PC 2 está solto ou com defeito', 'O gateway do PC 2 está errado', 'O IP do PC 2 é igual ao de outro computador', 'O roteador está desligado', 'O switch só aceita um computador'],
    ['O cabo de rede do PC 2 está solto ou com defeito', 'O gateway do PC 2 está errado', 'O IP do PC 2 é igual ao de outro computador'],
    'Se o roteador estivesse desligado, nenhum PC teria internet. E um switch aceita vários computadores.');
  imagem(form, '10-wifi.png', 'Notebook com SSID RadioMarajo e senha marajo2025; roteador Wi-Fi com SSID RadioMarajo e senha marajo2026. Os dois não se conectam.');
  escolha(form, 'Por que o notebook não se conecta ao Wi-Fi?',
    ['A senha do notebook é diferente da senha do roteador', 'O nome da rede (SSID) é diferente', 'O notebook precisa de um cabo', 'O roteador está sem endereço IP'],
    'A senha do notebook é diferente da senha do roteador', 'O SSID é igual, mas a senha termina em 2025 no notebook e em 2026 no roteador.');
  caixas(form, 'Para um notebook entrar em uma rede Wi-Fi, o que precisa ser IGUAL ao que está configurado no roteador? Marque TODAS.',
    ['O nome da rede (SSID)', 'A senha', 'O tipo de segurança (ex.: WPA2-PSK)', 'O nome do notebook', 'O IP do servidor da rádio'],
    ['O nome da rede (SSID)', 'A senha', 'O tipo de segurança (ex.: WPA2-PSK)'],
    'O notebook precisa usar o mesmo SSID, a mesma senha e o mesmo tipo de segurança do roteador.');

  // ---------- 6. verdadeiro ou falso ----------
  secao(form, 'Parte 6 · Verdadeiro ou falso', 'Leia a afirmação e marque se ela é verdadeira ou falsa.');
  imagem(form, '12-rede-local.png', 'Uma rede local, com os endereços 192.168.1.10 e 192.168.1.11, ligada à internet por um roteador.');
  vf(form, 'Um endereço de rede local, como 192.168.1.10, pode ser acessado diretamente pela internet.', false,
    'Endereços 192.168.x.x são privados: só valem dentro da rede local.');
  imagem(form, '13-full-duplex.png', 'Dois computadores ligados a um switch em modo Full-duplex.');
  vf(form, 'No modo Full-duplex, o aparelho pode enviar e receber dados ao mesmo tempo.', true,
    'Full-duplex = envia e recebe ao mesmo tempo. Half-duplex = um de cada vez.');
  vf(form, 'O switch é o equipamento que liga duas redes diferentes, como a rede do estúdio e a rede do servidor.', false,
    'Quem liga redes diferentes é o roteador. O switch liga aparelhos da mesma rede.');
  vf(form, 'Se o gateway de um computador estiver vazio, ele ainda conversa com os computadores da rede local, mas não acessa outras redes.', true,
    'Sem gateway, o computador não tem por onde sair da rede local.');

  Logger.log('Para editar:  ' + form.getEditUrl());
  Logger.log('Para os alunos: ' + form.getPublishedUrl());
}

/* ---------------- ajudantes ---------------- */
function secao(form, titulo, texto) { form.addPageBreakItem().setTitle(titulo).setHelpText(texto); }

function imagem(form, arquivo, descricao) {
  var blob = UrlFetchApp.fetch(IMAGENS + arquivo).getBlob();
  form.addImageItem().setImage(blob).setTitle(' ').setHelpText(descricao).setAlignment(FormApp.Alignment.CENTER).setWidth(600);
}

function retorno(item, explicacao) {
  item.setFeedbackForCorrect(FormApp.createFeedback().setText('Correto! ' + explicacao).build());
  item.setFeedbackForIncorrect(FormApp.createFeedback().setText(explicacao).build());
}

function escolha(form, titulo, opcoes, certa, explicacao) {
  var item = form.addMultipleChoiceItem().setTitle(titulo).setRequired(true).setPoints(1);
  item.setChoices(opcoes.map(function (o) { return item.createChoice(o, o === certa); }));
  retorno(item, explicacao);
  return item;
}

function caixas(form, titulo, opcoes, certas, explicacao) {
  var item = form.addCheckboxItem().setTitle(titulo).setRequired(true).setPoints(1);
  item.setChoices(opcoes.map(function (o) { return item.createChoice(o, certas.indexOf(o) >= 0); }));
  retorno(item, explicacao);
  return item;
}

function lista(form, titulo, opcoes, certa, explicacao) {
  var item = form.addListItem().setTitle(titulo).setRequired(true).setPoints(1);
  item.setChoices(opcoes.map(function (o) { return item.createChoice(o, o === certa); }));
  retorno(item, explicacao);
  return item;
}

function vf(form, afirmacao, verdadeira, explicacao) {
  return escolha(form, afirmacao, ['Verdadeiro', 'Falso'], verdadeira ? 'Verdadeiro' : 'Falso', explicacao);
}
