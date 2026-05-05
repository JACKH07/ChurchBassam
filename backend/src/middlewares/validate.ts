import { NextFunction, Request, Response } from "express";
import { AnyZodObject, ZodEffects } from "zod";

type Schema = AnyZodObject | ZodEffects<AnyZodObject, unknown, unknown>;

export function validateBody(schema: Schema) {
  return (req: Request, res: Response, next: NextFunction) => {
    const r = schema.safeParse(req.body);
    if (!r.success) {
      return res.status(400).json({
        message: "Validation échouée",
        errors: r.error.flatten().fieldErrors,
      });
    }
    req.body = r.data;
    next();
  };
}

export function validateQuery(schema: Schema) {
  return (req: Request, res: Response, next: NextFunction) => {
    const r = schema.safeParse(req.query);
    if (!r.success) {
      return res.status(400).json({
        message: "Validation échouée",
        errors: r.error.flatten().fieldErrors,
      });
    }
    (req as Request & { validatedQuery: unknown }).validatedQuery = r.data;
    next();
  };
}
