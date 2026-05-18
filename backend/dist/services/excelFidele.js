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
exports.parseWorkbookRows = parseWorkbookRows;
exports.upsertFidelesFromRows = upsertFidelesFromRows;
exports.loadWorkbookFromFile = loadWorkbookFromFile;
const XLSX = __importStar(require("xlsx"));
const path = __importStar(require("path"));
const communautes_1 = require("../constants/communautes");
const COLUMN_MAP = {
    "NOM ET PRENOMS": "nomPrenoms",
    GENRE: "genre",
    CONTACT: "contact",
    "DATE DE NAISSANCE": "dateNaissance",
    ANNIVERSAIRE: "anniversaire",
    "LIEU DE NAISSANCE": "lieuNaissance",
    PROFESSION: "profession",
    STATUT: "statutProfessionnel",
    "DOMAINE ACTIVITE": "domaineActivite",
    "STATUT MATRIMONIAL": "statutMatrimonial",
    BAPTISE: "estBaptise",
    "ANNEE DE BAPTÊME": "anneeBapteme",
    "ACTIVITE 1 RELIGIEUSE": "activiteReligieuse1",
    "ACTIVITE 2 RELIGIEUSE": "activiteReligieuse2",
    "ANCIENNE COMMUNAUTE": "ancienneCommunaute",
    "ANCIENNETE CMA G.B.": "ancienneteCma",
    "N° CARTE CMA": "numeroCarte",
    "LIEU DE RESIDENCE": "lieuResidence",
    ZONE: "zone",
};
function normalizeHeader(h) {
    return String(h ?? "")
        .trim()
        .toUpperCase();
}
function parseContact(v) {
    if (v == null || v === "")
        return null;
    if (typeof v === "number") {
        return Math.round(v).toString().padStart(10, "0");
    }
    const s = String(v).replace(/\D/g, "");
    if (!s)
        return null;
    return s.padStart(Math.max(10, s.length), "0").slice(-10);
}
function parseIntField(v) {
    if (v == null || v === "")
        return null;
    const n = typeof v === "number" ? v : parseInt(String(v), 10);
    return Number.isNaN(n) ? null : Math.floor(n);
}
function parseDate(v) {
    if (v == null || v === "")
        return null;
    if (v instanceof Date && !Number.isNaN(v.getTime()))
        return v;
    if (typeof v === "number") {
        const d = XLSX.SSF.parse_date_code(v);
        if (d)
            return new Date(Date.UTC(d.y, d.m - 1, d.d));
    }
    const d = new Date(String(v));
    return Number.isNaN(d.getTime()) ? null : d;
}
function parseWorkbookRows(workbook) {
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sheet, {
        defval: null,
        raw: true,
    });
    const result = [];
    for (const row of rows) {
        const mapped = {};
        for (const [k, val] of Object.entries(row)) {
            const field = COLUMN_MAP[normalizeHeader(k)];
            if (!field)
                continue;
            mapped[field] = val;
        }
        const dateNaissance = parseDate(mapped.dateNaissance) ?? parseDate(mapped.anniversaire);
        let nomPrenoms = mapped.nomPrenoms != null ? String(mapped.nomPrenoms).trim() : "";
        if (!nomPrenoms) {
            const c = parseContact(mapped.contact);
            if (c)
                nomPrenoms = `À compléter (${c})`;
            else
                continue;
        }
        const g = String(mapped.genre ?? "M").trim().toUpperCase();
        const genre = g === "F" ? "F" : "M";
        const baptVal = mapped.estBaptise;
        const estBaptise = baptVal === true ||
            String(baptVal ?? "")
                .toLowerCase()
                .includes("oui");
        const numeroCarteRaw = mapped.numeroCarte != null ? String(mapped.numeroCarte).trim() : null;
        const numeroCarte = numeroCarteRaw && numeroCarteRaw !== "/" ? numeroCarteRaw : null;
        result.push({
            nomPrenoms,
            genre,
            contact: parseContact(mapped.contact),
            dateNaissance,
            lieuNaissance: mapped.lieuNaissance != null ? String(mapped.lieuNaissance) : null,
            profession: mapped.profession != null ? String(mapped.profession) : null,
            statutProfessionnel: mapped.statutProfessionnel != null ? String(mapped.statutProfessionnel) : null,
            domaineActivite: mapped.domaineActivite != null ? String(mapped.domaineActivite) : null,
            statutMatrimonial: mapped.statutMatrimonial != null ? String(mapped.statutMatrimonial) : null,
            estBaptise,
            anneeBapteme: parseIntField(mapped.anneeBapteme),
            activiteReligieuse1: mapped.activiteReligieuse1 != null ? String(mapped.activiteReligieuse1) : null,
            activiteReligieuse2: mapped.activiteReligieuse2 != null ? String(mapped.activiteReligieuse2) : null,
            ancienneCommunaute: mapped.ancienneCommunaute != null ? String(mapped.ancienneCommunaute) : null,
            ancienneteCma: parseIntField(mapped.ancienneteCma),
            numeroCarte,
            lieuResidence: mapped.lieuResidence != null ? String(mapped.lieuResidence) : null,
            zone: mapped.zone != null
                ? (0, communautes_1.communauteZoneForStorage)(String(mapped.zone))
                : null,
        });
    }
    return result;
}
async function upsertFidelesFromRows(prisma, rows, yearForCode) {
    let created = 0;
    let updated = 0;
    let index = 0;
    for (const data of rows) {
        index += 1;
        const codeMembre = `CMA-GB-${yearForCode}-${String(index).padStart(5, "0")}`;
        const orWhere = [
            { nomPrenoms: data.nomPrenoms },
            { codeMembre },
        ];
        if (data.numeroCarte) {
            orWhere.push({ numeroCarte: data.numeroCarte });
        }
        const existing = await prisma.fidele.findFirst({
            where: { OR: orWhere },
        });
        const payload = {
            nomPrenoms: data.nomPrenoms,
            genre: data.genre,
            contact: data.contact ?? undefined,
            dateNaissance: data.dateNaissance ?? undefined,
            lieuNaissance: data.lieuNaissance ?? undefined,
            profession: data.profession ?? undefined,
            statutProfessionnel: data.statutProfessionnel ?? undefined,
            domaineActivite: data.domaineActivite ?? undefined,
            statutMatrimonial: data.statutMatrimonial ?? undefined,
            estBaptise: data.estBaptise,
            anneeBapteme: data.anneeBapteme ?? undefined,
            activiteReligieuse1: data.activiteReligieuse1 ?? undefined,
            activiteReligieuse2: data.activiteReligieuse2 ?? undefined,
            ancienneCommunaute: data.ancienneCommunaute ?? undefined,
            ancienneteCma: data.ancienneteCma ?? undefined,
            numeroCarte: data.numeroCarte ?? undefined,
            lieuResidence: data.lieuResidence ?? undefined,
            zone: data.zone
                ? ((0, communautes_1.communauteZoneForStorage)(data.zone) ?? undefined)
                : undefined,
        };
        if (existing) {
            await prisma.fidele.update({
                where: { id: existing.id },
                data: { ...payload, codeMembre: existing.codeMembre },
            });
            updated += 1;
        }
        else {
            await prisma.fidele.create({
                data: { codeMembre, ...payload },
            });
            created += 1;
        }
    }
    return { created, updated };
}
function loadWorkbookFromFile(filePath) {
    return XLSX.readFile(path.resolve(filePath));
}
