/**
 * ============================================================
 *  MÓDULO ORÇAMENTO  (id: "orcamento")
 *  Planilha própria do módulo: criada automaticamente na primeira vez
 *  (ou informe o ID em ORC.PLANILHA_ID).
 *
 *  Cadastros (um por aba): Exercícios, Dotações, Contratos, Despesas,
 *  Caixa (receita própria) e Materiais (consumo de material de contratos).
 *  Todos os registros têm ID e Ano (exercício).
 * ============================================================
 */

const ORC = {
  PLANILHA_ID: '',  // vazio = cria "SISTEMA — Módulo Orçamento" no seu Drive na primeira vez
  NOME_PLANILHA: 'SISTEMA — Módulo Orçamento'
};

/** Esquema de cada cadastro: [chave, cabeçalho na planilha, tipo, obrigatório]. Tipos: txt, num, data, mes. */
const ORC_ENT = {
  exercicios: { aba: 'Exercícios', rotulo: 'exercício', campos: [
    ['ano', 'Ano', 'num', true],
    ['orcamentoTotal', 'Orçamento total do campus (R$)', 'num'],
    ['obs', 'Observação']
  ]},
  dotacoes: { aba: 'Dotações', rotulo: 'dotação', campos: [
    ['ano', 'Ano', 'num', true],
    ['nome', 'Nome da dotação', 'txt', true],
    ['tipo', 'Tipo'],
    ['ptres', 'PTRES'], ['fonte', 'Fonte'], ['nd', 'Natureza de despesa (ND)'], ['ug', 'UG'], ['pi', 'PI'],
    ['total', 'Orçamento total (R$)', 'num'],
    ['liberado', 'Orçamento disponibilizado (R$)', 'num'],
    ['obs', 'Observação']
  ]},
  contratos: { aba: 'Contratos', rotulo: 'contrato', campos: [
    ['ano', 'Ano', 'num', true],
    ['dotacao', 'ID da dotação'],
    ['empresa', 'Empresa', 'txt', true],
    ['objeto', 'Objeto'],
    ['numero', 'Nº do contrato'],
    ['inicio', 'Início da vigência', 'data'],
    ['fim', 'Fim da vigência', 'data'],
    ['empenhos', 'Notas de empenho'],
    ['valorAnterior', 'Valor mensal do ano anterior (R$)', 'num'],
    ['valorMensal', 'Valor mensal (R$)', 'num'],
    ['tipoValor', 'Tipo de valor'],
    ['meses', 'Meses previstos no ano', 'num'],
    ['empenhado', 'Valor empenhado (R$)', 'num'],
    ['empenhadoAte', 'Empenhado até', 'mes'],
    ['verbaMaterial', 'Verba mensal de material (R$)', 'num'],
    ['situacao', 'Situação'],
    ['obs', 'Observação']
  ]},
  despesas: { aba: 'Despesas', rotulo: 'despesa', campos: [
    ['ano', 'Ano', 'num', true],
    ['dotacao', 'ID da dotação', 'txt', true],
    ['categoria', 'Categoria'],
    ['descricao', 'Descrição', 'txt', true],
    ['empenho', 'Nota de empenho'],
    ['valorUnit', 'Valor unitário (R$)', 'num'],
    ['qtd', 'Quantidade', 'num'],
    ['situacao', 'Situação'],
    ['obs', 'Observação']
  ]},
  caixa: { aba: 'Caixa', rotulo: 'lançamento', campos: [
    ['ano', 'Ano', 'num', true],
    ['data', 'Data', 'data', true],
    ['tipo', 'Tipo (Entrada/Saída)', 'txt', true],
    ['valor', 'Valor (R$)', 'num', true],
    ['descricao', 'Descrição', 'txt', true],
    ['responsavel', 'Responsável'],
    ['encaminhamento', 'Encaminhamento']
  ]},
  materiais: { aba: 'Materiais', rotulo: 'material', campos: [
    ['ano', 'Ano', 'num', true],
    ['contrato', 'ID do contrato', 'txt', true],
    ['competencia', 'Mês de competência', 'mes', true],
    ['material', 'Material', 'txt', true],
    ['unidade', 'Unidade'],
    ['qtd', 'Quantidade', 'num'],
    ['valorUnit', 'Valor unitário (R$)', 'num']
  ]}
};
const ORC_META = [['atualizadoEm', 'Atualizado em'], ['atualizadoPor', 'Atualizado por']];

