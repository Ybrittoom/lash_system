# Tarefa atual

## Testar a edicao de produto

A rota `PATCH /api/v1/products/:productId` e a validacao no controller/service foram implementadas. Agora valide os casos no Insomnia antes de iniciar outra funcionalidade.

### Implementacao concluida

- [x] Rota autenticada no controller com `PATCH /products/:productId`.
- [x] Body parcial com whitelist de `name`, `category`, `unit` e `minimum_quantity`.
- [x] Validacao e normalizacao de nome e categoria.
- [x] Validacao das unidades permitidas e do valor numerico da quantidade minima.
- [x] Service atualiza somente os campos enviados, com filtro pelo usuario autenticado.
- [x] Service valida a regra de inteiros para unidades contaveis usando a unidade final e os valores atuais.
- [x] `updated_at` e atualizado; conflito de nome continua protegido pelo indice unico do banco.

### Testes manuais

- [ ] Alterar somente `name` e confirmar que os outros campos ficaram iguais.
- [ ] Alterar somente `category`; testar texto, `null` e texto vazio.
- [ ] Alterar somente `minimum_quantity` com numero valido.
- [ ] Alterar `unit` entre unidades permitidas.
- [ ] Enviar body vazio, campo desconhecido, nome vazio/longo e quantidade invalida; esperar `400`.
- [ ] Testar unidade contavel com saldo/minimo fracionario e confirmar `400` sem alteracao.
- [ ] Usar ID inexistente ou de outra conta e confirmar `404`.
- [ ] Tentar nome duplicado e confirmar `409`.
- [ ] Confirmar que `quantity` e `is_active` sao rejeitados e continuam usando os endpoints proprios.

## Proxima tarefa depois dos testes

Implementar alertas e filtro de estoque baixo com base em `minimum_quantity`.
