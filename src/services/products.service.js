import pool from "../config/database.js";
import { isValidAmount } from "../utils/validator.utils.js";

export async function listProducts(userId) { //preciso do ID pra buscar somente daquele usuario
    const result = await pool.query(
        `
        SELECT id, name, category, unit, quantity, minimum_quantity, is_active
        from products
        where user_id = $1
        ORDER BY name ASC;
        `,
        [userId]
    )

    //result.rows ja retorna um array de todos os produtos encontrados([] vazio caso nao tiver nada)
    return result.rows;
}

export async function registerProduct(userId, name, category, unit, minimum_quantity, is_active) {
    // A coluna quantity foi omitida intencionalmente: o schema define DEFAULT 0,
    // então o PostgreSQL inicia o saldo zerado sem o cliente poder escolher a quantidade.
    // RETURNING * devolve a linha criada para o controller responder com o produto e seu saldo.
    const result = await pool.query(
        `
            INSERT INTO products (
                name,
                category,
                unit,
                minimum_quantity,
                is_active,
                user_id
            )
            VALUES 
            (
                $1,
                $2,
                $3,
                $4,
                $5,
                $6
            ) 
             RETURNING *
                
        `,
        [
            // A ordem destes valores corresponde aos placeholders $1 a $6 do INSERT.
            name,
            category,
            unit,
            minimum_quantity,
            is_active,
            userId,
        ]
    )
    return result.rows[0];
}

// Registra a entrada no saldo e no histórico como uma única operação lógica.
export async function registerEntry(userId, productId, quantity, notes = null) {
    // isValidAmount permite zero porque também é usada para limites mínimos;
    // para uma entrada, a regra é mais restrita: a quantidade deve ser positiva.
    if (!isValidAmount(quantity) || quantity <= 0) {
        const error = new Error("A quantidade da entrada deve ser positiva e ter até três casas decimais.");
        error.code = "INVALID_ENTRY_QUANTITY";
        throw error;
    }

    if (notes !== null && notes !== undefined && typeof notes !== "string") {
        const error = new Error("As observações devem ser um texto ou null.");
        error.code = "INVALID_ENTRY_NOTES";
        throw error;
    }

    // Reservamos uma conexão porque BEGIN/COMMIT só valem para a mesma conexão.
    const client = await pool.connect();
    let releaseError;

    try {
        await client.query("BEGIN");

        // O filtro por id e user_id impede acesso ao produto de outra conta.
        // FOR UPDATE mantém esta linha bloqueada até confirmar ou desfazer a transação.
        const productResult = await client.query(
            `
                SELECT id, name, unit, quantity
                FROM products
                WHERE id = $1
                  AND user_id = $2
                  AND is_active = TRUE
                FOR UPDATE
            `,
            [productId, userId]
        );

        const product = productResult.rows[0];

        // Para não revelar se outro usuário tem esse produto, tratamos os casos como não encontrado.
        if (!product) {
            const error = new Error("Produto não encontrado.");
            error.code = "PRODUCT_NOT_FOUND";
            throw error;
        }

        // O schema permite frações apenas para ml e g; unidades contáveis exigem inteiro.
        if (!["ml", "g"].includes(product.unit) && !Number.isInteger(quantity)) {
            const error = new Error("A quantidade deve ser inteira para esta unidade.");
            error.code = "INVALID_ENTRY_QUANTITY";
            throw error;
        }

        // $1 = entrada, $2 = produto, $3 = usuário. A soma usa o saldo atual no PostgreSQL.
        const updatedProductResult = await client.query(
            `
                UPDATE products
                SET quantity = quantity + $1,
                    updated_at = NOW()
                WHERE id = $2
                  AND user_id = $3
                  AND is_active = TRUE
                RETURNING id, name, unit, quantity
            `,
            [quantity, productId, userId]
        );

        // Gravamos o histórico junto com o saldo. O tipo fica fixo porque esta rota
        // é apenas para entradas; o cliente não pode transformá-la em uma saída.
        const movementResult = await client.query(
            `
                INSERT INTO stock_movements (
                    user_id,
                    product_id,
                    type,
                    quantity,
                    notes
                )
                VALUES ($1, $2, 'entrada', $3, $4)
                RETURNING id, user_id, product_id, type, quantity, notes, created_at
            `,
            [userId, productId, quantity, notes ?? null]
        );

        // Só confirmamos depois que o UPDATE e o INSERT forem concluídos.
        await client.query("COMMIT");

        return {
            movement: movementResult.rows[0],
            product: updatedProductResult.rows[0],
        };
    } catch (error) {
        // Qualquer erro antes do COMMIT desfaz as mudanças desta transação.
        try {
            await client.query("ROLLBACK");
        } catch (rollbackError) {
            // Se não conseguimos desfazer, evitamos devolver uma conexão em estado incerto ao pool.
            releaseError = rollbackError;
            console.error("Falha ao desfazer a transação de entrada:", rollbackError.message);
        }

        throw error;
    } finally {
        // Libera a conexão mesmo quando houve erro; o pool descarta-a se releaseError existir.
        client.release(releaseError);
    }
}

