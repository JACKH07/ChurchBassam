#!/usr/bin/env node
/**
 * Fusionne config.env + config.env.development (local + preprod) ou config.env.production
 * et génère backend/.env et frontend/.env
 */
import fs from "fs";
import path from "path";
import { loadConfig, resolveEnvName, root } from "./load-config.mjs";

const BACKEND_KEYS = [
  "APP_ENV",
  "NODE_ENV",
  "DATABASE_URL",
  "JWT_SECRET",
  "JWT_EXPIRES_IN",
  "PORT",
  "FRONTEND_URL",
  "FRONTEND_URL_EXTRA",
  "BACKEND_URL",
  "API_BASE_URL",
  "INSCRIPTION_URL",
  "INSCRIPTION_PATH",
  "UPLOAD_PATH",
  "DISABLE_AUTH",
  "ADMIN_PASSWORD",
  "PASTEUR_EMAIL",
  "SUPER_ADMIN_EMAIL",
  "TRESORIER_MOISSON_EMAIL",
  "TRESORIER_MOISSON_PASSWORD",
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_USER",
  "SMTP_PASS",
  "SMTP_FROM",
];

const FRONTEND_KEYS = [
  "VITE_API_BASE_URL",
  "VITE_DEV_PROXY_TARGET",
  "VITE_APP_URL",
  "VITE_INSCRIPTION_URL",
  "VITE_INSCRIPTION_PATH",
];

function formatEnvValue(value) {
  if (value === "") return '""';
  if (/[\s#"'\\]/.test(value)) return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
  return value;
}

function writeEnvFile(targetPath, vars, keys, header) {
  const lines = [
    header,
    `# Généré le ${new Date().toISOString()} — ne pas éditer à la main.`,
    `# Modifier config.env* à la racine puis : npm run config:<env>`,
    "",
  ];
  for (const key of keys) {
    if (vars[key] !== undefined) {
      lines.push(`${key}=${formatEnvValue(vars[key])}`);
    }
  }
  fs.writeFileSync(targetPath, lines.join("\n") + "\n", "utf8");
}

function main() {
  const envName = resolveEnvName(process.argv[2]);

  let config;
  try {
    config = loadConfig(envName);
  } catch (err) {
    console.error(err.message);
    console.error("Environnements : development | preproduction | production");
    process.exit(1);
  }

  const { vars } = config;
  const profileLabel =
    envName === "preproduction" ? "preproduction (config.env.development)" : envName;

  writeEnvFile(
    path.join(root, "backend", ".env"),
    vars,
    BACKEND_KEYS,
    `# ChurchBassam backend — ${profileLabel}`
  );

  writeEnvFile(
    path.join(root, "frontend", ".env"),
    vars,
    FRONTEND_KEYS,
    `# ChurchBassam frontend — ${profileLabel}`
  );

  console.log(`Configuration appliquée : ${envName}`);
  console.log(`  Fichier source : config.env + config.env.${config.envFileKey}`);
  console.log(`  Frontend : ${vars.FRONTEND_URL}`);
  console.log(`  API      : ${vars.API_BASE_URL || vars.BACKEND_URL + "/api"}`);
  console.log(`  Inscription (QR) : ${vars.INSCRIPTION_URL}`);
  console.log(`  → backend/.env et frontend/.env mis à jour`);
}

main();
