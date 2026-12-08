# Tarefa atual

## Implementar a saída de estoque no service

**Objetivo:** permitir baixar uma quantidade do estoque com segurança, gravando o saldo atualizado e o histórico da movimentação na mesma transação.

**Comece em:** `src/services/products.service.js`, no TODO marcado próximo de `updateProductStatus`.

**Nesta tarefa, implemente somente a função do service.** Controller, rota e interface ficam para tarefas posteriores.

**Regras que a função deverá respeitar:**

1. Receber o usuário autenticado, o ID do produto, a quantidade e as observações.
2. Validar que a quantidade é positiva e respeita as casas decimais permitidas pela unidade.
3. Buscar e bloquear o produto do usuário com `FOR UPDATE`, para evitar duas baixas simultâneas usarem o mesmo saldo.
4. Recusar a operação se o produto não existir, estiver inativo ou não tiver saldo suficiente.
5. Subtrair a quantidade do saldo e inserir uma movimentação com `type = 'saida'`.
6. Fazer o `UPDATE` e o `INSERT` na mesma transação: se qualquer etapa falhar, executar `ROLLBACK`.

**Critério de conclusão:** revisaremos o service e depois testaremos saldo suficiente, saldo insuficiente, produto inexistente/inativo e registro do histórico.
