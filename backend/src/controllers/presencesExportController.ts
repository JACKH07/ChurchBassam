import { Request, Response } from "express";
import * as XLSX from "xlsx";
import { prisma } from "../prisma";
import { fideleWhereCommunaute } from "../utils/communauteScope";

export async function exportExcel(req: Request, res: Response) {
  const culteId = req.query.culteId ? Number(req.query.culteId) : null;
  const mois = req.query.mois ? Number(req.query.mois) : new Date().getMonth() + 1;
  const annee = req.query.annee ? Number(req.query.annee) : new Date().getFullYear();

  const fScope = fideleWhereCommunaute(req.auth!);
  const fideleWhere = Object.keys(fScope).length > 0 ? fScope : undefined;

  let presences;
  if (culteId) {
    presences = await prisma.presence.findMany({
      where: { culteId, ...(fideleWhere ? { fidele: fideleWhere } : {}) },
      include: { fidele: true, culte: true },
    });
  } else {
    const start = new Date(annee, mois - 1, 1);
    const end = new Date(annee, mois, 0, 23, 59, 59);
    presences = await prisma.presence.findMany({
      where: {
        culte: { date: { gte: start, lte: end } },
        ...(fideleWhere ? { fidele: fideleWhere } : {}),
      },
      include: { fidele: true, culte: true },
    });
  }

  const sheet = XLSX.utils.json_to_sheet(
    presences.map((p) => ({
      "CODE MEMBRE": p.fidele.codeMembre,
      NOM: p.fidele.nomPrenoms,
      PRESENT: p.present ? "Oui" : "Non",
      CULTE: p.culte.titre,
      DATE_CULTE: p.culte.date.toISOString(),
    }))
  );
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, "Presences");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="presences.xlsx"'
  );
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  return res.send(Buffer.from(buf));
}
