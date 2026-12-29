/* =====================================================================
   MÓDULO PROCESSO SELETIVO — PROFESSOR SUBSTITUTO  (id: "pss")
   Telas, regras do edital e documentos para o SUAP.
   ===================================================================== */

/* ======================= ESTADO ======================= */
const S = { config:{}, editais:[], edital:'', areas:[], inscricoes:[], avaliacoes:[], recursos:[], filtrados:[], editId:null, editEdital:'' };
const insc = () => S.inscricoes.filter(i => i.edital === S.edital);
const areasEd = () => S.areas.filter(a => a.edital === S.edital);
const areaObj = n => areasEd().find(a => a.nome === n);
const nomeEdital = n => { const e = S.editais.find(x => x.numero === n); return n ? 'Edital nº ' + n + (e && e.descricao ? ' — ' + e.descricao : '') : 'Nenhum edital'; };
const nomesAreas = () => Array.from(new Set(areasEd().map(a=>a.nome).concat(insc().map(i=>i.area)).filter(Boolean)));

/* ---------- regras do edital ---------- */
const NOTA_MIN = 60, PESO_DD = 7, PESO_PT = 3, EXP_MAX = 48, TIT_MAX = 52;
const TIT = [
  {k:'titDoutorado', t:'Doutorado', p:30}, {k:'titMestrado', t:'Mestrado', p:15},
  {k:'titEspecializacao', t:'Especialização', p:5}, {k:'titAperfeicoamento', t:'Aperfeiçoamento', p:2}
];
const BAREMA = [
  {k:'p_obj', g:'A', t:'Objetivos: clareza, coerência e adequação ao desenvolvimento do tema', max:2},
  {k:'p_jus', g:'A', t:'Justificativa: clareza, argumentação e relevância', max:2},
  {k:'p_cont', g:'A', t:'Conteúdo: enfoque, atualidade e relevância', max:2},
  {k:'p_met', g:'A', t:'Metodologia: coerência na subdivisão do conteúdo, inovação e criatividade', max:1.5},
  {k:'p_rec', g:'A', t:'Procedimentos e recursos didáticos', max:0.5},
  {k:'p_aval', g:'A', t:'Procedimentos de avaliação', max:1},
  {k:'p_ref', g:'A', t:'Referências bibliográficas', max:1},
  {k:'a_dom', g:'B', t:'Domínio do tema', max:10},
  {k:'a_clar', g:'B', t:'Clareza de exposição', max:10},
  {k:'a_obj', g:'B', t:'Objetividade na apresentação do conteúdo', max:10},
  {k:'a_adeq', g:'B', t:'Adequação entre a aula e o plano apresentado', max:5},
  {k:'a_ctx', g:'B', t:'Contextualização do conteúdo (relacionar, exemplificar e adequar ao contexto)', max:10},
  {k:'a_seq', g:'B', t:'Sequência lógica das ideias', max:10},
  {k:'a_atual', g:'B', t:'Conteúdo atualizado', max:5},
  {k:'a_term', g:'B', t:'Utilização adequada da terminologia técnica', max:5},
  {k:'a_rec', g:'B', t:'Utilização adequada dos recursos didáticos', max:10},
  {k:'a_tempo', g:'B', t:'Relação: tempo disponível × conteúdo', max:5},
  {k:'a_expr', g:'B', t:'Expressão comunicativa (linguagem verbal e corporal, dicção, postura e controle emocional)', max:10}
];

const DOCS = [
  {k:'ficha', l:'F', t:'Ficha de inscrição (Anexo I) preenchida e assinada', d:'Todos os campos do Anexo I preenchidos e assinatura do(a) candidato(a).'},
  {k:'diploma', l:'a', t:'Diploma, certificado ou declaração da graduação', d:'Diploma, certificado de conclusão, atestado ou declaração de previsão de conclusão (Súmula 266/STJ) na área do processo seletivo.'},
  {k:'historico', l:'b', t:'Histórico escolar da graduação', d:''},
  {k:'identidade', l:'c', t:'Documento oficial de identificação com foto', d:''},
  {k:'cpfDoc', l:'d', t:'CPF', d:'Cadastro de Pessoa Física (CPF/MF).'},
  {k:'tituloDiploma', l:'e', t:'Diploma/certificado da pós-graduação (opcional)', d:'Especialização, mestrado ou doutorado na área. Não elimina (item 4.5) — serve à Prova de Títulos.', pos:true},
  {k:'tituloHistorico', l:'e', t:'Histórico escolar da pós-graduação (opcional)', d:'Histórico correspondente ao título apresentado.', pos:true}
];
const OBRIG = ['ficha','diploma','historico','identidade','cpfDoc'];
const SEM_POS = 'Somente graduação';

/* ======================= UTILITÁRIOS DO MÓDULO ======================= */
function cpfValido(cpf){
  const c = String(cpf||'').replace(/\D/g,'');
  if (c.length!==11 || /^(\d)\1{10}$/.test(c)) return false;
  for (let t=9;t<11;t++){ let s=0; for(let i=0;i<t;i++) s+= +c[i]*(t+1-i); if (((s*10)%11)%10 !== +c[t]) return false; }
  return true;
}
function mascCpf(v){ v=v.replace(/\D/g,'').slice(0,11); return v.replace(/(\d{3})(\d)/,'$1.$2').replace(/(\d{3})(\d)/,'$1.$2').replace(/(\d{3})(\d{1,2})$/,'$1-$2'); }
function mascTel(v){ v=v.replace(/\D/g,'').slice(0,11); if(v.length<=10) return v.replace(/(\d{2})(\d)/,'($1) $2').replace(/(\d{4})(\d)/,'$1-$2'); return v.replace(/(\d{2})(\d)/,'($1) $2').replace(/(\d{5})(\d)/,'$1-$2'); }
function mascararCpf(c){ const d = String(c).replace(/\D/g,''); return d.length===11 ? `***.${d.slice(3,6)}.${d.slice(6,9)}-**` : esc(c); }
function triSelect(cls, val, extra){
  return `<select class="inp ${cls}" ${extra||''}><option value="" ${!val?'selected':''}>—</option><option ${val==='Sim'?'selected':''}>Sim</option><option ${val==='Não'?'selected':''}>Não</option></select>`;
}

/* ======================= CÁLCULOS (edital) ======================= */
const avalsDe = id => S.avaliacoes.filter(a => a.inscricao === id);
function notaDD(i){ const av = avalsDe(i.id); if (!av.length) return null; return r2(av.reduce((s,a)=>s+Number(a.total),0)/av.length); }
function notaPT(i){
  if (i.titulosEntregues === 'Não') return 0;
  const exp = Math.min(Math.max(Number(i.expMeses)||0,0), EXP_MAX);
  const tit = Math.min(TIT.reduce((s,t)=> s + (i[t.k] ? t.p : 0), 0), TIT_MAX);
  return r2(Math.min(100, exp + tit));
}
function idade(i){
  const m = String(i.nascimento||'').match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return null;
  const h = new Date(); let a = h.getFullYear() - +m[1];
  if (h.getMonth()+1 < +m[2] || (h.getMonth()+1 === +m[2] && h.getDate() < +m[3])) a--;
  return a;
}
/** Situação do candidato na sequência de etapas do edital. */
function situacao(i){
  const el = (motivo, extra) => Object.assign({cod:'eliminado', txt:'Eliminado(a)', elim:true, motivo}, extra||{});
  if (i.homologacao === 'Indeferida') return {cod:'indeferida', txt:'Inscrição indeferida', elim:true, motivo: i.motivo || 'Inscrição indeferida'};
  if (i.homologacao !== 'Deferida') return {cod:'aguardando', txt:'Aguardando homologação'};
  if (i.sorteioPresente === 'Não') return el('Ausente no sorteio (item 5.6)');
  if (i.didaticaPresente === 'Não') return el('Não compareceu à prova didática (item 5.13)');
  if (i.planoEntregue === 'Não') return el('Não entregou o plano de aula (item 5.8)');
  if (i.tempoOk === 'Não') return el('Não cumpriu o tempo de 30 a 40 minutos (item 5.9)');
  const dd = notaDD(i);
  if (dd === null) return {cod:'aguardando', txt: i.sorteioPresente==='Sim' ? 'Aguardando prova didática' : 'Aguardando sorteio'};
  if (dd < NOTA_MIN) return el('Nota na prova didática inferior a 60 (item 5.13)', {dd});
  const pt = notaPT(i);
  return {cod:'classificado', txt:'Classificado(a)', dd, pt, nf: r2((dd*PESO_DD + pt*PESO_PT)/10)};
}
/** Ordena pela NF e aplica os desempates do item 8.2. */
function cmpClass(a, b){
  if (b.s.nf !== a.s.nf) return b.s.nf - a.s.nf;
  const ia = idade(a.i), ib = idade(b.i);
  if (((ia||0) >= 60 || (ib||0) >= 60) && ia !== ib) return (ib||0) - (ia||0);   // 8.2 "e": idoso — idade primeiro
  if (b.s.dd !== a.s.dd) return b.s.dd - a.s.dd;                                // a) didática
  if (b.s.pt !== a.s.pt) return b.s.pt - a.s.pt;                                // b) títulos
  const ea = Number(a.i.expMeses)||0, eb = Number(b.i.expMeses)||0;
  if (eb !== ea) return eb - ea;                                                // c) experiência em ensino
  return (ib||0) - (ia||0);                                                     // d) maior idade
}
function classificar(lista){
  const todos = lista.map(i => ({i, s: situacao(i)}));
  const cl = todos.filter(x => x.s.cod === 'classificado').sort(cmpClass);
  cl.forEach((x, ix) => x.pos = ix + 1);
  return { classificados: cl, outros: todos.filter(x => x.s.cod !== 'classificado') };
}
function badgeSit(s){
  if (s.cod === 'classificado') return '<span class="badge b-ok">Classificado(a)</span>';
  if (s.elim) return `<span class="badge b-elim" title="${esc(s.motivo||'')}">${esc(s.txt)}</span>`;
  return `<span class="badge b-cinza">${esc(s.txt)}</span>`;
}

/* ======================= ABERTURA DO MÓDULO ======================= */
function pssAbrir(){
  return rpc('getDadosIniciais').then(d => {
    S.config = d.config; S.areas = d.areas; S.inscricoes = d.inscricoes; S.editais = d.editais; S.avaliacoes = d.avaliacoes; S.recursos = d.recursos || [];
    let salvo = lerGuardado('pss_edital');
    S.edital = S.editais.some(e => e.numero === salvo) ? salvo : ((S.editais.find(e => e.ativo) || S.editais[0] || {}).numero || '');
    definirPlanilha(d.urlPlanilha);
    preencherEditais();
    preencherSelectsArea();
    montarDocs();
    novoFormulario();
    if (!S.editais.length) { ir('areas'); toast('Cadastre o primeiro edital para começar.'); }
  });
}

function preencherEditais(){
  const ops = S.editais.length
    ? S.editais.map(e => `<option value="${esc(e.numero)}">${esc(nomeEdital(e.numero))}${e.ativo?'':' (encerrado)'}</option>`).join('')
    : '<option value="">Cadastre um edital</option>';
  ['sel-edital','a-edital'].forEach(id => { $(id).innerHTML = ops; $(id).value = S.edital; });
}
function trocarEdital(v){
  S.edital = v;
  guardar('pss_edital', v);
  preencherEditais();
  preencherSelectsArea();
  ['q-area','r-area','h-area'].forEach(id => $(id).value = '');
  novoFormulario();
  $('relatorio-conteudo').innerHTML = '<div class="vazio">Escolha o documento e clique em <b>Gerar</b>.</div>';
  ir(telaAtiva());
}
function preencherSelectsArea(){
  const ativas = areasEd().filter(a => a.ativa).map(a => a.nome);
  const todas = nomesAreas();
  const cur = $('f-area').value;
  $('f-area').innerHTML = '<option value="">Selecione…</option>' + ativas.map(a=>`<option>${esc(a)}</option>`).join('');
  if (cur) setArea(cur);
  ['q-area','r-area','h-area'].forEach(id => { const v=$(id).value; $(id).innerHTML = '<option value="">Todas as áreas</option>' + todas.map(a=>`<option>${esc(a)}</option>`).join(''); $(id).value=v; });
  ['s-area','d-area','t-area'].forEach(id => {
    const v=$(id).value;
    $(id).innerHTML = todas.length ? todas.map(a=>`<option>${esc(a)}</option>`).join('') : '<option value="">Nenhuma área</option>';
    if (todas.indexOf(v) >= 0) $(id).value = v;
  });
}
function setArea(v){
  if (v && !Array.from($('f-area').options).some(o=>o.value===v)) $('f-area').insertAdjacentHTML('beforeend', `<option>${esc(v)}</option>`);
  $('f-area').value = v || '';
}

