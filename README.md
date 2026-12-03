# Financy

Aplicação fullstack para gerenciamento de finanças pessoais, permitindo o controle de receitas e despesas, organização de transações por categorias e acompanhamento de indicadores financeiros.

O projeto é dividido em:

- **backend** → API GraphQL.
- **frontend** → Aplicação web SPA.

## Tecnologias

### Backend

- Node.js
- TypeScript
- NestJS
- GraphQL
- Apollo Server
- Prisma ORM
- PostgreSQL
- Zod
- JWT
- Bcrypt
- Docker

### Frontend

- React
- TypeScript
- Vite
- Apollo Client
- React Router
- Tailwind CSS
- shadcn/ui
- React Hook Form
- Zod
- Lucide React

## Funcionalidades

### Backend

- Cadastro e autenticação de usuários
- Isolamento de dados por usuário
- CRUD de transações
- CRUD de categorias
- Pesquisa, filtros e paginação
- Cálculo de indicadores financeiros
- Gerenciamento de sessões
- Atualização do perfil
- Validação de dados
- Tratamento de erros
- Testes automatizados

### Frontend

- Login e cadastro de usuários
- Dashboard com indicadores financeiros
- Gerenciamento de receitas e despesas
- Gerenciamento de categorias
- Pesquisa, filtros e paginação de transações
- Modais de cadastro e edição
- Confirmação de exclusão
- Máscara monetária brasileira
- Edição do perfil
- Feedback visual de sucesso e erro
- Loading states
- Empty states
- Responsividade desktop/mobile

## Estrutura do Projeto

```text
.
├── backend
│   ├── src
│   ├── prisma
│   └── test
│
├── frontend
│   └── src
│       ├── app
│       ├── components
│       ├── features
│       ├── layouts
│       ├── lib
│       └── styles
│
└── README.md
```

## Pré-requisitos

- Node.js >= 22.23.5 e < 23
- npm >= 11.21.3 e < 12
- Docker
- Docker Compose v2
- Git

## Clonando o Repositório

```bash
git clone https://github.com/thiallymoura/financy.git
cd financy
```

## Variáveis de Ambiente

Crie os arquivos `.env` nos diretórios `backend` e
`frontend` utilizando os respectivos arquivos
`.env.example` como referência.

### Backend (backend/.env)

```env
NODE_ENV=development
PORT=3333

POSTGRES_USER=financy
POSTGRES_PASSWORD=
POSTGRES_DB=financy
POSTGRES_PORT=5434

DATABASE_URL=postgresql://financy:SUA_SENHA@127.0.0.1:5434/financy?schema=public

JWT_SECRET=

CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:3333
```

Defina uma senha para o PostgreSQL e utilize a mesma
senha na `DATABASE_URL`, codificando caracteres
especiais quando necessário.

Para gerar o `JWT_SECRET`, execute:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

### Frontend (frontend/.env)

```env
VITE_BACKEND_URL=http://127.0.0.1:3333/graphql
```

## Executando o Backend

### 1. Instalar dependências

```bash
cd backend
npm ci --strict-peer-deps
```

### 2. Subir o banco PostgreSQL

Com o Docker em execução e o `.env` configurado:

```bash
docker compose --env-file .env up -d --wait postgres
```

### 3. Executar migrations

```bash
npm run db:migrate:deploy
```

### 4. Gerar o Prisma Client

```bash
npm run db:generate
```

### 5. Rodar o backend

```bash
npm run start:dev
```

API GraphQL:

```text
http://127.0.0.1:3333/graphql
```

## Executando o Frontend

Em outro terminal, a partir da raiz do projeto:

### 1. Instalar dependências

```bash
cd frontend
npm ci --strict-peer-deps
```

### 2. Configurar o .env

```env
VITE_BACKEND_URL=http://127.0.0.1:3333/graphql
```

### 3. Rodar o frontend

```bash
npm run dev
```

Aplicação padrão:

```text
http://localhost:5173
```

Ao acessar a aplicação pela primeira vez, selecione
**Criar conta** para realizar o cadastro.

## API GraphQL

A comunicação entre frontend e backend é realizada
através do endpoint `/graphql`.

### Queries

| Operação             | Descrição                           |
| -------------------- | ----------------------------------- |
| `health`             | Verificar disponibilidade da API    |
| `me`                 | Consultar usuário autenticado       |
| `dashboard`          | Consultar indicadores financeiros   |
| `transactions`       | Listar transações                   |
| `categories`         | Listar categorias                   |
| `categoryStatistics` | Consultar indicadores de categorias |

### Mutations

| Operação            | Descrição         |
| ------------------- | ----------------- |
| `signUp`            | Cadastrar usuário |
| `signIn`            | Realizar login    |
| `signOut`           | Encerrar sessão   |
| `updateProfile`     | Atualizar perfil  |
| `createTransaction` | Criar transação   |
| `updateTransaction` | Editar transação  |
| `deleteTransaction` | Excluir transação |
| `createCategory`    | Criar categoria   |
| `updateCategory`    | Editar categoria  |
| `deleteCategory`    | Excluir categoria |

## Regras de Negócio

- Cada usuário pode acessar somente seus próprios dados.
- Toda transação deve possuir uma categoria válida.
- As transações são classificadas como receitas ou despesas.
- Categorias com transações vinculadas não podem ser excluídas.
- Os valores monetários preservam a precisão decimal.
- Os indicadores financeiros são calculados pelo backend.
- O Dashboard apresenta as cinco transações mais recentes.
- A listagem de transações possui paginação de dez registros por página na interface.
- A autenticação utiliza JWT e cookies HttpOnly.

## Responsividade

O frontend foi desenvolvido seguindo o layout e o
Style Guide do Figma, com adaptação para diferentes
tamanhos de tela.

- Desktop
- Tablet
- Mobile
- Suporte a telas a partir de 320 px

## UX Implementada

- Feedback visual de sucesso e erro
- Loading states
- Empty states
- Máscara monetária brasileira
- Validação de formulários
- Tooltips
- Modais de confirmação
- Bloqueio de submissões duplicadas
- Atualização automática dos indicadores financeiros
- Saudação personalizada no Dashboard

## Testes Automatizados

### Backend

```bash
npm test
```

Os testes de integração utilizam um banco isolado,
`financy_test`, configurado através do arquivo `.env.test`.

Antes de executar, configure `NODE_ENV=test`,
`POSTGRES_DB=financy_test`, `POSTGRES_PORT=5435`
e uma `DATABASE_URL` apontando exclusivamente
para o banco de testes.

```bash
docker compose --env-file .env.test -p financy-test up -d --wait postgres
npm run db:migrate:test
npm run test:e2e
```

O banco de testes não é necessário para a utilização
normal da aplicação.

### Frontend

```bash
npm test
```

### Qualidade de Código

Nos respectivos diretórios:

```bash
npm run lint
npm run format:check
npm run typecheck
```

## Build

### Backend

```bash
npm run build
```

### Frontend

```bash
npm run build
```

## Observações

- O PostgreSQL é executado através do Docker Compose.
- O frontend utiliza `VITE_BACKEND_URL` para integração com a API GraphQL.
- O backend deve estar em execução para utilizar o frontend.
- Os arquivos `.env` não devem ser versionados.
- A configuração do projeto é destinada à execução local.

## Contexto Acadêmico

Projeto desenvolvido como resolução do desafio da
Pós-Graduação Full Stack, aplicando conhecimentos de
desenvolvimento frontend e backend, GraphQL, banco de
dados, autenticação, boas práticas e testes automatizados.
