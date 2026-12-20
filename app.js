const BASE_URL =
  window.location.port === "5500" && window.location.hostname === "127.0.0.1"
    ? "http://127.0.0.1:8000"
    : "";
const AVALIAR_URL = `${BASE_URL}/api/avaliar`;
const LISTAR_URL = `${BASE_URL}/api/avaliacoes`;

const cardFormularioEl = document.getElementById("card-formulario");
const tituloFormularioEl = document.getElementById("titulo-formulario");
const subtituloFormularioEl = document.getElementById("subtitulo-formulario");
const badgeEdicaoEl = document.getElementById("badge-edicao");
const idEmEdicaoEl = document.getElementById("id-em-edicao");

const form = document.getElementById("form-avaliacao");
const resultadoEl = document.getElementById("resultado");
const btnFinalizar = document.getElementById("btn-finalizar");
const textoBtnFinalizar = document.getElementById("texto-btn-finalizar");
const btnCancelarEdicao = document.getElementById("btn-cancelar-edicao");

const btnAtualizar = document.getElementById("btn-atualizar");
const filtroNomeInput = document.getElementById("filtro-nome");
const filtroDiagnosticoSelect = document.getElementById("filtro-diagnostico");
const btnLimparFiltro = document.getElementById("btn-limpar-filtro");
const statusHistoricoEl = document.getElementById("status-historico");
const tabelaEl = document.getElementById("tabela-avaliacoes");
const corpoTabelaEl = document.getElementById("corpo-tabela-avaliacoes");

const paginacaoEl = document.getElementById("paginacao");
const btnPaginaAnterior = document.getElementById("btn-pagina-anterior");
const btnProximaPagina = document.getElementById("btn-proxima-pagina");
const infoPaginaEl = document.getElementById("info-pagina");

const ITENS_POR_PAGINA = 10;
let paginaAtual = 1;
let debounceTimer = null;
let avaliacoesCache = [];
let idRegistroEmEdicao = null;

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const nome = document.getElementById("nome").value.trim();
  const radiusMean = parseFloat(document.getElementById("radius_mean").value);
  const concavePointsMean = parseFloat(
    document.getElementById("concave_points_mean").value
  );
  const perimeterMean = parseFloat(
    document.getElementById("perimeter_mean").value
  );
  const areaMean = parseFloat(document.getElementById("area_mean").value);
  const textureWorst = parseFloat(
    document.getElementById("texture_worst").value
  );
  const concavePointsWorst = parseFloat(
    document.getElementById("concave_points_worst").value
  );

  const camposNumericos = [
    radiusMean,
    concavePointsMean,
    perimeterMean,
    areaMean,
    textureWorst,
    concavePointsWorst,
  ];

  if (!nome || camposNumericos.some((valor) => Number.isNaN(valor))) {
    mostrarResultado("Preencha todos os campos corretamente.", "erro");
    return;
  }

  const editando = idRegistroEmEdicao !== null;
  const url = editando ? `${LISTAR_URL}/${idRegistroEmEdicao}` : AVALIAR_URL;
  const metodo = editando ? "PUT" : "POST";

  btnFinalizar.disabled = true;
  textoBtnFinalizar.textContent = editando
    ? "Salvando alterações..."
    : "Avaliando...";

  try {
    const response = await fetch(url, {
      method: metodo,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nome: nome,
        radius_mean: radiusMean,
        concave_points_mean: concavePointsMean,
        perimeter_mean: perimeterMean,
        area_mean: areaMean,
        texture_worst: textureWorst,
        concave_points_worst: concavePointsWorst,
      }),
    });

    if (!response.ok) {
      const erroData = await response.json().catch(() => ({}));
      throw new Error(erroData.detail || `Erro na API: ${response.status}`);
    }

    const data = await response.json();
    const classeEstilo = data.target === 1 ? "maligno" : "benigno";
    mostrarResultado(data.mensagem, classeEstilo);

    if (!editando) {
      paginaAtual = 1;
    }

    sairModoEdicao(false);
    await carregarAvaliacoes();
  } catch (error) {
    mostrarResultado(
      `Não foi possível concluir a operação: ${error.message}`,
      "erro"
    );
  } finally {
    btnFinalizar.disabled = false;
    textoBtnFinalizar.textContent =
      idRegistroEmEdicao !== null ? "Salvar alterações" : "Finalizar avaliação";
  }
});

btnCancelarEdicao.addEventListener("click", () => {
  sairModoEdicao(true);
});

btnAtualizar.addEventListener("click", () => {
  carregarAvaliacoes();
});

filtroNomeInput.addEventListener("input", () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    paginaAtual = 1;
    carregarAvaliacoes();
  }, 300);
});

filtroDiagnosticoSelect.addEventListener("change", () => {
  paginaAtual = 1;
  carregarAvaliacoes();
});