/* ======================= PAINEL ======================= */
function renderPainel(){
  const L = insc();
  const cls = classificar(L);
  $('k-total').textContent = L.length;
  $('k-pend').textContent = L.filter(i=>i.status!=='Completa').length;
  $('k-def').textContent = L.filter(i=>i.homologacao==='Deferida').length;
  $('k-class').textContent = cls.classificados.length;
  const nomes = nomesAreas();
  $('tb-areas-resumo').innerHTML = nomes.length ? nomes.map(n => {
    const ins = L.filter(i=>i.area===n), a = areaObj(n);
    return `<tr><td><b>${esc(n)}</b></td><td>${a?a.vagas:'—'}</td><td>${ins.length}</td>
      <td><span class="badge b-ok">${ins.filter(i=>i.homologacao==='Deferida').length}</span></td>
      <td><span class="badge b-azul">${cls.classificados.filter(x=>x.i.area===n).length}</span></td></tr>`;
  }).join('') : `<tr><td colspan="5" class="vazio">${S.edital ? 'Cadastre as áreas deste edital em “Editais, áreas e vagas”.' : 'Cadastre um edital em “Editais, áreas e vagas”.'}</td></tr>`;

  const ult = L.slice().sort((a,b)=> String(b.criadoEm).localeCompare(String(a.criadoEm))).slice(0,6);
  $('tb-ultimos').innerHTML = ult.length ? ult.map(i => `<tr style="cursor:pointer" onclick="detalhes('${i.id}')">
      <td class="nome-cel"><b>${esc(i.nome)}</b><small>${esc(i.numero)} · ${esc(i.area)}</small></td>
      <td style="text-align:right">${badgeStatus(i.status)}</td></tr>`).join('')
    : '<tr><td class="vazio">Nenhuma inscrição registrada ainda.</td></tr>';
}
function badgeStatus(s){ return s==='Completa' ? '<span class="badge b-ok">● Completa</span>' : '<span class="badge b-pend">● Pendente</span>'; }

/* ======================= FORMULÁRIO ======================= */
function montarDocs(){
  $('lista-docs').innerHTML = DOCS.map(d => `
    <label class="doc" id="doc-${d.k}">
      <input type="checkbox" id="f-${d.k}">
      <span class="sw"></span>
      <span><b><span class="letra">${d.l==='F'?'':d.l+')'}</span> ${esc(d.t)}</b>${d.d?`<small>${esc(d.d)}</small>`:''}</span>
    </label>`).join('');
  DOCS.forEach(d => $('f-'+d.k).addEventListener('change', atualizarResumo));
  $('f-titulacao').addEventListener('change', atualizarResumo);
  $('f-cpf').addEventListener('input', e => { e.target.value = mascCpf(e.target.value); validarCpfUI(); });
  $('f-telefone').addEventListener('input', e => e.target.value = mascTel(e.target.value));
  $('q-texto').addEventListener('keydown', e => { if (e.key==='Enter') aplicarFiltros(); });
}
function validarCpfUI(){
  const v = $('f-cpf').value, m = $('cpf-msg');
  if (v.replace(/\D/g,'').length < 11){ m.textContent=''; return; }
  if (!cpfValido(v)){ m.innerHTML = '<span style="color:var(--vermelho)">CPF inválido</span>'; return; }
  const dup = insc().filter(i => i.cpf===v && i.id!==S.editId);
  m.innerHTML = dup.length ? `<span style="color:var(--ambar)">Já inscrito em: ${dup.map(i=>esc(i.area)).join(', ')}</span>` : '<span style="color:var(--verde-esc)">CPF válido</span>';
}
function atualizarResumo(){
  const semPos = $('f-titulacao').value === SEM_POS;
  DOCS.forEach(d => {
    const el = $('doc-'+d.k), cb = $('f-'+d.k);
    const desab = !!(d.pos && semPos);
    cb.disabled = desab; if (desab) cb.checked = false;
    el.classList.toggle('desab', desab);
    el.classList.toggle('marcado', cb.checked);
  });
  const faltam = OBRIG.filter(k => !$('f-'+k).checked);
  const ok = OBRIG.length - faltam.length;
  $('prog-txt').textContent = `${ok}/${OBRIG.length}`;
  $('prog-barra').style.width = (ok/OBRIG.length*100)+'%';
  const comp = faltam.length===0;
  $('status-box').className = 'status-box ' + (comp?'ok':'pend');
  $('status-txt').textContent = comp ? 'Completa' : 'Pendente';
  $('status-sub').textContent = comp ? 'Documentos obrigatórios conferidos' : `${faltam.length} item(ns) obrigatório(s) faltando`;
  $('pend-lista').innerHTML = faltam.length ? faltam.map(k => `<li>${esc(DOCS.find(d=>d.k===k).t)}</li>`).join('') : '<li style="color:var(--verde-esc)">Nenhuma pendência</li>';
  const tit = $('f-tituloDiploma').checked && $('f-tituloHistorico').checked;
  $('titulos-info').textContent = semPos ? 'Títulos (alínea e): não se aplica.' : (tit ? 'Títulos (alínea e): apresentados.' : 'Títulos (alínea e): não apresentados — não elimina (item 4.5).');
}
const CAMPOS_FORM = ['dataEmail','nome','cpf','nascimento','email','telefone','titulacao','pcd','atendimento','cursoGraduacao','cursoEspecializacao','cursoMestrado','cursoDoutorado'];
function novoFormulario(){
  S.editId = null; S.editEdital = '';
  $('form-edital').textContent = nomeEdital(S.edital);
  CAMPOS_FORM.forEach(k => $('f-'+k).value='');
  $('f-area').value = '';
  $('f-dataEmail').value = agoraISO();
  DOCS.forEach(d => $('f-'+d.k).checked = false);
  $('form-titulo').textContent = 'Nova inscrição';
  $('form-numero').textContent = 'Nº gerado ao salvar';
  $('cpf-msg').textContent = '';
  $('btn-salvar').lastChild.textContent = 'Salvar inscrição';
  atualizarResumo();
}
function editar(id){
  const i = S.inscricoes.find(x=>x.id===id); if(!i) return;
  fecharModal();
  S.editId = id; S.editEdital = i.edital;
  $('form-edital').textContent = nomeEdital(i.edital);
  CAMPOS_FORM.forEach(k => $('f-'+k).value = i[k]||'');
  setArea(i.area);
  DOCS.forEach(d => $('f-'+d.k).checked = d.k === 'ficha' ? !!(i.ficha && i.fichaAssinada) : !!i[d.k]);
  $('form-titulo').textContent = 'Editar inscrição';
  $('form-numero').textContent = i.numero;
  $('btn-salvar').lastChild.textContent = 'Salvar alterações';
  ir('form'); validarCpfUI(); atualizarResumo();
}
function coletar(){
  const o = { id: S.editId || '' };
  CAMPOS_FORM.concat(['area']).forEach(k => o[k] = $('f-'+k).value);
  DOCS.forEach(d => o[d.k] = $('f-'+d.k).checked);
  o.fichaAssinada = o.ficha;
  return o;
}
function salvar(){
  const o = coletar();
  o.edital = S.editId ? S.editEdital : S.edital;
  if (!o.edital) return toast('Cadastre e selecione um edital em “Editais, áreas e vagas”.', 'erro');
  if (!o.dataEmail) return toast('Informe a data e hora do e-mail.', 'erro');
  if (!o.nome.trim()) return toast('Informe o nome do candidato.', 'erro');
  if (!cpfValido(o.cpf)) return toast('CPF inválido.', 'erro');
  if (!o.email.trim()) return toast('Informe o e-mail do candidato.', 'erro');
  if (!o.area) return toast('Selecione a área.', 'erro');
  if (!o.titulacao) return toast('Informe a titulação.', 'erro');
  if (!o.cursoGraduacao.trim()) { $('f-cursoGraduacao').focus(); return toast('Informe o curso de graduação.', 'erro'); }
  carregando(true); $('btn-salvar').disabled = true;
  rpc('salvarInscricao', o).then(r => {
    S.inscricoes = r.inscricoes; preencherSelectsArea();
    carregando(false); $('btn-salvar').disabled = false;
    const editando = !!S.editId;
    toast(`${editando?'Inscrição atualizada':'Inscrição registrada'}: ${r.numero} — documentação ${r.status.toLowerCase()}`, 'ok');
    if (editando) ir('lista');
    novoFormulario();
    if (!editando) posSalvar(r.id);
  }).catch(e => { $('btn-salvar').disabled = false; erro(e); });
}
function posSalvar(id){
  const i = S.inscricoes.find(x=>x.id===id); if(!i) return;
  abrirModal('Inscrição registrada',
    `<div style="text-align:center;padding:6px 0 10px">
      <div class="badge b-azul" style="font-size:15px;padding:8px 16px">${esc(i.numero)}</div>
      <p style="margin:14px 0 6px"><b>${esc(i.nome)}</b></p><p style="margin:0;color:var(--muted)">${esc(i.area)}</p>
      <p style="margin-top:14px">${badgeStatus(i.status)}</p>
      ${i.pendencias?`<p class="ajuda" style="text-align:left">Pendências: ${esc(i.pendencias)}</p>`:''}
    </div>`,
    [['Fechar','btn-sec','fecharModal()'], ['Enviar confirmação ao candidato','btn-pri',`confirmarEnvio('${i.id}')`]]);
}

