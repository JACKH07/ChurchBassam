import { Request, Response } from "express";
import { prisma } from "../prisma";
import { StatutActivite } from "@prisma/client";
import { z } from "zod";

const bodySchema = z.object({
  titre: z.string().min(1),
  description: z.string().optional().nullable(),
  type: z.string().min(1),
  dateDebut: z.coerce.date(),
  dateFin: z.coerce.date().optional().nullable(),
  lieu: z.string().optional().nullable(),
  responsableId: z.number().int().optional().nullable(),
  departementId: z.number().int().optional().nullable(),
  statut: z.nativeEnum(StatutActivite).optional(),
});

export async function list(req: Request, res: Response) {
  const statut = req.query.statut as StatutActivite | undefined;
  const items = await prisma.activite.findMany({
    where: statut ? { statut } : undefined,
    orderBy: { dateDebut: "asc" },
    include: { departement: true },
  });
  return res.json(items);
}

export async function create(req: Request, res: Response) {
  const body = bodySchema.parse(req.body);
  const a = await prisma.activite.create({ data: body });
  return res.status(201).json(a);
}

export async function update(req: Request, res: Response) {
  const id = Number(req.params.id);
  const body = bodySchema.partial().parse(req.body);
  try {
    const a = await prisma.activite.update({ where: { id }, data: body });
    return res.json(a);
  } catch {
    return res.status(404).json({ message: "Activité introuvable" });
  }
}

export async function remove(req: Request, res: Response) {
  const id = Number(req.params.id);
  try {
    await prisma.activite.delete({ where: { id } });
    return res.status(204).send();
  } catch {
    return res.status(404).json({ message: "Activité introuvable" });
  }
}

export async function calendrier(req: Request, res: Response) {
  const debut = req.query.debut ? new Date(String(req.query.debut)) : new Date();
  const fin = req.query.fin
    ? new Date(String(req.query.fin))
    : new Date(debut.getFullYear(), debut.getMonth() + 2, 0);
  const items = await prisma.activite.findMany({
    where: {
      dateDebut: { gte: debut, lte: fin },
    },
    orderBy: { dateDebut: "asc" },
    include: { departement: true },
  });
  return res.json(items);
}
