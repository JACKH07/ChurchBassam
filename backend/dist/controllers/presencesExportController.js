"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.exportExcel = exportExcel;
const XLSX = __importStar(require("xlsx"));
const prisma_1 = require("../prisma");
const communauteScope_1 = require("../utils/communauteScope");
async function exportExcel(req, res) {
    const culteId = req.query.culteId ? Number(req.query.culteId) : null;
    const mois = req.query.mois ? Number(req.query.mois) : new Date().getMonth() + 1;
    const annee = req.query.annee ? Number(req.query.annee) : new Date().getFullYear();
    const fScope = (0, communauteScope_1.fideleWhereCommunaute)(req.auth);
    const fideleWhere = Object.keys(fScope).length > 0 ? fScope : undefined;
    let presences;
    if (culteId) {
        presences = await prisma_1.prisma.presence.findMany({
            where: { culteId, ...(fideleWhere ? { fidele: fideleWhere } : {}) },
            include: { fidele: true, culte: true },
        });
    }
    else {
        const start = new Date(annee, mois - 1, 1);
        const end = new Date(annee, mois, 0, 23, 59, 59);
        presences = await prisma_1.prisma.presence.findMany({
            where: {
                culte: { date: { gte: start, lte: end } },
                ...(fideleWhere ? { fidele: fideleWhere } : {}),
            },
            include: { fidele: true, culte: true },
        });
    }
    const sheet = XLSX.utils.json_to_sheet(presences.map((p) => ({
        "CODE MEMBRE": p.fidele.codeMembre,
        NOM: p.fidele.nomPrenoms,
        PRESENT: p.present ? "Oui" : "Non",
        CULTE: p.culte.titre,
        DATE_CULTE: p.culte.date.toISOString(),
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, "Presences");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    res.setHeader("Content-Disposition", 'attachment; filename="presences.xlsx"');
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    return res.send(Buffer.from(buf));
}
