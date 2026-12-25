import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pool from "./config/database.js";
import authRoutes from "./routes/auth.routes.js";
import userRoutes from "./routes/user.routes.js";
import productsRoutes from "./routes/products.routes.js";

// O servidor não inicia sem o segredo usado para assinar os tokens.
if (!process.env.JWT_SECRET) {
  throw new Error("A variável JWT_SECRET precisa estar definida no arquivo .env.");
}

const app = express();
const port = Number(process.env.PORT || 3000);
const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const publicDirectory = path.resolve(currentDirectory, "../public");
const viewDirectory = path.resolve(currentDirectory, "view");

app.disable("x-powered-by");
app.use(express.json({ limit: "10kb" }));

// Serve os arquivos do front-end pelo mesmo host e porta da API.
app.use(express.static(publicDirectory));

// A página fica em src/view/ e seus arquivos públicos são servidos por public/.
app.get(["/", "/login"], (_request, response) => {
  response.sendFile(path.join(viewDirectory, "login.html"));
});

// Entrega a tela de produtos; os dados continuam vindo das rotas da API abaixo.
app.get("/products", (_request, response) => {
  response.sendFile(path.join(viewDirectory, "products.html"));
});

// Pagina dedicada ao historico e as operacoes de movimentacao de estoque.
app.get("/movements", (_request, response) => {
  response.sendFile(path.join(viewDirectory, "movements.html"));
});

//ROTAS DE APIs
//=================================
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1", userRoutes);

app.use("/api/v1", productsRoutes);

app.get("/api/health", async (_request, response, next) => {
  try {
    await pool.query("SELECT 1");
    response.status(200).json({
      status: "ok",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

// Resposta padrão para caminhos sem rota correspondente.
app.use((request, response) => {
  response.status(404).json({
    error: "Rota não encontrada",
    path: request.originalUrl,
  });
});

// Evita enviar detalhes internos do servidor ao cliente.
app.use((error, _request, response, _next) => {
  console.error("Erro na API:", error.message);

  // O PostgreSQL usa o código 23505 para violações de unicidade.
  // Confira a constraint também para não classificar outros conflitos como duplicidade de produto.
  if (
    error.code === "23505" &&
    error.constraint === "products_user_name_unique"
  ) {
    return response.status(409).json({
      error: "Já existe um produto com esse nome!",
    });
  }

  return response.status(500).json({ error: "Erro interno do servidor" });
});

const server = app.listen(port, () => {
  console.log(`Servidor Lash Systema disponível em http://localhost:${port}`);
});

// Fecha as conexões HTTP e do banco ao interromper o processo.
function shutdown(signal) {
  console.log(`\n${signal} recebido. Encerrando servidor...`);

  server.close(async (error) => {
    if (error) {
      console.error("Erro ao encerrar o servidor HTTP:", error.message);
      process.exitCode = 1;
    }

    try {
      await pool.end();
    } catch (poolError) {
      console.error("Erro ao encerrar conexão com o banco:", poolError.message);
      process.exitCode = 1;
    }
  });
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
