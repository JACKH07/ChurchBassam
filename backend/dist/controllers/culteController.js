"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getById = getById;
exports.list = list;
exports.create = create;
exports.updateDetails = updateDetails;
exports.remove = remove;
exports.getPresences = getPresences;
exports.postPresences = postPresences;
const prisma_1 = require("../prisma");
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const communauteScope_1 = require("../utils/communauteScope");
const culteBody = zod_1.z.object({
    titre: zod_1.z.string().min(1),
    type: zod_1.z.nativeEnum(client_1.TypeCulte),
    date: zod_1.z.coerce.date(),
    lieu: zod_1.z.string().optional(),
    predicateur: zod_1.z.string().optional().nullable(),
    theme: zod_1.z.string().optional().nullable(),
    observations: zod_1.z.string().optional().nullable(),
});
const culteDetailsBody = zod_1.z.object({
    predicateur: zod_1.z.string().optional().nullable(),
    dirigeant: zod_1.z.string().optional().nullable(),
    nbPresents: zod_1.z.number().int().nonnegative().optional().nullable(),
    nbVisiteurs: zod_1.z.number().int().nonnegative().optional().nullable(),
});
const presencesBody = zod_1.z.object({
    fideleIds: zod_1.z.array(zod_1.z.number().int().positive()),
    present: zod_1.z.boolean().default(true),
});
async function getById(req, res) {
    const id = Number(req.params.id);
    const scope = (0, communauteScope_1.fideleWhereCommunaute)(req.auth);
    const c = await prisma_1.prisma.culte.findUnique({
        where: { id },
        select: {
            id: true,
            titre: true,
            date: true,
            predicateur: true,
            dirigeant: true,
            nbPresents: true,
            nbVisiteurs: true,
            presences: {
                where: Object.keys(scope).length > 0 ? { fidele: scope } : undefined,
                select: {
                    fideleId: true,
                    present: true,
                    fidele: { select: { nomPrenoms: true } },
                },
            },
            offrandes: {
                select: { id: true, montant: true, type: true },
            },
        },
    });
    if (!c)
        return res.status(404).json({ message: "Culte introuvable" });
    return res.json(c);
}
async function list(req, res) {
    const page = Number(req.query.page) || 1;
    const limit = Math.min(Number(req.query.limit) || 20, 100);
    const [total, items] = await Promise.all([
        prisma_1.prisma.culte.count(),
        prisma_1.prisma.culte.findMany({
            skip: (page - 1) * limit,
            take: limit,
            orderBy: { date: "desc" },
            select: {
                id: true,
                titre: true,
                type: true,
                date: true,
                predicateur: true,
                nbPresents: true,
                nbVisiteurs: true,
                _count: { select: { presences: true, offrandes: true } },
            },
        }),
    ]);
    const offrandesAgg = await prisma_1.prisma.offrande.groupBy({
        by: ["culteId"],
        where: { culteId: { in: items.map((i) => i.id) } },
        _sum: { montant: true },
    });
    const totalByCulteId = new Map(offrandesAgg.map((o) => [o.culteId, o._sum.montant ?? 0]));
    const data = items.map((i) => ({
        ...i,
        totalOffrandes: totalByCulteId.get(i.id) ?? 0,
    }));
    return res.json({
        data,
        meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
}
async function create(req, res) {
    const body = culteBody.parse(req.body);
    const c = await prisma_1.prisma.culte.create({
        data: {
            ...body,
            lieu: body.lieu ?? "Temple CMA Grand-Bassam",
        },
    });
    return res.status(201).json(c);
}
async function updateDetails(req, res) {
    const id = Number(req.params.id);
    const body = culteDetailsBody.parse(req.body);
    try {
        const c = await prisma_1.prisma.culte.update({
            where: { id },
            data: {
                predicateur: body.predicateur ?? undefined,
                dirigeant: body.dirigeant ?? undefined,
                nbPresents: body.nbPresents ?? undefined,
                nbVisiteurs: body.nbVisiteurs ?? undefined,
            },
        });
        return res.json(c);
    }
    catch {
        return res.status(404).json({ message: "Culte introuvable" });
    }
}
async function remove(req, res) {
    const id = Number(req.params.id);
    try {
        await prisma_1.prisma.culte.delete({ where: { id } });
        return res.status(204).send();
    }
    catch {
        return res.status(404).json({ message: "Culte introuvable" });
    }
}
async function getPresences(req, res) {
    const culteId = Number(req.params.id);
    const scope = (0, communauteScope_1.fideleWhereCommunaute)(req.auth);
    const rows = await prisma_1.prisma.presence.findMany({
        where: {
            culteId,
            ...(Object.keys(scope).length > 0 ? { fidele: scope } : {}),
        },
        include: { fidele: true },
    });
    return res.json(rows);
}
async function postPresences(req, res) {
    const culteId = Number(req.params.id);
    const body = presencesBody.parse(req.body);
    const scope = (0, communauteScope_1.fideleWhereCommunaute)(req.auth);
    if (Object.keys(scope).length > 0) {
        const ok = await prisma_1.prisma.fidele.count({
            where: { id: { in: body.fideleIds }, ...scope },
        });
        if (ok !== body.fideleIds.length) {
            return res.status(400).json({
                message: "Un ou plusieurs fidèles ne font pas partie de votre communauté",
            });
        }
    }
    await prisma_1.prisma.$transaction(body.fideleIds.map((fideleId) => prisma_1.prisma.presence.upsert({
        where: { fideleId_culteId: { fideleId, culteId } },
        create: { fideleId, culteId, present: body.present },
        update: { present: body.present },
    })));
    const list = await prisma_1.prisma.presence.findMany({
        where: { culteId },
        include: { fidele: true },
    });
    return res.json(list);
}
