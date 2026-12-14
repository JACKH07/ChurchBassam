import { Router } from "express";
import { authenticate } from "../middlewares/authenticate";
import { authorize } from "../middlewares/authorize";
import {
  ROLES_ACTIVITES_GESTION,
  ROLES_ACTIVITES_LECTURE,
  ROLES_DASHBOARD,
  ROLES_DASHBOARD_PAR_COMMUNAUTE,
  ROLES_EDIT_FIDELES,
  ROLES_DELETE_FIDELES,
  ROLES_FINANCES,
  ROLES_IMPORT_EXPORT_FIDELES,
  ROLES_PARAMETRES,
  ROLES_PRESENCES,
  ROLES_RAPPORTS,
  ROLES_SUPER_ADMIN_ONLY,
  ROLES_VIEW_FIDELES,
  ROLES_CULTE_LECTURE,
  ROLES_CULTES_GESTION,
  ROLES_CULTES_SUPPRESSION,
  ROLES_CULTES_CREATION,
  ROLES_ANNONCES_GESTION,
  ROLES_MOISSON_ACCES,
  ROLES_MOISSON_GLOBAL,
} from "../constants/permissions";
import { Role } from "@prisma/client";
import { validateBody } from "../middlewares/validate";
import { fideleCreateSchema, fideleInscriptionSchema, fideleUpdateSchema } from "../schemas/fidele";
import { uploadExcel, uploadPhoto } from "../middlewares/upload";
import { rateLimit } from "../middlewares/rateLimit";
import { requireInscriptionPhotoToken } from "../controllers/fideleController";

import authRoutes from "./authRoutes";
import * as fidele from "../controllers/fideleController";
import * as dept from "../controllers/departementController";
import * as culte from "../controllers/culteController";
import * as presenceStats from "../controllers/presenceStatsController";
import * as presencesExport from "../controllers/presencesExportController";
import * as finance from "../controllers/financeController";
import * as activite from "../controllers/activiteController";
import * as annonce from "../controllers/annonceController";
import * as rapport from "../controllers/rapportController";
import * as settings from "../controllers/settingsController";
import * as dashboard from "../controllers/dashboardController";
import * as moisson from "../controllers/moissonController";

const r = Router();

r.use("/auth", authRoutes);

r.get(
  "/dashboard/summary",
  authenticate,
  authorize(...ROLES_DASHBOARD),
  dashboard.summary
);

r.get(
  "/dashboard/par-communaute",
  authenticate,
  authorize(...ROLES_DASHBOARD_PAR_COMMUNAUTE),
  dashboard.parCommunaute
);

r.get(
  "/fideles/stats",
  authenticate,
  authorize(...ROLES_VIEW_FIDELES),
  fidele.stats
);
r.get(
  "/fideles/anniversaires",
  authenticate,
  authorize(...ROLES_VIEW_FIDELES),
  fidele.anniversaires
);
r.get(
  "/fideles/export",
  authenticate,
  authorize(...ROLES_IMPORT_EXPORT_FIDELES),
  fidele.exportExcel
);
/* Routes publiques (formulaire d'inscription QR) : limitées par IP. */
r.get(
  "/fideles/inscription/verifier",
  rateLimit({ windowMs: 5 * 60 * 1000, max: 30 }),
  fidele.verifyInscription
);
r.post(
  "/fideles/inscription",
  rateLimit({ windowMs: 60 * 60 * 1000, max: 10 }),
  validateBody(fideleInscriptionSchema),
  fidele.createInscription
);
r.post(
  "/fideles/inscription/:id/photo",
  rateLimit({ windowMs: 60 * 60 * 1000, max: 10 }),
  requireInscriptionPhotoToken,
  uploadPhoto.single("photo"),
  fidele.uploadInscriptionPhoto
);
r.get(
  "/fideles",
  authenticate,
  authorize(...ROLES_VIEW_FIDELES),
  fidele.list
);
r.get(
  "/fideles/:id",
  authenticate,
  authorize(...ROLES_VIEW_FIDELES),
  fidele.getById
);
r.post(
  "/fideles",
  authenticate,
  authorize(...ROLES_EDIT_FIDELES),
  validateBody(fideleCreateSchema),
  fidele.create
);
r.put(
  "/fideles/:id",
  authenticate,
  authorize(...ROLES_EDIT_FIDELES),
  validateBody(fideleUpdateSchema),
  fidele.update
);
r.delete(
  "/fideles/:id",
  authenticate,
  authorize(...ROLES_DELETE_FIDELES),
  fidele.remove
);
r.post(
  "/fideles/import",
  authenticate,
  authorize(...ROLES_IMPORT_EXPORT_FIDELES),
  uploadExcel.single("file"),
  fidele.importExcel
);
r.post(
  "/fideles/:id/photo",
  authenticate,
  authorize(...ROLES_EDIT_FIDELES),
  uploadPhoto.single("photo"),
  fidele.uploadPhoto
);

