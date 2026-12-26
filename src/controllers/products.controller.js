import {
    listProducts,
    registerProduct,
    registerEntry,
    updateProductStatus,
    updateProduct,
    recordDeparture,
    listProductMovements
} from "../services/products.service.js";
import { isValidAmount } from "../utils/validator.utils.js";
import { isValidPostgresBigIntId } from "../utils/isValidPostgresBigIntId.js";
import { isJsonObject } from "../utils/isJsonObject.js";


export async function getProducts(req, res, next) {
    try {
        //pegando o ID do usuario 
        const userId = req.user.id;

        const products = await listProducts(userId);//chamando a funçao e passando o ID do usuario 

        //retornar somente os dados publicos produzidos pelo serviço
        return res.status(200).json({ products })
    } catch (error) {
        return next(error)
    }
}

// getProductMovements para buscar o histórico do produto autenticado.
// Use listProductMovements do service e valide productId com o utilitário existente.
export async function getProductMovements(req, res, next) {
    try {
        const userId = req.user.id//pegando o ID do usuario
        const productId = req.params.productId; // ID do produto definido no caminho da rota.

        if (!isValidPostgresBigIntId(productId)) {//validaçao
            return res.status(400).json({
                error: "productId deve ser um inteiro positivo valido!"
            })
        }
        //chamando a funçao do service 
        const movements = await listProductMovements(userId, productId)

        return res.status(200).json({ movements })

    } catch (error) {
        // O service trata produto inexistente e produto de outra conta do mesmo modo.
        if (error.code === "PRODUCT_NOT_FOUND") {
            return res.status(404).json({ error: error.message });
        }

        return next(error)
    }
}


export async function postProducts(req, res, next) {
    try {
        // O middleware authenticateToken valida o JWT e coloca o ID aqui.
        // Não aceite user_id do body, pois o cliente poderia escolher outro usuário.
        const userId = req.user.id;

        // O cliente precisa enviar um objeto JSON, por exemplo: { "name": "Pinça" }.
        // Essa verificação também evita erro ao tentar desestruturar body ausente ou inválido.
        if (
            req.body === null ||
            typeof req.body !== "object" ||
            Array.isArray(req.body)
        ) {
            return res.status(400).json({
                error: "O corpo da requisição deve ser um objeto JSON.",
            });
        }

        // Object.hasOwn verifica se a propriedade foi enviada, inclusive se o valor for 0 ou null.
        // Rejeitamos o campo inteiro para ninguém definir saldo pelo cadastro; entradas serão movimentações.
        if (Object.hasOwn(req.body, "quantity")) {
            return res.status(400).json({
                error: "Não envie quantity no cadastro. Novos produtos começam com estoque zero.",
            });
        }

        const {
            name,
            category,
            unit,
            minimum_quantity = 0,
            is_active = true,
        } = req.body;

        // Colete os problemas para devolver ao cliente todos de uma vez.
        const validationErrors = [];
        const allowedUnits = ["unidade", "par", "caixa", "frasco", "ml", "g"];

        // Nome é obrigatório, deve ser texto não vazio e caber na coluna VARCHAR(150).
        if (typeof name !== "string" || name.trim().length === 0) {
            validationErrors.push("name é obrigatório e deve ser um texto não vazio.");
        } else if (name.trim().length > 150) {
            validationErrors.push("name deve ter no máximo 150 caracteres.");
        }

        // Categoria pode ser omitida ou nula; se vier, precisa ser texto de até 80 caracteres.
        if (
            category !== undefined &&
            category !== null &&
            (typeof category !== "string" || category.trim().length > 80)
        ) {
            validationErrors.push("category deve ser um texto de até 80 caracteres ou null.");
        }

        // A lista precisa coincidir com as opções do CHECK constraint no schema SQL.
        if (!allowedUnits.includes(unit)) {
            validationErrors.push(`unit deve ser uma destas opções: ${allowedUnits.join(", ")}.`);
        }

        // NUMERIC(12,3) aceita até três casas decimais e valores não negativos.
        const isValidAmount = (value) =>
            typeof value === "number" &&
            Number.isFinite(value) &&
            value >= 0 &&
            value <= 999999999.999 &&
            Number(value.toFixed(3)) === value;

        if (!isValidAmount(minimum_quantity)) {
            validationErrors.push("minimum_quantity deve ser um número não negativo com até 3 casas decimais.");
        }

        // Para unidades contáveis, o limite mínimo também deve ser inteiro.
        if (
            allowedUnits.includes(unit) &&
            !["ml", "g"].includes(unit) &&
            Number.isFinite(minimum_quantity) &&
            !Number.isInteger(minimum_quantity)
        ) {
            validationErrors.push("minimum_quantity deve ser inteiro para esta unidade.");
        }

        if (typeof is_active !== "boolean") {
            validationErrors.push("is_active deve ser true ou false.");
        }

        if (validationErrors.length > 0) {
            return res.status(400).json({
                error: "Dados do produto inválidos.",
                details: validationErrors,
            });
        }

        // Normaliza espaços e valores vazios antes de persistir.
        const product = await registerProduct(
            userId,
            name.trim(),
            typeof category === "string" && category.trim() !== ""
                ? category.trim()
                : null,
            unit,
            minimum_quantity,
            is_active
        );

        return res.status(201).json({ product });

    } catch (error) {
        return next(error)
    }
}