/* ======================= LISTA ======================= */
function aplicarFiltros(){
  const q = norm($('q-texto').value.trim()), qd = q.replace(/\D/g,''), a = $('q-area').value, s = $('q-status').value;
  S.filtrados = insc().filter(i =>
    (!q || norm(i.nome).includes(q) || norm(i.numero).includes(q) || (qd.length>=3 && i.cpf.replace(/\D/g,'').includes(qd))) &&
    (!a || i.area===a) && (!s || i.status===s));
  desenharLista();
}
function renderLista(){ aplicarFiltros(); }
function limparFiltros(){ $('q-texto').value=''; $('q-area').value=''; $('q-status').value=''; aplicarFiltros(); }
function recarregar(){
  carregando(true);
  rpc('recarregarTudo').then(d => {
    Object.assign(S, {editais:d.editais, areas:d.areas, inscricoes:d.inscricoes, avaliacoes:d.avaliacoes, recursos:d.recursos||[]});
    preencherEditais(); preencherSelectsArea(); ir(telaAtiva()); carregando(false); toast('Dados atualizados');
  }).catch(erro);
}
function docsMini(i){
  const semPos = i.titulacao === SEM_POS;
  const f = i.ficha && i.fichaAssinada;
  const e = semPos ? 'na' : (i.tituloDiploma && i.tituloHistorico ? 'ok' : 'na');
  return `<div class="docs-mini">
    <span class="${f?'ok':''}" title="Ficha (Anexo I) preenchida e assinada">F</span>
    <span class="${i.diploma?'ok':''}" title="a) Diploma/certificado/declaração">a</span>
    <span class="${i.historico?'ok':''}" title="b) Histórico da graduação">b</span>
    <span class="${i.identidade?'ok':''}" title="c) Identidade com foto">c</span>
    <span class="${i.cpfDoc?'ok':''}" title="d) CPF">d</span>
    <span class="${e}" title="e) Títulos — opcional">e</span></div>`;
}
function desenharLista(){
  const L = S.filtrados.slice().sort((a,b)=> String(a.numero).localeCompare(String(b.numero)));
  $('lista-cont').textContent = `${L.length} candidato(s)` + (L.length!==insc().length ? ` de ${insc().length}` : '');
  $('tb-lista').innerHTML = L.length ? L.map(i => `<tr>
    <td><span class="badge b-cinza">${esc(i.numero)}</span></td>
    <td class="nome-cel"><b>${esc(i.nome)}</b><small>${esc(i.cpf)} · ${esc(i.email)}</small></td>
    <td>${esc(i.area)}<br><small style="color:var(--muted)">${esc(i.titulacao)}</small></td>
    <td>${docsMini(i)}</td>
    <td>${badgeStatus(i.status)}${i.confirmacao?'<br><small style="color:var(--muted)">✓ confirmação enviada</small>':''}</td>
    <td>${badgeSit(situacao(i))}</td>
    <td><div class="acoes">
      <button class="ib" title="Detalhes" onclick="detalhes('${i.id}')">${IC.ver}</button>
      <button class="ib" title="Editar" onclick="editar('${i.id}')">${IC.edit}</button>
      <button class="ib" title="Enviar confirmação" onclick="confirmarEnvio('${i.id}')">${IC.mail}</button>
      <button class="ib perigo" title="Excluir" onclick="confirmarExclusao('${i.id}')">${IC.lixo}</button>
    </div></td></tr>`).join('') : '<tr><td colspan="7" class="vazio">Nenhum candidato encontrado.</td></tr>';
}
function detalhes(id){
  const i = S.inscricoes.find(x=>x.id===id); if(!i) return;
  const s = situacao(i), dd = notaDD(i);
  const docs = DOCS.map(d => {
    const na = d.pos && i.titulacao===SEM_POS;
    return `<li style="padding:4px 0">${na?'<span style="color:#cbd5e1">—</span>':(i[d.k]?'<span style="color:var(--verde)">✔</span>':'<span style="color:var(--vermelho)">✘</span>')} ${d.l!=='F'?d.l+') ':''}${esc(d.t)}${na?' <small style="color:var(--muted)">(não se aplica)</small>':''}</li>`;
  }).join('');
  abrirModal(`${i.numero} — ${i.nome}`,
    `<dl class="det">
      <dt>Etapa / situação</dt><dd>${badgeSit(s)}${s.motivo?`<br><small>${esc(s.motivo)}</small>`:''}</dd>
      <dt>Documentação</dt><dd>${badgeStatus(i.status)}</dd>
      <dt>Homologação</dt><dd>${esc(i.homologacao)}${i.motivo?' — '+esc(i.motivo):''}</dd>
      <dt>Área</dt><dd>${esc(i.area)}</dd>
      <dt>Titulação</dt><dd>${esc(i.titulacao)}</dd>
      <dt>Graduação</dt><dd>${esc(i.cursoGraduacao)||'—'}</dd>
      ${i.cursoEspecializacao?`<dt>Especialização</dt><dd>${esc(i.cursoEspecializacao)}</dd>`:''}
      ${i.cursoMestrado?`<dt>Mestrado</dt><dd>${esc(i.cursoMestrado)}</dd>`:''}
      ${i.cursoDoutorado?`<dt>Doutorado</dt><dd>${esc(i.cursoDoutorado)}</dd>`:''}
      <dt>CPF</dt><dd>${esc(i.cpf)}</dd>
      <dt>Nascimento</dt><dd>${i.nascimento?fmtData(i.nascimento)+(idade(i)!==null?` (${idade(i)} anos)`:''):'—'}</dd>
      <dt>E-mail</dt><dd>${esc(i.email)}</dd>
      <dt>Telefone</dt><dd>${esc(i.telefone)||'—'}</dd>
      <dt>PcD / atendimento</dt><dd>${esc(i.pcd||'—')}${i.atendimento?' · '+esc(i.atendimento):''}</dd>
      <dt>E-mail recebido em</dt><dd>${fmtData(i.dataEmail)}</dd>
      <dt>Prova didática</dt><dd>${dd===null?'—':fmtN(dd)+` (${avalsDe(i.id).length} barema(s))`}</dd>
      ${s.cod==='classificado'?`<dt>Títulos / Nota final</dt><dd>PT ${fmtN(s.pt)} · NF <b>${fmtN(s.nf)}</b></dd>`:''}
      <dt>Confirmação</dt><dd>${i.confirmacao?fmtData(i.confirmacao):'Não enviada'}</dd>
      <dt>Registrado</dt><dd>${fmtData(i.criadoEm)} · ${esc(i.criadoPor)}</dd>
      ${i.atualizadoEm?`<dt>Atualizado</dt><dd>${fmtData(i.atualizadoEm)} · ${esc(i.atualizadoPor)}</dd>`:''}
    </dl>
    <p style="font-weight:600;margin:18px 0 6px">Documentos (item 4.2)</p><ul style="list-style:none;padding:0;margin:0">${docs}</ul>`,
    [['Fechar','btn-sec','fecharModal()'], ['Editar','btn-pri',`editar('${i.id}')`]]);
}
function confirmarEnvio(id){
  const i = S.inscricoes.find(x=>x.id===id); if(!i) return;
  abrirModal('Enviar confirmação de recebimento',
    `<p>Será enviado um e-mail para <b>${esc(i.email)}</b> confirmando o recebimento da inscrição <b>${esc(i.numero)}</b> (${esc(i.area)}).</p>
     ${i.pendencias?`<p>O e-mail informará os itens obrigatórios não identificados:</p><ul>${i.pendencias.split('; ').map(p=>`<li>${esc(p)}</li>`).join('')}</ul>`:'<p>A documentação obrigatória está completa.</p>'}
     ${i.confirmacao?`<p class="ajuda">Atenção: uma confirmação já foi enviada em ${fmtData(i.confirmacao)}.</p>`:''}`,
    [['Cancelar','btn-sec','fecharModal()'], ['Enviar e-mail','btn-pri',`enviar('${i.id}')`]]);
}
function enviar(id){
  fecharModal(); carregando(true);
  rpc('enviarConfirmacao', id).then(l => { S.inscricoes = l; ir(telaAtiva()); carregando(false); toast('Confirmação enviada', 'ok'); }).catch(erro);
}
function confirmarExclusao(id){
  const i = S.inscricoes.find(x=>x.id===id); if(!i) return;
  abrirModal('Excluir inscrição',
    `<p>Excluir a inscrição <b>${esc(i.numero)}</b> de <b>${esc(i.nome)}</b>?</p><p class="ajuda">A linha e os baremas da prova didática deste candidato serão removidos da planilha (a ação fica registrada na aba Histórico).</p>`,
    [['Cancelar','btn-sec','fecharModal()'], ['Excluir','btn-perigo',`excluir('${i.id}')`]]);
}
function excluir(id){
  fecharModal(); carregando(true);
  rpc('excluirInscricao', id).then(d => { S.inscricoes = d.inscricoes; S.avaliacoes = d.avaliacoes; S.recursos = d.recursos||[]; ir(telaAtiva()); carregando(false); toast('Inscrição excluída'); }).catch(erro);
}

/* ======================= HOMOLOGAÇÃO ======================= */
function renderHomologacao(){
  const a = $('h-area').value;
  const L = insc().filter(i => !a || i.area===a).sort((x,y)=> x.area.localeCompare(y.area) || norm(x.nome).localeCompare(norm(y.nome)));
  const c = k => L.filter(i=>i.homologacao===k).length;
  $('h-resumo').innerHTML = `<span class="badge b-ok">${c('Deferida')} deferida(s)</span><span class="badge b-elim">${c('Indeferida')} indeferida(s)</span><span class="badge b-cinza">${c('Pendente')} pendente(s)</span>`;
  $('tb-homolog').innerHTML = L.length ? L.map(i => `<tr data-id="${i.id}">
    <td><span class="badge b-cinza">${esc(i.numero)}</span></td>
    <td class="nome-cel"><b>${esc(i.nome)}</b><small>Graduação: ${esc(i.cursoGraduacao)||'—'}${i.titulacao && i.titulacao!=='Somente graduação' ? ' · '+esc(i.titulacao) : ''}</small></td>
    <td>${esc(i.area)}</td>
    <td>${badgeStatus(i.status)}${i.pendencias?`<br><small style="color:var(--muted)">${esc(i.pendencias)}</small>`:''}</td>
    <td><select class="inp h-sel" onchange="this.closest('tr').querySelector('.h-mot').style.visibility=this.value==='Indeferida'?'visible':'hidden'">
      ${['Pendente','Deferida','Indeferida'].map(o=>`<option ${i.homologacao===o?'selected':''}>${o}</option>`).join('')}</select></td>
    <td><input class="inp h-mot" value="${esc(i.motivo)}" placeholder="Ex.: formação não atende à habilitação mínima (item 4.6)" style="visibility:${i.homologacao==='Indeferida'?'visible':'hidden'}"></td>
  </tr>`).join('') : '<tr><td colspan="6" class="vazio">Nenhuma inscrição neste edital/área.</td></tr>';
}
function sugerirHomologacao(){
  let n = 0;
  document.querySelectorAll('#tb-homolog tr[data-id]').forEach(tr => {
    const i = S.inscricoes.find(x=>x.id===tr.dataset.id), sel = tr.querySelector('.h-sel'), mot = tr.querySelector('.h-mot');
    if (sel.value !== 'Pendente') return;
    if (i.status === 'Completa') { sel.value = 'Deferida'; mot.value=''; }
    else { sel.value = 'Indeferida'; mot.value = 'Ausência de documento obrigatório do item 4.2 (item 4.5): ' + i.pendencias; }
    mot.style.visibility = sel.value==='Indeferida' ? 'visible' : 'hidden';
    n++;
  });
  toast(n ? `${n} sugestão(ões) preenchida(s). Revise e clique em Salvar homologação.` : 'Não há inscrições pendentes de homologação.');
}
function salvarHomologacao(){
  const lista = [];
  let semMotivo = false;
  document.querySelectorAll('#tb-homolog tr[data-id]').forEach(tr => {
    const h = tr.querySelector('.h-sel').value, m = tr.querySelector('.h-mot').value.trim();
    if (h === 'Indeferida' && !m) semMotivo = true;
    lista.push({id: tr.dataset.id, campos: {homologacao: h, motivo: h==='Indeferida' ? m : ''}});
  });
  if (!lista.length) return;
  if (semMotivo) return toast('Informe o motivo de todas as inscrições indeferidas.', 'erro');
  carregando(true);
  rpc('salvarCampos', lista, 'Homologação').then(l => { S.inscricoes = l; renderHomologacao(); carregando(false); toast('Homologação salva', 'ok'); }).catch(erro);
}

/* ======================= SORTEIO ======================= */
function renderSorteio(){
  const a = $('s-area').value, ao = areaObj(a);
  const pontos = ao ? String(ao.pontos||'').split('\n').filter(Boolean) : [];
  $('s-pontos').innerHTML = pontos.map((p,ix)=>`<option value="${esc((ix+1)+'. '+p.replace(/^\d+[.)-]\s*/,''))}">`).join('');
  $('s-ponto').value = ao ? ao.pontoSorteado : '';
  const L = insc().filter(i => i.area===a && i.homologacao==='Deferida')
    .sort((x,y)=> (Number(x.ordem)||999)-(Number(y.ordem)||999) || norm(x.nome).localeCompare(norm(y.nome)));
  $('tb-sorteio').innerHTML = L.length ? L.map(i => `<tr data-id="${i.id}">
    <td><input class="inp s-ordem" type="number" min="1" value="${esc(i.ordem)}"></td>
    <td class="nome-cel"><b>${esc(i.nome)}</b><small>${esc(i.numero)}</small></td>
    <td>${triSelect('s-pres', i.sorteioPresente)}</td>
    <td>${triSelect('s-tit', i.titulosEntregues)}</td>
    <td><input class="inp s-hora" type="time" value="${esc(i.horario)}"></td>
  </tr>`).join('') : `<tr><td colspan="5" class="vazio">${a ? 'Nenhuma inscrição deferida nesta área. Faça a homologação primeiro.' : 'Cadastre as áreas do edital.'}</td></tr>`;
}
function salvarPonto(){
  const a = $('s-area').value; if (!a) return;
  carregando(true);
  rpc('salvarPontoSorteado', S.edital, a, $('s-ponto').value).then(ar => { S.areas = ar; carregando(false); toast('Ponto sorteado salvo', 'ok'); }).catch(erro);
}
function salvarSorteio(){
  const lista = [], ordens = [];
  document.querySelectorAll('#tb-sorteio tr[data-id]').forEach(tr => {
    const o = tr.querySelector('.s-ordem').value;
    if (o) ordens.push(o);
    lista.push({id: tr.dataset.id, campos: {ordem: o, sorteioPresente: tr.querySelector('.s-pres').value,
      titulosEntregues: tr.querySelector('.s-tit').value, horario: tr.querySelector('.s-hora').value}});
  });
  if (!lista.length) return;
  if (new Set(ordens).size !== ordens.length) return toast('Há números de ordem repetidos.', 'erro');
  carregando(true);
  rpc('salvarCampos', lista, 'Sorteio').then(l => { S.inscricoes = l; renderSorteio(); carregando(false); toast('Sorteio salvo', 'ok'); }).catch(erro);
}

