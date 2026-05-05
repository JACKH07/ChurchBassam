import { NextFunction, Request, Response } from "express";
import { Role } from "@prisma/client";

export function authorize(...allowed: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.auth) {
      return res.status(401).json({ message: "Non authentifié" });
    }
    if (!allowed.includes(req.auth.role)) {
      return res.status(403).json({ message: "Permission refusée" });
    }
    next();
  };
}