export async function postEntry(req, res, next) {
    try {
        // O middleware JWT fornece o usuário; o ID do produto vem do parâmetro da rota.
        const userId = req.user.id;
        const productId = req.params.productId;

        // products.id é BIGINT no PostgreSQL; valide como texto e BigInt para não perder precisão.
        const isValidProductId =
            typeof productId === "string" &&
            /^[1-9]\d*$/.test(productId) &&
            BigInt(productId) <= 9223372036854775807n;

        if (!isValidProductId) {
            return res.status(400).json({
                error: "productId deve ser um inteiro positivo válido.",
            });
        }

        // O endpoint espera um objeto JSON no body, não array, null ou outro tipo.
        if (req.body === null || typeof req.body !== "object" || Array.isArray(req.body)) {
            return res.status(400).json({
                error: "O corpo da requisição deve ser um objeto JSON.",
            });
        }

        // Extraia os campos antes de validar para que quantity já exista nesta etapa.
        const { quantity, notes } = req.body;

        if (!isValidAmount(quantity) || quantity <= 0) {
            return res.status(400).json({
                error: "quantity deve ser um número positivo com até três casas decimais.",
            });
        }

        // notes é opcional; quando vier, precisa ser texto. O service também confere isso.
        if (notes !== undefined && notes !== null && typeof notes !== "string") {
            return res.status(400).json({
                error: "notes deve ser um texto ou null.",
            });
        }

        const entry = await registerEntry(userId, productId, quantity, notes);

        return res.status(201).json({ entry });
    } catch (error) {
        // Erros de regra de negócio do service viram respostas 4xx; falhas inesperadas seguem ao middleware.
        if (error.code === "PRODUCT_NOT_FOUND") {
            return res.status(404).json({ error: error.message });
        }

        if (error.code === "INVALID_ENTRY_QUANTITY" || error.code === "INVALID_ENTRY_NOTES") {
            return res.status(400).json({ error: error.message });
        }

        return next(error);
    }

}


export async function postDeparture(req, res, next) {
    try {
        // o middleware JWT fornece o usuario; o ID do produto vem do parametro da rotaa
        const userId = req.user.id;
        const productId = req.params.productId;

        if (!isValidPostgresBigIntId(productId)) {
            return res.status(400).json({
                error: "productId deve ser um inteiro positivo valido!"
            })
        }

        //o endpoit espera um JSON, nao um arrey, null ou outro tipo
        if (!isJsonObject(req.body)) {
            return res.status(400).json({
                error: "O corpo da requisiçao deve ser um objeto JSON",
            })
        }

        //extrai os campos antes de validar para que quantity ja exista nesta etapa
        const { quantity, notes } = req.body;

        if (!isValidAmount(quantity) || quantity <= 0) {
            return res.status(400).json({
                error: "quantity deve ser um numero positivo com ate tres casas decimais"
            })
        }

        // notes é opcional; quando vier, precisa ser texto. O service também confere isso.
        if (notes !== undefined && notes !== null && typeof notes !== "string") {
            return res.status(400).json({
                error: "notes deve ser um texto ou null.",
            });
        }

        const departure = await recordDeparture(userId, productId, quantity, notes)

        return res.status(201).json({ departure })

    } catch (error) {
        if (error.code === "PRODUCT_NOT_FOUND") {
            return res.status(404).json({ error: error.message })
        }

        if (error.code === "INVALID_EXIT_QUANTITY" || error.code === "INVALID_EXIT_NOTES") {
            return res.status(400).json({ error: error.message })
        }

        if (error.code === "INSUFFICIENT_STOCK") {
            return res.status(409).json({ error: error.message })
        }

        return next(error);
    }
}