/* ======================= PROVA DIDÁTICA ======================= */
function renderDidatica(){
  const a = $('d-area').value, ao = areaObj(a);
  $('d-ponto').innerHTML = ao && ao.pontoSorteado ? `Ponto sorteado: <b>${esc(ao.pontoSorteado)}</b>` : 'Ponto sorteado ainda não informado (tela Sorteio).';
  const L = insc().filter(i => i.area===a && i.homologacao==='Deferida' && i.sorteioPresente!=='Não')
    .sort((x,y)=> (Number(x.ordem)||999)-(Number(y.ordem)||999) || norm(x.nome).localeCompare(norm(y.nome)));
  $('tb-didatica').innerHTML = L.length ? L.map(i => {
    const av = avalsDe(i.id), dd = notaDD(i), s = situacao(i);
    return `<tr data-id="${i.id}">
      <td>${i.ordem?`<b>${esc(i.ordem)}º</b>`:'—'}</td>
      <td class="nome-cel"><b>${esc(i.nome)}</b><small>${esc(i.numero)}${i.horario?' · '+esc(i.horario):''}</small></td>
      <td>${triSelect('d-pres', i.didaticaPresente)}</td>
      <td>${triSelect('d-plano', i.planoEntregue)}</td>
      <td>${triSelect('d-tempo', i.tempoOk)}</td>
      <td>${av.length ? av.map(x=>`<small style="display:block">${esc(x.avaliador)}: <b>${fmtN(x.total)}</b></small>`).join('') : '<small style="color:var(--muted)">nenhum</small>'}</td>
      <td class="nota">${fmtN(dd)}</td>
      <td>${badgeSit(s)}</td>
      <td><button class="btn btn-sec" style="padding:7px 12px" onclick="abrirBarema('${i.id}')">${IC.barema} Barema</button></td>
    </tr>`;
  }).join('') : `<tr><td colspan="9" class="vazio">Nenhum candidato apto nesta área (precisa estar deferido e não ausente no sorteio).</td></tr>`;
}
function salvarDidatica(){
  const lista = [];
  document.querySelectorAll('#tb-didatica tr[data-id]').forEach(tr => {
    lista.push({id: tr.dataset.id, campos: {didaticaPresente: tr.querySelector('.d-pres').value,
      planoEntregue: tr.querySelector('.d-plano').value, tempoOk: tr.querySelector('.d-tempo').value}});
  });
  if (!lista.length) return;
  carregando(true);
  rpc('salvarCampos', lista, 'Prova didática — requisitos').then(l => { S.inscricoes = l; renderDidatica(); carregando(false); toast('Informações salvas', 'ok'); }).catch(erro);
}
let baremaCand = null, baremaEdit = null;
function abrirBarema(id, avId){
  const i = S.inscricoes.find(x=>x.id===id); if(!i) return;
  baremaCand = id;
  const av = avalsDe(id), ed = avId ? av.find(x=>x.id===avId) : null;
  baremaEdit = ed ? ed.id : null;
  const hoje = agoraISO().slice(0,10);
  const linhas = g => BAREMA.filter(b=>b.g===g).map(b => `<tr><td>${esc(b.t)}</td><td class="max">${String(b.max).replace('.',',')}</td>
    <td><input class="inp b-nota" data-k="${b.k}" data-max="${b.max}" type="number" step="0.1" min="0" max="${b.max}" value="${ed?ed.notas[b.k]:''}" oninput="somarBarema()"></td></tr>`).join('');
  abrirModal(`Barema — ${i.nome}`, `
    <p class="ajuda" style="margin-top:0">${esc(i.numero)} · ${esc(i.area)} · Anexo III. Média atual: <b>${fmtN(notaDD(i))}</b></p>
    ${av.length ? `<table class="tab" style="margin-bottom:16px"><thead><tr><th>Avaliador(a)</th><th>Plano (A)</th><th>Aula (B)</th><th>Total</th><th></th></tr></thead><tbody>
      ${av.map(x=>`<tr${x.id===baremaEdit?' style="background:var(--verde-claro)"':''}><td>${esc(x.avaliador)}</td><td>${fmtN(x.a)}</td><td>${fmtN(x.b)}</td><td class="nota">${fmtN(x.total)}</td>
        <td><div class="acoes"><button class="ib" title="Editar" onclick="abrirBarema('${id}','${x.id}')">${IC.edit}</button><button class="ib perigo" title="Excluir" onclick="excluirBarema('${x.id}')">${IC.lixo}</button></div></td></tr>`).join('')}
      </tbody></table>` : ''}
    <p style="font-weight:700;margin:0 0 10px">${ed ? 'Editando barema de '+esc(ed.avaliador) : 'Novo barema'}</p>
    <div class="linha c2">
      <div class="campo"><label class="rot">Avaliador(a) <span class="obrig">*</span></label><input class="inp" id="b-avaliador" value="${ed?esc(ed.avaliador):''}" placeholder="Nome do membro da banca"></div>
      <div class="campo"><label class="rot">Data</label><input class="inp" id="b-data" type="date" value="${ed?esc(ed.data):hoje}"></div>
    </div>
    <div class="linha c2">
      <div class="campo"><label class="rot">Início da aula</label><input class="inp" id="b-inicio" type="time" value="${ed?esc(ed.inicio):''}" oninput="checarTempo()"></div>
      <div class="campo"><label class="rot">Término da aula</label><input class="inp" id="b-fim" type="time" value="${ed?esc(ed.fim):''}" oninput="checarTempo()"><div class="ajuda" id="b-tempo-msg"></div></div>
    </div>
    <table class="barema-tab">
      <thead><tr><th>Critério</th><th class="max">Máx.</th><th>Nota</th></tr></thead>
      <tbody><tr class="grupo"><td colspan="3">1. Plano de aula</td></tr>${linhas('A')}
      <tr class="grupo"><td colspan="3">2. Avaliação da aula</td></tr>${linhas('B')}</tbody>
      <tfoot><tr><td>Subtotal A (plano) · Subtotal B (aula)</td><td></td><td id="b-sub">0 · 0</td></tr>
      <tr><td>TOTAL (A + B)</td><td class="max">100</td><td id="b-total" class="nota">0</td></tr></tfoot>
    </table>
    <div class="campo" style="margin-top:12px"><label class="rot">Observações</label><textarea class="inp" id="b-obs">${ed?esc(ed.obs):''}</textarea></div>`,
    [['Fechar','btn-sec','fecharModal()'], [ed?'Salvar alterações':'Salvar barema','btn-pri','salvarBarema()']], 'lg');
  somarBarema(); checarTempo();
}
function somarBarema(){
  let a = 0, b = 0, inval = false;
  document.querySelectorAll('.b-nota').forEach(inp => {
    const v = Number(String(inp.value).replace(',','.')) || 0, max = Number(inp.dataset.max);
    const fora = inp.value !== '' && (v < 0 || v > max);
    inp.style.borderColor = fora ? 'var(--vermelho)' : '';
    if (fora) inval = true;
    if (inp.dataset.k.startsWith('p_')) a += v; else b += v;
  });
  $('b-sub').textContent = `${fmtN(r2(a))} · ${fmtN(r2(b))}`;
  $('b-total').textContent = fmtN(r2(a+b));
  $('b-total').style.color = inval ? 'var(--vermelho)' : (a+b >= NOTA_MIN ? 'var(--verde-esc)' : 'var(--ambar)');
}
function checarTempo(){
  const i = $('b-inicio').value, f = $('b-fim').value, m = $('b-tempo-msg');
  if (!i || !f) { m.textContent = ''; return; }
  const min = (+f.slice(0,2)*60 + +f.slice(3)) - (+i.slice(0,2)*60 + +i.slice(3));
  m.innerHTML = (min < 30 || min > 40) ? `<span style="color:var(--vermelho)">${min} min — fora do intervalo de 30 a 40 min (item 5.9)</span>` : `${min} min`;
}
function salvarBarema(){
  const notas = {};
  let falta = null;
  document.querySelectorAll('.b-nota').forEach(inp => { notas[inp.dataset.k] = inp.value; if (inp.value === '' && !falta) falta = inp; });
  if (!$('b-avaliador').value.trim()) return toast('Informe o nome do(a) avaliador(a).', 'erro');
  if (falta) { falta.focus(); return toast('Preencha todas as notas do barema.', 'erro'); }
  const av = { id: baremaEdit || '', inscricao: baremaCand, avaliador: $('b-avaliador').value, data: $('b-data').value,
    inicio: $('b-inicio').value, fim: $('b-fim').value, obs: $('b-obs').value, notas };
  carregando(true);
  rpc('salvarAvaliacao', av).then(l => { S.avaliacoes = l; carregando(false); toast('Barema salvo', 'ok'); renderDidatica(); abrirBarema(baremaCand); }).catch(erro);
}
function excluirBarema(avId){
  const x = S.avaliacoes.find(a=>a.id===avId); if (!x) return;
  abrirModal('Excluir barema', `<p>Excluir o barema de <b>${esc(x.avaliador)}</b> (total ${fmtN(x.total)})?</p>`,
    [['Cancelar','btn-sec',`abrirBarema('${baremaCand}')`], ['Excluir','btn-perigo',`confirmarExcluirBarema('${avId}')`]]);
}
function confirmarExcluirBarema(avId){
  carregando(true);
  rpc('excluirAvaliacao', avId).then(l => { S.avaliacoes = l; carregando(false); toast('Barema excluído'); renderDidatica(); abrirBarema(baremaCand); }).catch(erro);
}

/* ======================= PROVA DE TÍTULOS ======================= */
function renderTitulos(){
  const a = $('t-area').value;
  const L = insc().filter(i => i.area===a && situacao(i).cod==='classificado')
    .sort((x,y)=> norm(x.nome).localeCompare(norm(y.nome)));
  $('tb-titulos').innerHTML = L.length ? L.map(i => `<tr data-id="${i.id}">
      <td class="nome-cel"><b>${esc(i.nome)}</b><small>${esc(i.numero)} · ${esc(i.titulacao)}</small></td>
      <td class="nota">${fmtN(notaDD(i))}</td>
      <td>${triSelect('t-ent', i.titulosEntregues, 'onchange="recalcTitulo(this)"')}</td>
      <td><input class="inp t-exp" type="number" min="0" step="1" value="${esc(i.expMeses)}" oninput="recalcTitulo(this)"></td>
      <td>${TIT.map(t=>`<label class="chk" style="margin-right:10px"><input type="checkbox" class="t-tit" data-k="${t.k}" ${i[t.k]?'checked':''} onchange="recalcTitulo(this)">${t.t} (${t.p})</label>`).join('')}</td>
      <td class="nota t-pt"></td><td class="nota t-nf"></td>
    </tr>`).join('') : '<tr><td colspan="7" class="vazio">Nenhum candidato aprovado na prova didática (média ≥ 60) nesta área.</td></tr>';
  document.querySelectorAll('#tb-titulos tr[data-id]').forEach(tr => recalcTitulo(tr.firstElementChild));
}
function lerLinhaTitulo(tr){
  const o = { titulosEntregues: tr.querySelector('.t-ent').value, expMeses: tr.querySelector('.t-exp').value };
  tr.querySelectorAll('.t-tit').forEach(c => o[c.dataset.k] = c.checked);
  return o;
}
function recalcTitulo(el){
  const tr = el.closest('tr'), i = S.inscricoes.find(x=>x.id===tr.dataset.id);
  const o = Object.assign({}, i, lerLinhaTitulo(tr));
  const pt = notaPT(o), dd = notaDD(i);
  tr.querySelector('.t-pt').textContent = fmtN(pt);
  tr.querySelector('.t-nf').textContent = fmtN(r2((dd*PESO_DD + pt*PESO_PT)/10));
  const exp = Number(o.expMeses)||0;
  tr.querySelector('.t-exp').title = exp > EXP_MAX ? `Limitado a ${EXP_MAX} pontos` : '';
}
function salvarTitulos(){
  const lista = [];
  document.querySelectorAll('#tb-titulos tr[data-id]').forEach(tr => lista.push({id: tr.dataset.id, campos: lerLinhaTitulo(tr)}));
  if (!lista.length) return;
  carregando(true);
  rpc('salvarCampos', lista, 'Prova de títulos').then(l => { S.inscricoes = l; renderTitulos(); carregando(false); toast('Prova de títulos salva', 'ok'); }).catch(erro);
}

