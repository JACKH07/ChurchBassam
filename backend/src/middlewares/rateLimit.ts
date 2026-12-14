import { NextFunction, Request, Response } from "express";

interface RateLimitOptions {
  /** Durée de la fenêtre en millisecondes. */
  windowMs: number;
  /** Nombre maximal de requêtes par IP sur la fenêtre. */
  max: number;
  message?: string;
}

/**
 * Limiteur de requêtes en mémoire, par IP (suffisant pour une instance unique).
 * Derrière nginx, `app.set("trust proxy", 1)` doit être actif pour que req.ip soit l'IP réelle.
 */
export function rateLimit({ windowMs, max, message }: RateLimitOptions) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(key);
    }
  }, windowMs);
  cleanup.unref();

  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip || req.socket.remoteAddress || "inconnu";
    const now = Date.now();
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      res.setHeader("Retry-After", Math.ceil((entry.resetAt - now) / 1000));
      return res.status(429).json({
        message: message || "Trop de tentatives. Réessayez dans quelques minutes.",
      });
    }
    next();
  };
}