btnLimparFiltro.addEventListener("click", () => {
  filtroNomeInput.value = "";
  filtroDiagnosticoSelect.value = "Todos";
  paginaAtual = 1;
  carregarAvaliacoes();
  filtroNomeInput.focus();
});

btnPaginaAnterior.addEventListener("click", () => {
  if (paginaAtual > 1) {
    paginaAtual -= 1;
    carregarAvaliacoes();
  }
});

btnProximaPagina.addEventListener("click", () => {
  paginaAtual += 1;
  carregarAvaliacoes();
});

function temFiltroAtivo() {
  return (
    Boolean(filtroNomeInput.value.trim()) ||
    filtroDiagnosticoSelect.value !== "Todos"
  );
}

function iniciarEdicao(item) {
  idRegistroEmEdicao = item.id;

  document.getElementById("nome").value = item.nome;
  document.getElementById("radius_mean").value = item.radius_mean;
  document.getElementById("concave_points_mean").value =
    item.concave_points_mean;
  document.getElementById("perimeter_mean").value = item.perimeter_mean;
  document.getElementById("area_mean").value = item.area_mean;
  document.getElementById("texture_worst").value = item.texture_worst;
  document.getElementById("concave_points_worst").value =
    item.concave_points_worst;

  cardFormularioEl.classList.add("modo-edicao");
  tituloFormularioEl.textContent = "Editar Avaliação Salva";
  subtituloFormularioEl.textContent =
    "Altere os dados desejados e clique em Salvar alterações para recalcular o diagnóstico.";
  idEmEdicaoEl.textContent = String(item.id);
  badgeEdicaoEl.classList.remove("hidden");

  btnFinalizar.classList.add("salvando-edicao");
  textoBtnFinalizar.textContent = "Salvar alterações";
  btnCancelarEdicao.classList.remove("hidden");

  renderizarTabela(avaliacoesCache, temFiltroAtivo());
  cardFormularioEl.scrollIntoView({ behavior: "smooth", block: "start" });
  document.getElementById("nome").focus();
}

function sairModoEdicao(rerenderizar = true) {
  idRegistroEmEdicao = null;
  form.reset();

  cardFormularioEl.classList.remove("modo-edicao");
  tituloFormularioEl.textContent = "Nova Avaliação";
  subtituloFormularioEl.textContent =
    "Preencha todos os campos abaixo para executar a classificação.";
  badgeEdicaoEl.classList.add("hidden");
  idEmEdicaoEl.textContent = "";

  btnFinalizar.classList.remove("salvando-edicao");
  textoBtnFinalizar.textContent = "Finalizar avaliação";
  btnCancelarEdicao.classList.add("hidden");

  if (rerenderizar) {
    renderizarTabela(avaliacoesCache, temFiltroAtivo());
  }
}

function obterDiagnosticoItem(item) {
  if (item.diagnostico === "Maligno" || item.diagnostico === "Benigno") {
    return item.diagnostico;
  }
  return item.target_predito === 1 ? "Maligno" : "Benigno";
}

async function carregarAvaliacoes(tentativa = 1) {
  const maxTentativas = 3;
  statusHistoricoEl.textContent = "Carregando avaliações...";
  statusHistoricoEl.classList.remove("hidden");

  const termo = filtroNomeInput.value.trim();
  const diagnostico = filtroDiagnosticoSelect.value;
  const filtroAtivo = temFiltroAtivo();

  const params = new URLSearchParams({
    limit: String(ITENS_POR_PAGINA),
    offset: String((paginaAtual - 1) * ITENS_POR_PAGINA),
  });
  if (termo) params.set("nome", termo);
  if (diagnostico !== "Todos") params.set("diagnostico", diagnostico);

  try {
    const response = await fetch(`${LISTAR_URL}?${params.toString()}`, {
      cache: "no-store",
    });

    if ([502, 503, 504].includes(response.status) && tentativa < maxTentativas) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      return carregarAvaliacoes(tentativa + 1);
    }

    if (response.status === 404 || [502, 503, 504].includes(response.status)) {
      avaliacoesCache = [];
      renderizarTabela([], filtroAtivo);
      atualizarPaginacao(0);
      return;
    }

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const textoResposta = await response.text();
    const registros = textoResposta ? JSON.parse(textoResposta) : [];
    avaliacoesCache = Array.isArray(registros) ? registros : [];

    if (avaliacoesCache.length === 0 && paginaAtual > 1) {
      paginaAtual -= 1;
      return carregarAvaliacoes();
    }

    renderizarTabela(avaliacoesCache, filtroAtivo);
    atualizarPaginacao(avaliacoesCache.length);
  } catch (error) {
    if (tentativa < maxTentativas) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      return carregarAvaliacoes(tentativa + 1);
    }

    avaliacoesCache = [];
    renderizarTabela([], filtroAtivo);
    atualizarPaginacao(0);
  }
}

