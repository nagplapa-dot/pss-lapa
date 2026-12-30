/**
 * MÓDULO FREQUÊNCIA  (id: "frequencia")
 * Controle de entrega das folhas de frequência (portado do app original).
 *
 * Lê as abas de setor como estão hoje (blocos por ano, servidores nas linhas, JAN..DEZ nas colunas):
 *   - célula do mês em branco  -> servidor ativo no setor: deve entregar a folha
 *   - "X"                      -> ainda não chegou / já saiu: fora do controle
 *   - outro texto (PGD, setor) -> fora do controle; aparece como aviso
 *
 * Aba criada automaticamente:
 *   Entregas — uma linha por folha entregue
 */

const FREQ = {
  PLANILHA_ID: ''   // ID da planilha "Controle - Folhas de Frequência" (trecho do endereço entre /d/ e /edit)
};

const FQ_TZ = 'America/Bahia';
const FQ_MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAIO', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
const FQ_MESES_EXT = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
                   'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const FQ_ABAS_IGNORADAS = ['Entregas', 'Cobranças', 'Pendências', 'Servidores'];

// Endereço do SIPPAG que gera a folha em PDF (recebe ?mes=01&ano=2026&matricula=SIAPE)
const FQ_URL_SIPPAG = 'https://sippag.ifbaiano.edu.br/frequencia/';
const FQ_COL_EMAIL_CHEFIA = 14; // coluna O (índice 0)

/* ------------------------------------------------------------------ */
/* Utilitários                                                         */
/* ------------------------------------------------------------------ */

function fqPlanilha_() {
  if (!FREQ.PLANILHA_ID) throw new Error('Configure FREQ.PLANILHA_ID no arquivo Frequencia.gs com o ID da planilha de frequência.');
  return SpreadsheetApp.openById(FREQ.PLANILHA_ID);
}

function fqNorm_(s) {
  return String(s === null || s === undefined ? '' : s).trim().replace(/\s+/g, ' ').toUpperCase();
}

function fqParseMes_(mesAno) {
  const m = String(mesAno).match(/^(20\d{2})-(\d{2})$/);
  if (!m || +m[2] < 1 || +m[2] > 12) throw new Error('Mês inválido.');
  return { ano: +m[1], mes: +m[2] };
}

function fqFmtData_(v) {
  return v instanceof Date ? Utilities.formatDate(v, FQ_TZ, 'dd/MM/yyyy') : String(v || '');
}

function fqLimparTexto_(s, max) {
  let t = String(s || '').replace(/[\r\n]+/g, ' ').trim().slice(0, max);
  if (/^[=+\-@]/.test(t)) t = ' ' + t; // evita virar fórmula na planilha
  return t;
}

/* ------------------------------------------------------------------ */
/* Leitura das abas de setor                                           */
/* ------------------------------------------------------------------ */

function fqLerSetor_(sh, ano, mes) {
  const v = sh.getDataRange().getValues();
  const res = { encontrouBloco: false, servidores: [], ocorrencias: [], chefia: '' };
  let anoAtual = null;
  let lendo = false;
  let colMes = -1;

  for (let i = 0; i < v.length; i++) {
    const a = String(v[i][0] === null ? '' : v[i][0]).trim();

    // Título do bloco: "DA / 2025", "COORDENAÇÃO DE ENSINO / DDE / 2024" ou só "2025"
    const t = a.match(/(?:^|\/\s*)(20\d{2})(?:\.0)?\s*$/);
    if (t) { anoAtual = +t[1]; lendo = false; continue; }

    // Cabeçalho da tabela
    if (a.toUpperCase() === 'NOME') {
      colMes = v[i].findIndex(c => String(c).trim().toUpperCase() === FQ_MESES[mes - 1]);
      const email = String(v[i][FQ_COL_EMAIL_CHEFIA] || '').trim();
      if (!res.chefia && email.indexOf('@') > 0) res.chefia = email;
      lendo = (anoAtual === ano && colMes >= 0);
      if (lendo) res.encontrouBloco = true;
      continue;
    }

    if (!lendo) continue;
    if (a === '') { lendo = false; continue; } // linha em branco encerra o bloco

    const celula = String(v[i][colMes] === null ? '' : v[i][colMes]).trim();
    if (celula === '') res.servidores.push({ nome: a });
    else if (celula.toUpperCase() !== 'X') res.ocorrencias.push({ nome: a, texto: celula });
  }
  return res;
}

/** Cruza os servidores ativos do mês com a aba Entregas. */
function fqSituacao_(ss, ano, mes) {
  const entregues = fqLerEntregas_(ss, ano, mes);
  const setores = [];
  const ocorrencias = [];

  ss.getSheets().forEach(sh => {
    const nome = sh.getName();
    if (FQ_ABAS_IGNORADAS.indexOf(nome) >= 0) return;
    const r = fqLerSetor_(sh, ano, mes);
    if (!r.encontrouBloco) return;
    r.ocorrencias.forEach(o => ocorrencias.push(nome + ': ' + o.nome + ' (' + o.texto + ')'));
    if (!r.servidores.length) return;
    setores.push({
      setor: nome,
      chefia: r.chefia,
      servidores: r.servidores.map(s => {
        const e = entregues[fqNorm_(nome) + '|' + fqNorm_(s.nome)];
        return { nome: s.nome.trim(), entregue: !!e, data: e ? e.data : '', obs: e ? e.obs : '' };
      })
    });
  });
  return { setores: setores, ocorrencias: ocorrencias };
}

