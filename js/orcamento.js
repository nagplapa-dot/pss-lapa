/* =====================================================================
   MÓDULO ORÇAMENTO  (id: "orcamento")
   Exercícios, dotações, contratos e empenhos, despesas, caixa da
   receita própria e materiais de contratos. Funções com prefixo "o".
   ===================================================================== */

const O = { ano: '', exercicios: [], dotacoes: [], contratos: [], despesas: [], caixa: [], materiais: [] };

const O_TIPOS_DOT = ['Custeio', 'Capital', 'Assistência estudantil', 'Alimentação escolar (PNAE)', 'Receita própria', 'Outro'];
const O_CATEGORIAS = ['Outros — variáveis', 'Diárias e passagens', 'Bolsas de pesquisa e extensão', 'Monitoria', 'Eventos',
  'Repactuações e aditivos', 'Material de consumo', 'Equipamentos e material permanente', 'Alimentação', 'Auxílios estudantis', 'Suprimento de fundos'];
const O_SIT_DESP = ['Previsto', 'Empenhado', 'Liquidado', 'Pago'];
const O_SIT_CTR = ['Ativo', 'Último ano de vigência', 'Encerrado'];

/* Esquema dos formulários (espelha ORC_ENT do Orcamento.gs).
   t: txt | num | moeda | data | mes | sel | area | dot (dotação) | ctr (contrato) | lista (texto com sugestões) */
const OE = {
  exercicios: { rotulo: 'exercício', campos: [
    { k:'ano', r:'Ano', t:'num', obr:1, ph:'2027' },
    { k:'orcamentoTotal', r:'Orçamento total do campus (R$)', t:'moeda' },
    { k:'obs', r:'Observação', t:'area', largo:1 }
  ]},
  dotacoes: { rotulo: 'dotação', campos: [
    { k:'nome', r:'Nome da dotação', obr:1, largo:1, ph:'Ex.: Funcionamento — custeio' },
    { k:'tipo', r:'Tipo', t:'sel', ops:O_TIPOS_DOT },
    { k:'ptres', r:'PTRES', ph:'231548' }, { k:'fonte', r:'Fonte', ph:'1000000000' },
    { k:'nd', r:'Natureza de despesa (ND)', ph:'339000' }, { k:'ug', r:'UG', ph:'151889' },
    { k:'pi', r:'PI', largo:1, ph:'L20RLP01FIJ' },
    { k:'total', r:'Orçamento total (R$)', t:'moeda' },
    { k:'liberado', r:'Orçamento disponibilizado (R$)', t:'moeda', ajuda:'Valor já liberado. Use o botão ao lado para calcular por parcelas de 1/12.' },
    { k:'obs', r:'Observação', t:'area', largo:1 }
  ]},
  contratos: { rotulo: 'contrato', campos: [
    { k:'empresa', r:'Empresa', obr:1 }, { k:'objeto', r:'Objeto', ph:'Ex.: Limpeza e recepção' },
    { k:'numero', r:'Nº do contrato', ph:'14/2025' }, { k:'dotacao', r:'Dotação', t:'dot' },
    { k:'inicio', r:'Início da vigência', t:'data' }, { k:'fim', r:'Fim da vigência', t:'data' },
    { k:'valorAnterior', r:'Valor mensal do ano anterior (R$)', t:'moeda' }, { k:'valorMensal', r:'Valor mensal (R$)', t:'moeda' },
    { k:'tipoValor', r:'Tipo de valor', t:'sel', ops:['Fixo','Estimado','Variável'] }, { k:'meses', r:'Meses previstos no ano', t:'num' },
    { k:'empenhos', r:'Notas de empenho', largo:1, ph:'2026NE000038; 2026NE000039' },
    { k:'empenhado', r:'Valor empenhado (R$)', t:'moeda' }, { k:'empenhadoAte', r:'Empenhado até (mês/ano)', t:'mes' },
    { k:'verbaMaterial', r:'Verba mensal de material (R$)', t:'moeda', ajuda:'Opcional: contratos que fornecem material (tela Materiais).' },
    { k:'situacao', r:'Situação', t:'sel', ops:O_SIT_CTR },
    { k:'obs', r:'Observação', t:'area', largo:1 }
  ]},
  despesas: { rotulo: 'despesa', campos: [
    { k:'dotacao', r:'Dotação', t:'dot', obr:1 }, { k:'categoria', r:'Categoria', t:'lista', ops:O_CATEGORIAS },
    { k:'descricao', r:'Descrição', obr:1, largo:1, ph:'Ex.: Formatura de Agronomia' },
    { k:'empenho', r:'Nota de empenho', ph:'2026NE000205' }, { k:'situacao', r:'Situação', t:'sel', ops:O_SIT_DESP },
    { k:'valorUnit', r:'Valor unitário (R$)', t:'moeda' }, { k:'qtd', r:'Quantidade', t:'num', ph:'1' },
    { k:'obs', r:'Observação', t:'area', largo:1 }
  ]},
  caixa: { rotulo: 'lançamento', campos: [
    { k:'data', r:'Data', t:'data', obr:1 }, { k:'tipo', r:'Tipo', t:'sel', ops:['Entrada','Saída'], obr:1 },
    { k:'valor', r:'Valor (R$)', t:'moeda', obr:1 }, { k:'responsavel', r:'Responsável', ph:'Ex.: Guarita' },
    { k:'descricao', r:'Descrição', obr:1, largo:1, ph:'Ex.: Venda de banana e manga' },
    { k:'encaminhamento', r:'Encaminhamento', largo:1 }
  ]},
  materiais: { rotulo: 'material', campos: [
    { k:'contrato', r:'Contrato', t:'ctr', obr:1 }, { k:'competencia', r:'Mês de competência', t:'mes', obr:1 },
    { k:'material', r:'Material', obr:1, largo:1 }, { k:'unidade', r:'Unidade', ph:'Frasco 5 L' },
    { k:'qtd', r:'Quantidade', t:'num' }, { k:'valorUnit', r:'Valor unitário (R$)', t:'moeda' }
  ]}
};

