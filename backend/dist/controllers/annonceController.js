"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.list = list;
exports.create = create;
exports.remove = remove;
const prisma_1 = require("../prisma");
const zod_1 = require("zod");
const bodySchema = zod_1.z.object({
    titre: zod_1.z.string().min(1),
    contenu: zod_1.z.string().min(1),
    cible: zod_1.z.string().default("TOUS"),
    dateExpiry: zod_1.z.coerce.date().optional().nullable(),
});
async function list(req, res) {
    const now = new Date();
    const items = await prisma_1.prisma.annonce.findMany({
        where: {
            OR: [{ dateExpiry: null }, { dateExpiry: { gte: now } }],
        },
        orderBy: { createdAt: "desc" },
        include: { auteur: { select: { id: true, email: true, role: true } } },
        take: 100,
    });
    return res.json(items);
}
async function create(req, res) {
    const body = bodySchema.parse(req.body);
    const a = await prisma_1.prisma.annonce.create({
        data: {
            ...body,
            auteurId: req.auth.userId,
        },
    });
    return res.status(201).json(a);
}
async function remove(req, res) {
    const id = Number(req.params.id);
    try {
        await prisma_1.prisma.annonce.delete({ where: { id } });
        return res.status(204).send();
    }
    catch {
        return res.status(404).json({ message: "Annonce introuvable" });
    }
}
