# Tarefa atual

## Finalizar a saída de estoque no service

**Arquivo:** `src/services/products.service.js`  
**Função em andamento:** `recordDeparture`  
**Escopo:** concluir somente o service. Controller, rota, interface e testes ficam para depois.

### Já realizado

- Validação inicial para quantidade positiva.
- Validação de `notes` como texto ou `null`.
- Reserva de conexão e início da transação.
- Busca do produto pelo ID e usuário, somente se estiver ativo, com `FOR UPDATE`.
- Retorno de erro quando o produto não é encontrado.
- Validação de quantidade inteira para unidades diferentes de `ml` e `g`.

### Próximos passos

1. **Comparar saldo disponível e quantidade pedida.** O parâmetro `quantity` da função já é a quantidade informada pelo usuário. `product.quantity` é o saldo atual retornado pelo banco. Como `NUMERIC` costuma chegar do PostgreSQL como texto, converta o saldo para número antes da comparação. Se o saldo for menor que `quantity`, lance um erro com código próprio, como `INSUFFICIENT_STOCK`.
2. **Corrigir a atualização do produto.** O nome da coluna é `updated_at`, não `update_at`. Subtraia `quantity` do saldo. Para segurança extra, a condição do `UPDATE` também pode exigir `quantity >= $1`.
3. **Registrar o histórico da saída.** Insira em `stock_movements` com `type = 'saida'`, usando o usuário, produto, quantidade e observações.
4. **Concluir a transação.** Faça `COMMIT` somente depois do `UPDATE` e do `INSERT`, e retorne o produto atualizado junto com a movimentação.
5. **Tratar erros e liberar a conexão.** O `catch` não pode ficar vazio: copie o padrão de `registerEntry`, faça `ROLLBACK` e relance o erro. Use `finally` para sempre liberar a conexão com `client.release(releaseError)`.
6. **Ajustar os códigos de validação.** Os códigos atuais dizem `INVALID_ENTRY_*`, mas esta função trata saída. Use códigos próprios para saída ou movimentação e mantenha os nomes consistentes.
7. Quando completar a função, remova o TODO e o comentário provisório `ME AJUDA...`.

### Conferência depois de concluir o service

- Saída válida com saldo suficiente: saldo diminui e histórico registra `saida`.
- Quantidade maior que o saldo: erro e saldo/histórico permanecem sem alteração.
- Produto inexistente, de outro usuário ou inativo: erro sem alteração.
- Unidade contável com quantidade fracionada: erro sem alteração.
- Qualquer falha durante a transação: `ROLLBACK` e conexão liberada.
