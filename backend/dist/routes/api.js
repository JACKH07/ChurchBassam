"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const authenticate_1 = require("../middlewares/authenticate");
const authorize_1 = require("../middlewares/authorize");
const permissions_1 = require("../constants/permissions");
const client_1 = require("@prisma/client");
const validate_1 = require("../middlewares/validate");
const fidele_1 = require("../schemas/fidele");
const upload_1 = require("../middlewares/upload");
const authRoutes_1 = __importDefault(require("./authRoutes"));
const fidele = __importStar(require("../controllers/fideleController"));
const dept = __importStar(require("../controllers/departementController"));
const culte = __importStar(require("../controllers/culteController"));
const presenceStats = __importStar(require("../controllers/presenceStatsController"));
const presencesExport = __importStar(require("../controllers/presencesExportController"));
const finance = __importStar(require("../controllers/financeController"));
const activite = __importStar(require("../controllers/activiteController"));
const annonce = __importStar(require("../controllers/annonceController"));
const rapport = __importStar(require("../controllers/rapportController"));
const settings = __importStar(require("../controllers/settingsController"));
const dashboard = __importStar(require("../controllers/dashboardController"));
const r = (0, express_1.Router)();
r.use("/auth", authRoutes_1.default);
r.get("/dashboard/summary", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_DASHBOARD), dashboard.summary);
r.get("/fideles/stats", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_VIEW_FIDELES), fidele.stats);
r.get("/fideles/anniversaires", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_VIEW_FIDELES), fidele.anniversaires);
r.get("/fideles/export", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_IMPORT_EXPORT_FIDELES), fidele.exportExcel);
r.get("/fideles", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_VIEW_FIDELES), fidele.list);
r.get("/fideles/:id", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_VIEW_FIDELES), fidele.getById);
r.post("/fideles", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_EDIT_FIDELES), (0, validate_1.validateBody)(fidele_1.fideleCreateSchema), fidele.create);
r.put("/fideles/:id", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_EDIT_FIDELES), (0, validate_1.validateBody)(fidele_1.fideleUpdateSchema), fidele.update);
r.delete("/fideles/:id", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_EDIT_FIDELES), fidele.remove);
r.post("/fideles/import", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_IMPORT_EXPORT_FIDELES), upload_1.uploadExcel.single("file"), fidele.importExcel);
r.post("/fideles/:id/photo", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_EDIT_FIDELES), upload_1.uploadPhoto.single("photo"), fidele.uploadPhoto);
r.get("/departements", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_VIEW_FIDELES), dept.list);
r.post("/departements", authenticate_1.authenticate, (0, authorize_1.authorize)(client_1.Role.SUPER_ADMIN, client_1.Role.PASTEUR, client_1.Role.SECRETAIRE), dept.create);
r.put("/departements/:id", authenticate_1.authenticate, (0, authorize_1.authorize)(client_1.Role.SUPER_ADMIN, client_1.Role.PASTEUR, client_1.Role.SECRETAIRE), dept.update);
r.get("/departements/:id/membres", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_VIEW_FIDELES), dept.membres);
r.post("/departements/:id/membres", authenticate_1.authenticate, (0, authorize_1.authorize)(client_1.Role.SUPER_ADMIN, client_1.Role.PASTEUR, client_1.Role.SECRETAIRE, client_1.Role.RESPONSABLE), dept.addMembreToDept);
r.delete("/departements/:id/membres/:fideleId", authenticate_1.authenticate, (0, authorize_1.authorize)(client_1.Role.SUPER_ADMIN, client_1.Role.PASTEUR, client_1.Role.SECRETAIRE, client_1.Role.RESPONSABLE), dept.removeMembre);
r.get("/cultes", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_CULTE_LECTURE), culte.list);
r.get("/cultes/:id", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_CULTE_LECTURE), culte.getById);
r.post("/cultes", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_PRESENCES), culte.create);
r.patch("/cultes/:id", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_PRESENCES), culte.updateDetails);
r.delete("/cultes/:id", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_PRESENCES), culte.remove);
r.get("/cultes/:id/presences", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_PRESENCES), culte.getPresences);
r.post("/cultes/:id/presences", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_PRESENCES), culte.postPresences);
r.get("/presences/stats", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_PRESENCES), presenceStats.stats);
r.get("/presences/series", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_DASHBOARD), presenceStats.series12Mois);
r.get("/presences/export", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_PRESENCES), presencesExport.exportExcel);
r.get("/finances/offrandes-par-culte", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_FINANCES), finance.offrandesParCulte);
r.post("/finances/offrandes", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_FINANCES), finance.createOffrande);
r.delete("/finances/offrandes/:id", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_FINANCES), finance.deleteOffrande);
r.get("/finances/cotisations", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_FINANCES), finance.listCotisations);
r.post("/finances/cotisations", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_FINANCES), finance.createCotisation);
r.get("/finances/dons", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_FINANCES), finance.listDons);
r.post("/finances/dons", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_FINANCES), finance.createDon);
r.get("/finances/depenses", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_FINANCES), finance.listDepenses);
r.post("/finances/depenses", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_FINANCES), finance.createDepense);
r.get("/finances/bilan", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_FINANCES), finance.bilan);
r.get("/activites", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_DASHBOARD), activite.list);
r.post("/activites", authenticate_1.authenticate, (0, authorize_1.authorize)(client_1.Role.SUPER_ADMIN, client_1.Role.PASTEUR, client_1.Role.SECRETAIRE, client_1.Role.RESPONSABLE), activite.create);
r.put("/activites/:id", authenticate_1.authenticate, (0, authorize_1.authorize)(client_1.Role.SUPER_ADMIN, client_1.Role.PASTEUR, client_1.Role.SECRETAIRE, client_1.Role.RESPONSABLE), activite.update);
r.delete("/activites/:id", authenticate_1.authenticate, (0, authorize_1.authorize)(client_1.Role.SUPER_ADMIN, client_1.Role.PASTEUR, client_1.Role.SECRETAIRE), activite.remove);
r.get("/activites/calendrier", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_DASHBOARD), activite.calendrier);
r.get("/annonces", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_DASHBOARD), annonce.list);
r.post("/annonces", authenticate_1.authenticate, (0, authorize_1.authorize)(client_1.Role.SUPER_ADMIN, client_1.Role.PASTEUR, client_1.Role.SECRETAIRE, client_1.Role.RESPONSABLE), annonce.create);
r.delete("/annonces/:id", authenticate_1.authenticate, (0, authorize_1.authorize)(client_1.Role.SUPER_ADMIN, client_1.Role.PASTEUR, client_1.Role.SECRETAIRE), annonce.remove);
r.get("/rapports", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_RAPPORTS), rapport.list);
r.post("/rapports/generer", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_RAPPORTS), rapport.generer);
r.get("/rapports/:id/pdf", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_RAPPORTS), rapport.pdf);
r.get("/parametres/eglise", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_PARAMETRES), settings.getEglise);
r.put("/parametres/eglise", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_PARAMETRES), settings.putEglise);
r.get("/parametres/zones", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_PARAMETRES), settings.listZones);
r.post("/parametres/zones", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_PARAMETRES), settings.createZone);
r.put("/parametres/zones/:id", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_PARAMETRES), settings.updateZone);
r.delete("/parametres/zones/:id", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_PARAMETRES), settings.deleteZone);
r.get("/parametres/utilisateurs", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_PARAMETRES), settings.listUsers);
r.put("/parametres/utilisateurs/:id", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_PARAMETRES), settings.updateUser);
r.get("/parametres/backup", authenticate_1.authenticate, (0, authorize_1.authorize)(...permissions_1.ROLES_PARAMETRES), settings.backupInfo);
exports.default = r;
