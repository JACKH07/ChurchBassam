import { Request, Response } from "express";
import PDFDocument from "pdfkit";
import PptxGenJS from "pptxgenjs";
import { prisma } from "../prisma";
import { TypeRapport, StatutActivite } from "@prisma/client";
import { z } from "zod";

const genererSchema = z.object({
  type: z.nativeEnum(TypeRapport),
  periode: z.string().min(1),
  titre: z.string().optional(),
});

const PERIODIQUES = [TypeRapport.MENSUEL, TypeRapport.TRIMESTRIEL, TypeRapport.ANNUEL];

function parsePeriode(type: TypeRapport, periode: string): { debut: Date; fin: Date } {
  const trimestreMatch = periode.match(/^(\d{4})-Q([1-4])$/i);
  const moisMatch = periode.match(/^(\d{4})-(\d{1,2})$/);
  const anneeMatch = periode.match(/^(\d{4})$/);

  if (type === TypeRapport.TRIMESTRIEL && trimestreMatch) {
    const annee = Number(trimestreMatch[1]);
    const trimestre = Number(trimestreMatch[2]);
    const moisDebut = (trimestre - 1) * 3;
    return {
      debut: new Date(annee, moisDebut, 1),
      fin: new Date(annee, moisDebut + 3, 0, 23, 59, 59),
    };
  }
  if (type === TypeRapport.MENSUEL && moisMatch) {
    const annee = Number(moisMatch[1]);
    const mois = Number(moisMatch[2]);
    return {
      debut: new Date(annee, mois - 1, 1),
      fin: new Date(annee, mois, 0, 23, 59, 59),
    };
  }
  if (anneeMatch) {
    const annee = Number(anneeMatch[1]);
    return {
      debut: new Date(annee, 0, 1),
      fin: new Date(annee, 11, 31, 23, 59, 59),
    };
  }
  // Périodes au format libre (non reconnues) : année civile en cours
  const annee = new Date().getFullYear();
  return { debut: new Date(annee, 0, 1), fin: new Date(annee, 11, 31, 23, 59, 59) };
}

