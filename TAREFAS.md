# Tarefa atual

## Finalizar a saída de estoque no service

**Arquivo:** `src/services/products.service.js`  
**Função em andamento:** `recordDeparture`  
**Escopo:** concluir somente o service. Controller, rota, interface e testes ficam para depois.

### Já realizado

- Validação de quantidade positiva e validação de `notes`.
- Reserva de conexão, `BEGIN`, `ROLLBACK` e liberação no `finally`.
- Busca do produto do usuário, ativo, com `FOR UPDATE`.
- Erro para produto não encontrado e validação de inteiro para unidades contáveis.
- Comparação correta entre o saldo do banco (`Number(product.quantity)`) e a saída solicitada (`quantity`).
- `UPDATE` subtrai a quantidade e usa a coluna correta `updated_at`.

### Próximos passos

1. Corrigir o código de erro `INSULFICIENT_STOCK` para `INSUFFICIENT_STOCK` e ajustar a mensagem escrita incorretamente.
2. Trocar os códigos `INVALID_ENTRY_QUANTITY` e `INVALID_ENTRY_NOTES` por códigos coerentes com saída, como `INVALID_EXIT_QUANTITY` e `INVALID_EXIT_NOTES`.
3. Depois do `UPDATE`, inserir a movimentação em `stock_movements` com `type = 'saida'`, incluindo `user_id`, `product_id`, `quantity` e `notes`.
4. Fazer `COMMIT` somente depois de `UPDATE` e `INSERT` concluírem. Se o `INSERT` falhar, o `ROLLBACK` precisa desfazer também a alteração do saldo.
5. Retornar os dados corretos: `product` deve ser `updatedProductResult.rows[0]`; `movement` deve ser a linha retornada pelo `INSERT`. Remover o nome provisório `sla`.
6. Opcional como proteção adicional: incluir `AND quantity >= $1` no `UPDATE`, além da checagem em JavaScript.
7. Quando concluir, remover o TODO e o comentário provisório `ME AJUDA...`.

### Conferência depois de concluir o service

- Saída válida: saldo diminui e histórico registra `saida`.
- Saída maior que o saldo: erro e nenhuma alteração persistida.
- Produto inexistente, de outro usuário ou inativo: erro sem alteração.
- Unidade contável com quantidade fracionada: erro sem alteração.
- Falha ao gravar histórico: `ROLLBACK` desfaz a alteração do saldo e a conexão é liberada.
