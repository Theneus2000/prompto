# Forms interativos: formulários que cabem num snippet

## O Desafio

Você trabalha com RH. Precisa criar propostas personalizadas para cada candidato. Nome, cargo, salário, benefícios, data de admissão...

Cada proposta é um documento Word com 15 campos para preencher. E você faz isso 3 vezes por semana.

## A Solução

Com o Prompto, você cria um snippet com forms interativos:

```
Proposta de Admissão

Nome: {{form:input|nome|Nome completo}}
Cargo: {{form:input|cargo|Cargo proposto}}
Salário: {{form:input|salario|R$ 0,00}}
Data de admissão: {{form:date|dataAdmissao|Selecione}}
```

Quando você usa o atalho `/proposta`, o Prompto abre um formulário com todos os campos. Você preenche uma vez e o documento é gerado automaticamente.

**Um snippet. Muitas propostas. Zero retrabalho.**

## O Resultado

- **Antes:** 30 minutos preenchendo cada proposta
- **Depois:** 5 minutos preenchendo o formulário
- **Economia:** 25 minutos por proposta = 10 horas por mês

Mas e quando o texto precisa ser mais inteligente? Quando você quer que a IA escreva por você?

[Descubra como o Gemini IA transforma seus textos →](05-gemini-ia.md)
