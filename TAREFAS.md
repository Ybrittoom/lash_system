# Tarefa atual

## Distinguir produto inexistente de produto sem histórico

**Arquivos:** `src/services/products.service.js` e `src/controllers/products.controller.js`.

Hoje, um ID numérico que não existe (por exemplo `100`) retorna `200` com `movements: []`. A lista vazia deve representar um produto existente sem movimentações. Para um produto inexistente ou de outro usuário, o endpoint deve retornar `404`.

### Próximos passos

1. No service, verificar se o produto pertence ao usuário antes de buscar seu histórico; reutilize um erro de produto não encontrado ou crie um código claro.
2. No controller, mapear esse erro para `404`.
3. Confirmar que um produto existente sem movimentações continua retornando `200` com `movements: []`.
4. Se houver uma segunda conta de teste, confirmar que não é possível consultar o histórico de um produto dela.
5. Atualizar o README com a rota GET do histórico.

### Testes já realizados

- [x] Produto com histórico: `200` e lista de movimentações.
- [x] Produto sem histórico: `200` e `movements: []`.
- [x] ID malformado (`abc`): `400`.
- [ ] ID numérico inexistente (`100`): deve ser `404`.
- [ ] Isolamento com produto de outra conta, se disponível.
