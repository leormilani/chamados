import "dotenv/config";

const globalAny = globalThis as {
  process?: { env?: Record<string, string | undefined> };
};

export default {
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: globalAny.process?.env?.DATABASE_URL,
  },
};