/* ======================= EDITAIS E ÁREAS ======================= */
let editaisTmp = [], areasTmp = [];
function renderAreasEdit(){
  editaisTmp = S.editais.map(e => Object.assign({_salvo:true}, e));
  desenharEditais();
  const tem = S.editais.length > 0;
  $('card-areas').style.display = tem ? '' : 'none';
  $('card-areas-bloq').style.display = tem ? 'none' : '';
  areasTmp = areasEd().map(a => Object.assign({}, a));
  desenharAreas();
}
function desenharEditais(){
  $('editais-edit').innerHTML = editaisTmp.length ? editaisTmp.map((e,ix) => {
    const trava = e._salvo && S.inscricoes.some(i=>i.edital===e.numero);
    return `<div class="area-bloco edital-bloco"><div class="edital-linha" style="margin:0">
    <div><label class="rot">Nº do edital</label><input class="inp" value="${esc(e.numero)}" oninput="editaisTmp[${ix}].numero=this.value" placeholder="45/2026" ${trava?'readonly title="Edital com inscrições: o número não pode ser alterado"':''}></div>
    <div><label class="rot">Descrição</label><input class="inp" value="${esc(e.descricao)}" oninput="editaisTmp[${ix}].descricao=this.value" placeholder="Ex.: Professor substituto — Informática e Agronomia"></div>
    <div><label class="rot">Ativo</label><select class="inp" onchange="editaisTmp[${ix}].ativo=this.value==='1'"><option value="1" ${e.ativo?'selected':''}>Sim</option><option value="0" ${!e.ativo?'selected':''}>Não</option></select></div>
    <div><label class="rot">&nbsp;</label><button class="ib perigo" title="Remover" onclick="editaisTmp.splice(${ix},1);desenharEditais()">${IC.lixo}</button></div></div>
    <div class="linha2">
      <div><label class="rot">Data do edital (por extenso)</label><input class="inp" value="${esc(e.data||'')}" oninput="editaisTmp[${ix}].data=this.value" placeholder="24 de abril de 2026"></div>
      <div><label class="rot">Portaria da comissão</label><input class="inp" value="${esc(e.portaria||'')}" oninput="editaisTmp[${ix}].portaria=this.value" placeholder="Portaria 32/2026 - BJL-GAB/BJL-DG/RET/IFBAIANO, de 9 de abril de 2026"></div>
    </div></div>`;
  }).join('') : '<div class="vazio">Nenhum edital cadastrado. Clique em “+ Adicionar edital”.</div>';
}
function addEdital(){ editaisTmp.push({numero:'',descricao:'',ativo:true,data:'',portaria:''}); desenharEditais(); const ins=$('editais-edit').querySelectorAll('.edital-linha input'); ins[ins.length-2].focus(); }
function salvarEditaisUI(){
  const lista = editaisTmp.map(e => ({numero:String(e.numero||'').trim(), descricao:e.descricao, ativo:e.ativo, data:e.data||'', portaria:e.portaria||''}));
  if (lista.some(e => !e.numero)) return toast('Informe o número de todos os editais (ou remova a linha vazia).', 'erro');
  const antigos = S.editais.map(e => e.numero);
  carregando(true);
  rpc('salvarEditais', lista).then(r => {
    S.editais = r.editais; S.areas = r.areas;
    const novos = S.editais.filter(e => antigos.indexOf(e.numero) < 0);
    if (novos.length) S.edital = novos[novos.length-1].numero;
    else if (!S.editais.some(e => e.numero === S.edital)) S.edital = (S.editais[0]||{}).numero || '';
    guardar('pss_edital', S.edital);
    preencherEditais(); preencherSelectsArea(); novoFormulario(); renderAreasEdit();
    carregando(false); toast(novos.length ? 'Edital salvo. Agora cadastre as áreas e vagas dele.' : 'Editais salvos', 'ok');
  }).catch(erro);
}
function desenharAreas(){
  $('areas-edit').innerHTML = areasTmp.length ? areasTmp.map((a,ix) => `<div class="area-bloco">
    <div class="area-linha" style="margin:0">
      <div><label class="rot">Área</label><input class="inp" value="${esc(a.nome)}" oninput="areasTmp[${ix}].nome=this.value" placeholder="Ex.: Informática"></div>
      <div><label class="rot">Vagas</label><input class="inp" type="number" min="0" value="${a.vagas}" oninput="areasTmp[${ix}].vagas=this.value"></div>
      <div><label class="rot">Ativa</label><select class="inp" onchange="areasTmp[${ix}].ativa=this.value==='1'"><option value="1" ${a.ativa?'selected':''}>Sim</option><option value="0" ${!a.ativa?'selected':''}>Não</option></select></div>
      <div><label class="rot">&nbsp;</label><button class="ib perigo" title="Remover área" onclick="areasTmp.splice(${ix},1);desenharAreas()">${IC.lixo}</button></div>
    </div>
    <textarea class="inp" placeholder="Pontos da prova didática (Anexo II) — um por linha" oninput="areasTmp[${ix}].pontos=this.value">${esc(a.pontos||'')}</textarea>
  </div>`).join('') : '<div class="vazio">Nenhuma área cadastrada neste edital.</div>';
}
function addArea(){
  if (!S.edital) return toast('Salve um edital primeiro.', 'erro');
  areasTmp.push({nome:'',vagas:1,ativa:true,pontos:''}); desenharAreas();
  const ins = $('areas-edit').querySelectorAll('.area-bloco input:not([type=number])'); ins[ins.length-1].focus();
}
function salvarAreasUI(){
  if (!S.edital) return toast('Selecione o edital das vagas.', 'erro');
  carregando(true);
  rpc('salvarAreas', S.edital, areasTmp).then(a => { S.areas = a; preencherSelectsArea(); renderAreasEdit(); carregando(false); toast('Áreas salvas para o ' + nomeEdital(S.edital), 'ok'); }).catch(erro);
}

/* ======================= RESULTADOS / DOCUMENTOS SUAP ======================= */
const ETAPAS_REC = ['Homologação das inscrições','Prova de desempenho didático','Prova de títulos'];
const DOC_TIPOS = {
  homologacao: {fase:true,  titulo: f => `HOMOLOGAÇÃO ${f} DAS INSCRIÇÕES`, objeto: f => `a Homologação ${cap(f)} das Inscrições referentes`},
  sorteio:     {fase:false, titulo: () => 'RESULTADO DO SORTEIO DOS PONTOS E DA ORDEM DE APRESENTAÇÃO DA PROVA DE DESEMPENHO DIDÁTICO', objeto: () => 'o Resultado do Sorteio dos Pontos e da Ordem de Apresentação da Prova de Desempenho Didático referente'},
  provas:      {fase:true,  titulo: f => `RESULTADO ${f} DA PROVA DE DESEMPENHO DIDÁTICO E DA PROVA DE TÍTULOS`, objeto: f => `o Resultado ${cap(f)} da Prova de Desempenho Didático e da Prova de Títulos referente`},
  didatica:    {fase:true,  titulo: f => `RESULTADO ${f} DA PROVA DE DESEMPENHO DIDÁTICO`, objeto: f => `o Resultado ${cap(f)} da Prova de Desempenho Didático referente`},
  titulos:     {fase:true,  titulo: f => `RESULTADO ${f} DA PROVA DE TÍTULOS`, objeto: f => `o Resultado ${cap(f)} da Prova de Títulos referente`},
  recursos:    {fase:false, titulo: (f,e) => `RESULTADO DA ANÁLISE DOS RECURSOS — ${e.toUpperCase()}`, objeto: (f,e) => `o Resultado da Análise dos Recursos interpostos contra a etapa de ${e} referente`},
  final:       {fase:true,  titulo: f => f === 'FINAL' ? 'RESULTADO FINAL' : 'RESULTADO PRELIMINAR DA CLASSIFICAÇÃO', objeto: f => f === 'FINAL' ? 'o Resultado Final referente' : 'o Resultado Preliminar da Classificação referente'},
  inscritos:   {fase:false, titulo: () => 'RELAÇÃO DE INSCRIÇÕES RECEBIDAS', objeto: () => 'a Relação de Inscrições Recebidas referente'}
};
function cap(s){ s = String(s||'').toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); }
function ajustarFiltrosRel(){
  const t = $('r-tipo').value;
  $('r-fase-box').style.display = DOC_TIPOS[t].fase ? '' : 'none';
  $('r-etapa-box').style.display = t === 'recursos' ? '' : 'none';
}
function listaE(arr){ return arr.length <= 1 ? (arr[0]||'') : arr.slice(0,-1).join(', ') + ' e ' + arr[arr.length-1]; }
function editalExtenso(){
  const e = S.editais.find(x => x.numero === S.edital) || {numero:S.edital};
  const num = e.data ? String(e.numero).replace(/\/\d{4}$/, '') : e.numero;
  return 'Edital nº ' + num + (e.data ? ', de ' + e.data : '');
}

/* --- blocos HTML com estilo inline (o editor do SUAP não aceita <style>) --- */
const SU = {
  p:  (html, al) => `<p style="text-align:${al||'justify'}; margin:0 0 10px 0; line-height:1.5;">${html}</p>`,
  sub: t => `<p style="text-align:left; margin:18px 0 6px 0;"><strong>${t}</strong></p>`,
  tab: (cols, linhas, vazio) => {
    const th = cols.map(c => `<th style="border:1px solid #000000; padding:6px 8px; background-color:#e7e6e6; text-align:center; vertical-align:middle; width:${c.w}%;"><strong>${c.t}</strong></th>`).join('');
    const tr = linhas.length ? linhas.map(l => '<tr>' + l.map((v,ix) =>
      `<td style="border:1px solid #000000; padding:6px 8px; text-align:${cols[ix].al||'center'}; vertical-align:middle;">${v}</td>`).join('') + '</tr>').join('')
      : `<tr><td colspan="${cols.length}" style="border:1px solid #000000; padding:6px 8px; text-align:center;">${vazio||'Não há candidatos nesta condição.'}</td></tr>`;
    return `<table border="1" cellpadding="6" cellspacing="0" style="width:100%; border-collapse:collapse; margin:0 0 14px 0; font-size:10pt;"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table>`;
  }
};
const sitTxt = (forte, detalhe) => `<strong>${forte}</strong>${detalhe ? `<br><span style="font-size:9pt;">${esc(detalhe)}</span>` : ''}`;

