// Parcelamento no Rumi: detecção, cálculo, cronograma e textos (núcleo). Uso: node teste_parcelas.js
global.window = {}; new Function(require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'servicos', 'agente-core.js'), 'utf8'))();
const C = window.AgenteCore; let ok = 0, falha = 0;
const confere = (n, c, x) => { if (c) ok++; else { falha++; console.log('  FALHA ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x) : '')); } };
const dados = hoje => ({ hoje: hoje || '2026-11-30', agora: (hoje || '2026-11-30') + 'T10:00:00', contas: [{ id: 'c1', nome: 'Banco', tipo: 'corrente', saldo: 100 }], categorias: [{ id: 'k1', nome: 'Casa', tipo: 'despesa' }, { id: 'k2', nome: 'Educação', tipo: 'despesa' }, { id: 'k3', nome: 'Alimentação', tipo: 'despesa' }, { id: 'k4', nome: 'Salário', tipo: 'receita' }], lancamentos: [], metas: [], limites: [] });
const parc = (txt, hoje, st) => { const r = C.turno(st || {}, txt, dados(hoje)); return { r, ls: r.acoes.filter(a => a.op === 'lancar').map(a => a.dados) }; };
const soma = ls => Math.round(ls.reduce((a, l) => a + l.valor, 0) * 100) / 100;

let { r, ls } = parc('Geladeira 4x de 350,00', '2026-11-30', {}); // sem categoria conhecida → pergunta; responde Casa
let st = r.estado; r = C.turno(st, 'Casa', dados('2026-11-30')); ls = r.acoes.filter(a => a.op === 'lancar').map(a => a.dados);
confere('4x de 350: 4 lançamentos de 350', ls.length === 4 && ls.every(l => l.valor === 350) && soma(ls) === 1400, ls);
confere('datas: mesmo dia, virada de ano e fim de mês (30/11, 30/12, 30/01, 28/02)', ls.map(l => l.data).join() === '2026-11-30,2026-12-30,2027-01-30,2027-02-28', ls.map(l => l.data));
confere('descrições numeradas', ls.map(l => l.descricao).join() === 'Geladeira (1/4),Geladeira (2/4),Geladeira (3/4),Geladeira (4/4)');
confere('resposta no formato combinado', /Pronto! Lancei 4 parcelas de R\$ 350,00 \(total R\$ 1\.400,00\):/.test(r.resposta) && /• 1\/4 – 30\/11\/2026/.test(r.resposta) && /• 4\/4 – 28\/02\/2027/.test(r.resposta), r.resposta);
confere('mesma conta/categoria/tipo em todas', ls.every(l => l.contaId === 'c1' && l.categoriaId === 'k1' && l.tipo === 'despesa'));

({ r, ls } = parc('Curso 1.000 em 3x começando em janeiro'));
confere('1.000 em 3x: 333,34 / 333,33 / 333,33 (sobra na 1ª)', ls.map(l => l.valor).join() === '333.34,333.33,333.33' && soma(ls) === 1000, ls.map(l => l.valor));
confere('começando em janeiro → 30/01/2027, 28/02, 30/03', ls.map(l => l.data).join() === '2027-01-30,2027-02-28,2027-03-30', ls.map(l => l.data));

({ r, ls } = parc('Paguei 600 de mercado'));
confere('sem parcelamento: lançamento único (ou pergunta categoria), nunca parcelas', ls.length <= 1 && !ls.some(l => l.parcela), ls);

const casos = [
  ['curso 1000 parcelado em 3x', 3, 1000, 'total'], ['gastei 1.400 em 4x na geladeira', 4, 1400, 'total'], ['notebook 3000 em 10x sem juros', 10, 3000, 'total'],
  ['celular 350 por mês durante 4 meses', 4, 1400, 'parcela'], ['Geladeira 4 parcelas de 350', 4, 1400, 'parcela'], ['TV 4 prestações de 350', 4, 1400, 'parcela'],
  ['TV 4 x R$ 350', 4, 1400, 'parcela'], ['sofá em 4 vezes de 350', 4, 1400, 'parcela'], ['mesa 1400 dividido em 4', 4, 1400, 'total']];
casos.forEach(([txt, n, tot]) => {
  let x = parc(txt); if (!x.ls.length) { x = { r: C.turno(x.r.estado, 'Casa', dados()) }; x.ls = x.r.acoes.filter(a => a.op === 'lancar').map(a => a.dados); }
  confere('"' + txt + '" → ' + n + ' parcelas, total ' + tot, x.ls.length === n && soma(x.ls) === tot, x.ls.map(l => l.valor));
});
// valor ambíguo: "350 4x" assume parcela e avisa
let a1 = parc('mesa 350 4x'); if (!a1.ls.length) { a1.r = C.turno(a1.r.estado, 'Casa', dados()); a1.ls = a1.r.acoes.filter(a => a.op === 'lancar').map(a => a.dados); }
confere('"350 4x" assume parcela e avisa a suposição', a1.ls.length === 4 && a1.ls[0].valor === 350 && /Considerei R\$ 350,00 como o valor de cada parcela/.test(a1.r.resposta), a1.r.resposta);
// cronograma
const f = parc('compra 4x de 100 em casa', '2026-01-31');
confere('dia 31: fev=28, mar=31, abr=30', f.ls.map(l => l.data).join() === '2026-01-31,2026-02-28,2026-03-31,2026-04-30', f.ls.map(l => l.data));
const dz = parc('compra 3x de 100 em casa', '2026-11-15');
confere('virada de ano (nov → dez → jan)', dz.ls.map(l => l.data).join() === '2026-11-15,2026-12-15,2027-01-15');
const ant = parc('compra 3x de 100 em casa ontem', '2026-12-10');
confere('data informada (ontem) é a da parcela 1', ant.ls[0] && ant.ls[0].data === '2026-12-09' && ant.ls[2].data === '2027-02-09', ant.ls.map(l => l.data));
const mq = parc('Curso 100 em 2x mês que vem', '2026-11-30');
confere('"mês que vem" começa no mês seguinte', mq.ls[0] && mq.ls[0].data === '2026-12-30', mq.ls.map(l => l.data));
const dm = parc('compra 3x de 100 em casa a partir de 15/12', '2026-11-30');
confere('"a partir de 15/12"', dm.ls[0] && dm.ls[0].data === '2026-12-15' && dm.ls[2].data === '2027-02-15', dm.ls.map(l => l.data));
// receita parcelada e limites
const rc = parc('recebi 3x de 500 de salário');
confere('receita parcelada mantém o tipo', rc.ls.length === 3 && rc.ls.every(l => l.tipo === 'receita'), rc.ls);
confere('1x é à vista', !parc('Geladeira 1x de 350 em casa').ls.some(l => l.parcela));
confere('mais de 48 parcelas é recusado, sem gravar', parc('Geladeira 99x de 10').ls.length === 0 && /limite/.test(parc('Geladeira 99x de 10').r.resposta));
confere('valores pequenos: 0,10 em 3x soma exatamente 0,10', soma(parc('doce 0,10 em 3x em alimentação').ls) === 0.1 || parc('doce 0,10 em 3x em alimentação').ls.length === 0);
// exclusão da série
const dd = dados(); dd.lancamentos = [1, 2, 3].map(i => ({ id: 'l' + i, tipo: 'despesa', valor: 100, data: '2026-12-1' + i, contaId: 'c1', categoriaId: 'k1', descricao: 'Geladeira (' + i + '/3)', serie: 'S1', parcela: i + '/3' }));
const ex = C.turno({}, 'excluir parcelas da geladeira', dd);
confere('excluir parcelamento pede confirmação com todas as parcelas', /3 parcelas de Geladeira/.test(ex.resposta) && ex.estado.pendente && ex.estado.pendente.acoes.length === 3, ex.resposta);
const ex2 = C.turno(ex.estado, 'sim', dd);
confere('confirmar exclui as 3 (mesmo grupo)', ex2.acoes.filter(a => a.op === 'excluir').length === 3, ex2.acoes);
console.log(ok + ' ok, ' + falha + ' falha(s)'); process.exit(falha ? 1 : 0);
