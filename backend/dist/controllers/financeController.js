"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.offrandesParCulte = offrandesParCulte;
exports.createOffrande = createOffrande;
exports.deleteOffrande = deleteOffrande;
exports.listOffrandes = listOffrandes;
exports.deleteCotisation = deleteCotisation;
exports.deleteDon = deleteDon;
exports.deleteDepense = deleteDepense;
exports.listCotisations = listCotisations;
exports.createCotisation = createCotisation;
exports.listDons = listDons;
exports.createDon = createDon;
exports.listDepenses = listDepenses;
exports.createDepense = createDepense;
exports.bilan = bilan;
const prisma_1 = require("../prisma");
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const offrandeBody = zod_1.z.object({
    culteId: zod_1.z.number().int().positive(),
    montant: zod_1.z.number().positive(),
    type: zod_1.z.nativeEnum(client_1.TypeOffrande),
    description: zod_1.z.string().optional().nullable(),
});
const cotisationBody = zod_1.z.object({
    fideleId: zod_1.z.number().int().positive(),
    montant: zod_1.z.number().nonnegative(),
    mois: zod_1.z.number().int().min(1).max(12),
    annee: zod_1.z.number().int().min(2000).max(2100),
    statut: zod_1.z.nativeEnum(client_1.StatutPaiement).optional(),
});
const donBody = zod_1.z.object({
    fideleId: zod_1.z.number().int().positive().optional().nullable(),
    montant: zod_1.z.number().positive(),
    objet: zod_1.z.string().optional().nullable(),
    date: zod_1.z.coerce.date().optional(),
});
const depenseBody = zod_1.z.object({
    libelle: zod_1.z.string().min(1),
    montant: zod_1.z.number().positive(),
    categorie: zod_1.z.string().min(1),
    date: zod_1.z.coerce.date().optional(),
    justificatif: zod_1.z.string().optional().nullable(),
    approuvePar: zod_1.z.number().int().optional().nullable(),
});
async function offrandesParCulte(req, res) {
    const mois = req.query.mois ? Number(req.query.mois) : new Date().getMonth() + 1;
    const annee = req.query.annee ? Number(req.query.annee) : new Date().getFullYear();
    const start = new Date(annee, mois - 1, 1);
    const end = new Date(annee, mois, 0, 23, 59, 59);
    const cultes = await prisma_1.prisma.culte.findMany({
        where: { date: { gte: start, lte: end } },
        include: {
            offrandes: true,
            _count: { select: { presences: true } },
        },
        orderBy: { date: "asc" },
    });
    const data = cultes.map((c) => ({
        culte: { id: c.id, titre: c.titre, date: c.date, type: c.type },
        totalOffrandes: c.offrandes.reduce((s, o) => s + o.montant, 0),
        nbOffrandes: c.offrandes.length,
    }));
    return res.json({ periode: { mois, annee }, data });
}
async function createOffrande(req, res) {
    const body = offrandeBody.parse(req.body);
    const o = await prisma_1.prisma.offrande.create({ data: body });
    return res.status(201).json(o);
}
async function deleteOffrande(req, res) {
    const id = Number(req.params.id);
    try {
        await prisma_1.prisma.offrande.delete({ where: { id } });
        return res.status(204).send();
    }
    catch {
        return res.status(404).json({ message: "Offrande introuvable" });
    }
}
async function listOffrandes(req, res) {
    const limit = Math.min(Number(req.query.limit) || 200, 500);
    const items = await prisma_1.prisma.offrande.findMany({
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
            culte: { select: { id: true, titre: true, date: true } },
        },
    });
    return res.json(items);
}
async function deleteCotisation(req, res) {
    const id = Number(req.params.id);
    try {
        await prisma_1.prisma.cotisation.delete({ where: { id } });
        return res.status(204).send();
    }
    catch {
        return res.status(404).json({ message: "Cotisation introuvable" });
    }
}
async function deleteDon(req, res) {
    const id = Number(req.params.id);
    try {
        await prisma_1.prisma.don.delete({ where: { id } });
        return res.status(204).send();
    }
    catch {
        return res.status(404).json({ message: "Don introuvable" });
    }
}
async function deleteDepense(req, res) {
    const id = Number(req.params.id);
    try {
        await prisma_1.prisma.depenseEglise.delete({ where: { id } });
        return res.status(204).send();
    }
    catch {
        return res.status(404).json({ message: "Dépense introuvable" });
    }
}
async function listCotisations(req, res) {
    const annee = req.query.annee ? Number(req.query.annee) : new Date().getFullYear();
    const items = await prisma_1.prisma.cotisation.findMany({
        where: { annee },
        include: { fidele: { select: { id: true, nomPrenoms: true, codeMembre: true } } },
        orderBy: [{ fideleId: "asc" }, { mois: "asc" }],
    });
    return res.json(items);
}
async function createCotisation(req, res) {
    const body = cotisationBody.parse(req.body);
    const c = await prisma_1.prisma.cotisation.upsert({
        where: {
            fideleId_mois_annee: {
                fideleId: body.fideleId,
                mois: body.mois,
                annee: body.annee,
            },
        },
        create: {
            fideleId: body.fideleId,
            montant: body.montant,
            mois: body.mois,
            annee: body.annee,
            statut: body.statut ?? client_1.StatutPaiement.EN_ATTENTE,
        },
        update: {
            montant: body.montant,
            statut: body.statut ?? undefined,
        },
    });
    return res.status(201).json(c);
}
async function listDons(req, res) {
    const items = await prisma_1.prisma.don.findMany({
        orderBy: { date: "desc" },
        take: 500,
        include: { fidele: { select: { id: true, nomPrenoms: true, codeMembre: true } } },
    });
    return res.json(items);
}
async function createDon(req, res) {
    const body = donBody.parse(req.body);
    const d = await prisma_1.prisma.don.create({
        data: {
            fideleId: body.fideleId ?? undefined,
            montant: body.montant,
            objet: body.objet ?? undefined,
            date: body.date ?? new Date(),
        },
    });
    return res.status(201).json(d);
}
async function listDepenses(req, res) {
    const items = await prisma_1.prisma.depenseEglise.findMany({
        orderBy: { date: "desc" },
        take: 500,
    });
    return res.json(items);
}
async function createDepense(req, res) {
    const body = depenseBody.parse(req.body);
    const d = await prisma_1.prisma.depenseEglise.create({ data: body });
    return res.status(201).json(d);
}
async function bilan(req, res) {
    const mois = req.query.mois ? Number(req.query.mois) : new Date().getMonth() + 1;
    const annee = req.query.annee ? Number(req.query.annee) : new Date().getFullYear();
    const start = new Date(annee, mois - 1, 1);
    const end = new Date(annee, mois, 0, 23, 59, 59);
    const [offrandes, dons, cotisations, depenses] = await Promise.all([
        prisma_1.prisma.offrande.aggregate({
            where: {
                culte: { date: { gte: start, lte: end } },
            },
            _sum: { montant: true },
        }),
        prisma_1.prisma.don.aggregate({
            where: { date: { gte: start, lte: end } },
            _sum: { montant: true },
        }),
        prisma_1.prisma.cotisation.aggregate({
            where: {
                annee,
                mois,
                statut: client_1.StatutPaiement.PAYE,
            },
            _sum: { montant: true },
        }),
        prisma_1.prisma.depenseEglise.aggregate({
            where: { date: { gte: start, lte: end } },
            _sum: { montant: true },
        }),
    ]);
    const recettesOffrandes = offrandes._sum.montant ?? 0;
    const recettesDons = dons._sum.montant ?? 0;
    const recettesCotisations = cotisations._sum.montant ?? 0;
    const totalDepenses = depenses._sum.montant ?? 0;
    const totalRecettes = recettesOffrandes + recettesDons + recettesCotisations;
    const solde = totalRecettes - totalDepenses;
    return res.json({
        periode: { mois, annee },
        recettes: {
            offrandes: recettesOffrandes,
            dons: recettesDons,
            cotisations: recettesCotisations,
            total: totalRecettes,
        },
        depenses: totalDepenses,
        solde,
        devise: "FCFA",
    });
}
