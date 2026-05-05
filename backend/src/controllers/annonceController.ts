import { Request, Response } from "express";
import { prisma } from "../prisma";
import { z } from "zod";

const bodySchema = z.object({
  titre: z.string().min(1),
  contenu: z.string().min(1),
  cible: z.string().default("TOUS"),
  dateExpiry: z.coerce.date().optional().nullable(),
});

export async function list(req: Request, res: Response) {
  const now = new Date();
  const items = await prisma.annonce.findMany({
    where: {
      OR: [{ dateExpiry: null }, { dateExpiry: { gte: now } }],
    },
    orderBy: { createdAt: "desc" },
    include: { auteur: { select: { id: true, email: true, role: true } } },
    take: 100,
  });
  return res.json(items);
}

export async function create(req: Request, res: Response) {
  const body = bodySchema.parse(req.body);
  const a = await prisma.annonce.create({
    data: {
      ...body,
      auteurId: req.auth!.userId,
    },
  });
  return res.status(201).json(a);
}

export async function remove(req: Request, res: Response) {
  const id = Number(req.params.id);
  try {
    await prisma.annonce.delete({ where: { id } });
    return res.status(204).send();
  } catch {
    return res.status(404).json({ message: "Annonce introuvable" });
  }
}
