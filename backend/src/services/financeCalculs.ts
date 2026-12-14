/** Fonctions de calcul pures des finances (sans accès BDD, testées dans tests/). */

export class PeriodeInvalideError extends Error {}

/**
 * Période d'un mois calendaire [début, fin] à partir des paramètres de requête.
 * Valeurs absentes → mois courant. Valeurs invalides → PeriodeInvalideError.
 */
export function periodeMois(
  moisRaw: unknown,
  anneeRaw: unknown,
  maintenant: Date = new Date()
): { mois: number; annee: number; debut: Date; fin: Date } {
  const mois = moisRaw === undefined || moisRaw === "" ? maintenant.getMonth() + 1 : Number(moisRaw);
  const annee =
    anneeRaw === undefined || anneeRaw === "" ? maintenant.getFullYear() : Number(anneeRaw);
  if (!Number.isInteger(mois) || mois < 1 || mois > 12) {
    throw new PeriodeInvalideError("Mois invalide (1 à 12).");
  }
  if (!Number.isInteger(annee) || annee < 2000 || annee > 2100) {
    throw new PeriodeInvalideError("Année invalide.");
  }
  return {
    mois,
    annee,
    debut: new Date(annee, mois - 1, 1),
    // Dernier jour du mois, jusqu'à la dernière milliseconde.
    fin: new Date(annee, mois, 0, 23, 59, 59, 999),
  };
}

export interface SommesBilan {
  offrandes: number | null;
  dons: number | null;
  cotisations: number | null;
  depenses: number | null;
}

/** Bilan mensuel : recettes (offrandes + dons + cotisations payées) − dépenses. */
export function calculerBilan(s: SommesBilan) {
  const offrandes = s.offrandes ?? 0;
  const dons = s.dons ?? 0;
  const cotisations = s.cotisations ?? 0;
  const depenses = s.depenses ?? 0;
  const total = offrandes + dons + cotisations;
  return {
    recettes: { offrandes, dons, cotisations, total },
    depenses,
    solde: total - depenses,
  };
}
