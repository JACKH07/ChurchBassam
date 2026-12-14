import { test } from "node:test";
import assert from "node:assert/strict";
import { calculerBilan, periodeMois, PeriodeInvalideError } from "../src/services/financeCalculs";

test("periodeMois : couvre tout le mois, dernière milliseconde incluse", () => {
  const p = periodeMois("2", "2024");
  assert.equal(p.mois, 2);
  assert.equal(p.annee, 2024);
  assert.deepEqual(p.debut, new Date(2024, 1, 1));
  assert.deepEqual(p.fin, new Date(2024, 1, 29, 23, 59, 59, 999), "février bissextile");
  assert.equal(periodeMois("12", "2026").fin.getDate(), 31);
});

test("periodeMois : mois courant par défaut", () => {
  const p = periodeMois(undefined, undefined, new Date(2026, 11, 14));
  assert.equal(p.mois, 12);
  assert.equal(p.annee, 2026);
});

test("periodeMois : rejette les valeurs invalides au lieu de produire une date invalide", () => {
  for (const [m, a] of [["0", "2026"], ["13", "2026"], ["abc", "2026"], ["1.5", "2026"], ["3", "1999"], ["3", "xyz"]]) {
    assert.throws(() => periodeMois(m, a), PeriodeInvalideError, `${m}/${a}`);
  }
});

test("calculerBilan : recettes = offrandes + dons + cotisations payées ; solde = recettes − dépenses", () => {
  assert.deepEqual(
    calculerBilan({ offrandes: 150000, dons: 50000, cotisations: 25000, depenses: 80000 }),
    {
      recettes: { offrandes: 150000, dons: 50000, cotisations: 25000, total: 225000 },
      depenses: 80000,
      solde: 145000,
    }
  );
});

test("calculerBilan : sommes nulles (aucune ligne) traitées comme 0, solde négatif possible", () => {
  assert.deepEqual(calculerBilan({ offrandes: null, dons: null, cotisations: null, depenses: 30000 }), {
    recettes: { offrandes: 0, dons: 0, cotisations: 0, total: 0 },
    depenses: 30000,
    solde: -30000,
  });
});
