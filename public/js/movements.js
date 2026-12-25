// A pagina usa as rotas autenticadas de produtos, saidas e historico.
const tokenStorageKey = "lashSystema.accessToken";
const productsEndpoint = "/api/v1/products";
const token = sessionStorage.getItem(tokenStorageKey);

// ETAPA 1 — Guardar referencias dos elementos que a pagina atualiza.
const departureForm = document.querySelector("#departure-form");
const departureProductSelect = document.querySelector("#departure-product");
const departureQuantityInput = document.querySelector("#departure-quantity");
const departureNotesInput = document.querySelector("#departure-notes");
const departureFeedback = document.querySelector("#departure-feedback");
const departureSubmit = document.querySelector("#departure-submit");
const entryForm = document.querySelector("#entry-form");
const entryProductSelect = document.querySelector("#entry-product");
const entryQuantityInput = document.querySelector("#entry-quantity");
const entryNotesInput = document.querySelector("#entry-notes");
const entryFeedback = document.querySelector("#entry-feedback");
const entrySubmit = document.querySelector("#entry-submit");
const historyProductSelect = document.querySelector("#history-product");
const historyTypeSelect = document.querySelector("#history-type");
const historyRefreshButton = document.querySelector("#history-refresh");
const historyFeedback = document.querySelector("#history-feedback");
const movementHistoryPanel = document.querySelector(".movement-history-panel");
const movementTableBody = document.querySelector("#movement-table-body");
const movementListCount = document.querySelector("#movement-list-count");

// ETAPA 2 — Manter os dados carregados para preencher seletores e desenhar a tabela.
let products = [];
let movements = [];

// Sem token nao ha como chamar rotas privadas; volta para o login.
if (!token) {
  window.location.replace("/login");
} else {
  loadProducts();
}

// ETAPA 3 — Centralizar as requisicoes e anexar o token da sessao.
async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
    cache: "no-store",
  });

  const data = await response.json().catch(() => ({}));

  // Um token expirado encerra a sessao local e manda a pessoa entrar novamente.
  if (response.status === 401) {
    sessionStorage.removeItem(tokenStorageKey);
    window.location.replace("/login");
    throw new Error("Sua sessao expirou. Entre novamente.");
  }

  if (!response.ok) {
    throw new Error(data.error || "Nao foi possivel concluir a solicitacao.");
  }

  return data;
}

// ETAPA 4 — Mostrar feedback acessivel de sucesso ou erro.
function showFeedback(element, message, isError = false) {
  element.textContent = message;
  element.dataset.state = isError ? "error" : "success";
  element.hidden = false;
}

function formatAmount(value) {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 })
    .format(Number(value) || 0);
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Data indisponivel";

  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

// ETAPA 5 — Buscar produtos e montar os dois seletores.
async function loadProducts() {
  try {
    const data = await requestJson(productsEndpoint, { method: "GET" });
    products = Array.isArray(data.products) ? data.products : [];
    renderProductOptions();
  } catch (error) {
    showFeedback(departureFeedback, error.message, true);
    movementListCount.textContent = "Nao foi possivel carregar os produtos.";
  }
}

function renderProductOptions() {
  // Guardar selecoes evita perder o produto escolhido depois de atualizar o saldo.
  const previousDepartureId = departureProductSelect.value;
  const previousEntryId = entryProductSelect.value;
  const previousHistoryId = historyProductSelect.value;

  departureProductSelect.replaceChildren(new Option("Escolha um produto ativo", ""));
  entryProductSelect.replaceChildren(new Option("Escolha um produto ativo", ""));
  historyProductSelect.replaceChildren(new Option("Escolha um produto", ""));

  // Entradas e saidas so podem ser registradas para produtos ativos.
  for (const product of products.filter((item) => item.is_active)) {
    const label = `${product.name} — ${formatAmount(product.quantity)} ${product.unit}`;
    departureProductSelect.add(new Option(label, product.id));
    entryProductSelect.add(new Option(label, product.id));
  }

  // O historico tambem pode ser consultado para produto inativo.
  for (const product of products) {
    const state = product.is_active ? "Ativo" : "Inativo";
    historyProductSelect.add(
      new Option(`${product.name} — ${product.unit} (${state})`, product.id)
    );
  }

  if (products.some((item) => String(item.id) === previousDepartureId && item.is_active)) {
    departureProductSelect.value = previousDepartureId;
    updateQuantityStep();
  }

  if (products.some((item) => String(item.id) === previousEntryId && item.is_active)) {
    entryProductSelect.value = previousEntryId;
    updateEntryQuantityStep();
  }

  if (products.some((item) => String(item.id) === previousHistoryId)) {
    historyProductSelect.value = previousHistoryId;
  }

  if (products.length === 0) {
    movementListCount.textContent = "Cadastre um produto antes de registrar movimentacoes.";
  }
}

// ETAPA 6 — Escolher a precisao permitida a partir da unidade do produto.
function updateQuantityStep() {
  const product = products.find(
    (item) => String(item.id) === departureProductSelect.value
  );
  if (!product) return;

  const allowsFractions = ["ml", "g"].includes(product.unit);
  departureQuantityInput.step = allowsFractions ? "0.001" : "1";
  departureQuantityInput.min = allowsFractions ? "0.001" : "1";
}

function updateEntryQuantityStep() {
  const product = products.find(
    (item) => String(item.id) === entryProductSelect.value
  );
  if (!product) return;

  const allowsFractions = ["ml", "g"].includes(product.unit);
  entryQuantityInput.step = allowsFractions ? "0.001" : "1";
  entryQuantityInput.min = allowsFractions ? "0.001" : "1";
}

