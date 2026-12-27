# Ritmo - Gerenciador de tarefas

[**Abrir demo**](https://jcsvg.github.io/gerenciador-de-tarefas/), com Pomodoro, calendário de foco e planejamento da semana.

Consulte os prazos na agenda ou organize o trabalho em três colunas, filtre o que vence hoje e acompanhe quantas tarefas já foram concluídas.

Ruby 4.0.10, Rails 8.1, TypeScript, Tailwind CSS 4, Vite e PostgreSQL 17.

[![Ritmo, toca-discos com Pomodoro e calendário de foco](docs/demo.png)](https://jcsvg.github.io/gerenciador-de-tarefas/)

[Tela inicial](docs/inicio.png)

## Foco e planejamento

O visual segue um toca-discos e o encarte de um LP: a contagem fica no gabinete, o braço avança pelo disco durante a sessão e as tarefas da agenda são numeradas como faixas. As cores são lilás, roxo e verde-limão, com tema claro e escuro que seguem o sistema até a escolha no botão do topo.

| Recurso | O que faz |
|---|---|
| Pomodoro por tarefa | Durações configuráveis, pausa longa a cada 4 ciclos e contagem que sobrevive ao recarregamento |
| Ritmo de foco | 52 semanas em quadrados, como o gráfico de contribuições do GitHub, com as sessões de cada dia |
| Retrospectiva | Ano ou mês: tempo, hora e dia da semana mais produtivos, sequência, categorias, conquistas e meta semanal |
| Estimado e realizado | Minutos previstos contra feitos, com sugestão pela mediana de tarefas anteriores |
| Semana planejada | Distribui os ciclos em 7 dias por prazo e prioridade, contando as pausas |
| Estudar juntos | Um link leva a mesma hora de término: quem cria já começa a contar e quem abre pode entrar |
| Aviso no fim | Som e notificação do navegador quando o foco ou a pausa terminam, ligado no botão "Avisar no fim" |
| Tarefa recorrente | Diária, semanal ou mensal: ao concluir, nasce a próxima com o novo prazo |
| Desfazer | Exclusão, conclusão e mudança de etapa voltam atrás por 10 segundos |
| Janela flutuante | Fica sobre as outras abas nos navegadores com Document Picture-in-Picture (Chrome e Edge). Nos demais, o painel fica fixo na página |
| Ambiente | Tela de concentração com chuva, cafeteria, biblioteca ou música, gerados no navegador |

As sessões, estimativas e a meta ficam no `localStorage`. O link de estudo não usa servidor, então tarefas e pausas são de cada pessoa. As regras de planejamento estão em [plan.ts](web/plan.ts), com [testes](web/plan.test.mjs).

## Execução com Docker

Use Docker Compose e OpenSSL. Na raiz do clone, rode uma vez `sh configure` para gerar o arquivo local `.env` com valores aleatórios. O script preserva um arquivo existente.

```bash
git clone https://github.com/JCsvg/gerenciador-de-tarefas.git
cd gerenciador-de-tarefas
sh configure
docker compose up --build
```

Abra [localhost:8103](http://localhost:8103). Aguarde as migrações e os dados iniciais. Para parar sem perder dados, rode `docker compose down`.

## Guia de uso e leitura do código

### Experimente

1. Clique em **Nova tarefa**, escolha categoria, prioridade e prazo. Em **Agenda**, o círculo à esquerda conclui ou reabre a tarefa.
2. Busque pelo título, categoria ou descrição e combine a busca com os filtros de categoria, prioridade e prazo.
3. Em **Quadro**, arraste o cartão para outra coluna ou use as setas do cartão. O disco de progresso considera todas as tarefas, inclusive as ocultas por filtros.
4. Abra o título para editar ou excluir. A exclusão pede confirmação e pode ser desfeita. Na demo, **Restaurar exemplo** volta às tarefas iniciais com prazos em volta de hoje.

### O que acontece ao mover um cartão?

A função `sync` no [cliente](web/main.ts) envia a etapa e a versão do cartão. O [controller](api/app/controllers/tasks_controller.rb) restringe os campos aceitos e o [model](api/app/models/task.rb) valida o conteúdo. A [migração](api/db/migrate/001_create_tasks.rb) também restringe os estados no banco.

Abra o mesmo cartão em duas abas. Salve a primeira e depois a segunda. O Active Record compara `lock_version` ao atualizar. Se a versão ficou antiga, o servidor devolve 409. Recarregue para recuperar o texto mais recente.

| Método | Rota | Resultado |
|---|---|---|
| GET | /api/v1/tasks | Lista por prazo |
| POST | /api/v1/tasks | Cria e responde 201 |
| PATCH | /api/v1/tasks/:id | Atualiza com lock_version |
| DELETE | /api/v1/tasks/:id | Exclui com lock_version e responde 204 |

```bash
curl -X POST http://localhost:8103/api/v1/tasks -H 'Content-Type: application/json' -d '{"title":"Revisar PR","category":"Estudo","priority":"Alta","status":"todo"}'
```

Os [testes de integração](api/test/tasks_test.rb) cobrem o ciclo de vida, dados inválidos e edição concorrente. O quadro é individual, sem autenticação. Mantenha o servidor em localhost.

![Quadro de tarefas por etapa](docs/detalhe.png)

<details><summary>Versão para celular</summary>

<img src="docs/mobile.png" width="320" alt="Agenda por prazo em 360 pixels">

</details>

## Desenvolvimento local

Use o mesmo `.env`. Pare a execução completa antes de iniciar o modo local. O mise lê as versões em [mise.toml](mise.toml). O banco de desenvolvimento fica em localhost:58503. A interface local usa [localhost:5175](http://localhost:5175).

```bash
mise trust
mise install
mise run setup
mise run dev
```

Em outro terminal, execute `mise run lint` e `mise run test`. Para isolar uma falha, rode `mise run backend` ou `mise run frontend`. Os testes de banco usam uma base separada com sufixo `_test`. A tarefa `mise run db:reset` apaga o volume deste projeto e recria os exemplos.

## Como revisar mudanças

Abra uma issue com o comportamento esperado. Crie uma branch como `feat/3-filtro` ou `fix/4-validacao`. Separe os commits por intenção, por exemplo `test: cobre entrada inválida` e `fix: valida os dados antes de salvar`. Abra um pull request para `main`, vincule a issue com `Closes #3` e confira o diff.

Considere a mudança pronta quando o fluxo principal e o caso de erro passarem, a documentação refletir a interface e as verificações do [CI](.github/workflows/ci.yml) estiverem verdes.

Implementação de referência para estudo, desenvolvida com assistência de IA.
