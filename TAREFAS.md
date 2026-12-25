# Tarefa atual

## Testar a pagina de movimentacoes

A pagina `/movements` reune os formularios de entrada e saida e o historico por produto. A pagina `/products` fica com o catalogo e um cadastro maior.

### Implementacao concluida

- [x] Criada `src/view/movements.html` e a rota de pagina em `src/server.js`.
- [x] Criados estilos responsivos em `public/css/movements.css`, reaproveitando a paleta do sistema.
- [x] Criado `public/js/movements.js` para carregar produtos, registrar entradas e saidas e consultar historico.
- [x] Movidos os formularios de entrada e saida para a nova pagina; a pagina de produtos continua com cadastro e catalogo.
- [x] Aumentado o cartao de cadastro e adicionado movimento de entrada sutil com suporte a movimento reduzido.
- [x] Adicionada navegacao entre Produtos e Movimentacoes.

### Testes manuais pendentes

- [ ] Abrir `/movements` autenticado e confirmar que a pagina carrega.
- [ ] Registrar uma entrada valida; confirmar o saldo atualizado e a nova linha no historico.
- [ ] Registrar uma saida valida; confirmar o saldo atualizado e a nova linha no historico.
- [ ] Tentar retirar mais que o saldo; confirmar mensagem de saldo insuficiente e que o saldo nao muda.
- [ ] Filtrar o historico por entrada e saida.
- [ ] Selecionar um produto sem historico e confirmar a mensagem de lista vazia.
- [ ] Trocar o produto selecionado e observar o brilho suave no cartao do historico.
- [ ] Observar as linhas, o destaque dourado e os simbolos animando quando o historico carrega.
- [ ] Abrir `/movements` sem token e confirmar o redirecionamento para login.

### TODO da proxima tarefa

- `src/routes/products.routes.js`: logo abaixo da rota de status, implementar `PATCH /products/:productId` para editar nome, categoria, unidade e quantidade minima.

## Proxima tarefa depois dos testes

Implementar a edicao dos dados cadastrais do produto. Nao permitir que essa rota altere `quantity` ou `is_active`; esses campos ja possuem fluxos proprios.
