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
import { ensureTresorierMoisson } from "../src/services/tresorierMoisson";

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

const DEMO_PROFESSIONS = [
  "Enseignant",
  "Commerçant",
  "Fonctionnaire",
  "Infirmier",
  "Étudiant",
  "Artisan",
  "Chauffeur",
  "Informaticien",
  "Agriculteur",
  "Médecin",
];

const DEMO_ACTIVITES = [
  "Louange",
  "Intercession",
  "Jeunesse / Flambeaux",
  "Enseignement",
  "Évangélisation",
  "Diaconie",
  "Femmes (AFECMACI)",
  "Hommes",
  "Entretien du temple",
  "Communication",
];

const DEMO_NOMS = [
  "KOUADIO",
  "KONÉ",
  "TRAORÉ",
  "YAO",
  "AKA",
  "BAMBA",
  "COULIBALY",
  "DIABATÉ",
  "OUATTARA",
  "SILUÉ",
  "ABDON",
  "KOUASSI",
  "N'GUESSAN",
  "GNAHORÉ",
];

const DEMO_PRENOMS_M = [
  "Yao",
  "Kouamé",
  "Hervé",
  "Samuel",
  "Koffi",
  "Jean",
  "Paul",
  "Emmanuel",
  "Serge",
  "Didier",
  "Ibrahim",
  "Moussa",
  "Arsène",
  "Patrick",
];

const DEMO_PRENOMS_F = [
  "Marie",
  "Akissi",
  "Adjoua",
  "Aya",
  "Esther",
  "Ruth",
  "Grace",
  "Mariam",
  "Salimata",
  "Aminata",
  "Fatou",
  "Clarisse",
  "Prisca",
  "Rebecca",
];

function demoNomPrenoms(i: number, genre: "M" | "F"): string {
  const nom = DEMO_NOMS[i % DEMO_NOMS.length];
  const prenoms = genre === "M" ? DEMO_PRENOMS_M : DEMO_PRENOMS_F;
  const prenom = prenoms[Math.floor(i / DEMO_NOMS.length) % prenoms.length];
  return `${nom} ${prenom}`;
}

function isDemoDatasetWhere(year = new Date().getFullYear()) {
  return { codeMembre: { startsWith: `CMA-GB-${year}-` } };
}

async function isOnlyDemoFideles(): Promise<boolean> {
  const total = await prisma.fidele.count();
  if (total === 0) return false;
  const demoCount = await prisma.fidele.count({ where: isDemoDatasetWhere() });
  return demoCount === total;
}

function demoFamille(i: number): string {
  const raw = DEMO_NOMS[i % DEMO_NOMS.length];
  return raw.charAt(0) + raw.slice(1).toLowerCase();
}

function demoFideleExtra(i: number) {
  const month = (i % 12) + 1;
  const day = (i % 28) + 1;
  const birthYear = 1965 + (i % 40);
  return {
    dateNaissance: new Date(birthYear, month - 1, day),
    profession: DEMO_PROFESSIONS[i % DEMO_PROFESSIONS.length],
    activiteReligieuse1: DEMO_ACTIVITES[i % DEMO_ACTIVITES.length],
    activiteReligieuse2:
      i % 3 === 0 ? DEMO_ACTIVITES[(i + 3) % DEMO_ACTIVITES.length] : null,
    famille: demoFamille(i),
    statutMatrimonial: i % 4 === 0 ? "Marié(e)" : i % 4 === 1 ? "Célibataire" : "Marié(e)",
    categorie: i % 5 === 0 ? ("ECOLE_DIMANCHE" as const) : ("ADULTE" as const),
  };
}

/** Complète les champs vides (date de naissance, profession, activités…) pour afficher le tableau de bord. */
async function enrichFidelesMissingFields() {
  const fideles = await prisma.fidele.findMany({
    where: {
      OR: [
        { dateNaissance: null },
        { profession: null },
        { activiteReligieuse1: null },
        { famille: null },
      ],
    },
    select: {
      id: true,
      dateNaissance: true,
      profession: true,
      activiteReligieuse1: true,
      famille: true,
    },
    orderBy: { id: "asc" },
  });
  if (fideles.length === 0) return 0;

  let updated = 0;
  for (let idx = 0; idx < fideles.length; idx++) {
    const f = fideles[idx];
    const extra = demoFideleExtra(f.id);
    const data: Record<string, unknown> = {};
    if (!f.dateNaissance) data.dateNaissance = extra.dateNaissance;
    if (!f.profession?.trim()) data.profession = extra.profession;
    if (!f.activiteReligieuse1?.trim() || f.activiteReligieuse1 === "/") {
      data.activiteReligieuse1 = extra.activiteReligieuse1;
    }
    if (!f.famille?.trim()) data.famille = extra.famille;
    if (Object.keys(data).length === 0) continue;
    await prisma.fidele.update({ where: { id: f.id }, data });
    updated++;
  }
  return updated;
}

/** Répartition démo : Grand-Bassam majoritaire, Yaou — jamais Modeste (import Excel réel). */
function demoZoneForIndex(i: number, total: number): (typeof COMMUNAUTES_ZONES)[number] {
  const grandBassamCount = Math.round(total * (94 / 132));
  return i <= grandBassamCount ? "GRAND BASSAM" : "YAOU";
}