// Registra a saída no saldo e no histórico em uma única transação.
export async function recordDeparture(userId, productId, quantity, notes = null) {
    if (!isValidAmount(quantity) || quantity <= 0) {
        const error = new Error("A quantidade da saida deve ser positiva e ter ate 3(tres) casas decimais.")
        error.code = "INVALID_EXIT_QUANTITY";
        throw error
    }

    if (notes !== null && notes !== undefined && typeof notes !== "string") {
        const error = new Error("As observações devem ser um texto ou null.");
        error.code = "INVALID_EXIT_NOTES";
        throw error;
    }

    //reservando uma conexao porque BEGIN/COMMIT so valem pra mesma conexçao
    const client = await pool.connect();
    let releaseError;

    try {
        await client.query("BEGIN");

        //o filtro por id e user_id impede acesso ao produto de outra conta 
        // FOR UODATE mantem esta linha bloqueada ate confirmar ou desfazer a conexao

        const productResult = await client.query(
            `
                SELECT id, name, unit, quantity
                FROM products
                WHERE id = $1
                    AND user_id = $2
                    AND is_active = true
                FOR UPDATE
            `,
            [productId, userId]
        );

        const product = productResult.rows[0];


        //para nn revelar se outro usuario tem esse produto , tratamos como nao encontrado 
        if (!product) {
            const error = new Error("Produto nao encontrado")
            error.code = "PRODUCT_NOT_FOUND";
            throw error
        }
         // O schema permite frações apenas para ml e g; unidades contáveis exigem inteiro.
        if (!["ml", "g"].includes(product.unit) && !Number.isInteger(quantity)) {
            const error = new Error("A quantidade deve ser inteira para esta unidade.");
            error.code = "INVALID_EXIT_QUANTITY";
            throw error;
        }

        const currentStock = Number(product.quantity);
        
        if(currentStock < quantity) {
            const error = new Error("Saldo insuficiente para essa saida")
            error.code = "INSUFFICIENT_STOCK"
            throw error
        }

        const updatedProductResult = await client.query(
            `
                UPDATE products 
                SET quantity = quantity - $1,
                    updated_at = NOW()
                WHERE id = $2
                 AND user_id = $3
                 AND is_active = TRUE 
                 AND quantity >= $1
                RETURNING id, name, unit, quantity
            `,
            [quantity, productId, userId]
        )

        // gravar o historico junto com o saldo . lembrando que o tipo fica fixo porque esta rota 
        // é apenas para saida; o cliente nao pode transforma-la em uma entrada
        const movementResult = await client.query(
            `
                INSERT INTO stock_movements (
                    user_id,
                    product_id,
                    type,
                    quantity,
                    notes
                ) VALUES ($1, $2, 'saida', $3, $4)
                 RETURNING id, user_id, product_id, type, quantity, notes, created_at
            `,
            [
                userId, productId, quantity, notes ?? null
            ]
        )

        //confirmar depois que tudo for concluido
        await client.query("COMMIT");

        return {
            movement: movementResult.rows[0],
            product: updatedProductResult.rows[0]
        }
    } catch (error) {
        // Qualquer erro antes do COMMIT desfaz as mudanças desta transação.
        try {
            await client.query("ROLLBACK");
        } catch (rollbackError) {
            // Se não conseguimos desfazer, evitamos devolver uma conexão em estado incerto ao pool.
            releaseError = rollbackError;
            console.error("Falha ao desfazer a transação de entrada:", rollbackError.message);
        }

        throw error;
    } finally {
        //liberando a conexao
        client.release(releaseError)
    }
}


// Atualiza apenas o estado (ativo/inativo) do produto.
// Esta função recebe valores simples do controller e não conhece req ou res.
export async function updateProductStatus(userId, productId, isActive) {
    const result = await pool.query(
        `
            UPDATE products
            SET is_active = $1,
                updated_at = NOW()
            WHERE id = $2
              AND user_id = $3
            RETURNING id, user_id, name, category, unit, quantity,
                      minimum_quantity, is_active, created_at, updated_at
        `,
        [
            // A ordem destes valores corresponde aos placeholders da query:
            // $1 define o novo estado, $2 identifica o produto, $3 limita ao dono.
            isActive,
            productId,
            userId,
        ]
    );

    // UPDATE ... RETURNING coloca a linha alterada em rows[0].
    // Se não houver resultado, o ID não existe ou pertence a outra conta.
    // Retornamos null para o controller responder 404 sem revelar dados de terceiros.
    return result.rows[0] ?? null;
}

