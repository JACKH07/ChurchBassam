#!/usr/bin/env node
/**
 * Génère le QR code d'inscription à partir de INSCRIPTION_URL dans la config.
 * Sortie : frontend/public/assets/qr-inscription-<env>.png
 */
import fs from "fs";
import path from "path";
import QRCode from "qrcode";
import { loadConfig, resolveEnvName, root } from "./load-config.mjs";

async function generateForEnv(envName) {
  let config;
  try {
    config = loadConfig(envName);
  } catch (err) {
    console.warn(`[${envName}] ${err.message}`);
    return null;
  }

  const { vars } = config;
  const url =
    vars.INSCRIPTION_URL ||
    `${vars.FRONTEND_URL || ""}${vars.INSCRIPTION_PATH || "/inscription"}`;

  if (!url.startsWith("http")) {
    console.warn(`[${envName}] URL inscription non HTTP, ignoré : ${url}`);
    return null;
  }

  const outDir = path.join(root, "frontend", "public", "assets");
  fs.mkdirSync(outDir, { recursive: true });

  const suffix =
    envName === "production" ? "prod" : envName === "preproduction" ? "preprod" : "dev";
  const outFile = path.join(outDir, `qr-inscription-${suffix}.png`);
  const canonicalFile = path.join(outDir, "qr-inscription.png");

  await QRCode.toFile(outFile, url, {
    type: "png",
    width: 512,
    margin: 2,
    color: { dark: "#1e3a5f", light: "#ffffff" },
  });

  if (envName === "production" || envName === "preproduction") {
    fs.copyFileSync(outFile, canonicalFile);
  }

  console.log(`QR [${envName}] → ${outFile}`);
  console.log(`     URL : ${url}`);
  return { envName, url, outFile };
}

async function main() {
  const rawArg = process.argv[2];

  if (!rawArg || rawArg === "all") {
    await generateForEnv("preproduction");
    await generateForEnv("production");
    return;
  }

  const envName = resolveEnvName(rawArg);
  await generateForEnv(envName);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