// ETAPA 7 — Consultar o historico do produto selecionado.
async function loadMovements() {
  const productId = historyProductSelect.value;
  historyFeedback.hidden = true;

  if (!productId) {
    movements = [];
    renderMovements();
    movementListCount.textContent = "Selecione um produto para ver o historico.";
    return;
  }

  historyRefreshButton.disabled = true;
  movementListCount.textContent = "Carregando movimentacoes...";

  try {
    const data = await requestJson(
      `${productsEndpoint}/${encodeURIComponent(productId)}/movements`,
      { method: "GET" }
    );
    movements = Array.isArray(data.movements) ? data.movements : [];
    renderMovements();
  } catch (error) {
    movements = [];
    renderMovements();
    showFeedback(historyFeedback, error.message, true);
    movementListCount.textContent = "Falha ao carregar o historico.";
  } finally {
    historyRefreshButton.disabled = false;
  }
}

// ETAPA 8 — Desenhar linhas com textContent para tratar os dados como texto simples.
function renderMovements() {
  const selectedType = historyTypeSelect.value;
  const visibleMovements = movements.filter(
    (movement) => selectedType === "all" || movement.type === selectedType
  );

  movementTableBody.replaceChildren();

  if (visibleMovements.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 4;
    cell.textContent = movements.length
      ? "Nao ha movimentacoes desse tipo."
      : "Este produto ainda nao tem movimentacoes.";
    row.append(cell);
    movementTableBody.append(row);
    movementListCount.textContent = "Exibindo 0 movimentacoes.";
    return;
  }

  for (const [index, movement] of visibleMovements.entries()) {
    const row = document.createElement("tr");
    row.className = "movement-row-enter";
    row.style.setProperty("--row-index", String(Math.min(index, 8)));
    const typeCell = document.createElement("td");
    const typeBadge = document.createElement("span");
    const isEntry = movement.type === "entrada";

    typeBadge.className = `movement-type ${isEntry ? "movement-entry" : "movement-exit"}`;
    typeBadge.textContent = isEntry ? "Entrada" : "Saida";
    typeCell.append(typeBadge);

    const notesCell = document.createElement("td");
    notesCell.textContent = movement.notes || "—";

    row.append(
      makeCell(formatDate(movement.created_at)),
      typeCell,
      makeCell(formatAmount(movement.quantity)),
      notesCell
    );
    movementTableBody.append(row);
  }

  movementListCount.textContent = `Exibindo ${visibleMovements.length} movimentacoes.`;
}

function makeCell(text) {
  const cell = document.createElement("td");
  cell.textContent = text;
  return cell;
}

// ETAPA 9 — Enviar a saida para a API e atualizar o saldo e o historico visivel.
departureForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  departureFeedback.hidden = true;

  const productId = departureProductSelect.value;
  const quantity = Number(departureQuantityInput.value);
  const notes = departureNotesInput.value.trim() || null;
  departureSubmit.disabled = true;

  try {
    const data = await requestJson(
      `${productsEndpoint}/${encodeURIComponent(productId)}/departures`,
      {
        method: "POST",
        body: JSON.stringify({ quantity, notes }),
      }
    );

    const newBalance = data.departure?.product?.quantity;
    const balanceMessage = newBalance === undefined
      ? "Saida registrada e saldo atualizado."
      : `Saida registrada. Novo saldo: ${formatAmount(newBalance)}.`;

    departureForm.reset();
    showFeedback(departureFeedback, balanceMessage);

    // Manter o mesmo produto selecionado facilita registrar/verificar a proxima movimentacao.
    departureProductSelect.value = productId;
    historyProductSelect.value = productId;
    await loadProducts();
    historyProductSelect.value = productId;
    await loadMovements();
  } catch (error) {
    showFeedback(departureFeedback, error.message, true);
  } finally {
    departureSubmit.disabled = false;
  }
});

// ETAPA 10 — Registrar uma entrada usando a mesma rota ja usada pela tela anterior.
entryForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  entryFeedback.hidden = true;

  const productId = entryProductSelect.value;
  const quantity = Number(entryQuantityInput.value);
  const notes = entryNotesInput.value.trim() || null;
  entrySubmit.disabled = true;

  try {
    const data = await requestJson(
      `${productsEndpoint}/${encodeURIComponent(productId)}/movements`,
      {
        method: "POST",
        body: JSON.stringify({ quantity, notes }),
      }
    );

    const newBalance = data.entry?.product?.quantity;
    const balanceMessage = newBalance === undefined
      ? "Entrada registrada e saldo atualizado."
      : `Entrada registrada. Novo saldo: ${formatAmount(newBalance)}.`;

    entryForm.reset();
    showFeedback(entryFeedback, balanceMessage);
    entryProductSelect.value = productId;
    historyProductSelect.value = productId;
    await loadProducts();
    historyProductSelect.value = productId;
    await loadMovements();
  } catch (error) {
    showFeedback(entryFeedback, error.message, true);
  } finally {
    entrySubmit.disabled = false;
  }
});

// ETAPA 11 — Conectar seletores e botoes da tela.
departureProductSelect.addEventListener("change", updateQuantityStep);
entryProductSelect.addEventListener("change", updateEntryQuantityStep);
historyProductSelect.addEventListener("change", () => {
  // Remove e reaplica a classe para a transicao acontecer em toda troca de produto.
  movementHistoryPanel.classList.remove("history-product-switch");
  void movementHistoryPanel.offsetWidth;
  movementHistoryPanel.classList.add("history-product-switch");
  loadMovements();
});
historyTypeSelect.addEventListener("change", renderMovements);
historyRefreshButton.addEventListener("click", loadMovements);
