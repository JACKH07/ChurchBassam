import { Request, Response } from "express";
import { prisma } from "../prisma";
import { Role } from "@prisma/client";
import { z } from "zod";
import bcrypt from "bcryptjs";

const zoneSchema = z.object({ nom: z.string().min(1) });
const egliseSchema = z.object({
  nom: z.string().optional(),
  adresse: z.string().optional().nullable(),
  logoUrl: z.string().optional().nullable(),
  contact: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
});

const userUpdateSchema = z.object({
  role: z.nativeEnum(Role).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8).optional(),
  communauteZone: z.string().min(1).max(191).optional().nullable(),
  parentUserId: z.number().int().positive().optional().nullable(),
});

export async function getEglise(_req: Request, res: Response) {
  let info = await prisma.egliseInfo.findFirst();
  if (!info) {
    info = await prisma.egliseInfo.create({ data: { nom: "CMA Grand-Bassam" } });
  }
  return res.json(info);
}

export async function putEglise(req: Request, res: Response) {
  const body = egliseSchema.parse(req.body);
  let info = await prisma.egliseInfo.findFirst();
  if (!info) {
    info = await prisma.egliseInfo.create({
      data: { nom: body.nom ?? "CMA Grand-Bassam", ...body },
    });
  } else {
    info = await prisma.egliseInfo.update({
      where: { id: info.id },
      data: body,
    });
  }
  return res.json(info);
}

export async function listZones(_req: Request, res: Response) {
  const zones = await prisma.zone.findMany({ orderBy: { nom: "asc" } });
  return res.json(zones);
}

export async function createZone(req: Request, res: Response) {
  const body = zoneSchema.parse(req.body);
  const z = await prisma.zone.create({ data: body });
  return res.status(201).json(z);
}

export async function updateZone(req: Request, res: Response) {
  const id = Number(req.params.id);
  const body = zoneSchema.partial().parse(req.body);
  try {
    const z = await prisma.zone.update({ where: { id }, data: body });
    return res.json(z);
  } catch {
    return res.status(404).json({ message: "Zone introuvable" });
  }
}

export async function deleteZone(req: Request, res: Response) {
  const id = Number(req.params.id);
  try {
    await prisma.zone.delete({ where: { id } });
    return res.status(204).send();
  } catch {
    return res.status(404).json({ message: "Zone introuvable" });
  }
}

export async function listUsers(_req: Request, res: Response) {
  const users = await prisma.user.findMany({
    orderBy: { id: "asc" },
    select: {
      id: true,
      email: true,
      role: true,
      isActive: true,
      communauteZone: true,
      parentUserId: true,
      createdAt: true,
    },
  });
  return res.json(users);
}

export async function updateUser(req: Request, res: Response) {
  const id = Number(req.params.id);
  const body = userUpdateSchema.parse(req.body);
  if (body.parentUserId != null) {
    const parent = await prisma.user.findUnique({ where: { id: body.parentUserId } });
    if (!parent) {
      return res.status(400).json({ message: "Compte principal (parentUserId) introuvable" });
    }
    if (body.parentUserId === id) {
      return res.status(400).json({ message: "Un utilisateur ne peut pas être son propre parent" });
    }
  }
  const data: {
    role?: Role;
    isActive?: boolean;
    password?: string;
    communauteZone?: string | null;
    parentUserId?: number | null;
  } = {};
  if (body.role !== undefined) data.role = body.role;
  if (body.isActive !== undefined) data.isActive = body.isActive;
  if (body.password) data.password = await bcrypt.hash(body.password, 10);
  if (body.communauteZone !== undefined) {
    data.communauteZone =
      body.communauteZone === null || body.communauteZone === ""
        ? null
        : body.communauteZone.trim();
  }
  if (body.parentUserId !== undefined) data.parentUserId = body.parentUserId;
  try {
    const u = await prisma.user.update({
      where: { id },
      data,
      select: {
        id: true,
        email: true,
        role: true,
        isActive: true,
        communauteZone: true,
        parentUserId: true,
      },
    });
    return res.json(u);
  } catch {
    return res.status(404).json({ message: "Utilisateur introuvable" });
  }
}

/** Placeholder : sauvegarde BDD = instruction pg_dump manuelle en production */
export async function backupInfo(_req: Request, res: Response) {
  return res.json({
    message:
      "Sauvegarde : mysqldump -h hôte -u utilisateur -p churchbassam > backup.sql, ou export via phpMyAdmin.",
  });
}