/* ======================= DADOS E CÁLCULOS ======================= */
const oDoAno = lista => lista.filter(x => String(x.ano) === String(O.ano));
const oNum = v => Number(v) || 0;
const oDot = id => O.dotacoes.find(d => d.id === id);
const oCtr = id => O.contratos.find(c => c.id === id);
const oPrevCtr = c => oNum(c.valorMensal) * oNum(c.meses);
const oTotDesp = d => oNum(d.valorUnit) * (d.qtd === '' || d.qtd === null ? 1 : oNum(d.qtd));
function oExecDot(d){
  const ctr = oDoAno(O.contratos).filter(c => c.dotacao === d.id && c.situacao !== 'Encerrado').reduce((s,c) => s + oPrevCtr(c), 0);
  const desp = oDoAno(O.despesas).filter(x => x.dotacao === d.id).reduce((s,x) => s + oTotDesp(x), 0);
  const comp = ctr + desp;
  return { ctr, desp, comp, saldoLib: oNum(d.liberado) - comp, saldoTot: oNum(d.total) - comp, pct: oNum(d.total) ? comp / oNum(d.total) * 100 : 0 };
}
function oDias(iso){ if (!iso) return null; const d = new Date(iso + 'T12:00:00'), h = new Date(); h.setHours(12,0,0,0); return Math.round((d - h) / 86400000); }
// "Empenhado até": guardado como AAAA-MM, exibido como MM/AAAA (aceita datas antigas AAAA-MM-DD)
function oAteMes(v){ const m = String(v||'').match(/^(\d{4})-(\d{2})/); return m ? m[1] + '-' + m[2] : ''; }
function oMesBR(v){ const m = oAteMes(v); return m ? m.slice(5) + '/' + m.slice(0,4) : ''; }
const O_MES_OK = (() => { const i = document.createElement('input'); i.setAttribute('type', 'month'); return i.type === 'month'; })();
function oDiasAte(v){ const m = oAteMes(v); if (!m) return null; const u = new Date(+m.slice(0,4), +m.slice(5), 0); return oDias(m + '-' + String(u.getDate()).padStart(2,'0')); }
function oBarra(pct){ const p = Math.max(0, Math.min(100, pct)); return `<div class="prog" title="${fmtN(pct)}%"><div class="${pct>100?'estourou':pct>85?'alto':''}" style="width:${p}%"></div></div>`; }
function oSaldo(v){ return `<span class="${v<0?'valor-neg':'valor-pos'}">${fmtR(v)}</span>`; }
const oMesNome = ym => { const m = String(ym||'').match(/^(\d{4})-(\d{2})$/); if (!m) return ym || ''; return ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'][+m[2]-1] + '/' + m[1]; };

/* ======================= ABERTURA ======================= */
function oAbrir(){
  return rpc('orcDados').then(d => {
    oAplicar(d);
    const anos = O.exercicios.map(e => String(e.ano));
    const salvo = lerGuardado('orc_ano'), atual = String(new Date().getFullYear());
    O.ano = anos.indexOf(salvo) >= 0 ? salvo : (anos.indexOf(atual) >= 0 ? atual : (anos.sort().slice(-1)[0] || ''));
    oPreencherAnos();
    definirPlanilha(d.urlPlanilha);
    if (!O.exercicios.length) { ir('exercicios'); toast('Cadastre o primeiro exercício (ano) para começar.'); }
  });
}
function oAplicar(d){ ['exercicios','dotacoes','contratos','despesas','caixa','materiais'].forEach(k => { O[k] = d[k] || []; }); }
function oPreencherAnos(){
  const sel = $('o-ano'); if (!sel) return;
  const anos = O.exercicios.map(e => String(e.ano)).sort().reverse();
  sel.innerHTML = anos.length ? anos.map(a => `<option>${a}</option>`).join('') : '<option value="">Cadastre um exercício</option>';
  sel.value = O.ano;
}
function oTrocarAno(v){ O.ano = v; guardar('orc_ano', v); if ($('o-ano')) $('o-ano').value = v; ir(telaAtiva()); }
function oRecarregar(){
  carregando(true);
  rpc('orcDados').then(d => { oAplicar(d); oPreencherAnos(); carregando(false); ir(telaAtiva()); toast('Dados atualizados'); }).catch(erro);
}
function oSemAno(){ return O.ano ? '' : '<div class="card"><div class="vazio">Cadastre um exercício em <b>Exercícios</b> para começar.</div></div>'; }

/* ======================= PAINEL ======================= */
function oPainel(){
  if (!O.ano) { $('o-painel').innerHTML = oSemAno(); return; }
  const ex = O.exercicios.find(e => String(e.ano) === O.ano) || {};
  const dots = oDoAno(O.dotacoes);
  const tot = dots.reduce((s,d) => s + oNum(d.total), 0), lib = dots.reduce((s,d) => s + oNum(d.liberado), 0);
  const exs = dots.map(d => ({ d, e: oExecDot(d) }));
  const comp = exs.reduce((s,x) => s + x.e.comp, 0);
  const ctrs = oDoAno(O.contratos).filter(c => c.situacao !== 'Encerrado');
  const mensal = ctrs.reduce((s,c) => s + oNum(c.valorMensal), 0);
  const cx = oDoAno(O.caixa), ent = cx.filter(x => x.tipo === 'Entrada').reduce((s,x) => s + oNum(x.valor), 0), sai = cx.filter(x => x.tipo === 'Saída').reduce((s,x) => s + oNum(x.valor), 0);

  const alertas = [];
  ctrs.forEach(c => {
    const df = oDias(c.fim), de = oDiasAte(c.empenhadoAte);
    if (df !== null && df < 0) alertas.push(['b-elim', `<b>${esc(c.empresa)}</b>: vigência encerrada em ${fmtData(c.fim)}.`]);
    else if (df !== null && df <= 90) alertas.push(['b-pend', `<b>${esc(c.empresa)}</b>: vigência termina em ${fmtData(c.fim)} (${df} dias).`]);
    else if (c.situacao === 'Último ano de vigência') alertas.push(['b-pend', `<b>${esc(c.empresa)}</b>: último ano de vigência — planeje a nova contratação.`]);
    if (de !== null && de <= 30) alertas.push([de < 0 ? 'b-elim' : 'b-pend', `<b>${esc(c.empresa)}</b>: empenho cobre só até ${oMesBR(c.empenhadoAte)}${de < 0 ? ' (já passou)' : ` (${de} dias)`}.`]);
    if (!c.dotacao) alertas.push(['b-cinza', `<b>${esc(c.empresa)}</b>: contrato sem dotação vinculada.`]);
  });
  exs.filter(x => x.e.saldoLib < 0).forEach(x => alertas.push(['b-elim', `Dotação <b>${esc(x.d.nome)}</b>: comprometido acima do disponibilizado (${fmtR(x.e.saldoLib)}).`]));

  $('o-painel').innerHTML = `
    <div class="grid-kpi">
      <div class="card kpi"><div class="kpi-ic ic-azul">${O_IC.carteira}</div><div><b>${fmtR(ex.orcamentoTotal || tot)}</b><span>Orçamento do exercício ${esc(O.ano)}</span></div></div>
      <div class="card kpi"><div class="kpi-ic ic-verde">${O_IC.entrada}</div><div><b>${fmtR(lib)}</b><span>Disponibilizado (${tot ? fmtN(lib/tot*100) : '0,00'}% das dotações)</span></div></div>
      <div class="card kpi"><div class="kpi-ic ic-ambar">${O_IC.contrato}</div><div><b>${fmtR(comp)}</b><span>Comprometido (contratos + despesas)</span></div></div>
      <div class="card kpi"><div class="kpi-ic ${lib-comp<0?'ic-ambar':'ic-cinza'}">${O_IC.saldo}</div><div><b class="${lib-comp<0?'valor-neg':''}">${fmtR(lib - comp)}</b><span>Saldo sobre o disponibilizado</span></div></div>
    </div>
    <div class="grid-2">
      <div class="card">
        <div class="card-cab"><h3>Execução por dotação</h3><button class="btn btn-sec" onclick="ir('dotacoes')">Ver dotações</button></div>
        <div class="tab-wrap"><table class="tab"><thead><tr><th>Dotação</th><th class="num-dir">Total</th><th class="num-dir">Comprometido</th><th class="num-dir">Saldo disp.</th><th>Execução</th></tr></thead>
        <tbody>${exs.length ? exs.map(x => `<tr><td class="nome-cel"><b>${esc(x.d.nome)}</b><small>${esc(x.d.tipo||'')}${x.d.nd?' · ND '+esc(x.d.nd):''}</small></td>
          <td class="num-dir">${fmtR(x.d.total)}</td><td class="num-dir">${fmtR(x.e.comp)}</td><td class="num-dir">${oSaldo(x.e.saldoLib)}</td>
          <td>${oBarra(x.e.pct)}<small style="color:var(--muted)">${fmtN(x.e.pct)}%</small></td></tr>`).join('')
          : '<tr><td colspan="5" class="vazio">Nenhuma dotação cadastrada neste exercício.</td></tr>'}</tbody></table></div>
      </div>
      <div>
        <div class="card" style="margin-bottom:20px"><div class="card-cab"><h3>Contratos e receita própria</h3></div><div class="card-corpo">
          <dl class="det">
            <dt>Contratos ativos</dt><dd>${ctrs.length}</dd>
            <dt>Custo mensal dos contratos</dt><dd><b>${fmtR(mensal)}</b></dd>
            <dt>Projeção anual (mensal × meses)</dt><dd>${fmtR(ctrs.reduce((s,c) => s + oPrevCtr(c), 0))}</dd>
            <dt>Empenhado nos contratos</dt><dd>${fmtR(ctrs.reduce((s,c) => s + oNum(c.empenhado), 0))}</dd>
            <dt>Caixa da receita própria</dt><dd>${oSaldo(ent - sai)} <small style="color:var(--muted)">(entradas ${fmtR(ent)} · saídas ${fmtR(sai)})</small></dd>
          </dl></div></div>
        <div class="card"><div class="card-cab"><h3>Alertas</h3></div><div class="card-corpo">
          ${alertas.length ? `<ul class="alerta-lista">${alertas.map(a => `<li><span class="badge ${a[0]}">!</span><span>${a[1]}</span></li>`).join('')}</ul>` : '<p class="ajuda" style="margin:0">Nenhum alerta para este exercício.</p>'}
        </div></div>
      </div>
    </div>`;
}

/* ======================= DOTAÇÕES ======================= */
function oDotacoes(){
  if (!O.ano) { $('o-tb-dot').innerHTML = `<tr><td colspan="7">${oSemAno()}</td></tr>`; return; }
  const L = oDoAno(O.dotacoes).sort((a,b) => norm(a.nome).localeCompare(norm(b.nome)));
  let T = {tot:0, lib:0, comp:0};
  $('o-tb-dot').innerHTML = L.length ? L.map(d => {
    const e = oExecDot(d); T.tot += oNum(d.total); T.lib += oNum(d.liberado); T.comp += e.comp;
    const cls = [d.ptres && 'PTRES '+d.ptres, d.fonte && 'Fonte '+d.fonte, d.nd && 'ND '+d.nd, d.ug && 'UG '+d.ug, d.pi && 'PI '+d.pi].filter(Boolean).join(' · ');
    return `<tr><td class="nome-cel"><b>${esc(d.nome)}</b><small>${esc(d.tipo||'')}</small></td>
      <td><small>${esc(cls)||'—'}</small></td>
      <td class="num-dir">${fmtR(d.total)}</td><td class="num-dir">${fmtR(d.liberado)}</td>
      <td class="num-dir">${fmtR(e.comp)}<br><small style="color:var(--muted)">contratos ${fmtR(e.ctr)} · despesas ${fmtR(e.desp)}</small></td>
      <td class="num-dir">${oSaldo(e.saldoLib)}<br><small style="color:var(--muted)">do total: ${fmtR(e.saldoTot)}</small></td>
      <td><div class="acoes"><button class="ib" title="Editar" onclick="oForm('dotacoes','${d.id}')">${IC.edit}</button><button class="ib perigo" title="Excluir" onclick="oExcluir('dotacoes','${d.id}')">${IC.lixo}</button></div></td></tr>`;
  }).join('') : '<tr><td colspan="7" class="vazio">Nenhuma dotação neste exercício. Clique em “+ Nova dotação”.</td></tr>';
  $('o-tf-dot').innerHTML = L.length ? `<tr><td colspan="2">Total</td><td class="num-dir">${fmtR(T.tot)}</td><td class="num-dir">${fmtR(T.lib)}</td><td class="num-dir">${fmtR(T.comp)}</td><td class="num-dir">${oSaldo(T.lib - T.comp)}</td><td></td></tr>` : '';
}

/* ======================= CONTRATOS ======================= */
function oContratos(){
  oOpcoesDot('o-c-dot', true);
  if (!O.ano) { $('o-tb-ctr').innerHTML = `<tr><td colspan="8">${oSemAno()}</td></tr>`; $('o-tf-ctr').innerHTML=''; return; }
  const q = norm($('o-c-q').value), dt = $('o-c-dot').value, st = $('o-c-sit').value;
  const L = oDoAno(O.contratos).filter(c => (!q || norm([c.empresa,c.objeto,c.numero,c.empenhos].join(' ')).includes(q)) &&
    (!dt || (dt === '-' ? !c.dotacao : c.dotacao === dt)) && (!st || (c.situacao || 'Ativo') === st))
    .sort((a,b) => norm(a.empresa).localeCompare(norm(b.empresa)));
  let T = {mensal:0, prev:0, emp:0};
  $('o-tb-ctr').innerHTML = L.length ? L.map(c => {
    const prev = oPrevCtr(c), saldo = prev - oNum(c.empenhado), d = oDot(c.dotacao), df = oDias(c.fim), de = oDiasAte(c.empenhadoAte);
    if (c.situacao !== 'Encerrado') { T.mensal += oNum(c.valorMensal); T.prev += prev; T.emp += oNum(c.empenhado); }
    const varia = oNum(c.valorAnterior) && oNum(c.valorMensal) ? (oNum(c.valorMensal)/oNum(c.valorAnterior) - 1) * 100 : null;
    return `<tr${c.situacao==='Encerrado'?' style="opacity:.6"':''}>
      <td class="nome-cel"><b>${esc(c.empresa)}</b><small>${esc(c.objeto||'')}${d ? ' · '+esc(d.nome) : ' · <span style="color:var(--ambar)">sem dotação</span>'}</small></td>
      <td><small>${c.numero ? 'Nº '+esc(c.numero)+'<br>' : ''}${c.fim ? `até ${fmtData(c.fim)}${df!==null&&df<=90?` <span class="badge ${df<0?'b-elim':'b-pend'}">${df<0?'vencido':df+' d'}</span>`:''}` : ''}</small>
        ${c.situacao && c.situacao!=='Ativo' ? `<br><span class="badge ${c.situacao==='Encerrado'?'b-cinza':'b-pend'}">${esc(c.situacao)}</span>`:''}</td>
      <td class="num-dir">${fmtR(c.valorMensal)}${varia!==null?`<br><small style="color:${varia>0?'var(--ambar)':'var(--muted)'}">${varia>0?'+':''}${fmtN(varia)}% sobre ${fmtR(c.valorAnterior)}</small>`:''}<br><small style="color:var(--muted)">${esc(c.tipoValor||'')}</small></td>
      <td class="num-dir">${c.meses===''?'—':esc(c.meses)}</td>
      <td class="num-dir">${fmtR(prev)}</td>
      <td class="num-dir">${fmtR(c.empenhado)}<br><small style="color:var(--muted)">${esc(c.empenhos||'')}</small></td>
      <td class="num-dir">${oSaldo(saldo)}${c.empenhadoAte?`<br><small style="color:${de!==null&&de<=30?'var(--vermelho)':'var(--muted)'}">empenhado até ${oMesBR(c.empenhadoAte)}</small>`:''}</td>
      <td><div class="acoes"><button class="ib" title="Editar" onclick="oForm('contratos','${c.id}')">${IC.edit}</button><button class="ib perigo" title="Excluir" onclick="oExcluir('contratos','${c.id}')">${IC.lixo}</button></div></td></tr>`;
  }).join('') : '<tr><td colspan="8" class="vazio">Nenhum contrato encontrado.</td></tr>';
  $('o-tf-ctr').innerHTML = L.length ? `<tr><td colspan="2">Total (sem encerrados)</td><td class="num-dir">${fmtR(T.mensal)}</td><td></td><td class="num-dir">${fmtR(T.prev)}</td><td class="num-dir">${fmtR(T.emp)}</td><td class="num-dir">${oSaldo(T.prev - T.emp)}</td><td></td></tr>` : '';
  $('o-c-cont').textContent = `${L.length} contrato(s)`;
}
function oLimparCtr(){ $('o-c-q').value=''; $('o-c-dot').value=''; $('o-c-sit').value=''; oContratos(); }

/* ======================= DESPESAS ======================= */
function oDespesas(){
  oOpcoesDot('o-d-dot', false);
  const cats = Array.from(new Set(O_CATEGORIAS.concat(oDoAno(O.despesas).map(d => d.categoria)).filter(Boolean)));
  const sc = $('o-d-cat'), vc = sc.value; sc.innerHTML = '<option value="">Todas</option>' + cats.map(c => `<option>${esc(c)}</option>`).join(''); sc.value = vc;
  if (!O.ano) { $('o-tb-desp').innerHTML = `<tr><td colspan="8">${oSemAno()}</td></tr>`; $('o-tf-desp').innerHTML=''; $('o-d-resumo').innerHTML=''; return; }
  const q = norm($('o-d-q').value), dt = $('o-d-dot').value, ct = $('o-d-cat').value, st = $('o-d-sit').value;
  const L = oDoAno(O.despesas).filter(d => (!q || norm([d.descricao,d.empenho,d.obs].join(' ')).includes(q)) &&
    (!dt || d.dotacao === dt) && (!ct || d.categoria === ct) && (!st || (d.situacao||'Previsto') === st))
    .sort((a,b) => norm(a.categoria).localeCompare(norm(b.categoria)) || norm(a.descricao).localeCompare(norm(b.descricao)));
  const total = L.reduce((s,d) => s + oTotDesp(d), 0);
  const porCat = {}; L.forEach(d => { const k = d.categoria || 'Sem categoria'; porCat[k] = (porCat[k]||0) + oTotDesp(d); });
  $('o-d-resumo').innerHTML = Object.keys(porCat).sort().map(k => `<span class="badge b-cinza" style="margin:2px">${esc(k)}: <b>${fmtR(porCat[k])}</b></span>`).join('');
  const corSit = s => s==='Pago'?'b-ok':s==='Liquidado'?'b-azul':s==='Empenhado'?'b-pend':'b-cinza';
  $('o-tb-desp').innerHTML = L.length ? L.map(d => { const dot = oDot(d.dotacao); return `<tr>
    <td><small>${esc(d.categoria||'—')}</small></td>
    <td class="nome-cel"><b>${esc(d.descricao)}</b><small>${dot ? esc(dot.nome) : ''}${d.obs ? ' · '+esc(d.obs) : ''}</small></td>
    <td><small>${esc(d.empenho||'—')}</small></td>
    <td class="num-dir">${fmtR(d.valorUnit)}</td><td class="num-dir">${d.qtd===''?'1':fmtN(d.qtd).replace(/,00$/,'')}</td>
    <td class="num-dir"><b>${fmtR(oTotDesp(d))}</b></td>
    <td><span class="badge ${corSit(d.situacao||'Previsto')}">${esc(d.situacao||'Previsto')}</span></td>
    <td><div class="acoes"><button class="ib" title="Editar" onclick="oForm('despesas','${d.id}')">${IC.edit}</button><button class="ib perigo" title="Excluir" onclick="oExcluir('despesas','${d.id}')">${IC.lixo}</button></div></td></tr>`; }).join('')
    : '<tr><td colspan="8" class="vazio">Nenhuma despesa encontrada.</td></tr>';
  $('o-tf-desp').innerHTML = L.length ? `<tr><td colspan="5">Total (${L.length} despesa(s))</td><td class="num-dir">${fmtR(total)}</td><td colspan="2"></td></tr>` : '';
}
function oLimparDesp(){ ['o-d-q','o-d-dot','o-d-cat','o-d-sit'].forEach(id => $(id).value=''); oDespesas(); }

/* ======================= CAIXA (RECEITA PRÓPRIA) ======================= */
function oCaixa(){
  if (!O.ano) { $('o-tb-cx').innerHTML = `<tr><td colspan="7">${oSemAno()}</td></tr>`; $('o-cx-kpi').innerHTML=''; return; }
  const todos = oDoAno(O.caixa).slice().sort((a,b) => String(a.data).localeCompare(String(b.data)));
  const meses = Array.from(new Set(todos.map(x => String(x.data).slice(0,7)))).filter(Boolean);
  const sm = $('o-cx-mes'), vm = sm.value; sm.innerHTML = '<option value="">Todos os meses</option>' + meses.map(m => `<option value="${m}">${oMesNome(m)}</option>`).join(''); sm.value = vm;
  const m = sm.value, tp = $('o-cx-tipo').value;
  let saldo = 0;
  const comSaldo = todos.map(x => { saldo += x.tipo === 'Entrada' ? oNum(x.valor) : -oNum(x.valor); return Object.assign({ _saldo: saldo }, x); });
  const L = comSaldo.filter(x => (!m || String(x.data).startsWith(m)) && (!tp || x.tipo === tp));
  const ent = L.filter(x => x.tipo==='Entrada').reduce((s,x) => s + oNum(x.valor), 0), sai = L.filter(x => x.tipo==='Saída').reduce((s,x) => s + oNum(x.valor), 0);
  $('o-cx-kpi').innerHTML = `
    <div class="card kpi"><div class="kpi-ic ic-verde">${O_IC.entrada}</div><div><b>${fmtR(ent)}</b><span>Entradas${m?' em '+oMesNome(m):''}</span></div></div>
    <div class="card kpi"><div class="kpi-ic ic-ambar">${O_IC.saida}</div><div><b>${fmtR(sai)}</b><span>Saídas${m?' em '+oMesNome(m):''}</span></div></div>
    <div class="card kpi"><div class="kpi-ic ic-azul">${O_IC.saldo}</div><div><b>${oSaldo(ent - sai)}</b><span>Resultado do período</span></div></div>
    <div class="card kpi"><div class="kpi-ic ic-cinza">${O_IC.carteira}</div><div><b>${oSaldo(saldo)}</b><span>Saldo acumulado em ${esc(O.ano)}</span></div></div>`;
  $('o-tb-cx').innerHTML = L.length ? L.map(x => `<tr>
    <td style="white-space:nowrap">${fmtData(x.data)}</td>
    <td class="nome-cel"><b>${esc(x.descricao)}</b>${x.encaminhamento?`<small>${esc(x.encaminhamento)}</small>`:''}</td>
    <td>${esc(x.responsavel||'—')}</td>
    <td class="num-dir">${x.tipo==='Entrada' ? `<span class="valor-pos">${fmtR(x.valor)}</span>` : ''}</td>
    <td class="num-dir">${x.tipo==='Saída' ? `<span class="valor-neg">${fmtR(x.valor)}</span>` : ''}</td>
    <td class="num-dir">${oSaldo(x._saldo)}</td>
    <td><div class="acoes"><button class="ib" title="Editar" onclick="oForm('caixa','${x.id}')">${IC.edit}</button><button class="ib perigo" title="Excluir" onclick="oExcluir('caixa','${x.id}')">${IC.lixo}</button></div></td></tr>`).join('')
    : '<tr><td colspan="7" class="vazio">Nenhum lançamento.</td></tr>';
}

/* ======================= MATERIAIS DE CONTRATOS ======================= */
function oMateriais(){
  const sc = $('o-m-ctr'), vc = sc.value;
  const ctrs = oDoAno(O.contratos).slice().sort((a,b) => (oNum(b.verbaMaterial) > 0) - (oNum(a.verbaMaterial) > 0) || norm(a.empresa).localeCompare(norm(b.empresa)));
  sc.innerHTML = ctrs.length ? ctrs.map(c => `<option value="${c.id}">${esc(c.empresa)}${c.objeto?' — '+esc(c.objeto):''}${oNum(c.verbaMaterial)?' (verba '+fmtR(c.verbaMaterial)+')':''}</option>`).join('') : '<option value="">Cadastre um contrato</option>';
  if (ctrs.some(c => c.id === vc)) sc.value = vc;
  if (!$('o-m-mes').value) $('o-m-mes').value = agoraISO().slice(0,7);
  const c = oCtr(sc.value), mes = $('o-m-mes').value;
  if (!O.ano || !c) { $('o-tb-mat').innerHTML = `<tr><td colspan="6" class="vazio">${O.ano ? 'Cadastre um contrato em “Contratos e empenhos”.' : 'Cadastre um exercício.'}</td></tr>`; $('o-m-kpi').innerHTML=''; return; }
  const L = O.materiais.filter(m => m.contrato === c.id && m.competencia === mes).sort((a,b) => norm(a.material).localeCompare(norm(b.material)));
  const total = L.reduce((s,m) => s + oNum(m.qtd) * oNum(m.valorUnit), 0), verba = oNum(c.verbaMaterial);
  $('o-m-kpi').innerHTML = `
    <div class="card kpi"><div class="kpi-ic ic-azul">${O_IC.carteira}</div><div><b>${verba ? fmtR(verba) : '—'}</b><span>Verba mensal de material</span></div></div>
    <div class="card kpi"><div class="kpi-ic ic-ambar">${O_IC.saida}</div><div><b>${fmtR(total)}</b><span>Solicitado em ${oMesNome(mes)}</span></div></div>
    <div class="card kpi"><div class="kpi-ic ic-verde">${O_IC.saldo}</div><div><b>${verba ? oSaldo(verba - total) : '—'}</b><span>Saldo disponível no mês</span></div></div>
    <div class="card kpi"><div class="kpi-ic ic-cinza">${O_IC.contrato}</div><div><b>${L.length}</b><span>Itens no mês</span></div></div>`;
  $('o-tb-mat').innerHTML = L.length ? L.map(m => `<tr>
    <td class="nome-cel"><b>${esc(m.material)}</b></td><td>${esc(m.unidade||'—')}</td>
    <td class="num-dir">${m.qtd===''?'—':fmtN(m.qtd).replace(/,00$/,'')}</td><td class="num-dir">${fmtR(m.valorUnit)}</td>
    <td class="num-dir"><b>${fmtR(oNum(m.qtd) * oNum(m.valorUnit))}</b></td>
    <td><div class="acoes"><button class="ib" title="Editar" onclick="oForm('materiais','${m.id}')">${IC.edit}</button><button class="ib perigo" title="Excluir" onclick="oExcluir('materiais','${m.id}')">${IC.lixo}</button></div></td></tr>`).join('')
    : `<tr><td colspan="6" class="vazio">Nenhum material lançado em ${oMesNome(mes)} para este contrato.</td></tr>`;
  $('o-tf-mat').innerHTML = L.length ? `<tr><td colspan="4">Total do mês</td><td class="num-dir">${fmtR(total)}</td><td></td></tr>` : '';
}
function oCopiarMesAnterior(){
  const c = oCtr($('o-m-ctr').value), mes = $('o-m-mes').value; if (!c || !mes) return;
  const [y, m] = mes.split('-').map(Number), ant = (m === 1 ? (y-1)+'-12' : y+'-'+String(m-1).padStart(2,'0'));
  const itens = O.materiais.filter(x => x.contrato === c.id && x.competencia === ant);
  if (!itens.length) return toast(`Não há itens em ${oMesNome(ant)} para copiar.`, 'erro');
  if (O.materiais.some(x => x.contrato === c.id && x.competencia === mes)) return toast(`${oMesNome(mes)} já tem itens lançados.`, 'erro');
  carregando(true);
  itens.reduce((p, it) => p.then(() => rpc('orcSalvar', 'materiais', Object.assign({}, it, { id:'', competencia: mes }))), Promise.resolve())
    .then(d => { oAplicar(d); carregando(false); oMateriais(); toast(`${itens.length} item(ns) copiado(s) de ${oMesNome(ant)}.`, 'ok'); }).catch(erro);
}

/* ======================= EXERCÍCIOS ======================= */
function oExercicios(){
  const L = O.exercicios.slice().sort((a,b) => oNum(b.ano) - oNum(a.ano));
  $('o-tb-ex').innerHTML = L.length ? L.map(e => {
    const nd = O.dotacoes.filter(d => String(d.ano) === String(e.ano)), soma = nd.reduce((s,d) => s + oNum(d.total), 0);
    return `<tr><td><b>${esc(e.ano)}</b>${String(e.ano)===O.ano?' <span class="badge b-ok">selecionado</span>':''}</td>
      <td class="num-dir">${fmtR(e.orcamentoTotal)}</td><td class="num-dir">${fmtR(soma)}<br><small style="color:var(--muted)">${nd.length} dotação(ões)</small></td>
      <td><small>${esc(e.obs||'')}</small></td>
      <td><div class="acoes"><button class="ib" title="Editar" onclick="oForm('exercicios','${e.id}')">${IC.edit}</button><button class="ib perigo" title="Excluir" onclick="oExcluir('exercicios','${e.id}')">${IC.lixo}</button></div></td></tr>`;
  }).join('') : '<tr><td colspan="5" class="vazio">Nenhum exercício. Clique em “+ Novo exercício”.</td></tr>';
}
function oCopiarExercicio(){
  const anos = O.exercicios.map(e => String(e.ano)).filter(a => a !== O.ano);
  if (!O.ano || !anos.length) return toast('Cadastre e selecione o novo exercício, e tenha outro exercício para copiar.', 'erro');
  abrirModal('Copiar dotações e contratos de outro exercício', `
    <p>Copia para <b>${esc(O.ano)}</b> as dotações (sem valores) e os contratos não encerrados do exercício escolhido. O valor mensal atual vira o "valor do ano anterior"; empenhos e valores empenhados ficam em branco.</p>
    <div class="campo"><label class="rot">Copiar de</label><select class="inp" id="o-cp-ano">${anos.sort().reverse().map(a => `<option>${a}</option>`).join('')}</select></div>`,
    [['Cancelar','btn-sec','fecharModal()'], ['Copiar','btn-pri','oConfirmarCopia()']]);
}
function oConfirmarCopia(){
  const de = $('o-cp-ano').value; fecharModal();
  const dots = O.dotacoes.filter(d => String(d.ano) === de), ctrs = O.contratos.filter(c => String(c.ano) === de && c.situacao !== 'Encerrado');
  const mapa = {};
  carregando(true);
  let p = Promise.resolve(null);
  dots.forEach(d => { p = p.then(() => rpc('orcSalvar', 'dotacoes', Object.assign({}, d, { id:'', ano:O.ano, total:'', liberado:'' }))).then(r => {
    const nova = r.dotacoes.filter(x => String(x.ano) === O.ano && x.nome === d.nome).slice(-1)[0]; if (nova) mapa[d.id] = nova.id; return r; }); });
  ctrs.forEach(c => { p = p.then(() => rpc('orcSalvar', 'contratos', Object.assign({}, c, { id:'', ano:O.ano, dotacao: mapa[c.dotacao] || '',
    valorAnterior: c.valorMensal, empenhos:'', empenhado:'', empenhadoAte:'' }))); });
  p.then(r => { if (r) oAplicar(r); carregando(false); ir(telaAtiva()); toast(`${dots.length} dotação(ões) e ${ctrs.length} contrato(s) copiados para ${O.ano}.`, 'ok'); }).catch(erro);
}

/* ======================= FORMULÁRIO GENÉRICO ======================= */
function oOpcoesDot(id, comSem){
  const s = $(id); if (!s) return; const v = s.value;
  s.innerHTML = '<option value="">Todas</option>' + (comSem ? '<option value="-">Sem dotação</option>' : '') +
    oDoAno(O.dotacoes).map(d => `<option value="${d.id}">${esc(d.nome)}</option>`).join('');
  s.value = v;
}
function oCampo(c, v){
  let val = v === undefined || v === null ? '' : v;
  if (c.t === 'mes') val = O_MES_OK ? (oAteMes(val) || val) : (oMesBR(val) || val);
  const id = 'of-' + c.k, ph = c.ph ? ` placeholder="${esc(c.ph)}"` : '';
  let inp;
  if (c.t === 'sel') inp = `<select class="inp" id="${id}"><option value="">—</option>${c.ops.map(o => `<option ${o===val?'selected':''}>${esc(o)}</option>`).join('')}</select>`;
  else if (c.t === 'dot') inp = `<select class="inp" id="${id}"><option value="">${c.obr?'Selecione…':'— sem dotação —'}</option>${oDoAno(O.dotacoes).map(d => `<option value="${d.id}" ${d.id===val?'selected':''}>${esc(d.nome)}</option>`).join('')}</select>`;
  else if (c.t === 'ctr') inp = `<select class="inp" id="${id}"><option value="">Selecione…</option>${oDoAno(O.contratos).map(x => `<option value="${x.id}" ${x.id===val?'selected':''}>${esc(x.empresa)}${x.objeto?' — '+esc(x.objeto):''}</option>`).join('')}</select>`;
  else if (c.t === 'area') inp = `<textarea class="inp" id="${id}"${ph}>${esc(val)}</textarea>`;
  else if (c.t === 'lista') inp = `<input class="inp" id="${id}" list="${id}-l" value="${esc(val)}"${ph}><datalist id="${id}-l">${c.ops.map(o => `<option value="${esc(o)}">`).join('')}</datalist>`;
  else {
    const tp = {num:'number', moeda:'number', data:'date', mes:'month'}[c.t] || 'text';
    const step = c.t === 'moeda' ? ' step="0.01"' : c.t === 'num' ? ' step="any"' : '';
    inp = `<input class="inp" id="${id}" type="${tp}"${step} value="${esc(val)}"${c.t==='mes'&&!c.ph?' placeholder="MM/AAAA"':ph}>`;
  }
  if (c.k === 'liberado') inp = `<div style="display:flex;gap:8px">${inp}<button type="button" class="btn btn-sec" onclick="oDuodecimos()" title="Calcular por parcelas de 1/12">1/12</button></div>`;
  return `<div class="campo${c.largo?' largo':''}"><label class="rot">${esc(c.r)}${c.obr?' <span class="obrig">*</span>':''}</label>${inp}${c.ajuda?`<div class="ajuda">${esc(c.ajuda)}</div>`:''}</div>`;
}
function oForm(ent, id, preset){
  const def = OE[ent]; if (ent !== 'exercicios' && !O.ano) return toast('Cadastre e selecione um exercício primeiro.', 'erro');
  const reg = id ? O[ent].find(x => x.id === id) : Object.assign({}, preset || {});
  if (!reg) return;
  if (!id && ent === 'caixa') { reg.data = reg.data || agoraISO().slice(0,10); }
  if (!id && ent === 'materiais') { reg.contrato = reg.contrato || $('o-m-ctr').value; reg.competencia = reg.competencia || $('o-m-mes').value; }
  if (!id && ent === 'contratos') { reg.situacao = reg.situacao || 'Ativo'; reg.meses = reg.meses === undefined ? 12 : reg.meses; }
  if (!id && ent === 'despesas') { reg.situacao = reg.situacao || 'Previsto'; reg.qtd = reg.qtd === undefined ? 1 : reg.qtd; }
  abrirModal(`${id ? 'Editar' : 'Novo(a)'} ${def.rotulo}`, `<div class="form-grade">${def.campos.map(c => oCampo(c, reg[c.k])).join('')}</div>
    <p class="ajuda" id="of-calc"></p>${reg.atualizadoEm ? `<p class="ajuda">Última alteração: ${esc(reg.atualizadoEm)} · ${esc(reg.atualizadoPor||'')}</p>` : ''}`,
    [['Cancelar','btn-sec','fecharModal()'], ['Salvar','btn-pri',`oSalvar('${ent}','${id||''}')`]], 'lg');
  const calc = () => {
    if (ent === 'contratos') $('of-calc').innerHTML = `Previsão no ano: <b>${fmtR(oNum($('of-valorMensal').value) * oNum($('of-meses').value))}</b>`;
    if (ent === 'despesas') $('of-calc').innerHTML = `Total: <b>${fmtR(oNum($('of-valorUnit').value) * ($('of-qtd').value === '' ? 1 : oNum($('of-qtd').value)))}</b>`;
    if (ent === 'materiais') $('of-calc').innerHTML = `Total: <b>${fmtR(oNum($('of-valorUnit').value) * oNum($('of-qtd').value))}</b>`;
  };
  document.querySelectorAll('#modal-corpo input').forEach(i => i.addEventListener('input', calc)); calc();
}
let O_FORM_SALVO = null;
function oGuardarForm(){ O_FORM_SALVO = { html: $('modal-corpo').innerHTML, rod: $('modal-rod').innerHTML, tit: $('modal-tit').textContent, vals: Array.from(document.querySelectorAll('#modal-corpo [id^="of-"]')).map(e => [e.id, e.value]) }; }
function oVoltarForm(val){
  const f = O_FORM_SALVO; if (!f) return fecharModal();
  $('modal-tit').textContent = f.tit; $('modal-corpo').innerHTML = f.html; $('modal-rod').innerHTML = f.rod; $('modal-caixa').className = 'modal lg';
  f.vals.forEach(([id, v]) => { const e = $(id); if (e) e.value = v; });
  if (val !== undefined && $('of-liberado')) $('of-liberado').value = val;
}
function oAplicarDuodecimos(){
  const n = Math.max(0, Math.min(12, oNum($('of-parc').value))), tot = O_FORM_SALVO ? oNum((O_FORM_SALVO.vals.find(v => v[0]==='of-total')||[])[1]) : 0;
  oVoltarForm(r2(tot / 12 * n));
}
function oDuodecimos(){
  oGuardarForm();
  const tot = O_FORM_SALVO.vals.find(v => v[0] === 'of-total');
  abrirModal('Calcular por duodécimos', `<p>Orçamento total: <b>${fmtR(tot ? oNum(tot[1]) : 0)}</b></p>
    <div class="campo"><label class="rot">Parcelas de 1/12 já liberadas</label><input class="inp" id="of-parc" type="number" min="0" max="12" value="${new Date().getMonth()+1}"></div>`,
    [['Voltar','btn-sec','oVoltarForm()'], ['Aplicar','btn-pri','oAplicarDuodecimos()']]);
}

function oSalvar(ent, id){
  const def = OE[ent], reg = { id };
  for (const c of def.campos) {
    let v = $('of-' + c.k).value.trim();
    if (c.t === 'mes' && v) {           // navegadores sem seletor de mês (Firefox): aceita MM/AAAA
      const b = v.match(/^(\d{1,2})\/(\d{4})$/);
      if (b) v = b[2] + '-' + b[1].padStart(2, '0');
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(v)) { $('of-' + c.k).focus(); return toast(`Use o formato MM/AAAA em "${c.r}".`, 'erro'); }
    }
    if (c.obr && !v) { $('of-' + c.k).focus(); return toast(`Preencha "${c.r}".`, 'erro'); }
    reg[c.k] = v;
  }
  if (ent !== 'exercicios') reg.ano = O.ano;
  carregando(true);
  rpc('orcSalvar', ent, reg).then(d => {
    oAplicar(d); fecharModal(); carregando(false);
    if (ent === 'exercicios') { if (!O.ano || !id) { O.ano = String(reg.ano); guardar('orc_ano', O.ano); } oPreencherAnos(); }
    ir(telaAtiva()); toast(`${def.rotulo.charAt(0).toUpperCase() + def.rotulo.slice(1)} salvo(a)`, 'ok');
  }).catch(erro);
}
function oExcluir(ent, id){
  const reg = O[ent].find(x => x.id === id); if (!reg) return;
  const nome = reg.nome || reg.empresa || reg.descricao || reg.material || reg.ano;
  abrirModal(`Excluir ${OE[ent].rotulo}`, `<p>Excluir <b>${esc(nome)}</b>? A exclusão fica registrada no histórico da planilha.</p>`,
    [['Cancelar','btn-sec','fecharModal()'], ['Excluir','btn-perigo',`oConfirmarExcluir('${ent}','${id}')`]]);
}
function oConfirmarExcluir(ent, id){
  fecharModal(); carregando(true);
  rpc('orcExcluir', ent, id).then(d => {
    oAplicar(d); carregando(false);
    if (ent === 'exercicios') { if (!O.exercicios.some(e => String(e.ano) === O.ano)) O.ano = (O.exercicios.map(e => String(e.ano)).sort().slice(-1)[0] || ''); oPreencherAnos(); }
    ir(telaAtiva()); toast('Registro excluído');
  }).catch(erro);
}

