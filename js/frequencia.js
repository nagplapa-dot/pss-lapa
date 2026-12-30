/* =====================================================================
   MÓDULO FOLHAS DE FREQUÊNCIA  (id: "frequencia")
   Portado do app "Controle de Folhas de Frequência". Todo o código fica
   dentro desta função para não colidir com os outros módulos; as classes
   CSS recebem o prefixo "fq-" (assets/estilo.css, bloco .fq-raiz).
   ===================================================================== */
(function () {
'use strict';
var API = { apiEstado: 'freqEstado', apiRegistrar: 'freqRegistrar', apiDesfazer: 'freqDesfazer', apiServidores: 'freqServidores',
  apiSalvarSiape: 'freqSalvarSiape', apiExcluirServidorPdf: 'freqExcluirServidorPdf', apiHistorico: 'freqHistorico' };
var FQ_MANTER = { btn: 1, tab: 1, vazio: 1 };
function classes(v) {
  var t = String(v).split(/\s+/).filter(Boolean), out = [];
  var ehBtn = t.indexOf('btn') >= 0, variante = false;
  t.forEach(function (c) {
    if (FQ_MANTER[c]) out.push(c);
    else if (ehBtn && c === 'pri') { out.push('btn-pri'); variante = true; }
    else if (ehBtn && c === 'danger') { out.push('btn-perigo'); variante = true; }
    else { if (ehBtn && (c === 'ghost' || c === 'suave')) variante = true; out.push('fq-' + c); }
  });
  if (ehBtn && !variante) out.push('btn-sec');
  return out.join(' ');
}
var NOMES_MES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
var TITULOS = { painel:'Painel', entregas:'Entregas', pdf:'Folhas em PDF', historico:'Histórico' };
var ICO_CHECK = '<path d="M5 12.5l4.5 4.5L19 7.5"/>';
var ICO_SETA = '<path d="M9 6l6 6-6 6"/>';
var $ = function (s) { return document.querySelector(s); };
function p2(n) { return (n < 10 ? '0' : '') + n; }
function hojeISO() { var d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
function brData(iso) { var p = String(iso).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso; }

var hoje = new Date();
var S = {
  mes: hoje.getFullYear() + '-' + p2(hoje.getMonth() + 1),
  view: 'painel', dados: null, erro: null, carregando: true, atualizadoEm: null,
  filtroSetor: '', busca: '', status: 'todos',
  sel: new Set(), recentes: new Set(), dataReg: hojeISO(), obsReg: '',
  hist: null, histBusca: '', histCarregando: false,
  srv: null, srvCarregando: false, srvBusca: '', srvSetor: '', srvFiltro: 'todos', srvSel: new Set(), pdfAno: 0, pdfMeses: null
};

/* ---------- utilitários ---------- */
function h(tag, props) {
  var el = document.createElement(tag);
  props = props || {};
  Object.keys(props).forEach(function (k) {
    var v = props[k];
    if (v === null || v === undefined || v === false) return;
    if (k === 'class') el.className = classes(v);
    else if (k.indexOf('on') === 0) el.addEventListener(k.slice(2), v);
    else if (k in el) el[k] = v;
    else el.setAttribute(k, v);
  });
  Array.prototype.slice.call(arguments, 2).forEach(function add(c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(add); return; }
    el.append(c.nodeType ? c : document.createTextNode(String(c)));
  });
  return el;
}

function ico(caminhos) {
  var w = document.createElement('span');
  w.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + caminhos + '</svg>';
  return w.firstChild;
}

function api(nome) {
  var args = Array.prototype.slice.call(arguments, 1);
  return rpc.apply(null, [API[nome]].concat(args)).catch(function (e) {
    var msg = String((e && e.message) || e).replace(/^Error:\s*/, '');
    if (/SESSAO_EXPIRADA|SEM_PERMISSAO/.test(msg)) { erro(e); return new Promise(function () {}); }
    throw new Error(msg);
  });
}

function toast(msg, opt) {
  if (typeof opt === 'string') opt = { tipo: opt };
  opt = opt || {};
  var t = h('div', { class: 'toast' + (opt.tipo === 'erro' ? ' erro' : '') }, h('span', {}, msg));
  if (opt.acao) t.append(h('button', { class: 'toast-acao', onclick: function () { t.remove(); opt.acao.fn(); } }, opt.acao.rotulo));
  $('#fq-toasts').replaceChildren(t);   // um aviso por vez, para não empilhar
  setTimeout(function () { t.remove(); }, opt.tipo === 'erro' ? 7000 : (opt.acao ? 9000 : 3500));
}

function norm(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
function chave(setor, nome) { return setor + '\u0001' + nome; }
function rotuloMes() { var p = S.mes.split('-').map(Number); return NOMES_MES[p[1] - 1] + ' de ' + p[0]; }
function pluralizar(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }

function totais() {
  var t = 0, e = 0;
  S.dados.setores.forEach(function (s) { s.servidores.forEach(function (v) { t++; if (v.entregue) e++; }); });
  return { t: t, e: e, p: t - e };
}
function pendDe(s) { return s.servidores.filter(function (v) { return !v.entregue; }).length; }

/* ---------- carregamento ---------- */
function marcarAtualizado() { S.atualizadoEm = new Date(); }

function carregar() {
  S.carregando = true; S.erro = null; S.sel.clear();
  render();
  return api('apiEstado', S.mes)
    .then(function (d) { S.dados = d; marcarAtualizado(); })
    .catch(function (e) { S.erro = e.message; })
    .then(function () { S.carregando = false; render(); });
}

function atualizar() {
  var y = window.scrollY;
  return api('apiEstado', S.mes).then(function (d) {
    S.dados = d; marcarAtualizado();
    var pend = new Set();
    d.setores.forEach(function (s) { s.servidores.forEach(function (x) { if (!x.entregue) pend.add(chave(s.setor, x.nome)); }); });
    Array.from(S.sel).forEach(function (k) { if (!pend.has(k)) S.sel.delete(k); });
    render();
    window.scrollTo(0, y);
  }).catch(function (e) { toast(e.message, 'erro'); });
}

function recarregar() {
  S.hist = null; S.srv = null;
  if (S.view === 'historico' || S.view === 'pdf') render(); else carregar();
}

function mudarMes(delta) {
  var p = S.mes.split('-').map(Number), a = p[0], m = p[1] + delta;
  if (m < 1) { m = 12; a--; }
  if (m > 12) { m = 1; a++; }
  S.mes = a + '-' + p2(m);
  carregar();
}

function irPara(view) {
  if (view === 'pdf') S.srv = null;
  ir(view);
}

/* ---------- render geral ---------- */
function render() {
  if (MOD !== 'frequencia') return;
  var ml = $('#fq-mes-label'); if (ml) ml.textContent = rotuloMes();
  var sm = $('#fq-seletor-mes'); if (sm) sm.hidden = (S.view === 'historico' || S.view === 'pdf');
  atualizarBadge();
  var at = $('#fq-atualizado');
  if (at) at.textContent = S.atualizadoEm ? 'Atualizado às ' + p2(S.atualizadoEm.getHours()) + ':' + p2(S.atualizadoEm.getMinutes()) : '';
  if (S.dados && S.dados.urlPlanilha) definirPlanilha(S.dados.urlPlanilha);

  var v = $('#fq-v-' + S.view); if (!v) return;
  ['painel', 'entregas', 'pdf', 'historico'].forEach(function (k) { if (k !== S.view) { var o = $('#fq-v-' + k); if (o) o.replaceChildren(); } });
  v.replaceChildren();
  if (S.view === 'historico') { vHistorico(v); return; }
  if (S.view === 'pdf') { vPdf(v); return; }
  if (S.carregando) {
    v.append(h('div', { class: 'carregando', 'aria-label': 'Carregando' },
      h('div', { class: 'sk', style: 'width:60%;height:34px' }), h('div', { class: 'sk', style: 'width:30%' }),
      h('div', { class: 'sk', style: 'width:100%;margin-top:18px' }), h('div', { class: 'sk', style: 'width:100%' }), h('div', { class: 'sk', style: 'width:100%' })));
    return;
  }
  if (S.erro) {
    v.append(h('div', { class: 'erro-box' }, h('p', {}, 'Não foi possível ler a planilha: ' + S.erro), h('button', { class: 'btn', onclick: carregar }, 'Tentar de novo')));
    return;
  }
  ({ painel: vPainel, entregas: vEntregas })[S.view](v);
}

/* ---------- painel ---------- */
function strip(servidores) {
  return h('span', { class: 'strip', 'aria-hidden': 'true' }, servidores.map(function (x) {
    return h('i', { class: 'tk ' + (x.entregue ? 'on' : 'off'), title: x.nome + (x.entregue ? ', entregue em ' + x.data : ', pendente') });
  }));
}

function vPainel(v) {
  var t = totais();
  if (!t.t) {
    v.append(h('div', { class: 'vazio' }, h('strong', {}, 'Nenhum servidor ativo em ' + rotuloMes() + '.'),
      'Confira se as abas de setor têm o bloco desse ano e a coluna do mês.'));
    return;
  }
  var nSet = S.dados.setores.filter(function (s) { return pendDe(s) > 0; }).length;
  var titulo = t.p === 0
    ? 'Todas as ' + t.t + ' folhas de ' + rotuloMes() + ' foram entregues.'
    : (t.p === 1 ? 'Falta 1 folha' : 'Faltam ' + t.p + ' folhas') + ' de ' + rotuloMes() + '.';
  var sub = t.e + ' de ' + t.t + ' entregues' + (t.p ? ', com pendências em ' + pluralizar(nSet, 'setor', 'setores') : '') + '.';
  v.append(h('h2', { class: 'manchete' }, titulo), h('p', { class: 'sub' }, sub));

  v.append(h('div', { class: 'acoes-painel' },
    t.p ? h('button', { class: 'btn pri', onclick: function () { S.filtroSetor = ''; S.busca = ''; S.status = 'pendentes'; irPara('entregas'); } }, 'Registrar entregas')
        : h('button', { class: 'btn pri', onclick: function () { irPara('pdf'); } }, 'Baixar folhas em PDF'),
    t.p ? h('button', { class: 'btn', onclick: function () { irPara('pdf'); } }, 'Baixar folhas em PDF') : null));

  var oc = S.dados.ocorrencias;
  if (oc.length) {
    v.append(h('details', { class: 'aviso' },
      h('summary', {}, pluralizar(oc.length, 'servidor fora do controle', 'servidores fora do controle') + ' neste mês'),
      h('ul', {}, oc.map(function (o) { return h('li', {}, o); })),
      h('p', { style: 'margin:8px 0 0' }, 'Células com texto (PGD, nome de outro setor) não entram no controle.')));
  }

  v.append(h('p', { class: 'legenda' }, 'Cada quadrado é um servidor:', h('i', { class: 'tk on' }), 'entregue', h('i', { class: 'tk off' }), 'pendente'));

  var ord = S.dados.setores.slice().sort(function (a, b) { return pendDe(b) - pendDe(a) || a.setor.localeCompare(b.setor, 'pt-BR'); });
  v.append(h('div', { class: 'setores' }, ord.map(function (s) {
    var pe = pendDe(s), tot = s.servidores.length;
    return h('button', {
      class: 'setor',
      'aria-label': s.setor + ': ' + (tot - pe) + ' de ' + tot + ' entregues. Abrir entregas do setor.',
      onclick: function () { S.filtroSetor = s.setor; S.status = 'todos'; S.busca = ''; irPara('entregas'); }
    },
      h('span', { class: 'setor-nome' }, s.setor),
      strip(s.servidores),
      h('span', { class: 'setor-est ' + (pe ? 'pend' : 'ok') }, h('b', {}, pe ? pluralizar(pe, 'pendente', 'pendentes') : 'Completo'), h('small', {}, (tot - pe) + ' de ' + tot)),
      ico(ICO_SETA));
  })));
}

/* ---------- entregas ---------- */
function linhasFiltradas() {
  var q = norm(S.busca), out = [];
  S.dados.setores.forEach(function (s) {
    if (S.filtroSetor && s.setor !== S.filtroSetor) return;
    s.servidores.forEach(function (x) {
      if (S.status === 'pendentes' && x.entregue) return;
      if (S.status === 'entregues' && !x.entregue) return;
      if (q && norm(x.nome).indexOf(q) < 0) return;
      out.push({ setor: s.setor, nome: x.nome, entregue: x.entregue, data: x.data, obs: x.obs });
    });
  });
  return out;
}

function vEntregas(v) {
  var opcoes = S.dados.setores.map(function (s) { return h('option', { value: s.setor }, s.setor); });
  var selSetor = h('select', { 'aria-label': 'Setor', onchange: function (e) { S.filtroSetor = e.target.value; renderTabela(); } },
    h('option', { value: '' }, 'Todos os setores'), opcoes);
  selSetor.value = S.filtroSetor;

  var busca = h('input', { type: 'search', placeholder: 'Buscar servidor', 'aria-label': 'Buscar servidor', value: S.busca,
    oninput: function (e) { S.busca = e.target.value; renderTabela(); } });

  var seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Situação' },
    [['todos', 'Todos'], ['pendentes', 'Pendentes'], ['entregues', 'Entregues']].map(function (o) {
      return h('button', { type: 'button', 'data-k': o[0], onclick: function () { S.status = o[0]; renderTabela(); } }, o[1]);
    }));

  var data = h('label', { class: 'campo' }, 'Data da entrega',
    h('input', { type: 'date', id: 'fq-dt', value: S.dataReg, onchange: function (e) { S.dataReg = e.target.value || hojeISO(); atualizarAcao(); } }));

  var todos = h('input', { type: 'checkbox', id: 'fq-todos', 'aria-label': 'Selecionar todas as pendentes listadas',
    onchange: function () {
      linhasFiltradas().filter(function (x) { return !x.entregue; }).forEach(function (x) {
        var k = chave(x.setor, x.nome);
        if (todos.checked) S.sel.add(k); else S.sel.delete(k);
      });
      renderTabela();
    } });

  v.append(
    h('div', { class: 'filtros' }, selSetor, busca, seg, h('div', { class: 'filtros-dir' }, data)),
    h('table', { class: 'tab t-ent' },
      h('thead', {}, h('tr', {}, h('th', { class: 'c-sel' }, todos), h('th', {}, 'Servidor'), h('th', {}, 'Situação'), h('th', { class: 'c-acao' }, ''))),
      h('tbody', { id: 'fq-tb' })),
    h('div', { id: 'fq-acao', hidden: true }));
  renderTabela();
}

function cabecalhoGrupo(setor, visiveis) {
  var s = S.dados.setores.filter(function (x) { return x.setor === setor; })[0];
  var tot = s.servidores.length, ent = tot - pendDe(s);
  var pend = visiveis.filter(function (x) { return !x.entregue; }).map(function (x) { return chave(x.setor, x.nome); });
  var todosSel = pend.length > 0 && pend.every(function (k) { return S.sel.has(k); });
  var lnk = pend.length ? h('button', { class: 'link',
    onclick: function () { pend.forEach(function (k) { if (todosSel) S.sel.delete(k); else S.sel.add(k); }); renderTabela(); } },
    todosSel ? 'Limpar seleção' : 'Selecionar pendentes (' + pend.length + ')') : null;
  return h('tr', { class: 'grupo' }, h('td', { colSpan: 4 },
    h('div', { class: 'grupo-h' }, h('strong', {}, setor), h('span', { class: 'grupo-cont' }, ent + ' de ' + tot + ' entregues'), lnk)));
}

function linhaTabela(x) {
  var k = chave(x.setor, x.nome), acao;
  if (x.entregue) {
    acao = h('button', { class: 'link', 'aria-label': 'Desfazer entrega de ' + x.nome, onclick: function () { desfazer(x); } }, 'Desfazer');
  } else {
    acao = h('button', { class: 'btn pq suave', 'aria-label': 'Marcar ' + x.nome + ' como entregue',
      onclick: function () { registrarUm(x, acao); } }, ico(ICO_CHECK), 'Marcar entregue');
  }
  return h('tr', { class: (x.entregue ? 'feito' : '') + (S.recentes.has(k) ? ' novo' : '') },
    h('td', { class: 'c-sel' }, x.entregue ? null : h('input', { type: 'checkbox', checked: S.sel.has(k), 'aria-label': 'Selecionar ' + x.nome,
      onchange: function (e) { if (e.target.checked) S.sel.add(k); else S.sel.delete(k); renderTabela(); } })),
    h('td', { class: 'c-nome' }, x.nome),
    h('td', { class: 'c-sit' }, x.entregue
      ? [h('span', { class: 'pill ok' }, 'Entregue em ' + x.data), x.obs ? h('span', { class: 'obs' }, x.obs) : null]
      : h('span', { class: 'pill pend' }, 'Pendente')),
    h('td', { class: 'c-acao' }, acao));
}

function renderTabela() {
  var tb = $('#fq-tb'); if (!tb) return;
  var linhas = linhasFiltradas();
  tb.replaceChildren();
  if (!linhas.length) {
    tb.append(h('tr', {}, h('td', { colSpan: 4, class: 'vazio-td' },
      S.status === 'pendentes' ? 'Nenhuma folha pendente com esses filtros.' : 'Nenhum servidor com esses filtros.')));
  }
  var grupos = [];
  linhas.forEach(function (x) {
    var g = grupos[grupos.length - 1];
    if (!g || g.setor !== x.setor) { g = { setor: x.setor, itens: [] }; grupos.push(g); }
    g.itens.push(x);
  });
  grupos.forEach(function (g) {
    tb.append(cabecalhoGrupo(g.setor, g.itens));
    g.itens.forEach(function (x) { tb.append(linhaTabela(x)); });
  });

  var vis = linhas.filter(function (x) { return !x.entregue; });
  var todos = $('#fq-todos');
  todos.disabled = !vis.length;
  todos.checked = vis.length > 0 && vis.every(function (x) { return S.sel.has(chave(x.setor, x.nome)); });
  document.querySelectorAll('.fq-raiz .fq-seg button[data-k]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.k === S.status)); });
  atualizarAcao();
}

function atualizarAcao() {
  var el = $('#fq-acao'); if (!el) return;
  el.replaceChildren();
  el.hidden = S.sel.size === 0;
  if (!S.sel.size) return;
  el.append(
    h('strong', {}, S.sel.size === 1 ? '1 folha selecionada' : S.sel.size + ' folhas selecionadas'),
    h('span', { class: 'nota' }, 'Entrega em ' + brData(S.dataReg)),
    h('input', { type: 'text', placeholder: 'Observação (opcional)', 'aria-label': 'Observação', maxLength: 200, value: S.obsReg,
      oninput: function (e) { S.obsReg = e.target.value; } }),
    h('button', { class: 'btn ghost', onclick: function () { S.sel.clear(); renderTabela(); } }, 'Limpar'),
    h('button', { class: 'btn pri', id: 'fq-btn-reg', onclick: registrar }, 'Registrar entrega'));
}

function itensSelecionados() {
  return Array.from(S.sel).map(function (k) { var p = k.split('\u0001'); return { setor: p[0], nome: p[1] }; });
}

function registrar() {
  var itens = itensSelecionados();
  var btn = $('#fq-btn-reg'); btn.disabled = true; btn.textContent = 'Salvando…';
  api('apiRegistrar', S.mes, S.dataReg || hojeISO(), S.obsReg, itens)
    .then(function (n) {
      S.sel.clear(); S.obsReg = '';
      realcar(itens);
      var msg = n === 1 ? '1 entrega registrada.' : n + ' entregas registradas.';
      toast(msg, n > 0 && n <= 8 ? { acao: { rotulo: 'Desfazer', fn: function () { desfazerLote(itens); } } } : null);
      return atualizar();
    })
    .catch(function (e) { toast(e.message, 'erro'); btn.disabled = false; btn.textContent = 'Registrar entrega'; });
}

function registrarUm(x, btn) {
  btn.disabled = true; btn.textContent = 'Salvando…';
  api('apiRegistrar', S.mes, S.dataReg || hojeISO(), '', [{ setor: x.setor, nome: x.nome }])
    .then(function (n) {
      realcar([x]);
      toast(n ? 'Folha de ' + x.nome + ' registrada.' : 'Essa folha já estava registrada.',
        n ? { acao: { rotulo: 'Desfazer', fn: function () { desfazerLote([x]); } } } : null);
      return atualizar();
    })
    .catch(function (e) { toast(e.message, 'erro'); btn.disabled = false; btn.textContent = 'Marcar entregue'; });
}

function realcar(itens) {
  var ks = itens.map(function (x) { return chave(x.setor, x.nome); });
  ks.forEach(function (k) { S.recentes.add(k); });
  setTimeout(function () { ks.forEach(function (k) { S.recentes.delete(k); }); }, 2200);
}

function desfazerLote(itens) {
  var mes = S.mes;
  return itens.reduce(function (p, x) { return p.then(function () { return api('apiDesfazer', mes, x.setor, x.nome); }); }, Promise.resolve())
    .then(function () { toast(itens.length === 1 ? 'Entrega desfeita.' : 'Entregas desfeitas.'); return atualizar(); })
    .catch(function (e) { toast(e.message, 'erro'); return atualizar(); });
}

function desfazer(x) {
  modal({
    titulo: 'Desfazer a entrega?',
    corpo: h('p', {}, x.nome + ' (' + x.setor + ') volta a ficar com a folha pendente em ' + rotuloMes() + '.'),
    ok: 'Desfazer entrega', perigo: true,
    onOk: function () {
      return api('apiDesfazer', S.mes, x.setor, x.nome).then(function () { toast('Entrega desfeita.'); return atualizar(); });
    }
  });
}

/* ---------- histórico ---------- */
function vHistorico(v) {
  if (!S.hist) {
    v.append(h('p', { class: 'vazio' }, 'Carregando histórico…'));
    if (!S.histCarregando) {
      S.histCarregando = true;
      api('apiHistorico').then(function (r) { S.hist = r; })
        .catch(function (e) { toast(e.message, 'erro'); S.hist = []; })
        .then(function () { S.histCarregando = false; if (S.view === 'historico') render(); });
    }
    return;
  }
  var busca = h('input', { type: 'search', placeholder: 'Buscar servidor ou setor', 'aria-label': 'Buscar no histórico', value: S.histBusca,
    oninput: function (e) { S.histBusca = e.target.value; renderHist(); } });
  v.append(h('div', { class: 'filtros' }, busca),
    h('table', { class: 'tab t-hist' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Entregue em'), h('th', {}, 'Servidor'), h('th', {}, 'Setor'), h('th', {}, 'Folha de'), h('th', {}, 'Observação'), h('th', {}, 'Registrado por'))),
      h('tbody', { id: 'fq-th' })));
  renderHist();
}

function renderHist() {
  var tb = $('#fq-th'); if (!tb) return;
  var q = norm(S.histBusca);
  var linhas = S.hist.filter(function (x) { return !q || norm(x.nome + ' ' + x.setor).indexOf(q) >= 0; });
  tb.replaceChildren();
  if (!linhas.length) {
    tb.append(h('tr', {}, h('td', { colSpan: 6, class: 'vazio-td' },
      S.hist.length ? 'Nada encontrado para essa busca.' : 'Nenhuma entrega registrada ainda. Use a tela Entregas para começar.')));
    return;
  }
  linhas.forEach(function (x) {
    tb.append(h('tr', {}, h('td', { class: 'c-data' }, x.data), h('td', { class: 'c-nome' }, x.nome), h('td', { class: 'c-setor' }, x.setor),
      h('td', { class: 'c-ref' }, NOMES_MES[x.mes - 1] + '/' + x.ano), h('td', { class: 'c-obs' }, x.obs), h('td', { class: 'c-por' }, x.por || '')));
  });
}

/* ---------- folhas em pdf ---------- */
function anosDisponiveis() {
  var a = [], fim = new Date().getFullYear() + 1;
  for (var y = 2024; y <= fim; y++) a.push(y);
  return a;
}

function contagensPdf() {
  var a = S.srv.servidores;
  return { sem: a.filter(function (x) { return !x.oculto && !x.siape; }).length, exc: a.filter(function (x) { return x.oculto; }).length };
}

function atualizarRotulosPdf() {
  if (!S.srv) return;
  var c = contagensPdf();
  var b1 = document.querySelector('.fq-raiz .fq-seg button[data-f=sem]'), b2 = document.querySelector('.fq-raiz .fq-seg button[data-f=excluidos]');
  if (b1) b1.textContent = 'Sem SIAPE (' + c.sem + ')';
  if (b2) b2.textContent = 'Excluídos (' + c.exc + ')';
}

function selecionadosPdf() {
  return S.srv.servidores.filter(function (x) { return S.srvSel.has(x.nome) && x.siape && !x.oculto; });
}

function passo(n, titulo) {
  return h('div', { class: 'passo-cab' }, h('span', { class: 'passo-n', 'aria-hidden': 'true' }, n), h('h2', {}, titulo));
}

function vPdf(v) {
  if (!S.srv) {
    v.append(h('p', { class: 'vazio' }, 'Carregando servidores…'));
    if (!S.srvCarregando) {
      S.srvCarregando = true;
      api('apiServidores').then(function (r) { S.srv = r; })
        .catch(function (e) { toast(e.message, 'erro'); S.srv = { base: '', servidores: [] }; })
        .then(function () { S.srvCarregando = false; if (S.view === 'pdf') render(); });
    }
    return;
  }
  if (!S.pdfMeses) {
    var p = S.mes.split('-').map(Number);
    S.pdfAno = p[0]; S.pdfMeses = new Set([p[1]]);
  }

  var anoSel = h('select', { 'aria-label': 'Ano', onchange: function (e) { S.pdfAno = +e.target.value; atualizarResumoPdf(); } },
    anosDisponiveis().map(function (y) { return h('option', { value: y }, String(y)); }));
  anoSel.value = String(S.pdfAno);

  var chips = NOMES_MES.map(function (n, i) {
    return h('button', { type: 'button', class: 'mchip', 'data-m': i + 1,
      onclick: function () {
        var m = i + 1;
        if (S.pdfMeses.has(m)) S.pdfMeses.delete(m); else S.pdfMeses.add(m);
        marcarChips(); atualizarResumoPdf();
      } }, n.slice(0, 3));
  });

  var setores = [];
  S.srv.servidores.forEach(function (x) { x.setores.forEach(function (s) { if (setores.indexOf(s) < 0) setores.push(s); }); });
  setores.sort(function (a, b) { return a.localeCompare(b, 'pt-BR'); });
  var selSetor = h('select', { 'aria-label': 'Setor', onchange: function (e) { S.srvSetor = e.target.value; renderPdfTabela(); } },
    h('option', { value: '' }, 'Todos os setores'), setores.map(function (s) { return h('option', { value: s }, s); }));
  selSetor.value = S.srvSetor;
  var busca = h('input', { type: 'search', placeholder: 'Buscar servidor', 'aria-label': 'Buscar servidor', value: S.srvBusca,
    oninput: function (e) { S.srvBusca = e.target.value; renderPdfTabela(); } });

  var c = contagensPdf();
  var seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Filtro de servidores' },
    [['todos', 'Todos'], ['sem', 'Sem SIAPE (' + c.sem + ')'], ['excluidos', 'Excluídos (' + c.exc + ')']].map(function (o) {
      return h('button', { type: 'button', 'data-f': o[0], onclick: function () { S.srvFiltro = o[0]; renderPdfTabela(); } }, o[1]);
    }));

  var todos = h('input', { type: 'checkbox', id: 'fq-todos-pdf', 'aria-label': 'Selecionar todos os servidores listados com SIAPE',
    onchange: function () {
      servidoresVisiveisPdf().filter(function (x) { return x.siape && !x.oculto; }).forEach(function (x) {
        if (todos.checked) S.srvSel.add(x.nome); else S.srvSel.delete(x.nome);
      });
      renderPdfTabela();
    } });

  v.append(
    h('p', { class: 'sub', style: 'margin:0' }, 'O sistema monta um link do SIPPAG para cada folha, e o seu navegador baixa o PDF.'),
    h('section', { class: 'passo' },
      passo('1', 'Escolha os meses'),
      h('div', { class: 'linha-meses' },
        h('label', { class: 'campo' }, 'Ano', anoSel),
        h('button', { class: 'btn ghost pq', onclick: function () { for (var i = 1; i <= 12; i++) S.pdfMeses.add(i); marcarChips(); atualizarResumoPdf(); } }, 'Todos'),
        h('button', { class: 'btn ghost pq', onclick: function () { S.pdfMeses.clear(); marcarChips(); atualizarResumoPdf(); } }, 'Nenhum')),
      h('div', { class: 'mchips', role: 'group', 'aria-label': 'Meses' }, chips)),
    h('section', { class: 'passo' },
      passo('2', 'Escolha os servidores'),
      h('div', { class: 'filtros' }, selSetor, busca, seg),
      h('table', { class: 'tab t-pdf' },
        h('thead', {}, h('tr', {}, h('th', { class: 'c-sel' }, todos), h('th', {}, 'Servidor'), h('th', {}, 'Setor'), h('th', {}, 'SIAPE'), h('th', { class: 'c-acao' }, ''))),
        h('tbody', { id: 'fq-tb-pdf' }))),
    h('div', { id: 'fq-acao', hidden: true }));
  marcarChips();
  renderPdfTabela();
}

function marcarChips() {
  document.querySelectorAll('.fq-mchip').forEach(function (b) { b.setAttribute('aria-pressed', String(S.pdfMeses.has(+b.dataset.m))); });
}

function servidoresVisiveisPdf() {
  var q = norm(S.srvBusca);
  return S.srv.servidores.filter(function (x) {
    if (S.srvSetor && x.setores.indexOf(S.srvSetor) < 0) return false;
    if (S.srvFiltro === 'excluidos') { if (!x.oculto) return false; } else if (x.oculto) return false;
    if (S.srvFiltro === 'sem' && x.siape) return false;
    return !q || norm(x.nome).indexOf(q) >= 0;
  });
}

function renderPdfTabela() {
  var tb = $('#fq-tb-pdf'); if (!tb) return;
  var lista = servidoresVisiveisPdf();
  tb.replaceChildren();
  if (!lista.length) tb.append(h('tr', {}, h('td', { colSpan: 5, class: 'vazio-td' }, S.srvFiltro === 'excluidos' ? 'Nenhum servidor excluído.' : 'Nenhum servidor com esses filtros.')));
  lista.forEach(function (x) { tb.append(linhaPdf(x)); });
  document.querySelectorAll('.fq-raiz .fq-seg button[data-f]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.f === S.srvFiltro)); });
  sincronizarTodosPdf();
  atualizarResumoPdf();
}

function sincronizarTodosPdf() {
  var t = $('#fq-todos-pdf'); if (!t) return;
  var com = servidoresVisiveisPdf().filter(function (x) { return x.siape && !x.oculto; });
  t.disabled = !com.length;
  t.checked = com.length > 0 && com.every(function (x) { return S.srvSel.has(x.nome); });
}

function linhaPdf(x) {
  return h('tr', {},
    h('td', { class: 'c-sel' }, h('input', { type: 'checkbox', checked: S.srvSel.has(x.nome) && !!x.siape, disabled: !x.siape || x.oculto,
      title: x.oculto ? 'Servidor excluído da lista' : (x.siape ? '' : 'Informe o SIAPE para selecionar'), 'aria-label': 'Selecionar ' + x.nome,
      onchange: function (e) {
        if (e.target.checked) S.srvSel.add(x.nome); else S.srvSel.delete(x.nome);
        sincronizarTodosPdf(); atualizarResumoPdf();
      } })),
    h('td', { class: 'c-nome' }, x.nome, h('span', { class: 'mini' }, x.setores.join(', '))),
    h('td', { class: 'c-setor' }, x.setores.join(', ')),
    celulaSiape(x),
    h('td', { class: 'c-acao' }, x.oculto
      ? h('button', { class: 'link calmo', 'aria-label': 'Restaurar ' + x.nome, onclick: function () { alterarExclusao(x, false); } }, 'Restaurar')
      : h('button', { class: 'link calmo', 'aria-label': 'Excluir ' + x.nome + ' da lista', onclick: function () { confirmarExclusao(x); } }, 'Excluir')));
}

function confirmarExclusao(x) {
  modal({
    titulo: 'Excluir da lista de PDFs?',
    corpo: [
      h('p', {}, x.nome + ' deixa de aparecer em Folhas em PDF.'),
      h('p', {}, 'A planilha de controle, o painel e as entregas não mudam. Você pode restaurar depois em Excluídos.')
    ],
    ok: 'Excluir da lista', perigo: true,
    onOk: function () { return alterarExclusao(x, true); }
  });
}

function alterarExclusao(x, excluir) {
  return api('apiExcluirServidorPdf', x.nome, excluir).then(function () {
    x.oculto = excluir;
    if (excluir) S.srvSel.delete(x.nome);
    toast(excluir ? 'Servidor excluído da lista.' : 'Servidor restaurado.');
    renderPdfTabela();
  });
}

function celulaSiape(x) {
  var td = h('td', { class: 'c-siape' });
  function mostrar() {
    td.replaceChildren(h('span', {}, x.siape), ' ', h('button', { class: 'link calmo', 'aria-label': 'Editar SIAPE de ' + x.nome, onclick: function () { editar(true); } }, 'Editar'));
  }
  function editar(foco) {
    td.replaceChildren();
    var inp = h('input', { type: 'text', inputMode: 'numeric', maxLength: 10, placeholder: 'SIAPE', 'aria-label': 'SIAPE de ' + x.nome,
      value: x.siape || '', onkeydown: function (e) { if (e.key === 'Enter') salvar(); } });
    var btn = h('button', { class: 'btn pq', onclick: salvar }, 'Salvar');
    td.append(h('div', { class: 'siape-in' }, inp, btn));
    if (x.sugestao && !x.siape) {
      td.append(h('div', { class: 'sug' },
        'Parece ser ' + x.sugestao.nome + ' (' + x.sugestao.siape + ') ',
        h('button', { class: 'link', onclick: function () { inp.value = x.sugestao.siape; salvar(); } }, 'Confirmar')));
    }
    if (foco) inp.focus();
    function salvar() {
      var val = inp.value.trim();
      if (!/^\d{5,10}$/.test(val)) { toast('SIAPE inválido: use só números (5 a 10 dígitos).', 'erro'); return; }
      btn.disabled = true;
      api('apiSalvarSiape', x.nome, val).then(function () {
        x.siape = val; toast('SIAPE salvo.');
        var tr = td.parentNode; if (tr) tr.replaceWith(linhaPdf(x));
        sincronizarTodosPdf(); atualizarResumoPdf();
      }).catch(function (e) { toast(e.message, 'erro'); btn.disabled = false; });
    }
  }
  if (x.siape) mostrar(); else editar(false);
  return td;
}

function atualizarResumoPdf() {
  atualizarRotulosPdf();
  var el = $('#fq-acao'); if (!el) return;
  el.replaceChildren();
  var ns = selecionadosPdf().length, nm = S.pdfMeses.size, total = ns * nm;
  el.hidden = ns === 0;
  if (!ns) return;
  var itens = [
    h('strong', {}, pluralizar(ns, 'servidor', 'servidores') + ' × ' + pluralizar(nm, 'mês', 'meses') + ' = ' + pluralizar(total, 'folha', 'folhas')),
    nm === 0 ? h('span', { class: 'nota' }, 'Marque ao menos um mês.') : null,
    total > 200 ? h('span', { class: 'nota', style: 'color:var(--danger)' }, 'Máximo de 200 folhas por vez.') : null,
    h('button', { class: 'btn ghost', style: 'margin-left:auto', onclick: function () { S.srvSel.clear(); renderPdfTabela(); } }, 'Limpar'),
    h('button', { class: 'btn pri', disabled: !nm || total > 200, onclick: gerarLinks }, 'Gerar PDFs')
  ].filter(Boolean);
  el.append.apply(el, itens);
}

function gerarLinks() {
  var meses = Array.from(S.pdfMeses).sort(function (a, b) { return a - b; });
  var itens = [];
  selecionadosPdf().forEach(function (x) {
    meses.forEach(function (m) {
      itens.push({ nome: x.nome, rot: NOMES_MES[m - 1] + '/' + S.pdfAno,
        url: S.srv.base + '?mes=' + p2(m) + '&ano=' + S.pdfAno + '&matricula=' + encodeURIComponent(x.siape) });
    });
  });
  var pouco = itens.length <= 12;
  modal({
    titulo: itens.length === 1 ? '1 folha pronta para baixar' : itens.length + ' folhas prontas para baixar',
    corpo: [
      h('p', { class: 'nota' }, 'Os PDFs são gerados pelo SIPPAG e baixados pelo seu navegador. Se o SIPPAG pedir login, entre com a sua conta e abra o link de novo.'),
      pouco ? h('p', { class: 'nota' }, 'Se o navegador bloquear as janelas de "Abrir todas", permita pop-ups para este site ou use o link de cada linha.')
            : h('p', { class: 'nota' }, 'São muitas folhas para abrir de uma vez. Use o link de cada linha.'),
      h('ul', { class: 'lista-links' }, itens.map(function (it) {
        return h('li', {}, h('span', {}, it.nome + ', ' + it.rot),
          h('a', { href: it.url, target: '_blank', rel: 'noopener noreferrer' }, 'Abrir'));
      }))
    ],
    ok: pouco ? 'Abrir todas' : null, manter: true, cancelar: 'Fechar',
    onOk: function () { itens.forEach(function (it) { window.open(it.url, '_blank', 'noopener'); }); return Promise.resolve(); }
  });
}

/* ---------- janela de confirmação ---------- */
function modal(o) {
  var root = $('#fq-modal-root'), anterior = document.activeElement;
  function fechar() {
    root.replaceChildren();
    document.removeEventListener('keydown', esc);
    if (anterior && anterior.focus) anterior.focus();
  }
  function esc(e) { if (e.key === 'Escape') fechar(); }
  var btnOk = o.ok ? h('button', { class: 'btn ' + (o.perigo ? 'danger' : 'pri'),
    onclick: function () {
      btnOk.disabled = true;
      Promise.resolve(o.onOk()).then(function () { if (o.manter) btnOk.disabled = false; else fechar(); },
        function (e) { toast(e.message, 'erro'); btnOk.disabled = false; });
    } }, o.ok) : null;
  var btnFechar = h('button', { class: 'btn', onclick: fechar }, o.cancelar || 'Cancelar');
  var dlg = h('div', { class: 'dialogo', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'fq-m-t' },
    h('h2', { id: 'fq-m-t' }, o.titulo),
    h('div', { class: 'm-corpo' }, o.corpo),
    h('div', { class: 'm-acoes' }, btnFechar, btnOk));
  root.replaceChildren(h('div', { class: 'veu', onclick: function (e) { if (e.target === e.currentTarget) fechar(); } }, dlg));
  document.addEventListener('keydown', esc);
  (btnOk || btnFechar).focus();
}


/* ---------- integração com o sistema ---------- */
function atualizarBadge() {
  var a = document.querySelector('#menu a[data-tela=entregas]'); if (!a) return;
  var b = a.querySelector('.fq-menu-badge');
  if (!b) { b = h('span', { class: 'menu-badge' }); a.append(b); }
  var p = (S.dados && !S.erro) ? totais().p : 0;
  b.textContent = p; b.hidden = !p; b.setAttribute('aria-label', p + ' pendentes');
}

function camadas() {
  if (!document.getElementById('fq-camadas')) {
    document.body.append(h('div', { class: 'raiz', id: 'fq-camadas' },
      h('div', { id: 'fq-modal-root' }), h('div', { id: 'fq-toasts', role: 'status', 'aria-live': 'polite' })));
  }
}

var SVG_ANT = '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>';
var SVG_PROX = '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>';
var SVG_ATUAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>';
var ICM = {
  painel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>',
  entregas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M3.5 6l1.2 1.2L6.8 5M3.5 12l1.2 1.2L6.8 11M3.5 18l1.2 1.2L6.8 17"/></svg>',
  pdf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 13h6M9 17h6"/></svg>',
  historico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  modulo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>'
};

function tela(id) { return '<section class="tela" id="tela-' + id + '"><div class="fq-raiz" id="fq-v-' + id + '" aria-live="polite"></div></section>'; }
function aoMostrar(view) { return function () { S.view = view; render(); }; }

registrarModulo({
  id: 'frequencia',
  nome: 'Folhas de Frequência',
  descricao: 'Controle de entrega das folhas por setor e geração dos PDFs no SIPPAG',
  icone: ICM.modulo,
  html: tela('painel') + tela('entregas') + tela('pdf') + tela('historico'),
  topo: '<div class="fq-raiz fq-topo">' +
    '<span class="fq-atual" id="fq-atualizado"></span>' +
    '<div class="fq-mes" id="fq-seletor-mes" role="group" aria-label="Mês de referência">' +
      '<button type="button" id="fq-mes-ant" aria-label="Mês anterior">' + SVG_ANT + '</button>' +
      '<span id="fq-mes-label"></span>' +
      '<button type="button" id="fq-mes-prox" aria-label="Próximo mês">' + SVG_PROX + '</button></div>' +
    '<button type="button" class="btn btn-sec" id="fq-btn-atualizar" title="Ler a planilha novamente">' + SVG_ATUAL + '<span class="fq-rot-atual">Atualizar</span></button></div>',
  menu: [
    { grupo: 'Folhas de frequência' },
    { tela: 'painel', rotulo: 'Painel', icone: ICM.painel },
    { tela: 'entregas', rotulo: 'Entregas', icone: ICM.entregas },
    { tela: 'pdf', rotulo: 'Folhas em PDF', icone: ICM.pdf },
    { tela: 'historico', rotulo: 'Histórico', icone: ICM.historico }
  ],
  telas: {
    painel: { titulo: 'Painel', sub: 'Entrega das folhas de frequência por setor', render: aoMostrar('painel') },
    entregas: { titulo: 'Entregas', sub: 'Marque as folhas recebidas no mês', render: aoMostrar('entregas') },
    pdf: { titulo: 'Folhas em PDF', sub: 'Links do SIPPAG para baixar as folhas', render: aoMostrar('pdf') },
    historico: { titulo: 'Histórico', sub: 'Últimas 150 entregas registradas', render: aoMostrar('historico') }
  },
  inicial: 'painel',
  abrir: function () {
    camadas();
    $('#fq-mes-ant').addEventListener('click', function () { mudarMes(-1); });
    $('#fq-mes-prox').addEventListener('click', function () { mudarMes(1); });
    $('#fq-btn-atualizar').addEventListener('click', recarregar);
    S.view = 'painel'; S.hist = null; S.srv = null;
    carregar();          // carrega em segundo plano; a tela mostra o esqueleto enquanto isso
  }
});
})();
