import { Router } from "express";
import { authenticate } from "../middlewares/authenticate";
import { validateBody } from "../middlewares/validate";
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
} from "../schemas/auth";
import * as auth from "../controllers/authController";

const r = Router();

r.post("/login", validateBody(loginSchema), auth.login);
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
