# Sistema de Chamados (Full-Stack)

Aplicação full-stack de gestão de chamados de suporte com autenticação JWT, controlo de acesso por perfil (`USER` e `ADMIN`), filtros por estado/prioridade e comentários por chamado.

## Tecnologias

- **Backend (`api-chamados`):** Node.js, Express, Prisma 7 (`@prisma/adapter-pg`), PostgreSQL (Neon), JWT (`jsonwebtoken`), `bcryptjs` e `cors`
- **Frontend (`front-chamados`):** React e Vite

## Como executar localmente

### 1. Backend
```bash
cd api-chamados
npm install
# Configure DATABASE_URL e JWT_SECRET no arquivo .env
npx prisma generate
node server.js