// A tela usa as mesmas APIs que o Insomnia, enviando o JWT da sessao atual.
const tokenStorageKey = "lashSystema.accessToken";
const productsEndpoint = "/api/v1/products";

const tableBody = document.querySelector("#products-table-body");
const productForm = document.querySelector("#product-form");
const entryForm = document.querySelector("#entry-form");
const productSelect = document.querySelector("#entry-product");
const searchInput = document.querySelector("#product-search");
const statusFilter = document.querySelector("#product-status-filter");
const productFeedback = document.querySelector("#product-feedback");
// Área de mensagens da tabela para ações e carregamento de produtos.
const statusFeedback = document.querySelector("#status-feedback");
const entryFeedback = document.querySelector("#entry-feedback");
const productsListCount = document.querySelector("#products-list-count");
const productSubmit = document.querySelector("#product-submit");
const entrySubmit = document.querySelector("#entry-submit");
const unitSelect = document.querySelector("#product-unit");
const minimumInput = document.querySelector("#minimum-quantity");
const entryQuantityInput = document.querySelector("#entry-quantity");
const token = sessionStorage.getItem(tokenStorageKey);

// Cópia em memória dos produtos: a busca e o filtro são aplicados nesta lista.
// Após uma alteração, loadProducts() busca os dados novos no servidor.
let products = [];

if (!token) {
  window.location.replace("/login");
} else {
  loadProducts();
}

async function requestJson(url, options = {}) {
  // Centraliza as chamadas à API: adiciona o JWT, envia JSON e transforma erros HTTP em erros JS.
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

  if (response.status === 401) {
    sessionStorage.removeItem(tokenStorageKey);
    window.location.replace("/login");
    throw new Error("Sua sessão expirou. Entre novamente.");
  }

  if (!response.ok) {
    throw new Error(data.error || "Não foi possível concluir a solicitação.");
  }

  return data;
}

function showFeedback(element, message, isError = false) {
  // Mostra uma mensagem e deixa o CSS escolher a aparência de sucesso ou erro.
  element.textContent = message;
  element.dataset.state = isError ? "error" : "success";
  element.hidden = false;
}

function formatAmount(value) {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 })
    .format(Number(value) || 0);
}

function makeCell(text, className) {
  const cell = document.createElement("td");
  if (className) cell.className = className;
  cell.textContent = text;
  return cell;
}

function renderProducts() {
  // Aplica busca e filtro localmente sem consultar o servidor a cada mudança na tela.
  const query = searchInput.value.trim().toLocaleLowerCase("pt-BR");
  const visibleProducts = products.filter((product) =>
    `${product.name} ${product.category || ""}`.toLocaleLowerCase("pt-BR").includes(query) &&
    (statusFilter.value === "all" ||
      (statusFilter.value === "active" && product.is_active) ||
      (statusFilter.value === "inactive" && !product.is_active))
  );

  tableBody.replaceChildren();
  productsListCount.textContent = `Exibindo ${visibleProducts.length} de ${products.length} produtos`;

  if (visibleProducts.length === 0) {
    const row = document.createElement("tr");
    const cell = makeCell(products.length ? "Nenhum produto corresponde aos filtros." : "Você ainda não cadastrou produtos.");
    // A mensagem ocupa as seis colunas, inclusive a coluna de ações.
    cell.colSpan = 6;
    row.append(cell);
    tableBody.append(row);
  }

  for (const product of visibleProducts) {
    const row = document.createElement("tr");
    const nameCell = document.createElement("td");
    const nameWrap = document.createElement("div");
    nameWrap.className = "product-name-cell";
    const symbol = document.createElement("span");
    symbol.className = "product-symbol symbol-leopard";
    symbol.setAttribute("aria-hidden", "true");
    symbol.textContent = "✦";
    const textWrap = document.createElement("span");
    const name = document.createElement("strong");
    name.textContent = product.name;
    textWrap.append(name);
    nameWrap.append(symbol, textWrap);
    nameCell.append(nameWrap);

    const quantity = Number(product.quantity);
    const quantityCell = document.createElement("td");
    const quantityLabel = document.createElement("strong");
    quantityLabel.className = "quantity-value";
    quantityLabel.textContent = formatAmount(quantity);
    quantityCell.append(quantityLabel);
    const statusCell = document.createElement("td");
    const status = document.createElement("span");
    status.className = `stock-status ${product.is_active ? "status-ok" : "status-inactive"}`;
    const dot = document.createElement("i");
    status.append(dot, document.createTextNode(product.is_active ? " Ativo" : " Inativo"));
    statusCell.append(status);

    // Cada linha ganha uma célula de ação. O botão oferece a ação contrária ao estado atual.
    const actionCell = document.createElement("td");
    const actionButton = document.createElement("button");
    actionButton.type = "button";
    actionButton.className = "status-toggle-button";
    // data-* associa o botão ao ID e ao estado desejado sem mostrar esses dados na interface.
    // dataset guarda texto; o listener mais abaixo converte nextActive de volta para booleano.
    actionButton.dataset.productId = String(product.id);
    actionButton.dataset.nextActive = String(!product.is_active);
    actionButton.textContent = product.is_active ? "Desativar" : "Ativar";
    // Inclui o nome do produto no rótulo acessível do botão.
    actionButton.setAttribute(
      "aria-label",
      `${product.is_active ? "Desativar" : "Ativar"} ${product.name}`
    );
    actionCell.append(actionButton);

    row.append(
      nameCell,
      makeCell(product.category || "—"),
      makeCell(product.unit, "unit-label"),
      quantityCell,
      statusCell,
      actionCell
    );
    tableBody.append(row);
  }

  // O ID fica ligado ao option, enquanto a pessoa escolhe pelo nome do produto.
  const selectedId = productSelect.value;
  productSelect.replaceChildren(new Option("Escolha um produto", ""));
  for (const product of products.filter((item) => item.is_active)) {
    productSelect.add(new Option(`${product.name} — ${formatAmount(product.quantity)} ${product.unit}`, product.id));
  }
  if (products.some((product) => String(product.id) === selectedId)) {
    productSelect.value = selectedId;
  }
}

