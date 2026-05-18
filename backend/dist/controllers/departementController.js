"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.list = list;
exports.create = create;
exports.update = update;
exports.membres = membres;
exports.addMembreToDept = addMembreToDept;
exports.removeMembre = removeMembre;
const prisma_1 = require("../prisma");
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const communauteScope_1 = require("../utils/communauteScope");
const deptBody = zod_1.z.object({
    nom: zod_1.z.string().min(1),
    description: zod_1.z.string().optional().nullable(),
    type: zod_1.z.nativeEnum(client_1.TypeDepartement),
    responsableId: zod_1.z.number().int().positive().optional().nullable(),
});
const addMembre = zod_1.z.object({
    fideleId: zod_1.z.number().int().positive(),
    role: zod_1.z.string().optional().nullable(),
});
async function list(_req, res) {
    const items = await prisma_1.prisma.departement.findMany({
        orderBy: { nom: "asc" },
        include: {
            responsable: true,
            _count: { select: { membres: true } },
        },
    });
    return res.json(items);
}
async function create(req, res) {
    const body = deptBody.parse(req.body);
    const d = await prisma_1.prisma.departement.create({ data: body });
    return res.status(201).json(d);
}
async function update(req, res) {
    const id = Number(req.params.id);
    const body = deptBody.partial().parse(req.body);
    try {
        const d = await prisma_1.prisma.departement.update({ where: { id }, data: body });
        return res.json(d);
    }
    catch {
        return res.status(404).json({ message: "Département introuvable" });
    }
}
async function membres(req, res) {
    const id = Number(req.params.id);
    const scope = (0, communauteScope_1.fideleWhereCommunaute)(req.auth);
    const rows = await prisma_1.prisma.fideleOnDepartement.findMany({
        where: {
            departementId: id,
            ...(Object.keys(scope).length > 0 ? { fidele: scope } : {}),
        },
        include: { fidele: true },
    });
    return res.json(rows);
}
async function addMembreToDept(req, res) {
    const departementId = Number(req.params.id);
    const body = addMembre.parse(req.body);
    const scope = (0, communauteScope_1.fideleWhereCommunaute)(req.auth);
    if (Object.keys(scope).length > 0) {
        const inZone = await prisma_1.prisma.fidele.findFirst({
            where: { id: body.fideleId, ...scope },
            select: { id: true },
        });
        if (!inZone) {
            return res.status(403).json({ message: "Ce fidèle n’appartient pas à votre communauté" });
        }
    }
    const row = await prisma_1.prisma.fideleOnDepartement.upsert({
        where: {
            fideleId_departementId: {
                fideleId: body.fideleId,
                departementId,
            },
        },
        create: {
            departementId,
            fideleId: body.fideleId,
            role: body.role ?? undefined,
        },
        update: { role: body.role ?? undefined },
    });
    return res.status(201).json(row);
}
async function removeMembre(req, res) {
    const departementId = Number(req.params.id);
    const fideleId = Number(req.params.fideleId);
    const scope = (0, communauteScope_1.fideleWhereCommunaute)(req.auth);
    if (Object.keys(scope).length > 0) {
        const inZone = await prisma_1.prisma.fidele.findFirst({
            where: { id: fideleId, ...scope },
            select: { id: true },
        });
        if (!inZone) {
            return res.status(403).json({ message: "Ce fidèle n’appartient pas à votre communauté" });
        }
    }
    try {
        await prisma_1.prisma.fideleOnDepartement.delete({
            where: { fideleId_departementId: { fideleId, departementId } },
        });
        return res.status(204).send();
    }
    catch {
        return res.status(404).json({ message: "Lien introuvable" });
    }
}
