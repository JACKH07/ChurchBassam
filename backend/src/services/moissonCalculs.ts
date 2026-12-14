import { StatutPaiement } from "@prisma/client";

/** Fonctions de calcul pures de l'Espace Moisson (sans accès BDD, testées dans tests/). */

/**
 * Statut d'une cotisation à partir des montants.
 * - montant attendu > 0 : PAYE dès que le payé atteint l'attendu
 * - pas de montant attendu : PAYE dès qu'un versement existe
 * Un statut explicite (saisi par l'utilisateur) est prioritaire.
 */
export function statutPaiement(
  montantAttendu: number,
  montantPaye: number,
  explicit?: StatutPaiement
): StatutPaiement {
  if (explicit) return explicit;
  if (montantPaye > 0 && (montantAttendu <= 0 || montantPaye >= montantAttendu)) {
    return StatutPaiement.PAYE;
  }
  return StatutPaiement.EN_ATTENTE;
}

export function resteAPayer(montantAttendu: number, montantPaye: number): number {
  return Math.max(0, montantAttendu - montantPaye);
}

/** Pourcentage arrondi à 1 décimale ; 0 si rien n'est attendu. */
export function tauxRecouvrementPct(totalAttendu: number, totalPaye: number): number {
  return totalAttendu > 0 ? Math.round((totalPaye / totalAttendu) * 1000) / 10 : 0;
}

export interface VersementInput {
  /** Cotisation existante du fidèle pour la campagne (null si première fois). */
  existant: { montantAttendu: number; montantPaye: number } | null;
  /** Nouveau montant attendu ; si absent, on garde celui de la cotisation existante. */
  montantAttendu?: number;
  montantVerse: number;
  /** AJOUT : s'ajoute au déjà payé ; REMPLACER : devient le total payé. */
  mode: "AJOUT" | "REMPLACER";
}

/** Nouveaux montants et statut après un versement d'un fidèle. */
export function calculerVersement(input: VersementInput) {
  const montantAttendu = input.montantAttendu ?? input.existant?.montantAttendu ?? 0;
  const montantPaye =
    input.mode === "REMPLACER"
      ? input.montantVerse
      : (input.existant?.montantPaye ?? 0) + input.montantVerse;
  return {
    montantAttendu,
    montantPaye,
    resteAPayer: resteAPayer(montantAttendu, montantPaye),
    statut: statutPaiement(montantAttendu, montantPaye),
  };
}

export function libelleFamille(famille: string | null, nucleaire: string | null): string {
  if (famille === "Famille nucléaire" && nucleaire) return `Famille nucléaire — ${nucleaire}`;
  return famille || "Non renseignée";
}

export type FamilleResume = {
  famille: string;
  totalAttendu: number;
  totalPaye: number;
  resteAPayer: number;
  nb: number;
};

export interface LigneFamilleAgregee {
  famille: string | null;
  familleNucleaireNom: string | null;
  _sum: { montantAttendu: number | null; montantPaye: number | null };
  _count: { _all: number };
}

/**
 * Regroupe les agrégats (famille, famille nucléaire) par libellé affiché.
 * Plusieurs lignes peuvent tomber sous le même libellé (ex. famille nulle et vide).
 * Tri : montant payé décroissant.
 */
export function regrouperParFamille(lignes: LigneFamilleAgregee[]): FamilleResume[] {
  const map = new Map<string, FamilleResume>();
  for (const l of lignes) {
    const famille = libelleFamille(l.famille, l.familleNucleaireNom);
    const e = map.get(famille) ?? { famille, totalAttendu: 0, totalPaye: 0, resteAPayer: 0, nb: 0 };
    e.totalAttendu += l._sum.montantAttendu ?? 0;
    e.totalPaye += l._sum.montantPaye ?? 0;
    e.nb += l._count._all;
    map.set(famille, e);
  }
  return [...map.values()]
    .map((e) => ({ ...e, resteAPayer: resteAPayer(e.totalAttendu, e.totalPaye) }))
    .sort((a, b) => b.totalPaye - a.totalPaye);
}
