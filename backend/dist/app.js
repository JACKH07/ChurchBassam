"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = createApp;
require("express-async-errors");
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const morgan_1 = __importDefault(require("morgan"));
const path_1 = __importDefault(require("path"));
const api_1 = __importDefault(require("./routes/api"));
const errorHandler_1 = require("./middlewares/errorHandler");
const upload_1 = require("./middlewares/upload");
function allowedCorsOrigins() {
    const primary = process.env.FRONTEND_URL || "http://localhost:5173";
    const out = new Set();
    for (const entry of [primary, ...(process.env.FRONTEND_URL_EXTRA || "").split(",")]) {
        const u = entry.trim();
        if (!u)
            continue;
        out.add(u);
        try {
            const url = new URL(u);
            const port = url.port || (url.protocol === "https:" ? "443" : "80");
            if (url.hostname === "localhost") {
                out.add(`${url.protocol}//127.0.0.1:${port}`);
            }
            else if (url.hostname === "127.0.0.1") {
                out.add(`${url.protocol}//localhost:${port}`);
            }
        }
        catch {
            /* ignore */
        }
    }
    return out;
}
function createApp() {
    const app = (0, express_1.default)();
    const corsOrigins = allowedCorsOrigins();
    (0, upload_1.ensureUploadDir)();
    app.use((0, cors_1.default)({
        origin: (origin, callback) => {
            if (!origin) {
                callback(null, true);
                return;
            }
            callback(null, corsOrigins.has(origin));
        },
        credentials: true,
    }));
    if (process.env.NODE_ENV !== "production") {
        app.use((0, morgan_1.default)("dev"));
    }
    app.use(express_1.default.json({ limit: "2mb" }));
    const uploadPath = process.env.UPLOAD_PATH || "./uploads";
    app.use("/uploads", express_1.default.static(path_1.default.resolve(uploadPath)));
    app.get("/health", (_req, res) => res.json({ ok: true }));
    app.use("/api", api_1.default);
    app.use(errorHandler_1.errorHandler);
    return app;
}
