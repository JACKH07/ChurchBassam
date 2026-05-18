import path from "path";
import { config as loadEnv } from "dotenv";
import * as bcrypt from "bcryptjs";
import * as fs from "fs";
import * as XLSX from "xlsx";
import { PrismaClient } from "@prisma/client";
import {
  parseWorkbookRows,
  upsertFidelesFromRows,
} from "../src/services/excelFidele";
import {
  COMMUNAUTES_ZONES,
  normalizeCommunauteZone,
} from "../src/constants/communautes";

loadEnv({ path: path.resolve(__dirname, "..", ".env") });

const prisma = new PrismaClient();

/** Littéraux alignés sur l’enum Prisma `TypeDepartement` (pas d’import enum pour l’IDE) */
const DEPARTEMENTS = [
  { nom: "Culte & Louange", type: "CULTE_LOUANGE" },
  { nom: "Jeunesse / Flambeaux", type: "JEUNESSE" },
  { nom: "Femmes (AFECMACI)", type: "FEMMES" },
  { nom: "Hommes", type: "HOMMES" },
  { nom: "Intercession", type: "INTERCESSION" },
  { nom: "Évangélisation", type: "EVANGELISATION" },
  { nom: "Entretien du temple", type: "ENTRETIEN" },
  { nom: "Enseignement", type: "ENSEIGNEMENT" },
  { nom: "Diaconie", type: "DIACONIE" },
  { nom: "Administration", type: "ADMINISTRATION" },
  { nom: "Communication", type: "COMMUNICATION" },
] as const;

async function syncCommunautes(prisma: PrismaClient) {
  for (const nom of COMMUNAUTES_ZONES) {
    await prisma.zone.upsert({
      where: { nom },
      create: { nom },
      update: {},
    });
  }

  const fideles = await prisma.fidele.findMany({
    where: { zone: { not: null } },
    select: { id: true, zone: true },
  });
  for (const f of fideles) {
    if (!f.zone) continue;
    const official = normalizeCommunauteZone(f.zone);
    if (official && official !== f.zone) {
      await prisma.fidele.update({
        where: { id: f.id },
        data: { zone: official },
      });
    }
  }

  const users = await prisma.user.findMany({
    where: { communauteZone: { not: null } },
    select: { id: true, communauteZone: true },
  });
  for (const u of users) {
    if (!u.communauteZone) continue;
    const official = normalizeCommunauteZone(u.communauteZone);
    if (official && official !== u.communauteZone) {
      await prisma.user.update({
        where: { id: u.id },
        data: { communauteZone: official },
      });
    }
  }

  const obsolete = await prisma.zone.findMany({
    where: { nom: { notIn: [...COMMUNAUTES_ZONES] } },
  });
  for (const z of obsolete) {
    const official = normalizeCommunauteZone(z.nom);
    if (official) {
      await prisma.fidele.updateMany({
        where: { zone: z.nom },
        data: { zone: official },
      });
      await prisma.user.updateMany({
        where: { communauteZone: z.nom },
        data: { communauteZone: official },
      });
    }
    await prisma.zone.delete({ where: { id: z.id } }).catch(() => {
      console.warn(`Zone obsolète non supprimée : ${z.nom}`);
    });
  }
}

async function seedDemoFideles(count: number) {
  const year = new Date().getFullYear();
  const zones = [...COMMUNAUTES_ZONES];
  for (let i = 1; i <= count; i++) {
    const code = `CMA-GB-${year}-${String(i).padStart(5, "0")}`;
    await prisma.fidele.upsert({
      where: { codeMembre: code },
      create: {
        codeMembre: code,
        nomPrenoms: `Membre démo ${i}`,
        genre: i % 2 === 0 ? "F" : "M",
        zone: zones[i % 2],
        estBaptise: i % 3 !== 0,
        estActif: true,
        contact: `0${String(100000000 + i).slice(-9)}`,
      },
      update: {},
    });
  }
}

async function main() {
  const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD || "***SECRET-RETIRE***", 10);
  const pasteurEmail = process.env.PASTEUR_EMAIL || "pasteur@churchbassam.cma";
  const superAdminEmail = process.env.SUPER_ADMIN_EMAIL || "superadmin@churchbassam.cma";

  await prisma.user.upsert({
    where: { email: pasteurEmail },
    create: {
      email: pasteurEmail,
      password: hash,
      role: "PASTEUR",
      isActive: true,
    },
    update: { password: hash, role: "PASTEUR", isActive: true },
  });

  await prisma.user.upsert({
    where: { email: superAdminEmail },
    create: {
      email: superAdminEmail,
      password: hash,
      role: "SUPER_ADMIN",
      isActive: true,
    },
    update: { password: hash, role: "SUPER_ADMIN", isActive: true },
  });

  // Rétrocompatibilité : ancien e-mail admin → pasteur
  await prisma.user.upsert({
    where: { email: "admin@churchbassam.cma" },
    create: {
      email: "admin@churchbassam.cma",
      password: hash,
      role: "PASTEUR",
      isActive: true,
    },
    update: { password: hash, role: "PASTEUR", isActive: true },
  });

  for (const d of DEPARTEMENTS) {
    await prisma.departement.upsert({
      where: { nom: d.nom },
      create: d,
      update: { type: d.type },
    });
  }

  await syncCommunautes(prisma);

  const existingInfo = await prisma.egliseInfo.findFirst();
  if (!existingInfo) {
    await prisma.egliseInfo.create({
      data: {
        nom: "Communauté Missionnaire et Apostolique — Grand-Bassam",
        adresse: "Grand-Bassam, Côte d'Ivoire",
      },
    });
  }

  const cliExcel = process.argv[2];
  const excelCandidates = [
    cliExcel ? path.resolve(cliExcel) : "",
    process.env.EXCEL_IMPORT_PATH || "",
    path.join(__dirname, "data", "IDENTIFICATION.xlsx"),
    path.join(process.cwd(), "IDENTIFICATION.xlsx"),
  ].filter(Boolean);

  let imported = false;
  for (const p of excelCandidates) {
    if (p && fs.existsSync(p)) {
      const wb = XLSX.readFile(p);
      const rows = parseWorkbookRows(wb);
      const year = new Date().getFullYear();
      const r = await upsertFidelesFromRows(prisma, rows, year);
      console.log(`Import Excel ${p}: ${rows.length} lignes, créés ${r.created}, MAJ ${r.updated}`);
      imported = true;
      break;
    }
  }

  if (!imported) {
    const existing = await prisma.fidele.count();
    if (existing === 0) {
      await seedDemoFideles(132);
      console.log(
        "Aucun fichier IDENTIFICATION.xlsx trouvé : 132 fidèles de démonstration créés. Placez le fichier dans backend/prisma/data/IDENTIFICATION.xlsx pour un import réel."
      );
    } else {
      console.log("Fidèles déjà présents, import Excel ignoré.");
    }
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
