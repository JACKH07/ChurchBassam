"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.list = list;
exports.create = create;
exports.update = update;
exports.remove = remove;
exports.calendrier = calendrier;
const prisma_1 = require("../prisma");
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const bodySchema = zod_1.z.object({
    titre: zod_1.z.string().min(1),
    description: zod_1.z.string().optional().nullable(),
    type: zod_1.z.string().min(1),
    dateDebut: zod_1.z.coerce.date(),
    dateFin: zod_1.z.coerce.date().optional().nullable(),
    lieu: zod_1.z.string().optional().nullable(),
    responsableId: zod_1.z.number().int().optional().nullable(),
    departementId: zod_1.z.number().int().optional().nullable(),
    statut: zod_1.z.nativeEnum(client_1.StatutActivite).optional(),
});
async function list(req, res) {
    const statut = req.query.statut;
    const items = await prisma_1.prisma.activite.findMany({
        where: statut ? { statut } : undefined,
        orderBy: { dateDebut: "asc" },
        include: { departement: true },
    });
    return res.json(items);
}
async function create(req, res) {
    const body = bodySchema.parse(req.body);
    const a = await prisma_1.prisma.activite.create({ data: body });
    return res.status(201).json(a);
}
async function update(req, res) {
    const id = Number(req.params.id);
    const body = bodySchema.partial().parse(req.body);
    try {
        const a = await prisma_1.prisma.activite.update({ where: { id }, data: body });
        return res.json(a);
    }
    catch {
        return res.status(404).json({ message: "Activité introuvable" });
    }
}
async function remove(req, res) {
    const id = Number(req.params.id);
    try {
        await prisma_1.prisma.activite.delete({ where: { id } });
        return res.status(204).send();
    }
    catch {
        return res.status(404).json({ message: "Activité introuvable" });
    }
}
async function calendrier(req, res) {
    const debut = req.query.debut ? new Date(String(req.query.debut)) : new Date();
    const fin = req.query.fin
        ? new Date(String(req.query.fin))
        : new Date(debut.getFullYear(), debut.getMonth() + 2, 0);
    const items = await prisma_1.prisma.activite.findMany({
        where: {
            dateDebut: { gte: debut, lte: fin },
        },
        orderBy: { dateDebut: "asc" },
        include: { departement: true },
    });
    return res.json(items);
}