function montarDocumento(){
  const tipo = $('r-tipo').value, a = $('r-area').value, fase = $('r-fase').value.toUpperCase(), etapa = $('r-etapa').value;
  const def = DOC_TIPOS[tipo];
  const base = insc().filter(i => !a || i.area === a);
  const areas = Array.from(new Set(base.map(i=>i.area))).sort((x,y)=>x.localeCompare(y));
  const nomesAr = (a ? [a] : (areas.length ? areas : nomesAreas()));
  const ed = S.editais.find(x => x.numero === S.edital) || {};
  const porNome = (x,y) => norm(x.nome).localeCompare(norm(y.nome));
  const avisos = [];

  let h = '';
  h += SU.p(`<strong>${def.titulo(fase, etapa)}</strong>`, 'center');
  h += SU.p(`PROCESSO SELETIVO SIMPLIFICADO PARA CONTRATAÇÃO DE<br>PROFESSOR(A)&nbsp;SUBSTITUTO(A) DE ${esc(listaE(nomesAr).toUpperCase())}`, 'center');
  h += SU.p(`CAMPUS BOM JESUS DA LAPA — ${esc(editalExtenso().toUpperCase())}`, 'center');
  h += '<p>&nbsp;</p>';
  h += SU.p(`A Comissão responsável pelo Processo Seletivo Simplificado para contratação de Professor(a)&nbsp;Substituto(a) de ${esc(listaE(nomesAr))} no âmbito do Instituto Federal Baiano – Campus Bom Jesus da Lapa${ed.portaria ? ', constituída pela ' + esc(ed.portaria) : ''}, torna ${def.objeto(fase, etapa).startsWith('a ') ? 'pública' : 'público'} ${esc(def.objeto(fase, etapa))} ao ${esc(editalExtenso())}.`);
  h += '<p>&nbsp;</p>';

  const multi = areas.length > 1;
  if (!areas.length) h += SU.p('Não há inscrições para os filtros escolhidos.', 'center');

  areas.forEach(ar => {
    const g = base.filter(i => i.area === ar), ao = areaObj(ar);
    if (multi || tipo === 'final' || tipo === 'sorteio') h += SU.sub(`ÁREA: ${esc(ar.toUpperCase())}${ao ? ` — ${ao.vagas} VAGA(S)` : ''}`);

    if (tipo === 'homologacao') {
      const pend = g.filter(i => i.homologacao === 'Pendente').length;
      if (pend) avisos.push(`${ar}: ${pend} inscrição(ões) ainda pendente(s) de homologação não aparecem no documento.`);
      h += SU.tab([{t:'CANDIDATOS(AS)',w:45},{t:'CPF',w:20},{t:'SITUAÇÃO DA INSCRIÇÃO',w:35}],
        g.filter(i => i.homologacao !== 'Pendente').sort(porNome).map(i => [esc(i.nome), mascararCpf(i.cpf),
          i.homologacao === 'Deferida' ? sitTxt('DEFERIDA') : sitTxt('INDEFERIDA', i.motivo)]));

    } else if (tipo === 'sorteio') {
      h += SU.p(`<strong>Ponto sorteado:</strong> ${esc(ao && ao.pontoSorteado || 'não informado')}`, 'left');
      const pres = g.filter(i => i.homologacao === 'Deferida' && i.sorteioPresente === 'Sim').sort((x,y)=>(Number(x.ordem)||999)-(Number(y.ordem)||999));
      const aus = g.filter(i => i.homologacao === 'Deferida' && i.sorteioPresente === 'Não').sort(porNome);
      const semInfo = g.filter(i => i.homologacao === 'Deferida' && !i.sorteioPresente).length;
      if (semInfo) avisos.push(`${ar}: ${semInfo} candidato(s) deferido(s) sem presença no sorteio informada.`);
      h += SU.tab([{t:'ORDEM',w:12},{t:'CANDIDATO(A)',w:48},{t:'CPF',w:20},{t:'HORÁRIO',w:20}],
        pres.map(i => [`${esc(i.ordem)||'—'}º`, esc(i.nome), mascararCpf(i.cpf), esc(i.horario)||'—']));
      if (aus.length) {
        h += SU.p('<strong>Candidatos(as) ausentes no sorteio — desclassificados(as) conforme o item 5.6 do edital:</strong>', 'left');
        h += SU.tab([{t:'CANDIDATO(A)',w:60},{t:'CPF',w:40}], aus.map(i => [esc(i.nome), mascararCpf(i.cpf)]));
      }

    } else if (tipo === 'provas' || tipo === 'didatica' || tipo === 'titulos') {
      const L = g.filter(i => i.homologacao === 'Deferida').map(i => ({i, s:situacao(i), dd:notaDD(i)}))
        .filter(x => tipo === 'titulos' ? x.s.cod === 'classificado' : (x.dd !== null || x.s.elim))
        .sort((x,y) => (tipo === 'titulos' ? (y.s.pt - x.s.pt) : ((y.dd||0) - (x.dd||0))) || porNome(x.i, y.i));
      const pendentes = g.filter(i => i.homologacao === 'Deferida' && situacao(i).cod === 'aguardando').length;
      if (pendentes) avisos.push(`${ar}: ${pendentes} candidato(s) ainda sem nota lançada.`);
      if (tipo === 'didatica') {
        h += SU.tab([{t:'CANDIDATO(A)',w:40},{t:'CPF',w:18},{t:'NOTA',w:12},{t:'SITUAÇÃO',w:30}],
          L.map(x => [esc(x.i.nome), mascararCpf(x.i.cpf), fmtN(x.dd),
            x.s.cod === 'classificado' ? sitTxt('CLASSIFICADO(A)') : sitTxt('ELIMINADO(A)', x.s.motivo)]));
      } else if (tipo === 'titulos') {
        h += SU.tab([{t:'CANDIDATO(A)',w:34},{t:'CPF',w:16},{t:'EXPERIÊNCIA',w:12},{t:'TITULAÇÃO',w:12},{t:'TOTAL',w:12},{t:'OBSERVAÇÃO',w:14}],
          L.map(x => { const sem = x.i.titulosEntregues === 'Não';
            const exp = sem ? 0 : Math.min(Number(x.i.expMeses)||0, EXP_MAX);
            const tit = sem ? 0 : Math.min(TIT.reduce((s,t)=>s+(x.i[t.k]?t.p:0),0), TIT_MAX);
            return [esc(x.i.nome), mascararCpf(x.i.cpf), fmtN(exp), fmtN(tit), `<strong>${fmtN(x.s.pt)}</strong>`, sem ? 'Títulos não entregues (item 6.8)' : '—']; }));
      } else {
        h += SU.tab([{t:'CANDIDATO(A)',w:34},{t:'CPF',w:16},{t:'PROVA DIDÁTICA',w:13},{t:'PROVA DE TÍTULOS',w:13},{t:'SITUAÇÃO',w:24}],
          L.map(x => [esc(x.i.nome), mascararCpf(x.i.cpf), fmtN(x.dd), x.s.cod === 'classificado' ? fmtN(x.s.pt) : '—',
            x.s.cod === 'classificado' ? sitTxt('CLASSIFICADO(A)') : sitTxt('ELIMINADO(A)', x.s.motivo)]));
      }

    } else if (tipo === 'recursos') {
      const R = S.recursos.filter(r => r.edital === S.edital && r.etapa === etapa)
        .map(r => ({r, i: S.inscricoes.find(x => x.id === r.inscricao)})).filter(x => x.i && x.i.area === ar)
        .sort((x,y) => porNome(x.i, y.i));
      const pend = R.filter(x => x.r.decisao === 'Pendente').length;
      if (pend) avisos.push(`${ar}: ${pend} recurso(s) ainda pendente(s) de decisão.`);
      h += SU.tab([{t:'CANDIDATO(A)',w:32},{t:'CPF',w:16},{t:'RESULTADO',w:16},{t:'FUNDAMENTAÇÃO',w:36,al:'justify'}],
        R.filter(x => x.r.decisao !== 'Pendente').map(x => [esc(x.i.nome), mascararCpf(x.i.cpf), `<strong>${esc(x.r.decisao.toUpperCase())}</strong>`, esc(x.r.fundamentacao)]),
        'Não houve interposição de recursos nesta área.');

    } else if (tipo === 'final') {
      const c = classificar(g.filter(i => i.homologacao === 'Deferida'));
      const pend = c.outros.filter(x => !x.s.elim).length;
      if (pend) avisos.push(`${ar}: ${pend} candidato(s) ainda sem todas as etapas concluídas.`);
      h += SU.tab([{t:'CLASSIFICAÇÃO',w:13},{t:'CANDIDATO(A)',w:33},{t:'CPF',w:16},{t:'DD',w:11},{t:'PT',w:11},{t:'NOTA FINAL',w:16}],
        c.classificados.map(x => [`<strong>${x.pos}º</strong>`, esc(x.i.nome), mascararCpf(x.i.cpf), fmtN(x.s.dd), fmtN(x.s.pt), `<strong>${fmtN(x.s.nf)}</strong>`]),
        'Não há candidatos classificados nesta área.');
      const fora = c.outros.filter(x => x.s.elim).sort((x,y) => porNome(x.i, y.i));
      if (fora.length) {
        h += SU.p('<strong>Candidatos(as) não classificados(as):</strong>', 'left');
        h += SU.tab([{t:'CANDIDATO(A)',w:45},{t:'CPF',w:20},{t:'SITUAÇÃO',w:35}], fora.map(x => [esc(x.i.nome), mascararCpf(x.i.cpf), sitTxt('ELIMINADO(A)', x.s.motivo)]));
      }

    } else if (tipo === 'inscritos') {
      h += SU.tab([{t:'Nº',w:8},{t:'Nº INSCRIÇÃO',w:18},{t:'CANDIDATO(A)',w:38},{t:'CPF',w:18},{t:'RECEBIDA EM',w:18}],
        g.slice().sort(porNome).map((i,ix) => [ix+1, esc(i.numero), esc(i.nome), mascararCpf(i.cpf), fmtData(i.dataEmail)]));
    }
  });

  if (tipo === 'final' || tipo === 'provas') {
    h += SU.p('<span style="font-size:9pt;">DD = Prova de Desempenho Didático; PT = Prova de Títulos. Nota Final: NF = (DD × 7 + PT × 3) ÷ 10 (item 8.1). Critérios de desempate conforme o item 8.2 do edital.</span>');
  }
  if (DOC_TIPOS[tipo].fase && fase === 'PRELIMINAR') {
    h += SU.p('Caberá recurso contra este resultado preliminar, no prazo previsto no cronograma (Anexo VI), por meio do formulário do Anexo V, enviado ao endereço eletrônico indicado no edital.');
  }
  h += '<p>&nbsp;</p>';
  h += SU.p(`Bom Jesus da Lapa – BA, ${new Date().toLocaleDateString('pt-BR', {day:'numeric', month:'long', year:'numeric'})}.`, 'right');
  h += '<p>&nbsp;</p>';
  h += SU.p('<strong>Comissão do Processo Seletivo Simplificado</strong>', 'center');
  return { html: h, avisos };
}

let ultimoDoc = '';
function gerarRelatorio(){
  if (!S.edital) return toast('Selecione um edital.', 'erro');
  const d = montarDocumento();
  ultimoDoc = d.html;
  $('relatorio-conteudo').innerHTML =
    (d.avisos.length ? `<div class="aviso ambar nao-imprime">${d.avisos.map(esc).join('<br>')}</div>` : '') +
    `<div class="doc-suap">${d.html}</div>`;
  $('r-codigo').value = d.html;
  $('r-codigo-box').style.display = '';
}
function copiarTexto(txt, html){
  if (html && navigator.clipboard && window.ClipboardItem) {
    return navigator.clipboard.write([new ClipboardItem({'text/html': new Blob([html], {type:'text/html'}), 'text/plain': new Blob([txt], {type:'text/plain'})})]);
  }
  if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(txt);
  return Promise.reject(new Error('sem clipboard'));
}
function copiarHTML(){
  if (!ultimoDoc) gerarRelatorio();
  if (!ultimoDoc) return;
  copiarTexto(ultimoDoc).then(() => toast('Código HTML copiado. No SUAP, abra o modo "Código-fonte" do editor e cole.', 'ok'))
    .catch(() => { const t = $('r-codigo'); t.focus(); t.select(); toast('Selecionei o código: pressione Ctrl+C para copiar.'); });
}
function copiarFormatado(){
  if (!ultimoDoc) gerarRelatorio();
  if (!ultimoDoc) return;
  copiarTexto(ultimoDoc, ultimoDoc).then(() => toast('Documento copiado com formatação. Cole direto no editor do SUAP (Ctrl+V).', 'ok'))
    .catch(() => copiarHTML());
}

