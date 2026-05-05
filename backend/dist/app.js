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
function createApp() {
    const app = (0, express_1.default)();
    const frontend = process.env.FRONTEND_URL || "http://localhost:5173";
    (0, upload_1.ensureUploadDir)();
    app.use((0, cors_1.default)({
        origin: frontend,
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
