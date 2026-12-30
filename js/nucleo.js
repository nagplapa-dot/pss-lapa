/**
 * ============================================================
 *  NÚCLEO DO SISTEMA — IF Baiano Campus Bom Jesus da Lapa
 *  Login, sessões, módulos e permissões. Todas as chamadas da página
 *  (GitHub Pages) chegam por doPost e são encaminhadas ao módulo certo.
 *
 *  Para criar um novo módulo:
 *   1) acrescente-o em MODULOS (abaixo);
 *   2) crie o arquivo .gs do módulo com funções que chamem auth_(tk, 'id-do-modulo');
 *   3) registre as funções públicas em API_ (abaixo);
 *   4) crie o js/<modulo>.js na página e inclua-o no index.html.
 * ============================================================
 */

const NUCLEO = {
  PLANILHA_ID: '',   // vazio = planilha vinculada ao script (guarda usuários e permissões)
  URL_SISTEMA: 'https://nagplapa-dot.github.io/pss-lapa/',
  SESSAO_SEG: 6 * 60 * 60   // sessão de 6 horas sem uso
};

/** Módulos do sistema. O id é o que vai na coluna "Módulos" da aba Usuários. */
const MODULOS = [
  { id: 'pss', nome: 'Processo Seletivo', descricao: 'Professor substituto: inscrições, homologação, provas, recursos e resultados' },
  { id: 'orcamento', nome: 'Orçamento', descricao: 'Dotações, contratos e empenhos, despesas, receita própria e materiais' },
  { id: 'frequencia', nome: 'Folhas de Frequência', descricao: 'Controle de entrega das folhas por setor e geração dos PDFs no SIPPAG' }
];

const ABA_USUARIOS = 'Usuários';
const CAB_USUARIOS = ['Nome', 'Login', 'Senha', 'Ativo', 'Módulos', 'Administrador'];
const ABA_ACESSOS = 'Acessos';

let USUARIO_ATUAL = '';
let SESSAO_ATUAL = null;

/* ============================ WEB ============================ */

function doGet() {
  const url = NUCLEO.URL_SISTEMA;
  return HtmlService.createHtmlOutput(
    '<div style="font-family:Arial;padding:40px;text-align:center">' +
    '<p>O sistema é acessado pelo endereço:</p>' +
    '<p><a href="' + url + '" target="_top" style="font-size:18px">' + url + '</a></p></div>')
    .setTitle('Sistema — IF Baiano Campus Bom Jesus da Lapa');
}

/** Funções que a página pode chamar. As de cada módulo conferem a permissão dentro delas. */
function API_() {
  return {
    // núcleo
    entrar: entrar, sair: sair, sessao: sessao,
    listarUsuarios: listarUsuarios, salvarUsuario: salvarUsuario, excluirUsuario: excluirUsuario,
    // módulo Processo Seletivo (pss)
    getDadosIniciais: getDadosIniciais, recarregarTudo: recarregarTudo,
    salvarInscricao: salvarInscricao, excluirInscricao: excluirInscricao, salvarCampos: salvarCampos,
    enviarConfirmacao: enviarConfirmacao, salvarAvaliacao: salvarAvaliacao, excluirAvaliacao: excluirAvaliacao,
    salvarEditais: salvarEditais, salvarAreas: salvarAreas, salvarPontoSorteado: salvarPontoSorteado,
    salvarRecurso: salvarRecurso, excluirRecurso: excluirRecurso,
    // módulo Orçamento
    orcDados: orcDados, orcSalvar: orcSalvar, orcExcluir: orcExcluir,
    // módulo Folhas de Frequência
    freqEstado: freqEstado, freqRegistrar: freqRegistrar, freqDesfazer: freqDesfazer, freqServidores: freqServidores,
    freqSalvarSiape: freqSalvarSiape, freqExcluirServidorPdf: freqExcluirServidorPdf, freqHistorico: freqHistorico
  };
}

