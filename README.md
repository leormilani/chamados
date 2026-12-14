# Sistema de Chamados (Help Desk Full-Stack)

Aplicação full-stack para abertura, acompanhamento, filtragem e gerenciamento de chamados de suporte técnico, com autenticação JWT, controle de permissões (`USER` e `ADMIN`), comentários por chamado e persistência em banco de dados PostgreSQL.

## Links em Produção

- **Frontend (Vercel):** https://chamados-tau.vercel.app
- **API Backend (Render):** https://chamados-jvd8.onrender.com

> **Nota:** A API está hospedada no plano gratuito do Render. Caso o servidor esteja inativo, a primeira requisição pode levar cerca de 30 a 50 segundos para responder (*cold start*).

---

## Tecnologias Utilizadas

### Frontend (`front-chamados`)
- React + Vite
- JavaScript (ES6+)
- CSS moderno responsivo
- Fetch API com autenticação via `Bearer Token`

### Backend (`api-chamados`)
- Node.js + Express
- Prisma ORM (`7.10.1`) com `@prisma/adapter-pg`
- PostgreSQL (Neon)
- Autenticação com JSON Web Token (`jsonwebtoken`) e hash de senhas com `bcryptjs`

---

## Funcionalidades

- Cadastro e login de usuários com senha criptografada (`bcrypt`) e sessão via JWT.
- Controle de acesso por perfil:
  - **`USER`:** visualiza, edita, comenta e exclui apenas os próprios chamados.
  - **`ADMIN`:** visualiza e gerencia todos os chamados e comentários do sistema.
- Criação de chamados com título, descrição e prioridade (`BAIXA`, `MEDIA`, `ALTA`).
- Atualização de status (`ABERTO`, `EM_ANDAMENTO`, `FECHADO`) e filtros combinados por status e prioridade.
- Adição e remoção de comentários dentro de cada chamado.

---

## Estrutura do Repositório

```text
chamados/
├── api-chamados/        # API REST em Node.js, Express e Prisma
│   ├── prisma/          # Schema e migrations do banco PostgreSQL
│   ├── server.js        # Ponto de entrada e rotas da API
│   └── package.json
└── front-chamados/      # Interface web em React + Vite
    ├── src/
    └── package.json