async function loadProducts() {
  try {
    // Atualiza a cópia local; renderProducts reaplica os filtros que continuam selecionados.
    const data = await requestJson(productsEndpoint, { method: "GET" });
    products = Array.isArray(data.products) ? data.products : [];
    renderProducts();
  } catch (error) {
    productsListCount.textContent = "Não foi possível carregar os produtos.";
    showFeedback(statusFeedback, error.message, true);
  }
}

productForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  productFeedback.hidden = true;
  productSubmit.disabled = true;

  const formData = new FormData(productForm);
  const minimum = Number(formData.get("minimum_quantity"));
  const body = {
    name: String(formData.get("name")).trim(),
    category: String(formData.get("category")).trim() || null,
    unit: formData.get("unit"),
    minimum_quantity: minimum,
    is_active: true,
  };

  try {
    await requestJson(productsEndpoint, { method: "POST", body: JSON.stringify(body) });
    productForm.reset();
    document.querySelector("#minimum-quantity").value = "0";
    updateQuantityStep(unitSelect.value, minimumInput);
    showFeedback(productFeedback, "Produto cadastrado com estoque zero.");
    await loadProducts();
  } catch (error) {
    showFeedback(productFeedback, error.message, true);
  } finally {
    productSubmit.disabled = false;
  }
});

entryForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  entryFeedback.hidden = true;
  entrySubmit.disabled = true;

  const productId = productSelect.value;
  const quantity = Number(document.querySelector("#entry-quantity").value);
  const notes = document.querySelector("#entry-notes").value.trim();

  try {
    await requestJson(`${productsEndpoint}/${encodeURIComponent(productId)}/movements`, {
      method: "POST",
      body: JSON.stringify({ quantity, notes: notes || null }),
    });
    entryForm.reset();
    showFeedback(entryFeedback, "Entrada registrada e saldo atualizado.");
    await loadProducts();
  } catch (error) {
    showFeedback(entryFeedback, error.message, true);
  } finally {
    entrySubmit.disabled = false;
  }
});

// ROTEIRO PARA VOCÊ IMPLEMENTAR A SAÍDA DE ESTOQUE NESTE ARQUIVO.
// A estrutura HTML já está em src/view/products.html; esta lógica ainda não foi escrita.

// ETAPA 1 — Selecionar os elementos do formulário de saída.
// 1.1 Crie referências para #departure-form, #departure-product,
//     #departure-quantity, #departure-notes, #departure-feedback e #departure-submit.
// 1.2 Mantenha nomes de variáveis diferentes das referências do formulário de entrada.