async function buildBilanPeriode(periode: string, debut: Date, fin: Date) {
  const [activites, offrandes, depenses] = await Promise.all([
    prisma.activite.findMany({
      where: { dateDebut: { gte: debut, lte: fin } },
      include: { departement: true },
      orderBy: { dateDebut: "asc" },
    }),
    prisma.offrande.aggregate({
      _sum: { montant: true },
      where: { createdAt: { gte: debut, lte: fin } },
    }),
    prisma.depenseEglise.aggregate({
      _sum: { montant: true },
      where: { date: { gte: debut, lte: fin } },
    }),
  ]);

  const parStatut = Object.values(StatutActivite).reduce<Record<string, number>>((acc, s) => {
    acc[s] = activites.filter((a) => a.statut === s).length;
    return acc;
  }, {});

  const totalOffrandes = offrandes._sum.montant ?? 0;
  const totalDepenses = depenses._sum.montant ?? 0;

  return {
    periode,
    dateDebut: debut,
    dateFin: fin,
    activites: {
      total: activites.length,
      parStatut,
      liste: activites.map((a) => ({
        titre: a.titre,
        type: a.type,
        dateDebut: a.dateDebut,
        lieu: a.lieu,
        statut: a.statut,
        departement: a.departement?.nom ?? null,
      })),
    },
    bilan: {
      totalOffrandes,
      totalDepenses,
      solde: totalOffrandes - totalDepenses,
      devise: "FCFA",
    },
  };
}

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
  if (PERIODIQUES.includes(type)) {
    const { debut, fin } = parsePeriode(type, periode);
    return buildBilanPeriode(periode, debut, fin);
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

const NAVY = "1B2A4A";
const GOLD = "C79A3E";
const LIGHT = "F5F1E8";

function formatMontant(n: number) {
  return `${n.toLocaleString("fr-FR")} FCFA`;
}

export async function pptx(req: Request, res: Response) {
  const id = Number(req.params.id);
  const r = await prisma.rapport.findUnique({ where: { id } });
  if (!r) return res.status(404).json({ message: "Rapport introuvable" });

  const contenu = r.contenu as any;
  const deck = new PptxGenJS();
  deck.defineLayout({ name: "CMA", width: 10, height: 5.63 });
  deck.layout = "CMA";

  // Slide 1 : titre
  const titreSlide = deck.addSlide();
  titreSlide.background = { color: NAVY };
  titreSlide.addText(r.titre, {
    x: 0.5,
    y: 2.0,
    w: 9,
    h: 1,
    fontSize: 32,
    bold: true,
    color: "FFFFFF",
    align: "center",
  });
  titreSlide.addText(`Période : ${r.periode}`, {
    x: 0.5,
    y: 3.0,
    w: 9,
    h: 0.5,
    fontSize: 16,
    color: GOLD,
    align: "center",
  });
  titreSlide.addText(`Généré le ${r.createdAt.toLocaleDateString("fr-FR")}`, {
    x: 0.5,
    y: 3.5,
    w: 9,
    h: 0.4,
    fontSize: 12,
    color: "CCCCCC",
    align: "center",
  });

  const activites = contenu?.activites;
  const bilan = contenu?.bilan;

  if (activites) {
    // Slide 2 : résumé des activités
    const slide = deck.addSlide();
    slide.addText("Rapport d'activités", {
      x: 0.4,
      y: 0.3,
      w: 9.2,
      h: 0.6,
      fontSize: 24,
      bold: true,
      color: NAVY,
    });
    slide.addText(`${activites.total} activité(s) sur la période`, {
      x: 0.4,
      y: 0.95,
      w: 9.2,
      h: 0.4,
      fontSize: 14,
      color: "555555",
    });

    const statutRows: string[][] = Object.entries(activites.parStatut ?? {}).map(
      ([statut, n]) => [statut, String(n)]
    );
    if (statutRows.length) {
      slide.addTable(
        [
          [
            { text: "Statut", options: { bold: true, fill: { color: NAVY }, color: "FFFFFF" } },
            { text: "Nombre", options: { bold: true, fill: { color: NAVY }, color: "FFFFFF" } },
          ],
          ...statutRows.map((row) => row.map((text) => ({ text }))),
        ],
        { x: 0.4, y: 1.5, w: 3.2, colW: [2, 1.2], fontSize: 11, border: { type: "solid", color: "DDDDDD" } }
      );
    }

    const liste = (activites.liste ?? []).slice(0, 8);
    if (liste.length) {
      slide.addTable(
        [
          [
            { text: "Activité", options: { bold: true, fill: { color: GOLD }, color: "FFFFFF" } },
            { text: "Date", options: { bold: true, fill: { color: GOLD }, color: "FFFFFF" } },
            { text: "Statut", options: { bold: true, fill: { color: GOLD }, color: "FFFFFF" } },
          ],
          ...liste.map((a: any) => [
            { text: a.titre },
            { text: new Date(a.dateDebut).toLocaleDateString("fr-FR") },
            { text: a.statut },
          ]),
        ],
        { x: 3.9, y: 1.5, w: 5.7, colW: [3, 1.4, 1.3], fontSize: 10, border: { type: "solid", color: "DDDDDD" } }
      );
    }
  }

  if (bilan) {
    // Slide 3 : bilan financier
    const slide = deck.addSlide();
    slide.addText("Bilan financier", {
      x: 0.4,
      y: 0.3,
      w: 9.2,
      h: 0.6,
      fontSize: 24,
      bold: true,
      color: NAVY,
    });

    slide.addChart(
      deck.ChartType.bar,
      [
        {
          name: "Montant (FCFA)",
          labels: ["Offrandes", "Dépenses"],
          values: [bilan.totalOffrandes, bilan.totalDepenses],
        },
      ],
      {
        x: 0.4,
        y: 1.1,
        w: 5.2,
        h: 3.4,
        chartColors: [GOLD, NAVY],
        showLegend: false,
        showValue: true,
      }
    );

    const soldeColor = bilan.solde >= 0 ? "2E7D32" : "C62828";
    slide.addText(
      [
        { text: "Total offrandes\n", options: { fontSize: 14, color: "555555", breakLine: true } },
        { text: `${formatMontant(bilan.totalOffrandes)}\n\n`, options: { fontSize: 20, bold: true, color: NAVY, breakLine: true } },
        { text: "Total dépenses\n", options: { fontSize: 14, color: "555555", breakLine: true } },
        { text: `${formatMontant(bilan.totalDepenses)}\n\n`, options: { fontSize: 20, bold: true, color: NAVY, breakLine: true } },
        { text: "Solde\n", options: { fontSize: 14, color: "555555", breakLine: true } },
        { text: formatMontant(bilan.solde), options: { fontSize: 22, bold: true, color: soldeColor } },
      ],
      { x: 5.9, y: 1.1, w: 3.7, h: 3.4, fill: { color: LIGHT }, align: "left", valign: "top", margin: 12 }
    );
  }

  const buffer = (await deck.write({ outputType: "nodebuffer" })) as Buffer;
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation"
  );
  res.setHeader("Content-Disposition", `attachment; filename="rapport-${id}.pptx"`);
  res.send(buffer);
}
