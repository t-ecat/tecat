/**
 * ====================================================================
 * TECAT - Módulo de Gestão Administrativa
 * Arquivo: docs/assets/js/gestao.js
 *
 * Características:
 * 1. Token de autenticação armazenado estritamente em sessionStorage (Req 6)
 * 2. Comunicação com o backend exclusivamente via chamarApi(acao, dados, token)
 * 3. Ações protegidas com confirmações de segurança e tratamento de expiração
 * ====================================================================
 */

/**
 * Utilitários de manipulação do Token da Gestão em sessionStorage
 */
function obterTokenAdmin() {
  try {
    return sessionStorage.getItem("tecat_admin_token");
  } catch (e) {
    return null;
  }
}

function salvarTokenAdmin(token) {
  try {
    sessionStorage.setItem("tecat_admin_token", token);
  } catch (e) {}
}

function limparTokenAdmin() {
  try {
    sessionStorage.removeItem("tecat_admin_token");
  } catch (e) {}
}

/**
 * Autenticação do Administrador via API
 */
async function autenticarAdmin() {
  const passInput = document.getElementById("admin-pass");
  const pass = passInput.value.trim();

  if (!pass) {
    return mostrarToast("Por favor, digite a senha da gestão.");
  }

  setBtnLoading("btn-login-admin", true, "Autenticando...", "");

  try {
    const res = await chamarApi("loginAdmin", { senha: pass });
    setBtnLoading("btn-login-admin", false, "", "Acessar Painel 🔑");

    if (res && res.token) {
      salvarTokenAdmin(res.token);
      passInput.value = "";
      mostrarToast("Acesso administrativo autorizado!");
      document.getElementById("gestao-login").style.display = "none";
      document.getElementById("gestao-painel").style.display = "block";
      trocarSubAbaGestao("gestao-giras");
    } else {
      mostrarToast(res.mensagem || "Senha incorreta.");
    }
  } catch (err) {
    setBtnLoading("btn-login-admin", false, "", "Acessar Painel 🔑");
    mostrarToast("Erro ao autenticar: " + err.message);
  }
}

/**
 * Bloqueia o painel administrativo e destrói o token da sessão
 */
function bloquearPainelGestao() {
  limparTokenAdmin();
  document.getElementById("gestao-painel").style.display = "none";
  document.getElementById("gestao-login").style.display = "block";
  document.getElementById("admin-pass").value = "";
  mostrarToast("Painel de gestão bloqueado.");
}

/**
 * Tratamento centralizado de erros das rotinas administrativas
 */
function tratarErroGestao(err) {
  const msg = err.message || String(err);
  if (msg.includes("Não autorizado") || msg.includes("Token") || msg.includes("expirada")) {
    limparTokenAdmin();
    document.getElementById("gestao-painel").style.display = "none";
    document.getElementById("gestao-login").style.display = "block";
    mostrarToast("Sua sessão expirou. Digite a senha novamente.");
    return;
  }
  mostrarToast("Erro na gestão: " + msg);
}

/**
 * Alternância de sub-abas da Gestão
 */
function trocarSubAbaGestao(subtabId) {
  document.querySelectorAll(".gestao-subtab").forEach(function(el) {
    el.style.display = "none";
  });
  document.querySelectorAll(".btn-subtab-gestao").forEach(function(btn) {
    btn.classList.remove("active");
    if (btn.dataset.subtab === subtabId) btn.classList.add("active");
  });

  const alvo = document.getElementById("sub-" + subtabId);
  if (alvo) alvo.style.display = "block";

  if (subtabId === "gestao-giras") {
    carregarGestaoGiras();
  } else if (subtabId === "gestao-pessoas") {
    carregarGestaoPessoas();
  } else if (subtabId === "gestao-config") {
    carregarGestaoConfig();
  }
}

/**
 * SUB-ABA GIRAS: Publicação
 */
