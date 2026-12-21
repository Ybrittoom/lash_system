# Tarefa atual

## Implementar o JavaScript do formulário de saída

**Arquivo:** `public/js/products.js`  
**Ponto de início:** roteiro comentado `ETAPA 1 — Selecionar os elementos do formulário de saída`.

O formulário e os estilos já existem. Implemente uma etapa por vez, seguindo os comentários no arquivo:

1. Capturar os elementos HTML do formulário de saída.
2. Popular o seletor somente com produtos ativos e preservar a seleção durante atualizações.
3. Ler os campos e enviar o formulário.
4. Chamar `POST /api/v1/products/{productId}/departures` usando `requestJson()`.
5. Mostrar sucesso/erro, atualizar a lista e reativar o botão.
6. Ajustar `min` e `step` de acordo com a unidade.

Os testes da API já foram concluídos. Não altere o fluxo do formulário de entrada enquanto implementa esta tarefa.
