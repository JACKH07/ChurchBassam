import { Request, Response } from "express";
import { prisma } from "../prisma";
import { TypeCulte } from "@prisma/client";
import { z } from "zod";
import { fideleWhereCommunaute } from "../utils/communauteScope";

const culteBody = z.object({
  titre: z.string().min(1),
  type: z.nativeEnum(TypeCulte),
  date: z.coerce.date(),
  lieu: z.string().optional(),
  predicateur: z.string().optional().nullable(),
  theme: z.string().optional().nullable(),
  observations: z.string().optional().nullable(),
});

const culteDetailsBody = z.object({
  predicateur: z.string().optional().nullable(),
  dirigeant: z.string().optional().nullable(),
  nbPresents: z.number().int().nonnegative().optional().nullable(),
  nbVisiteurs: z.number().int().nonnegative().optional().nullable(),
});

const presencesBody = z.object({
  fideleIds: z.array(z.number().int().positive()),
  present: z.boolean().default(true),
});

export async function getById(req: Request, res: Response) {
  const id = Number(req.params.id);
  const scope = fideleWhereCommunaute(req.auth!);
  const c = await prisma.culte.findUnique({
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
  if (!c) return res.status(404).json({ message: "Culte introuvable" });
  return res.json(c);
}

export async function list(req: Request, res: Response) {
  const page = Number(req.query.page) || 1;
  const limit = Math.min(Number(req.query.limit) || 20, 100);
  const [total, items] = await Promise.all([
    prisma.culte.count(),
    prisma.culte.findMany({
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
  const offrandesAgg = await prisma.offrande.groupBy({
    by: ["culteId"],
    where: { culteId: { in: items.map((i) => i.id) } },
    _sum: { montant: true },
  });
  const totalByCulteId = new Map(
    offrandesAgg.map((o) => [o.culteId, o._sum.montant ?? 0])
  );
  const data = items.map((i) => ({
    ...i,
    totalOffrandes: totalByCulteId.get(i.id) ?? 0,
  }));
  return res.json({
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
}

export async function create(req: Request, res: Response) {
  const body = culteBody.parse(req.body);
  const c = await prisma.culte.create({
    data: {
      ...body,
      lieu: body.lieu ?? "Temple CMA Grand-Bassam",
    },
  });
  return res.status(201).json(c);
}

export async function updateDetails(req: Request, res: Response) {
  const id = Number(req.params.id);
  const body = culteDetailsBody.parse(req.body);
  try {
    const c = await prisma.culte.update({
      where: { id },
      data: {
        predicateur: body.predicateur ?? undefined,
        dirigeant: body.dirigeant ?? undefined,
        nbPresents: body.nbPresents ?? undefined,
        nbVisiteurs: body.nbVisiteurs ?? undefined,
      },
    });
    return res.json(c);
  } catch {
    return res.status(404).json({ message: "Culte introuvable" });
  }
}

export async function remove(req: Request, res: Response) {
  const id = Number(req.params.id);
  try {
    await prisma.culte.delete({ where: { id } });
    return res.status(204).send();
  } catch {
    return res.status(404).json({ message: "Culte introuvable" });
  }
}

export async function getPresences(req: Request, res: Response) {
  const culteId = Number(req.params.id);
  const scope = fideleWhereCommunaute(req.auth!);
  const rows = await prisma.presence.findMany({
    where: {
      culteId,
      ...(Object.keys(scope).length > 0 ? { fidele: scope } : {}),
    },
    include: { fidele: true },
  });
  return res.json(rows);
}

export async function postPresences(req: Request, res: Response) {
  const culteId = Number(req.params.id);
  const body = presencesBody.parse(req.body);
  const scope = fideleWhereCommunaute(req.auth!);
  if (Object.keys(scope).length > 0) {
    const ok = await prisma.fidele.count({
      where: { id: { in: body.fideleIds }, ...scope },
    });
    if (ok !== body.fideleIds.length) {
      return res.status(400).json({
        message: "Un ou plusieurs fidèles ne font pas partie de votre communauté",
      });
    }
  }
  await prisma.$transaction(
    body.fideleIds.map((fideleId) =>
      prisma.presence.upsert({
        where: { fideleId_culteId: { fideleId, culteId } },
        create: { fideleId, culteId, present: body.present },
        update: { present: body.present },
      })
    )
  );
  const list = await prisma.presence.findMany({
    where: { culteId },
    include: { fidele: true },
  });
  return res.json(list);
}