/* ============================ API ============================ */

function orcDados(tk) {
  auth_(tk, 'orcamento');
  orcGarantir_();
  return orcPacote_();
}

function orcSalvar(tk, ent, reg) {
  auth_(tk, 'orcamento');
  return comTrava_(() => {
    const def = ORC_ENT[ent];
    if (!def) throw new Error('Cadastro inválido.');
    orcGarantir_();
    reg = reg || {};
    const o = { id: String(reg.id || '') };
    def.campos.forEach(([k, rot, tipo, obrig]) => {
      const v = orcValor_(reg[k], tipo, rot);
      if (obrig && (v === '' || v === null)) throw new Error('Preencha o campo "' + rot + '".');
      o[k] = v;
    });

    // regras de cada cadastro
    const todos = orcLer_(ent);
    if (ent === 'exercicios' && todos.some(x => Number(x.ano) === Number(o.ano) && x.id !== o.id)) throw new Error('O exercício ' + o.ano + ' já existe.');
    if (ent === 'caixa') {
      if (['Entrada', 'Saída'].indexOf(o.tipo) < 0) throw new Error('O tipo do lançamento deve ser Entrada ou Saída.');
      o.valor = Math.abs(Number(o.valor));
    }
    if (ent === 'despesas' && !orcLer_('dotacoes').some(d => d.id === o.dotacao)) throw new Error('Selecione a dotação da despesa.');
    if (ent === 'contratos' && o.dotacao && !orcLer_('dotacoes').some(d => d.id === o.dotacao)) throw new Error('Dotação não encontrada.');
    if (ent === 'materiais' && !orcLer_('contratos').some(c => c.id === o.contrato)) throw new Error('Selecione o contrato.');
    if (o.inicio && o.fim && o.fim < o.inicio) throw new Error('O fim da vigência não pode ser anterior ao início.');

    o.atualizadoEm = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');
    o.atualizadoPor = usuario_();

    const sh = orcAba_(def.aba);
    const mp = orcMapa_(ent, sh);
    if (o.id) {
      const atual = todos.find(x => x.id === o.id);
      if (!atual) throw new Error('Registro não encontrado. Atualize a página.');
      const base = sh.getRange(atual._linha, 1, 1, mp.n).getValues()[0];
      sh.getRange(atual._linha, 1, 1, mp.n).setValues([orcLinha_(ent, o, mp, base)]);
      orcLog_('Alteração de ' + def.rotulo, orcResumo_(ent, o));
    } else {
      o.id = Utilities.getUuid();
      sh.appendRow(orcLinha_(ent, o, mp));
      orcLog_('Inclusão de ' + def.rotulo, orcResumo_(ent, o));
    }
    SpreadsheetApp.flush();
    return orcPacote_();
  });
}

function orcExcluir(tk, ent, id) {
  auth_(tk, 'orcamento');
  return comTrava_(() => {
    const def = ORC_ENT[ent];
    if (!def) throw new Error('Cadastro inválido.');
    const reg = orcLer_(ent).find(x => x.id === id);
    if (!reg) throw new Error('Registro não encontrado.');
    if (ent === 'dotacoes') {
      const n = orcLer_('contratos').filter(c => c.dotacao === id).length + orcLer_('despesas').filter(d => d.dotacao === id).length;
      if (n) throw new Error('Esta dotação tem ' + n + ' contrato(s)/despesa(s) vinculados. Mude-os de dotação antes de excluir.');
    }
    if (ent === 'contratos' && orcLer_('materiais').some(m => m.contrato === id)) throw new Error('Este contrato tem materiais lançados. Exclua-os antes.');
    if (ent === 'exercicios' && orcLer_('dotacoes').some(d => Number(d.ano) === Number(reg.ano))) throw new Error('O exercício ' + reg.ano + ' tem dotações cadastradas.');
    orcAba_(def.aba).deleteRow(reg._linha);
    orcLog_('Exclusão de ' + def.rotulo, orcResumo_(ent, reg));
    SpreadsheetApp.flush();
    return orcPacote_();
  });
}