/* ------------------------------------------------------------------ */
/* Aba Entregas                                           */
/* ------------------------------------------------------------------ */

function fqAbaEntregas_(ss) {
  let sh = ss.getSheetByName('Entregas');
  if (!sh) {
    sh = ss.insertSheet('Entregas');
    sh.appendRow(['Ano', 'Mês', 'Setor', 'Servidor', 'Entregue em', 'Registrado em', 'Observação', 'Registrado por']);
    sh.setFrozenRows(1);
    sh.getRange('A1:H1').setFontWeight('bold');
  } else if (String(sh.getRange(1, 8).getValue()).trim() !== 'Registrado por') {
    sh.getRange(1, 8).setValue('Registrado por').setFontWeight('bold');
  }
  return sh;
}

function fqLerEntregas_(ss, ano, mes) {
  const sh = ss.getSheetByName('Entregas');
  const mapa = {};
  if (!sh) return mapa;
  sh.getDataRange().getValues().slice(1).forEach(l => {
    if (+l[0] === ano && +l[1] === mes) {
      mapa[fqNorm_(l[2]) + '|' + fqNorm_(l[3])] = { data: fqFmtData_(l[4]) || 'sem data', obs: String(l[6] || '') };
    }
  });
  return mapa;
}

/* ------------------------------------------------------------------ */
/* API chamada pela interface                                          */
/* ------------------------------------------------------------------ */

function freqEstado(tk, mesAno) {
  auth_(tk, 'frequencia');
  const p = fqParseMes_(mesAno);
  const ss = fqPlanilha_();
  const sit = fqSituacao_(ss, p.ano, p.mes);
  sit.urlPlanilha = ss.getUrl();
  return sit;
}

function freqRegistrar(tk, mesAno, dataStr, obs, itens) {
  auth_(tk, 'frequencia');
  const p = fqParseMes_(mesAno);
  const d = String(dataStr).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!d) throw new Error('Data inválida.');
  if (!Array.isArray(itens) || !itens.length || itens.length > 500) throw new Error('Nada para registrar.');
  const data = new Date(+d[1], +d[2] - 1, +d[3]);
  const obsLimpa = fqLimparTexto_(obs, 200);

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = fqPlanilha_();
    const sit = fqSituacao_(ss, p.ano, p.mes);
    const pendentes = {};
    sit.setores.forEach(s => s.servidores.forEach(v => {
      if (!v.entregue) pendentes[fqNorm_(s.setor) + '|' + fqNorm_(v.nome)] = { setor: s.setor, nome: v.nome };
    }));

    const linhas = [];
    itens.forEach(it => {
      const alvo = pendentes[fqNorm_(it.setor) + '|' + fqNorm_(it.nome)];
      if (!alvo) return; // ignora quem não é ativo ou já entregou
      delete pendentes[fqNorm_(it.setor) + '|' + fqNorm_(it.nome)];
      linhas.push([p.ano, p.mes, alvo.setor, alvo.nome, data, new Date(), obsLimpa, usuario_()]);
    });

    if (linhas.length) {
      const sh = fqAbaEntregas_(ss);
      const ini = sh.getLastRow() + 1;
      sh.getRange(ini, 1, linhas.length, 8).setValues(linhas);
      sh.getRange(ini, 5, linhas.length, 2).setNumberFormat('dd/MM/yyyy');
    }
    return linhas.length;
  } finally {
    lock.releaseLock();
  }
}

function freqDesfazer(tk, mesAno, setor, nome) {
  auth_(tk, 'frequencia');
  const p = fqParseMes_(mesAno);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = fqPlanilha_().getSheetByName('Entregas');
    if (!sh) throw new Error('Entrega não encontrada.');
    const v = sh.getDataRange().getValues();
    for (let i = v.length - 1; i >= 1; i--) {
      if (+v[i][0] === p.ano && +v[i][1] === p.mes &&
          fqNorm_(v[i][2]) === fqNorm_(setor) && fqNorm_(v[i][3]) === fqNorm_(nome)) {
        sh.deleteRow(i + 1);
        return true;
      }
    }
    throw new Error('Entrega não encontrada.');
  } finally {
    lock.releaseLock();
  }
}

/* ------------------------------------------------------------------ */
/* Servidores e SIAPE (para gerar as folhas em PDF)                    */
/* ------------------------------------------------------------------ */

function fqLerNomes_(sh) {
  const v = sh.getDataRange().getValues();
  const nomes = [];
  let lendo = false;
  for (let i = 0; i < v.length; i++) {
    const a = String(v[i][0] === null ? '' : v[i][0]).trim();
    if (a.toUpperCase() === 'NOME') { lendo = true; continue; }
    if (!lendo) continue;
    if (a === '') { lendo = false; continue; }
    nomes.push(a);
  }
  return nomes;
}