export async function patchProductStatus(req, res, next) {
    const productId = req.params.productId;

    // products.id é BIGINT. Primeiro verificamos o formato;
    // depois comparamos com o maior valor aceito pelo PostgreSQL.
    const isValidProductId =
        typeof productId === "string" &&
        /^[1-9]\d*$/.test(productId) &&
        BigInt(productId) <= 9223372036854775807n;

    if (!isValidProductId) {
        return res.status(400).json({
            error: "productId deve ser um inteiro positivo válido.",
        });
    }

    // O body precisa ser um objeto JSON, e não null ou um array.
    if (
        req.body === null ||
        typeof req.body !== "object" ||
        Array.isArray(req.body)
    ) {
        return res.status(400).json({
            error: "O corpo da requisição deve ser um objeto JSON.",
        });
    }

    const { is_active } = req.body;

    // O JSON deve conter true ou false de verdade, não textos como "false".
    if (typeof is_active !== "boolean") {
        return res.status(400).json({
            error: "is_active deve ser true ou false.",
        });
    }

    try {
        // O middleware JWT validou o token e colocou o usuário autenticado aqui.
        // Esse ID limita a atualização aos produtos pertencentes à conta atual.
        const userId = req.user.id;

        // O service atualiza o estado e retorna o produto ou null quando não o encontra.
        const product = await updateProductStatus(userId, productId, is_active);

        // O filtro por usuário no service também protege contra IDs de outras contas.
        if (!product) {
            return res.status(404).json({ error: "Produto não encontrado." });
        }

        return res.status(200).json({ product });
    } catch (error) {
        // Encaminha falhas e conflito de nome ao middleware global de erros.
        return next(error);
    }
}

export async function patchProduct(req, res, next) {
    const productId = req.params.productId

    if (!isValidPostgresBigIntId(productId)) {
        return res.status(400).json({
            error: "O productId deve ser um inteiro positivo valido"
        });
    }

    //o body precisa ser um JSON e nao null ou um arrey
    if (!isJsonObject(req.body)) {
        return res.status(400).json({
            error: "O corpo da requisiçao deve ser um objeto JSON"
        })
    }

    // Lista explicita protege a rota: saldo e estado ativo usam endpoints proprios.
    const allowedFields = ["name", "category", "unit", "minimum_quantity"];
    const fieldsSent = Object.keys(req.body);

    //PATCH sem campos nao tem nada para atualizar
    if (fieldsSent.length === 0) {
        return res.status(400).json({
            error: "Envie pelo menos um campo para atualizar.",
        });
    }

    //descobre se veio alguma chave fora da lista permitida
    const invalidFields = fieldsSent.filter(
        (field) => !allowedFields.includes(field)
    );

    if (invalidFields.length > 0) {
        return res.status(400).json({
            error: `Campos nao permitidos: ${invalidFields.join(",")}`
        })
    }

    const updateFields = {};
    const validationErrors = [];

    // PATCH e parcial: so validamos name se a propriedade veio no JSON.
    if (Object.hasOwn(req.body, "name")) {
        const name = req.body.name;

        if (typeof name !== "string" || name.trim().length === 0) {
            validationErrors.push("name deve ser um texto nao vazio.");
        } else if (name.trim().length > 150) {
            validationErrors.push("name deve ter no maximo 150 caracteres.");
        } else {
            // Guardamos a versao sem espacos extras para o service.
            updateFields.name = name.trim();
        }
    }

    // O helper confere tipo number, valor nao negativo, limite da coluna e 3 casas decimais.
    if (Object.hasOwn(req.body, "minimum_quantity")) {
        const minimumQuantity = req.body.minimum_quantity;

        if (!isValidAmount(minimumQuantity)) {
            validationErrors.push("minimum_quantity deve ser um numero nao negativo com ate 3 casas decimais.");
        } else {
            updateFields.minimum_quantity = minimumQuantity;
        }
    }

    if (Object.hasOwn(req.body, "category")) {
        const category = req.body.category;

        if (category !== null && (typeof category !== "string" || category.trim().length > 80)) {
            validationErrors.push("category deve ser um texto de até 80 caracteres ou null.");
        } else {
            // Texto vazio vira null, igual ao comportamento do cadastro de produto.
            updateFields.category = typeof category === "string" ? category.trim() || null : null;
        }
    }

    // Esta lista precisa acompanhar as opcoes do CHECK constraint em schema_inicial.sql.
    if (Object.hasOwn(req.body, "unit")) {
        const allowedUnits = ["unidade", "par", "caixa", "frasco", "ml", "g"];

        if (typeof req.body.unit !== "string" || !allowedUnits.includes(req.body.unit)) {
            validationErrors.push(`unit deve ser uma destas opcoes: ${allowedUnits.join(", ")}.`);
        } else {
            updateFields.unit = req.body.unit;
        }
    }

    // A regra de inteiro depende da unidade final, que pode estar salva no banco.
    // O service tem acesso a esse valor e valida a combinacao antes do UPDATE.

    if (validationErrors.length > 0) {
        return res.status(400).json({
            error: "Dados do produto invalidos.",
            details: validationErrors,
        });
    }

    try {
        // o middleware JWT validou ja o token e colocou o usuario autenticado aqui
        //esse id limita a atualizaçao aos produtos pertencentes a conta atual
        const userId = req.user.id

        const product = await updateProduct(userId, productId, updateFields)

        if (!product) {
            return res.status(404).json({ error: "Produto nao encontrado!" })
        }

        return res.status(200).json({
            product
        })
    } catch (error) {
        if (error.code === "INVALID_PRODUCT_UNIT_QUANTITIES") {
            return res.status(400).json({ error: error.message });
        }

        return next(error)
    }
}