/* ======================= ÍCONES ======================= */
const O_IC = {
  carteira:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="14" rx="2"/><path d="M2 10h20M16 15h2"/><path d="M6 6V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1"/></svg>',
  entrada:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
  saida:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12l7 7 7-7"/></svg>',
  saldo:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/></svg>',
  contrato:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
  dotacao:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
  despesa:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/></svg>',
  caixa:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.01M18 12h.01"/></svg>',
  material:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.3 7 12 12l8.7-5M12 22V12"/></svg>',
  ano:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
  painel:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>'
};

/* ======================= TELAS ======================= */
const O_BARRA = (filtros, botoes) => `<div class="barra-tela">${filtros}<div class="espaco"></div>${botoes}</div>`;
const O_HTML = `
<section class="tela" id="tela-painel"><div id="o-painel"></div></section>

<section class="tela" id="tela-dotacoes">
  <div class="aviso">Cada dotação reúne a classificação orçamentária (PTRES, fonte, natureza de despesa, UG e PI), o orçamento total e o valor já disponibilizado. O comprometido soma a previsão anual dos contratos e as despesas vinculadas.</div>
  <div class="card">
    ${O_BARRA('', `<button class="btn btn-sec" onclick="oRecarregar()">Atualizar</button><button class="btn btn-pri" onclick="oForm('dotacoes')">+ Nova dotação</button>`)}
    <div class="tab-wrap"><table class="tab"><thead><tr><th>Dotação</th><th>Classificação</th><th class="num-dir">Total</th><th class="num-dir">Disponibilizado</th><th class="num-dir">Comprometido</th><th class="num-dir">Saldo disponível</th><th></th></tr></thead>
    <tbody id="o-tb-dot"></tbody><tfoot id="o-tf-dot"></tfoot></table></div>
  </div>
</section>

<section class="tela" id="tela-contratos">
  <div class="card">
    ${O_BARRA(`<div><label class="rot">Pesquisar</label><input class="inp" id="o-c-q" placeholder="Empresa, objeto, contrato ou NE" onkeydown="if(event.key==='Enter')oContratos()"></div>
      <div><label class="rot">Dotação</label><select class="inp" id="o-c-dot"></select></div>
      <div style="min-width:180px"><label class="rot">Situação</label><select class="inp" id="o-c-sit"><option value="">Todas</option>${O_SIT_CTR.map(s => `<option>${s}</option>`).join('')}</select></div>
      <button class="btn btn-pri" onclick="oContratos()">Pesquisar</button><button class="btn btn-sec" onclick="oLimparCtr()">Limpar</button>`,
      `<button class="btn btn-pri" onclick="oForm('contratos')">+ Novo contrato</button>`)}
    <div class="card-cab"><span style="color:var(--muted)" id="o-c-cont"></span><span class="ajuda">Previsão = valor mensal × meses previstos · Saldo = previsão − empenhado</span></div>
    <div class="tab-wrap"><table class="tab"><thead><tr><th>Empresa / objeto</th><th>Contrato</th><th class="num-dir">Valor mensal</th><th class="num-dir">Meses</th><th class="num-dir">Previsão no ano</th><th class="num-dir">Empenhado</th><th class="num-dir">Saldo a empenhar</th><th></th></tr></thead>
    <tbody id="o-tb-ctr"></tbody><tfoot id="o-tf-ctr"></tfoot></table></div>
  </div>
</section>

<section class="tela" id="tela-despesas">
  <div class="card">
    ${O_BARRA(`<div><label class="rot">Pesquisar</label><input class="inp" id="o-d-q" placeholder="Descrição ou NE" onkeydown="if(event.key==='Enter')oDespesas()"></div>
      <div><label class="rot">Dotação</label><select class="inp" id="o-d-dot"></select></div>
      <div><label class="rot">Categoria</label><select class="inp" id="o-d-cat"></select></div>
      <div style="min-width:150px"><label class="rot">Situação</label><select class="inp" id="o-d-sit"><option value="">Todas</option>${O_SIT_DESP.map(s => `<option>${s}</option>`).join('')}</select></div>
      <button class="btn btn-pri" onclick="oDespesas()">Pesquisar</button><button class="btn btn-sec" onclick="oLimparDesp()">Limpar</button>`,
      `<button class="btn btn-pri" onclick="oForm('despesas')">+ Nova despesa</button>`)}
    <div class="card-corpo" style="padding:12px 20px;border-bottom:1px solid var(--borda)" id="o-d-resumo"></div>
    <div class="tab-wrap"><table class="tab"><thead><tr><th>Categoria</th><th>Descrição</th><th>Empenho</th><th class="num-dir">Valor unit.</th><th class="num-dir">Qtd</th><th class="num-dir">Total</th><th>Situação</th><th></th></tr></thead>
    <tbody id="o-tb-desp"></tbody><tfoot id="o-tf-desp"></tfoot></table></div>
  </div>
</section>

<section class="tela" id="tela-caixa">
  <div class="aviso">Entradas e saídas em dinheiro da receita própria (vendas da guarita, compras emergenciais etc.). O saldo acumulado considera todos os lançamentos do exercício.</div>
  <div class="grid-kpi" id="o-cx-kpi"></div>
  <div class="card">
    ${O_BARRA(`<div><label class="rot">Mês</label><select class="inp" id="o-cx-mes" onchange="oCaixa()"></select></div>
      <div style="min-width:150px"><label class="rot">Tipo</label><select class="inp" id="o-cx-tipo" onchange="oCaixa()"><option value="">Entradas e saídas</option><option>Entrada</option><option>Saída</option></select></div>`,
      `<button class="btn btn-sec" onclick="oForm('caixa', '', {tipo:'Saída'})">+ Saída</button><button class="btn btn-pri" onclick="oForm('caixa', '', {tipo:'Entrada'})">+ Entrada</button>`)}
    <div class="tab-wrap"><table class="tab"><thead><tr><th>Data</th><th>Descrição</th><th>Responsável</th><th class="num-dir">Entrada</th><th class="num-dir">Saída</th><th class="num-dir">Saldo</th><th></th></tr></thead>
    <tbody id="o-tb-cx"></tbody></table></div>
  </div>
</section>

<section class="tela" id="tela-materiais">
  <div class="aviso">Controle do material solicitado em contratos que fornecem insumos (ex.: limpeza). Informe a verba mensal no cadastro do contrato para acompanhar o saldo de cada mês.</div>
  <div class="card" style="margin-bottom:20px">
    ${O_BARRA(`<div style="min-width:320px"><label class="rot">Contrato</label><select class="inp" id="o-m-ctr" onchange="oMateriais()"></select></div>
      <div style="min-width:170px"><label class="rot">Mês de competência</label><input class="inp" type="month" id="o-m-mes" onchange="oMateriais()"></div>`,
      `<button class="btn btn-sec" onclick="oCopiarMesAnterior()">Copiar itens do mês anterior</button><button class="btn btn-pri" onclick="oForm('materiais')">+ Material</button>`)}
  </div>
  <div class="grid-kpi" id="o-m-kpi"></div>
  <div class="card"><div class="tab-wrap"><table class="tab"><thead><tr><th>Material</th><th>Unidade</th><th class="num-dir">Quantidade</th><th class="num-dir">Valor unit.</th><th class="num-dir">Total</th><th></th></tr></thead>
    <tbody id="o-tb-mat"></tbody><tfoot id="o-tf-mat"></tfoot></table></div></div>
</section>

<section class="tela" id="tela-exercicios">
  <div class="aviso">Cada exercício (ano) tem as suas dotações, contratos, despesas, caixa e materiais. Para começar um ano novo, cadastre o exercício, selecione-o no topo e use “Copiar de outro exercício”.</div>
  <div class="card" style="max-width:900px">
    ${O_BARRA('', `<button class="btn btn-sec" onclick="oCopiarExercicio()">Copiar de outro exercício</button><button class="btn btn-pri" onclick="oForm('exercicios')">+ Novo exercício</button>`)}
    <div class="tab-wrap"><table class="tab"><thead><tr><th>Ano</th><th class="num-dir">Orçamento do campus</th><th class="num-dir">Soma das dotações</th><th>Observação</th><th></th></tr></thead><tbody id="o-tb-ex"></tbody></table></div>
  </div>
</section>`;

