import path from "path";
import { config as loadEnv } from "dotenv";
import * as bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

loadEnv({ path: path.resolve(__dirname, "..", ".env") });

const prisma = new PrismaClient();

const pasteurEmail = process.env.PASTEUR_EMAIL || "pasteur@churchbassam.com";
const superAdminEmail = process.env.SUPER_ADMIN_EMAIL || "superadmin@churchbassam.com";

async function upsertUser(email: string, role: "PASTEUR" | "SUPER_ADMIN", hash: string) {
  await prisma.user.upsert({
    where: { email },
    create: { email, password: hash, role, isActive: true },
    update: { password: hash, role, isActive: true },
  });
}

async function main() {
  const plain =
    process.argv[2]?.trim() || process.env.ADMIN_PASSWORD || "";
  if (!plain) {
    console.error(
      "Usage : npm run db:set-admin-password -- <motDePasse>\n" +
        "   ou définissez ADMIN_PASSWORD dans backend/.env puis : npm run db:set-admin-password"
    );
    process.exit(1);
  }

  const hash = await bcrypt.hash(plain, 10);
  await upsertUser(pasteurEmail, "PASTEUR", hash);
  await upsertUser(superAdminEmail, "SUPER_ADMIN", hash);
  await upsertUser("admin@churchbassam.cma", "PASTEUR", hash);

  console.log(`Mots de passe enregistrés (${plain ? "hash appliqué" : ""}) :`);
  console.log(`  Pasteur        : ${pasteurEmail}`);
  console.log(`  Super admin    : ${superAdminEmail}`);
  console.log(`  (legacy)       : admin@churchbassam.cma → PASTEUR`);
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    if (String(e?.message ?? e).includes("Authentication failed")) {
      console.error(
        "\n→ Base inaccessible : vérifiez DATABASE_URL dans .env\n"
      );
    }
    prisma.$disconnect();
    process.exit(1);
  });
