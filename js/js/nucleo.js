/* =====================================================================
   NÚCLEO DO SISTEMA — login, sessão, módulos, navegação e utilitários.
   Cada módulo fica em js/<modulo>.js e se registra com registrarModulo().
   ===================================================================== */

const SISTEMA = {
  nome: 'Sistema de Gestão',
  sub: 'IF Baiano — Campus Bom Jesus da Lapa',
  /* Endereço da implantação do Apps Script (termina em /exec). */
  API_URL: 'https://script.google.com/macros/s/AKfycbwabcb77nv2KRimXwcXCmsr7lZwULBCHkdfebaYKDAaHdKJCmN2HrByj8redCEZQX0/exec'
};

/* ======================= UTILITÁRIOS ======================= */
const $ = id => document.getElementById(id);
const esc = s => String(s==null?'':s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const r2 = x => Math.round(x*100)/100;
const fmtN = x => (x===null||x===undefined||x==='') ? '—' : Number(x).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const fmtR = x => (x===null||x===undefined||x==='' || isNaN(Number(x))) ? '—' : Number(x).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
function fmtData(iso){
  const m = String(iso||'').match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
  return m ? `${m[3]}/${m[2]}/${m[1]}${m[4]?' '+m[4]+':'+m[5]:''}` : '';
}
function agoraISO(){
  const d = new Date(), p = n => String(n).padStart(2,'0');
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
function norm(s){ return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(); }
function guardar(k, v){ try { localStorage.setItem(k, v); } catch(e) {} }
function lerGuardado(k){ try { return localStorage.getItem(k) || ''; } catch(e) { return ''; } }

const IC = {
  ver:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
  edit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  mail:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16v16H4z"/><path d="m4 7 8 6 8-6"/></svg>',
  lixo:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>',
  barema:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 12h6M9 16h4"/></svg>',
  mais:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>',
  planilha:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/></svg>',
  modulos:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
  usuarios:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  cadeado:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>'
};

/* ======================= COMUNICAÇÃO COM O SERVIDOR ======================= */
let TOKEN = lerSessao();
function lerSessao(){ try { return sessionStorage.getItem('pss_tk') || ''; } catch(e) { return ''; } }
const DENTRO_DO_GOOGLE = typeof google !== 'undefined' && google.script && google.script.run;
function rpc(fn, ...args){
  const a = fn === 'entrar' ? args : [TOKEN].concat(args);
  if (DENTRO_DO_GOOGLE) {
    return new Promise((res, rej) => google.script.run.withSuccessHandler(res).withFailureHandler(rej)[fn](...a));
  }
  return fetch(SISTEMA.API_URL, {
    method: 'POST', redirect: 'follow', credentials: 'omit',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ fn: fn, args: a })
  })
  .then(r => { if (!r.ok) throw new Error('Falha de comunicação com o servidor (' + r.status + ').'); return r.json(); })
  .catch(e => { if (e instanceof SyntaxError || e instanceof TypeError) throw new Error('Não foi possível conectar ao servidor. Verifique a internet e o endereço da implantação.'); throw e; })
  .then(j => { if (!j.ok) throw new Error(j.erro); return j.data; });
}

/* ======================= AVISOS, CARREGANDO E MODAL ======================= */
function carregando(on){ $('carregando').classList.toggle('on', on); }
let tTimer;
function toast(msg, tipo){
  const t = $('toast'); t.textContent = msg; t.className = 'toast on ' + (tipo||'');
  clearTimeout(tTimer); tTimer = setTimeout(()=> t.className='toast', 4500);
}
function erro(e){
  carregando(false);
  const msg = String(e && e.message || e).replace(/^Error:\s*/,'');
  if (msg.indexOf('SESSAO_EXPIRADA') >= 0) { mostrarLogin('Sua sessão expirou. Entre novamente.'); return; }
  if (msg.indexOf('SEM_PERMISSAO') >= 0) { toast(msg.replace(/^SEM_PERMISSAO:\s*/,''), 'erro'); abrirInicio(); return; }
  toast(msg, 'erro');
}
function abrirModal(tit, corpo, botoes, tam){
  $('modal-caixa').className = 'modal' + (tam ? ' ' + tam : '');
  $('modal-tit').textContent = tit; $('modal-corpo').innerHTML = corpo;
  $('modal-rod').innerHTML = (botoes||[]).map(b => `<button class="btn ${b[1]}" onclick="${b[2]}">${esc(b[0])}</button>`).join('');
  $('modal').classList.add('aberto');
}
function fecharModal(){ $('modal').classList.remove('aberto'); }

