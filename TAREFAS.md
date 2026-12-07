# Tarefa atual

## Tornar o nome único entre produtos ativos e inativos

**Estado:** a duplicata de teste foi removida, a auditoria retornou zero duplicatas e o cadastro preservado foi reativado com saldo e histórico mantidos.

**Onde começar:** `database/schema_inicial.sql`, no `TODO` acima de `products_user_name_unique`.

**Objetivo:** cada usuário deve ter somente um produto por nome, mesmo se esse produto estiver inativo. Use `LOWER(BTRIM(name))` para ignorar diferenças de maiúsculas e espaços no começo/fim.

**Passos:**

1. No `schema_inicial.sql`, altere o índice para remover `WHERE is_active = TRUE` e usar `LOWER(BTRIM(name))`.
2. Como o banco local já existe, crie uma migração SQL separada em `database/migrations/` para substituir o índice no banco atual. Não espere que editar `schema_inicial.sql` atualize um banco já criado.
3. Aplique a migração primeiro no banco local e confira a definição do índice no PostgreSQL.
4. Teste que cadastrar um nome já existente, ativo ou inativo, retorna `409`; confirme que produtos com nomes diferentes continuam sendo cadastrados.
5. Ajuste a mensagem global `409` em `src/server.js`: ela não deve dizer apenas “produto ativo”, pois a regra nova cobre todos os estados.

**Importante:** a auditoria precisa continuar sem duplicatas antes de criar o novo índice. Não apague dados como parte da migração.
