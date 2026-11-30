/**
 * ====================================================================
 * TECAT - Tenda Espírita Caboclo Arranca Toco
 * API REST Backend em Google Apps Script (Versão 03D)
 *
 * Ponto de entrada desacoplado para consumo pelo GitHub Pages
 * Comunicação via POST com header "Content-Type: text/plain;charset=utf-8"
 * Respostas JSON padronizadas: { ok: true, dados } ou { ok: false, erro }
 * ====================================================================
 */

/**
 * Ponto de entrada POST da API REST do Web App TECAT.
 * Processa requisições JSON via fetch com header text/plain (para contornar preflight CORS).
 */
function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return responderJson_({ ok: false, erro: "Requisição inválida. Corpo vazio." });
    }

    let payload;
    try {
      payload = JSON.parse(e.postData.contents);
    } catch(errJson) {
      return responderJson_({ ok: false, erro: "Payload inválido. JSON mal formatado." });
    }

    const acao = payload.acao;
    const dados = payload.dados || {};
    const token = payload.token || null;

    if (!acao || typeof acao !== "string") {
      return responderJson_({ ok: false, erro: "Ação não informada." });
    }

    // Mapa de Ações Permitidas (Whitelist)
    const ACOES = {
      // Rotas Públicas
      dadosIniciais: function() {
        return { ok: true, dados: getDadosIniciais() };
      },
      verificarSituacao: function() {
        return { ok: true, dados: verificarSituacao(dados.email) };
      },
      solicitarCodigo: function() {
        const res = solicitarCodigoVerificacao(dados.email, dados.finalidade);
        return res.ok ? { ok: true, dados: res } : { ok: false, erro: res.mensagem };
      },
      cadastrar: function() {
        const res = cadastrarPessoaNoSistema(dados);
        return res.ok ? { ok: true, dados: res } : { ok: false, erro: res.mensagem };
      },
      registrarAceite: function() {
        const res = registrarAceite(dados.email, dados.codigo, dados.aceites || dados, dados.versoesExibidas);
        return res.ok ? { ok: true, dados: res } : { ok: false, erro: res.mensagem };
      },
      recusarAceite: function() {
        const res = registrarRecusaAceite(dados.email);
        return { ok: true, dados: res };
      },
      atualizarPreferencias: function() {
        const res = atualizarPreferencias(dados.email, dados.codigo, dados.preferencias || dados);
        return res.ok ? { ok: true, dados: res } : { ok: false, erro: res.mensagem };
      },
      documentosLegais: function() {
        return { ok: true, dados: getDocumentosLegais() };
      },
      loginAdmin: function() {
        const res = autenticarGestao(dados.senha);
        return res.sucesso ? { ok: true, dados: res } : { ok: false, erro: res.mensagem };
      },

      // Rotas de Gestão (Exigem token de admin)
      relatorioGestao: function() {
        exigirAdmin_(token);
        return { ok: true, dados: getRelatorioGestao(token) };
      },
      salvarGira: function() {
        exigirAdmin_(token);
        const res = salvarGiraGestao(token, dados);
        return res.sucesso ? { ok: true, dados: res } : { ok: false, erro: res.mensagem };
      },
      excluirGira: function() {
        exigirAdmin_(token);
        const res = excluirGiraGestao(token, dados.id);
        return res.sucesso ? { ok: true, dados: res } : { ok: false, erro: res.mensagem };
      },
      salvarConfig: function() {
        exigirAdmin_(token);
        const res = salvarConfigCasa(token, dados);
        return res.sucesso ? { ok: true, dados: res } : { ok: false, erro: res.mensagem };
      },
      descadastrarEmails: function() {
        exigirAdmin_(token);
        const res = descadastrarEmails(token, dados.email);
        return res.sucesso ? { ok: true, dados: res } : { ok: false, erro: res.mensagem };
      },
      excluirCadastro: function() {
        exigirAdmin_(token);
        const res = excluirCadastro(token, dados.email);
        return res.sucesso ? { ok: true, dados: res } : { ok: false, erro: res.mensagem };
      },
      avisarPendentes: function() {
        exigirAdmin_(token);
        const res = avisarPendentes(token);
        return res.sucesso ? { ok: true, dados: res } : { ok: false, erro: res.mensagem };
      },
      dispararEmail: function() {
        exigirAdmin_(token);
        const res = enviarEmailAtualizacao(token, dados.assunto, dados.mensagem);
        return res.sucesso ? { ok: true, dados: res } : { ok: false, erro: res.mensagem };
      }
    };

    if (!ACOES.hasOwnProperty(acao)) {
      return responderJson_({ ok: false, erro: "Ação não permitida: " + acao });
    }

    const resultado = ACOES[acao]();
    return responderJson_(resultado);

  } catch(err) {
    // Nunca devolva stack trace para o cliente
    return responderJson_({ ok: false, erro: err.message || "Erro interno no servidor." });
  }
}

/**
 * Ponto de entrada GET da API.
 * Se acao=dadosIniciais: devolve JSON.
 * Sem parâmetro: exibe página HTML institucional simples com link para o site no GitHub Pages.
 */
function doGet(e) {
  try {
    const acao = e && e.parameter ? e.parameter.acao : null;
    if (acao === "dadosIniciais") {
      return responderJson_({ ok: true, dados: getDadosIniciais() });
    }

    const htmlRedir = '<!DOCTYPE html>' +
'<html lang="pt-BR">' +
'<head>' +
'  <meta charset="UTF-8">' +
'  <title>API TECAT - Tenda Espírita Caboclo Arranca Toco</title>' +
'  <style>' +
'    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0f382d; color: #ffffff; text-align: center; padding: 40px 20px; line-height: 1.6; }' +
'    .card { background: rgba(255,255,255,0.06); max-width: 500px; margin: 0 auto; padding: 30px; border-radius: 14px; border: 1px solid #c59b27; }' +
'    h1 { color: #c59b27; font-size: 1.5rem; margin-bottom: 8px; }' +
'    p { font-size: 0.95rem; color: #e5e7eb; margin-bottom: 20px; }' +
'    a { display: inline-block; background: #c59b27; color: #0f382d; font-weight: bold; padding: 12px 24px; text-decoration: none; border-radius: 8px; }' +
'    a:hover { background: #dfb235; }' +
'  </style>' +
'</head>' +
'<body>' +
'  <div class="card">' +
'    <h1>TECAT API</h1>' +
'    <p>API oficial da Tenda Espírita Caboclo Arranca Toco em funcionamento.<br>Para acessar o aplicativo oficial, clique no botão abaixo:</p>' +
'    <a href="https://tbjjikky.github.io/tecat">Acessar Web App TECAT 🏹</a>' +
'  </div>' +
'</body>' +
'</html>';

    return HtmlService.createHtmlOutput(htmlRedir)
      .setTitle("TECAT - API")
      .addMetaTag("viewport", "width=device-width, initial-scale=1.0");

  } catch(err) {
    return responderJson_({ ok: false, erro: err.message || "Erro ao processar requisição." });
  }
}

/**
 * Utilitário para formatar respostas JSON padronizadas com ContentService.
 */
function responderJson_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}


/**
 * ====================================================================
 * TECAT - Tenda Espírita Caboclo Arranca Toco
 * Sistema Integrado: Cartão Digital, Gestão & Didática Espiritual
 * Arquivo do Servidor: Code.gs
 * Versão do Servidor: TECAT-03B (Aceite Versionado)
 * ====================================================================
 */

// ====================================================================
// 1. CONSTANTES E CONFIGURAÇÕES DO SISTEMA & DOCUMENTOS LEGAIS
// ====================================================================
const NOME_TENDA = "TECAT - Tenda Espírita Caboclo Arranca Toco";
const ABA_FILHOS = "FilhosDeSanto";
const ABA_AGENDA = "Agenda";
const ABA_CONFIG = "Config";
const ABA_LOG = "LogAcessos";
const ABA_HISTORICO_ACEITES = "HistoricoAceites";

// Versionamento Oficial dos Documentos Legais
const VERSAO_PRIVACIDADE = "1.0";
const VERSAO_TERMOS = "1.0";
const DATA_VIGENCIA = "22/10/2026";

// Placeholders e Contatos Oficiais da Tenda
const CONFIG_RESPONSAVEL_LGPD = "[NOME DO RESPONSÁVEL]";
const CONFIG_EMAIL_CONTATO = "mbastos57@gmail.com";
const CONFIG_LINK_SITE = "[LINK DO SITE]";

// Índices das colunas da aba FilhosDeSanto (Base 0 - padrão)
const COL_CARIMBO = 0;             // Carimbo (Data/Hora de Registro)
const COL_NOME = 1;                // Nome Completo
const COL_WHATSAPP = 2;            // WhatsApp
const COL_NASCIMENTO = 3;          // Data de Nascimento
const COL_EMAIL = 4;               // E-mail
const COL_VINCULO = 5;             // Vínculo / Status
const COL_ORIXAS = 6;              // Linha / Orixás
const COL_LGPD = 7;                // Aceite LGPD (Data/Hora + Versão)
const COL_ACEITA_EMAILS = 8;       // Aceita E-mails (Sim / Não)
const COL_EXIBE_ANIV = 9;          // Exibir Aniversário (Sim / Não)
const COL_VERIFICADO_EM = 10;      // E-mail Verificado em (Data/Hora)
const COL_VERSAO_PRIVACIDADE = 11; // Versão Privacidade Aceita
const COL_VERSAO_TERMOS = 12;      // Versão Termos Aceita
const COL_ACEITE_DOCS_EM = 13;     // Aceite Documentos em
const COL_RESPONSAVEL_LEGAL = 14;  // Responsável Legal (menores de 18 anos)

const CABECALHO_FILHOS_DE_SANTO = [
  "Carimbo",
  "Nome Completo",
  "WhatsApp",
  "Nascimento",
  "E-mail",
  "Vínculo / Status",
  "Linha/Orixás",
  "Aceite LGPD",
  "Aceita E-mails",
  "Exibir Aniversário",
  "E-mail Verificado em",
  "Versão Privacidade Aceita",
  "Versão Termos Aceita",
  "Aceite Documentos em",
  "Responsável Legal"
];

const CABECALHO_HISTORICO_ACEITES = [
  "Data/Hora",
  "E-mail",
  "Documento",
  "Versão",
  "Ação"
];

/**
 * Ponto de entrada do Web App
 * Configuração responsiva do viewport
 */

function abrirPlanilha_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function obterFusoHorario_() {
  try {
    return abrirPlanilha_().getSpreadsheetTimeZone() || "America/Sao_Paulo";
  } catch(e) {
    return "America/Sao_Paulo";
  }
}

function obterUrlSite_() {
  try {
    const urlScript = ScriptApp.getService().getUrl();
    if (urlScript && urlScript.length > 5) return urlScript;
  } catch(e) {}
  return CONFIG_LINK_SITE;
}

/**
 * ====================================================================
 * 2. GARANTIR ABA FILHOS DE SANTO
 * Acrescenta no final, sem apagar nada:
 * "Versão Privacidade Aceita", "Versão Termos Aceita",
 * "Aceite Documentos em", "Responsável Legal"
 * ====================================================================
 */
