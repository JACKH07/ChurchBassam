"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.list = list;
exports.generer = generer;
exports.pdf = pdf;
const pdfkit_1 = __importDefault(require("pdfkit"));
const prisma_1 = require("../prisma");
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const genererSchema = zod_1.z.object({
    type: zod_1.z.nativeEnum(client_1.TypeRapport),
    periode: zod_1.z.string().min(1),
    titre: zod_1.z.string().optional(),
});
async function buildContenu(type, periode) {
    if (type === client_1.TypeRapport.MEMBRES) {
        const total = await prisma_1.prisma.fidele.count();
        const actifs = await prisma_1.prisma.fidele.count({ where: { estActif: true } });
        return { total, actifs, periode };
    }
    if (type === client_1.TypeRapport.PRESENCES) {
        const [cultes, pres] = await Promise.all([
            prisma_1.prisma.culte.count(),
            prisma_1.prisma.presence.count({ where: { present: true } }),
        ]);
        return { cultes, presencesMarquees: pres, periode };
    }
    if (type === client_1.TypeRapport.FINANCES) {
        const offrandes = await prisma_1.prisma.offrande.aggregate({ _sum: { montant: true } });
        const depenses = await prisma_1.prisma.depenseEglise.aggregate({ _sum: { montant: true } });
        return {
            totalOffrandes: offrandes._sum.montant ?? 0,
            totalDepenses: depenses._sum.montant ?? 0,
            devise: "FCFA",
            periode,
        };
    }
    return { message: "Rapport généré", type, periode };
}
async function list(_req, res) {
    const items = await prisma_1.prisma.rapport.findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
        include: { generePar: { select: { email: true } } },
    });
    return res.json(items);
}
async function generer(req, res) {
    const body = genererSchema.parse(req.body);
    const contenu = await buildContenu(body.type, body.periode);
    const titre = body.titre ?? `Rapport ${body.type} ${body.periode}`;
    const r = await prisma_1.prisma.rapport.create({
        data: {
            titre,
            type: body.type,
            periode: body.periode,
            contenu: contenu,
            genereParId: req.auth.userId,
        },
    });
    return res.status(201).json(r);
}
async function pdf(req, res) {
    const id = Number(req.params.id);
    const r = await prisma_1.prisma.rapport.findUnique({ where: { id } });
    if (!r)
        return res.status(404).json({ message: "Rapport introuvable" });
    const doc = new pdfkit_1.default({ margin: 50 });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="rapport-${id}.pdf"`);
    doc.pipe(res);
    doc.fontSize(18).text(r.titre, { align: "center" });
    doc.moveDown();
    doc.fontSize(11).text(`Type : ${r.type}`, { align: "left" });
    doc.text(`Période : ${r.periode}`);
    doc.text(`Généré le : ${r.createdAt.toLocaleString("fr-FR")}`);
    doc.moveDown();
    doc.fontSize(10).text(JSON.stringify(r.contenu, null, 2), {
        width: 500,
    });
    doc.end();
}