// ETAPA 2 — Preencher o seletor com produtos ativos.
// 2.1 Dentro de renderProducts(), guarde o ID atualmente selecionado na saída.
// 2.2 Limpe as opções antigas e recrie a opção inicial "Escolha um produto ativo".
// 2.3 Adicione somente produtos com is_active === true.
// 2.4 Mostre nome, saldo e unidade em cada opção para ajudar a escolher o item.
// 2.5 Restaure a seleção anterior se aquele produto ainda estiver disponível.

// ETAPA 3 — Preparar o envio do formulário.
// 3.1 Adicione um listener de submit em departureForm e chame preventDefault().
// 3.2 Esconda a mensagem anterior e desative departureSubmit para evitar envio duplo.
// 3.3 Leia o productId do seletor, converta a quantidade para Number e limpe notes.
// 3.4 Converta observação vazia para null, como o formulário de entrada já faz.

// ETAPA 4 — Chamar a API de saída.
// 4.1 Use requestJson() para reaproveitar o Bearer token e o tratamento de erros.
// 4.2 Monte a URL /api/v1/products/{productId}/departures, codificando productId.
// 4.3 Envie method: "POST" e JSON.stringify({ quantity, notes }).

// ETAPA 5 — Tratar sucesso e falha.
// 5.1 No sucesso, limpe o formulário, mostre confirmação e chame loadProducts().
// 5.2 No catch, mostre error.message em departureFeedback; isso inclui o 409 de saldo insuficiente.
// 5.3 No finally, reative departureSubmit mesmo quando a API retornar erro.

// ETAPA 6 — Ajustar a quantidade conforme a unidade selecionada.
// 6.1 Adicione um listener de change em departureProductSelect.
// 6.2 Localize o produto selecionado dentro da lista products.
// 6.3 Reutilize updateQuantityStep(product.unit, departureQuantityInput),
//     permitindo frações para ml/g e inteiros para as demais unidades.

searchInput.addEventListener("input", renderProducts);
statusFilter.addEventListener("change", renderProducts);

// Listener delegado: renderProducts recria os botões, mas o tbody permanece na página.
tableBody.addEventListener("click", async (event) => {
  const button = event.target.closest(".status-toggle-button");

  // Cliques fora de um botão de estado não fazem nada.
  if (!button) return;

  const productId = button.dataset.productId;
  // Converte o texto "true" ou "false" guardado em data-next-active para booleano.
  const nextActive = button.dataset.nextActive === "true";
  // Evita envios repetidos enquanto o servidor processa o PATCH.
  button.disabled = true;
  statusFeedback.hidden = true;

  try {
    // encodeURIComponent protege o ID no caminho; requestJson acrescenta o Bearer token.
    await requestJson(
      `${productsEndpoint}/${encodeURIComponent(productId)}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ is_active: nextActive }),
      }
    );

    showFeedback(
      statusFeedback,
      nextActive ? "Produto ativado." : "Produto desativado."
    );

    // Busca a lista atualizada para redesenhar o estado, o botão e os filtros.
    await loadProducts();
  } catch (error) {
    // A API pode, por exemplo, responder 409 se o nome já estiver em uso.
    showFeedback(statusFeedback, error.message, true);
  } finally {
    // Após a atualização, o botão antigo sai do DOM; só reabilite se ainda existir.
    if (button.isConnected) button.disabled = false;
  }
});

document.querySelector("#show-product-form").addEventListener("click", () => {
  document.querySelector("#new-product").scrollIntoView({ behavior: "smooth", block: "center" });
  document.querySelector("#product-name").focus({ preventScroll: true });
});

function updateQuantityStep(unit, input) {
  const allowsFractions = ["ml", "g"].includes(unit);
  input.step = allowsFractions ? "0.001" : "1";
  input.min = allowsFractions ? "0.001" : "1";
}

unitSelect.addEventListener("change", () => updateQuantityStep(unitSelect.value, minimumInput));
productSelect.addEventListener("change", () => {
  const selectedProduct = products.find((product) => String(product.id) === productSelect.value);
  if (selectedProduct) updateQuantityStep(selectedProduct.unit, entryQuantityInput);
});
