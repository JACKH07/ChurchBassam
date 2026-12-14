import "express-async-errors";
import express from "express";
import cors from "cors";
import morgan from "morgan";
import path from "path";
import api from "./routes/api";
import { errorHandler } from "./middlewares/errorHandler";
import { ensureUploadDir } from "./middlewares/upload";
import { authenticate } from "./middlewares/authenticate";

function allowedCorsOrigins(): Set<string> {
  const primary = process.env.FRONTEND_URL || "http://localhost:5173";
  const out = new Set<string>();
  for (const entry of [primary, ...(process.env.FRONTEND_URL_EXTRA || "").split(",")]) {
    const u = entry.trim();
    if (!u) continue;
    out.add(u);
    try {
      const url = new URL(u);
      const port = url.port || (url.protocol === "https:" ? "443" : "80");
      if (url.hostname === "localhost") {
        out.add(`${url.protocol}//127.0.0.1:${port}`);
      } else if (url.hostname === "127.0.0.1") {
        out.add(`${url.protocol}//localhost:${port}`);
      }
    } catch {
      /* ignore */
    }
  }
  return out;
}

export function createApp() {
  const app = express();
  // Derrière nginx : req.ip = IP réelle du client (utilisé par le limiteur de requêtes).
  app.set("trust proxy", 1);
  const corsOrigins = allowedCorsOrigins();
  ensureUploadDir();

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        callback(null, corsOrigins.has(origin));
      },
      credentials: true,
    })
  );
  if (process.env.NODE_ENV !== "production") {
    app.use(morgan("dev"));
  }
  app.use(express.json({ limit: "2mb" }));

  const uploadPath = process.env.UPLOAD_PATH || "./uploads";
  // Photos des fidèles : réservées aux utilisateurs connectés (données personnelles).
  app.use("/api/uploads", authenticate, express.static(path.resolve(uploadPath)));

  app.get("/health", (_req, res) => res.json({ ok: true }));
  app.use("/api", api);
  app.use(errorHandler);

  return app;
}
