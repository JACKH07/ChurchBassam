import { Request, Response } from "express";
import PDFDocument from "pdfkit";
import { prisma } from "../prisma";
import { TypeRapport } from "@prisma/client";
import { z } from "zod";

const genererSchema = z.object({
  type: z.nativeEnum(TypeRapport),
  periode: z.string().min(1),
  titre: z.string().optional(),
});

async function buildContenu(type: TypeRapport, periode: string) {
  if (type === TypeRapport.MEMBRES) {
    const total = await prisma.fidele.count();
    const actifs = await prisma.fidele.count({ where: { estActif: true } });
    return { total, actifs, periode };
  }
  if (type === TypeRapport.PRESENCES) {
    const [cultes, pres] = await Promise.all([
      prisma.culte.count(),
      prisma.presence.count({ where: { present: true } }),
    ]);
    return { cultes, presencesMarquees: pres, periode };
  }
  if (type === TypeRapport.FINANCES) {
    const offrandes = await prisma.offrande.aggregate({ _sum: { montant: true } });
    const depenses = await prisma.depenseEglise.aggregate({ _sum: { montant: true } });
    return {
      totalOffrandes: offrandes._sum.montant ?? 0,
      totalDepenses: depenses._sum.montant ?? 0,
      devise: "FCFA",
      periode,
    };
  }
  return { message: "Rapport généré", type, periode };
}

export async function list(_req: Request, res: Response) {
  const items = await prisma.rapport.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { generePar: { select: { email: true } } },
  });
  return res.json(items);
}

export async function generer(req: Request, res: Response) {
  const body = genererSchema.parse(req.body);
  const contenu = await buildContenu(body.type, body.periode);
  const titre = body.titre ?? `Rapport ${body.type} ${body.periode}`;
  const r = await prisma.rapport.create({
    data: {
      titre,
      type: body.type,
      periode: body.periode,
      contenu: contenu as object,
      genereParId: req.auth!.userId,
    },
  });
  return res.status(201).json(r);
}

export async function pdf(req: Request, res: Response) {
  const id = Number(req.params.id);
  const r = await prisma.rapport.findUnique({ where: { id } });
  if (!r) return res.status(404).json({ message: "Rapport introuvable" });

  const doc = new PDFDocument({ margin: 50 });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="rapport-${id}.pdf"`
  );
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
