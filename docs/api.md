# Contrato da API do exemplo

A planilha não depende deste contrato: ele é só do exemplo (`src/exemplo/api`).

## `PATCH /horas/lote`

Altera vários registros de uma vez. Só os campos enviados mudam.

```json
{
  "registros": [
    { "pessoaId": "pessoa-1", "projetoId": "projeto-1", "horasRealizadas": 8, "situacao": 3 },
    { "pessoaId": "pessoa-2", "projetoId": "projeto-1", "horasRealizadas": null }
  ]
}
```

| Campo | Tipo | Regra |
| --- | --- | --- |
| `pessoaId` | texto | Obrigatório |
| `projetoId` | texto | Obrigatório |
| `horasRealizadas` | inteiro ou `null` | De 0 a 200. `null` apaga o valor. Ausente: não muda |
| `situacao` | inteiro | 1 = A fazer, 2 = Em curso, 3 = Concluído. Ausente: não muda |

### Respostas

| Status | Quando |
| --- | --- |
| `204` | O lote inteiro foi salvo |
| `4xx` | Nada foi salvo. A mensagem aparece nas células do lote |
| `5xx` | Nada foi salvo. O usuário vê uma mensagem genérica |

O erro segue o Problem Details (RFC 9457). A tela mostra `detail` ou, na falta dele, `title`:

```json
{ "title": "Dados inválidos", "detail": "O máximo é 200 horas." }
```

## O que o servidor precisa garantir

- **Tudo ou nada:** se um registro for inválido, nenhum do lote é salvo.
- **Repetição segura:** receber o mesmo lote duas vezes dá o mesmo resultado. Se a resposta se perder, a tela envia de novo.
- **Validação própria:** as regras da tela ajudam o usuário, mas não protegem a API.
- **CORS:** se a API estiver em outro endereço, libere a origem da tela, o método `PATCH` e os cabeçalhos usados.
