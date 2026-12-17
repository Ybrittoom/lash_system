# Tarefa atual

## Testar a saída de estoque no Insomnia

**Método e URL:** `POST http://localhost:3000/api/v1/products/ID/departures`  
Troque `ID` por um produto ativo que tenha saldo. Envie o token JWT como Bearer Token e use Body JSON.

```json
{
  "quantity": 1,
  "notes": "Uso no atendimento"
}
```

### Casos para conferir

1. [x] **Saída válida:** testada com produto ativo e saldo suficiente. Retornou `201` e registrou a saída.
2. [ ] **Saldo insuficiente:** peça mais que o saldo disponível. Esperado: `409`; saldo e histórico ficam sem alteração. **Próximo teste.**
3. [ ] **Quantidade inválida:** envie `0`, um número negativo ou casas decimais demais. Esperado: `400`.
4. [ ] **Unidade contável:** para `unidade`, `par`, `caixa` ou `frasco`, envie quantidade fracionada. Esperado: `400`.
5. [ ] **Produto inexistente ou inativo:** esperado `404`.
6. [ ] **Body inválido:** envie array, `null` ou body ausente. Esperado: `400`.

Depois de cada caso, confira o saldo com `GET /api/v1/products` e confirme que só a saída válida adicionou uma movimentação.
