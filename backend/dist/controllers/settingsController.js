"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getEglise = getEglise;
exports.putEglise = putEglise;
exports.listZones = listZones;
exports.createZone = createZone;
exports.updateZone = updateZone;
exports.deleteZone = deleteZone;
exports.listUsers = listUsers;
exports.updateUser = updateUser;
exports.backupInfo = backupInfo;
const prisma_1 = require("../prisma");
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const zoneSchema = zod_1.z.object({ nom: zod_1.z.string().min(1) });
const egliseSchema = zod_1.z.object({
    nom: zod_1.z.string().optional(),
    adresse: zod_1.z.string().optional().nullable(),
    logoUrl: zod_1.z.string().optional().nullable(),
    contact: zod_1.z.string().optional().nullable(),
    email: zod_1.z.string().optional().nullable(),
});
const userUpdateSchema = zod_1.z.object({
    role: zod_1.z.nativeEnum(client_1.Role).optional(),
    isActive: zod_1.z.boolean().optional(),
    password: zod_1.z.string().min(8).optional(),
    communauteZone: zod_1.z.string().min(1).max(191).optional().nullable(),
    parentUserId: zod_1.z.number().int().positive().optional().nullable(),
});
async function getEglise(_req, res) {
    let info = await prisma_1.prisma.egliseInfo.findFirst();
    if (!info) {
        info = await prisma_1.prisma.egliseInfo.create({ data: { nom: "CMA Grand-Bassam" } });
    }
    return res.json(info);
}
async function putEglise(req, res) {
    const body = egliseSchema.parse(req.body);
    let info = await prisma_1.prisma.egliseInfo.findFirst();
    if (!info) {
        info = await prisma_1.prisma.egliseInfo.create({
            data: { nom: body.nom ?? "CMA Grand-Bassam", ...body },
        });
    }
    else {
        info = await prisma_1.prisma.egliseInfo.update({
            where: { id: info.id },
            data: body,
        });
    }
    return res.json(info);
}
async function listZones(_req, res) {
    const zones = await prisma_1.prisma.zone.findMany({ orderBy: { nom: "asc" } });
    return res.json(zones);
}
async function createZone(req, res) {
    const body = zoneSchema.parse(req.body);
    const z = await prisma_1.prisma.zone.create({ data: body });
    return res.status(201).json(z);
}
async function updateZone(req, res) {
    const id = Number(req.params.id);
    const body = zoneSchema.partial().parse(req.body);
    try {
        const z = await prisma_1.prisma.zone.update({ where: { id }, data: body });
        return res.json(z);
    }
    catch {
        return res.status(404).json({ message: "Zone introuvable" });
    }
}
async function deleteZone(req, res) {
    const id = Number(req.params.id);
    try {
        await prisma_1.prisma.zone.delete({ where: { id } });
        return res.status(204).send();
    }
    catch {
        return res.status(404).json({ message: "Zone introuvable" });
    }
}
async function listUsers(_req, res) {
    const users = await prisma_1.prisma.user.findMany({
        orderBy: { id: "asc" },
        select: {
            id: true,
            email: true,
            role: true,
            isActive: true,
            communauteZone: true,
            parentUserId: true,
            createdAt: true,
        },
    });
    return res.json(users);
}
async function updateUser(req, res) {
    const id = Number(req.params.id);
    const body = userUpdateSchema.parse(req.body);
    if (body.parentUserId != null) {
        const parent = await prisma_1.prisma.user.findUnique({ where: { id: body.parentUserId } });
        if (!parent) {
            return res.status(400).json({ message: "Compte principal (parentUserId) introuvable" });
        }
        if (body.parentUserId === id) {
            return res.status(400).json({ message: "Un utilisateur ne peut pas être son propre parent" });
        }
    }
    const data = {};
    if (body.role !== undefined)
        data.role = body.role;
    if (body.isActive !== undefined)
        data.isActive = body.isActive;
    if (body.password)
        data.password = await bcryptjs_1.default.hash(body.password, 10);
    if (body.communauteZone !== undefined) {
        data.communauteZone =
            body.communauteZone === null || body.communauteZone === ""
                ? null
                : body.communauteZone.trim();
    }
    if (body.parentUserId !== undefined)
        data.parentUserId = body.parentUserId;
    try {
        const u = await prisma_1.prisma.user.update({
            where: { id },
            data,
            select: {
                id: true,
                email: true,
                role: true,
                isActive: true,
                communauteZone: true,
                parentUserId: true,
            },
        });
        return res.json(u);
    }
    catch {
        return res.status(404).json({ message: "Utilisateur introuvable" });
    }
}
/** Placeholder : sauvegarde BDD = instruction pg_dump manuelle en production */
async function backupInfo(_req, res) {
    return res.json({
        message: "Sauvegarde : mysqldump -h hôte -u utilisateur -p churchbassam > backup.sql, ou export via phpMyAdmin.",
    });
}