async function adminSalvarGira() {
  const token = obterTokenAdmin();
  if (!token) return tratarErroGestao(new Error("Não autorizado."));

  const dataVal = document.getElementById("g-data").value;
  const horaVal = document.getElementById("g-hora").value.trim();
  const eventoVal = document.getElementById("g-evento").value.trim();
  const descVal = document.getElementById("g-desc").value.trim();

  if (!dataVal || !eventoVal) {
    return mostrarToast("Preencha ao menos data e nome do evento.");
  }

  setBtnLoading("btn-publicar-gira", true, "Publicando...", "");

  try {
    const dados = {
      data: dataVal,
      horario: horaVal || "19:30",
      evento: eventoVal,
      descricao: descVal
    };

    const res = await chamarApi("salvarGira", dados, token);
    setBtnLoading("btn-publicar-gira", false, "", "Publicar Gira na Agenda");

    mostrarToast(res.mensagem || "Gira publicada com sucesso!");
    document.getElementById("g-data").value = "";
    document.getElementById("g-evento").value = "";
    document.getElementById("g-desc").value = "";

    // Recarrega dados públicos e listagem da gestão
    carregarTudo();
    carregarGestaoGiras();
  } catch (err) {
    setBtnLoading("btn-publicar-gira", false, "", "Publicar Gira na Agenda");
    tratarErroGestao(err);
  }
}

/**
 * SUB-ABA GIRAS: Listagem e Exclusão
 */
function carregarGestaoGiras() {
  const container = document.getElementById("gestao-lista-giras");
  if (!container) return;

  if (!agendaGlobal || agendaGlobal.length === 0) {
    container.innerHTML = '<p style="font-size:0.75rem; color:#6b7280;">Nenhuma gira cadastrada na agenda.</p>';
    return;
  }

  container.innerHTML = "";
  agendaGlobal.forEach(function(g) {
    const card = document.createElement("div");
    card.style.padding = "10px";
    card.style.marginBottom = "8px";
    card.style.background = "#ffffff";
    card.style.border = "1px solid #e5e7eb";
    card.style.borderRadius = "8px";
    card.style.fontSize = "0.78rem";

    card.innerHTML = 
      '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">' +
      '  <strong style="color:var(--primary); font-size:0.84rem;">' + esc(g.evento) + '</strong>' +
      '  <span style="font-size:0.72rem; color:#6b7280;">' + esc(g.data) + ' às ' + esc(g.horario) + '</span>' +
      '</div>' +
      '<p style="margin:0 0 8px 0; color:#4b5563; font-size:0.75rem;">' + esc(g.descricao || "Sem orientações específicas.") + '</p>' +
      '<div style="text-align:right;">' +
      '  <button class="btn-outline btn-excluir-gira" data-gira-id="' + g.id + '" style="color:#dc2626; border-color:#fca5a5; padding:3px 8px; font-size:0.7rem;">Excluir Gira</button>' +
      '</div>';

    container.appendChild(card);
  });

  container.querySelectorAll(".btn-excluir-gira").forEach(function(btn) {
    btn.addEventListener("click", function() {
      adminExcluirGira(btn.dataset.giraId);
    });
  });
}

async function adminExcluirGira(giraId) {
  const token = obterTokenAdmin();
  if (!token) return tratarErroGestao(new Error("Não autorizado."));

  if (!confirm("Deseja realmente remover esta gira da agenda?")) return;

  try {
    const res = await chamarApi("excluirGira", { id: giraId }, token);
    mostrarToast(res.mensagem || "Gira excluída!");
    carregarTudo();
    carregarGestaoGiras();
  } catch (err) {
    tratarErroGestao(err);
  }
}

/**
 * SUB-ABA PESSOAS: Status, Auditoria e Ações LGPD (Req 9)
 */