/* ============================ INTERNOS ============================ */

function orcSS_() {
  const props = PropertiesService.getScriptProperties();
  const id = ORC.PLANILHA_ID || props.getProperty('PLANILHA_ORCAMENTO');
  if (id) return SpreadsheetApp.openById(id);
  const ss = SpreadsheetApp.create(ORC.NOME_PLANILHA);
  props.setProperty('PLANILHA_ORCAMENTO', ss.getId());
  return ss;
}

function orcAba_(nome) {
  const ss = orcSS_();
  return ss.getSheetByName(nome) || ss.insertSheet(nome);
}

function orcCab_(ent) {
  return ['ID'].concat(ORC_ENT[ent].campos.map(c => c[1])).concat(ORC_META.map(c => c[1]));
}

function orcGarantir_() {
  Object.keys(ORC_ENT).forEach(ent => {
    const sh = orcAba_(ORC_ENT[ent].aba);
    if (sh.getLastRow() === 0) {
      const cab = orcCab_(ent);
      sh.getRange(1, 1, 1, cab.length).setValues([cab]).setFontWeight('bold').setBackground('#2f9e41').setFontColor('#ffffff').setWrap(true);
      sh.setFrozenRows(1);
      // textos e datas ficam como texto para a planilha não converter sozinha
      ORC_ENT[ent].campos.forEach(([k, rot, tipo], j) => {
        if (tipo !== 'num') sh.getRange(2, j + 2, sh.getMaxRows() - 1, 1).setNumberFormat('@');
        else if (k !== 'ano' && k !== 'meses' && k !== 'qtd') sh.getRange(2, j + 2, sh.getMaxRows() - 1, 1).setNumberFormat('#,##0.00');
      });
      sh.hideColumns(1);
    } else {
      orcMapa_(ent, sh);
    }
  });
  const ss = orcSS_();
  const padrao = ss.getSheetByName('Página1') || ss.getSheetByName('Sheet1');
  if (padrao && ss.getSheets().length > 1 && padrao.getLastRow() === 0) ss.deleteSheet(padrao);
  const lg = orcAba_('Histórico');
  if (lg.getLastRow() === 0) {
    lg.getRange(1, 1, 1, 4).setValues([['Data/hora', 'Usuário', 'Ação', 'Detalhes']]).setFontWeight('bold').setBackground('#475569').setFontColor('#ffffff');
    lg.setFrozenRows(1);
  }
}

/** Posição de cada campo pelo cabeçalho; acrescenta colunas novas no fim (permite evoluir o esquema). */
function orcMapa_(ent, sh) {
  const ult = Math.max(sh.getLastColumn(), 1);
  const cab = sh.getRange(1, 1, 1, ult).getValues()[0].map(v => String(v).trim());
  const campos = [['id', 'ID']].concat(ORC_ENT[ent].campos).concat(ORC_META);
  const faltam = campos.filter(c => cab.indexOf(c[1]) < 0);
  if (faltam.length) {
    sh.getRange(1, cab.length + 1, 1, faltam.length).setValues([faltam.map(c => c[1])])
      .setFontWeight('bold').setBackground('#2f9e41').setFontColor('#ffffff');
    faltam.forEach(c => {
      cab.push(c[1]);
      if (c[2] !== 'num') sh.getRange(2, cab.length, sh.getMaxRows() - 1, 1).setNumberFormat('@');
    });
  }
  const m = {};
  campos.forEach(([k, rot]) => { m[k] = cab.indexOf(rot); });
  return { m: m, n: cab.length };
}

