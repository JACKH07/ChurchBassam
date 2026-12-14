import { test } from "node:test";
import assert from "node:assert/strict";
import { StatutPaiement } from "@prisma/client";
import {
  calculerVersement,
  libelleFamille,
  regrouperParFamille,
  resteAPayer,
  statutPaiement,
  tauxRecouvrementPct,
} from "../src/services/moissonCalculs";

test("statutPaiement : payé quand le versement atteint ou dépasse l'attendu", () => {
  assert.equal(statutPaiement(10000, 10000), StatutPaiement.PAYE);
  assert.equal(statutPaiement(10000, 15000), StatutPaiement.PAYE);
  assert.equal(statutPaiement(10000, 9999), StatutPaiement.EN_ATTENTE);
  assert.equal(statutPaiement(10000, 0), StatutPaiement.EN_ATTENTE);
});

test("statutPaiement : sans montant attendu, payé dès qu'un versement existe", () => {
  assert.equal(statutPaiement(0, 500), StatutPaiement.PAYE);
  assert.equal(statutPaiement(0, 0), StatutPaiement.EN_ATTENTE);
});

test("statutPaiement : un statut explicite est prioritaire", () => {
  assert.equal(statutPaiement(10000, 0, StatutPaiement.RETARD), StatutPaiement.RETARD);
  assert.equal(statutPaiement(10000, 10000, StatutPaiement.EN_ATTENTE), StatutPaiement.EN_ATTENTE);
});

test("resteAPayer ne devient jamais négatif", () => {
  assert.equal(resteAPayer(10000, 4000), 6000);
  assert.equal(resteAPayer(10000, 12000), 0);
});

test("tauxRecouvrementPct : arrondi à 1 décimale, 0 si rien n'est attendu", () => {
  assert.equal(tauxRecouvrementPct(30000, 10000), 33.3);
  assert.equal(tauxRecouvrementPct(30000, 20000), 66.7);
  assert.equal(tauxRecouvrementPct(10000, 15000), 150);
  assert.equal(tauxRecouvrementPct(0, 5000), 0);
});

test("calculerVersement : premier versement sans cotisation existante", () => {
  const r = calculerVersement({ existant: null, montantAttendu: 50000, montantVerse: 20000, mode: "AJOUT" });
  assert.deepEqual(r, {
    montantAttendu: 50000,
    montantPaye: 20000,
    resteAPayer: 30000,
    statut: StatutPaiement.EN_ATTENTE,
  });
});

test("calculerVersement AJOUT : cumule avec le déjà payé et solde la cotisation", () => {
  const r = calculerVersement({
    existant: { montantAttendu: 50000, montantPaye: 30000 },
    montantVerse: 20000,
    mode: "AJOUT",
  });
  assert.equal(r.montantAttendu, 50000, "l'attendu existant est conservé");
  assert.equal(r.montantPaye, 50000);
  assert.equal(r.resteAPayer, 0);
  assert.equal(r.statut, StatutPaiement.PAYE);
});

test("calculerVersement REMPLACER : le versement devient le total payé (correction de saisie)", () => {
  const r = calculerVersement({
    existant: { montantAttendu: 50000, montantPaye: 50000 },
    montantVerse: 10000,
    mode: "REMPLACER",
  });
  assert.equal(r.montantPaye, 10000);
  assert.equal(r.resteAPayer, 40000);
  assert.equal(r.statut, StatutPaiement.EN_ATTENTE);
});

test("calculerVersement : un nouvel attendu remplace l'ancien", () => {
  const r = calculerVersement({
    existant: { montantAttendu: 50000, montantPaye: 30000 },
    montantAttendu: 30000,
    montantVerse: 0,
    mode: "AJOUT",
  });
  assert.equal(r.montantAttendu, 30000);
  assert.equal(r.statut, StatutPaiement.PAYE);
});

test("libelleFamille", () => {
  assert.equal(libelleFamille("Famille nucléaire", "KOUASSI"), "Famille nucléaire — KOUASSI");
  assert.equal(libelleFamille("Famille nucléaire", null), "Famille nucléaire");
  assert.equal(libelleFamille("Famille Josué", "ignoré"), "Famille Josué");
  assert.equal(libelleFamille(null, null), "Non renseignée");
  assert.equal(libelleFamille("", null), "Non renseignée");
});

test("regrouperParFamille : fusionne les libellés identiques et trie par montant payé", () => {
  const ligne = (famille: string | null, nucleaire: string | null, attendu: number | null, paye: number | null, nb: number) => ({
    famille,
    familleNucleaireNom: nucleaire,
    _sum: { montantAttendu: attendu, montantPaye: paye },
    _count: { _all: nb },
  });
  const r = regrouperParFamille([
    ligne(null, null, 10000, 2000, 1),
    ligne("", null, 5000, null, 2), // même libellé « Non renseignée »
    ligne("Famille Josué", null, 20000, 25000, 3),
  ]);
  assert.deepEqual(r, [
    { famille: "Famille Josué", totalAttendu: 20000, totalPaye: 25000, resteAPayer: 0, nb: 3 },
    { famille: "Non renseignée", totalAttendu: 15000, totalPaye: 2000, resteAPayer: 13000, nb: 3 },
  ]);
});
