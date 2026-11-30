/**
 * ====================================================================
 * TECAT - Cliente de API HTTP (Fetch com AbortController)
 * Arquivo: docs/assets/js/api.js
 *
 * Características essenciais:
 * 1. Header "Content-Type: text/plain;charset=utf-8" (evita preflight OPTIONS do CORS)
 * 2. Timeout de 20 segundos com AbortController
 * 3. Mensagens de erro em português claras e amigáveis
 * 4. Nova tentativa (retry) automática apenas para ações de leitura
 * ====================================================================
 */

/**
 * Ações de leitura idempotentes elegíveis para retry automático em caso de falha de rede/timeout
 */
const ACOES_LEITURA = ["dadosIniciais", "verificarSituacao", "documentosLegais", "relatorioGestao"];

/**
 * Realiza chamada à API do Google Apps Script
 * @param {string} acao - Nome da ação na whitelist do backend
 * @param {object} dados - Objeto com os parâmetros da ação
 * @param {string|null} token - Token de autenticação da gestão (se aplicável)
 * @param {number} tentativa - Número da tentativa atual (controle interno de retry)
 * @returns {Promise<any>} Retorna os dados da resposta em caso de sucesso
 */
async function chamarApi(acao, dados = {}, token = null, tentativa = 1) {
  if (!CONFIG.API_URL || CONFIG.API_URL.includes("SEU_SCRIPT_ID") || CONFIG.API_URL.includes("TECAT_API_DEPLOYMENT")) {
    console.warn("[TECAT API] URL da API não configurada em config.js.");
  }

  const controller = new AbortController();
  const timeoutMs = CONFIG.TIMEOUT_MS || 20000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const payload = {
    acao: acao,
    dados: dados || {},
    token: token || null
  };

  try {
    const resposta = await fetch(CONFIG.API_URL, {
      method: "POST",
      headers: {
        // ESSENCIAL: "text/plain;charset=utf-8" evita o preflight OPTIONS do CORS,
        // garantindo que o Google Apps Script receba a requisição diretamente.
        "Content-Type": "text/plain;charset=utf-8"
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    clearTimeout(timer);

    if (!resposta.ok) {
      throw new Error("Servidor temporariamente indisponível (HTTP " + resposta.status + ").");
    }

    const json = await resposta.json();

    if (json.ok) {
      return json.dados;
    } else {
      throw new Error(json.erro || "Ocorreu um erro no processamento da solicitação.");
    }

  } catch (err) {
    clearTimeout(timer);

    let mensagemAmigavel = "";

    if (err.name === "AbortError") {
      mensagemAmigavel = "Tempo limite de resposta esgotado (20 s). Verifique sua conexão e tente novamente.";
    } else if (err.message && (err.message.includes("Failed to fetch") || err.message.includes("NetworkError"))) {
      mensagemAmigavel = "Não foi possível conectar ao servidor da TECAT. Verifique sua conexão com a internet.";
    } else {
      mensagemAmigavel = err.message || "Erro inesperado ao comunicar com o servidor.";
    }

    // Nova tentativa de 1 vez apenas para rotas de leitura
    const podeTentarNovamente = ACOES_LEITURA.includes(acao) && tentativa < 2;

    if (podeTentarNovamente) {
      console.warn("[TECAT API] Falha na leitura (" + acao + "). Tentando novamente em 1,5s...", err);
      await new Promise(res => setTimeout(res, 1500));
      return chamarApi(acao, dados, token, tentativa + 1);
    }

    const erroFormatado = new Error(mensagemAmigavel);
    erroFormatado.acao = acao;
    erroFormatado.original = err;
    throw erroFormatado;
  }
}
