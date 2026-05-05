import path from "node:path";
import { config } from "dotenv";
import { defineConfig, env } from "prisma/config";

// Toujours charger .env depuis la racine du package backend
config({ path: path.join(__dirname, ".env") });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
