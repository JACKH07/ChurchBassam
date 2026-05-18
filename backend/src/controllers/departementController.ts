import { Request, Response } from "express";
import { prisma } from "../prisma";
import { TypeDepartement } from "@prisma/client";
import { z } from "zod";
import { fideleWhereCommunaute } from "../utils/communauteScope";

const deptBody = z.object({
  nom: z.string().min(1),
  description: z.string().optional().nullable(),
  type: z.nativeEnum(TypeDepartement),
  responsableId: z.number().int().positive().optional().nullable(),
});

const addMembre = z.object({
  fideleId: z.number().int().positive(),
  role: z.string().optional().nullable(),
});

export async function list(_req: Request, res: Response) {
  const items = await prisma.departement.findMany({
    orderBy: { nom: "asc" },
    include: {
      responsable: true,
      _count: { select: { membres: true } },
    },
  });
  return res.json(items);
}

export async function create(req: Request, res: Response) {
  const body = deptBody.parse(req.body);
  const d = await prisma.departement.create({ data: body });
  return res.status(201).json(d);
}

export async function update(req: Request, res: Response) {
  const id = Number(req.params.id);
  const body = deptBody.partial().parse(req.body);
  try {
    const d = await prisma.departement.update({ where: { id }, data: body });
    return res.json(d);
  } catch {
    return res.status(404).json({ message: "Département introuvable" });
  }
}

export async function membres(req: Request, res: Response) {
  const id = Number(req.params.id);
  const scope = fideleWhereCommunaute(req.auth!);
  const rows = await prisma.fideleOnDepartement.findMany({
    where: {
      departementId: id,
      ...(Object.keys(scope).length > 0 ? { fidele: scope } : {}),
    },
    include: { fidele: true },
  });
  return res.json(rows);
}

export async function addMembreToDept(req: Request, res: Response) {
  const departementId = Number(req.params.id);
  const body = addMembre.parse(req.body);
  const scope = fideleWhereCommunaute(req.auth!);
  if (Object.keys(scope).length > 0) {
    const inZone = await prisma.fidele.findFirst({
      where: { id: body.fideleId, ...scope },
      select: { id: true },
    });
    if (!inZone) {
      return res.status(403).json({ message: "Ce fidèle n’appartient pas à votre communauté" });
    }
  }
  const row = await prisma.fideleOnDepartement.upsert({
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

export async function removeMembre(req: Request, res: Response) {
  const departementId = Number(req.params.id);
  const fideleId = Number(req.params.fideleId);
  const scope = fideleWhereCommunaute(req.auth!);
  if (Object.keys(scope).length > 0) {
    const inZone = await prisma.fidele.findFirst({
      where: { id: fideleId, ...scope },
      select: { id: true },
    });
    if (!inZone) {
      return res.status(403).json({ message: "Ce fidèle n’appartient pas à votre communauté" });
    }
  }
  try {
    await prisma.fideleOnDepartement.delete({
      where: { fideleId_departementId: { fideleId, departementId } },
    });
    return res.status(204).send();
  } catch {
    return res.status(404).json({ message: "Lien introuvable" });
  }
}