/* ======================= RECURSOS ======================= */
function renderRecursos(){
  const e = $('rc-etapa').value;
  const L = S.recursos.filter(r => r.edital === S.edital && (!e || r.etapa === e))
    .map(r => ({r, i: S.inscricoes.find(x => x.id === r.inscricao)})).filter(x => x.i)
    .sort((x,y) => String(y.r.data).localeCompare(String(x.r.data)));
  const cor = d => d === 'Deferido' ? 'b-ok' : d === 'Indeferido' ? 'b-elim' : d === 'Pendente' ? 'b-cinza' : 'b-pend';
  $('tb-recursos').innerHTML = L.length ? L.map(x => `<tr>
    <td class="nome-cel"><b>${esc(x.i.nome)}</b><small>${esc(x.i.numero)} · ${esc(x.i.area)}</small></td>
    <td>${esc(x.r.etapa)}</td>
    <td style="white-space:nowrap">${fmtData(x.r.data)||'—'}</td>
    <td style="max-width:320px"><small>${esc(x.r.solicitacao)||'—'}</small></td>
    <td><span class="badge ${cor(x.r.decisao)}">${esc(x.r.decisao)}</span></td>
    <td><div class="acoes"><button class="ib" title="Editar" onclick="abrirRecurso('${x.r.id}')">${IC.edit}</button>
      <button class="ib perigo" title="Excluir" onclick="confirmarExcluirRecurso('${x.r.id}')">${IC.lixo}</button></div></td>
  </tr>`).join('') : '<tr><td colspan="6" class="vazio">Nenhum recurso registrado neste edital.</td></tr>';
}
function abrirRecurso(id){
  const r = id ? S.recursos.find(x => x.id === id) : {etapa: $('rc-etapa').value || ETAPAS_REC[0], data: agoraISO().slice(0,10), decisao:'Pendente'};
  if (!r) return;
  const cands = insc().slice().sort((x,y) => norm(x.nome).localeCompare(norm(y.nome)));
  abrirModal(id ? 'Editar recurso' : 'Registrar recurso', `
    <div class="campo"><label class="rot">Candidato(a) <span class="obrig">*</span></label>
      <select class="inp" id="rc-cand"><option value="">Selecione…</option>${cands.map(i => `<option value="${i.id}" ${r.inscricao===i.id?'selected':''}>${esc(i.nome)} — ${esc(i.numero)} (${esc(i.area)})</option>`).join('')}</select></div>
    <div class="linha c2">
      <div class="campo"><label class="rot">Etapa contestada <span class="obrig">*</span></label>
        <select class="inp" id="rc-etp">${ETAPAS_REC.map(e => `<option ${r.etapa===e?'selected':''}>${e}</option>`).join('')}</select></div>
      <div class="campo"><label class="rot">Recebido em</label><input class="inp" id="rc-data" type="date" value="${esc(r.data)}"></div>
    </div>
    <div class="campo"><label class="rot">Solicitação (resumo do pedido do candidato)</label><textarea class="inp" id="rc-sol">${esc(r.solicitacao||'')}</textarea></div>
    <div class="campo"><label class="rot">Decisão da comissão</label>
      <select class="inp" id="rc-dec">${['Pendente','Deferido','Parcialmente deferido','Indeferido'].map(d => `<option ${r.decisao===d?'selected':''}>${d}</option>`).join('')}</select></div>
    <div class="campo"><label class="rot">Fundamentação da decisão (sai no documento do SUAP)</label><textarea class="inp" id="rc-fund" placeholder="Ex.: Recurso deferido. O(a) candidato(a) apresentou a ficha de inscrição assinada no prazo (item 4.2).">${esc(r.fundamentacao||'')}</textarea></div>
    <p class="ajuda">Se o recurso for deferido, corrija também a etapa correspondente (homologação, barema ou títulos): os resultados finais usam os dados atualizados. Item 6.11: não se aceitam novos documentos em recurso contra a prova de títulos.</p>`,
    [['Cancelar','btn-sec','fecharModal()'], ['Salvar recurso','btn-pri',`salvarRecursoUI('${id||''}')`]]);
}
function salvarRecursoUI(id){
  const r = { id: id || '', inscricao: $('rc-cand').value, etapa: $('rc-etp').value, data: $('rc-data').value,
    solicitacao: $('rc-sol').value, decisao: $('rc-dec').value, fundamentacao: $('rc-fund').value };
  if (!r.inscricao) return toast('Selecione o candidato.', 'erro');
  if (r.decisao !== 'Pendente' && !r.fundamentacao.trim()) return toast('Informe a fundamentação da decisão.', 'erro');
  carregando(true);
  rpc('salvarRecurso', r).then(l => { S.recursos = l; fecharModal(); renderRecursos(); carregando(false); toast('Recurso salvo', 'ok'); }).catch(erro);
}
function confirmarExcluirRecurso(id){
  const r = S.recursos.find(x => x.id === id); if (!r) return;
  abrirModal('Excluir recurso', `<p>Excluir este recurso (${esc(r.etapa)})?</p>`,
    [['Cancelar','btn-sec','fecharModal()'], ['Excluir','btn-perigo',`excluirRecursoUI('${id}')`]]);
}
function excluirRecursoUI(id){
  fecharModal(); carregando(true);
  rpc('excluirRecurso', id).then(l => { S.recursos = l; renderRecursos(); carregando(false); toast('Recurso excluído'); }).catch(erro);
}