async function carregarGestaoPessoas() {
  const token = obterTokenAdmin();
  if (!token) return tratarErroGestao(new Error("Não autorizado."));

  const c = document.getElementById("gestao-lista-pessoas");
  c.innerHTML = '<p style="font-size:0.75rem; color:#6b7280;">Carregando cadastros...</p>';

  try {
    const res = await chamarApi("relatorioGestao", {}, token);

    // Contador "X de Y em dia"
    document.getElementById("gestao-contador-aceites").innerHTML = 
      '<strong>' + res.totalEmDia + ' de ' + res.totalCadastros + ' em dia</strong>';

    c.innerHTML = "";
    if (!res.cadastros || res.cadastros.length === 0) {
      c.innerHTML = '<p style="font-size:0.75rem; color:#6b7280;">Nenhum cadastro encontrado.</p>';
      return;
    }

    res.cadastros.forEach(function(p) {
      const row = document.createElement("div");
      row.style.padding = "8px";
      row.style.marginBottom = "6px";
      row.style.background = "#ffffff";
      row.style.border = "1px solid #e5e7eb";
      row.style.borderRadius = "6px";
      row.style.fontSize = "0.76rem";

      // Badges exatos: "✅ Aceite em dia" ou "⏳ Aceite pendente"
      const badgeEmDia = p.emDia 
        ? '<span class="badge-status badge-verde">✅ Aceite em dia</span>' 
        : '<span class="badge-status badge-amarelo">⏳ Aceite pendente</span>';

      row.innerHTML = 
        '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">' +
        '  <strong style="color:var(--primary); font-size:0.82rem;">' + esc(p.nome) + '</strong>' +
        '  ' + badgeEmDia +
        '</div>' +
        '<div style="color:#6b7280; font-size:0.72rem; line-height:1.4;">' +
        '  ✉️ ' + esc(p.email) + ' &bull; 📱 ' + esc(p.whatsapp) + '<br>' +
        '  🏷️ Vínculo: ' + esc(p.vinculo) + ' &bull; E-mails: ' + esc(p.aceitaEmails) +
        (p.responsavelLegal ? '<br>👨‍👩‍👧 Responsável: ' + esc(p.responsavelLegal) : '') +
        '</div>';

      const actionsDiv = document.createElement("div");
      actionsDiv.style.marginTop = "6px";
      actionsDiv.style.display = "flex";
      actionsDiv.style.gap = "6px";
      actionsDiv.style.justifyContent = "flex-end";

      if (p.aceitaEmails === "Sim") {
        const btnDescad = document.createElement("button");
        btnDescad.className = "btn-outline";
        btnDescad.style.padding = "3px 8px";
        btnDescad.style.fontSize = "0.68rem";
        btnDescad.innerText = "Descadastrar E-mails";
        btnDescad.addEventListener("click", async function() {
          if (!confirm("Deseja realmente descadastrar os e-mails de " + p.nome + " (" + p.email + ")?")) return;
          try {
            const r = await chamarApi("descadastrarEmails", { email: p.email }, token);
            mostrarToast(r.mensagem || "E-mails descadastrados!");
            carregarGestaoPessoas();
          } catch(err) {
            tratarErroGestao(err);
          }
        });
        actionsDiv.appendChild(btnDescad);
      }

      const btnExcluir = document.createElement("button");
      btnExcluir.className = "btn-outline";
      btnExcluir.style.padding = "3px 8px";
      btnExcluir.style.fontSize = "0.68rem";
      btnExcluir.style.color = "#dc2626";
      btnExcluir.style.borderColor = "#fca5a5";
      btnExcluir.innerText = "Excluir cadastro";
      btnExcluir.addEventListener("click", async function() {
        if (!confirm("ATENÇÃO: Deseja realmente excluir permanentemente o cadastro de " + p.nome + " (" + p.email + ")? Esta ação é irreversível.")) return;
        try {
          const r = await chamarApi("excluirCadastro", { email: p.email }, token);
          mostrarToast(r.mensagem || "Cadastro excluído!");
          carregarGestaoPessoas();
        } catch(err) {
          tratarErroGestao(err);
        }
      });
      actionsDiv.appendChild(btnExcluir);

      row.appendChild(actionsDiv);
      c.appendChild(row);
    });

  } catch (err) {
    tratarErroGestao(err);
  }
}

