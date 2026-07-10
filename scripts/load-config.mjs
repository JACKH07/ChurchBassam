import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const root = path.resolve(__dirname, "..");

export const ENV_ALIASES = {
  dev: "development",
  development: "development",
  preprod: "preproduction",
  preproduction: "preproduction",
  prod: "production",
  production: "production",
};

/** development + preproduction partagent config.env.development */
const ENV_FILE_MAP = {
  development: "development",
  preproduction: "development",
  production: "production",
};

const PROFILE_PREFIX = {
  development: "LOCAL_",
  preproduction: "PREPROD_",
};

export function resolveEnvName(rawArg) {
  return ENV_ALIASES[rawArg] || rawArg || "development";
}

export function parseEnvFile(content) {
  const vars = {};
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    vars[key] = value;
  }
  return vars;
}

export function interpolate(vars) {
  const out = { ...vars };
  for (let pass = 0; pass < 8; pass++) {
    let changed = false;
    for (const [key, value] of Object.entries(out)) {
      const next = value.replace(/\$\{(\w+)\}/g, (_, name) => out[name] ?? "");
      if (next !== value) {
        out[key] = next;
        changed = true;
      }
    }
    if (!changed) break;
  }
  return out;
}

export function mergeEnvFiles(...files) {
  let merged = {};
  for (const file of files) {
    if (!fs.existsSync(file)) continue;
    merged = { ...merged, ...parseEnvFile(fs.readFileSync(file, "utf8")) };
  }
  return merged;
}

function applyProfile(vars, prefix) {
  const out = {};
  for (const [key, value] of Object.entries(vars)) {
    if (key.startsWith(prefix)) {
      out[key.slice(prefix.length)] = value;
    } else if (!key.startsWith("LOCAL_") && !key.startsWith("PREPROD_")) {
      out[key] = value;
    }
  }
  return out;
}

export function loadConfig(envName) {
  const envFileKey = ENV_FILE_MAP[envName];
  if (!envFileKey) {
    throw new Error(`Environnement inconnu : ${envName}`);
  }

  const envFile = path.join(root, `config.env.${envFileKey}`);
  if (!fs.existsSync(envFile)) {
    throw new Error(`Fichier introuvable : config.env.${envFileKey}`);
  }

  const raw = interpolate(
    mergeEnvFiles(
      path.join(root, "config.env"),
      envFile,
      path.join(root, "config.env.local")
    )
  );

  const prefix = PROFILE_PREFIX[envName];
  const vars = prefix ? applyProfile(raw, prefix) : raw;

  if (!vars.INSCRIPTION_URL && vars.FRONTEND_URL && vars.INSCRIPTION_PATH) {
    vars.INSCRIPTION_URL = `${vars.FRONTEND_URL}${vars.INSCRIPTION_PATH}`;
  }
  if (!vars.VITE_INSCRIPTION_URL) {
    vars.VITE_INSCRIPTION_URL = vars.INSCRIPTION_URL;
  }
  if (!vars.VITE_INSCRIPTION_PATH) {
    vars.VITE_INSCRIPTION_PATH = vars.INSCRIPTION_PATH || "/rejoindre/cma-grand-bassam";
  }
  if (!vars.VITE_APP_URL) {
    vars.VITE_APP_URL = vars.FRONTEND_URL;
  }

  return { envName, envFileKey, vars };
}