/* ======================= REGISTRO DO MÓDULO ======================= */
registrarModulo({
  id: 'pss',
  nome: 'Processo Seletivo',
  descricao: 'Professor substituto: inscrições, homologação, provas, recursos e resultados',
  icone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/></svg>',
  topo: '<label class="sel-edital"><span>Edital</span><select id="sel-edital" onchange="trocarEdital(this.value)"></select></label>',
  menu: [
    {grupo:'Inscrições'},
    {tela:'painel', rotulo:'Painel', icone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>'},
    {tela:'form', rotulo:'Nova inscrição', icone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>'},
    {tela:'lista', rotulo:'Candidatos', icone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>'},
    {grupo:'Avaliação'},
    {tela:'homologacao', rotulo:'Homologação', icone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>'},
    {tela:'sorteio', rotulo:'Sorteio', icone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg>'},
    {tela:'didatica', rotulo:'Prova didática', icone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>'},
    {tela:'titulos', rotulo:'Prova de títulos', icone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/></svg>'},
    {tela:'recursos', rotulo:'Recursos', icone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M12 7v4M12 14h.01"/></svg>'},
    {tela:'resultados', rotulo:'Resultados', icone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>'},
    {grupo:'Gestão'},
    {tela:'areas', rotulo:'Editais, áreas e vagas', icone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>'}
  ],
  telas: {
    painel: { titulo:'Painel', sub:'Visão geral do processo seletivo do edital selecionado', render: () => renderPainel() },
    form: { titulo:'Registrar inscrição', sub:'Confira o e-mail do candidato e marque os documentos anexados' },
    lista: { titulo:'Candidatos', sub:'Consulta, edição e acompanhamento das inscrições', render: () => renderLista() },
    homologacao: { titulo:'Homologação das inscrições', sub:'Deferimento ou indeferimento conforme itens 4.4 a 4.6', render: () => renderHomologacao() },
    sorteio: { titulo:'Sorteio', sub:'Ponto, ordem de apresentação, presença e entrega de títulos', render: () => renderSorteio() },
    didatica: { titulo:'Prova de desempenho didático', sub:'Barema do Anexo III por avaliador — média ≥ 60 para classificar', render: () => renderDidatica() },
    titulos: { titulo:'Prova de títulos', sub:'Barema do Anexo IV — experiência e titulação', render: () => renderTitulos() },
    recursos: { titulo:'Recursos', sub:'Registro dos recursos (Anexo V) e decisões da comissão', render: () => renderRecursos() },
    resultados: { titulo:'Resultados e relatórios', sub:'Documentos para conferência, publicação, impressão ou PDF', render: () => ajustarFiltrosRel() },
    areas: { titulo:'Editais, áreas e vagas', sub:'Cadastre o edital e, em seguida, as áreas e vagas dele', render: () => renderAreasEdit() }
  },
  inicial: 'painel',
  abrir: pssAbrir,
  aoClicarMenu: t => { if (t === 'form' && S.editId) novoFormulario(); },
  html: `
      <!-- ===== PAINEL ===== -->
      <section class="tela" id="tela-painel">
        <div class="grid-kpi">
          <div class="card kpi"><div class="kpi-ic ic-azul"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16v16H4z"/><path d="m4 7 8 6 8-6"/></svg></div><div><b id="k-total">0</b><span>Inscrições registradas</span></div></div>
          <div class="card kpi"><div class="kpi-ic ic-ambar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5M12 16h.01"/></svg></div><div><b id="k-pend">0</b><span>Com documentação pendente</span></div></div>
          <div class="card kpi"><div class="kpi-ic ic-verde"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg></div><div><b id="k-def">0</b><span>Inscrições deferidas</span></div></div>
          <div class="card kpi"><div class="kpi-ic ic-cinza"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg></div><div><b id="k-class">0</b><span>Classificados até agora</span></div></div>
        </div>
        <div class="grid-2">
          <div class="card">
            <div class="card-cab"><h3>Situação por área</h3></div>
            <div class="tab-wrap"><table class="tab"><thead><tr><th>Área</th><th>Vagas</th><th>Inscritos</th><th>Deferidas</th><th>Classificados</th></tr></thead><tbody id="tb-areas-resumo"></tbody></table></div>
          </div>
          <div class="card">
            <div class="card-cab"><h3>Últimos registros</h3><button class="btn btn-sec" onclick="ir('lista')">Ver todos</button></div>
            <div class="tab-wrap"><table class="tab"><tbody id="tb-ultimos"></tbody></table></div>
          </div>
        </div>
      </section>

      <!-- ===== FORMULÁRIO ===== -->
      <section class="tela" id="tela-form">
        <div class="form-grid">
          <div>
            <div class="card secao"><div class="card-corpo">
              <div class="secao-tit"><span class="num">1</span><h3>Recebimento do e-mail</h3></div>
              <div class="linha c2">
                <div class="campo"><label class="rot">Data e hora do e-mail <span class="obrig">*</span></label><input type="datetime-local" class="inp" id="f-dataEmail"><div class="ajuda">Item 4.14: se o candidato enviar mais de um e-mail, vale o mais recente — edite a inscrição existente.</div></div>
              </div>
            </div></div>

            <div class="card secao"><div class="card-corpo">
              <div class="secao-tit"><span class="num">2</span><h3>Dados do candidato (Anexo I)</h3></div>
              <div class="campo"><label class="rot">Nome completo <span class="obrig">*</span></label><input class="inp" id="f-nome" placeholder="Como consta na ficha de inscrição"></div>
              <div class="linha c3">
                <div class="campo"><label class="rot">CPF <span class="obrig">*</span></label><input class="inp" id="f-cpf" placeholder="000.000.000-00" maxlength="14" inputmode="numeric"><div class="ajuda" id="cpf-msg"></div></div>
                <div class="campo"><label class="rot">Data de nascimento</label><input class="inp" id="f-nascimento" type="date"><div class="ajuda">Usada no desempate (item 8.2).</div></div>
                <div class="campo"><label class="rot">Telefone</label><input class="inp" id="f-telefone" placeholder="(77) 90000-0000" maxlength="15" inputmode="numeric"></div>
              </div>
              <div class="linha c2">
                <div class="campo"><label class="rot">E-mail <span class="obrig">*</span></label><input class="inp" id="f-email" type="email" placeholder="email@exemplo.com"></div>
                <div class="campo"><label class="rot">Área do processo seletivo <span class="obrig">*</span></label><select class="inp" id="f-area"></select></div>
              </div>
              <div class="linha c3">
                <div class="campo"><label class="rot">Maior titulação <span class="obrig">*</span></label>
                  <select class="inp" id="f-titulacao"><option value="">Selecione…</option><option>Somente graduação</option><option>Especialização</option><option>Mestrado</option><option>Doutorado</option></select></div>
                <div class="campo"><label class="rot">Pessoa com deficiência</label><select class="inp" id="f-pcd"><option value="">—</option><option>Não</option><option>Sim</option></select></div>
                <div class="campo"><label class="rot">Atendimento específico (item 4.9)</label><input class="inp" id="f-atendimento" placeholder="Se solicitado, descreva"></div>
              </div>
            </div></div>

            <div class="card secao"><div class="card-corpo">
              <div class="secao-tit"><span class="num">3</span><h3>Formação acadêmica</h3></div>
              <div class="campo"><label class="rot">Curso de graduação <span class="obrig">*</span></label><input class="inp" id="f-cursoGraduacao" placeholder="Ex.: Licenciatura em Computação"><div class="ajuda">Confira com a habilitação mínima exigida para a área (item 2 do edital).</div></div>
              <div class="linha c3">
                <div class="campo"><label class="rot">Especialização</label><input class="inp" id="f-cursoEspecializacao" placeholder="Nome do curso (opcional)"></div>
                <div class="campo"><label class="rot">Mestrado</label><input class="inp" id="f-cursoMestrado" placeholder="Nome do curso (opcional)"></div>
                <div class="campo"><label class="rot">Doutorado</label><input class="inp" id="f-cursoDoutorado" placeholder="Nome do curso (opcional)"></div>
              </div>
            </div></div>

            <div class="card secao"><div class="card-corpo">
              <div class="secao-tit"><span class="num">4</span><h3>Documentos anexados (item 4.2)</h3></div>
              <div id="lista-docs"></div>
            </div></div>
          </div>

          <div class="resumo">
            <div class="card"><div class="card-corpo">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
                <h3 style="font-size:15px" id="form-titulo">Nova inscrição</h3>
                <span class="badge b-cinza" id="form-numero">—</span>
              </div>
              <p class="ajuda" id="form-edital" style="margin:-4px 0 12px"></p>
              <div class="status-box pend" id="status-box"><b id="status-txt">Pendente</b><span id="status-sub"></span></div>
              <div style="display:flex;justify-content:space-between;font-size:12.5px;color:var(--muted)"><span>Documentos obrigatórios</span><span id="prog-txt">0/5</span></div>
              <div class="barra"><div id="prog-barra" style="width:0"></div></div>
              <p style="font-weight:600;font-size:13px;margin:16px 0 4px">Pendências</p>
              <ul class="pend-lista" id="pend-lista"></ul>
              <p class="ajuda" id="titulos-info" style="margin-top:10px"></p>
              <div class="form-acoes">
                <button class="btn btn-pri" id="btn-salvar" onclick="salvar()" style="flex:1;justify-content:center"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/></svg>Salvar inscrição</button>
                <button class="btn btn-sec" onclick="novoFormulario()">Limpar</button>
              </div>
            </div></div>
          </div>
        </div>
      </section>

      <!-- ===== LISTA ===== -->
      <section class="tela" id="tela-lista">
        <div class="card">
          <div class="filtros">
            <div><label class="rot">Pesquisar</label><input class="inp" id="q-texto" placeholder="Nome, CPF ou nº de inscrição"></div>
            <div><label class="rot">Área</label><select class="inp" id="q-area"></select></div>
            <div><label class="rot">Documentação</label><select class="inp" id="q-status"><option value="">Todas</option><option>Completa</option><option>Pendente</option></select></div>
            <button class="btn btn-pri" onclick="aplicarFiltros()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>Pesquisar</button>
            <button class="btn btn-sec" onclick="limparFiltros()">Limpar</button>
          </div>
          <div class="card-cab"><span style="color:var(--muted)" id="lista-cont">0 candidatos</span>
            <div style="display:flex;gap:8px"><button class="btn btn-sec" onclick="recarregar()">Atualizar</button><button class="btn btn-pri" onclick="ir('form');novoFormulario()">+ Nova inscrição</button></div></div>
          <div class="tab-wrap"><table class="tab">
            <thead><tr><th>Nº</th><th>Candidato</th><th>Área</th><th>Documentos</th><th>Documentação</th><th>Etapa atual</th><th style="text-align:right">Ações</th></tr></thead>
            <tbody id="tb-lista"></tbody>
          </table></div>
        </div>
        <p class="ajuda" style="margin-top:10px">Legenda: <b>F</b> ficha (Anexo I) preenchida e assinada · <b>a</b> diploma/certificado/declaração · <b>b</b> histórico · <b>c</b> identidade · <b>d</b> CPF · <b>e</b> títulos (opcional, item 4.5).</p>
      </section>

      <!-- ===== HOMOLOGAÇÃO ===== -->
      <section class="tela" id="tela-homologacao">
        <div class="aviso">Itens 4.4 a 4.6: a inscrição só é formalizada com todos os documentos do item 4.2 (a alínea “e” não elimina). Indefira também quando a formação não atender à habilitação mínima da área (item 2 do edital). Use <b>Sugerir pela documentação</b> para preencher as que ainda estão pendentes e revise antes de salvar.</div>
        <div class="card">
          <div class="barra-tela">
            <div><label class="rot">Área</label><select class="inp" id="h-area" onchange="renderHomologacao()"></select></div>
            <div class="espaco"></div>
            <div class="resumo-chips" id="h-resumo"></div>
            <button class="btn btn-sec" onclick="sugerirHomologacao()">Sugerir pela documentação</button>
            <button class="btn btn-pri" onclick="salvarHomologacao()">Salvar homologação</button>
          </div>
          <div class="tab-wrap"><table class="tab">
            <thead><tr><th>Nº</th><th>Candidato</th><th>Área</th><th>Documentação</th><th style="width:150px">Homologação</th><th>Motivo do indeferimento</th></tr></thead>
            <tbody id="tb-homolog"></tbody>
          </table></div>
        </div>
      </section>

      <!-- ===== SORTEIO ===== -->
      <section class="tela" id="tela-sorteio">
        <div class="aviso">Itens 5.4 a 5.6 e 6.2: no sorteio define-se o ponto (tema) e a ordem de apresentação. Quem não comparecer é desclassificado. Os títulos são entregues no mesmo momento — quem não entregar recebe nota zero na Prova de Títulos (item 6.8). Só aparecem inscrições <b>deferidas</b>.</div>
        <div class="card">
          <div class="barra-tela">
            <div><label class="rot">Área</label><select class="inp" id="s-area" onchange="renderSorteio()"></select></div>
            <div style="min-width:320px;flex:1"><label class="rot">Ponto sorteado (Anexo II)</label><input class="inp" id="s-ponto" list="s-pontos" placeholder="Escolha ou digite o ponto sorteado"><datalist id="s-pontos"></datalist></div>
            <button class="btn btn-sec" onclick="salvarPonto()">Salvar ponto</button>
            <button class="btn btn-pri" onclick="salvarSorteio()">Salvar sorteio</button>
          </div>
          <div class="tab-wrap"><table class="tab">
            <thead><tr><th style="width:90px">Ordem</th><th>Candidato</th><th style="width:150px">Presente no sorteio</th><th style="width:150px">Entregou títulos</th><th style="width:130px">Horário da aula</th></tr></thead>
            <tbody id="tb-sorteio"></tbody>
          </table></div>
        </div>
      </section>

      <!-- ===== PROVA DIDÁTICA ===== -->
      <section class="tela" id="tela-didatica">
        <div class="aviso">Itens 5.7 a 5.13 e Anexo III: cada membro da banca lança um barema (0 a 100). A nota é a <b>média aritmética</b> dos avaliadores; abaixo de 60 o candidato é eliminado. Também elimina: faltar à prova, não entregar o plano de aula (3 vias) ou não cumprir o tempo de 30 a 40 minutos.</div>
        <div class="card">
          <div class="barra-tela">
            <div><label class="rot">Área</label><select class="inp" id="d-area" onchange="renderDidatica()"></select></div>
            <div class="espaco"><p class="ajuda" id="d-ponto" style="margin:0 0 10px"></p></div>
            <button class="btn btn-pri" onclick="salvarDidatica()">Salvar presença e requisitos</button>
          </div>
          <div class="tab-wrap"><table class="tab">
            <thead><tr><th>Ordem</th><th>Candidato</th><th style="width:120px">Compareceu</th><th style="width:120px">Plano (3 vias)</th><th style="width:120px">Tempo 30–40 min</th><th>Baremas</th><th>Média (DD)</th><th>Situação</th><th></th></tr></thead>
            <tbody id="tb-didatica"></tbody>
          </table></div>
        </div>
      </section>

      <!-- ===== PROVA DE TÍTULOS ===== -->
      <section class="tela" id="tela-titulos">
        <div class="aviso">Itens 6.1 a 6.8 e Anexo IV: só participam os aprovados na prova didática (≥ 60). Experiência docente na Educação Básica ou Superior: <b>1 ponto por mês, até 48</b>. Titulação: Doutorado 30, Mestrado 15, Especialização 5, Aperfeiçoamento (180–360 h) 2 — <b>somadas até 52</b>. Estágios e bolsas não contam como experiência (item 4.7.2).</div>
        <div class="card">
          <div class="barra-tela">
            <div><label class="rot">Área</label><select class="inp" id="t-area" onchange="renderTitulos()"></select></div>
            <div class="espaco"></div>
            <button class="btn btn-pri" onclick="salvarTitulos()">Salvar prova de títulos</button>
          </div>
          <div class="tab-wrap"><table class="tab">
            <thead><tr><th>Candidato</th><th>DD</th><th style="width:130px">Entregou títulos</th><th style="width:110px">Meses de docência</th><th>Titulação comprovada</th><th>PT</th><th>Nota final</th></tr></thead>
            <tbody id="tb-titulos"></tbody>
          </table></div>
        </div>
      </section>

      <!-- ===== RESULTADOS ===== -->
      <section class="tela" id="tela-resultados">
        <div class="card nao-imprime" style="margin-bottom:16px">
          <div class="barra-tela" style="border:0">
            <div style="min-width:300px"><label class="rot">Documento</label><select class="inp" id="r-tipo" onchange="ajustarFiltrosRel()">
              <option value="homologacao">Homologação das inscrições</option>
              <option value="recursos">Resultado dos recursos</option>
              <option value="sorteio">Resultado do sorteio (ponto e ordem)</option>
              <option value="provas">Resultado da prova didática e da prova de títulos</option>
              <option value="didatica">Resultado da prova didática</option>
              <option value="titulos">Resultado da prova de títulos</option>
              <option value="final">Resultado final (classificação)</option>
              <option value="inscritos">Relação de inscrições recebidas (interno)</option>
            </select></div>
            <div style="min-width:180px"><label class="rot">Área</label><select class="inp" id="r-area"></select></div>
            <div style="min-width:140px" id="r-fase-box"><label class="rot">Fase</label><select class="inp" id="r-fase"><option>Preliminar</option><option>Final</option></select></div>
            <div style="min-width:220px;display:none" id="r-etapa-box"><label class="rot">Etapa do recurso</label><select class="inp" id="r-etapa"><option>Homologação das inscrições</option><option>Prova de desempenho didático</option><option>Prova de títulos</option></select></div>
            <button class="btn btn-pri" onclick="gerarRelatorio()">Gerar</button>
            <button class="btn btn-sec" onclick="copiarHTML()" title="Copia o código para colar no modo Código-fonte do editor do SUAP">Copiar código HTML</button>
            <button class="btn btn-sec" onclick="copiarFormatado()" title="Copia o documento formatado para colar direto no editor">Copiar formatado</button>
            <button class="btn btn-sec" onclick="window.print()">Imprimir / PDF</button>
          </div>
        </div>
        <div class="aviso nao-imprime">O documento sai sem cabeçalho e rodapé, porque o SUAP já inclui brasão, ofício, data e assinatura eletrônica. Cadastre a <b>data do edital</b> e a <b>portaria da comissão</b> em “Editais, áreas e vagas” para completar o texto. No SUAP, abra o botão <b>Código-fonte</b> do editor e cole o código HTML, ou use “Copiar formatado” e cole direto no texto.</div>
        <div class="card"><div class="card-corpo" id="relatorio-conteudo"><div class="vazio">Escolha o documento e clique em <b>Gerar</b>.</div></div></div>
        <div class="card nao-imprime" id="r-codigo-box" style="display:none;margin-top:16px"><div class="card-cab"><h3>Código HTML para o SUAP</h3><button class="btn btn-pri" onclick="copiarHTML()">Copiar código</button></div>
          <div class="card-corpo"><textarea class="inp codigo" id="r-codigo" readonly></textarea></div></div>
      </section>

      <!-- ===== RECURSOS ===== -->
      <section class="tela" id="tela-recursos">
        <div class="aviso">Itens 4.11, 5.16, 6.10, 6.11 e 7.2 e Anexo V: recursos são enviados por e-mail no prazo do cronograma. Registre cada recurso e a decisão da comissão. O documento <b>Resultado dos recursos</b> (tela Resultados) é gerado a partir daqui.</div>
        <div class="card">
          <div class="barra-tela">
            <div><label class="rot">Etapa</label><select class="inp" id="rc-etapa" onchange="renderRecursos()"><option value="">Todas</option><option>Homologação das inscrições</option><option>Prova de desempenho didático</option><option>Prova de títulos</option></select></div>
            <div class="espaco"></div>
            <button class="btn btn-pri" onclick="abrirRecurso()">+ Registrar recurso</button>
          </div>
          <div class="tab-wrap"><table class="tab">
            <thead><tr><th>Candidato</th><th>Etapa</th><th>Recebido em</th><th>Solicitação</th><th>Decisão</th><th></th></tr></thead>
            <tbody id="tb-recursos"></tbody>
          </table></div>
        </div>
      </section>

      <!-- ===== EDITAIS E ÁREAS ===== -->
      <section class="tela" id="tela-areas">
        <div class="card" style="max-width:900px;margin-bottom:20px">
          <div class="card-cab"><h3>1. Editais</h3><button class="btn btn-sec" onclick="addEdital()">+ Adicionar edital</button></div>
          <div class="card-corpo">
            <div id="editais-edit"></div>
            <div class="form-acoes"><button class="btn btn-pri" onclick="salvarEditaisUI()">Salvar editais</button></div>
            <p class="ajuda">Número ex.: <b>45/2026</b>. Data por extenso ex.: <b>24 de abril de 2026</b>. Portaria ex.: <b>Portaria 32/2026 - BJL-GAB/BJL-DG/RET/IFBAIANO, de 9 de abril de 2026</b>. Edital com inscrições não pode ser removido; marque como inativo quando encerrar.</p>
          </div>
        </div>
        <div class="card" style="max-width:900px" id="card-areas">
          <div class="card-cab"><h3>2. Áreas e vagas</h3><button class="btn btn-sec" onclick="addArea()">+ Adicionar área</button></div>
          <div class="card-corpo">
            <div class="sel-edital-area"><label for="a-edital">Edital das vagas</label><select class="inp" id="a-edital" onchange="trocarEdital(this.value)"></select></div>
            <div id="areas-edit"></div>
            <div class="form-acoes"><button class="btn btn-pri" onclick="salvarAreasUI()">Salvar áreas</button></div>
            <p class="ajuda">Cadastre os pontos do Anexo II (um por linha) para escolher o ponto sorteado na tela Sorteio. Áreas inativas não aparecem em nova inscrição.</p>
          </div>
        </div>
        <div class="card" style="max-width:900px;display:none" id="card-areas-bloq">
          <div class="vazio">Salve um edital acima para liberar o cadastro de áreas e vagas.</div>
        </div>
      </section>`
});
