# ClearPocket

> Aplicativo de finanças pessoais que transforma registros de receitas e despesas em um plano financeiro prático, com alertas contextualizados e projeções transparentes.

**Status:** Planejamento (antes do código) · **Idioma do projeto:** inglês (código, docs, API, commits) · **Idiomas da interface:** inglês e português (pt-BR)

> Esta é a versão em português do `CLEARPOCKET.md`. Termos do domínio, nomes de campos e endpoints ficam em inglês, porque é assim que aparecem no código.

---

## Sumário

1. [Visão e contexto](#1-visão-e-contexto)
2. [Problema](#2-problema)
3. [Público-alvo](#3-público-alvo)
4. [Recursos centrais](#4-recursos-centrais)
5. [Escopo do MVP](#5-escopo-do-mvp)
6. [Requisitos](#6-requisitos)
7. [Glossário do domínio](#7-glossário-do-domínio)
8. [Regras de negócio](#8-regras-de-negócio)
9. [Modelo de dados (rascunho)](#9-modelo-de-dados-rascunho)
10. [Desenho da API (rascunho)](#10-desenho-da-api-rascunho)
11. [Internacionalização](#11-internacionalização)
12. [Arquitetura e stack](#12-arquitetura-e-stack)
13. [Segurança](#13-segurança)
14. [Estratégia de testes](#14-estratégia-de-testes)
15. [Design system](#15-design-system)
16. [Roadmap](#16-roadmap)
17. [Decisões em aberto e ADRs](#17-decisões-em-aberto-e-adrs)
18. [Métricas de sucesso](#18-métricas-de-sucesso)
19. [Checklist antes de codar](#19-checklist-antes-de-codar)

---

## 1. Visão e contexto

A maioria dos apps de finanças para no *registro* das movimentações. O ClearPocket dá um passo a mais: ajuda a pessoa a **decidir** usando esses dados.

**Diferencial:** transformar registros em um plano prático, com alertas contextualizados e projeções que sempre mostram suas premissas.

**Por que este projeto:**

- O problema é fácil de investigar com usuários reais.
- Permite construir um backend com regras de negócio relevantes.
- Pode evoluir para um produto comercial sem depender de integração bancária nem de IA no começo.

**Princípios do produto**

1. **Transparente:** todo número mostra como foi calculado e quais premissas usou.
2. **Honesto:** projeção é estimativa, nunca promessa. Contas não registradas não são adivinhadas.
3. **Simples:** funciona com dados digitados manualmente, sem controles complicados.
4. **Acionável:** todo insight aponta algo que a pessoa pode fazer.

---

## 2. Problema

Muita gente sabe quanto recebe, mas não consegue responder:

- Quanto posso gastar até receber de novo?
- Quanto da minha renda já está comprometido com contas?
- Por que estou gastando mais que no mês passado?
- Consigo comprar algo sem comprometer as contas futuras?
- Se eu continuar gastando assim, como estará meu saldo no mês que vem?

A oportunidade está na **distância entre anotar gastos e tomar decisões melhores** com esses dados.

---

## 3. Público-alvo

**Segmento inicial:** jovens adultos começando a cuidar do próprio dinheiro (estudantes, estagiários e profissionais em início de carreira), com renda mensal limitada e despesas recorrentes.

**Principal dificuldade:** manter as contas em dia, evitar surpresas no fim do mês e criar uma reserva sem controles complicados.

**O que isso muda no produto:** onboarding curto, interface web boa no celular, linguagem simples e nada de jargão financeiro.

---

## 4. Recursos centrais

Três recursos que trabalham juntos.

### A. Quanto posso gastar? (safe-to-spend)

Estima o dinheiro disponível para gastos variáveis, considerando o saldo atual, as receitas previstas e as despesas previstas.

> Exemplo: há R$ 1.200 disponíveis, mas R$ 750 já estão reservados para contas. O painel mostra que restam R$ 450 antes de outros compromissos.

### B. Por que meu dinheiro está acabando? (insights)

Compara categorias e períodos, identifica aumentos relevantes e explica quais movimentações contribuíram para a diferença.

> Exemplo: os gastos com alimentação aumentaram R$ 180 em relação ao mês anterior, com base nas movimentações registradas.

### C. Previsão de saldo (projection)

Exibe uma projeção diária ou mensal usando receitas e despesas previstas, indicando as datas em que o saldo pode ficar abaixo de zero.

A previsão **deve mostrar as premissas usadas**. Ela não garante o saldo real futuro e não inclui contas que o usuário não registrou.

---

## 5. Escopo do MVP

Pequeno o bastante para terminar, testar e publicar. Completo o bastante para alguém usar de verdade.

| # | Funcionalidade | Descrição |
|---|---|---|
| 1 | Autenticação e perfil | Cadastro, login, logout e isolamento dos dados por usuário |
| 2 | Receitas e despesas | Criar, editar, consultar e excluir movimentações |
| 3 | Categorias e orçamento | Limites mensais por categoria e acompanhamento do consumo |
| 4 | Contas recorrentes | Receitas e despesas futuras, com vencimentos |
| 5 | Dashboard financeiro | Saldo registrado, receitas, despesas, compromissos e gráficos mensais |
| 6 | Projeção financeira | Evolução estimada do saldo com base nas movimentações futuras |
| 7 | Testes e publicação | Testes automatizados, ambiente de produção e documentação |

### Fora do MVP

- Integração automática com bancos (Open Finance)
- Importação automática de transações bancárias
- IA generativa para dar conselhos financeiros
- Gestão de investimentos e recomendação de ativos
- Aplicativo mobile nativo
- Compartilhamento de finanças entre famílias
- Várias contas por usuário (no MVP, uma única conta implícita)

Esses itens aumentam a complexidade técnica, de segurança ou regulatória. O MVP precisa funcionar muito bem só com dados inseridos manualmente.

---

## 6. Requisitos

### 6.1 Requisitos funcionais

**Autenticação e perfil (AUTH)**

- `AUTH-01` O usuário pode se cadastrar com e-mail e senha.
- `AUTH-02` O usuário pode fazer login e logout.
- `AUTH-03` Cada usuário acessa apenas os próprios dados.
- `AUTH-04` O usuário define `locale` (`en` / `pt-BR`), `currency` e saldo inicial.

**Movimentações (TRX)**

- `TRX-01` Criar uma movimentação (tipo, valor, data, categoria, descrição, status).
- `TRX-02` Editar e excluir uma movimentação.
- `TRX-03` Listar movimentações com filtros (período, categoria, tipo, status) e paginação.
- `TRX-04` Toda movimentação é `planned` (prevista) ou `posted` (realizada).

**Categorias e orçamentos (CAT / BUD)**

- `CAT-01` Categorias do sistema disponíveis por padrão (chaves traduzíveis).
- `CAT-02` O usuário pode criar, editar e arquivar categorias próprias.
- `BUD-01` Definir limite mensal por categoria.
- `BUD-02` Mostrar consumo x limite (gasto, restante, percentual).

**Recorrências (REC)**

- `REC-01` Criar regras recorrentes (receita ou despesa) com frequência e dia de vencimento.
- `REC-02` Editar ou encerrar uma regra.
- `REC-03` O sistema gera ocorrências previstas a partir das regras (calculadas na hora, ver ADR-001).
- `REC-04` Editar ou pular uma ocorrência isolada sem alterar a regra.

**Dashboard (DSH)**

- `DSH-01` Mostrar saldo atual, receitas e despesas do mês.
- `DSH-02` Mostrar o safe-to-spend com a data de horizonte e a explicação.
- `DSH-03` Mostrar compromissos próximos (contas a vencer).
- `DSH-04` Mostrar gráficos mensais (receitas x despesas, gastos por categoria).
- `DSH-05` Mostrar alertas ativos.

**Insights e alertas (INS / ALT)**

- `INS-01` Comparar categorias entre dois períodos e listar as maiores variações relevantes.
- `ALT-01` Gerar alertas por tipo (ver [Regras de negócio](#8-regras-de-negócio)).

**Projeção (PRJ)**

- `PRJ-01` Calcular o saldo diário projetado para uma janela escolhida.
- `PRJ-02` Indicar a primeira data em que o saldo fica abaixo de zero.
- `PRJ-03` Sempre listar as premissas usadas.

**Internacionalização (I18N)**

- `I18N-01` A interface pode alternar entre inglês e português a qualquer momento.
- `I18N-02` Valores, datas e números seguem o idioma selecionado.
- `I18N-03` A escolha fica salva no perfil do usuário.

### 6.2 Requisitos não funcionais

- **Correção:** dinheiro guardado em centavos inteiros. Nada de ponto flutuante.
- **Segurança:** senhas com hash, cookies httpOnly, validação de entrada, rate limiting na autenticação.
- **Desempenho:** dashboard responde em menos de 500 ms para um usuário típico (alguns milhares de transações).
- **Acessibilidade:** contraste WCAG AA, navegação completa por teclado, HTML semântico.
- **Responsividade:** funciona bem a partir de telas de 360 px.
- **Manutenibilidade:** código modular, tipado de ponta a ponta, schemas compartilhados.
- **Testabilidade:** regras de negócio em funções puras com testes unitários.
- **Observabilidade:** logs estruturados e endpoint de health check.
- **Privacidade:** coletar o mínimo de dados, permitir exportar e excluir a conta (atento à LGPD).

---

## 7. Glossário do domínio

Use exatamente estes termos no código, na API, no banco e nas chaves da interface.

| Termo | Definição |
|---|---|
| **Transaction** | Movimentação de dinheiro, `income` ou `expense`, com status `planned` ou `posted` |
| **Posted** | Já aconteceu; entra no saldo atual |
| **Planned** | Esperada no futuro; entra apenas nas previsões |
| **RecurringRule** | Regra que gera transações previstas (aluguel, salário, assinatura) |
| **Occurrence** | Transação prevista gerada por uma RecurringRule |
| **Category** | Classificação da transação; do sistema (chave traduzível) ou criada pelo usuário |
| **Budget** | Limite mensal de gastos de uma categoria |
| **Balance** | Saldo inicial + receitas realizadas − despesas realizadas |
| **Horizon date** | Data até onde o safe-to-spend é calculado |
| **Safe-to-spend** | Dinheiro livre para gastos variáveis até a data de horizonte |
| **Projection** | Saldo estimado dia a dia, com premissas explícitas |
| **Insight** | Explicação gerada sobre uma mudança relevante nos gastos |
| **Alert** | Notificação contextualizada (`type` + `params`), nunca texto traduzido |

---

## 8. Regras de negócio

Escreva a regra em texto, com exemplo numérico, e só depois transforme cada exemplo em teste.

### 8.1 Safe-to-spend

```
safeToSpend = balance + incomeUntilHorizon - expensesUntilHorizon
```

- `balance`: saldo atual (hoje)
- `incomeUntilHorizon`: receitas previstas com data antes do horizonte
- `expensesUntilHorizon`: despesas previstas com data até o horizonte
- `horizonDate`: onde o cálculo termina

Os itens previstos são as transações `planned` gravadas, inclusive as vencidas, e as ocorrências de regras recorrentes de hoje em diante. Uma ocorrência passada não é contada, e uma já marcada como realizada deixa de ser prevista (ver [ADR-001](adr/001-recurring-occurrences.md)). A próxima receita cadastrada é a primeira com data depois de hoje.

**Data de horizonte**

- Se existe uma próxima receita cadastrada, o horizonte é o dia **anterior** a ela.
- Se não existe, o horizonte é o **último dia do próximo mês**.
- A interface precisa informar qual caso se aplica: *"Calculado até 31/12, porque não há receita cadastrada depois dessa data."*

**Casos (viram os primeiros testes)**

| Caso | balance | receitas até o horizonte | despesas até o horizonte | resultado |
|---|---|---|---|---|
| A. Próxima receita cadastrada (salário dia 30, hoje é dia 10) | 900 | 0 | 600 | **300** |
| B. Sem receita cadastrada | 2.200 | 0 | 2.000 (1.000 deste mês + 1.000 do próximo) | **200** |
| C. Despesas maiores que o saldo | 500 | 0 | 900 | **−400** |

**Regras**

- Resultado negativo é **mostrado como negativo** (−400), com a mensagem *"Faltam R$ 400 para cobrir suas contas até DATA"*.
- Versão 2 (fora do MVP): descontar do safe-to-spend o que resta do orçamento de cada categoria.

### 8.2 Projeção

- Série diária de hoje até o fim da janela escolhida, partindo do saldo atual.
- Cada dia aplica as transações previstas daquela data.
- Retorna `firstNegativeDate` (ou `null`).
- Retorna uma lista `assumptions`: quais regras entraram, a janela usada e o aviso de que contas não registradas não estão incluídas.
- Vencimento no dia 31 em meses mais curtos: usar o **último dia do mês**.
- Vencimento em fim de semana: manter a data cadastrada (sem ajuste automático no MVP).

### 8.3 Insights ("por que estou gastando mais?")

- Comparar a mesma categoria entre o período atual e o anterior.
- O período anterior de um que começa no dia 1º e fica dentro de um mês são os mesmos dias do mês anterior (um mês inteiro contra o mês inteiro). Qualquer outro é comparado com a mesma quantidade de dias imediatamente antes.
- Gasto em uma categoria sem nada antes, acima de R$ 50, é relevante e aparece como novo, sem porcentagem.
- Um aumento é *relevante* quando é **maior que 15% e maior que R$ 50** (limiares são constantes, fáceis de ajustar).
- Retornar as principais transações que contribuíram em cada categoria relevante.

### 8.4 Alertas

| Tipo | Quando dispara |
|---|---|
| `BALANCE_BELOW_ZERO` | A projeção fica negativa dentro da janela |
| `BUDGET_NEAR_LIMIT` | Uma categoria chega a 80% do limite mensal |
| `BUDGET_EXCEEDED` | Uma categoria passa de 100% do limite |
| `BILL_DUE_SOON` | Uma despesa prevista vence em até 3 dias |
| `NO_UPCOMING_INCOME` | Não há receita prevista cadastrada para o próximo mês |

Alertas são retornados como `{ type, severity, params }`. O frontend faz a tradução.

### 8.5 Outras regras

- Dinheiro: centavos inteiros (`amountCents`), sempre positivos; o sinal vem do `type`.
- Datas: datas puras de calendário (`YYYY-MM-DD`), sem fuso. Fuso só em timestamps de auditoria.
- Moeda e idioma são configurações separadas. O MVP suporta BRL, mas já guarda `currency` desde o início.
- Não é permitido excluir categoria que tenha transações; arquive.

---

## 9. Modelo de dados (rascunho)

```
User
  id, email, passwordHash, locale, currency,
  openingBalanceCents, createdAt, updatedAt

Category
  id, userId (nulo para categorias do sistema), key (nulo), name (nulo),
  archivedAt, createdAt

Transaction
  id, userId, categoryId, type (income | expense),
  amountCents, date, description,
  status (planned | posted),
  recurringRuleId (nulo), createdAt, updatedAt

Budget
  id, userId, categoryId, month (YYYY-MM), limitCents
  único (userId, categoryId, month)

RecurringRule
  id, userId, categoryId, type, amountCents, description,
  frequency (monthly | weekly | yearly), dueDay, startDate, endDate (nulo)
```

**Observações**

- Indexar `Transaction` em `(userId, date)` e `(userId, status, date)`.
- Toda consulta filtra por `userId` (isolamento).
- Categorias do sistema têm `key` (ex.: `FOOD`) e não têm `name`; categorias do usuário têm `name` e não têm `key`.
- As ocorrências são calculadas na hora, sem materialização (ver [ADR-001](adr/001-recurring-occurrences.md)).

---

## 10. Desenho da API (rascunho)

REST, JSON, prefixo `/api/v1`. O contrato completo será escrito em OpenAPI.

| Área | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` |
| Perfil | `PATCH /me` (locale, currency, saldo inicial) |
| Transações | `GET/POST /transactions`, `GET/PATCH/DELETE /transactions/:id` |
| Categorias | `GET/POST /categories`, `PATCH /categories/:id` |
| Orçamentos | `GET /budgets?month=`, `PUT /budgets/:categoryId/:month` |
| Recorrências | `GET/POST /recurring-rules`, `PATCH/DELETE /recurring-rules/:id`, `POST /recurring-rules/:id/occurrences/:originalDate/post` |
| Dashboard | `GET /dashboard/summary`, `GET /dashboard/safe-to-spend` |
| Insights | `GET /insights?from=&to=` |
| Projeção | `GET /projection?days=` |
| Alertas | `GET /alerts` |

**Convenções**

- A API **nunca devolve texto traduzido**, só códigos e parâmetros.
- Formato de erro:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input",
    "details": [{ "field": "amountCents", "code": "MUST_BE_POSITIVE" }]
  }
}
```

- `message` é para desenvolvedores; o frontend traduz pelo `code`.
- Paginação: `?page=&pageSize=`. Datas em `YYYY-MM-DD`. Valores em centavos.
- Validação com zod, schemas compartilhados via `packages/shared`.

---

## 11. Internacionalização

- **Idiomas:** `en` (padrão) e `pt-BR`.
- **Biblioteca:** `react-i18next`, com `en.json` e `pt-BR.json`.
- **Convenção de chaves:** `feature.element.property`, ex.: `dashboard.safeToSpend.title`.
- **Formatação:** `Intl.NumberFormat` (moeda) e `Intl.DateTimeFormat` (datas). Nunca formatar na mão.
- **Backend:** devolve apenas códigos e parâmetros (alertas, erros, insights).
- **Categorias:** as do sistema guardam uma chave (`FOOD`) traduzida no frontend; as criadas pelo usuário mantêm o texto digitado.
- **Preferência:** `locale` no perfil, detectado pelo navegador no primeiro acesso e alterável por um botão no cabeçalho.
- **Plurais:** usar as regras de plural do i18next, nunca concatenar texto.
- **Verificação no CI:** um script que falha se `en.json` e `pt-BR.json` tiverem chaves diferentes.

---

## 12. Arquitetura e stack

**Monólito modular:** frontend e backend separados, uma única API e um único banco. Sem microsserviços.

| Camada | Escolha |
|---|---|
| Frontend | React + TypeScript (Vite) |
| Estado / dados | TanStack Query (estado do servidor) |
| Rotas | React Router |
| Formulários e validação | React Hook Form + zod |
| Gráficos | Recharts |
| i18n | react-i18next |
| Backend | Node.js + TypeScript (NestJS sugerido; Express como alternativa) |
| ORM | Prisma |
| Banco | PostgreSQL |
| Testes | Vitest (unitário/integração), Playwright (poucos fluxos E2E) |
| Ambiente | Docker Compose para desenvolvimento local |
| CI | GitHub Actions (lint, typecheck, testes, build) |

**Módulos do backend:** `auth`, `users`, `transactions`, `categories`, `budgets`, `recurring`, `dashboard`, `insights`, `alerts`, `projection`.

**Regra de design:** a lógica de negócio (safe-to-spend, projeção, insights) fica em **funções puras** numa camada `domain`, sem acesso ao banco. Os services buscam os dados e chamam essas funções. Assim as regras ficam muito fáceis de testar.

**Monorepo (pnpm workspaces)**

```
clearpocket/
├─ apps/
│  ├─ api/            # backend Node + TS
│  └─ web/            # frontend React + TS
├─ packages/
│  └─ shared/         # schemas zod, tipos compartilhados, constantes
├─ docs/
│  ├─ adr/            # registros de decisão de arquitetura
│  ├─ openapi.yaml
│  └─ i18n-guide.md
├─ docker-compose.yml
├─ CLEARPOCKET.md     # documento do projeto (inglês)
├─ CLEARPOCKET.pt-BR.md
└─ README.md
```

---

## 13. Segurança

- Senhas com hash argon2 (ou bcrypt).
- Sessão no servidor identificada por cookie **httpOnly, Secure e SameSite**, com token CSRF em header (ver [ADR-003](adr/003-session-strategy.md)).
- Autorização em toda rota e toda consulta filtrada por `userId`.
- Validação de entrada em todos os endpoints (zod).
- Rate limiting no login e no cadastro.
- Headers de segurança (helmet) e CORS restritivo.
- Nenhum dado sensível nos logs.
- Segredos só em variáveis de ambiente, nunca no repositório.
- Exclusão de conta e exportação de dados (LGPD).

---

## 14. Estratégia de testes

- **Unitários:** todas as funções de domínio (safe-to-spend, projeção, insights, alertas, geração de recorrências). Escreva o teste primeiro (TDD) a partir dos casos numéricos da [seção 8](#8-regras-de-negócio).
- **Integração:** rotas da API contra um PostgreSQL de teste (via Docker), cobrindo autenticação, isolamento entre usuários e cada CRUD.
- **E2E:** 2 a 3 fluxos críticos (cadastro → adicionar transação → ver dashboard; trocar idioma).
- **Casos de borda:** dia 31 em meses curtos, ano bissexto, virada de mês, sem receita cadastrada, saldo negativo, conta vazia, regra excluída com ocorrências existentes.
- **Meta de cobertura:** alta em `domain`, pragmática no resto.
- **CI:** tudo isso roda a cada pull request.

---

## 15. Design system

### 15.1 Paleta

O app é escuro em todas as telas, com a versão escura da logo.

| Papel | Hex | Uso |
|---|---|---|
| **Fundo** | `#24211D` | Painel do app, sobre um degradê escuro |
| **Superfície** | `#2F2B25` | Cards, painéis, diálogos |
| **Destaque** | `#FA8112` | Botões primários, item ativo do menu, realces, série principal dos gráficos |
| **Texto** | `#FAF3E1` | Texto, títulos, ícones |

### 15.2 Tokens CSS

```css
:root {
  --color-bg: #24211D;
  --color-surface: #2F2B25;         /* cards, painéis, diálogos */
  --color-field: #3A352E;           /* inputs */
  --color-text: #FAF3E1;
  --color-text-muted: #C9C0AB;      /* texto secundário */
  --color-border: #453F36;          /* apenas divisórias decorativas */
  --color-border-strong: #9A8F77;   /* bordas dos controles de formulário */

  --color-accent: #FA8112;
  --color-accent-hover: #FF9A33;
  --color-on-accent: #222222;       /* texto sobre o destaque */
  --color-accent-text: #FF9A33;     /* laranja usado como texto ou link */

  --color-positive: #8FD6A8;        /* receitas, saldo positivo */
  --color-negative: #FFB4AB;        /* despesas, saldo negativo, erros */
}
```

### 15.3 Acessibilidade (importante)

- Os pares de texto precisam atingir o WCAG AA; `pnpm contrast:check` verifica isso.
- Sobre preenchimentos laranja, use **texto escuro** (`#222222`), não branco nem creme.
- Nunca dependa só da cor para transmitir significado: combine positivo/negativo com sinal (+/−) e ícone ou rótulo.
- Mantenha um anel de foco visível (contorno de 2 px na cor do texto, com offset).

### 15.4 Direção visual

- Quente, calma e amigável: finanças sem aquele visual corporativo intimidador.
- Um painel arredondado com barra lateral (logo, conta, menu) e conteúdo em uma grade de cards arredondados (20 px), com bordas no lugar de sombras dentro dele.
- Tipografia: uma sans-serif legível (ex.: Inter ou DM Sans), com números tabulares para dinheiro (`font-variant-numeric: tabular-nums`).
- Safe-to-spend grande e em destaque no dashboard, como foco principal.
- Valores negativos em `--color-negative` com sinal de menos explícito.

### 15.5 Componentes principais

Button (primário, secundário, ghost) · Card · Input / Select / DatePicker / MoneyInput · Badge (status) · Barra de progresso (orçamentos) · Banner de alerta · Wrapper de gráfico · Estado vazio · Seletor de idioma · Navegação (sidebar no desktop, barra inferior no mobile).

### 15.6 Telas (MVP)

1. Login / Cadastro
2. Dashboard (safe-to-spend, resumo, contas a vencer, gráficos, alertas)
3. Transações (lista, filtros, modal de criar/editar)
4. Categorias (lista do sistema; criar, renomear, arquivar e restaurar as próprias)
5. Orçamentos (por categoria, seletor de mês)
6. Recorrências
7. Projeção (gráfico, primeira data negativa, premissas)
8. Insights
9. Configurações (idioma, moeda, saldo inicial, exclusão de conta)

---

## 16. Roadmap

Fatias verticais, cada uma entregue de ponta a ponta (banco → API → UI → testes).

| Fase | Fatia | Resultado |
|---|---|---|
| 0 | Fundação | Monorepo, Docker, CI, lint, docs base, esqueleto de i18n |
| 1 | Auth | Cadastro, login, logout, rotas protegidas, troca de idioma |
| 2 | Transações | CRUD, filtros, categorias (sistema + próprias) |
| 3 | Orçamentos | Limites por categoria e consumo |
| 4 | Recorrências | Regras, ocorrências, transações previstas |
| 5 | Dashboard | Saldo, safe-to-spend, gráficos, alertas |
| 6 | Projeção e insights | Previsão diária, premissas, comparações |
| 7 | Lançamento | Testes E2E, deploy, README, dados de demonstração, testes com usuários |

**Definição de pronto (por fatia):** testes passando, tipos sem erro, os dois idiomas traduzidos, acessibilidade verificada, docs atualizadas.

---

## 17. Decisões em aberto e ADRs

Escreva um ADR curto (contexto, decisão, consequências) para cada uma.

| ADR | Decisão | Observações |
|---|---|---|
| 001 | Materializar as ocorrências recorrentes ou calcular na hora | [Calcular na hora](adr/001-recurring-occurrences.md) |
| 002 | NestJS ou Express | [Express](adr/002-api-framework.md) |
| 003 | Estratégia de sessão | [Sessão no servidor com token CSRF em header](adr/003-session-strategy.md) |
| 004 | Dinheiro em centavos inteiros | Já decidido |
| 005 | Datas como datas puras de calendário | Já decidido |
| 006 | Backend devolve códigos, frontend traduz | Já decidido |
| 007 | Hospedagem | Front (host estático) + API + PostgreSQL gerenciado; escolher plano gratuito ou barato |
| 008 | Limiares dos insights | Começar com 15% e R$ 50, ajustar com dados reais |

---

## 18. Métricas de sucesso

Para a pesquisa com usuários e a validação do MVP:

- Tempo até o primeiro número útil (cadastro → ver o safe-to-spend) abaixo de 5 minutos.
- Pelo menos 70% dos usuários de teste dizem que entenderam o safe-to-spend sem ajuda.
- Usuários registram pelo menos 10 transações na primeira semana.
- Usuários voltam pelo menos 3 vezes nas 2 primeiras semanas.
- Qualitativa: "O alerta ou insight mudou alguma decisão que você ia tomar?"

---

## 19. Checklist antes de codar

- [ ] Conferir disponibilidade do nome: domínio, GitHub, npm e busca de marca no INPI
- [ ] Product brief de uma página
- [ ] User stories com critérios de aceite para os 7 requisitos do MVP
- [ ] ERD finalizado
- [x] Contrato OpenAPI das primeiras fatias
- [x] ADRs 001, 002 e 003 escritos
- [ ] Guia de i18n com as convenções de chaves
- [ ] Design tokens definidos em código
- [ ] Repositório criado com a estrutura do monorepo e CI
- [ ] Casos de teste da seção 8 escritos como testes que falham