import { Request, Response } from "express";
import * as XLSX from "xlsx";
import { prisma } from "../prisma";
import { fideleWhereCommunaute } from "../utils/communauteScope";
import { dateFR, envoyerPdf, parseFormatExport } from "../services/exportFichiers";
import { PeriodeInvalideError, periodeMois } from "../services/financeCalculs";

export async function exportExcel(req: Request, res: Response) {
  const format = parseFormatExport(req.query.format);
  if (!format) return res.status(400).json({ message: "Format invalide (xlsx ou pdf)." });
  const culteId = req.query.culteId ? Number(req.query.culteId) : null;
  let periode: ReturnType<typeof periodeMois>;
  try {
    periode = periodeMois(req.query.mois, req.query.annee);
  } catch (e) {
    if (e instanceof PeriodeInvalideError) return res.status(400).json({ message: e.message });
    throw e;
  }
  const { mois, annee } = periode;

  const fScope = fideleWhereCommunaute(req.auth!);
  const fideleWhere = Object.keys(fScope).length > 0 ? fScope : undefined;

  let presences;
  if (culteId) {
    presences = await prisma.presence.findMany({
      where: { culteId, ...(fideleWhere ? { fidele: fideleWhere } : {}) },
      include: { fidele: true, culte: true },
    });
  } else {
    const start = periode.debut;
    const end = periode.fin;
    presences = await prisma.presence.findMany({
      where: {
        culte: { date: { gte: start, lte: end } },
        ...(fideleWhere ? { fidele: fideleWhere } : {}),
      },
      include: { fidele: true, culte: true },
    });
  }

  presences.sort(
    (a, b) =>
      a.culte.date.getTime() - b.culte.date.getTime() ||
      a.fidele.nomPrenoms.localeCompare(b.fidele.nomPrenoms, "fr")
  );
  const libellePeriode = culteId
    ? presences[0]
      ? `${presences[0].culte.titre} du ${dateFR(presences[0].culte.date)}`
      : "Culte sélectionné"
    : `${String(mois).padStart(2, "0")}/${annee}`;

  if (format === "pdf") {
    const presents = presences.filter((p) => p.present).length;
    return envoyerPdf(res, {
      titre: "CMA Grand-Bassam — Présences aux cultes",
      sousTitre: `Période : ${libellePeriode}`,
      resume: [
        `Pointages : ${presences.length} — Présents : ${presents} — Absents : ${presences.length - presents}`,
      ],
      nomFichier: `presences-${culteId ? `culte-${culteId}` : `${annee}-${String(mois).padStart(2, "0")}`}`,
      tableaux: [
        {
          nom: "Présences",
          colonnes: [
            { titre: "Date", largeur: 60 },
            { titre: "Culte", largeur: 160 },
            { titre: "Code membre", largeur: 100 },
            { titre: "Nom et prénoms", largeur: 180 },
            { titre: "Communauté", largeur: 80 },
            { titre: "Présent", largeur: 50 },
          ],
          lignes: presences.map((p) => [
            dateFR(p.culte.date),
            p.culte.titre,
            p.fidele.codeMembre,
            p.fidele.nomPrenoms,
            p.fidele.zone,
            p.present ? "Oui" : "Non",
          ]),
        },
      ],
    });
  }

  const sheet = XLSX.utils.json_to_sheet(
    presences.map((p) => ({
      "CODE MEMBRE": p.fidele.codeMembre,
      NOM: p.fidele.nomPrenoms,
      PRESENT: p.present ? "Oui" : "Non",
      CULTE: p.culte.titre,
      DATE_CULTE: dateFR(p.culte.date),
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
