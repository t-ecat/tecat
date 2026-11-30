/**
 * ====================================================================
 * TECAT - Aplicação Principal (Cliente Web)
 * Arquivo: docs/assets/js/app.js
 *
 * Todas as chamadas ao servidor utilizam chamarApi(acao, dados, token)
 * ====================================================================
 */

(function() {
  // --------------------------------------------------------------------
  // ESTADO GLOBAL DA APLICAÇÃO
  // --------------------------------------------------------------------
  let documentosLegaisCache = null;
  let documentoAbertoTipo = null; // 'privacidade' | 'termos'
  let documentoAbertoContexto = null; // 'cadastro' | 'atualizacao' | 'consulta'

  let leituraPrivacidadeOkCadastro = false;
  let leituraTermosOkCadastro = false;
  let leituraPrivacidadeOkAtualizacao = false;
  let leituraTermosOkAtualizacao = false;

  let emailEmCadastro = null;
  let emailEmAtualizacao = null;
  let versaoPrivacidadeCarregada = CONFIG.VERSAO_PRIVACIDADE || "1.0";
  let versaoTermosCarregada = CONFIG.VERSAO_TERMOS || "1.0";

  let agendaGlobal = [];
  let carouselIndex = 0;
  let carouselTimer = null;
  let mesAtualCalendario = new Date().getMonth();
  let anoAtualCalendario = new Date().getFullYear();

  // --------------------------------------------------------------------
  // FUNÇÕES UTILITÁRIAS
  // --------------------------------------------------------------------
  function esc(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function gravarMemoria(chave, valor) {
    try { localStorage.setItem(chave, valor); } catch(e) {}
  }
  function lerMemoria(chave) {
    try { return localStorage.getItem(chave); } catch(e) { return null; }
  }
  function apagarMemoria(chave) {
    try { localStorage.removeItem(chave); } catch(e) {}
  }

  let toastTimer = null;
  window.mostrarToast = function(msg) {
    const el = document.getElementById("tecat-toast");
    if (!el) return;
    el.innerText = msg;
    el.style.display = "block";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function() { el.style.display = "none"; }, 4000);
  };

  window.setBtnLoading = function(btnId, loading, textoLoading, textoNormal) {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    btn.disabled = loading;
    btn.innerHTML = loading 
      ? '<span class="spinner" style="width:14px; height:14px; border-width:2px; display:inline-block; margin:0 6px 0 0; vertical-align:middle;"></span> ' + textoLoading 
      : textoNormal;
  };

  // --------------------------------------------------------------------
  // INICIALIZAÇÃO & VERIFICAÇÃO DE SITUAÇÃO DO USUÁRIO (REQ 1)
  // --------------------------------------------------------------------
  window.addEventListener("load", function() {
    configurarEventosDOM();
    carregarDocumentosLegaisServidor();
    verificarAcessoAutomatico();
  });

  async function carregarDocumentosLegaisServidor() {
    try {
      const res = await chamarApi("documentosLegais");
      if (res) {
        documentosLegaisCache = res;
        if (res.privacidade && res.privacidade.versao) {
          versaoPrivacidadeCarregada = res.privacidade.versao;
          const bPrivCad = document.getElementById("cad-versao-priv-badge");
          const bPrivUpd = document.getElementById("upd-versao-priv-badge");
          if (bPrivCad) bPrivCad.innerText = "v" + res.privacidade.versao;
          if (bPrivUpd) bPrivUpd.innerText = "v" + res.privacidade.versao;
        }
        if (res.termos && res.termos.versao) {
          versaoTermosCarregada = res.termos.versao;
          const bTermCad = document.getElementById("cad-versao-termos-badge");
          const bTermUpd = document.getElementById("upd-versao-termos-badge");
          if (bTermCad) bTermCad.innerText = "v" + res.termos.versao;
          if (bTermUpd) bTermUpd.innerText = "v" + res.termos.versao;
        }
      }
    } catch(e) {
      console.warn("Usando documentos legais locais embutidos.");
    }
  }

  /**
   * Verifica acesso automático chamando verificarSituacao(email)
   * Enquanto espera, mantém app-loading ativo sem exibir app (Req 1)
   */
  async function verificarAcessoAutomatico() {
    const emailSalvo = lerMemoria("tecat_email_usuario");
    const nomeSalvo = lerMemoria("tecat_nome_usuario");

    if (!emailSalvo) {
      document.getElementById("app-loading").style.display = "none";
      exibirTelaPortal();
      return;
    }

    try {
      const res = await chamarApi("verificarSituacao", { email: emailSalvo });
      document.getElementById("app-loading").style.display = "none";

      if (res && res.cadastrado) {
        const primeiroNome = res.primeiroNome || nomeSalvo || "Irmão(ã)";
        gravarMemoria("tecat_nome_usuario", primeiroNome);

        // Se o usuário já aceitou nesta máquina/sessão ou se o servidor diz que não precisa:
        const jaAceitouLocal = (lerMemoria("tecat_aceite_concluido_" + emailSalvo) === "1");

        if (res.precisaAceite && !jaAceitouLocal) {
          abrirTelaAtualizacaoAceite(emailSalvo, primeiroNome);
        } else {
          gravarMemoria("tecat_aceite_concluido_" + emailSalvo, "1");
          abrirPaginaInicial(primeiroNome, emailSalvo);
        }
      } else {
        apagarMemoria("tecat_email_usuario");
        apagarMemoria("tecat_nome_usuario");
        exibirTelaPortal();
      }
    } catch(err) {
      document.getElementById("app-loading").style.display = "none";
      if (emailSalvo && lerMemoria("tecat_aceite_concluido_" + emailSalvo) === "1") {
        abrirPaginaInicial(nomeSalvo || "Irmão(ã)", emailSalvo);
      } else {
        mostrarToast("Erro ao autenticar: " + err.message);
        exibirTelaPortal();
      }
    }
  }

  function exibirTelaPortal() {
    document.getElementById("portal-acesso").style.display = "block";
    document.getElementById("tela-atualizacao-aceite").style.display = "none";
    document.getElementById("app-principal").style.display = "none";
    document.getElementById("portal-etapa-1").style.display = "block";
    document.getElementById("portal-etapa-2").style.display = "none";
    document.getElementById("portal-etapa-3").style.display = "none";
  }

  // --------------------------------------------------------------------
  // ETAPA 1 DO PORTAL: DIGITAÇÃO DO E-MAIL (REQ 1)
  // --------------------------------------------------------------------
  async function avancarEtapa1() {
    const emailInput = document.getElementById("portal-email");
    const email = emailInput.value.trim().toLowerCase();

    if (!email || !email.includes("@") || !email.includes(".")) {
      return mostrarToast("Por favor, digite um e-mail válido.");
    }

    setBtnLoading("btn-portal-etapa1", true, "Verificando...", "");

    try {
      const res = await chamarApi("verificarSituacao", { email: email });
      setBtnLoading("btn-portal-etapa1", false, "", "Continuar 🏹");

      if (res && res.cadastrado) {
        const primeiroNome = res.primeiroNome || "Irmão(ã)";
        gravarMemoria("tecat_email_usuario", email);
        gravarMemoria("tecat_nome_usuario", primeiroNome);

        const jaAceitouLocal = (lerMemoria("tecat_aceite_concluido_" + email) === "1");

        if (res.precisaAceite && !jaAceitouLocal) {
          abrirTelaAtualizacaoAceite(email, primeiroNome);
        } else {
          gravarMemoria("tecat_aceite_concluido_" + email, "1");
          abrirPaginaInicial(primeiroNome, email);
        }
      } else {
        // E-mail novo -> abre Etapa 2 de cadastro
        abrirEtapaCadastroNovo(email);
      }
    } catch(err) {
      setBtnLoading("btn-portal-etapa1", false, "", "Continuar 🏹");
      mostrarToast("Erro ao verificar: " + err.message);
    }
  }

  function abrirEtapaCadastroNovo(email) {
    emailEmCadastro = email;
    document.getElementById("cad-email-display").value = email;

    // Reseta travas de leitura para novo cadastro
    leituraPrivacidadeOkCadastro = false;
    leituraTermosOkCadastro = false;

    const chkPriv = document.getElementById("cad-aceite-privacidade");
    chkPriv.checked = false;
    chkPriv.disabled = true;
    chkPriv.parentElement.classList.add("check-disabled");

    const chkTerm = document.getElementById("cad-aceite-termos");
    chkTerm.checked = false;
    chkTerm.disabled = true;
    chkTerm.parentElement.classList.add("check-disabled");

    document.getElementById("aviso-trava-cad").style.display = "flex";

    document.getElementById("portal-etapa-1").style.display = "none";
    document.getElementById("portal-etapa-2").style.display = "block";
    document.getElementById("portal-etapa-3").style.display = "none";
  }

  function voltarParaEtapa1() {
    document.getElementById("portal-etapa-2").style.display = "none";
    document.getElementById("portal-etapa-3").style.display = "none";
    document.getElementById("portal-etapa-1").style.display = "block";
  }

  function voltarParaEtapa2() {
    document.getElementById("portal-etapa-3").style.display = "none";
    document.getElementById("portal-etapa-2").style.display = "block";
  }

  function checarIdadeMenor() {
    const val = document.getElementById("cad-nascimento").value;
    const bloco = document.getElementById("bloco-menor-idade");
    if (!val) { bloco.style.display = "none"; return; }

    const d = new Date(val + "T12:00:00");
    if (isNaN(d.getTime())) { bloco.style.display = "none"; return; }

    const hoje = new Date();
    let idade = hoje.getFullYear() - d.getFullYear();
    let m = hoje.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && hoje.getDate() < d.getDate())) { idade--; }

    if (idade < 18) {
      bloco.style.display = "block";
    } else {
      bloco.style.display = "none";
      document.getElementById("cad-responsavel-legal").value = "";
      document.getElementById("cad-aceite-responsavel").checked = false;
    }
  }

  // --------------------------------------------------------------------
  // ETAPA 2 DO PORTAL: ENVIO DO CÓDIGO DE VERIFICAÇÃO (REQ 7)
  // --------------------------------------------------------------------
  async function solicitarCodigo(reenvio) {
    const email = emailEmCadastro;
    const nome = document.getElementById("cad-nome").value.trim();
    const whatsapp = document.getElementById("cad-whatsapp").value.trim();
    const nascimento = document.getElementById("cad-nascimento").value;
    const vinculo = document.getElementById("cad-vinculo").value;

    if (!reenvio) {
      if (!nome || nome.split(/\s+/).filter(Boolean).length < 2) {
        return mostrarToast("Por favor, digite seu nome completo (nome e sobrenome).");
      }
      if (!whatsapp || whatsapp.replace(/\D/g, "").length < 10) {
        return mostrarToast("Por favor, digite seu WhatsApp com DDD.");
      }
      if (!nascimento) {
        return mostrarToast("Por favor, informe sua data de nascimento.");
      }

      const d = new Date(nascimento + "T12:00:00");
      const hoje = new Date();
      let idade = hoje.getFullYear() - d.getFullYear();
      let m = hoje.getMonth() - d.getMonth();
      if (m < 0 || (m === 0 && hoje.getDate() < d.getDate())) { idade--; }

      if (idade < 18) {
        const resp = document.getElementById("cad-responsavel-legal").value.trim();
        const aceitouResp = document.getElementById("cad-aceite-responsavel").checked;
        if (!resp || resp.split(/\s+/).filter(Boolean).length < 2) {
          return mostrarToast("Para menores de 18 anos, é obrigatório informar o nome completo do pai, mãe ou responsável legal.");
        }
        if (!aceitouResp) {
          return mostrarToast("É obrigatório assinalar a declaração de responsabilidade legal.");
        }
      }

      if (!leituraPrivacidadeOkCadastro || !document.getElementById("cad-aceite-privacidade").checked) {
        return mostrarToast("Por favor, leia a Política de Privacidade até o fim e confirme seu aceite.");
      }
      if (!leituraTermosOkCadastro || !document.getElementById("cad-aceite-termos").checked) {
        return mostrarToast("Por favor, leia os Termos de Uso até o fim e confirme seu aceite.");
      }
      if (!document.getElementById("cad-aceite-emails").checked) {
        return mostrarToast("É obrigatório aceitar o recebimento de comunicados por e-mail para prosseguir com o cadastro.");
      }
    }

    setBtnLoading("btn-portal-etapa2", true, "Enviando código...", "");

    try {
      const res = await chamarApi("solicitarCodigo", { email: email, finalidade: "cadastro" });
      setBtnLoading("btn-portal-etapa2", false, "", "Enviar código de verificação ✉️");

      mostrarToast("Código de 6 dígitos enviado para seu e-mail!");
      document.getElementById("portal-email-confirmacao").innerText = email;
      document.getElementById("portal-codigo").value = "";
      document.getElementById("portal-etapa-2").style.display = "none";
      document.getElementById("portal-etapa-3").style.display = "block";
      document.getElementById("portal-codigo").focus();
    } catch(err) {
      setBtnLoading("btn-portal-etapa2", false, "", "Enviar código de verificação ✉️");
      mostrarToast("Erro ao enviar código: " + err.message);
    }
  }

  // --------------------------------------------------------------------
  // ETAPA 3 DO PORTAL: CONFIRMAÇÃO DO NOVO CADASTRO
  // --------------------------------------------------------------------
  async function confirmarCadastro() {
    const codigo = document.getElementById("portal-codigo").value.trim();
    if (!codigo || codigo.length !== 6) {
      return mostrarToast("Por favor, digite o código de 6 dígitos recebido por e-mail.");
    }

    const dados = {
      email: emailEmCadastro,
      nome: document.getElementById("cad-nome").value.trim(),
      whatsapp: document.getElementById("cad-whatsapp").value.trim(),
      nascimento: document.getElementById("cad-nascimento").value,
      vinculo: document.getElementById("cad-vinculo").value,
      responsavelLegal: document.getElementById("cad-responsavel-legal").value.trim(),
      aceiteResponsavel: document.getElementById("cad-aceite-responsavel").checked,
      aceitePrivacidade: document.getElementById("cad-aceite-privacidade").checked,
      aceiteTermos: document.getElementById("cad-aceite-termos").checked,
      aceitaEmails: document.getElementById("cad-aceite-emails").checked,
      exibeAniversario: document.getElementById("cad-exibe-aniv").checked,
      codigo: codigo
    };

    setBtnLoading("btn-portal-etapa3", true, "Confirmando...", "");

    try {
      const res = await chamarApi("cadastrar", dados);
      setBtnLoading("btn-portal-etapa3", false, "", "Confirmar cadastro e Entrar 🌿");

      const primeiroNome = res.primeiroNome || dados.nome.split(/\s+/)[0] || "Irmão(ã)";
      gravarMemoria("tecat_email_usuario", dados.email);
      gravarMemoria("tecat_nome_usuario", primeiroNome);
      gravarMemoria("tecat_aceite_concluido_" + dados.email, "1");
      mostrarToast("Cadastro realizado com sucesso! Axé!");
      abrirPaginaInicial(primeiroNome, dados.email);
    } catch(err) {
      setBtnLoading("btn-portal-etapa3", false, "", "Confirmar cadastro e Entrar 🌿");
      mostrarToast("Erro ao confirmar: " + err.message);
    }
  }

  // --------------------------------------------------------------------
  // TELA DE ATUALIZAÇÃO DE TERMOS (GATE / REACEITE) (REQ 2, 4, 5)
  // --------------------------------------------------------------------
  function abrirTelaAtualizacaoAceite(email, primeiroNome) {
    emailEmAtualizacao = email;

    // Reseta travas de leitura
    leituraPrivacidadeOkAtualizacao = false;
    leituraTermosOkAtualizacao = false;

    const chkPriv = document.getElementById("upd-aceite-privacidade");
    chkPriv.checked = false;
    chkPriv.disabled = true;
    chkPriv.parentElement.classList.add("check-disabled");

    const chkTerm = document.getElementById("upd-aceite-termos");
    chkTerm.checked = false;
    chkTerm.disabled = true;
    chkTerm.parentElement.classList.add("check-disabled");

    document.getElementById("aviso-trava-upd").style.display = "flex";

    // Checkboxes padrão
    document.getElementById("upd-aceite-emails").checked = true;
    document.getElementById("upd-exibe-aniv").checked = true;

    // Bloco de código SEMPRE visível (Req 5)
    const blocoVerif = document.getElementById("bloco-verificacao-email-atualizacao");
    if (blocoVerif) blocoVerif.style.display = "block";
    document.getElementById("upd-email-display").innerText = email;
    document.getElementById("campo-codigo-upd").style.display = "block";
    document.getElementById("upd-codigo-verificacao").value = "";

    document.getElementById("portal-acesso").style.display = "none";
    document.getElementById("app-principal").style.display = "none";
    document.getElementById("user-bar").style.display = "none";
    document.getElementById("tela-atualizacao-aceite").style.display = "block";

    const btn = document.getElementById("btn-solicitar-codigo-upd");
    if (btn) {
      btn.disabled = false;
      btn.innerText = "Enviar código por e-mail ✉️";
    }
  }

  async function solicitarCodigoParaAtualizacaoUsuario() {
    const email = emailEmAtualizacao;
    if (!email) return;

    const btn = document.getElementById("btn-solicitar-codigo-upd");
    btn.disabled = true;
    btn.innerText = "Enviando código...";

    try {
      const res = await chamarApi("solicitarCodigo", { email: email, finalidade: "reaceite" });
      btn.disabled = false;
      btn.innerText = "Reenviar código de segurança ✉️";
      mostrarToast("Código de 6 dígitos enviado para seu e-mail!");
      document.getElementById("campo-codigo-upd").style.display = "block";
      document.getElementById("upd-codigo-verificacao").focus();
    } catch(err) {
      btn.disabled = false;
      btn.innerText = "Enviar código por e-mail ✉️";
      mostrarToast("Erro: " + err.message);
    }
  }

  async function confirmarAtualizacaoAceite() {
    if (!leituraPrivacidadeOkAtualizacao || !document.getElementById("upd-aceite-privacidade").checked) {
      return mostrarToast("Por favor, leia a Política de Privacidade até o fim e confirme seu aceite.");
    }
    if (!leituraTermosOkAtualizacao || !document.getElementById("upd-aceite-termos").checked) {
      return mostrarToast("Por favor, leia os Termos de Uso até o fim e confirme seu aceite.");
    }
    if (!document.getElementById("upd-aceite-emails").checked) {
      return mostrarToast("É obrigatório aceitar o recebimento de comunicados por e-mail para prosseguir.");
    }

    const codigoVal = document.getElementById("upd-codigo-verificacao").value.trim();
    if (!codigoVal || codigoVal.length !== 6) {
      return mostrarToast("Por favor, digite o código de 6 dígitos enviado para o seu e-mail.");
    }

    const payload = {
      email: emailEmAtualizacao,
      codigo: codigoVal,
      aceites: {
        aceitePrivacidade: true,
        aceiteTermos: true,
        aceitaEmails: true,
        exibirAniversario: document.getElementById("upd-exibe-aniv").checked
      },
      versoesExibidas: {
        versaoPrivacidade: versaoPrivacidadeCarregada || "1.0",
        versaoTermos: versaoTermosCarregada || "1.0"
      }
    };

    setBtnLoading("btn-aceitar-atualizacao", true, "Registrando...", "");

    try {
      const res = await chamarApi("registrarAceite", payload);
      setBtnLoading("btn-aceitar-atualizacao", false, "", "Aceitar e continuar 🌿");

      const primeiroNome = res.primeiroNome || lerMemoria("tecat_nome_usuario") || "Irmão(ã)";
      gravarMemoria("tecat_email_usuario", emailEmAtualizacao);
      gravarMemoria("tecat_nome_usuario", primeiroNome);
      gravarMemoria("tecat_aceite_concluido_" + emailEmAtualizacao, "1");
      mostrarToast("Termos aceitos com sucesso! Axé!");
      abrirPaginaInicial(primeiroNome, emailEmAtualizacao);
    } catch(err) {
      setBtnLoading("btn-aceitar-atualizacao", false, "", "Aceitar e continuar 🌿");
      mostrarToast("Erro ao registrar: " + err.message);
    }
  }

  // --------------------------------------------------------------------
  // RECUSA FORMAL DE TERMOS (REQ 6)
  // --------------------------------------------------------------------
  function iniciarRecusaAceite() {
    document.getElementById("modal-recusa-confirmacao").style.display = "flex";
    document.getElementById("modal-recusa-overlay").style.display = "block";
  }

  function fecharModalRecusa() {
    document.getElementById("modal-recusa-confirmacao").style.display = "none";
    document.getElementById("modal-recusa-overlay").style.display = "none";
  }

  async function executarRecusaFinal() {
    const email = emailEmAtualizacao;
    fecharModalRecusa();

    const msgRecusa = "Sem o aceite não é possível usar a área de cadastrados. Para pedir a exclusão dos seus dados, escreva para " + (CONFIG.EMAIL_CONTATO || "mbastos57@gmail.com") + ".";
    alert(msgRecusa);
    mostrarToast(msgRecusa);

    apagarMemoria("tecat_email_usuario");
    apagarMemoria("tecat_nome_usuario");

    try {
      await chamarApi("recusarAceite", { email: email });
    } catch(e) {}

    exibirTelaPortal();
  }

  // --------------------------------------------------------------------
  // MODAL DE LEITURA COM TRAVA DE ROLAGEM (REQ 3)
  // --------------------------------------------------------------------
  function abrirLeituraDocumento(tipo, contexto) {
    documentoAbertoTipo = tipo;
    documentoAbertoContexto = contexto;

    const tituloEl = document.getElementById("modal-doc-titulo");
    const avisoEl = document.getElementById("modal-doc-aviso-scroll");
    const btnConcluir = document.getElementById("btn-concluir-doc");

    if (tipo === "privacidade") {
      tituloEl.innerText = "🔒 Política de Privacidade";
    } else {
      tituloEl.innerText = "⚖️ Termos de Uso e Convivência";
    }

    if (contexto === "consulta") {
      avisoEl.style.display = "none";
      btnConcluir.innerText = "Fechar";
    } else {
      avisoEl.style.display = "block";
      btnConcluir.innerText = "Concluir Leitura";
    }

    renderizarConteudoLeitor(tipo);

    const modal = document.getElementById("modal-doc-viewer");
    const overlay = document.getElementById("modal-doc-overlay");
    const corpo = document.getElementById("modal-doc-scrollable");

    modal.style.display = "flex";
    overlay.style.display = "block";
    corpo.scrollTop = 0;
  }

  function renderizarConteudoLeitor(tipo) {
    const box = document.getElementById("modal-doc-conteudo");
    if (documentosLegaisCache && documentosLegaisCache[tipo] && documentosLegaisCache[tipo].html) {
      box.innerHTML = documentosLegaisCache[tipo].html;
    } else {
      const idFonte = (tipo === "privacidade") ? "fonte-doc-privacidade" : "fonte-doc-termos";
      const elFonte = document.getElementById(idFonte);
      if (elFonte) {
        box.innerHTML = elFonte.innerHTML;
      } else {
        box.innerHTML = "<p>Carregando documento oficial...</p>";
      }
      chamarApi("documentosLegais")
        .then(res => {
          if (res) {
            documentosLegaisCache = res;
            if (res[tipo] && res[tipo].html) {
              box.innerHTML = res[tipo].html;
            }
          }
        })
        .catch(() => {});
    }
  }

  function verificarRolagemDocumento(el) {
    if (!el || documentoAbertoContexto === "consulta") return;

    const tol = 25;
    const chegouAoFim = (el.scrollHeight - el.scrollTop <= el.clientHeight + tol);

    if (chegouAoFim) {
      document.getElementById("modal-doc-aviso-scroll").style.display = "none";

      if (documentoAbertoContexto === "cadastro") {
        if (documentoAbertoTipo === "privacidade") {
          leituraPrivacidadeOkCadastro = true;
          const chk = document.getElementById("cad-aceite-privacidade");
          chk.disabled = false;
          chk.parentElement.classList.remove("check-disabled");
        } else if (documentoAbertoTipo === "termos") {
          leituraTermosOkCadastro = true;
          const chk = document.getElementById("cad-aceite-termos");
          chk.disabled = false;
          chk.parentElement.classList.remove("check-disabled");
        }

        if (leituraPrivacidadeOkCadastro && leituraTermosOkCadastro) {
          document.getElementById("aviso-trava-cad").style.display = "none";
        }
      } else if (documentoAbertoContexto === "atualizacao") {
        if (documentoAbertoTipo === "privacidade") {
          leituraPrivacidadeOkAtualizacao = true;
          const chk = document.getElementById("upd-aceite-privacidade");
          chk.disabled = false;
          chk.parentElement.classList.remove("check-disabled");
        } else if (documentoAbertoTipo === "termos") {
          leituraTermosOkAtualizacao = true;
          const chk = document.getElementById("upd-aceite-termos");
          chk.disabled = false;
          chk.parentElement.classList.remove("check-disabled");
        }

        if (leituraPrivacidadeOkAtualizacao && leituraTermosOkAtualizacao) {
          document.getElementById("aviso-trava-upd").style.display = "none";
        }
      }
    }
  }

  function fecharLeitorDocumento() {
    document.getElementById("modal-doc-viewer").style.display = "none";
    document.getElementById("modal-doc-overlay").style.display = "none";
  }

  // --------------------------------------------------------------------
  // PREFERÊNCIAS DE PRIVACIDADE DO USUÁRIO (REQ 8)
  // --------------------------------------------------------------------
  function abrirModalMinhaPrivacidade() {
    const email = lerMemoria("tecat_email_usuario");
    if (!email) {
      return mostrarToast("Você precisa estar conectado para gerenciar sua privacidade.");
    }

    document.getElementById("priv-email-display").innerText = email;
    document.getElementById("campo-codigo-priv").style.display = "none";
    document.getElementById("priv-codigo-verificacao").value = "";

    const btnSol = document.getElementById("btn-solicitar-codigo-priv");
    btnSol.disabled = false;
    btnSol.innerText = "Enviar código de segurança por e-mail ✉️";

    document.getElementById("priv-aceita-emails").checked = true;
    document.getElementById("priv-exibe-aniv").checked = true;

    document.getElementById("modal-privacidade-box").style.display = "flex";
    document.getElementById("modal-privacidade-overlay").style.display = "block";
  }

  function fecharModalMinhaPrivacidade() {
    document.getElementById("modal-privacidade-box").style.display = "none";
    document.getElementById("modal-privacidade-overlay").style.display = "none";
  }

  async function solicitarCodigoPrivacidade() {
    const email = lerMemoria("tecat_email_usuario");
    if (!email) return;

    const btn = document.getElementById("btn-solicitar-codigo-priv");
    btn.disabled = true;
    btn.innerText = "Enviando código...";

    try {
      await chamarApi("solicitarCodigo", { email: email, finalidade: "preferencias" });
      btn.disabled = false;
      btn.innerText = "Reenviar código de segurança ✉️";
      mostrarToast("Código de 6 dígitos enviado para seu e-mail!");
      document.getElementById("campo-codigo-priv").style.display = "block";
      document.getElementById("priv-codigo-verificacao").focus();
    } catch(err) {
      btn.disabled = false;
      btn.innerText = "Enviar código de segurança por e-mail ✉️";
      mostrarToast("Erro: " + err.message);
    }
  }

  async function salvarPreferenciasPrivacidade() {
    const email = lerMemoria("tecat_email_usuario");
    if (!email) return;

    const codigoVal = document.getElementById("priv-codigo-verificacao").value.trim();
    const campoCodigoVisivel = (document.getElementById("campo-codigo-priv").style.display === "block");

    if (!campoCodigoVisivel || !codigoVal || codigoVal.length !== 6) {
      mostrarToast("Por favor, solicite e digite o código de 6 dígitos enviado ao seu e-mail.");
      solicitarCodigoPrivacidade();
      return;
    }

    const prefs = {
      aceitaEmails: document.getElementById("priv-aceita-emails").checked,
      exibirAniversario: document.getElementById("priv-exibe-aniv").checked
    };

    setBtnLoading("btn-salvar-preferencias", true, "Salvando...", "");

    try {
      await chamarApi("atualizarPreferencias", { email: email, codigo: codigoVal, preferencias: prefs });
      setBtnLoading("btn-salvar-preferencias", false, "", "Salvar preferências 💾");
      mostrarToast("Suas preferências de privacidade foram atualizadas com sucesso!");
      fecharModalMinhaPrivacidade();
    } catch(err) {
      setBtnLoading("btn-salvar-preferencias", false, "", "Salvar preferências 💾");
      mostrarToast("Erro ao salvar: " + err.message);
    }
  }

  // --------------------------------------------------------------------
  // TELA PRINCIPAL (LOGADO)
  // --------------------------------------------------------------------
  function abrirPaginaInicial(nome, email) {
    if (email) {
      gravarMemoria("tecat_aceite_concluido_" + email, "1");
    }
    document.getElementById("app-loading").style.display = "none";
    document.getElementById("portal-acesso").style.display = "none";
    document.getElementById("tela-atualizacao-aceite").style.display = "none";
    document.getElementById("app-principal").style.display = "block";
    document.getElementById("user-bar").style.display = "flex";

    const primeiroNome = String(nome || "Irmão(ã)").split(/\s+/)[0];
    document.getElementById("app-usuario-nome").innerText = primeiroNome;

    carregarTudo();
  }

  function desconectarUsuario() {
    apagarMemoria("tecat_email_usuario");
    apagarMemoria("tecat_nome_usuario");
    if (typeof limparTokenAdmin === "function") limparTokenAdmin();
    document.getElementById("user-bar").style.display = "none";
    document.getElementById("app-principal").style.display = "none";
    document.getElementById("tela-atualizacao-aceite").style.display = "none";
    document.getElementById("portal-acesso").style.display = "block";
    document.getElementById("portal-etapa-1").style.display = "block";
    document.getElementById("portal-etapa-2").style.display = "none";
    document.getElementById("portal-etapa-3").style.display = "none";
    document.getElementById("portal-email").value = "";
    mostrarToast("Você saiu do sistema. Axé!");
  }

  function trocarAba(nomeAba, btnEl) {
    document.querySelectorAll(".tab-content").forEach(function(el) {
      el.classList.remove("active");
    });
    document.querySelectorAll(".nav-tab").forEach(function(el) {
      el.classList.remove("active");
    });

    const tabAlvo = document.getElementById("tab-" + nomeAba);
    if (tabAlvo) tabAlvo.classList.add("active");
    if (btnEl) btnEl.classList.add("active");
  }

  window.carregarTudo = async function() {
    try {
      const res = await chamarApi("dadosIniciais");
      if (!res) return;
      window.agendaGlobal = res.agenda || [];
      agendaGlobal = res.agenda || [];
      if (res.versaoPrivacidade) versaoPrivacidadeCarregada = res.versaoPrivacidade;
      if (res.versaoTermos) versaoTermosCarregada = res.versaoTermos;
      renderizarCarrossel(agendaGlobal);
      renderizarCalendario(mesAtualCalendario, anoAtualCalendario);
      renderizarDidatica(res.conteudo || []);
      renderizarDadosCasa(res.casa || {});
      renderizarAniversariantes(res.aniversariantes || []);
    } catch(err) {
      mostrarToast("Erro ao carregar dados: " + err.message);
    }
  };

  // --------------------------------------------------------------------
  // CARROSSEL DE PRÓXIMAS GIRAS
  // --------------------------------------------------------------------
  function renderizarCarrossel(giras) {
    const track = document.getElementById("carousel-track");
    const dotsContainer = document.getElementById("carousel-dots");
    track.innerHTML = "";
    dotsContainer.innerHTML = "";

    const futuras = giras.filter(function(g) { return !g.passada; });
    const lista = futuras.length > 0 ? futuras : giras.slice(-3);

    if (lista.length === 0) {
      track.innerHTML = '<div class="carousel-item"><h4 class="carousel-gira-titulo">Nenhuma gira agendada</h4><p class="carousel-gira-desc">Aguardando definição do calendário de trabalhos espirituais.</p></div>';
      return;
    }

    lista.forEach(function(ev, idx) {
      const item = document.createElement("div");
      item.className = "carousel-item";
      item.dataset.giraId = ev.id;
      item.innerHTML = 
        '<div class="carousel-header-badge">🌿 ' + esc(ev.data) + ' às ' + esc(ev.horario) + '</div>' +
        '<h4 class="carousel-gira-titulo">' + esc(ev.evento) + '</h4>' +
        '<p class="carousel-gira-desc">' + esc(ev.descricao || "Toque para ver orientações de preceito e atendimento.") + '</p>';
      item.addEventListener("click", function() {
        abrirGiraPorId(ev.id);
      });
      track.appendChild(item);

      const dot = document.createElement("div");
      dot.className = "carousel-dot" + (idx === 0 ? " active" : "");
      dot.addEventListener("click", function() {
        irParaSlide(idx, lista.length);
      });
      dotsContainer.appendChild(dot);
    });

    iniciarCarrossel(lista.length);
  }

  function irParaSlide(index, total) {
    carouselIndex = index;
    const track = document.getElementById("carousel-track");
    track.style.transform = "translateX(-" + (carouselIndex * 100) + "%)";
    const dots = document.querySelectorAll(".carousel-dot");
    dots.forEach(function(d, i) {
      d.classList.toggle("active", i === carouselIndex);
    });
  }

  function iniciarCarrossel(total) {
    clearInterval(carouselTimer);
    if (total <= 1) return;
    carouselTimer = setInterval(function() {
      carouselIndex = (carouselIndex + 1) % total;
      irParaSlide(carouselIndex, total);
    }, 5500);
  }

  function abrirGiraPorId(id) {
    const gira = agendaGlobal.find(function(g) { return String(g.id) === String(id); });
    if (!gira) return;

    document.getElementById("modal-evento-titulo").innerText = gira.evento;
    const descFormatada = esc(gira.descricao || "Sem orientações adicionais.")
      .replace(/\n/g, "<br>");

    document.getElementById("modal-evento-corpo").innerHTML = 
      '<div style="font-size:0.86rem; color:var(--primary); font-weight:bold; margin-bottom:10px;">🌿 ' + esc(gira.data) + ' às ' + esc(gira.horario) + '</div>' +
      '<div>' + descFormatada + '</div>';

    document.getElementById("event-modal").style.display = "flex";
    document.getElementById("modal-overlay").style.display = "block";
  }

  function fecharModal() {
    document.getElementById("event-modal").style.display = "none";
    document.getElementById("modal-overlay").style.display = "none";
  }

  // --------------------------------------------------------------------
  // CALENDÁRIO
  // --------------------------------------------------------------------
  function renderizarCalendario(mes, ano) {
    const grid = document.getElementById("cal-grid");
    const label = document.getElementById("cal-month-name");
    grid.innerHTML = "";

    const nomesMeses = [
      "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
      "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
    ];
    label.innerText = nomesMeses[mes] + " " + ano;

    const diasSemana = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
    diasSemana.forEach(function(d) {
      const h = document.createElement("div");
      h.className = "cal-header-day";
      h.innerText = d;
      grid.appendChild(h);
    });

    const primeiroDiaSemana = new Date(ano, mes, 1).getDay();
    const totalDiasMes = new Date(ano, mes + 1, 0).getDate();

    for (let i = 0; i < primeiroDiaSemana; i++) {
      const v = document.createElement("div");
      v.className = "cal-day other-month";
      grid.appendChild(v);
    }

    const hoje = new Date();
    for (let dia = 1; dia <= totalDiasMes; dia++) {
      const cell = document.createElement("div");
      cell.className = "cal-day";
      cell.innerText = dia;

      if (dia === hoje.getDate() && mes === hoje.getMonth() && ano === hoje.getFullYear()) {
        cell.classList.add("today");
      }

      const strDia = String(dia).padStart(2, "0") + "/" + String(mes + 1).padStart(2, "0") + "/" + ano;
      const girasNoDia = agendaGlobal.filter(function(g) { return g.data === strDia; });

      if (girasNoDia.length > 0) {
        cell.classList.add("has-event");
        cell.addEventListener("click", function() {
          abrirGiraPorId(girasNoDia[0].id);
        });
      }

      grid.appendChild(cell);
    }
  }

  function mudarMesCalendario(delta) {
    mesAtualCalendario += delta;
    if (mesAtualCalendario < 0) {
      mesAtualCalendario = 11;
      anoAtualCalendario--;
    } else if (mesAtualCalendario > 11) {
      mesAtualCalendario = 0;
      anoAtualCalendario++;
    }
    renderizarCalendario(mesAtualCalendario, anoAtualCalendario);
  }

  // --------------------------------------------------------------------
  // DIDÁTICA & ORIXÁS
  // --------------------------------------------------------------------
  function renderizarDidatica(itens) {
    const c = document.getElementById("didatica-lista");
    c.innerHTML = "";
    if (itens.length === 0) {
      c.innerHTML = '<div class="card-bloco"><p style="font-size:0.8rem; color:#6b7280;">Conteúdo doutrinário em preparação.</p></div>';
      return;
    }

    itens.forEach(function(item) {
      const box = document.createElement("div");
      box.className = "card-bloco";
      box.style.border = "1px solid #e5e7eb";
      box.innerHTML = 
        '<h3 class="bloco-titulo" style="font-size:0.92rem; margin-bottom:4px;">🌿 ' + esc(item.titulo) + '</h3>' +
        '<div style="font-size:0.8rem; line-height:1.55; color:#374151;">' + esc(item.texto).replace(/\n/g, "<br>") + '</div>';
      c.appendChild(box);
    });
  }

  // --------------------------------------------------------------------
  // DADOS DA CASA & PIX
  // --------------------------------------------------------------------
  function renderizarDadosCasa(casa) {
    const end = document.getElementById("casa-endereco");
    const ref = document.getElementById("casa-referencia");
    const maps = document.getElementById("btn-maps");
    const waze = document.getElementById("btn-waze");
    const pixChave = document.getElementById("pix-chave");
    const pixTitular = document.getElementById("pix-titular");
    const hist = document.getElementById("casa-historico");

    if (end) end.innerText = casa.endereco || "Consultar endereço junto à diretoria espiritual.";
    if (ref) ref.innerText = casa.referencia ? "Referência: " + casa.referencia : "";
    if (maps && casa.linkMaps) maps.href = casa.linkMaps;
    if (waze && casa.linkWaze) waze.href = casa.linkWaze;
    if (pixChave) pixChave.innerText = casa.chavePix || "mbastos57@gmail.com";
    if (pixTitular) pixTitular.innerText = casa.titularPix ? "Titular: " + casa.titularPix : "Tenda Espírita Caboclo Arranca Toco";
    if (hist) hist.innerHTML = (casa.historico || "Fundada no amor, na fé e na caridade espiritual pura sob a bênção do Caboclo Arranca Toco.").replace(/\n/g, "<br>");
  }

  function copiarChavePix() {
    const chave = document.getElementById("pix-chave").innerText;
    if (!chave) return;
    navigator.clipboard.writeText(chave).then(function() {
      mostrarToast("Chave PIX copiada com sucesso! Axé!");
    }).catch(function() {
      mostrarToast("Selecione e copie a chave manualmente: " + chave);
    });
  }

  // --------------------------------------------------------------------
  // ANIVERSARIANTES
  // --------------------------------------------------------------------
  function renderizarAniversariantes(lista) {
    const c = document.getElementById("aniversariantes-lista");
    c.innerHTML = "";
    if (lista.length === 0) {
      c.innerHTML = '<p style="font-size:0.8rem; color:#6b7280; text-align:center;">Nenhum aniversariante registrado ou autorizado para este mês.</p>';
      return;
    }

    lista.forEach(function(a) {
      const item = document.createElement("div");
      item.style.padding = "8px 12px";
      item.style.marginBottom = "6px";
      item.style.background = "#fdfcf6";
      item.style.border = "1px solid #fef3c7";
      item.style.borderRadius = "8px";
      item.style.display = "flex";
      item.style.justifyContent = "space-between";
      item.style.alignItems = "center";
      item.innerHTML = 
        '<strong style="color:var(--primary); font-size:0.82rem;">🎉 ' + esc(a.nome) + '</strong>' +
        '<span style="font-size:0.75rem; color:#b45309; font-weight:600;">Dia ' + esc(a.dia) + '</span>';
      c.appendChild(item);
    });
  }

  // --------------------------------------------------------------------
  // CONFIGURAÇÃO CENTRALIZADA DE EVENTOS DO DOM (addEventListener)
  // --------------------------------------------------------------------
  function configurarEventosDOM() {
    // Portal Etapa 1
    const btnP1 = document.getElementById("btn-portal-etapa1");
    if (btnP1) btnP1.addEventListener("click", avancarEtapa1);

    const inputEmail = document.getElementById("portal-email");
    if (inputEmail) {
      inputEmail.addEventListener("keydown", function(e) {
        if (e.key === "Enter") avancarEtapa1();
      });
    }

    // Portal Etapa 2
    const btnP2 = document.getElementById("btn-portal-etapa2");
    if (btnP2) btnP2.addEventListener("click", function() { solicitarCodigo(false); });

    const linkVoltarP1 = document.getElementById("link-voltar-etapa1");
    if (linkVoltarP1) linkVoltarP1.addEventListener("click", voltarParaEtapa1);

    const cadNasc = document.getElementById("cad-nascimento");
    if (cadNasc) cadNasc.addEventListener("change", checarIdadeMenor);

    const btnLerPrivCad = document.getElementById("btn-ler-privacidade-cad");
    if (btnLerPrivCad) btnLerPrivCad.addEventListener("click", function() { abrirLeituraDocumento("privacidade", "cadastro"); });

    const btnLerTermCad = document.getElementById("btn-ler-termos-cad");
    if (btnLerTermCad) btnLerTermCad.addEventListener("click", function() { abrirLeituraDocumento("termos", "cadastro"); });

    // Portal Etapa 3
    const btnP3 = document.getElementById("btn-portal-etapa3");
    if (btnP3) btnP3.addEventListener("click", confirmarCadastro);

    const inputCodP3 = document.getElementById("portal-codigo");
    if (inputCodP3) {
      inputCodP3.addEventListener("keydown", function(e) {
        if (e.key === "Enter") confirmarCadastro();
      });
    }

    const linkReenviar = document.getElementById("link-reenviar-codigo");
    if (linkReenviar) linkReenviar.addEventListener("click", function() { solicitarCodigo(true); });

    const linkCorrigir = document.getElementById("link-corrigir-dados");
    if (linkCorrigir) linkCorrigir.addEventListener("click", voltarParaEtapa2);

    // Tela Atualização de Aceite (Gate)
    const btnLerPrivUpd = document.getElementById("btn-ler-privacidade-upd");
    if (btnLerPrivUpd) btnLerPrivUpd.addEventListener("click", function() { abrirLeituraDocumento("privacidade", "atualizacao"); });

    const btnLerTermUpd = document.getElementById("btn-ler-termos-upd");
    if (btnLerTermUpd) btnLerTermUpd.addEventListener("click", function() { abrirLeituraDocumento("termos", "atualizacao"); });

    const btnSolCodUpd = document.getElementById("btn-solicitar-codigo-upd");
    if (btnSolCodUpd) btnSolCodUpd.addEventListener("click", solicitarCodigoParaAtualizacaoUsuario);

    const btnAceitarUpd = document.getElementById("btn-aceitar-atualizacao");
    if (btnAceitarUpd) btnAceitarUpd.addEventListener("click", confirmarAtualizacaoAceite);

    const linkRecusar = document.getElementById("link-recusar-aceite");
    if (linkRecusar) linkRecusar.addEventListener("click", iniciarRecusaAceite);

    // Barra superior & Sair
    const btnDesconectar = document.getElementById("btn-desconectar");
    if (btnDesconectar) btnDesconectar.addEventListener("click", desconectarUsuario);

    // Minha Privacidade
    const btnMinhaPriv = document.getElementById("btn-minha-privacidade");
    if (btnMinhaPriv) btnMinhaPriv.addEventListener("click", abrirModalMinhaPrivacidade);

    const btnFecharPrivX = document.getElementById("btn-fechar-privacidade-x");
    if (btnFecharPrivX) btnFecharPrivX.addEventListener("click", fecharModalMinhaPrivacidade);

    const overlayPriv = document.getElementById("modal-privacidade-overlay");
    if (overlayPriv) overlayPriv.addEventListener("click", fecharModalMinhaPrivacidade);

    const btnPrivVerPolitica = document.getElementById("btn-priv-ver-politica");
    if (btnPrivVerPolitica) btnPrivVerPolitica.addEventListener("click", function() {
      abrirLeituraDocumento("privacidade", "consulta");
    });

    const btnPrivVerTermos = document.getElementById("btn-priv-ver-termos");
    if (btnPrivVerTermos) btnPrivVerTermos.addEventListener("click", function() {
      abrirLeituraDocumento("termos", "consulta");
    });

    const btnSolCodPriv = document.getElementById("btn-solicitar-codigo-priv");
    if (btnSolCodPriv) btnSolCodPriv.addEventListener("click", solicitarCodigoPrivacidade);

    const btnSalvarPrefs = document.getElementById("btn-salvar-preferencias");
    if (btnSalvarPrefs) btnSalvarPrefs.addEventListener("click", salvarPreferenciasPrivacidade);

    // Navegação por Abas
    document.querySelectorAll(".nav-tab").forEach(function(btn) {
      btn.addEventListener("click", function() {
        trocarAba(btn.dataset.tab, btn);
      });
    });

    // Navegação do Calendário
    const btnMesAnt = document.getElementById("btn-mes-anterior");
    if (btnMesAnt) btnMesAnt.addEventListener("click", function() { mudarMesCalendario(-1); });

    const btnMesProx = document.getElementById("btn-mes-proximo");
    if (btnMesProx) btnMesProx.addEventListener("click", function() { mudarMesCalendario(1); });

    // Copiar PIX
    const btnCopiarPix = document.getElementById("btn-copiar-pix");
    if (btnCopiarPix) btnCopiarPix.addEventListener("click", copiarChavePix);

    // Gestão Admin (listeners de gestao.js)
    const btnLoginAdmin = document.getElementById("btn-login-admin");
    if (btnLoginAdmin) btnLoginAdmin.addEventListener("click", autenticarAdmin);

    const inputPassAdmin = document.getElementById("admin-pass");
    if (inputPassAdmin) {
      inputPassAdmin.addEventListener("keydown", function(e) {
        if (e.key === "Enter") autenticarAdmin();
      });
    }

    const btnBloqGestao = document.getElementById("btn-bloquear-gestao");
    if (btnBloqGestao) btnBloqGestao.addEventListener("click", bloquearPainelGestao);

    document.querySelectorAll(".btn-subtab-gestao").forEach(function(btn) {
      btn.addEventListener("click", function() {
        trocarSubAbaGestao(btn.dataset.subtab);
      });
    });

    const btnPubGira = document.getElementById("btn-publicar-gira");
    if (btnPubGira) btnPubGira.addEventListener("click", adminSalvarGira);

    const btnAvisarPend = document.getElementById("btn-avisar-pendentes");
    if (btnAvisarPend) btnAvisarPend.addEventListener("click", adminAvisarPendentes);

    const btnDispEmail = document.getElementById("btn-disparar-email");
    if (btnDispEmail) btnDispEmail.addEventListener("click", adminDispararEmail);

    const btnSalvarCfg = document.getElementById("btn-salvar-config");
    if (btnSalvarCfg) btnSalvarCfg.addEventListener("click", adminSalvarConfig);

    // Modal de Leitura de Documentos
    const btnFecharDocX = document.getElementById("btn-fechar-doc-x");
    if (btnFecharDocX) btnFecharDocX.addEventListener("click", fecharLeitorDocumento);

    const btnConcluirDoc = document.getElementById("btn-concluir-doc");
    if (btnConcluirDoc) btnConcluirDoc.addEventListener("click", fecharLeitorDocumento);

    const overlayDoc = document.getElementById("modal-doc-overlay");
    if (overlayDoc) overlayDoc.addEventListener("click", fecharLeitorDocumento);

    const scrollCorpo = document.getElementById("modal-doc-scrollable");
    if (scrollCorpo) {
      scrollCorpo.addEventListener("scroll", function() {
        verificarRolagemDocumento(scrollCorpo);
      });
    }

    // Modal de Recusa
    const btnFecharRecX = document.getElementById("btn-fechar-recusa-x");
    if (btnFecharRecX) btnFecharRecX.addEventListener("click", fecharModalRecusa);

    const btnCancRecusa = document.getElementById("btn-cancelar-recusa");
    if (btnCancRecusa) btnCancRecusa.addEventListener("click", fecharModalRecusa);

    const btnConfRecusa = document.getElementById("btn-confirmar-recusa");
    if (btnConfRecusa) btnConfRecusa.addEventListener("click", executarRecusaFinal);

    const overlayRecusa = document.getElementById("modal-recusa-overlay");
    if (overlayRecusa) overlayRecusa.addEventListener("click", fecharModalRecusa);

    // Modal de Evento / Gira
    const btnFecharEvX = document.getElementById("btn-fechar-evento-x");
    if (btnFecharEvX) btnFecharEvX.addEventListener("click", fecharModal);

    const overlayEv = document.getElementById("modal-overlay");
    if (overlayEv) overlayEv.addEventListener("click", fecharModal);

    // Links de rodapé para documentos
    document.querySelectorAll(".btn-doc-link").forEach(function(link) {
      link.addEventListener("click", function() {
        abrirLeituraDocumento(link.dataset.doc, "consulta");
      });
    });
  }

})();
