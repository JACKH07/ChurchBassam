import { Router } from "express";
import { authenticate } from "../middlewares/authenticate";
import { validateBody } from "../middlewares/validate";
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
} from "../schemas/auth";
import * as auth from "../controllers/authController";
import { rateLimit } from "../middlewares/rateLimit";

const r = Router();

r.post(
  "/login",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: "Trop de tentatives de connexion. Réessayez dans 15 minutes.",
  }),
  validateBody(loginSchema),
  auth.login
);
r.post("/register", authenticate, validateBody(registerSchema), auth.register);
r.post("/logout", authenticate, auth.logout);
r.get("/me", authenticate, auth.me);
r.put(
  "/change-password",
  authenticate,
  validateBody(changePasswordSchema),
  auth.changePassword
);

export default r;
