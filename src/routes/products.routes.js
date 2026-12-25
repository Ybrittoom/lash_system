import { Router } from "express";
import { authenticateToken } from "../middleware/auth.middleware.js";
import { getProducts, getProductMovements, postProducts, postEntry, patchProductStatus, postDeparture } from "../controllers/products.controller.js";

const router = Router();

router.get("/products", authenticateToken, getProducts);

// Lista as movimentações de entrada e saída do produto do usuário autenticado.
router.get("/products/:productId/movements", authenticateToken, getProductMovements);

router.post("/products", authenticateToken, postProducts)

router.patch("/products/:productId/status", authenticateToken, patchProductStatus)
// TODO: Add PATCH /products/:productId to edit name, category, unit and minimum_quantity.
//===============
//SEÇAO DE ESTOQUE(ENTRADA/ SAIDA)
//===============
router.post("/products/:productId/movements", authenticateToken, postEntry);

router.post("/products/:productId/departures", authenticateToken, postDeparture);

export default router;
