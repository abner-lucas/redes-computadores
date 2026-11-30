/*
 * Gera um arquivo da atividade avaliativa pelo mesmo código da página (para testar no Packet Tracer).
 * Uso: node ferramentas/gerar-avaliativo.cjs "Nome do Aluno" 20261234 [saida.pka]
 */
const fs = require('fs');
const zlib = require('zlib');
const path = require('path');
const PKA = require('../labs/pka.js');
const AV = require('../labs/avaliativo.js');

const [nome = 'Aluno Teste', matricula = '20260001', saida = 'avaliativo-teste.pka'] = process.argv.slice(2);
const modelo = zlib.inflateSync(fs.readFileSync(path.join(__dirname, '../labs/arquivos/avaliativo-modelo.bin'))).toString('utf8');
const id = { modo: 'individual', pessoas: [{ nome, matricula }] };
AV.codigo(id).then((r) => {
    const xml = Buffer.from(AV.preencher(modelo, id, r), 'utf8');
    const arquivo = PKA.fechar(PKA.comTamanho(zlib.deflateSync(xml), xml.length));
    fs.writeFileSync(saida, arquivo);
    console.log('código', r.codigo, r.parametros, '→', saida, Math.round(arquivo.length / 1024) + ' KB');
});
