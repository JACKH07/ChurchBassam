import path from "path";
import { config as loadEnv } from "dotenv";
import * as fs from "fs";
import * as XLSX from "xlsx";
import { PrismaClient } from "@prisma/client";
import {
  parseWorkbookRows,
  upsertFidelesFromRows,
} from "../src/services/excelFidele";
import { invalidateFideleStatsCache } from "../src/controllers/fideleController";

loadEnv({ path: path.resolve(__dirname, "..", ".env") });

const prisma = new PrismaClient();

async function main() {
  const file = process.argv[2];
  if (!file || !fs.existsSync(file)) {
    console.error("Usage: npx tsx scripts/import-excel.ts <fichier.xlsx>");
    process.exit(1);
  }
  const wb = XLSX.readFile(path.resolve(file));
  const rows = parseWorkbookRows(wb);
  const year = new Date().getFullYear();
  const r = await upsertFidelesFromRows(prisma, rows, year);
  invalidateFideleStatsCache();
  console.log(
    `Import ${file}: ${rows.length} lignes traitées, créés ${r.created}, mis à jour ${r.updated}`
  );
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    if (String(e?.message ?? e).includes("Authentication failed")) {
      console.error(
        "\n→ Vérifiez DATABASE_URL dans backend/.env (utilisateur MySQL valide).\n" +
          "  Voir prisma/sql/create-mysql-user.sql ou : docker compose up -d db\n"
      );
    }
    prisma.$disconnect();
    process.exit(1);
  });
