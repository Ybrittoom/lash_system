# Lash Systema

Sistema web para organizar materiais e acompanhar o estoque de uma profissional de extensões de cílios. O front-end usa HTML, CSS e JavaScript; a API usa Node.js e Express; os dados ficam no PostgreSQL.

## Funcionalidades disponíveis

- Login com e-mail e senha e autenticação por JWT.
- Consulta do perfil autenticado.
- Catálogo de produtos por usuário, com busca e filtro por estado ativo/inativo.
- Cadastro de produtos com estoque inicial zero.
- Ativação e desativação de produtos pela API.
- Registro de entrada de estoque com atualização do saldo e histórico na mesma transação.
- Verificação da saúde da API e da conexão com o banco.

Na página de produtos, cada item tem uma ação para ativar ou desativar seu estado.

## Tecnologias

- Node.js com módulos ES e Express.
- PostgreSQL com o pacote `pg`.
- `bcryptjs` para conferir senhas armazenadas como hash.
- `jsonwebtoken` para emitir e validar JWT.
- HTML, CSS e JavaScript sem framework no navegador.

## Estrutura

```text
database/
  schema_inicial.sql       # Tabelas, restrições e índices do banco
public/
  assets/img/              # Imagens e texturas da interface
  css/                     # Estilos das páginas
  js/                      # Código executado no navegador
src/
  config/                  # Conexão com PostgreSQL
  controllers/             # Validação HTTP e respostas
  middleware/              # Autenticação JWT
  routes/                  # Métodos e caminhos da API
  services/                # Consultas e regras de negócio
  view/                    # Páginas HTML
```

O Express serve os arquivos de `public/`. As páginas estão disponíveis em `/` e `/login` (login) e `/products` (catálogo). A API e o front-end usam a mesma origem.

## Requisitos e configuração

- Node.js instalado.
- PostgreSQL acessível e banco criado.
- Script `database/schema_inicial.sql` executado.

Crie um `.env` na raiz:

```env
PORT=3000

DB_HOST=localhost
DB_NAME=nome_do_banco
DB_USER=usuario_do_banco
DB_PASSWORD=senha_do_banco
DB_PORT=5432
DB_SSL=false

JWT_SECRET=adicione_um_segredo_longo_e_aleatorio
```

`JWT_SECRET` é obrigatório para iniciar o servidor e deve ser mantido privado. O `.env` está no `.gitignore`; não o envie ao Git.

Se criar usuários manualmente usando `crypt()` e `gen_salt()` no PostgreSQL, habilite a extensão:

```sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;
```

## Executar

Na raiz do projeto:

```bash
npm install
npm run dev
```

No PowerShell, se a política bloquear `npm.ps1`, use `npm.cmd run dev`. Para iniciar sem reinício automático, use `npm start`.

## Rotas de páginas

| Método | Caminho | Página |
|---|---|---|
| `GET` | `/` ou `/login` | Login |
| `GET` | `/products` | Catálogo de produtos |
| `GET` | `/movements` | Registro de entradas e saídas e histórico do estoque |

## Rotas da API

As rotas marcadas como privadas precisam do header `Authorization: Bearer <token>`.

| Método | Caminho | Acesso | Descrição |
|---|---|---|---|
| `POST` | `/api/v1/auth/login` | Público | Confere e-mail e senha e retorna JWT. |
| `GET` | `/api/v1/me` | JWT | Retorna o perfil autenticado. |
| `GET` | `/api/v1/products` | JWT | Lista todos os produtos do usuário, ativos e inativos. |
| `POST` | `/api/v1/products` | JWT | Cadastra produto com saldo zero. |
| `PATCH` | `/api/v1/products/:productId` | JWT | Edita dados cadastrais de um produto. |
| `PATCH` | `/api/v1/products/:productId/status` | JWT | Ativa ou desativa um produto do usuário. |
| `POST` | `/api/v1/products/:productId/movements` | JWT | Registra entrada de estoque. |
| `GET` | `/api/v1/products/:productId/movements` | JWT | Lista o historico de movimentacoes do produto. |
| `POST` | `/api/v1/products/:productId/departures` | JWT | Registra saida ou consumo de estoque. |
| `GET` | `/api/health` | Público | Confere se a API consulta o PostgreSQL. |

### Login

`POST /api/v1/auth/login`

```json
{
  "email": "usuario@exemplo.com",
  "senha": "sua-senha"
}
```

Com credenciais corretas, retorna `200` com um token e dados públicos do usuário. O token expira em uma hora. Credenciais incorretas retornam `401` sem revelar se o e-mail existe.

