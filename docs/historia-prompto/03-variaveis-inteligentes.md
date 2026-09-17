# Variáveis inteligentes: datas que nunca ficam desatualizadas

## O Desafio

Você é advogado. Precisa inserir datas em contratos. "Vigência até 30/06/2026". Mas você cria o contrato em 15/07/2026. A data já está errada.

Ou pior: você cria um template e esquece de atualizar a data. O cliente recebe um documento com prazo vencido.

## A Solução

Com o Prompto, você usa variáveis de data:

```
Vigência até {{DATA:DD/MM/YYYY}}
```

Ou para calcular prazos:

```
Prazo para resposta: {{DATA:+14_dias}}
```

Ou datas por extenso:

```
{{DATA_EXTENSO}}
```

**Cada vez que você usa o snippet, a data está automaticamente correta.**

## O Resultado

- **Antes:** 20 minutos ajustando datas manualmente
- **Depois:** 0 minutos (datas automáticas)
- **Economia:** 20 minutos por documento = 8 horas por mês

Mas e quando você precisa de mais do que datas? E quando precisa que o usuário preencha campos?

[Descubra como os forms interativos resolvem isso →](04-forms-interativos.md)