/* ======================= REGISTRO DO MÓDULO ======================= */
registrarModulo({
  id: 'orcamento',
  nome: 'Orçamento',
  descricao: 'Dotações, contratos e empenhos, despesas, receita própria e materiais',
  icone: O_IC.carteira,
  topo: '<label class="sel-edital"><span>Exercício</span><select id="o-ano" onchange="oTrocarAno(this.value)"></select></label>',
  menu: [
    { grupo: 'Orçamento' },
    { tela: 'painel', rotulo: 'Painel', icone: O_IC.painel },
    { tela: 'dotacoes', rotulo: 'Dotações', icone: O_IC.dotacao },
    { tela: 'contratos', rotulo: 'Contratos e empenhos', icone: O_IC.contrato },
    { tela: 'despesas', rotulo: 'Despesas', icone: O_IC.despesa },
    { grupo: 'Receita própria e insumos' },
    { tela: 'caixa', rotulo: 'Caixa', icone: O_IC.caixa },
    { tela: 'materiais', rotulo: 'Materiais de contratos', icone: O_IC.material },
    { grupo: 'Gestão' },
    { tela: 'exercicios', rotulo: 'Exercícios', icone: O_IC.ano }
  ],
  telas: {
    painel: { titulo: 'Painel do orçamento', sub: 'Execução do exercício selecionado', render: oPainel },
    dotacoes: { titulo: 'Dotações', sub: 'Classificação orçamentária, orçamento total, disponibilizado e saldo', render: oDotacoes },
    contratos: { titulo: 'Contratos e empenhos', sub: 'Despesas fixas: valor mensal, previsão no ano, empenhos e vigência', render: oContratos },
    despesas: { titulo: 'Despesas', sub: 'Despesas variáveis, eventos, bolsas, capital e demais gastos por dotação', render: oDespesas },
    caixa: { titulo: 'Caixa da receita própria', sub: 'Entradas e saídas em dinheiro', render: oCaixa },
    materiais: { titulo: 'Materiais de contratos', sub: 'Material solicitado por mês e saldo da verba do contrato', render: oMateriais },
    exercicios: { titulo: 'Exercícios', sub: 'Anos do orçamento', render: oExercicios }
  },
  inicial: 'painel',
  abrir: oAbrir,
  html: O_HTML
});