/**
 * SUB-ABA PESSOAS: Notificação a Membros com Aceite Pendente
 */
async function adminAvisarPendentes() {
  const token = obterTokenAdmin();
  if (!token) return tratarErroGestao(new Error("Não autorizado."));

  if (!confirm("Deseja disparar um e-mail formal a todos os membros com aceite pendente (janela de 30 dias)?")) return;

  const btn = document.getElementById("btn-avisar-pendentes");
  btn.disabled = true;
  btn.innerText = "Disparando...";

  try {
    const res = await chamarApi("avisarPendentes", {}, token);
    btn.disabled = false;
    btn.innerText = "✉️ Avisar pendentes";
    mostrarToast(res.mensagem || "Avisos disparados com sucesso!");
    carregarGestaoPessoas();
  } catch (err) {
    btn.disabled = false;
    btn.innerText = "✉️ Avisar pendentes";
    tratarErroGestao(err);
  }
}

/**
 * SUB-ABA COMUNICADOS: Disparo de Mensagem Doutrinária
 */
async function adminDispararEmail() {
  const token = obterTokenAdmin();
  if (!token) return tratarErroGestao(new Error("Não autorizado."));

  const assunto = document.getElementById("email-assunto").value.trim();
  const msg = document.getElementById("email-msg").value.trim();

  if (!assunto || !msg) {
    return mostrarToast("Preencha assunto e mensagem.");
  }

  if (!confirm("Deseja realmente disparar este comunicado para todos os membros com aceite em dia e autorização ativa?")) return;

  setBtnLoading("btn-disparar-email", true, "Enviando...", "");

  try {
    const res = await chamarApi("dispararEmail", { assunto, mensagem: msg }, token);
    setBtnLoading("btn-disparar-email", false, "", "Disparar Comunicado ✉️");

    mostrarToast(res.mensagem || "Comunicado enviado!");
    document.getElementById("email-assunto").value = "";
    document.getElementById("email-msg").value = "";
  } catch (err) {
    setBtnLoading("btn-disparar-email", false, "", "Disparar Comunicado ✉️");
    tratarErroGestao(err);
  }
}

/**
 * SUB-ABA CONFIG: Carregamento e Salvamento de Dados da Casa
 */
function carregarGestaoConfig() {
  const elPix = document.getElementById("pix-chave");
  const elEnd = document.getElementById("casa-endereco");
  const elHist = document.getElementById("casa-historico");

  if (elPix) document.getElementById("cfg-pix").value = elPix.innerText;
  if (elEnd) document.getElementById("cfg-end").value = elEnd.innerText;
  if (elHist) document.getElementById("cfg-hist").value = elHist.innerText;
}

async function adminSalvarConfig() {
  const token = obterTokenAdmin();
  if (!token) return tratarErroGestao(new Error("Não autorizado."));

  const pix = document.getElementById("cfg-pix").value.trim();
  const end = document.getElementById("cfg-end").value.trim();
  const hist = document.getElementById("cfg-hist").value.trim();

  const dados = {
    chavePix: pix,
    endereco: end,
    historico: hist
  };

  setBtnLoading("btn-salvar-config", true, "Salvando...", "");

  try {
    const res = await chamarApi("salvarConfig", dados, token);
    setBtnLoading("btn-salvar-config", false, "", "Salvar Configurações");
    mostrarToast(res.mensagem || "Configurações salvas com sucesso!");
    carregarTudo();
  } catch (err) {
    setBtnLoading("btn-salvar-config", false, "", "Salvar Configurações");
    tratarErroGestao(err);
  }
}
