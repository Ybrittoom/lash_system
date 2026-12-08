-- Migração: impedir nomes duplicados por usuário, inclusive em produtos inativos.
-- Pré-requisito: a consulta de auditoria não encontrou duplicatas.

BEGIN;

-- Remove o índice antigo, que só considerava produtos ativos.
DROP INDEX IF EXISTS public.products_user_name_unique;

-- Cria a nova regra para todos os produtos do usuário.
-- LOWER ignora diferenças entre maiúsculas/minúsculas.
-- BTRIM ignora espaços no começo e no fim do nome.
CREATE UNIQUE INDEX products_user_name_unique
ON public.products (user_id, LOWER(BTRIM(name)));

COMMIT;