/** Répartit les fidèles démo entre Grand-Bassam et Yaou. */
async function rebalanceDemoZonesIfNeeded() {
  if (!(await isOnlyDemoFideles())) return 0;

  // Toute affectation Modeste erronée sur démo → Grand-Bassam
  await prisma.fidele.updateMany({
    where: { zone: "MODESTE" },
    data: { zone: "GRAND BASSAM" },
  });

  const fideles = await prisma.fidele.findMany({
    orderBy: { id: "asc" },
    select: { id: true },
  });
  const n = fideles.length;
  for (let idx = 0; idx < n; idx++) {
    await prisma.fidele.update({
      where: { id: fideles[idx].id },
      data: { zone: demoZoneForIndex(idx + 1, n) },
    });
  }
  return fideles.length;
}

/** Remplace les noms « Membre démo N » par des noms réalistes. */
async function renameDemoFidelesIfNeeded() {
  if (!(await isOnlyDemoFideles())) return 0;

  const fideles = await prisma.fidele.findMany({
    where: { nomPrenoms: { startsWith: "Membre démo" } },
    orderBy: { codeMembre: "asc" },
    select: { id: true, genre: true, codeMembre: true },
  });
  if (fideles.length === 0) return 0;

  let updated = 0;
  for (let idx = 0; idx < fideles.length; idx++) {
    const f = fideles[idx];
    const match = f.codeMembre.match(/-(\d+)$/);
    const i = match ? parseInt(match[1], 10) : idx + 1;
    const genre = (f.genre === "F" ? "F" : "M") as "M" | "F";
    await prisma.fidele.update({
      where: { id: f.id },
      data: { nomPrenoms: demoNomPrenoms(i, genre) },
    });
    updated++;
  }
  return updated;
}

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
  for (let i = 1; i <= count; i++) {
    const code = `CMA-GB-${year}-${String(i).padStart(5, "0")}`;
    const genre = i % 2 === 0 ? "F" : "M";
    const extra = demoFideleExtra(i);
    await prisma.fidele.upsert({
      where: { codeMembre: code },
      create: {
        codeMembre: code,
        nomPrenoms: demoNomPrenoms(i, genre as "M" | "F"),
        genre,
        zone: demoZoneForIndex(i, count),
        estBaptise: i % 3 !== 0,
        estActif: true,
        contact: `0${String(100000000 + i).slice(-9)}`,
        ...extra,
      },
      update: { nomPrenoms: demoNomPrenoms(i, genre as "M" | "F"), ...extra },
    });
  }
}

async function main() {
  const pasteurEmail = process.env.PASTEUR_EMAIL || "pasteur@churchbassam.com";
  const superAdminEmail = process.env.SUPER_ADMIN_EMAIL || "superadmin@churchbassam.com";
  const adminPassword = process.env.ADMIN_PASSWORD?.trim();

  // Comptes direction : créés s'ils n'existent pas, mais le mot de passe d'un compte
  // existant n'est JAMAIS réécrit ici (le seed tourne à chaque démarrage Docker).
  // Pour changer un mot de passe : npm run db:set-admin-password
  const comptesDirection: { email: string; role: "PASTEUR" | "SUPER_ADMIN" }[] = [
    { email: pasteurEmail, role: "PASTEUR" },
    { email: superAdminEmail, role: "SUPER_ADMIN" },
    // Rétrocompatibilité : ancien e-mail admin → pasteur
    { email: "admin@churchbassam.cma", role: "PASTEUR" },
  ];
  const hash = adminPassword ? await bcrypt.hash(adminPassword, 10) : null;
  for (const { email, role } of comptesDirection) {
    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      await prisma.user.update({ where: { email }, data: { role, isActive: true } });
    } else if (hash) {
      await prisma.user.create({ data: { email, password: hash, role, isActive: true } });
    } else {
      console.warn(
        `⚠ ${email} non créé : définissez ADMIN_PASSWORD (config.env.local) puis relancez le seed.`
      );
    }
  }

  // Trésorier Espace Moisson (créé seulement si TRESORIER_MOISSON_PASSWORD est défini)
  await ensureTresorierMoisson(prisma);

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
      const renamed = await renameDemoFidelesIfNeeded();
      const enriched = await enrichFidelesMissingFields();
      const rebalanced = await rebalanceDemoZonesIfNeeded();
      if (renamed > 0) {
        console.log(`${renamed} fidèle(s) démo renommé(s) avec des noms réalistes.`);
      }
      if (enriched > 0) {
        console.log(
          `${enriched} fidèle(s) complété(s) (naissance, profession, activités) pour le tableau de bord.`
        );
      }
      if (rebalanced > 0) {
        console.log(
          `${rebalanced} fidèle(s) démo répartis : Grand-Bassam (~71 %), Yaou (~29 %). Modeste : import Excel uniquement.`
        );
      } else if (renamed === 0 && enriched === 0) {
        console.log("Fidèles déjà présents, import Excel ignoré.");
      }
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