// Atualiza apenas os campos cadastrais que o controller ja validou.
// A transacao permite conferir a unidade e os valores atuais sob bloqueio.
export async function updateProduct(userId, productId, updateFields) {
    const client = await pool.connect();
    let releaseError;

    try {
        await client.query("BEGIN");

        // O filtro por user_id impede alterar produtos de outra conta.
        // FOR UPDATE mantem os valores atuais estaveis durante a validacao e o UPDATE.
        const currentResult = await client.query(
            `
                SELECT id, unit, quantity, minimum_quantity
                FROM products
                WHERE id = $1
                  AND user_id = $2
                FOR UPDATE
            `,
            [productId, userId]
        );

        const currentProduct = currentResult.rows[0];

        // Para outra conta e para ID inexistente, damos a mesma resposta 404.
        if (!currentProduct) {
            await client.query("ROLLBACK");
            return null;
        }

        // PATCH pode mandar unit, minimum_quantity, ambos ou nenhum deles.
        // Use os valores enviados quando presentes; nos demais casos, os do banco.
        const finalUnit = Object.hasOwn(updateFields, "unit")
            ? updateFields.unit
            : currentProduct.unit;
        const finalMinimumQuantity = Object.hasOwn(updateFields, "minimum_quantity")
            ? updateFields.minimum_quantity
            : Number(currentProduct.minimum_quantity);
        const currentQuantity = Number(currentProduct.quantity);
        const isCountUnit = !["ml", "g"].includes(finalUnit);

        // A constraint products_integer_units exige inteiros para unidades contaveis.
        // Conferimos saldo e minimo para devolver 400 claro antes de o banco rejeitar.
        if (
            isCountUnit &&
            (!Number.isInteger(finalMinimumQuantity) || !Number.isInteger(currentQuantity))
        ) {
            const error = new Error(
                "Para unidades contaveis, o saldo e a quantidade minima precisam ser inteiros."
            );
            error.code = "INVALID_PRODUCT_UNIT_QUANTITIES";
            throw error;
        }

        // Cada CASE aplica somente os campos enviados; os outros continuam iguais.
        // Os nomes das colunas sao fixos e os valores continuam parametrizados.
        const updatedResult = await client.query(
            `
                UPDATE products
                SET name = CASE WHEN $1 THEN $2::varchar(150) ELSE name END,
                    category = CASE WHEN $3 THEN $4::varchar(80) ELSE category END,
                    unit = CASE WHEN $5 THEN $6::varchar(10) ELSE unit END,
                    minimum_quantity = CASE WHEN $7 THEN $8::numeric(12,3) ELSE minimum_quantity END,
                    updated_at = NOW()
                WHERE id = $9
                  AND user_id = $10
                RETURNING id, user_id, name, category, unit, quantity,
                          minimum_quantity, is_active, created_at, updated_at
            `,
            [
                Object.hasOwn(updateFields, "name"),
                updateFields.name ?? null,
                Object.hasOwn(updateFields, "category"),
                updateFields.category ?? null,
                Object.hasOwn(updateFields, "unit"),
                updateFields.unit ?? null,
                Object.hasOwn(updateFields, "minimum_quantity"),
                updateFields.minimum_quantity ?? null,
                productId,
                userId,
            ]
        );

        await client.query("COMMIT");
        return updatedResult.rows[0] ?? null;
    } catch (error) {
        // Se alguma validacao ou query falhar, desfaz a transacao antes de soltar a conexao.
        try {
            await client.query("ROLLBACK");
        } catch (rollbackError) {
            releaseError = rollbackError;
            console.error("Falha ao desfazer a transacao de atualizacao:", rollbackError.message);
        }

        throw error;
    } finally {
        client.release(releaseError);
    }
}

// listProductMovements(userId, productId) para consultar
// o histórico de entradas e saídas do produto em ordem mais recente primeiro.
export async function listProductMovements(userId, productId) {
    // Confirma que o produto existe e pertence ao usuario autenticado.
    // Produtos inativos continuam tendo historico consultavel.
    const productResult = await pool.query(
        `
            SELECT id
            FROM products
            WHERE id = $1
              AND user_id = $2
        `,
        [productId, userId]
    );

    // Produto ausente e produto de outra conta recebem a mesma resposta,
    // sem revelar dados de outros usuarios.
    if (productResult.rows.length === 0) {
        const error = new Error("Produto nao encontrado.");
        error.code = "PRODUCT_NOT_FOUND";
        throw error;
    }

    const result = await pool.query(
        `
        SELECT 
            id,
            user_id,
            product_id,
            type,
            quantity,
            notes,
            created_at
        FROM stock_movements 
        WHERE user_id = $1
        AND product_id = $2
        ORDER BY created_at
        DESC, id DESC
        `,
        [
            userId,
            productId
        ]
    )

    return result.rows//retorna a linha inteira ao invez da primeira movimentaçao
                        // igual o row[0]

    
}