function fqAbaServidores_(ss) {
  let sh = ss.getSheetByName('Servidores');
  if (!sh) {
    sh = ss.insertSheet('Servidores');
    sh.appendRow(['Nome', 'SIAPE', 'Sugestão de SIAPE', 'Nome no arquivo', 'Oculto']);
    sh.setFrozenRows(1);
    sh.getRange('A1:E1').setFontWeight('bold');
    sh.getRange('B:C').setNumberFormat('@'); // SIAPE como texto
  }
  return sh;
}

/** Todos os servidores que aparecem nas abas de setor (qualquer ano), com o SIAPE já informado. */
function freqServidores(tk) {
  auth_(tk, 'frequencia');
  return fqListaServidores_();
}

function fqListaServidores_() {
  const ss = fqPlanilha_();
  const siapes = {};
  const sugestoes = {};
  const ocultos = {};
  const shS = ss.getSheetByName('Servidores');
  if (shS) {
    shS.getDataRange().getValues().slice(1).forEach(l => {
      const k = fqNorm_(l[0]);
      if (!k) return;
      siapes[k] = String(l[1] || '').trim();
      if (String(l[4] || '').trim().toUpperCase() === 'SIM') ocultos[k] = true;
      const sg = String(l[2] || '').trim();
      if (/^\d{5,10}$/.test(sg)) sugestoes[k] = { siape: sg, nome: String(l[3] || '').trim() };
    });
  }

  const mapa = {};
  ss.getSheets().forEach(sh => {
    const setor = sh.getName();
    if (FQ_ABAS_IGNORADAS.indexOf(setor) >= 0) return;
    fqLerNomes_(sh).forEach(n => {
      const k = fqNorm_(n);
      if (!k) return;
      if (!mapa[k]) {
        const siape = siapes[k] || '';
        mapa[k] = { nome: n.trim(), setores: [], siape: siape, sugestao: siape ? null : (sugestoes[k] || null), oculto: !!ocultos[k] };
      }
      if (mapa[k].setores.indexOf(setor) < 0) mapa[k].setores.push(setor);
    });
  });

  const lista = Object.keys(mapa).map(k => mapa[k])
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  return { base: FQ_URL_SIPPAG, servidores: lista };
}

function freqSalvarSiape(tk, nome, siape) {
  auth_(tk, 'frequencia');
  const s = String(siape || '').trim();
  if (!/^\d{5,10}$/.test(s)) throw new Error('SIAPE inválido: use só números (de 5 a 10 dígitos).');

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const conhecido = fqListaServidores_().servidores.filter(x => fqNorm_(x.nome) === fqNorm_(nome))[0];
    if (!conhecido) throw new Error('Servidor não encontrado nas abas de setor.');

    const sh = fqAbaServidores_(fqPlanilha_());
    const v = sh.getDataRange().getValues();
    for (let i = 1; i < v.length; i++) {
      if (fqNorm_(v[i][0]) === fqNorm_(nome)) {
        sh.getRange(i + 1, 2, 1, 1).setNumberFormat('@').setValues([[s]]);
        return true;
      }
    }
    const lin = sh.getLastRow() + 1;
    sh.getRange(lin, 1, 1, 2).setNumberFormat('@').setValues([[conhecido.nome, s]]);
    return true;
  } finally {
    lock.releaseLock();
  }
}

/** Exclui (ou restaura) um servidor SOMENTE da tela Folhas em PDF. Não mexe nas abas de setor nem nas entregas. */
function freqExcluirServidorPdf(tk, nome, excluir) {
  auth_(tk, 'frequencia');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const conhecido = fqListaServidores_().servidores.filter(x => fqNorm_(x.nome) === fqNorm_(nome))[0];
    if (!conhecido) throw new Error('Servidor não encontrado nas abas de setor.');

    const sh = fqAbaServidores_(fqPlanilha_());
    const v = sh.getDataRange().getValues();
    if (!v[0] || String(v[0][4] || '') !== 'Oculto') sh.getRange(1, 5, 1, 1).setValues([['Oculto']]).setFontWeight('bold');

    for (let i = 1; i < v.length; i++) {
      if (fqNorm_(v[i][0]) === fqNorm_(nome)) {
        sh.getRange(i + 1, 5, 1, 1).setValues([[excluir ? 'SIM' : '']]);
        return true;
      }
    }
    if (excluir) {
      const lin = sh.getLastRow() + 1;
      sh.getRange(lin, 1, 1, 5).setNumberFormat('@').setValues([[conhecido.nome, '', '', '', 'SIM']]);
    }
    return true;
  } finally {
    lock.releaseLock();
  }
}

function freqHistorico(tk) {
  auth_(tk, 'frequencia');
  const sh = fqPlanilha_().getSheetByName('Entregas');
  if (!sh) return [];
  const v = sh.getDataRange().getValues().slice(1);
  return v.reverse().slice(0, 150).map(l => ({
    ano: +l[0], mes: +l[1], setor: String(l[2]), nome: String(l[3]),
    data: fqFmtData_(l[4]), obs: String(l[6] || ''), por: String(l[7] || '')
  }));
}