function atualizarPaginacao(qtdRegistros) {
  const mostrar = paginaAtual > 1 || qtdRegistros === ITENS_POR_PAGINA;
  paginacaoEl.classList.toggle("hidden", !mostrar);
  infoPaginaEl.textContent = `Página ${paginaAtual}`;
  btnPaginaAnterior.disabled = paginaAtual <= 1;
  btnProximaPagina.disabled = qtdRegistros < ITENS_POR_PAGINA;
}

async function excluirAvaliacao(id, nome, botaoEl) {
  const confirmou = window.confirm(
    `Deseja realmente excluir a avaliação #${id} de "${nome}"?`
  );
  if (!confirmou) return;

  botaoEl.disabled = true;
  botaoEl.textContent = "Excluindo...";

  try {
    const response = await fetch(`${LISTAR_URL}/${id}`, {
      method: "DELETE",
    });

    if (!response.ok) {
      const erroData = await response.json().catch(() => ({}));
      throw new Error(erroData.detail || `Erro ao excluir (${response.status})`);
    }

    if (idRegistroEmEdicao === id) {
      sairModoEdicao(false);
    }

    await carregarAvaliacoes();
  } catch (error) {
    alert(`Não foi possível excluir a avaliação: ${error.message}`);
    botaoEl.disabled = false;
    botaoEl.textContent = "Excluir";
  }
}

function renderizarTabela(registros, filtroAtivo = false) {
  corpoTabelaEl.innerHTML = "";

  if (!Array.isArray(registros) || registros.length === 0) {
    tabelaEl.classList.add("hidden");
    statusHistoricoEl.classList.remove("hidden");
    statusHistoricoEl.textContent = filtroAtivo
      ? "Nenhuma avaliação encontrada para os filtros selecionados."
      : "Não foi encontrado nenhum registro na base de dados.";
    return;
  }

  statusHistoricoEl.classList.add("hidden");
  tabelaEl.classList.remove("hidden");

  registros.forEach((item) => {
    const tr = document.createElement("tr");
    if (item.id === idRegistroEmEdicao) {
      tr.classList.add("linha-em-edicao");
    }

    const diagnostico = obterDiagnosticoItem(item);
    const isMaligno = diagnostico === "Maligno";

    tr.appendChild(criarCelula(String(item.id)));
    tr.appendChild(criarCelula(item.nome));
    tr.appendChild(criarCelula(Number(item.radius_mean).toFixed(4)));
    tr.appendChild(criarCelula(Number(item.concave_points_mean).toFixed(4)));
    tr.appendChild(criarCelula(Number(item.perimeter_mean).toFixed(2)));
    tr.appendChild(criarCelula(Number(item.area_mean).toFixed(2)));
    tr.appendChild(criarCelula(Number(item.texture_worst).toFixed(2)));
    tr.appendChild(criarCelula(Number(item.concave_points_worst).toFixed(4)));
    tr.appendChild(criarCelula(String(item.target_predito)));

    const tdDiag = document.createElement("td");
    const badge = document.createElement("span");
    badge.className = `badge ${isMaligno ? "maligno" : "benigno"}`;
    badge.textContent = diagnostico;
    tdDiag.appendChild(badge);
    tr.appendChild(tdDiag);

    tr.appendChild(criarCelula(formatarData(item.criado_em)));

    const tdAcoes = document.createElement("td");
    const acoesDiv = document.createElement("div");
    acoesDiv.className = "acoes-cell";

    const btnEditar = document.createElement("button");
    btnEditar.type = "button";
    btnEditar.className = "btn btn-editar";
    btnEditar.textContent = "Editar";
    btnEditar.addEventListener("click", () => iniciarEdicao(item));

    const btnExcluir = document.createElement("button");
    btnExcluir.type = "button";
    btnExcluir.className = "btn btn-excluir";
    btnExcluir.textContent = "Excluir";
    btnExcluir.addEventListener("click", () =>
      excluirAvaliacao(item.id, item.nome, btnExcluir)
    );

    acoesDiv.appendChild(btnEditar);
    acoesDiv.appendChild(btnExcluir);
    tdAcoes.appendChild(acoesDiv);
    tr.appendChild(tdAcoes);

    corpoTabelaEl.appendChild(tr);
  });
}

function criarCelula(texto) {
  const td = document.createElement("td");
  td.textContent = texto;
  return td;
}

function formatarData(isoString) {
  if (!isoString) return "-";
  const data = new Date(isoString);
  if (Number.isNaN(data.getTime())) return isoString;
  return data.toLocaleString("pt-BR");
}

function mostrarResultado(texto, tipo) {
  resultadoEl.textContent = texto;
  resultadoEl.className = `resultado ${tipo}`;
}

carregarAvaliacoes();