function garantirAbaFilhosDeSanto_() {
  const ss = abrirPlanilha_();
  let sheet = ss.getSheetByName(ABA_FILHOS);
  if (!sheet) {
    sheet = ss.insertSheet(ABA_FILHOS);
    sheet.appendRow(CABECALHO_FILHOS_DE_SANTO);
    sheet.getRange(1, 1, 1, CABECALHO_FILHOS_DE_SANTO.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
    return sheet;
  }

  let lastCol = sheet.getLastColumn();
  if (lastCol === 0) {
    sheet.appendRow(CABECALHO_FILHOS_DE_SANTO);
    sheet.getRange(1, 1, 1, CABECALHO_FILHOS_DE_SANTO.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
    return sheet;
  }

  // Lê cabeçalhos existentes
  const headersAtuais = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function(h) {
    return String(h || "").trim();
  });

  const colunasRequeridasNoFinal = [
    "Versão Privacidade Aceita",
    "Versão Termos Aceita",
    "Aceite Documentos em",
    "Responsável Legal"
  ];

  colunasRequeridasNoFinal.forEach(function(nomeColuna) {
    if (!headersAtuais.includes(nomeColuna)) {
      lastCol++;
      sheet.getRange(1, lastCol).setValue(nomeColuna).setFontWeight("bold");
      headersAtuais.push(nomeColuna);
    }
  });

  return sheet;
}

/**
 * Helper que mapeia os nomes de colunas para índices reais na planilha
 */
function obterMapaColunasFilhos_(sheet) {
  const lastCol = Math.max(1, sheet.getLastColumn());
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const mapa = {};
  for (let c = 0; c < headers.length; c++) {
    let h = String(headers[c] || "").trim();
    if (h) mapa[h] = c;
  }
  return {
    carimbo: mapa["Carimbo"] !== undefined ? mapa["Carimbo"] : COL_CARIMBO,
    nome: mapa["Nome Completo"] !== undefined ? mapa["Nome Completo"] : COL_NOME,
    whatsapp: mapa["WhatsApp"] !== undefined ? mapa["WhatsApp"] : COL_WHATSAPP,
    nascimento: mapa["Nascimento"] !== undefined ? mapa["Nascimento"] : COL_NASCIMENTO,
    email: mapa["E-mail"] !== undefined ? mapa["E-mail"] : COL_EMAIL,
    vinculo: mapa["Vínculo / Status"] !== undefined ? mapa["Vínculo / Status"] : COL_VINCULO,
    orixas: mapa["Linha/Orixás"] !== undefined ? mapa["Linha/Orixás"] : COL_ORIXAS,
    lgpd: mapa["Aceite LGPD"] !== undefined ? mapa["Aceite LGPD"] : COL_LGPD,
    aceitaEmails: mapa["Aceita E-mails"] !== undefined ? mapa["Aceita E-mails"] : COL_ACEITA_EMAILS,
    exibeAniv: mapa["Exibir Aniversário"] !== undefined ? mapa["Exibir Aniversário"] : COL_EXIBE_ANIV,
    verificadoEm: mapa["E-mail Verificado em"] !== undefined ? mapa["E-mail Verificado em"] : COL_VERIFICADO_EM,
    versaoPrivacidade: mapa["Versão Privacidade Aceita"] !== undefined ? mapa["Versão Privacidade Aceita"] : COL_VERSAO_PRIVACIDADE,
    versaoTermos: mapa["Versão Termos Aceita"] !== undefined ? mapa["Versão Termos Aceita"] : COL_VERSAO_TERMOS,
    aceiteDocsEm: mapa["Aceite Documentos em"] !== undefined ? mapa["Aceite Documentos em"] : COL_ACEITE_DOCS_EM,
    responsavelLegal: mapa["Responsável Legal"] !== undefined ? mapa["Responsável Legal"] : COL_RESPONSAVEL_LEGAL
  };
}

/**
 * ====================================================================
 * 3. ABA HISTORICO ACEITES
 * Colunas: Data/Hora | E-mail | Documento | Versão | Ação
 * Só acrescenta linhas.
 * ====================================================================
 */
function garantirAbaHistoricoAceites_() {
  const ss = abrirPlanilha_();
  let sheet = ss.getSheetByName(ABA_HISTORICO_ACEITES);
  if (!sheet) {
    sheet = ss.insertSheet(ABA_HISTORICO_ACEITES);
    sheet.appendRow(CABECALHO_HISTORICO_ACEITES);
    sheet.getRange(1, 1, 1, CABECALHO_HISTORICO_ACEITES.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function registrarHistoricoAceite_(email, documento, versao, acao) {
  try {
    const sheet = garantirAbaHistoricoAceites_();
    const agora = new Date();
    const tz = obterFusoHorario_();
    const carimbo = Utilities.formatDate(agora, tz, "dd/MM/yyyy HH:mm:ss");
    sheet.appendRow([carimbo, String(email).trim().toLowerCase(), documento, versao, acao]);
  } catch(e) {
    Logger.log("Erro ao registrar no HistoricoAceites: " + e.message);
  }
}

/**
 * Parser auxiliar para datas da aba HistoricoAceites
 */
function parseDataHoraHistorico_(dataVal) {
  if (!dataVal) return null;
  if (dataVal instanceof Date) return isNaN(dataVal.getTime()) ? null : dataVal;
  let s = String(dataVal).trim();
  let partesEspaco = s.split(" ");
  let dataParte = partesEspaco[0];
  let horaParte = partesEspaco[1] || "00:00:00";
  let dParts = dataParte.split("/");
  if (dParts.length !== 3) return null;
  let dia = parseInt(dParts[0], 10);
  let mes = parseInt(dParts[1], 10);
  let ano = parseInt(dParts[2], 10);
  let hParts = horaParte.split(":");
  let hora = parseInt(hParts[0] || "0", 10);
  let min = parseInt(hParts[1] || "0", 10);
  let seg = parseInt(hParts[2] || "0", 10);
  let d = new Date(ano, mes - 1, dia, hora, min, seg);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * Limite global de 40 códigos de verificação por hora
 */
function verificarLimiteGlobalCodigos_() {
  const agoraMs = new Date().getTime();
  const horaKey = "vlimit_global_h_" + Math.floor(agoraMs / (3600 * 1000));
  const globalCount = parseInt(CacheService.getScriptCache().get(horaKey) || "0", 10);
  return globalCount >= 40;
}

function incrementarLimiteGlobalCodigos_() {
  const agoraMs = new Date().getTime();
  const horaKey = "vlimit_global_h_" + Math.floor(agoraMs / (3600 * 1000));
  const globalCount = parseInt(CacheService.getScriptCache().get(horaKey) || "0", 10);
  CacheService.getScriptCache().put(horaKey, String(globalCount + 1), 3600);
}

/**
 * Validação de sessão administrativa
 */
function exigirAdmin_(token) {
  if (!token) throw new Error("Acesso não autorizado. Token não informado.");
  const cache = CacheService.getScriptCache();
  const session = cache.get("adm_" + token);
  if (!session) {
    throw new Error("Sessão administrativa expirada ou inválida. Por favor, faça login novamente.");
  }
}

/**
 * Parse de data de nascimento ao meio-dia
 */
function parseDataNascimentoMeioDia_(nascStr) {
  if (!nascStr) return null;
  nascStr = String(nascStr).trim();
  let dia, mes, ano;

  if (nascStr.includes("-")) {
    let p = nascStr.split("-");
    if (p.length === 3) {
      if (p[0].length === 4) {
        ano = parseInt(p[0], 10);
        mes = parseInt(p[1], 10);
        dia = parseInt(p[2], 10);
      } else {
        dia = parseInt(p[0], 10);
        mes = parseInt(p[1], 10);
        ano = parseInt(p[2], 10);
      }
    }
  } else if (nascStr.includes("/")) {
    let p = nascStr.split("/");
    if (p.length === 3) {
      dia = parseInt(p[0], 10);
      mes = parseInt(p[1], 10);
      ano = parseInt(p[2], 10);
    }
  }

  if (!dia || !mes || !ano || isNaN(dia) || isNaN(mes) || isNaN(ano)) return null;
  let d = new Date(ano, mes - 1, dia, 12, 0, 0, 0);
  return isNaN(d.getTime()) ? null : d;
}

function calcularIdade_(dataNasc) {
  if (!(dataNasc instanceof Date) || isNaN(dataNasc.getTime())) return 0;
  let hoje = new Date();
  let idade = hoje.getFullYear() - dataNasc.getFullYear();
  let m = hoje.getMonth() - dataNasc.getMonth();
  if (m < 0 || (m === 0 && hoje.getDate() < dataNasc.getDate())) {
    idade--;
  }
  return idade;
}

function extrairDiaEMesNascimento_(dataVal, tz) {
  if (!dataVal) return null;
  if (dataVal instanceof Date) {
    return {
      dia: parseInt(Utilities.formatDate(dataVal, tz, "dd"), 10),
      mes: parseInt(Utilities.formatDate(dataVal, tz, "MM"), 10) - 1
    };
  }
  let s = String(dataVal).trim();
  let parsed = parseDataNascimentoMeioDia_(s);
  if (parsed) {
    return {
      dia: parsed.getDate(),
      mes: parsed.getMonth()
    };
  }
  return null;
}

function formatarNomeAniversariante_(nomeCompleto) {
  if (!nomeCompleto) return "";
  let partes = String(nomeCompleto).trim().split(/\s+/).filter(Boolean);
  return partes[0] || "";
}

function registrarAcessoLog_(email) {
  try {
    email = String(email || "Visitante").trim().toLowerCase();
    const tz = obterFusoHorario_();
    const agora = new Date();
    const hojeStr = Utilities.formatDate(agora, tz, "yyyy-MM-dd");
    const cacheKey = "log_" + encodeURIComponent(email) + "_" + hojeStr;

    if (CacheService.getScriptCache().get(cacheKey)) {
      return;
    }

    const ss = abrirPlanilha_();
    let sheet = ss.getSheetByName(ABA_LOG);
    if (!sheet) {
      sheet = ss.insertSheet(ABA_LOG);
      sheet.appendRow(["Data/Hora", "E-mail", "Data"]);
      sheet.getRange(1, 1, 1, 3).setFontWeight("bold");
    }

    const dataHoraStr = Utilities.formatDate(agora, tz, "dd/MM/yyyy HH:mm:ss");
    sheet.appendRow([dataHoraStr, email, hojeStr]);
    CacheService.getScriptCache().put(cacheKey, "1", 86400);
  } catch(e) {
    Logger.log("Erro log de acesso: " + e.message);
  }
}

function getHtmlPoliticaPrivacidade_() {
  return `
    <div class="doc-texto-legal">
      <h3 style="color:#0f382d; margin-top:0; font-family:'Cinzel', serif;">POLÍTICA DE PRIVACIDADE E PROTEÇÃO DE DADOS PESSOAIS</h3>
      <p style="font-size:0.75rem; color:#6b7280; margin-bottom:12px;">
        <strong>Tenda Espírita Caboclo Arranca Toco (TECAT)</strong><br>
        Versão ${VERSAO_PRIVACIDADE} &bull; Data de vigência: ${DATA_VIGENCIA}
      </p>

      <h4 style="color:#0f382d; margin-bottom:4px;">1. Quem somos</h4>
      <p>A <strong>Tenda Espírita Caboclo Arranca Toco (TECAT)</strong> é uma associação religiosa sem fins lucrativos, sediada no Rio de Janeiro - RJ, dedicada ao exercício da caridade, acolhimento espiritual e aos fundamentos da Umbanda Sagrada. No desenvolvimento de nossas atividades, tratamos dados pessoais com respeito à privacidade, boa-fé e em conformidade estrita com a Lei Geral de Proteção de Dados Pessoais (Lei Federal nº 13.709/2018 - LGPD).</p>

      <h4 style="color:#0f382d; margin-bottom:4px;">2. Dados pessoais que tratamos</h4>
      <ul>
        <li><strong>Nome completo:</strong> Identificação do frequentador ou médium e personalização do atendimento fraterno.</li>
        <li><strong>Número de WhatsApp:</strong> Comunicação rápida e avisos de utilidade pública do terreiro.</li>
        <li><strong>Data de nascimento:</strong> Felicitações na casa e controle de maioridade civil nos termos da legislação.</li>
        <li><strong>E-mail:</strong> Acesso à plataforma digital, validação de segurança via código de 6 dígitos e envio de comunicados aos que autorizarem.</li>
        <li><strong>Vínculo com a casa (Visitante/Consulente ou Médium/Filho de Santo):</strong> <em>Dado pessoal sensível referente a convicção religiosa (art. 5º, II da LGPD)</em>, tratado exclusivamente para organização dos trabalhos litúrgicos, corrente mediúnica e assistência aos consulentes, com consentimento específico.</li>
      </ul>

      <h4 style="color:#0f382d; margin-bottom:4px;">3. Tratamento de dados de crianças e adolescentes</h4>
      <p>O cadastramento de menores de 18 anos exige o consentimento específico fornecido por pelo menos um dos pais ou responsável legal, com a identificação formal deste, em cumprimento ao artigo 14 da LGPD.</p>

      <h4 style="color:#0f382d; margin-bottom:4px;">4. Não compartilhamento comercial</h4>
      <p>A TECAT não comercializa, não aluga e não compartilha seus dados pessoais com terceiros ou patrocinadores. Os dados ficam armazenados de forma restrita na infraestrutura segura do Google Workspace da instituição.</p>

      <h4 style="color:#0f382d; margin-bottom:4px;">5. Seus direitos como titular (Artigo 18 da LGPD)</h4>
      <p>Você pode a qualquer momento: confirmar a existência de tratamento, solicitar correção de dados, revogar seu consentimento ou pedir a exclusão total do cadastro respondendo a qualquer e-mail com a palavra <strong>SAIR</strong> ou escrevendo para ${CONFIG_EMAIL_CONTATO}.</p>

      <h4 style="color:#0f382d; margin-bottom:4px;">6. Encarregado pelo Tratamento de Dados (DPO)</h4>
      <p>Para dúvidas ou solicitações sobre seus dados pessoais:<br>
      <strong>Responsável:</strong> ${CONFIG_RESPONSAVEL_LGPD}<br>
      <strong>E-mail de Contato:</strong> <a href="mailto:${CONFIG_EMAIL_CONTATO}" style="color:#0f382d; font-weight:bold;">${CONFIG_EMAIL_CONTATO}</a></p>
    </div>
  `;
}

function getHtmlTermosUso_() {
  return `
    <div class="doc-texto-legal">
      <h3 style="color:#0f382d; margin-top:0; font-family:'Cinzel', serif;">TERMOS DE USO E DIRETRIZES DE CONVIVÊNCIA DIGITAL</h3>
      <p style="font-size:0.75rem; color:#6b7280; margin-bottom:12px;">
        <strong>Tenda Espírita Caboclo Arranca Toco (TECAT)</strong><br>
        Versão ${VERSAO_TERMOS} &bull; Data de vigência: ${DATA_VIGENCIA}
      </p>

      <h4 style="color:#0f382d; margin-bottom:4px;">1. Finalidade do Web App</h4>
      <p>Este aplicativo digital tem como única e exclusiva finalidade divulgar a agenda doutrinária de giras, fornecer orientações litúrgicas aos consulentes, difundir a didática dos orixás e facilitar doações espontâneas para a manutenção da tenda.</p>

      <h4 style="color:#0f382d; margin-bottom:4px;">2. Condutas e Respeito aos Preceitos</h4>
      <p>O usuário concorda em utilizar as informações com respeito às tradições de matriz africana, à diversidade e à fraternidade. Qualquer tentativa de invasão, sobrecarga ou uso malicioso do sistema ensejará o bloqueio imediato do acesso.</p>

      <h4 style="color:#0f382d; margin-bottom:4px;">3. Gratuidade e Doações Espontâneas</h4>
      <p>A Umbanda praticada na TECAT é caridade pura. Nenhuma consulta, passe ou trabalho espiritual é cobrado. A chave PIX disponibilizada destina-se estritamente à manutenção do espaço físico, contas de consumo e ações fraternas do terreiro.</p>

      <h4 style="color:#0f382d; margin-bottom:4px;">4. Modificações e Versionamento</h4>
      <p>A TECAT poderá atualizar estes termos periodicamente. Caso uma nova versão seja publicada, será exigido um novo aceite no acesso subsequente.</p>
    </div>
  `;
}

function getDocumentosLegais() {
  return {
    privacidade: {
      versao: VERSAO_PRIVACIDADE,
      vigencia: DATA_VIGENCIA,
      html: getHtmlPoliticaPrivacidade_()
    },
    termos: {
      versao: VERSAO_TERMOS,
      vigencia: DATA_VIGENCIA,
      html: getHtmlTermosUso_()
    }
  };
}

/**
 * ====================================================================
 * 4. VERIFICAÇÃO DE SITUAÇÃO DO USUÁRIO
 * precisaAceite = true se alguma versão aceita estiver vazia ou diferente da atual.
 * Retorna estritamente { cadastrado, primeiroNome, precisaAceite }.
 * ====================================================================
 */
function verificarSituacao(email) {
  try {
    if (!email) return { cadastrado: false, primeiroNome: "", precisaAceite: false };
    email = String(email).trim().toLowerCase();
    if (!email.includes("@")) return { cadastrado: false, primeiroNome: "", precisaAceite: false };

    registrarAcessoLog_(email);

    const sheet = garantirAbaFilhosDeSanto_();
    if (sheet.getLastRow() < 2) {
      return { cadastrado: false, primeiroNome: "", precisaAceite: false };
    }

    const col = obterMapaColunasFilhos_(sheet);
    const dados = sheet.getDataRange().getValues();
    for (let i = 1; i < dados.length; i++) {
      let emailPlanilha = String(dados[i][col.email] || "").trim().toLowerCase();
      if (emailPlanilha === email) {
        let nomeCompleto = String(dados[i][col.nome] || "").trim();
        let primeiroNome = nomeCompleto.split(/\s+/).filter(Boolean)[0] || email.split("@")[0];

        let versaoPriv = String(dados[i][col.versaoPrivacidade] || "").trim();
        let versaoTerm = String(dados[i][col.versaoTermos] || "").trim();

        // precisaAceite = true se alguma versão aceita estiver vazia ou diferente da atual
        let precisaAceite = (!versaoPriv || versaoPriv !== VERSAO_PRIVACIDADE || !versaoTerm || versaoTerm !== VERSAO_TERMOS);

        return {
          cadastrado: true,
          primeiroNome: primeiroNome,
          precisaAceite: precisaAceite
        };
      }
    }

    return { cadastrado: false, primeiroNome: "", precisaAceite: false };
  } catch(e) {
    return { cadastrado: false, primeiroNome: "", precisaAceite: false, erro: e.message };
  }
}

/**
 * ====================================================================
 * 5. SOLICITAR CÓDIGO DE VERIFICAÇÃO
 * finalidade: "cadastro" exige e-mail novo;
 *             "reaceite" e "preferencias" exigem e-mail já cadastrado.
 * Mantém 10 min, 5 tentativas, 3 envios/30 min.
 * Ajusta o texto do e-mail por finalidade.
 * ====================================================================
 */
function solicitarCodigoVerificacao(email, finalidade) {
  try {
    finalidade = String(finalidade || "cadastro").trim().toLowerCase();
    if (!email) return { ok: false, mensagem: "Informe um endereço de e-mail válido." };
    email = String(email).trim().toLowerCase();
    if (!email.includes("@") || !email.includes(".")) {
      return { ok: false, mensagem: "O e-mail informado parece inválido." };
    }

    // 1. Limite global de 40 códigos por hora
    if (verificarLimiteGlobalCodigos_()) {
      return {
        ok: false,
        limiteGlobal: true,
        mensagem: "Limite global de envio de códigos por hora atingido (40 envios/hora). Por favor, aguarde alguns minutos antes de tentar novamente."
      };
    }

    // 2. Checagem de existência na planilha FilhosDeSanto
    const sheet = garantirAbaFilhosDeSanto_();
    const col = obterMapaColunasFilhos_(sheet);
    let cadastrado = false;
    if (sheet && sheet.getLastRow() > 1) {
      const dados = sheet.getDataRange().getValues();
      for (let i = 1; i < dados.length; i++) {
        let emailPlanilha = String(dados[i][col.email] || "").trim().toLowerCase();
        if (emailPlanilha === email) {
          cadastrado = true;
          break;
        }
      }
    }

    // "cadastro" exige e-mail novo
    if (finalidade === "cadastro" && cadastrado) {
      return {
        ok: false,
        jaCadastrado: true,
        mensagem: "Este e-mail já está cadastrado na TECAT! Você pode entrar diretamente."
      };
    }

    // "reaceite" e "preferencias" exigem e-mail já cadastrado
    if ((finalidade === "reaceite" || finalidade === "preferencias") && !cadastrado) {
      return {
        ok: false,
        naoCadastrado: true,
        mensagem: "E-mail não localizado na base de membros da TECAT."
      };
    }

    // 3. Limite individual de 3 envios por e-mail a cada 30 minutos (1800s)
    const rateKey = "vlimit_" + encodeURIComponent(email) + "_" + finalidade;
    const tentativas = parseInt(CacheService.getScriptCache().get(rateKey) || "0", 10);
    if (tentativas >= 3) {
      return {
        ok: false,
        mensagem: "Limite de tentativas excedido para este e-mail. Por segurança, aguarde 30 minutos antes de solicitar um novo código."
      };
    }

    // 4. Checa cota diária do MailApp
    const quotaRestante = MailApp.getRemainingDailyQuota();
    if (quotaRestante <= 0) {
      return {
        ok: false,
        mensagem: "O limite diário de envio de e-mails da tenda foi atingido. Por favor, tente novamente amanhã."
      };
    }

    // 5. Gera código de 6 dígitos aleatório
    const codigo = String(Math.floor(100000 + Math.random() * 900000));
    const codeKey = "vcode_" + encodeURIComponent(email) + "_" + finalidade;

    // Guarda no cache por 10 minutos (600s) com 0 tentativas
    CacheService.getScriptCache().put(codeKey, JSON.stringify({ code: codigo, attempts: 0, finalidade: finalidade }), 600);
    CacheService.getScriptCache().put(rateKey, String(tentativas + 1), 1800);

    // Também grava chave genérica para compatibilidade
    CacheService.getScriptCache().put("vcode_" + encodeURIComponent(email), JSON.stringify({ code: codigo, attempts: 0, finalidade: finalidade }), 600);

    // Ajuste do texto do e-mail por finalidade
    let assunto = "";
    let corpo = "";

    if (finalidade === "cadastro") {
      assunto = "[TECAT] Seu código de confirmação de cadastro: " + codigo;
      corpo = "Axé! Seu código de verificação para confirmar o cadastro na TECAT é: " + codigo + ". Ele vale por 10 minutos. Se você não pediu este cadastro, ignore esta mensagem. Nenhum dado seu será guardado. Okê Caboclo! Família TECAT";
    } else if (finalidade === "reaceite") {
      assunto = "[TECAT] Código de segurança para atualização de termos: " + codigo;
      corpo = "Axé! Seu código de segurança para confirmar o aceite da Política de Privacidade e dos Termos de Uso da TECAT é: " + codigo + ". Ele vale por 10 minutos. Se você não solicitou este acesso, ignore esta mensagem. Okê Caboclo! Família TECAT";
    } else if (finalidade === "preferencias") {
      assunto = "[TECAT] Código de segurança para alteração de preferências: " + codigo;
      corpo = "Axé! Seu código de segurança para confirmar a atualização das suas preferências de privacidade na TECAT é: " + codigo + ". Ele vale por 10 minutos. Se você não solicitou esta alteração, ignore esta mensagem. Okê Caboclo! Família TECAT";
    } else {
      assunto = "[TECAT] Seu código de segurança: " + codigo;
      corpo = "Axé! Seu código de verificação TECAT é: " + codigo + ". Ele vale por 10 minutos. Okê Caboclo! Família TECAT";
    }

    MailApp.sendEmail({
      to: email,
      name: NOME_TENDA,
      subject: assunto,
      body: corpo
    });

    incrementarLimiteGlobalCodigos_();

    return {
      ok: true,
      mensagem: "Código de verificação enviado com sucesso para " + email + "! Verifique sua caixa de entrada e spam."
    };
  } catch(e) {
    return {
      ok: false,
      mensagem: "Erro ao processar envio do código: " + e.message
    };
  }
}

// Alias para chamadas da interface de reaceite
function solicitarCodigoParaAtualizacao(email) {
  return solicitarCodigoVerificacao(email, "reaceite");
}

/**
 * ====================================================================
 * 6. REGISTRAR ACEITE
 * Valida código;
 * Se versoesExibidas ≠ atuais, recusa com:
 * "Os documentos foram atualizados. Recarregue a página."
 * Grava versões, data, "Aceita E-mails", "Exibir Aniversário";
 * Preenche "E-mail Verificado em" se vazio;
 * Uma linha por documento no histórico; LockService.
 * ====================================================================
 */
function registrarAceite(email, codigo, aceites, versoesExibidas) {
  // Retrocompatibilidade se chamado como (email, payload)
  if (codigo && typeof codigo === "object" && !aceites) {
    const payload = codigo;
    codigo = payload.codigo;
    versoesExibidas = payload.versoesExibidas || { versaoPrivacidade: VERSAO_PRIVACIDADE, versaoTermos: VERSAO_TERMOS };
    aceites = {
      aceitaEmails: payload.aceitaEmails,
      exibirAniversario: payload.exibirAniversario
    };
  }

  if (!email) return { ok: false, mensagem: "E-mail não informado." };
  email = String(email).trim().toLowerCase();

  // 1. Se versoesExibidas ≠ atuais, recusa com a mensagem exata requerida
  if (!versoesExibidas || 
      String(versoesExibidas.versaoPrivacidade || "").trim() !== VERSAO_PRIVACIDADE || 
      String(versoesExibidas.versaoTermos || "").trim() !== VERSAO_TERMOS) {
    return {
      ok: false,
      versaoDivergente: true,
      mensagem: "Os documentos foram atualizados. Recarregue a página."
    };
  }

  // 2. Validação do código
  codigo = String(codigo || "").trim();
  if (!codigo) {
    return {
      ok: false,
      precisaCodigo: true,
      mensagem: "Por favor, digite o código de 6 dígitos enviado para seu e-mail."
    };
  }

  const codeKeyReaceite = "vcode_" + encodeURIComponent(email) + "_reaceite";
  const codeKeyGenerica = "vcode_" + encodeURIComponent(email);
  let itemCacheStr = CacheService.getScriptCache().get(codeKeyReaceite) || CacheService.getScriptCache().get(codeKeyGenerica);
  let chaveUtilizada = CacheService.getScriptCache().get(codeKeyReaceite) ? codeKeyReaceite : codeKeyGenerica;

  if (!itemCacheStr) {
    return {
      ok: false,
      expirado: true,
      mensagem: "Código expirado ou não encontrado. Por favor, solicite um novo código."
    };
  }

  let itemCache;
  try {
    itemCache = JSON.parse(itemCacheStr);
  } catch(e) {
    itemCache = { code: itemCacheStr, attempts: 0 };
  }

  if (itemCache.attempts >= 5) {
    CacheService.getScriptCache().remove(chaveUtilizada);
    return {
      ok: false,
      bloqueado: true,
      mensagem: "Número de tentativas incorretas excedido. Solicite um novo código."
    };
  }

  if (codigo !== itemCache.code) {
    itemCache.attempts = (itemCache.attempts || 0) + 1;
    if (itemCache.attempts >= 5) {
      CacheService.getScriptCache().remove(chaveUtilizada);
      return {
        ok: false,
        bloqueado: true,
        mensagem: "Código incorreto. Limite de 5 tentativas excedido. Solicite outro."
      };
    } else {
      CacheService.getScriptCache().put(chaveUtilizada, JSON.stringify(itemCache), 600);
      return {
        ok: false,
        mensagem: "Código incorreto. Tentativa " + itemCache.attempts + " de 5."
      };
    }
  }

  // 3. LockService
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch(e) {
    return { ok: false, mensagem: "Sistema ocupado. Tente novamente em alguns segundos." };
  }

  try {
    const sheet = garantirAbaFilhosDeSanto_();
    if (sheet.getLastRow() < 2) {
      return { ok: false, mensagem: "Cadastro não localizado." };
    }

    const col = obterMapaColunasFilhos_(sheet);
    const valores = sheet.getDataRange().getValues();
    let linhaEncontrada = -1;
    let linhaDados = null;

    for (let i = 1; i < valores.length; i++) {
      let emailPlanilha = String(valores[i][col.email] || "").trim().toLowerCase();
      if (emailPlanilha === email) {
        linhaEncontrada = i + 1;
        linhaDados = valores[i];
        break;
      }
    }

    if (linhaEncontrada === -1) {
      return { ok: false, mensagem: "E-mail não encontrado na base de membros." };
    }

    const agora = new Date();
    const tz = obterFusoHorario_();
    const dataHoraStr = Utilities.formatDate(agora, tz, "dd/MM/yyyy HH:mm:ss");
    const dataHoraCurta = Utilities.formatDate(agora, tz, "dd/MM/yyyy HH:mm");
    const termoLgpdRegistro = dataHoraCurta + " | Política v" + VERSAO_PRIVACIDADE + " e Termos v" + VERSAO_TERMOS;

    const aceitaEmailsVal = aceites && aceites.aceitaEmails === true;
    const exibirAnivVal = aceites && aceites.exibirAniversario === true;

    // Grava versões, data, "Aceita E-mails", "Exibir Aniversário"
    sheet.getRange(linhaEncontrada, col.versaoPrivacidade + 1).setValue(VERSAO_PRIVACIDADE);
    sheet.getRange(linhaEncontrada, col.versaoTermos + 1).setValue(VERSAO_TERMOS);
    sheet.getRange(linhaEncontrada, col.aceiteDocsEm + 1).setValue(dataHoraStr);
    sheet.getRange(linhaEncontrada, col.aceitaEmails + 1).setValue(aceitaEmailsVal ? "Sim" : "Não");
    sheet.getRange(linhaEncontrada, col.exibeAniv + 1).setValue(exibirAnivVal ? "Sim" : "Não");
    sheet.getRange(linhaEncontrada, col.lgpd + 1).setValue(termoLgpdRegistro);

    // Preenche "E-mail Verificado em" se estiver vazio
    let verificadoEmAtual = String(linhaDados[col.verificadoEm] || "").trim();
    if (!verificadoEmAtual) {
      sheet.getRange(linhaEncontrada, col.verificadoEm + 1).setValue(dataHoraStr);
    }

    // Só apaga código do cache depois de gravar com sucesso
    CacheService.getScriptCache().remove(chaveUtilizada);
    CacheService.getScriptCache().remove(codeKeyReaceite);
    CacheService.getScriptCache().remove(codeKeyGenerica);

    // Uma linha por documento no histórico
    registrarHistoricoAceite_(email, "Política de Privacidade", VERSAO_PRIVACIDADE, "Aceitou");
    registrarHistoricoAceite_(email, "Termos de Uso", VERSAO_TERMOS, "Aceitou");

    let nomeCompleto = String(linhaDados[col.nome] || "").trim();
    let primeiroNome = nomeCompleto.split(/\s+/).filter(Boolean)[0] || email.split("@")[0];

    return {
      ok: true,
      primeiroNome: primeiroNome,
      mensagem: "Regras e consentimentos atualizados com sucesso! Axé!"
    };
  } catch(err) {
    return { ok: false, mensagem: "Erro ao registrar aceite: " + err.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Registra a recusa dos documentos
 */
function registrarRecusaAceite(email) {
  try {
    if (!email) return { ok: false };
    email = String(email).trim().toLowerCase();

    const sheet = garantirAbaFilhosDeSanto_();
    if (sheet.getLastRow() > 1) {
      const col = obterMapaColunasFilhos_(sheet);
      const valores = sheet.getDataRange().getValues();
      for (let i = 1; i < valores.length; i++) {
        let emailPlanilha = String(valores[i][col.email] || "").trim().toLowerCase();
        if (emailPlanilha === email) {
          sheet.getRange(i + 1, col.aceitaEmails + 1).setValue("Não");
          break;
        }
      }
    }

    registrarHistoricoAceite_(email, "Política e Termos", VERSAO_PRIVACIDADE, "Recusou");
    return { ok: true };
  } catch(e) {
    return { ok: false, mensagem: e.message };
  }
}

/**
 * ====================================================================
 * 7. CADASTRAR PESSOA NO SISTEMA
 * Exige aceite de privacidade, termos e e-mails;
 * Grava versões e histórico.
 * Menor de 18 anos exige responsavelLegal e declaracaoResponsavel = true.
 * ====================================================================
 */
function cadastrarPessoaNoSistema(dados) {
  if (!dados) return { ok: false, mensagem: "Dados não fornecidos." };

  const email = String(dados.email || "").trim().toLowerCase();
  const nome = String(dados.nome || "").trim();
  const whatsapp = String(dados.whatsapp || "").trim();
  const nascimentoStr = String(dados.nascimento || "").trim();
  const vinculo = String(dados.vinculo || "Visitante / Consulente").trim();
  const codigo = String(dados.codigo || "").trim();

  const aceitePrivacidade = (dados.aceitePrivacidade === true);
  const aceiteTermos = (dados.aceiteTermos === true);
  const aceitaEmails = (dados.aceitaEmails === true);
  const exibeAniversario = (dados.exibeAniversario === true);

  const responsavelLegal = String(dados.responsavelLegal || "").trim();
  const declaracaoResponsavel = (dados.declaracaoResponsavel === true || dados.aceiteResponsavel === true);

  // 1. Exige aceite de privacidade, termos e e-mails
  if (!aceitePrivacidade) {
    return { ok: false, mensagem: "É obrigatório aceitar a Política de Privacidade para prosseguir." };
  }
  if (!aceiteTermos) {
    return { ok: false, mensagem: "É obrigatório aceitar os Termos de Uso para prosseguir." };
  }
  if (!aceitaEmails) {
    return { ok: false, mensagem: "É obrigatório aceitar o recebimento de comunicados por e-mail para prosseguir com o cadastro." };
  }

  // 2. Validações de campos obrigatórios
  if (!email || !email.includes("@")) {
    return { ok: false, mensagem: "Por favor, informe um e-mail válido." };
  }

  const partesNome = nome.split(/\s+/).filter(Boolean);
  if (partesNome.length < 2) {
    return { ok: false, mensagem: "Por favor, informe seu nome completo (ao menos nome e sobrenome)." };
  }

  const digitosWhats = whatsapp.replace(/\D/g, "");
  if (digitosWhats.length < 10) {
    return { ok: false, mensagem: "Por favor, informe um WhatsApp válido com DDD (ao menos 10 dígitos)." };
  }

  const dataNascObj = parseDataNascimentoMeioDia_(nascimentoStr);
  if (!dataNascObj || isNaN(dataNascObj.getTime())) {
    return { ok: false, mensagem: "Por favor, informe uma data de nascimento válida." };
  }

  let hoje = new Date();
  if (dataNascObj.getTime() > hoje.getTime()) {
    return { ok: false, mensagem: "A data de nascimento não pode estar no futuro." };
  }

  // Menor de 18 anos exige responsavelLegal e declaracaoResponsavel = true
  const idade = calcularIdade_(dataNascObj);
  if (idade < 18) {
    if (!responsavelLegal || responsavelLegal.split(/\s+/).filter(Boolean).length < 2) {
      return { ok: false, mensagem: "Para menores de 18 anos, é obrigatório informar o nome completo do pai, mãe ou responsável legal." };
    }
    if (!declaracaoResponsavel) {
      return { ok: false, mensagem: "É obrigatória a declaração de autorização do responsável legal para menores de 18 anos." };
    }
  }

  // 3. Validação do código de 6 dígitos no CacheService
  const codeKeyCadastro = "vcode_" + encodeURIComponent(email) + "_cadastro";
  const codeKeyGenerica = "vcode_" + encodeURIComponent(email);
  let itemCacheStr = CacheService.getScriptCache().get(codeKeyCadastro) || CacheService.getScriptCache().get(codeKeyGenerica);
  let chaveUtilizada = CacheService.getScriptCache().get(codeKeyCadastro) ? codeKeyCadastro : codeKeyGenerica;

  if (!itemCacheStr) {
    return {
      ok: false,
      expirado: true,
      mensagem: "Código expirado ou não encontrado. Por favor, solicite um novo código."
    };
  }

  let itemCache;
  try {
    itemCache = JSON.parse(itemCacheStr);
  } catch(e) {
    itemCache = { code: itemCacheStr, attempts: 0 };
  }

  if (itemCache.attempts >= 5) {
    CacheService.getScriptCache().remove(chaveUtilizada);
    return {
      ok: false,
      bloqueado: true,
      mensagem: "Número máximo de 5 tentativas excedido. O código foi invalidado. Solicite outro."
    };
  }

  if (codigo !== itemCache.code) {
    itemCache.attempts = (itemCache.attempts || 0) + 1;
    if (itemCache.attempts >= 5) {
      CacheService.getScriptCache().remove(chaveUtilizada);
      return {
        ok: false,
        bloqueado: true,
        mensagem: "Código incorreto. Limite de 5 tentativas excedido. Solicite outro."
      };
    } else {
      CacheService.getScriptCache().put(chaveUtilizada, JSON.stringify(itemCache), 600);
      return {
        ok: false,
        mensagem: "Código incorreto. Tentativa " + itemCache.attempts + " de 5."
      };
    }
  }

  // 4. Gravação com LockService
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
  } catch(e) {
    return {
      ok: false,
      mensagem: "O sistema está processando outras gravações no momento. Tente novamente em alguns segundos."
    };
  }

  try {
    const sheet = garantirAbaFilhosDeSanto_();
    const col = obterMapaColunasFilhos_(sheet);

    // Checagem de duplicidade dentro do lock
    if (sheet.getLastRow() > 1) {
      const valores = sheet.getDataRange().getValues();
      for (let i = 1; i < valores.length; i++) {
        let emailExistente = String(valores[i][col.email] || "").trim().toLowerCase();
        if (emailExistente === email) {
          let nomeCadastrado = valores[i][col.nome] || nome;
          CacheService.getScriptCache().remove(chaveUtilizada);
          return {
            ok: true,
            jaCadastrado: true,
            primeiroNome: String(nomeCadastrado).split(/\s+/).filter(Boolean)[0],
            mensagem: "Este e-mail já estava cadastrado! Seu acesso foi liberado com sucesso."
          };
        }
      }
    }

    const agora = new Date();
    const tz = obterFusoHorario_();
    const carimboDataHora = Utilities.formatDate(agora, tz, "dd/MM/yyyy HH:mm:ss");
    const dataHoraCurta = Utilities.formatDate(agora, tz, "dd/MM/yyyy HH:mm");
    const termoLgpdRegistro = dataHoraCurta + " | Política v" + VERSAO_PRIVACIDADE + " e Termos v" + VERSAO_TERMOS;

    const aceitaEmailsStr = aceitaEmails ? "Sim" : "Não";
    const exibeAnivStr = exibeAniversario ? "Sim" : "Não";
    const verificadoEmStr = carimboDataHora;
    const respLegalStr = (idade < 18) ? responsavelLegal : "";

    const lastCol = sheet.getLastColumn();
    let novaLinha = new Array(lastCol).fill("");
    novaLinha[col.carimbo] = agora;
    novaLinha[col.nome] = nome;
    novaLinha[col.whatsapp] = "'" + digitosWhats;
    novaLinha[col.nascimento] = dataNascObj;
    novaLinha[col.email] = email;
    novaLinha[col.vinculo] = vinculo;
    novaLinha[col.orixas] = dados.orixas || "";
    novaLinha[col.lgpd] = termoLgpdRegistro;
    novaLinha[col.aceitaEmails] = aceitaEmailsStr;
    novaLinha[col.exibeAniv] = exibeAnivStr;
    novaLinha[col.verificadoEm] = verificadoEmStr;
    novaLinha[col.versaoPrivacidade] = VERSAO_PRIVACIDADE;
    novaLinha[col.versaoTermos] = VERSAO_TERMOS;
    novaLinha[col.aceiteDocsEm] = carimboDataHora;
    novaLinha[col.responsavelLegal] = respLegalStr;

    sheet.appendRow(novaLinha);

    const numLinha = sheet.getLastRow();
    sheet.getRange(numLinha, col.whatsapp + 1).setNumberFormat("@");
    sheet.getRange(numLinha, col.nascimento + 1).setNumberFormat("dd/MM/yyyy");

    // SÓ APAGA O CÓDIGO DO CACHE DEPOIS DE GRAVAR COM SUCESSO
    CacheService.getScriptCache().remove(chaveUtilizada);
    CacheService.getScriptCache().remove(codeKeyCadastro);
    CacheService.getScriptCache().remove(codeKeyGenerica);

    // Grava histórico
    registrarHistoricoAceite_(email, "Política de Privacidade", VERSAO_PRIVACIDADE, "Aceitou");
    registrarHistoricoAceite_(email, "Termos de Uso", VERSAO_TERMOS, "Aceitou");

    registrarAcessoLog_(email);

    return {
      ok: true,
      primeiroNome: partesNome[0],
      mensagem: "Cadastro confirmado com sucesso! Axé e seja muito bem-vindo(a) à TECAT!"
    };
  } catch(err) {
    return { ok: false, mensagem: "Erro ao gravar cadastro: " + err.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * ====================================================================
 * 8. ATUALIZAR PREFERÊNCIAS
 * atualizarPreferencias(email, codigo, {aceitaEmails, exibirAniversario})
 * ====================================================================
 */
function atualizarPreferencias(email, codigo, prefs) {
  if (!email || !prefs) return { ok: false, mensagem: "Dados incompletos." };
  email = String(email).trim().toLowerCase();
  codigo = String(codigo || "").trim();

  if (!codigo) {
    return { ok: false, mensagem: "Código de confirmação não informado." };
  }

  // Validação do código de 6 dígitos no CacheService
  const codeKeyPrefs = "vcode_" + encodeURIComponent(email) + "_preferencias";
  const codeKeyGenerica = "vcode_" + encodeURIComponent(email);
  let itemCacheStr = CacheService.getScriptCache().get(codeKeyPrefs) || CacheService.getScriptCache().get(codeKeyGenerica);
  let chaveUtilizada = CacheService.getScriptCache().get(codeKeyPrefs) ? codeKeyPrefs : codeKeyGenerica;

  if (!itemCacheStr) {
    return {
      ok: false,
      expirado: true,
      mensagem: "Código expirado ou não encontrado. Por favor, solicite um novo código."
    };
  }

  let itemCache;
  try {
    itemCache = JSON.parse(itemCacheStr);
  } catch(e) {
    itemCache = { code: itemCacheStr, attempts: 0 };
  }

  if (itemCache.attempts >= 5) {
    CacheService.getScriptCache().remove(chaveUtilizada);
    return {
      ok: false,
      bloqueado: true,
      mensagem: "Número máximo de 5 tentativas excedido. Solicite outro código."
    };
  }

  if (codigo !== itemCache.code) {
    itemCache.attempts = (itemCache.attempts || 0) + 1;
    if (itemCache.attempts >= 5) {
      CacheService.getScriptCache().remove(chaveUtilizada);
      return {
        ok: false,
        bloqueado: true,
        mensagem: "Código incorreto. Limite de 5 tentativas excedido. Solicite outro."
      };
    } else {
      CacheService.getScriptCache().put(chaveUtilizada, JSON.stringify(itemCache), 600);
      return {
        ok: false,
        mensagem: "Código incorreto. Tentativa " + itemCache.attempts + " de 5."
      };
    }
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch(e) {
    return { ok: false, mensagem: "Sistema ocupado. Tente novamente em alguns segundos." };
  }

  try {
    const sheet = garantirAbaFilhosDeSanto_();
    if (sheet.getLastRow() < 2) return { ok: false, mensagem: "Cadastro não localizado." };

    const col = obterMapaColunasFilhos_(sheet);
    const valores = sheet.getDataRange().getValues();
    let linhaEncontrada = -1;

    for (let i = 1; i < valores.length; i++) {
      let emailPlanilha = String(valores[i][col.email] || "").trim().toLowerCase();
      if (emailPlanilha === email) {
        linhaEncontrada = i + 1;
        break;
      }
    }

    if (linhaEncontrada === -1) {
      return { ok: false, mensagem: "Usuário não localizado na base de membros." };
    }

    const aceitaEmailsStr = prefs.aceitaEmails ? "Sim" : "Não";
    const exibeAnivStr = prefs.exibirAniversario ? "Sim" : "Não";

    sheet.getRange(linhaEncontrada, col.aceitaEmails + 1).setValue(aceitaEmailsStr);
    sheet.getRange(linhaEncontrada, col.exibeAniv + 1).setValue(exibeAnivStr);

    // Apaga código do cache só após sucesso
    CacheService.getScriptCache().remove(chaveUtilizada);
    CacheService.getScriptCache().remove(codeKeyPrefs);
    CacheService.getScriptCache().remove(codeKeyGenerica);

    registrarHistoricoAceite_(email, "Preferências de Privacidade", VERSAO_PRIVACIDADE, "Atualizou preferências");

    return {
      ok: true,
      mensagem: "Suas preferências de privacidade foram atualizadas com sucesso!"
    };
  } catch(e) {
    return { ok: false, mensagem: "Erro ao atualizar: " + e.message };
  } finally {
    lock.releaseLock();
  }
}

// Alias para compatibilidade
function atualizarPreferenciasPrivacidade(email, dados) {
  return atualizarPreferencias(email, dados ? dados.codigo : "", dados);
}

/**
 * ====================================================================
 * 9. GESTÃO (EXIGEM TOKEN):
 * - getRelatorioGestao
 * - descadastrarEmails
 * - excluirCadastro
 * - avisarPendentes
 * ====================================================================
 */
function getRelatorioGestao(token) {
  exigirAdmin_(token);

  try {
    const sheet = garantirAbaFilhosDeSanto_();
    let lista = [];
    let totalCadastros = 0;
    let totalEmDia = 0;

    if (sheet && sheet.getLastRow() > 1) {
      const col = obterMapaColunasFilhos_(sheet);
      const dados = sheet.getDataRange().getValues();
      for (let i = 1; i < dados.length; i++) {
        let email = String(dados[i][col.email] || "").trim();
        if (!email) continue;
        totalCadastros++;

        let vPriv = String(dados[i][col.versaoPrivacidade] || "").trim();
        let vTerm = String(dados[i][col.versaoTermos] || "").trim();
        let aceiteEm = String(dados[i][col.aceiteDocsEm] || "").trim();
        let verifEm = String(dados[i][col.verificadoEm] || "").trim();

        // Em dia: ambas as versões coincidem e não estão vazias
        let emDia = (vPriv === VERSAO_PRIVACIDADE && vTerm === VERSAO_TERMOS && vPriv && vTerm);
        if (emDia) totalEmDia++;

        lista.push({
          linha: i + 1,
          nome: String(dados[i][col.nome] || "").trim(),
          email: email,
          whatsapp: String(dados[i][col.whatsapp] || "").trim().replace(/^'/, ""),
          vinculo: String(dados[i][col.vinculo] || "Visitante").trim(),
          aceitaEmails: String(dados[i][col.aceitaEmails] || "Não").trim(),
          exibeAniv: String(dados[i][col.exibeAniv] || "Não").trim(),
          verificadoEm: verifEm,
          versaoPrivacidade: vPriv || "-",
          versaoTermos: vTerm || "-",
          aceiteDocumentosEm: aceiteEm || "-",
          responsavelLegal: String(dados[i][col.responsavelLegal] || "").trim(),
          emDia: emDia,
          situacaoAceite: emDia ? "Em dia" : "Pendente"
        });
      }
    }

    return {
      ok: true,
      cadastros: lista,
      totalCadastros: totalCadastros,
      totalEmDia: totalEmDia,
      pendentes: (totalCadastros - totalEmDia),
      versaoPrivacidadeAtual: VERSAO_PRIVACIDADE,
      versaoTermosAtual: VERSAO_TERMOS
    };
  } catch(e) {
    return { ok: false, mensagem: "Erro ao carregar dados de gestão: " + e.message };
  }
}

/**
 * Descadastra o e-mail de um membro das comunicações e registra no histórico
 */
function descadastrarEmails(token, email) {
  exigirAdmin_(token);
  if (!email) return { sucesso: false, mensagem: "E-mail não informado." };
  email = String(email).trim().toLowerCase();

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = garantirAbaFilhosDeSanto_();
    if (sheet.getLastRow() < 2) return { sucesso: false, mensagem: "Nenhum cadastro encontrado." };

    const col = obterMapaColunasFilhos_(sheet);
    const dados = sheet.getDataRange().getValues();
    let linhaEncontrada = -1;

    for (let i = 1; i < dados.length; i++) {
      let emailPlanilha = String(dados[i][col.email] || "").trim().toLowerCase();
      if (emailPlanilha === email) {
        linhaEncontrada = i + 1;
        break;
      }
    }

    if (linhaEncontrada === -1) {
      return { sucesso: false, mensagem: "Cadastro não localizado para o e-mail informado." };
    }

    sheet.getRange(linhaEncontrada, col.aceitaEmails + 1).setValue("Não");
    registrarHistoricoAceite_(email, "Comunicações por E-mail", VERSAO_PRIVACIDADE, "Descadastrado pela Gestão");

    return { sucesso: true, mensagem: "E-mail " + email + " descadastrado com sucesso das comunicações." };
  } catch(e) {
    return { sucesso: false, mensagem: "Erro ao descadastrar e-mail: " + e.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Exclui o cadastro de um membro e registra a exclusão no histórico
 */
function excluirCadastro(token, email) {
  exigirAdmin_(token);
  if (!email) return { sucesso: false, mensagem: "E-mail não informado." };
  email = String(email).trim().toLowerCase();

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = garantirAbaFilhosDeSanto_();
    if (sheet.getLastRow() < 2) return { sucesso: false, mensagem: "Nenhum cadastro encontrado." };

    const col = obterMapaColunasFilhos_(sheet);
    const dados = sheet.getDataRange().getValues();
    let linhaEncontrada = -1;

    for (let i = 1; i < dados.length; i++) {
      let emailPlanilha = String(dados[i][col.email] || "").trim().toLowerCase();
      if (emailPlanilha === email) {
        linhaEncontrada = i + 1;
        break;
      }
    }

    if (linhaEncontrada === -1) {
      return { sucesso: false, mensagem: "Cadastro não localizado para o e-mail informado." };
    }

    sheet.deleteRow(linhaEncontrada);
    registrarHistoricoAceite_(email, "Cadastro Completo", VERSAO_PRIVACIDADE, "Excluído pela Gestão");

    return { sucesso: true, mensagem: "Cadastro de " + email + " excluído com sucesso." };
  } catch(e) {
    return { sucesso: false, mensagem: "Erro ao excluir cadastro: " + e.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Envia e-mail de aviso aos pendentes não avisados nos últimos 30 dias
 */
function avisarPendentes(token) {
  exigirAdmin_(token);

  try {
    const quotaRestante = MailApp.getRemainingDailyQuota();
    if (quotaRestante <= 0) {
      return {
        sucesso: false,
        mensagem: "Cota diária de envio de e-mails atingida. Tente amanhã."
      };
    }

    const sheetFilhos = garantirAbaFilhosDeSanto_();
    const sheetHist = garantirAbaHistoricoAceites_();

    const col = obterMapaColunasFilhos_(sheetFilhos);
    const dadosFilhos = sheetFilhos.getDataRange().getValues();
    const dadosHist = sheetHist.getDataRange().getValues();

    // Mapeia e-mails avisados nos últimos 30 dias
    const agoraMs = new Date().getTime();
    const limite30DiasMs = 30 * 24 * 60 * 60 * 1000;
    const avisadosUltimos30Dias = new Set();

    for (let h = 1; h < dadosHist.length; h++) {
      let emailHist = String(dadosHist[h][1] || "").trim().toLowerCase();
      let acao = String(dadosHist[h][4] || "").trim();
      if (acao === "Avisado") {
        let dataAviso = parseDataHoraHistorico_(dadosHist[h][0]);
        if (dataAviso && (agoraMs - dataAviso.getTime() < limite30DiasMs)) {
          avisadosUltimos30Dias.add(emailHist);
        }
      }
    }

    let pendentesParaAvisar = [];
    for (let i = 1; i < dadosFilhos.length; i++) {
      let email = String(dadosFilhos[i][col.email] || "").trim().toLowerCase();
      if (!email) continue;

      let vPriv = String(dadosFilhos[i][col.versaoPrivacidade] || "").trim();
      let vTerm = String(dadosFilhos[i][col.versaoTermos] || "").trim();

      let emDia = (vPriv === VERSAO_PRIVACIDADE && vTerm === VERSAO_TERMOS && vPriv && vTerm);
      if (!emDia && !avisadosUltimos30Dias.has(email)) {
        pendentesParaAvisar.push(email);
      }
    }

    if (pendentesParaAvisar.length === 0) {
      return {
        sucesso: true,
        enviados: 0,
        mensagem: "Todos os cadastros pendentes já foram avisados nos últimos 30 dias."
      };
    }

    const maxEnvios = Math.min(pendentesParaAvisar.length, quotaRestante);
    const linkSite = obterUrlSite_();
    const assunto = "[TECAT] Atualizamos nossa Política de Privacidade e nossos Termos de Uso";
    const texto = "Axé! Atualizamos as regras do site da TECAT para cumprir a LGPD. No próximo acesso, leia e aceite os novos documentos. Até lá, você não receberá nossos comunicados. Acesse: " + linkSite + ". Okê Caboclo! Família TECAT";

    let enviados = 0;
    for (let j = 0; j < maxEnvios; j++) {
      let destEmail = pendentesParaAvisar[j];
      MailApp.sendEmail({
        to: destEmail,
        name: NOME_TENDA,
        subject: assunto,
        body: texto
      });

      registrarHistoricoAceite_(destEmail, "Aviso de Atualização", VERSAO_PRIVACIDADE, "Avisado");
      enviados++;
    }

    return {
      sucesso: true,
      enviados: enviados,
      totalPendentes: pendentesParaAvisar.length,
      mensagem: "Aviso enviado com sucesso para " + enviados + " membro(s) pendente(s)."
    };
  } catch(e) {
    return { sucesso: false, mensagem: "Erro ao avisar pendentes: " + e.message };
  }
}

// Alias para manter compatibilidade
function avisarCadastrosPendentes(token) {
  return avisarPendentes(token);
}

/**
 * ====================================================================
 * 10. ENVIAR E-MAIL DE ATUALIZAÇÃO / COMUNICADO
 * Só envia para quem tem:
 * - "Aceita E-mails" = Sim
 * - Aceite em dia (versões de privacidade e termos atuais)
 * Acrescenta ao rodapé o link [ENDEREÇO DO SITE]/privacidade.html
 * ====================================================================
 */
function enviarEmailAtualizacao(token, assunto, mensagem) {
  exigirAdmin_(token);

  if (!assunto || !mensagem) {
    return { sucesso: false, mensagem: "Assunto e mensagem são obrigatórios." };
  }

  try {
    const sheet = garantirAbaFilhosDeSanto_();
    if (sheet.getLastRow() < 2) {
      return { sucesso: false, mensagem: "Nenhum cadastro encontrado." };
    }

    const col = obterMapaColunasFilhos_(sheet);
    const dados = sheet.getDataRange().getValues();
    let listaEnvio = [];

    for (let i = 1; i < dados.length; i++) {
      let email = String(dados[i][col.email] || "").trim().toLowerCase();
      let aceitaEmails = String(dados[i][col.aceitaEmails] || "").trim().toLowerCase() === "sim";
      let vPriv = String(dados[i][col.versaoPrivacidade] || "").trim();
      let vTerm = String(dados[i][col.versaoTermos] || "").trim();

      // Só "Aceita E-mails" = Sim e aceite em dia
      let aceiteEmDia = (vPriv === VERSAO_PRIVACIDADE && vTerm === VERSAO_TERMOS && vPriv && vTerm);

      if (email && aceitaEmails && aceiteEmDia) {
        listaEnvio.push(email);
      }
    }

    if (listaEnvio.length === 0) {
      return {
        sucesso: false,
        mensagem: "Nenhum membro com aceite em dia autorizou o recebimento de comunicados."
      };
    }

    const quota = MailApp.getRemainingDailyQuota();
    if (quota < listaEnvio.length) {
      return {
        sucesso: false,
        mensagem: "Cota diária insuficiente (" + quota + " envios restantes para " + listaEnvio.length + " destinatários)."
      };
    }

    const linkSite = obterUrlSite_().replace(/\/$/, "");
    const linkPrivacidade = linkSite + "/privacidade.html";
    const rodapePadrao = "\n\n---\nVocê recebeu este comunicado oficial da Tenda Espírita Caboclo Arranca Toco (TECAT) porque autorizou o recebimento e está com o consentimento em dia. Para consultar nossos termos e sua privacidade, acesse: " + linkPrivacidade + " ou responda este e-mail com a palavra SAIR.";
    const corpoCompleto = mensagem + rodapePadrao;
    const assuntoOficial = "[TECAT] " + assunto;

    let enviados = 0;
    for (let j = 0; j < listaEnvio.length; j++) {
      MailApp.sendEmail({
        to: listaEnvio[j],
        name: NOME_TENDA,
        subject: assuntoOficial,
        body: corpoCompleto
      });
      enviados++;
    }

    return {
      sucesso: true,
      enviados: enviados,
      totalDestinatarios: listaEnvio.length,
      mensagem: "Comunicado disparado com sucesso para " + enviados + " membro(s) com consentimento em dia!"
    };
  } catch(e) {
    return { sucesso: false, mensagem: "Erro ao disparar comunicado: " + e.message };
  }
}

// Alias para manter compatibilidade com telas administrativas existentes
function dispararComunicadoEmail(token, assunto, mensagem) {
  return enviarEmailAtualizacao(token, assunto, mensagem);
}

/**
 * Funções de Carregamento de Dados da Aplicação
 */
function getDadosIniciais() {
  return {
    agenda: getAgenda(),
    casa: getDadosGeraisCasa(),
    conteudo: getConteudoDidatico(),
    aniversariantes: getAniversariantesDoMes(),
    versaoPrivacidade: VERSAO_PRIVACIDADE,
    versaoTermos: VERSAO_TERMOS
  };
}

function getAgenda() {
  try {
    const ss = abrirPlanilha_();
    const sheet = ss.getSheetByName(ABA_AGENDA);
    if (!sheet || sheet.getLastRow() < 2) return [];

    const tz = obterFusoHorario_();
    const dados = sheet.getDataRange().getValues();
    const cabecalho = dados[0];
    const temColunaId = String(cabecalho[0]).trim().toUpperCase() === "ID";

    let eventos = [];
    let hojeZero = new Date();
    hojeZero.setHours(0, 0, 0, 0);

    for (let i = 1; i < dados.length; i++) {
      let linha = dados[i];
      let idGira = temColunaId ? String(linha[0] || ("gira_" + (i + 1))) : ("gira_" + (i + 1));
      let dataBruta = temColunaId ? linha[1] : linha[0];
      let horaBruta = temColunaId ? linha[2] : linha[1];
      let eventoBruto = temColunaId ? linha[3] : linha[2];
      let descBruta = temColunaId ? linha[4] : linha[3];

      if (eventoBruto && dataBruta) {
        let diaStr = "", mesStr = "", anoStr = "";
        let dataObj = null;

        if (dataBruta instanceof Date) {
          diaStr = Utilities.formatDate(dataBruta, tz, "dd");
          mesStr = Utilities.formatDate(dataBruta, tz, "MM");
          anoStr = Utilities.formatDate(dataBruta, tz, "yyyy");
          dataObj = dataBruta;
        } else {
          let s = String(dataBruta).trim();
          if (s.includes("-")) {
            let p = s.split("-");
            if (p[0].length === 4) {
              anoStr = p[0];
              mesStr = p[1].padStart(2, "0");
              diaStr = p[2].padStart(2, "0");
            } else {
              diaStr = p[0].padStart(2, "0");
              mesStr = p[1].padStart(2, "0");
              anoStr = p[2];
            }
          } else if (s.includes("/")) {
            let p = s.split("/");
            diaStr = p[0].padStart(2, "0");
            mesStr = p[1].padStart(2, "0");
            anoStr = p[2];
          }
          if (diaStr && mesStr && anoStr) {
            dataObj = new Date(parseInt(anoStr, 10), parseInt(mesStr, 10) - 1, parseInt(diaStr, 10), 12, 0, 0);
          }
        }

        if (diaStr && mesStr) {
          let formatada = anoStr ? (diaStr + "/" + mesStr + "/" + anoStr) : (diaStr + "/" + mesStr);
          let ehPassada = dataObj ? (dataObj.getTime() < hojeZero.getTime()) : false;

          eventos.push({
            id: idGira,
            data: formatada,
            horario: String(horaBruta || "19:30").trim(),
            evento: String(eventoBruto).trim(),
            descricao: String(descBruta || "").trim(),
            passada: ehPassada
          });
        }
      }
    }

    return eventos.sort(function(a, b) {
      let pA = a.data.split("/");
      let pB = b.data.split("/");
      let yA = pA[2] ? parseInt(pA[2], 10) : 2026;
      let yB = pB[2] ? parseInt(pB[2], 10) : 2026;
      let tA = new Date(yA, parseInt(pA[1], 10) - 1, parseInt(pA[0], 10)).getTime();
      let tB = new Date(yB, parseInt(pB[1], 10) - 1, parseInt(pB[0], 10)).getTime();
      return tA - tB;
    });
  } catch(e) {
    Logger.log("Erro ao carregar agenda: " + e.message);
    return [];
  }
}

function getDadosGeraisCasa() {
  const padrao = {
    nome: "Tenda Espírita Caboclo Arranca Toco (TECAT)",
    endereco: "Rua Guajuvira, 201 - Marechal Hermes, Rio de Janeiro - RJ, 21610-425",
    referencia: "4JMG+72 Marechal Hermes, Rio de Janeiro - RJ",
    linkMaps: "https://www.google.com/maps/search/?api=1&query=Rua+Guajuvira,+201+-+Marechal+Hermes,+Rio+de+Janeiro+-+RJ,+21610-425",
    linkWaze: "https://waze.com/ul?q=Rua+Guajuvira+201+Marechal+Hermes+Rio+de+Janeiro",
    chavePix: "mbastos57@gmail.com",
    titularPix: "Tenda Espírita Caboclo Arranca Toco",
    historico: "Fundada sob os sagrados preceitos da Umbanda de caridade, amor e respeito mútuo, a Tenda Espírita Caboclo Arranca Toco (TECAT) tem como patrono o valoroso Caboclo Arranca Toco, guerreiro das matas de Oxóssi que retira os obstáculos dos caminhos de quem busca o alento espiritual. Nosso chão é de acolhimento gratuito, onde ninguém paga pelo socorro da alma."
  };

  try {
    const ss = abrirPlanilha_();
    const sheet = ss.getSheetByName(ABA_CONFIG);
    if (!sheet || sheet.getLastRow() < 2) return padrao;

    const dados = sheet.getDataRange().getValues();
    let mapa = {};
    for (let i = 1; i < dados.length; i++) {
      let chave = String(dados[i][0] || "").trim();
      let valor = String(dados[i][1] || "").trim();
      if (chave) mapa[chave] = valor;
    }

    return {
      nome: mapa.nome || padrao.nome,
      endereco: mapa.endereco || padrao.endereco,
      referencia: mapa.referencia || padrao.referencia,
      linkMaps: mapa.linkMaps || padrao.linkMaps,
      linkWaze: mapa.linkWaze || padrao.linkWaze,
      chavePix: mapa.chavePix || padrao.chavePix,
      titularPix: mapa.titularPix || padrao.titularPix,
      historico: mapa.historico || padrao.historico
    };
  } catch(e) {
    return padrao;
  }
}

function getConteudoDidatico() {
  return [
    {
      id: "didatica_caboclos",
      titulo: "Caboclo Arranca Toco e a Linha das Matas",
      subtitulo: "A força vegetal, a cura espiritual e a retidão de caráter",
      leitura: "3 min de leitura",
      texto: "Na Umbanda Sagrada, a falange dos Caboclos representa a irradiação da sabedoria pura da natureza, a força curadora das ervas e o vigor da floresta. O Caboclo Arranca Toco atua sob o comando espiritual de Pai Oxóssi, com firmeza e benevolência, arrancando as raízes do mal, do ânimo enfraquecido e da perturbação mental. Seus conselhos são bússolas de honra, simplicidade e amor à caridade desinteressada."
    },
    {
      id: "didatica_preceito",
      titulo: "O Preceito e a Preparação para a Gira",
      subtitulo: "Harmonia dos chacras e serenidade para os trabalhos espirituais",
      leitura: "2 min de leitura",
      texto: "O dia de gira é sagrado. Orientamos a todos — médiuns e consulentes — a manterem a mente serena, cultivar palavras edificantes e evitar o consumo de bebidas alcoólicas ou carne pesada antes dos trabalhos. Ao adentrar a TECAT, deixe as preocupações materiais no portão: o terreiro é um hospital das almas, onde o silêncio e o respeito sustentam as correntes de luz."
    },
    {
      id: "didatica_velas",
      titulo: "As Cores das Velas e as Vibrações na Umbanda",
      subtitulo: "Significados essenciais na invocação das forças divinas",
      leitura: "4 min de leitura",
      texto: "A vela acesa é um portal de condensação magnética entre a nossa intenção e o plano sutil. A vela branca simboliza a pureza divina e a irradiação universal da Fé de Oxalá. A vela verde vibra na cura e no conhecimento das matas de Oxóssi. A vela vermelha ancora a lei, a coragem e a abertura de caminhos de Ogum. Lembre-se: o elemento principal da prece é sempre o seu coração limpo."
    }
  ];
}

function getAniversariantesDoMes(mesAlvo) {
  try {
    const ss = abrirPlanilha_();
    const sheet = ss.getSheetByName(ABA_FILHOS);
    if (!sheet || sheet.getLastRow() < 2) return [];

    const tz = obterFusoHorario_();
    const mesDesejado = (mesAlvo !== undefined && mesAlvo !== null) ? Number(mesAlvo) : new Date().getMonth();
    const dados = sheet.getDataRange().getValues();
    const col = obterMapaColunasFilhos_(sheet);
    let aniversariantes = [];

    for (let i = 1; i < dados.length; i++) {
      let nomeCompleto = String(dados[i][col.nome] || "").trim();
      let dataNasc = dados[i][col.nascimento];
      let exibeAniv = String(dados[i][col.exibeAniv] || "").trim().toLowerCase();

      if (exibeAniv !== "sim") continue;

      if (nomeCompleto && dataNasc) {
        let info = extrairDiaEMesNascimento_(dataNasc, tz);
        if (info && info.mes === mesDesejado) {
          let primeiroNome = formatarNomeAniversariante_(nomeCompleto);
          aniversariantes.push({
            nome: primeiroNome,
            dia: info.dia
          });
        }
      }
    }

    return aniversariantes.sort(function(a, b) {
      return a.dia - b.dia;
    });
  } catch(e) {
    Logger.log("Erro aniversariantes: " + e.message);
    return [];
  }
}

function verificarSenhaGestao(senha) {
  try {
    const cache = CacheService.getScriptCache();
    const CACHE_KEY_FAIL = "adm_pwd_fails";
    const CACHE_KEY_BLOCK = "adm_pwd_blocked";

    if (cache.get(CACHE_KEY_BLOCK)) {
      return {
        ok: false,
        bloqueado: true,
        mensagem: "Muitas tentativas. Aguarde 15 minutos."
      };
    }

    const props = PropertiesService.getScriptProperties();
    const senhaEsperada = props.getProperty("SENHA_ADMIN");

    if (!senhaEsperada) {
      return {
        ok: false,
        mensagem: "Acesso bloqueado: a propriedade 'SENHA_ADMIN' não está configurada nas Propriedades do Script."
      };
    }

    const senhaDigitada = String(senha || "").trim();
    if (senhaDigitada !== senhaEsperada.trim()) {
      let fails = parseInt(cache.get(CACHE_KEY_FAIL) || "0", 10) + 1;
      if (fails >= 5) {
        cache.put(CACHE_KEY_BLOCK, "1", 900);
        cache.remove(CACHE_KEY_FAIL);
        return {
          ok: false,
          bloqueado: true,
          mensagem: "Muitas tentativas. Aguarde 15 minutos."
        };
      } else {
        cache.put(CACHE_KEY_FAIL, String(fails), 900);
        return {
          ok: false,
          mensagem: "Senha incorreta. Acesso negado."
        };
      }
    }

    cache.remove(CACHE_KEY_FAIL);
    cache.remove(CACHE_KEY_BLOCK);

    const token = Utilities.getUuid();
    cache.put("adm_" + token, "1", 21600);

    return { ok: true, token: token };
  } catch(e) {
    return { ok: false, mensagem: "Erro ao autenticar: " + e.message };
  }
}

function encerrarSessaoGestao(token) {
  try {
    if (token) CacheService.getScriptCache().remove("adm_" + token);
    return { ok: true };
  } catch(e) {
    return { ok: false };
  }
}

function salvarGiraGestao(token, dadosGira) {
  exigirAdmin_(token);

  if (!dadosGira) return { sucesso: false, mensagem: "Dados da gira não informados." };

  const dataStr = String(dadosGira.data || "").trim();
  const hora = String(dadosGira.hora || "").trim();
  const evento = String(dadosGira.evento || "").trim();
  const desc = String(dadosGira.descricao || "").trim();

  const regexHora = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!regexHora.test(hora)) {
    return { sucesso: false, mensagem: "Horário inválido. Utilize o formato HH:MM (ex: 19:30)." };
  }

  if (evento.length < 1 || evento.length > 80) {
    return { sucesso: false, mensagem: "O nome do evento deve ter entre 1 e 80 caracteres." };
  }

  if (desc.length > 1000) {
    return { sucesso: false, mensagem: "A descrição não pode ultrapassar 1000 caracteres." };
  }

  let dia, mes, ano;
  if (dataStr.includes("-")) {
    const partes = dataStr.split("-");
    if (partes.length === 3) {
      if (partes[0].length === 4) {
        ano = parseInt(partes[0], 10);
        mes = parseInt(partes[1], 10);
        dia = parseInt(partes[2], 10);
      } else {
        dia = parseInt(partes[0], 10);
        mes = parseInt(partes[1], 10);
        ano = parseInt(partes[2], 10);
      }
    }
  } else if (dataStr.includes("/")) {
    const partes = dataStr.split("/");
    if (partes.length === 3) {
      dia = parseInt(partes[0], 10);
      mes = parseInt(partes[1], 10);
      ano = parseInt(partes[2], 10);
    }
  }

  if (!dia || !mes || !ano || isNaN(dia) || isNaN(mes) || isNaN(ano)) {
    return { sucesso: false, mensagem: "Data da gira inválida. Utilize uma data válida." };
  }

  const dataMeioDia = new Date(ano, mes - 1, dia, 12, 0, 0, 0);
  if (isNaN(dataMeioDia.getTime())) {
    return { sucesso: false, mensagem: "Data da gira inválida." };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = abrirPlanilha_();
    let sheet = ss.getSheetByName(ABA_AGENDA);
    if (!sheet) {
      sheet = ss.insertSheet(ABA_AGENDA);
      sheet.appendRow(["ID", "Data", "Hora", "Evento", "Descrição"]);
      sheet.getRange(1, 1, 1, 5).setFontWeight("bold");
    }

    const cabecalho = sheet.getRange(1, 1, 1, Math.max(1, sheet.getLastColumn())).getValues()[0];
    const temColunaId = String(cabecalho[0]).trim().toUpperCase() === "ID";
    const novoId = Utilities.getUuid();

    if (temColunaId) {
      sheet.appendRow([novoId, dataMeioDia, hora, evento, desc]);
      const lastRow = sheet.getLastRow();
      sheet.getRange(lastRow, 2).setNumberFormat("dd/MM/yyyy");
    } else {
      sheet.appendRow([dataMeioDia, hora, evento, desc]);
      const lastRow = sheet.getLastRow();
      sheet.getRange(lastRow, 1).setNumberFormat("dd/MM/yyyy");
    }

    return { sucesso: true, mensagem: "Gira cadastrada com sucesso na agenda!" };
  } catch(e) {
    return { sucesso: false, mensagem: "Erro ao salvar gira: " + e.message };
  } finally {
    lock.releaseLock();
  }
}

function excluirGiraGestao(token, idGira) {
  exigirAdmin_(token);
  if (!idGira) return { sucesso: false, mensagem: "ID da gira não informado." };

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = abrirPlanilha_();
    const sheet = ss.getSheetByName(ABA_AGENDA);
    if (!sheet || sheet.getLastRow() < 2) return { sucesso: false, mensagem: "Agenda vazia." };

    const dados = sheet.getDataRange().getValues();
    const cabecalho = dados[0];
    const temColunaId = String(cabecalho[0]).trim().toUpperCase() === "ID";

    for (let i = 1; i < dados.length; i++) {
      let idLinha = temColunaId ? String(dados[i][0]) : ("gira_" + (i + 1));
      if (idLinha === String(idGira)) {
        sheet.deleteRow(i + 1);
        return { sucesso: true, mensagem: "Gira removida com sucesso da agenda." };
      }
    }

    return { sucesso: false, mensagem: "Gira não encontrada." };
  } catch(e) {
    return { sucesso: false, mensagem: "Erro ao excluir: " + e.message };
  } finally {
    lock.releaseLock();
  }
}

function salvarConfigCasa(token, dados) {
  exigirAdmin_(token);

  if (!dados || typeof dados !== "object") {
    return { sucesso: false, mensagem: "Dados de configuração inválidos." };
  }

  const LIMITES_CONFIG = {
    chavePix: 150,
    titularPix: 150,
    endereco: 250,
    referencia: 250,
    linkMaps: 500,
    linkWaze: 500,
    historico: 3000
  };

  const chavesPermitidas = Object.keys(LIMITES_CONFIG);

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = abrirPlanilha_();
    let sheet = ss.getSheetByName(ABA_CONFIG);
    if (!sheet) {
      sheet = ss.insertSheet(ABA_CONFIG);
      sheet.appendRow(["Chave", "Valor"]);
      sheet.getRange(1, 1, 1, 2).setFontWeight("bold");
    }

    let existing = sheet.getDataRange().getValues();
    let keysMap = {};
    for (let i = 1; i < existing.length; i++) {
      keysMap[existing[i][0]] = i + 1;
    }

    chavesPermitidas.forEach(function(k) {
      if (Object.prototype.hasOwnProperty.call(dados, k)) {
        let val = String(dados[k] || "").trim();
        const maxLen = LIMITES_CONFIG[k];
        if (val.length > maxLen) {
          val = val.substring(0, maxLen);
        }
        if (keysMap[k]) {
          sheet.getRange(keysMap[k], 2).setValue(val);
        } else {
          sheet.appendRow([k, val]);
          keysMap[k] = sheet.getLastRow();
        }
      }
    });

    return { sucesso: true, mensagem: "Configurações da casa salvas com sucesso!" };
  } catch(e) {
    return { sucesso: false, mensagem: "Erro ao salvar configurações: " + e.message };
  } finally {
    lock.releaseLock();
  }
}

function limparCadastrosDuplicados(tokenAdmin) {
  exigirAdmin_(tokenAdmin);
  const ss = abrirPlanilha_();
  const sheet = ss.getSheetByName(ABA_FILHOS);
  if (!sheet || sheet.getLastRow() < 3) return { ok: true, removidos: 0 };

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const dados = sheet.getDataRange().getValues();
    const col = obterMapaColunasFilhos_(sheet);
    const mapaMaisRecente = new Map();

    for (let i = 1; i < dados.length; i++) {
      let email = String(dados[i][col.email] || "").trim().toLowerCase();
      if (!email) continue;
      mapaMaisRecente.set(email, i + 1);
    }

    let removidos = 0;
    for (let i = dados.length - 1; i >= 1; i--) {
      let email = String(dados[i][col.email] || "").trim().toLowerCase();
      if (!email) continue;
      if (mapaMaisRecente.get(email) !== (i + 1)) {
        sheet.deleteRow(i + 1);
        removidos++;
      }
    }
    return { ok: true, removidos: removidos };
  } finally {
    lock.releaseLock();
  }
}