/* ======================= MÓDULOS ======================= */
/*
  registrarModulo({
    id, nome, descricao, icone,          // id igual ao do servidor (Nucleo.gs → MODULOS)
    html,                                // telas do módulo (<section class="tela" id="tela-...">)
    topo,                                // HTML opcional no canto direito do topo (ex.: seletor de edital)
    menu: [{grupo:'Título'}, {tela:'painel', rotulo:'Painel', icone:'<svg…>'}],
    telas: { painel: {titulo, sub, render} },
    inicial: 'painel',
    abrir(),                             // carrega os dados (pode devolver uma Promise)
    aoClicarMenu(tela)                   // opcional
  })
*/
const MODULOS_JS = {};
function registrarModulo(def){ MODULOS_JS[def.id] = def; }

const SESSAO = { usuario: null, modulos: [], todosModulos: [] };
let MOD = null;

function modulosDoUsuario(){
  const lista = SESSAO.modulos.filter(m => MODULOS_JS[m.id]).map(m => Object.assign({}, MODULOS_JS[m.id], m));
  if (SESSAO.usuario && SESSAO.usuario.admin && MODULOS_JS.admin) lista.push(MODULOS_JS.admin);
  return lista;
}

function abrirInicio(){
  MOD = null;
  const lista = modulosDoUsuario();
  $('marca-sub').textContent = SISTEMA.nome;
  $('menu').innerHTML = '<div class="menu-titulo">Módulos</div>' +
    lista.map(m => `<a onclick="abrirModulo('${m.id}')">${m.icone||IC.modulos}${esc(m.nome)}</a>`).join('');
  $('topo-extra').innerHTML = '';
  $('titulo-tela').textContent = 'Módulos';
  $('sub-tela').textContent = 'Escolha o módulo em que deseja trabalhar';
  $('pagina').innerHTML = lista.length ? `<div class="mod-grade">${lista.map(m => `
      <button class="card mod-card" onclick="abrirModulo('${m.id}')">
        <span class="mod-ic">${m.icone||IC.modulos}</span>
        <b>${esc(m.nome)}</b><span>${esc(m.descricao||'')}</span>
      </button>`).join('')}</div>`
    : '<div class="card"><div class="vazio">Seu usuário ainda não tem acesso a nenhum módulo. Procure o administrador do sistema.</div></div>';
  $('sidebar').classList.remove('aberta');
  guardar('sis_modulo', '');
}

let NAV_FEITA = false;
function abrirModulo(id){
  const def = MODULOS_JS[id];
  if (!def || !modulosDoUsuario().some(m => m.id === id)) { toast('Você não tem acesso a este módulo.', 'erro'); abrirInicio(); return; }
  MOD = id;
  guardar('sis_modulo', id);
  $('marca-sub').textContent = def.nome;
  const varios = modulosDoUsuario().length > 1;
  $('menu').innerHTML = def.menu.map(it => it.grupo
      ? `<div class="menu-titulo">${esc(it.grupo)}</div>`
      : `<a data-tela="${it.tela}">${it.icone||''}${esc(it.rotulo)}</a>`).join('') +
    `<div class="menu-titulo">Sistema</div>` +
    `<a id="link-planilha" target="_blank" style="display:none">${IC.planilha}Abrir planilha</a>` +
    (varios ? `<a onclick="abrirInicio()">${IC.modulos}Trocar de módulo</a>` : '');
  $('menu').querySelectorAll('a[data-tela]').forEach(a => a.addEventListener('click', () => {
    if (def.aoClicarMenu && def.aoClicarMenu(a.dataset.tela) === false) return;
    ir(a.dataset.tela);
  }));
  $('topo-extra').innerHTML = def.topo || '';
  $('pagina').innerHTML = def.html;
  $('titulo-tela').textContent = def.nome;
  $('sub-tela').textContent = '';
  $('sidebar').classList.remove('aberta');
  NAV_FEITA = false;
  carregando(true);
  Promise.resolve(def.abrir ? def.abrir() : null)
    .then(() => { carregando(false); if (!NAV_FEITA && MOD === id) ir(def.inicial); })
    .catch(erro);
}

function definirPlanilha(url){
  const a = $('link-planilha'); if (!a) return;
  if (url) { a.href = url; a.style.display = ''; } else a.style.display = 'none';
}