r.get("/departements", authenticate, authorize(...ROLES_VIEW_FIDELES), dept.list);
r.get(
  "/departements/:id",
  authenticate,
  authorize(...ROLES_VIEW_FIDELES),
  dept.getById
);
r.post(
  "/departements",
  authenticate,
  authorize(Role.SUPER_ADMIN, Role.PASTEUR, Role.SECRETAIRE),
  dept.create
);
r.put(
  "/departements/:id",
  authenticate,
  authorize(Role.SUPER_ADMIN, Role.PASTEUR, Role.SECRETAIRE),
  dept.update
);
r.get(
  "/departements/:id/membres",
  authenticate,
  authorize(...ROLES_VIEW_FIDELES),
  dept.membres
);
r.get(
  "/departements/:id/candidats",
  authenticate,
  authorize(Role.SUPER_ADMIN, Role.PASTEUR, Role.SECRETAIRE, Role.RESPONSABLE),
  dept.searchCandidats
);
r.post(
  "/departements/:id/membres",
  authenticate,
  authorize(Role.SUPER_ADMIN, Role.PASTEUR, Role.SECRETAIRE, Role.RESPONSABLE),
  dept.addMembreToDept
);
r.delete(
  "/departements/:id/membres/:fideleId",
  authenticate,
  authorize(Role.SUPER_ADMIN, Role.PASTEUR, Role.SECRETAIRE, Role.RESPONSABLE),
  dept.removeMembre
);

r.get("/cultes", authenticate, authorize(...ROLES_CULTE_LECTURE), culte.list);
r.get("/cultes/:id", authenticate, authorize(...ROLES_CULTE_LECTURE), culte.getById);
r.post(
  "/cultes",
  authenticate,
  authorize(...ROLES_CULTES_CREATION),
  culte.create
);
r.patch(
  "/cultes/:id",
  authenticate,
  authorize(...ROLES_CULTES_GESTION),
  culte.updateDetails
);
r.delete(
  "/cultes/:id",
  authenticate,
  authorize(...ROLES_CULTES_SUPPRESSION),
  culte.remove
);
r.get(
  "/cultes/:id/presences",
  authenticate,
  authorize(...ROLES_PRESENCES),
  culte.getPresences
);
r.post(
  "/cultes/:id/presences",
  authenticate,
  authorize(...ROLES_PRESENCES),
  culte.postPresences
);

r.get(
  "/presences/stats",
  authenticate,
  authorize(...ROLES_PRESENCES),
  presenceStats.stats
);
r.get(
  "/presences/series",
  authenticate,
  authorize(...ROLES_DASHBOARD),
  presenceStats.series12Mois
);
r.get(
  "/presences/export",
  authenticate,
  authorize(...ROLES_PRESENCES),
  presencesExport.exportExcel
);

r.get(
  "/finances/offrandes-par-culte",
  authenticate,
  authorize(...ROLES_FINANCES),
  finance.offrandesParCulte
);
r.get(
  "/finances/offrandes",
  authenticate,
  authorize(...ROLES_FINANCES),
  finance.listOffrandes
);
r.post(
  "/finances/offrandes",
  authenticate,
  authorize(...ROLES_FINANCES),
  finance.createOffrande
);
r.delete(
  "/finances/offrandes/:id",
  authenticate,
  authorize(...ROLES_FINANCES),
  finance.deleteOffrande
);
r.get(
  "/finances/cotisations",
  authenticate,
  authorize(...ROLES_FINANCES),
  finance.listCotisations
);
r.post(
  "/finances/cotisations",
  authenticate,
  authorize(...ROLES_FINANCES),
  finance.createCotisation
);
r.delete(
  "/finances/cotisations/:id",
  authenticate,
  authorize(...ROLES_FINANCES),
  finance.deleteCotisation
);
r.get(
  "/finances/dons",
  authenticate,
  authorize(...ROLES_FINANCES),
  finance.listDons
);
r.post(
  "/finances/dons",
  authenticate,
  authorize(...ROLES_FINANCES),
  finance.createDon
);
r.delete(
  "/finances/dons/:id",
  authenticate,
  authorize(...ROLES_FINANCES),
  finance.deleteDon
);
r.get(
  "/finances/depenses",
  authenticate,
  authorize(...ROLES_FINANCES),
  finance.listDepenses
);
r.post(
  "/finances/depenses",
  authenticate,
  authorize(...ROLES_FINANCES),
  finance.createDepense
);
r.delete(
  "/finances/depenses/:id",
  authenticate,
  authorize(...ROLES_FINANCES),
  finance.deleteDepense
);
r.get(
  "/finances/bilan",
  authenticate,
  authorize(...ROLES_FINANCES),
  finance.bilan
);

r.get(
  "/activites",
  authenticate,
  authorize(...ROLES_ACTIVITES_LECTURE),
  activite.list
);
r.post(
  "/activites",
  authenticate,
  authorize(...ROLES_ACTIVITES_GESTION),
  activite.create
);
r.put(
  "/activites/:id",
  authenticate,
  authorize(...ROLES_ACTIVITES_GESTION),
  activite.update
);
r.delete(
  "/activites/:id",
  authenticate,
  authorize(...ROLES_ACTIVITES_GESTION),
  activite.remove
);
r.get(
  "/activites/calendrier",
  authenticate,
  authorize(...ROLES_ACTIVITES_LECTURE),
  activite.calendrier
);

