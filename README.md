# Planilha React

[![CI](https://github.com/SauloFGF/planilha-react/actions/workflows/ci.yml/badge.svg)](https://github.com/SauloFGF/planilha-react/actions/workflows/ci.yml)

Planilha editável para React e TypeScript, com uso parecido com o do Excel.

![Exemplo com horas de pessoas por projeto](docs/planilha.png)

## Sobre o estudo

O objetivo é responder a uma pergunta: como editar dezenas de milhares de células no navegador sem travar a tela, mantendo o código fácil de ler?

O projeto explora virtualização, estado fora do React, navegação por teclado e gravação em lotes com tratamento de erro.

## Recursos

- Virtualização: só desenha as células visíveis.
- Cabeçalho e títulos das linhas congelados.
- Grupos de colunas que podem ser recolhidos.
- Navegação por teclado e seleção de intervalos.
- Copiar e colar no formato do Excel.
- Preencher para baixo, totais por coluna e soma da seleção.
- Colunas de número inteiro ou de opções.
- Gravação em lotes, com situação por célula e reenvio dos erros.
- Modo somente leitura.

Ainda não tem: desfazer (Ctrl+Z), fórmulas, números decimais ou negativos, ordenação e filtro.

## Rodar o exemplo

Precisa do Node 22 (22.22.2 ou mais novo) ou 24 (24.15 ou mais novo).

```bash
npm install
npm run dev
```

O exemplo fica em `src/exemplo` e usa dados inventados. Sem configuração, as gravações vão para um servidor simulado.

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Abre o exemplo |
| `npm test` | Roda os testes |
| `npm run lint` | Verifica o código |
| `npm run build` | Verifica os tipos e gera a versão final |

## Conectar a uma API

Copie `.env.example` para `.env.local`, informe o endereço e reinicie o `npm run dev`:

```bash
VITE_API_URL=http://localhost:5000
```

O caminho de uma alteração até o servidor:

```text
Planilha                    o usuário altera células
  └─ useGravacaoEmLote      junta as alterações, controla a fila e os erros
      └─ useGravacaoHoras   liga a planilha à API
          ├─ horas.conversao   células → registros da API
          └─ horas.api         PATCH /horas/lote
              └─ cliente-http  endereço, JSON, tempo limite e erros
```

- Cada parte tem uma responsabilidade. Para outra API, troque a pasta `src/exemplo/api`; a planilha não muda.
- Para autenticar, informe `obterCabecalhos` ao criar o cliente em `horas.api.ts`.
- O exemplo só envia alterações: os dados iniciais são locais.
- O formato da requisição e as garantias do servidor estão em [docs/api.md](docs/api.md).

## Usar no seu projeto

Copie a pasta `src/planilha` e instale `@emotion/react` e `@emotion/styled`.

```tsx
import { ICelulaInicial, IColuna, ILinha, Planilha, usePlanilhaStore } from './planilha';

// Fora do componente (ou em useMemo): uma lista nova recria a store.
const linhas: ILinha[] = [{ id: 'ana', titulo: 'Ana' }, { id: 'bia', titulo: 'Bia' }];
const colunas: IColuna[] = [{ chave: 'horas', titulo: 'Horas', largura: 100, editor: { tipo: 'numero' }, isTotalizada: true }];
const celulas: ICelulaInicial[] = [
  { linhaId: 'ana', colunaChave: 'horas', valor: 8, isEditavel: true },
  { linhaId: 'bia', colunaChave: 'horas', valor: null, isEditavel: true },
];

export function MinhaTela() {
  const store = usePlanilhaStore(celulas);

  return <Planilha store={store} linhas={linhas} colunas={colunas} altura={400} isLinhaTotaisVisivel onAlterarCelulas={console.log} />;
}
```

Para gravar em um servidor, use `useGravacaoEmLote`, como em `src/exemplo/gravacao-horas.hook.ts`.
As cores ficam no início de `src/planilha/jss.tsx`.

## Atalhos

| Tecla | Ação |
| --- | --- |
| Setas, Tab, Enter | Mover (e confirmar a digitação) |
| Ctrl + setas | Ir até a borda |
| Shift + setas | Selecionar um intervalo |
| Ctrl + Shift + setas | Selecionar até a borda |
| Home / End | Início ou fim da linha |
| Ctrl + Home / End | Primeira ou última célula |
| PageUp / PageDown | Subir ou descer uma página |
| Ctrl + A | Selecionar tudo |
| Ctrl + C / Ctrl + V | Copiar e colar |
| Ctrl + D | Preencher para baixo |
| F2 ou duplo clique | Editar a célula |
| Alt + ↓ | Abrir a lista de opções |
| 1 a 9 | Escolher a opção pela posição |
| Delete | Limpar os números selecionados |
| Esc | Cancelar a edição |

## Estrutura

```text
src/
  planilha/   componente genérico, sem regra de negócio
  api/        cliente HTTP, sem conhecer rotas
  exemplo/    tela de horas, dados inventados e contrato com a API
docs/         contrato da API
```

## Decisões técnicas

- **Estado fora do React:** a `PlanilhaStore` guarda os valores, e cada célula assina só o próprio. Digitar em uma célula não redesenha as outras.
- **Um editor só:** o campo de digitação flutua sobre a célula ativa, em vez de haver um `input` por célula.
- **Tamanhos fixos:** a posição de cada célula é calculada, sem medir o DOM.
- **Atalhos em uma lista:** para criar ou mudar um, edite `src/planilha/teclado.ts`.

## Licença

[MIT](LICENSE)
