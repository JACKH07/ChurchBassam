import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import type { AddressInfo } from "node:net";
import {
  assertAuthConfigSafe,
  isAuthDisabled,
  signInscriptionPhotoToken,
  verifyInscriptionPhotoToken,
} from "../src/utils/authTokens";
import { rateLimit } from "../src/middlewares/rateLimit";

process.env.JWT_SECRET = "secret-de-test";

function withEnv(vars: Record<string, string | undefined>, fn: () => void) {
  const saved = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
  Object.assign(process.env, vars);
  for (const [k, v] of Object.entries(vars)) if (v === undefined) delete process.env[k];
  try {
    fn();
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

test("DISABLE_AUTH est ignoré en production et bloque le démarrage", () => {
  withEnv({ DISABLE_AUTH: "1", NODE_ENV: "production" }, () => {
    assert.equal(isAuthDisabled(), false);
    assert.throws(() => assertAuthConfigSafe(), /DISABLE_AUTH/);
  });
  withEnv({ DISABLE_AUTH: "1", NODE_ENV: "development" }, () => {
    assert.equal(isAuthDisabled(), true);
    assert.doesNotThrow(() => assertAuthConfigSafe());
  });
  withEnv({ DISABLE_AUTH: "0", NODE_ENV: "production" }, () => {
    assert.doesNotThrow(() => assertAuthConfigSafe());
  });
});

test("jeton photo d'inscription : valable uniquement pour sa fiche", () => {
  const token = signInscriptionPhotoToken(42);
  assert.equal(verifyInscriptionPhotoToken(token, 42), true);
  assert.equal(verifyInscriptionPhotoToken(token, 43), false);
  assert.equal(verifyInscriptionPhotoToken("faux", 42), false);
});

test("rateLimit : renvoie 429 au-delà du maximum", async () => {
  const app = express();
  app.get("/x", rateLimit({ windowMs: 60_000, max: 2 }), (_req, res) => res.json({ ok: true }));
  const server = app.listen(0);
  try {
    const { port } = server.address() as AddressInfo;
    const statuses: number[] = [];
    for (let i = 0; i < 3; i++) {
      statuses.push((await fetch(`http://127.0.0.1:${port}/x`)).status);
    }
    assert.deepEqual(statuses, [200, 200, 429]);
  } finally {
    server.close();
  }
});