function telaAtiva(){ const el = document.querySelector('#pagina .tela.ativa'); return el ? el.id.replace('tela-','') : (MOD ? MODULOS_JS[MOD].inicial : ''); }
function ir(tela){
  const def = MODULOS_JS[MOD]; if (!def) return;
  const t = def.telas[tela]; if (!t || !$('tela-'+tela)) return;
  NAV_FEITA = true;
  document.querySelectorAll('#pagina .tela').forEach(s => s.classList.remove('ativa'));
  $('tela-'+tela).classList.add('ativa');
  document.querySelectorAll('#menu a[data-tela]').forEach(a => a.classList.toggle('ativo', a.dataset.tela===tela));
  $('titulo-tela').textContent = t.titulo;
  $('sub-tela').textContent = t.sub || '';
  $('sidebar').classList.remove('aberta');
  if (t.render) t.render();
  window.scrollTo(0,0);
}

/* ======================= LOGIN E SESSÃO ======================= */
function iniciarSistema(){
  $('l-titulo').textContent = SISTEMA.nome;
  $('modal').addEventListener('click', e => { if (e.target.id==='modal') fecharModal(); });
  document.addEventListener('keydown', e => { if (e.key==='Escape') fecharModal(); });
  if (!TOKEN) { mostrarLogin(); return; }
  carregando(true);
  rpc('sessao').then(s => { carregando(false); aplicarSessao(s); }).catch(erro);
}
function aplicarSessao(s){
  SESSAO.usuario = s.usuario; SESSAO.modulos = s.modulos || []; SESSAO.todosModulos = s.todosModulos || [];
  $('usuario').innerHTML = `${esc(s.usuario.nome)}<br><small>${esc(s.usuario.login)}${s.usuario.admin?' · administrador':''}</small><br><span class="sair" onclick="sairApp()">Sair</span>`;
  const lista = modulosDoUsuario();
  const salvo = lerGuardado('sis_modulo');
  if (salvo && lista.some(m => m.id === salvo)) abrirModulo(salvo);
  else if (lista.length === 1) abrirModulo(lista[0].id);
  else abrirInicio();
}
function mostrarLogin(msg){
  carregando(false);
  TOKEN = ''; try { sessionStorage.removeItem('pss_tk'); } catch(e) {}
  $('l-msg').textContent = msg || '';
  $('login').classList.add('on');
  setTimeout(() => $('l-user').focus(), 50);
}
function fazerLogin(){
  const u = $('l-user').value.trim(), p = $('l-senha').value;
  if (!u || !p) { $('l-msg').textContent = 'Informe usuário e senha.'; return; }
  $('l-btn').disabled = true; $('l-msg').textContent = '';
  rpc('entrar', u, p).then(r => {
    TOKEN = r.token; try { sessionStorage.setItem('pss_tk', TOKEN); } catch(e) {}
    $('l-senha').value = ''; $('l-btn').disabled = false;
    $('login').classList.remove('on');
    aplicarSessao(r);
  }).catch(e => { $('l-btn').disabled = false; $('l-msg').textContent = String(e && e.message || e).replace(/^Error:\s*/,''); });
}
function sairApp(){
  rpc('sair').catch(()=>{});
  MOD = null; $('pagina').innerHTML = ''; $('menu').innerHTML = '';
  mostrarLogin('Você saiu do sistema.');
}