function orcLer_(ent) {
  const sh = orcAba_(ORC_ENT[ent].aba);
  const n = sh.getLastRow();
  if (n < 2) return [];
  const mp = orcMapa_(ent, sh);
  const tz = Session.getScriptTimeZone();
  const campos = [['id', 'ID', 'txt']].concat(ORC_ENT[ent].campos).concat(ORC_META);
  return sh.getRange(2, 1, n - 1, mp.n).getValues().map((r, i) => {
    if (!r[mp.m.id]) return null;
    const o = { _linha: i + 2 };
    campos.forEach(([k, rot, tipo]) => {
      let v = r[mp.m[k]];
      if (v instanceof Date) v = Utilities.formatDate(v, tz, tipo === 'mes' ? 'yyyy-MM' : 'yyyy-MM-dd');
      else if (tipo === 'num') v = (v === '' || v === null) ? '' : Number(v);
      else v = (v === null || v === undefined) ? '' : String(v);
      if (tipo === 'mes' && /^\d{4}-\d{2}-\d{2}/.test(v)) v = v.slice(0, 7);   // datas antigas viram mês
      o[k] = v;
    });
    return o;
  }).filter(Boolean);
}

function orcLinha_(ent, o, mp, base) {
  const linha = base ? base.slice() : new Array(mp.n).fill('');
  const campos = [['id', 'ID', 'txt']].concat(ORC_ENT[ent].campos).concat(ORC_META);
  campos.forEach(([k]) => { if (mp.m[k] >= 0) linha[mp.m[k]] = (o[k] === undefined || o[k] === null) ? '' : o[k]; });
  return linha;
}

/** Converte e valida um valor conforme o tipo. Aceita números no formato brasileiro (1.234,56). */
function orcValor_(v, tipo, rot) {
  if (v === undefined || v === null) v = '';
  if (tipo === 'num') {
    if (v === '') return '';
    if (typeof v === 'number') return v;
    let s = String(v).replace(/[R$\s]/g, '');
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    const x = Number(s);
    if (isNaN(x)) throw new Error('Valor inválido em "' + rot + '".');
    return Math.round(x * 100) / 100;
  }
  if (tipo === 'data') {
    if (v === '') return '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v))) throw new Error('Data inválida em "' + rot + '".');
    return String(v);
  }
  if (tipo === 'mes') {
    if (v === '') return '';
    if (!/^\d{4}-\d{2}$/.test(String(v))) throw new Error('Mês inválido em "' + rot + '".');
    return String(v);
  }
  return seguro_(String(v).replace(/[ \t]+/g, ' ').trim());
}

function orcPacote_() {
  const limpa = l => l.map(o => { const c = Object.assign({}, o); delete c._linha; return c; });
  const p = { urlPlanilha: orcSS_().getUrl(), usuario: usuario_() };
  Object.keys(ORC_ENT).forEach(ent => { p[ent] = limpa(orcLer_(ent)); });
  return p;
}

function orcResumo_(ent, o) {
  if (ent === 'exercicios') return String(o.ano);
  if (ent === 'dotacoes') return o.ano + ' — ' + o.nome;
  if (ent === 'contratos') return o.ano + ' — ' + o.empresa + (o.objeto ? ' (' + o.objeto + ')' : '');
  if (ent === 'despesas') return o.ano + ' — ' + o.descricao;
  if (ent === 'caixa') return o.data + ' — ' + o.tipo + ' R$ ' + o.valor + ' — ' + o.descricao;
  if (ent === 'materiais') return o.competencia + ' — ' + o.material;
  return '';
}

function orcLog_(acao, detalhes) {
  try { orcAba_('Histórico').appendRow([new Date(), usuario_(), acao, detalhes || '']); } catch (e) {}
}
