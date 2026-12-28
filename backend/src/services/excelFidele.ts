import * as XLSX from "xlsx";
import { Genre, PrismaClient } from "@prisma/client";
import * as path from "path";
import { communauteZoneForStorage } from "../constants/communautes";

const COLUMN_MAP: Record<string, string> = {
  "NOM ET PRENOMS": "nomPrenoms",
  GENRE: "genre",
  CONTACT: "contact",
  "DATE DE NAISSANCE": "dateNaissance",
  ANNIVERSAIRE: "anniversaire",
  "LIEU DE NAISSANCE": "lieuNaissance",
  PROFESSION: "profession",
  STATUT: "statutProfessionnel",
  "DOMAINE ACTIVITE": "domaineActivite",
  "STATUT MATRIMONIAL": "statutMatrimonial",
  BAPTISE: "estBaptise",
  "ANNEE DE BAPTÊME": "anneeBapteme",
  "ACTIVITE 1 RELIGIEUSE": "activiteReligieuse1",
  "ACTIVITE 2 RELIGIEUSE": "activiteReligieuse2",
  "ANCIENNE COMMUNAUTE": "ancienneCommunaute",
  "ANCIENNETE CMA G.B.": "ancienneteCma",
  "N° CARTE CMA": "numeroCarte",
  "LIEU DE RESIDENCE": "lieuResidence",
  ZONE: "zone",
  COMMUNAUTE: "zone",
  // Anciens en-têtes de l'export Excel (pour pouvoir réimporter ces fichiers)
  "EST BAPTISE": "estBaptise",
  "ACTIVITE 1": "activiteReligieuse1",
};

/** En-têtes, dans l'ordre, du fichier modèle d'import et de l'export Excel (relisibles par l'import). */
export const ENTETES_IMPORT_FIDELES = [
  "NOM ET PRENOMS",
  "GENRE",
  "CONTACT",
  "DATE DE NAISSANCE",
  "LIEU DE NAISSANCE",
  "PROFESSION",
  "STATUT",
  "DOMAINE ACTIVITE",
  "STATUT MATRIMONIAL",
  "BAPTISE",
  "ANNEE DE BAPTÊME",
  "ACTIVITE 1 RELIGIEUSE",
  "ACTIVITE 2 RELIGIEUSE",
  "ANCIENNE COMMUNAUTE",
  "ANCIENNETE CMA G.B.",
  "N° CARTE CMA",
  "LIEU DE RESIDENCE",
  "ZONE",
] as const;

function normalizeHeader(h: string): string {
  return String(h ?? "")
    .trim()
    .toUpperCase();
}

function parseContact(v: unknown): string | null {
  if (v == null || v === "") return null;
  if (typeof v === "number") {
    return Math.round(v).toString().padStart(10, "0");
  }
  const s = String(v).replace(/\D/g, "");
  if (!s) return null;
  return s.padStart(Math.max(10, s.length), "0").slice(-10);
}

function parseIntField(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : parseInt(String(v), 10);
  return Number.isNaN(n) ? null : Math.floor(n);
}