function doPost(e) {
  let out;
  try {
    const req = JSON.parse(e.postData.contents);
    const fn = API_()[req.fn];
    if (!fn) throw new Error('Operação inválida.');
    out = { ok: true, data: fn.apply(null, Array.isArray(req.args) ? req.args : []) };
  } catch (err) {
    out = { ok: false, erro: String(err && err.message ? err.message : err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/** Rode pelo editor depois de atualizar o código: cria/atualiza as abas de todos os módulos. */
function configurar() {
  garantirUsuarios_();
  garantirEstrutura_();          // Processo Seletivo
  mapa_(aba_(ABAS.INSC));
  orcGarantir_();                // Orçamento (cria a planilha do módulo, se ainda não existir)
}

/* ============================ SESSÃO ============================ */

function entrar(login, senha) {
  garantirUsuarios_();
  login = String(login || '').trim().toLowerCase();
  senha = String(senha || '');
  const lista = lerUsuarios_();
  if (!lista.length) throw new Error('Nenhum usuário cadastrado. Na planilha, aba "Usuários", preencha Nome, Login, Senha e Módulos.');
  const u = lista.find(x => x.login === login && x.ativo);
  const ok = u && senha !== '' &&
    (u.senha.indexOf('sha256:') === 0 ? u.senha === 'sha256:' + hash_(login + ':' + senha) : u.senha === senha);
  if (!ok) { Utilities.sleep(1000); throw new Error('Usuário ou senha incorretos.'); }
  if (u.senha.indexOf('sha256:') !== 0) aba_n_(ABA_USUARIOS).getRange(u._linha, 3).setValue('sha256:' + hash_(login + ':' + senha));
  if (!u.modulos.length && !u.admin) throw new Error('Seu usuário ainda não tem acesso a nenhum módulo. Procure o administrador do sistema.');
  const token = Utilities.getUuid() + Utilities.getUuid();
  CacheService.getScriptCache().put('tk_' + token, JSON.stringify({ login: login }), NUCLEO.SESSAO_SEG);
  USUARIO_ATUAL = u.nome + ' (' + login + ')';
  logNucleo_('Login', '');
  return Object.assign({ token: token }, infoSessao_(u));
}

function sair(tk) {
  if (tk) CacheService.getScriptCache().remove('tk_' + tk);
  return true;
}

/** Usado pela página ao recarregar: devolve usuário e módulos liberados. */
function sessao(tk) {
  return infoSessao_(auth_(tk, null));
}

function infoSessao_(u) {
  return {
    usuario: { nome: u.nome, login: u.login, admin: u.admin },
    modulos: MODULOS.filter(m => u.modulos.indexOf(m.id) >= 0),
    todosModulos: MODULOS
  };
}

/**
 * Confere a sessão e a permissão no módulo. modulo = null só confere a sessão;
 * 'admin' exige administrador. Sem argumento, vale 'pss' (compatibilidade com o módulo original).
 */
function auth_(tk, modulo) {
  if (modulo === undefined) modulo = 'pss';
  const cache = CacheService.getScriptCache();
  const v = tk ? cache.get('tk_' + tk) : null;
  if (!v) throw new Error('SESSAO_EXPIRADA');
  const login = JSON.parse(v).login;
  const u = lerUsuarios_().find(x => x.login === login);
  if (!u || !u.ativo) { cache.remove('tk_' + tk); throw new Error('SESSAO_EXPIRADA'); }
  if (modulo === 'admin' && !u.admin) throw new Error('SEM_PERMISSAO: apenas administradores podem gerenciar usuários.');
  if (modulo && modulo !== 'admin' && u.modulos.indexOf(modulo) < 0) {
    const m = MODULOS.find(x => x.id === modulo);
    throw new Error('SEM_PERMISSAO: você não tem acesso ao módulo ' + (m ? m.nome : modulo) + '.');
  }
  cache.put('tk_' + tk, v, NUCLEO.SESSAO_SEG); // renova a sessão a cada uso
  USUARIO_ATUAL = u.nome + ' (' + u.login + ')';
  SESSAO_ATUAL = u;
  return u;
}

/* ============================ USUÁRIOS (administrador) ============================ */

function listarUsuarios(tk) {
  auth_(tk, 'admin');
  return lerUsuarios_().map(u => ({ nome: u.nome, login: u.login, ativo: u.ativo, admin: u.admin, adminExplicito: u.adminExplicito, modulos: u.modulos, temSenha: !!u.senha }));
}

function salvarUsuario(tk, d) {
  const eu = auth_(tk, 'admin');
  return comTrava_(() => {
    d = d || {};
    const lista = lerUsuarios_();
    const original = String(d.original || '').trim().toLowerCase();
    const login = String(d.login || '').trim().toLowerCase();
    const nome = seguro_(String(d.nome || '').replace(/\s+/g, ' ').trim());
    if (!nome) throw new Error('Informe o nome.');
    if (!/^[a-z0-9._-]{3,40}$/.test(login)) throw new Error('Login inválido: use de 3 a 40 letras minúsculas, números, ponto, hífen ou sublinhado, sem espaços.');
    const existente = original ? lista.find(x => x.login === original) : null;
    if (original && !existente) throw new Error('Usuário não encontrado. Atualize a página.');
    if (lista.some(x => x.login === login && x !== existente)) throw new Error('Já existe um usuário com o login "' + login + '".');
    const senha = String(d.senha || '');
    if (!existente && senha.length < 6) throw new Error('Defina uma senha com pelo menos 6 caracteres.');
    if (senha && senha.length < 6) throw new Error('A senha deve ter pelo menos 6 caracteres.');
    if (existente && login !== original && !senha) throw new Error('Ao trocar o login, defina também uma nova senha.');
    const ids = MODULOS.map(m => m.id);
    const modulos = (Array.isArray(d.modulos) ? d.modulos : []).filter(m => ids.indexOf(m) >= 0);
    const ativo = d.ativo !== false;
    const admin = d.admin === true;
    if (existente && existente.login === eu.login && (!ativo || !admin)) throw new Error('Você não pode desativar nem retirar o seu próprio acesso de administrador.');

    const sh = aba_n_(ABA_USUARIOS);
    const senhaGravada = senha ? 'sha256:' + hash_(login + ':' + senha) : existente.senha;
    const linha = [nome, login, senhaGravada, ativo ? 'Sim' : 'Não', modulos.join(', '), admin ? 'Sim' : 'Não'];
    if (existente) sh.getRange(existente._linha, 1, 1, linha.length).setValues([linha]);
    else sh.appendRow(linha);
    logNucleo_(existente ? 'Usuário alterado' : 'Usuário criado', login + ' — módulos: ' + (modulos.join(', ') || 'nenhum') + (admin ? ' — administrador' : ''));
    SpreadsheetApp.flush();
    return listarUsuarios(tk);
  });
}

function excluirUsuario(tk, login) {
  const eu = auth_(tk, 'admin');
  return comTrava_(() => {
    login = String(login || '').trim().toLowerCase();
    if (login === eu.login) throw new Error('Você não pode excluir o seu próprio usuário.');
    const u = lerUsuarios_().find(x => x.login === login);
    if (!u) throw new Error('Usuário não encontrado.');
    aba_n_(ABA_USUARIOS).deleteRow(u._linha);
    logNucleo_('Usuário excluído', login);
    SpreadsheetApp.flush();
    return listarUsuarios(tk);
  });
}

/* ============================ INTERNOS ============================ */

function nucleoSS_() {
  return NUCLEO.PLANILHA_ID ? SpreadsheetApp.openById(NUCLEO.PLANILHA_ID) : SpreadsheetApp.getActiveSpreadsheet();
}

function aba_n_(nome) {
  const ss = nucleoSS_();
  return ss.getSheetByName(nome) || ss.insertSheet(nome);
}

/** Cria a aba Usuários ou acrescenta as colunas Módulos e Administrador (migração da versão anterior). */
function garantirUsuarios_() {
  const sh = aba_n_(ABA_USUARIOS);
  const cab = () => sh.getRange(1, 1, 1, CAB_USUARIOS.length).setValues([CAB_USUARIOS])
    .setFontWeight('bold').setBackground('#0f2a17').setFontColor('#ffffff');
  if (sh.getLastRow() === 0) {
    cab();
    sh.setFrozenRows(1);
    sh.getRange(2, 2, sh.getMaxRows() - 1, 2).setNumberFormat('@');
    sh.setColumnWidth(3, 260);
  } else if (String(sh.getRange(1, CAB_USUARIOS.length).getValue()).trim() !== CAB_USUARIOS[CAB_USUARIOS.length - 1]) {
    cab();
  }
  const ac = aba_n_(ABA_ACESSOS);
  if (ac.getLastRow() === 0) {
    ac.getRange(1, 1, 1, 3).setValues([['Data/hora', 'Usuário', 'Ação']]).setFontWeight('bold').setBackground('#475569').setFontColor('#ffffff');
    ac.setFrozenRows(1);
  }
}

/**
 * Lê os usuários. Coluna "Módulos": ids separados por vírgula (pss, orcamento) ou "todos".
 * Vazia = só Processo Seletivo (usuários criados antes da versão modular).
 * Se ninguém estiver marcado como Administrador, o primeiro usuário ativo da lista é tratado como administrador.
 */
function lerUsuarios_() {
  const sh = aba_n_(ABA_USUARIOS);
  const n = sh.getLastRow();
  if (n < 2) return [];
  const ids = MODULOS.map(m => m.id);
  const lista = sh.getRange(2, 1, n - 1, CAB_USUARIOS.length).getValues().map((r, i) => {
    const txtMod = String(r[4] || '').trim().toLowerCase();
    let modulos;
    if (!txtMod) modulos = ['pss'];
    else if (txtMod === 'todos' || txtMod === '*') modulos = ids.slice();
    else modulos = txtMod.split(/[,;\s]+/).map(s => s.trim()).filter(s => ids.indexOf(s) >= 0);
    const adm = String(r[5] || '').trim().toLowerCase();
    return {
      _linha: i + 2, nome: String(r[0]).trim(), login: String(r[1]).trim().toLowerCase(), senha: String(r[2] || ''),
      ativo: String(r[3]).trim() !== 'Não', modulos: modulos, admin: adm === 'sim', adminExplicito: adm === 'sim'
    };
  }).filter(u => u.login);
  if (!lista.some(u => u.admin && u.ativo)) {
    const primeiro = lista.find(u => u.ativo);
    if (primeiro) primeiro.admin = true;
  }
  return lista;
}

function logNucleo_(acao, detalhes) {
  try { aba_n_(ABA_ACESSOS).appendRow([new Date(), usuario_(), acao + (detalhes ? ' — ' + detalhes : '')]); } catch (e) {}
}

function usuario_() {
  if (USUARIO_ATUAL) return USUARIO_ATUAL;
  try { return Session.getActiveUser().getEmail() || 'usuário'; } catch (e) { return 'usuário'; }
}

function hash_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)
    .map(b => ((b + 256) % 256).toString(16).padStart(2, '0')).join('');
}
