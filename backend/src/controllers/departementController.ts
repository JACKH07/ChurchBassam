import { Request, Response } from "express";
import { prisma } from "../prisma";
import { Role, TypeDepartement } from "@prisma/client";
import { z } from "zod";
import { fideleWhereCommunaute } from "../utils/communauteScope";
import {
  assertResponsableOwnsDepartement,
  departementIdsForResponsable,
} from "../utils/departementScope";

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

export async function list(req: Request, res: Response) {
  const auth = req.auth!;
  let where = {};
  if (auth.role === Role.RESPONSABLE) {
    const ids = await departementIdsForResponsable(auth.userId);
    where = { id: { in: ids.length ? ids : [-1] } };
  }
  const items = await prisma.departement.findMany({
    where,
    orderBy: { nom: "asc" },
    include: {
      responsable: {
        select: {
          id: true,
          nomPrenoms: true,
          codeMembre: true,
          contact: true,
          photoUrl: true,
        },
      },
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
    if (body.responsableId) {
      await prisma.fideleOnDepartement.upsert({
        where: {
          fideleId_departementId: {
            fideleId: body.responsableId,
            departementId: id,
          },
        },
        create: {
          fideleId: body.responsableId,
          departementId: id,
          role: "Responsable",
        },
        update: { role: "Responsable" },
      });
    }
    return res.json(d);
  } catch {
    return res.status(404).json({ message: "Département introuvable" });
  }
}

export async function getById(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!(await assertResponsableOwnsDepartement(req.auth!, id))) {
    return res.status(403).json({ message: "Accès refusé à ce département" });
  }
  const d = await prisma.departement.findUnique({
    where: { id },
    include: {
      responsable: {
        select: {
          id: true,
          nomPrenoms: true,
          codeMembre: true,
          contact: true,
          email: true,
          photoUrl: true,
        },
      },
      _count: { select: { membres: true } },
    },
  });
  if (!d) return res.status(404).json({ message: "Département introuvable" });
  return res.json(d);
}

export async function membres(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!(await assertResponsableOwnsDepartement(req.auth!, id))) {
    return res.status(403).json({ message: "Accès refusé à ce département" });
  }
  const scope = fideleWhereCommunaute(req.auth!);
  const dept = await prisma.departement.findUnique({
    where: { id },
    select: {
      id: true,
      nom: true,
      responsableId: true,
      responsable: {
        select: {
          id: true,
          nomPrenoms: true,
          codeMembre: true,
          contact: true,
          photoUrl: true,
        },
      },
    },
  });
  if (!dept) return res.status(404).json({ message: "Département introuvable" });

  const rows = await prisma.fideleOnDepartement.findMany({
    where: {
      departementId: id,
      ...(Object.keys(scope).length > 0 ? { fidele: scope } : {}),
    },
    include: {
      fidele: {
        select: {
          id: true,
          codeMembre: true,
          nomPrenoms: true,
          contact: true,
          genre: true,
          photoUrl: true,
          estActif: true,
        },
      },
    },
  });

  // Responsable en tête de liste
  const sorted = [...rows].sort((a, b) => {
    const aIs = a.fideleId === dept.responsableId ? 0 : 1;
    const bIs = b.fideleId === dept.responsableId ? 0 : 1;
    if (aIs !== bIs) return aIs - bIs;
    return a.fidele.nomPrenoms.localeCompare(b.fidele.nomPrenoms, "fr");
  });

  return res.json({
    departement: dept,
    membres: sorted.map((r) => ({
      ...r,
      estResponsable: r.fideleId === dept.responsableId,
    })),
  });
}

export async function addMembreToDept(req: Request, res: Response) {
  const departementId = Number(req.params.id);
  const body = addMembre.parse(req.body);
  if (!(await assertResponsableOwnsDepartement(req.auth!, departementId))) {
    return res.status(403).json({ message: "Accès refusé à ce département" });
  }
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
      role: body.role ?? "Membre",
    },
    update: { role: body.role ?? undefined },
  });
  return res.status(201).json(row);
}

/** Recherche de fidèles à ajouter (hors membres déjà liés) — sans filtre « déjà dans le département ». */
export async function searchCandidats(req: Request, res: Response) {
  const departementId = Number(req.params.id);
  if (!(await assertResponsableOwnsDepartement(req.auth!, departementId))) {
    return res.status(403).json({ message: "Accès refusé à ce département" });
  }
  const search = String(req.query.search ?? "").trim();
  if (search.length < 2) {
    return res.json({ data: [] });
  }

  const scope = fideleWhereCommunaute(req.auth!);
  const items = await prisma.fidele.findMany({
    where: {
      AND: [
        {
          OR: [
            { nomPrenoms: { contains: search } },
            { codeMembre: { contains: search } },
          ],
        },
        { departements: { none: { departementId } } },
        ...(Object.keys(scope).length > 0 ? [scope] : []),
      ],
    },
    take: 20,
    orderBy: { nomPrenoms: "asc" },
    select: {
      id: true,
      nomPrenoms: true,
      codeMembre: true,
      contact: true,
    },
  });

  return res.json({ data: items });
}

export async function removeMembre(req: Request, res: Response) {
  const departementId = Number(req.params.id);
  const fideleId = Number(req.params.fideleId);
  if (!(await assertResponsableOwnsDepartement(req.auth!, departementId))) {
    return res.status(403).json({ message: "Accès refusé à ce département" });
  }
  const dept = await prisma.departement.findUnique({
    where: { id: departementId },
    select: { responsableId: true },
  });
  if (dept?.responsableId === fideleId) {
    return res.status(400).json({
      message: "Impossible de retirer le responsable du département. Changez d’abord le responsable.",
    });
  }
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