export function parseDate(v: unknown): Date | null {
  if (v == null || v === "") return null;
  if (v instanceof Date && !Number.isNaN(v.getTime())) return v;
  if (typeof v === "number") {
    const d = XLSX.SSF.parse_date_code(v);
    if (d) return new Date(Date.UTC(d.y, d.m - 1, d.d));
  }
  // Format français JJ/MM/AAAA (ou JJ-MM-AAAA)
  const fr = String(v).trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (fr) {
    const d = new Date(Date.UTC(Number(fr[3]), Number(fr[2]) - 1, Number(fr[1])));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d;
}

export type ParsedFideleRow = {
  nomPrenoms: string;
  genre: Genre;
  contact?: string | null;
  dateNaissance?: Date | null;
  lieuNaissance?: string | null;
  profession?: string | null;
  statutProfessionnel?: string | null;
  domaineActivite?: string | null;
  statutMatrimonial?: string | null;
  estBaptise: boolean;
  anneeBapteme?: number | null;
  activiteReligieuse1?: string | null;
  activiteReligieuse2?: string | null;
  ancienneCommunaute?: string | null;
  ancienneteCma?: number | null;
  numeroCarte?: string | null;
  lieuResidence?: string | null;
  zone?: string | null;
};

export function parseWorkbookRows(workbook: XLSX.WorkBook): ParsedFideleRow[] {
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: null,
    raw: true,
  });
  const result: ParsedFideleRow[] = [];
  for (const row of rows) {
    const mapped: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(row)) {
      const field = COLUMN_MAP[normalizeHeader(k)];
      if (!field) continue;
      mapped[field] = val;
    }
    const dateNaissance =
      parseDate(mapped.dateNaissance) ?? parseDate(mapped.anniversaire);
    let nomPrenoms = mapped.nomPrenoms != null ? String(mapped.nomPrenoms).trim() : "";
    if (!nomPrenoms) {
      const c = parseContact(mapped.contact);
      if (c) nomPrenoms = `À compléter (${c})`;
      else continue;
    }

    const g = String(mapped.genre ?? "M").trim().toUpperCase();
    const genre: Genre = g === "F" ? "F" : "M";

    const baptVal = mapped.estBaptise;
    const estBaptise =
      baptVal === true ||
      String(baptVal ?? "")
        .toLowerCase()
        .includes("oui");

    const numeroCarteRaw =
      mapped.numeroCarte != null ? String(mapped.numeroCarte).trim() : null;
    const numeroCarte =
      numeroCarteRaw && numeroCarteRaw !== "/" ? numeroCarteRaw : null;

    result.push({
      nomPrenoms,
      genre,
      contact: parseContact(mapped.contact),
      dateNaissance,
      lieuNaissance: mapped.lieuNaissance != null ? String(mapped.lieuNaissance) : null,
      profession: mapped.profession != null ? String(mapped.profession) : null,
      statutProfessionnel:
        mapped.statutProfessionnel != null ? String(mapped.statutProfessionnel) : null,
      domaineActivite:
        mapped.domaineActivite != null ? String(mapped.domaineActivite) : null,
      statutMatrimonial:
        mapped.statutMatrimonial != null ? String(mapped.statutMatrimonial) : null,
      estBaptise,
      anneeBapteme: parseIntField(mapped.anneeBapteme),
      activiteReligieuse1:
        mapped.activiteReligieuse1 != null ? String(mapped.activiteReligieuse1) : null,
      activiteReligieuse2:
        mapped.activiteReligieuse2 != null ? String(mapped.activiteReligieuse2) : null,
      ancienneCommunaute:
        mapped.ancienneCommunaute != null ? String(mapped.ancienneCommunaute) : null,
      ancienneteCma: parseIntField(mapped.ancienneteCma),
      numeroCarte,
      lieuResidence: mapped.lieuResidence != null ? String(mapped.lieuResidence) : null,
      zone:
        mapped.zone != null
          ? communauteZoneForStorage(String(mapped.zone))
          : null,
    });
  }
  return result;
}

export async function upsertFidelesFromRows(
  prisma: PrismaClient,
  rows: ParsedFideleRow[],
  yearForCode: number
): Promise<{ created: number; updated: number }> {
  let created = 0;
  let updated = 0;
  let index = 0;
  for (const data of rows) {
    index += 1;
    const codeMembre = `CMA-GB-${yearForCode}-${String(index).padStart(5, "0")}`;
    const orWhere: Array<{ nomPrenoms: string } | { codeMembre: string } | { numeroCarte: string }> = [
      { nomPrenoms: data.nomPrenoms },
      { codeMembre },
    ];
    if (data.numeroCarte) {
      orWhere.push({ numeroCarte: data.numeroCarte });
    }
    const existing = await prisma.fidele.findFirst({
      where: { OR: orWhere },
    });
    const payload = {
      nomPrenoms: data.nomPrenoms,
      genre: data.genre,
      contact: data.contact ?? undefined,
      dateNaissance: data.dateNaissance ?? undefined,
      lieuNaissance: data.lieuNaissance ?? undefined,
      profession: data.profession ?? undefined,
      statutProfessionnel: data.statutProfessionnel ?? undefined,
      domaineActivite: data.domaineActivite ?? undefined,
      statutMatrimonial: data.statutMatrimonial ?? undefined,
      estBaptise: data.estBaptise,
      anneeBapteme: data.anneeBapteme ?? undefined,
      activiteReligieuse1: data.activiteReligieuse1 ?? undefined,
      activiteReligieuse2: data.activiteReligieuse2 ?? undefined,
      ancienneCommunaute: data.ancienneCommunaute ?? undefined,
      ancienneteCma: data.ancienneteCma ?? undefined,
      numeroCarte: data.numeroCarte ?? undefined,
      lieuResidence: data.lieuResidence ?? undefined,
      zone: data.zone
        ? (communauteZoneForStorage(data.zone) ?? undefined)
        : undefined,
    };
    if (existing) {
      await prisma.fidele.update({
        where: { id: existing.id },
        data: { ...payload, codeMembre: existing.codeMembre },
      });
      updated += 1;
    } else {
      await prisma.fidele.create({
        data: { codeMembre, ...payload },
      });
      created += 1;
    }
  }
  return { created, updated };
}

export function loadWorkbookFromFile(filePath: string): XLSX.WorkBook {
  return XLSX.readFile(path.resolve(filePath));
}