/* ======================= MÓDULO ADMINISTRAÇÃO (usuários e permissões) ======================= */
const ADM = { usuarios: [] };
registrarModulo({
  id: 'admin', nome: 'Administração', descricao: 'Usuários do sistema e acesso a cada módulo', icone: IC.cadeado,
  html: `<section class="tela" id="tela-usuarios">
      <div class="aviso">Cada usuário só vê os módulos marcados para ele. Administradores também acessam esta tela. A senha fica gravada cifrada na planilha.</div>
      <div class="card">
        <div class="card-cab"><span style="color:var(--muted)" id="adm-cont"></span><button class="btn btn-pri" onclick="admForm()">+ Novo usuário</button></div>
        <div class="tab-wrap"><table class="tab"><thead><tr><th>Nome</th><th>Login</th><th>Módulos</th><th>Perfil</th><th>Situação</th><th></th></tr></thead><tbody id="tb-usuarios"></tbody></table></div>
      </div></section>`,
  menu: [{grupo:'Administração'}, {tela:'usuarios', rotulo:'Usuários e permissões', icone: IC.usuarios}],
  telas: { usuarios: { titulo:'Usuários e permissões', sub:'Quem acessa o sistema e quais módulos cada pessoa pode usar', render: admRender } },
  inicial: 'usuarios',
  abrir: () => rpc('listarUsuarios').then(l => { ADM.usuarios = l; })
});
function nomeModulo(id){ const m = SESSAO.todosModulos.find(x => x.id === id); return m ? m.nome : id; }
function admRender(){
  const L = ADM.usuarios.slice().sort((a,b) => norm(a.nome).localeCompare(norm(b.nome)));
  $('adm-cont').textContent = `${L.length} usuário(s)`;
  $('tb-usuarios').innerHTML = L.length ? L.map(u => `<tr>
    <td><b>${esc(u.nome)}</b></td><td>${esc(u.login)}</td>
    <td>${u.modulos.length ? u.modulos.map(m => `<span class="badge b-azul" style="margin:2px">${esc(nomeModulo(m))}</span>`).join('') : '<small style="color:var(--muted)">nenhum</small>'}</td>
    <td>${u.admin ? '<span class="badge b-ok">Administrador</span>' + (u.adminExplicito ? '' : '<br><small style="color:var(--muted)">provisório (primeiro da lista)</small>') : '<span class="badge b-cinza">Usuário</span>'}</td>
    <td>${u.ativo ? '<span class="badge b-ok">Ativo</span>' : '<span class="badge b-elim">Inativo</span>'}</td>
    <td><div class="acoes"><button class="ib" title="Editar" onclick="admForm('${esc(u.login)}')">${IC.edit}</button>
      <button class="ib perigo" title="Excluir" onclick="admExcluir('${esc(u.login)}')">${IC.lixo}</button></div></td></tr>`).join('')
    : '<tr><td colspan="6" class="vazio">Nenhum usuário.</td></tr>';
}
function admForm(login){
  const u = login ? ADM.usuarios.find(x => x.login === login) : { nome:'', login:'', ativo:true, admin:false, modulos:[] };
  if (!u) return;
  abrirModal(login ? 'Editar usuário' : 'Novo usuário', `
    <div class="linha c2">
      <div class="campo"><label class="rot">Nome <span class="obrig">*</span></label><input class="inp" id="u-nome" value="${esc(u.nome)}"></div>
      <div class="campo"><label class="rot">Login <span class="obrig">*</span></label><input class="inp" id="u-login" value="${esc(u.login)}" placeholder="ex.: maria.silva" autocomplete="off"></div>
    </div>
    <div class="campo"><label class="rot">${login ? 'Nova senha' : 'Senha <span class="obrig">*</span>'}</label><input class="inp" id="u-senha" type="password" autocomplete="new-password" placeholder="${login ? 'Deixe em branco para manter a atual' : 'Mínimo de 6 caracteres'}"></div>
    <p class="rot" style="margin-top:6px">Módulos que pode acessar</p>
    <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px">
      ${SESSAO.todosModulos.map(m => `<label class="chk"><input type="checkbox" class="u-mod" value="${m.id}" ${u.modulos.indexOf(m.id)>=0?'checked':''}> <b>${esc(m.nome)}</b> <small style="color:var(--muted)">— ${esc(m.descricao)}</small></label>`).join('')}
    </div>
    <label class="chk" style="margin-bottom:8px"><input type="checkbox" id="u-admin" ${u.admin?'checked':''}> Administrador (gerencia usuários e permissões)</label><br>
    <label class="chk"><input type="checkbox" id="u-ativo" ${u.ativo?'checked':''}> Usuário ativo</label>`,
    [['Cancelar','btn-sec','fecharModal()'], ['Salvar','btn-pri',`admSalvar('${esc(login||'')}')`]]);
}
function admSalvar(original){
  const d = { original, nome: $('u-nome').value, login: $('u-login').value, senha: $('u-senha').value,
    admin: $('u-admin').checked, ativo: $('u-ativo').checked,
    modulos: Array.from(document.querySelectorAll('.u-mod:checked')).map(c => c.value) };
  carregando(true);
  rpc('salvarUsuario', d).then(l => { ADM.usuarios = l; fecharModal(); admRender(); carregando(false); toast('Usuário salvo', 'ok'); }).catch(erro);
}
function admExcluir(login){
  abrirModal('Excluir usuário', `<p>Excluir o usuário <b>${esc(login)}</b>? Para apenas bloquear o acesso, edite e desmarque "Usuário ativo".</p>`,
    [['Cancelar','btn-sec','fecharModal()'], ['Excluir','btn-perigo',`admConfirmarExcluir('${esc(login)}')`]]);
}
function admConfirmarExcluir(login){
  fecharModal(); carregando(true);
  rpc('excluirUsuario', login).then(l => { ADM.usuarios = l; admRender(); carregando(false); toast('Usuário excluído'); }).catch(erro);
}
