import path from "path";
import { config as loadEnv } from "dotenv";
import * as bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

loadEnv({ path: path.resolve(__dirname, "..", ".env") });

const prisma = new PrismaClient();

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@churchbassam.cma";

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
  await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    create: {
      email: ADMIN_EMAIL,
      password: hash,
      role: "SUPER_ADMIN",
    },
    update: { password: hash },
  });

  console.log(`Mot de passe enregistré pour ${ADMIN_EMAIL} (SUPER_ADMIN).`);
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