### Listar produtos

`GET /api/v1/products`

A resposta tem o formato `{ "products": [...] }`. Os produtos são filtrados pelo ID do usuário autenticado e ordenados por nome; produtos ativos e inativos são incluídos.

### Cadastrar produto

`POST /api/v1/products`

Exemplo de body:

```json
{
  "name": "Pinça curva",
  "category": "Acessórios",
  "unit": "unidade",
  "minimum_quantity": 1
}
```

O campo `quantity` não deve ser enviado: produtos novos começam com saldo zero. Para adicionar saldo, registre uma entrada.

### Editar produto

`PATCH /api/v1/products/:productId`

Envie um ou mais campos em JSON: `name`, `category`, `unit` ou `minimum_quantity`. Campos omitidos permanecem iguais. `category` pode ser texto ou `null`; nome e categoria têm os espaços externos removidos. `quantity` e `is_active` não são aceitos nesta rota.

Unidades válidas: `unidade`, `par`, `caixa`, `frasco`, `ml` e `g`. A quantidade mínima deve ser um número não negativo com até três casas decimais. Para unidades diferentes de `ml` e `g`, o saldo e a quantidade mínima precisam ser inteiros. Uma atualização válida retorna `200` com o produto atualizado; dados inválidos retornam `400`, produto ausente ou de outra conta retorna `404` e nome duplicado retorna `409`.

### Alterar estado do produto

`PATCH /api/v1/products/:productId/status`

Envie `is_active` como booleano JSON:

```json
{
  "is_active": false
}
```

Use `true` para reativar. Uma solicitação válida retorna `200` com o produto atualizado. O endpoint retorna `400` para ID ou body inválido, `404` quando o produto não existe para o usuário autenticado e `409` se a reativação conflitar com outro produto ativo de mesmo nome.

### Registrar entrada de estoque

`POST /api/v1/products/:productId/movements`

```json
{
  "quantity": 5,
  "notes": "Reposição de material"
}
```

A quantidade deve ser positiva; unidades contáveis usam inteiros, enquanto `ml` e `g` aceitam até três casas decimais. A API atualiza o produto e cria o registro de movimentação dentro de uma transação PostgreSQL.

### Consultar historico de movimentacoes

`GET /api/v1/products/:productId/movements`

A resposta tem o formato `{ "movements": [...] }`. Um produto existente sem movimentacoes retorna `200` com uma lista vazia. Um ID invalido retorna `400`; produto inexistente ou pertencente a outra conta retorna `404`.

### Registrar saida ou consumo de estoque

`POST /api/v1/products/:productId/departures`

Envie o ID do produto no caminho da URL e a quantidade no body. `notes` e opcional:

```json
{
  "quantity": 1,
  "notes": "Uso no atendimento"
}
```

A quantidade deve ser positiva. Unidades contaveis exigem numeros inteiros; `ml` e `g` aceitam ate tres casas decimais. A API reduz o saldo e registra a movimentacao como `saida` dentro da mesma transacao. Em sucesso, retorna `201` com `{ "departure": { "movement": ..., "product": ... } }`.

Erros esperados: `400` para ID, body ou quantidade invalidos; `404` quando o produto nao existe para o usuario autenticado ou esta inativo; `409` quando o saldo nao e suficiente para a saida.

## Testar no Insomnia

1. Inicie o servidor e envie `POST http://localhost:3000/api/v1/auth/login` com suas credenciais.
2. Copie o token e configure-o como Bearer Token nas requisições privadas.
3. Confira `GET /api/v1/me` e `GET /api/v1/products`.
4. Cadastre um produto, depois registre uma entrada e confirme o saldo atualizado.
5. Envie o PATCH com `is_active: false`, confira o produto inativo na listagem e depois reative-o com `true`.
6. Teste também requisições sem token, IDs inválidos, produto de outra conta e conflito ao reativar.

## Login e segurança

O front-end guarda o JWT em `sessionStorage`, limitado à aba atual, e o envia como Bearer token. O middleware valida o token e disponibiliza `req.user.id`. As consultas de produtos usam esse ID para restringir o acesso à conta autenticada. As consultas SQL usam parâmetros (`$1`, `$2` etc.); respostas não devem incluir `password_hash` nem o segredo JWT.

## Roadmap

O estado da próxima tarefa fica em `TAREFAS.md`. Os próximos recursos planejados incluem edição de produtos, saídas/consumo de estoque, consulta do histórico e alertas de estoque baixo.
