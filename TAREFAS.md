# Tarefa atual

## Auditar nomes de produtos duplicados antes de mudar o índice

**Estado:** os botões de ativar/desativar foram conferidos. A regra atual do banco impede dois produtos ativos com o mesmo nome, mas permite um ativo e outro inativo com esse nome.

**Onde:** `database/schema_inicial.sql`, no `TODO` acima de `products_user_name_unique`.

**Objetivo desta etapa:** consultar os nomes repetidos e contar as movimentações associadas a cada registro, sem alterar nem excluir dados.

Execute no pgAdmin ou no cliente SQL conectado ao banco de desenvolvimento:

```sql
WITH duplicate_names AS (
    SELECT
        user_id,
        LOWER(BTRIM(name)) AS normalized_name
    FROM products
    GROUP BY user_id, LOWER(BTRIM(name))
    HAVING COUNT(*) > 1
)
SELECT
    p.user_id,
    p.id AS product_id,
    p.name,
    p.is_active,
    p.quantity,
    COUNT(sm.id) AS movement_count
FROM products AS p
JOIN duplicate_names AS d
  ON d.user_id = p.user_id
 AND d.normalized_name = LOWER(BTRIM(p.name))
LEFT JOIN stock_movements AS sm
  ON sm.product_id = p.id
GROUP BY p.user_id, p.id, p.name, p.is_active, p.quantity
ORDER BY p.user_id, LOWER(BTRIM(p.name)), p.id;
```

**Importante:** é somente um `SELECT`; não rode `DELETE`, `UPDATE` ou alteração de índice nesta etapa. Envie os resultados para decidir como preservar os produtos e seus históricos.

**Etapa futura:** depois de resolver os dados duplicados, alterar o índice para impedir nomes repetidos entre ativos e inativos e ajustar a mensagem `409` para explicar que o produto já existe no catálogo.