r.get(
  "/annonces",
  authenticate,
  authorize(...ROLES_ANNONCES_GESTION),
  annonce.list
);
r.post(
  "/annonces",
  authenticate,
  authorize(...ROLES_ANNONCES_GESTION),
  annonce.create
);
r.delete(
  "/annonces/:id",
  authenticate,
  authorize(...ROLES_ANNONCES_GESTION),
  annonce.remove
);

r.get(
  "/rapports",
  authenticate,
  authorize(...ROLES_RAPPORTS),
  rapport.list
);
r.post(
  "/rapports/generer",
  authenticate,
  authorize(...ROLES_RAPPORTS),
  rapport.generer
);
r.get(
  "/rapports/:id/pdf",
  authenticate,
  authorize(...ROLES_RAPPORTS),
  rapport.pdf
);
r.get(
  "/rapports/:id/pptx",
  authenticate,
  authorize(...ROLES_RAPPORTS),
  rapport.pptx
);

r.get(
  "/parametres/eglise",
  authenticate,
  authorize(...ROLES_PARAMETRES),
  settings.getEglise
);
r.put(
  "/parametres/eglise",
  authenticate,
  authorize(...ROLES_PARAMETRES),
  settings.putEglise
);
r.get(
  "/parametres/zones",
  authenticate,
  authorize(...ROLES_PARAMETRES),
  settings.listZones
);
r.post(
  "/parametres/zones",
  authenticate,
  authorize(...ROLES_PARAMETRES),
  settings.createZone
);
r.put(
  "/parametres/zones/:id",
  authenticate,
  authorize(...ROLES_PARAMETRES),
  settings.updateZone
);
r.delete(
  "/parametres/zones/:id",
  authenticate,
  authorize(...ROLES_PARAMETRES),
  settings.deleteZone
);
r.get(
  "/parametres/utilisateurs",
  authenticate,
  authorize(...ROLES_PARAMETRES),
  settings.listUsers
);
r.put(
  "/parametres/utilisateurs/:id",
  authenticate,
  authorize(...ROLES_PARAMETRES),
  settings.updateUser
);
r.get(
  "/parametres/backup",
  authenticate,
  authorize(...ROLES_PARAMETRES),
  settings.backupInfo
);

/* --- Espace Moisson --- */
r.get(
  "/moisson/overview",
  authenticate,
  authorize(...ROLES_MOISSON_GLOBAL),
  moisson.overview
);
r.get(
  "/moisson/campagnes",
  authenticate,
  authorize(...ROLES_MOISSON_ACCES),
  moisson.listCampagnes
);
r.post(
  "/moisson/campagnes",
  authenticate,
  authorize(...ROLES_MOISSON_GLOBAL),
  moisson.createCampagne
);
r.put(
  "/moisson/campagnes/:id",
  authenticate,
  authorize(...ROLES_MOISSON_GLOBAL),
  moisson.updateCampagne
);
r.delete(
  "/moisson/campagnes/:id",
  authenticate,
  authorize(...ROLES_MOISSON_GLOBAL),
  moisson.deleteCampagne
);
r.get(
  "/moisson/cotisations",
  authenticate,
  authorize(...ROLES_MOISSON_ACCES),
  moisson.listCotisations
);
r.get(
  "/moisson/dashboard",
  authenticate,
  authorize(...ROLES_MOISSON_ACCES),
  moisson.dashboard
);
r.get(
  "/moisson/rapport",
  authenticate,
  authorize(...ROLES_MOISSON_ACCES),
  moisson.rapport
);
r.post(
  "/moisson/cotisations",
  authenticate,
  authorize(...ROLES_MOISSON_ACCES),
  moisson.createCotisation
);
r.post(
  "/moisson/cotisations/versement",
  authenticate,
  authorize(...ROLES_MOISSON_ACCES),
  moisson.enregistrerVersement
);
r.put(
  "/moisson/cotisations/:id",
  authenticate,
  authorize(...ROLES_MOISSON_ACCES),
  moisson.updateCotisation
);
r.delete(
  "/moisson/cotisations/:id",
  authenticate,
  authorize(...ROLES_MOISSON_ACCES),
  moisson.deleteCotisation
);
r.get(
  "/moisson/fideles-search",
  authenticate,
  authorize(...ROLES_MOISSON_ACCES),
  moisson.searchFideles
);
r.get(
  "/moisson/participants",
  authenticate,
  authorize(...ROLES_MOISSON_GLOBAL),
  moisson.listParticipants
);
r.post(
  "/moisson/participants",
  authenticate,
  authorize(...ROLES_MOISSON_GLOBAL),
  moisson.createParticipant
);
r.delete(
  "/moisson/participants/:id",
  authenticate,
  authorize(...ROLES_MOISSON_GLOBAL),
  moisson.deleteParticipant
);

export default r;
