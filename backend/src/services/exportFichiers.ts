import type { Response } from "express";
import PDFDocument from "pdfkit";
import * as XLSX from "xlsx";

/** Outils communs pour les exports Excel / PDF (tableaux simples). */

export type FormatExport = "xlsx" | "pdf";

export function parseFormatExport(raw: unknown): FormatExport | null {
  const f = String(raw ?? "xlsx").toLowerCase();
  return f === "xlsx" || f === "pdf" ? f : null;
}

export type Cellule = string | number | null | undefined;

export interface Colonne {
  titre: string;
  /** Largeur relative dans le PDF (les colonnes sont étirées à la largeur de la page). */
  largeur: number;
}

export interface Tableau {
  /** Nom de la feuille Excel / titre de section dans le PDF. */
  nom: string;
  colonnes: Colonne[];
  lignes: Cellule[][];
}

export interface DocumentExport {
  titre: string;
  sousTitre?: string;
  /** Lignes de résumé affichées en haut du PDF (et dans une feuille « Résumé » en Excel). */
  resume?: string[];
  tableaux: Tableau[];
  nomFichier: string;
}

export function envoyerExcel(res: Response, d: DocumentExport) {
  const wb = XLSX.utils.book_new();
  if (d.resume?.length) {
    const feuille = XLSX.utils.aoa_to_sheet([[d.titre], [d.sousTitre ?? ""], [], ...d.resume.map((l) => [l])]);
    XLSX.utils.book_append_sheet(wb, feuille, "Résumé");
  }
  for (const t of d.tableaux) {
    const feuille = XLSX.utils.aoa_to_sheet([
      t.colonnes.map((c) => c.titre),
      ...t.lignes.map((l) => l.map((v) => (v === null || v === undefined ? "" : v))),
    ]);
    feuille["!cols"] = t.colonnes.map((c) => ({ wch: Math.max(8, Math.round(c.largeur / 5)) }));
    XLSX.utils.book_append_sheet(wb, feuille, t.nom.slice(0, 31));
  }
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  res.setHeader("Content-Disposition", `attachment; filename="${d.nomFichier}.xlsx"`);
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  return res.send(Buffer.from(buf));
}

const NAVY = "#1e2a5a";

export function envoyerPdf(res: Response, d: DocumentExport) {
  const doc = new PDFDocument({
    size: "A4",
    layout: "landscape",
    margin: 30,
    bufferPages: true,
    info: { Title: d.titre },
  });
  res.setHeader("Content-Disposition", `attachment; filename="${d.nomFichier}.pdf"`);
  res.setHeader("Content-Type", "application/pdf");
  doc.pipe(res);

  const gauche = 30;
  const largeurPage = doc.page.width - 60;
  const basPage = () => doc.page.height - 40;
  const hLigne = 16;

  let y = 30;
  doc.font("Helvetica-Bold").fontSize(15).fillColor(NAVY).text(d.titre, gauche, y);
  y = doc.y + 2;
  if (d.sousTitre) {
    doc.font("Helvetica").fontSize(10.5).fillColor("#444").text(d.sousTitre, gauche, y);
    y = doc.y + 6;
  }
  if (d.resume?.length) {
    doc.font("Helvetica").fontSize(9.5).fillColor("#111");
    for (const l of d.resume) {
      doc.text(l, gauche, y);
      y = doc.y + 1;
    }
    y += 8;
  }

  for (const t of d.tableaux) {
    const total = t.colonnes.reduce((s, c) => s + c.largeur, 0);
    const largeurs = t.colonnes.map((c) => (c.largeur / total) * largeurPage);

    const entete = () => {
      let x = gauche;
      doc.rect(gauche, y, largeurPage, hLigne + 2).fill(NAVY);
      doc.font("Helvetica-Bold").fontSize(8.5).fillColor("#fff");
      t.colonnes.forEach((c, i) => {
        doc.text(c.titre, x + 3, y + 5, { width: largeurs[i] - 6, lineBreak: false, ellipsis: true });
        x += largeurs[i];
      });
      y += hLigne + 2;
    };

    if (d.tableaux.length > 1) {
      if (y + 60 > basPage()) {
        doc.addPage();
        y = 30;
      }
      doc.font("Helvetica-Bold").fontSize(11).fillColor(NAVY).text(`${t.nom} (${t.lignes.length})`, gauche, y);
      y = doc.y + 4;
    }
    entete();
    if (t.lignes.length === 0) {
      doc.font("Helvetica-Oblique").fontSize(8.5).fillColor("#666").text("Aucune donnée.", gauche + 3, y + 4);
      y += hLigne + 10;
      continue;
    }
    t.lignes.forEach((ligne, n) => {
      if (y + hLigne > basPage()) {
        doc.addPage();
        y = 30;
        entete();
      }
      if (n % 2) doc.rect(gauche, y, largeurPage, hLigne).fill("#f1f3f8");
      let x = gauche;
      doc.font("Helvetica").fontSize(8).fillColor("#111");
      ligne.forEach((v, i) => {
        doc.text(v === null || v === undefined ? "" : String(v), x + 3, y + 4.5, {
          width: largeurs[i] - 6,
          height: hLigne - 4,
          lineBreak: false,
          ellipsis: true,
        });
        x += largeurs[i];
      });
      y += hLigne;
    });
    y += 14;
  }

  const n = doc.bufferedPageRange().count;
  const edition = new Date().toLocaleDateString("fr-FR");
  for (let p = 0; p < n; p++) {
    doc.switchToPage(p);
    doc
      .font("Helvetica")
      .fontSize(7.5)
      .fillColor("#777")
      .text(`CMA Grand-Bassam — édité le ${edition} — document interne`, gauche, doc.page.height - 25, {
        lineBreak: false,
      })
      .text(`Page ${p + 1} / ${n}`, doc.page.width - 90, doc.page.height - 25, { lineBreak: false });
  }
  doc.end();
}

export function envoyerDocument(res: Response, format: FormatExport, d: DocumentExport) {
  return format === "pdf" ? envoyerPdf(res, d) : envoyerExcel(res, d);
}

export function dateFR(d: Date | string | null | undefined): string {
  if (!d) return "";
  const date = d instanceof Date ? d : new Date(d);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("fr-FR");
}

export function montantFCFA(n: number): string {
  return `${Math.round(n).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ")} FCFA`;
}
