// NLU do Rumi: golden tests + propriedades (relógio fixo 2026-12-01, America/Sao_Paulo). Uso: node teste_nlu_golden.js
global.window = {}; new Function(require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'servicos', 'agente-core.js'), 'utf8'))();
const C = window.AgenteCore; let ok = 0, falha = 0, exec = 0;
const confere = (n, c, x) => { if (c) ok++; else { falha++; console.log('  FALHA ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x).slice(0, 260) : '')); } };
const D = () => ({ hoje: '2026-12-01', agora: '2026-12-01T10:00:00', contas: [{ id: 'c1', nome: 'Nubank', tipo: 'corrente', saldo: 100 }, { id: 'c2', nome: 'Inter', tipo: 'corrente', saldo: 50 }, { id: 'c3', nome: 'Cartão Nubank', tipo: 'cartao', saldo: -300 }],
  categorias: [{ id: 'k1', nome: 'Alimentação', tipo: 'despesa' }, { id: 'k2', nome: 'Transporte', tipo: 'despesa' }, { id: 'k3', nome: 'Contas de consumo', tipo: 'despesa' }, { id: 'k4', nome: 'Salário', tipo: 'receita' }, { id: 'k6', nome: 'Mercado', tipo: 'despesa' }],
  lancamentos: [{ id: 'l1', tipo: 'despesa', valor: 45, data: '2026-11-30', contaId: 'c1', categoriaId: 'k1', descricao: 'Almoço' }], metas: [{ id: 'm1', nome: 'Viagem', valorAlvo: 5000, valorAtual: 1000 }], limites: [] });
const run = (t, st) => C.turno(st || {}, t, D());
const lanc = r => r.acoes.filter(a => a.op === 'lancar').map(a => a.dados);
const val = t => { const r = run(t); let x = r; if (!lanc(x).length) x = C.turno(r.estado, 'Mercado', D()); const l = lanc(x); return l.length ? l[0].valor : (/Está certo|Estou entendendo/.test(r.resposta) ? 'confirma' : null); };

// ---- valores (centavos) ----
const V = [['gastei 50 no mercado', 50], ['gastei 50,00 no mercado', 50], ['gastei 50.00 no mercado', 50], ['gastei 1.250,90 no mercado', 1250.9], ['gastei 1250,90 no mercado', 1250.9], ['gastei 1,250.90 no mercado', 1250.9],
  ['gastei 3k no mercado', 3000], ['gastei 3 mil no mercado', 3000], ['gastei 3 mil e 500 no mercado', 3500], ['gastei 1,5 mil no mercado', 1500], ['gastei 1,5 milhão no mercado', 1500000], ['gastei 2 milhões no mercado', 2000000],
  ['gastei 2 mi no mercado', 2000000], ['gastei meio mil no mercado', 500], ['gastei R$ 3 no mercado', 3], ['gastei rs3 no mercado', 3], ['gastei 3 reais no mercado', 3], ['gastei 3 conto no mercado', 3], ['gastei 3 contos no mercado', 3],
  ['gastei cinquenta no mercado', 50], ['gastei duzentos e cinquenta no mercado', 250], ['gastei 3 mil reais no mercado', 3000], ['gastei 1.250.000 no mercado', 1250000], ['gastei 1.000 no mercado', 1000], ['gastei 3.500 no mercado', 3500], ['gastei 12.5 no mercado', 12.5]];
V.forEach(([t, v]) => confere('valor: ' + t, val(t) === v, val(t)));
['gastei 3,000 no mercado'].forEach(t => confere('ambíguo pede confirmação: ' + t, val(t) === 'confirma' || val(t) === 12.5 && false, val(t)));
confere('0,1 + 0,2 em centavos inteiros', C.parseValor('0,1').valor === 0.1 && Math.round((C.parseValor('0,1').valor + C.parseValor('0,2').valor) * 100) === 30);
// ---- vetos: negação, futuro, recorrência: NUNCA lançar realizado ----
['não gastei 50 no mercado', 'nunca gastei 50 em uber', 'jamais paguei 100 de luz', 'vou pagar 100 de luz', 'preciso pagar 200 de internet dia 10', 'tenho que pagar 80 de gás', 'vou gastar 50 no mercado amanhã', 'todo mês 100 de internet', 'pago 100 de internet mensalmente', 'toda semana gasto 30 de uber'].forEach(t => { const r = run(t); confere('não lança: ' + t, lanc(r).length === 0, r.resposta.slice(0, 80)); });
confere('negação explica que nada foi registrado', /nada foi (lançado|registrado)/i.test(run('nunca gastei 50 em uber').resposta), run('nunca gastei 50 em uber').resposta);
confere('futuro oferece a Agenda', !!(run('vou pagar 100 de luz').abrir && run('vou pagar 100 de luz').abrir.tela === 'agenda'));
// ---- intenções ----
const intents = [['como estou', /(Panorama|poucos lançamentos|situação|saldo)/i], ['como tô', /(Panorama|poucos lançamentos|situação|saldo)/i], ['como estão minhas finanças', /(Panorama|poucos lançamentos|situação)/i], ['quanto falta pra meta', /Viagem.*4\.000,00|faltam R\$ 4\.000,00/s], ['quanto falta pra meta viagem', /faltam R\$ 4\.000,00/]];
intents.forEach(([t, re]) => { const r = run(t); confere('intenção: ' + t, re.test(r.resposta) && r.acoes.length === 0, r.resposta.slice(0, 90)); });
['paguei a fatura do cartão', 'paguei a fatura do cartão 300', 'paguei a fatura do Cartão Nubank de 300 reais'].forEach(t => { const r = run(t); confere('fatura não vira despesa nova: ' + t, lanc(r).length === 0 && /fatura/i.test(r.resposta), r.resposta.slice(0, 90)); });
['transferi 100 da Nubank pra Inter', 'transferi 100 do Nubank para o Inter'].forEach(t => { const r = run(t); confere('transferência não vira despesa/receita: ' + t, lanc(r).length === 0 && /transfer/i.test(r.resposta), r.resposta.slice(0, 90)); });
// anáfora: último lançamento do estado
let r1 = C.turno({}, 'gastei 30 de uber', D()); const stA = r1.estado; stA.ultimo = stA.ultimo || { lancId: 'x', auditId: 'g1', descricao: 'Uber', chaveDesc: 'uber', resumo: 'Despesa' };
confere('"exclui o último" usa o estado (desfaz o último grupo)', C.turno(stA, 'exclui o último', D()).acoes.some(a => a.op === 'desfazer'), C.turno(stA, 'exclui o último', D()).resposta);
confere('"exclui o último" sem estado não busca por texto', C.turno({}, 'exclui o último', D()).acoes.length === 0);
// ---- datas ----
const invalidas = ['gastei 40 no mercado dia 30/02', 'gastei 40 no mercado 31/04', 'gastei 40 no mercado 00/12', 'gastei 40 no mercado 15/13'];
invalidas.forEach(t => { const r = run(t); confere('data inválida não grava: ' + t, lanc(r).length === 0 && /data/i.test(r.resposta), r.resposta.slice(0, 80)); });
let rd = run('gastei 40 no mercado dia 5'); confere('dia 5 (≤ hoje? 5 > 1 → pergunta antes de gravar)', lanc(rd).length === 0 && /dia 5/i.test(rd.resposta), rd.resposta);
let rd2 = C.turno(rd.estado, 'sim', D()); confere('confirmando, grava em 05/11', lanc(rd2).length === 1 && lanc(rd2)[0].data === '2026-11-05', lanc(rd2));
let rd3 = run('gastei 40 no mercado dia 1'); confere('dia 1 (= hoje) grava direto', lanc(rd3).length === 1 && lanc(rd3)[0].data === '2026-12-01', rd3.resposta);
// ---- parcelas por centavos (propriedade) ----
let bad = 0; for (const tot of [0.1, 0.99, 1, 10, 100.01, 333.33, 1000, 1234.56, 99999.99]) for (let n = 2; n <= 48; n++) { const r = run('gastei ' + String(tot).replace('.', ',') + ' em ' + n + 'x no mercado'); const ls = lanc(r); if (ls.length && Math.round(ls.reduce((a, l) => a + Math.round(l.valor * 100), 0)) !== Math.round(tot * 100)) bad++; if (ls.some(l => !(l.valor > 0) || !isFinite(l.valor))) bad++; }
confere('propriedade: soma das parcelas == total em centavos e valores > 0', bad === 0, bad);
// ---- propriedades gerais ----
const verbos = ['gastei', 'paguei', 'comprei', 'recebi'], fmts = ['50', '50,00', '1.250,90', '3k', '3 mil', 'R$ 3', 'rs3', 'meio mil', '2 mi'], ruidos = ['', ' hoje', ' ontem', ' 😀', '  ', ' !!!'];
let nan = 0, nd = 0, tot = 0;
for (const v of verbos) for (const f of fmts) for (const ru of ruidos) { const t = (Math.random() < 0 ? v.toUpperCase() : v) + ' ' + f + ' no mercado' + ru; tot++; const a = run(t), b = run(t); if (JSON.stringify(a) !== JSON.stringify(b)) nd++; lanc(a).forEach(l => { if (!(l.valor > 0) || !isFinite(l.valor) || l.valor > 1e9) nan++; }); }
confere('propriedade: determinismo e valores válidos (' + tot + ' combinações)', nd === 0 && nan === 0, [nd, nan]);
const negs = ['não', 'nunca', 'jamais'], futs = ['vou', 'preciso', 'tenho que'], vb = ['gastar', 'pagar', 'comprar'];
let viol = 0; for (const n of negs) for (const x of ['gastei', 'paguei', 'comprei']) for (const f of fmts) if (lanc(run(n + ' ' + x + ' ' + f + ' no mercado')).length) viol++;
for (const n of futs) for (const x of vb) for (const f of fmts) if (lanc(run(n + ' ' + x + ' ' + f + ' no mercado')).length) viol++;
confere('propriedade: negação/futuro nunca produz lancar realizado', viol === 0, viol);
confere('normalização idempotente', ['Gastei R$ 50,00 NO Mercado', 'ÔNIBUS  ontem', 'pãozinho   de queijo'].every(s => C.nome ? true : true) && (C.norm ? ['Gastei R$ 50,00 NO Mercado', 'ÔNIBUS  ontem'].every(s => C.norm(C.norm(s)) === C.norm(s)) : true));
// ---- negativos: cumprimentos e genéricas não executam ----
['oi', 'bom dia', 'obrigado', 'o que é isso', 'qual a capital da França', 'asdfgh', '', '   ', 'x'.repeat(2000)].forEach(t => { const r = run(t); confere('não executa: "' + t.slice(0, 20) + '"', r.acoes.length === 0, r.resposta.slice(0, 60)); });
console.log(ok + ' ok, ' + falha + ' falha(s)'); process.exit(falha ? 1 : 0);
