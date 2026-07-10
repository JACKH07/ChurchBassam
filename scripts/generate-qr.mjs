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
    `${vars.FRONTEND_URL || ""}${vars.INSCRIPTION_PATH || "/rejoindre/cma-grand-bassam"}`;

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

  // QR de test local (téléphone sur le même Wi‑Fi / partage de connexion)
  if (rawArg === "test" || rawArg === "lan") {
    const { networkInterfaces } = await import("os");
    const nets = networkInterfaces();
    let ip = process.argv[3] || null;
    if (!ip) {
      for (const list of Object.values(nets)) {
        for (const net of list || []) {
          if (net.family === "IPv4" && !net.internal) {
            ip = net.address;
            break;
          }
        }
        if (ip) break;
      }
    }
    if (!ip) {
      console.error("Impossible de détecter l’IP locale. Passez-la : npm run qr:test -- 192.168.x.x");
      process.exit(1);
    }
    const port = process.env.VITE_PORT || "5173";
    const pathInscription = "/rejoindre/cma-grand-bassam";
    const url = `http://${ip}:${port}${pathInscription}`;
    const outDir = path.join(root, "frontend", "public", "assets");
    fs.mkdirSync(outDir, { recursive: true });
    const outFile = path.join(outDir, "qr-inscription-test.png");
    const staticFile = path.join(root, "qr-inscription-statique.png");
    await QRCode.toFile(outFile, url, {
      type: "png",
      width: 512,
      margin: 2,
      color: { dark: "#1e3a5f", light: "#ffffff" },
    });
    fs.copyFileSync(outFile, path.join(outDir, "qr-inscription.png"));
    fs.copyFileSync(outFile, staticFile);
    console.log(`QR [test LAN] → ${outFile}`);
    console.log(`     URL : ${url}`);
    console.log("Téléphone et Mac doivent être sur le même réseau. Frontend : npm run dev");
    return;
  }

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
