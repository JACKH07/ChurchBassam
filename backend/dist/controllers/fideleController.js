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
Object.defineProperty(exports, "__esModule", { value: true });
exports.list = list;
exports.stats = stats;
exports.getById = getById;
exports.create = create;
exports.update = update;
exports.remove = remove;
exports.importExcel = importExcel;
exports.exportExcel = exportExcel;
exports.anniversaires = anniversaires;
exports.uploadPhoto = uploadPhoto;
const XLSX = __importStar(require("xlsx"));
const prisma_1 = require("../prisma");
const excelFidele_1 = require("../services/excelFidele");
const fidele_1 = require("../schemas/fidele");
async function nextCodeMembre() {
    const year = new Date().getFullYear();
    let seq = (await prisma_1.prisma.fidele.count()) + 1;
    // Evite les collisions si des codes ont été importés/supprimés
    // et que le compteur simple count()+1 retombe sur un code existant.
    while (true) {
        const candidate = `CMA-GB-${year}-${String(seq).padStart(5, "0")}`;
        const exists = await prisma_1.prisma.fidele.findUnique({
            where: { codeMembre: candidate },
            select: { id: true },
        });
        if (!exists)
            return candidate;
        seq += 1;
    }
}
async function list(req, res) {
    const q = fidele_1.fideleListQuerySchema.parse(req.query);
    const where = {};
    if (q.search) {
        where.OR = [
            { nomPrenoms: { contains: q.search } },
            { codeMembre: { contains: q.search } },
        ];
    }
    if (q.categorie)
        where.categorie = q.categorie;
    if (q.classeEcoleDimanche)
        where.classeEcoleDimanche = q.classeEcoleDimanche;
    if (q.zone)
        where.zone = q.zone;
    if (q.genre)
        where.genre = q.genre;
    if (q.statutMatrimonial)
        where.statutMatrimonial = q.statutMatrimonial;
    if (q.estBaptise !== undefined)
        where.estBaptise = q.estBaptise;
    if (q.estActif !== undefined)
        where.estActif = q.estActif;
    if (q.departementId) {
        where.departements = { some: { departementId: q.departementId } };
    }
    const [total, items] = await Promise.all([
        prisma_1.prisma.fidele.count({ where }),
        prisma_1.prisma.fidele.findMany({
            where,
            skip: (q.page - 1) * q.limit,
            take: q.limit,
            orderBy: { nomPrenoms: "asc" },
            include: {
                departements: { include: { departement: true } },
            },
        }),
    ]);
    return res.json({
        data: items,
        meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
    });
}
async function stats(_req, res) {
    const [totalMembres, totalActifs, totalEnfants, totalAdultes, totalOrphelins, byGenre, byClasseEcoleDimanche, zones, statutsMat, bapt, activites1,] = await Promise.all([
        prisma_1.prisma.fidele.count(),
        prisma_1.prisma.fidele.count({ where: { estActif: true } }),
        prisma_1.prisma.fidele.count({ where: { categorie: "ECOLE_DIMANCHE" } }),
        prisma_1.prisma.fidele.count({ where: { categorie: "ADULTE" } }),
        prisma_1.prisma.fidele.count({ where: { categorie: "ECOLE_DIMANCHE", statutFamilialEnfant: "ORPHELIN" } }),
        prisma_1.prisma.fidele.groupBy({ by: ["genre"], _count: { _all: true } }),
        prisma_1.prisma.fidele.groupBy({
            by: ["classeEcoleDimanche"],
            _count: { _all: true },
            where: { categorie: "ECOLE_DIMANCHE", classeEcoleDimanche: { not: null } },
        }),
        prisma_1.prisma.fidele.groupBy({
            by: ["zone"],
            _count: { _all: true },
            where: { zone: { not: null } },
        }),
        prisma_1.prisma.fidele.groupBy({
            by: ["statutMatrimonial"],
            _count: { _all: true },
            where: { statutMatrimonial: { not: null } },
        }),
        prisma_1.prisma.fidele.groupBy({ by: ["estBaptise"], _count: { _all: true } }),
        prisma_1.prisma.fidele.groupBy({
            by: ["activiteReligieuse1"],
            _count: { _all: true },
            where: { activiteReligieuse1: { not: null } },
        }),
    ]);
    const topActivites = [...activites1]
        .sort((a, b) => (b._count._all ?? 0) - (a._count._all ?? 0))
        .slice(0, 10);
    return res.json({
        totalMembres,
        totalActifs,
        totalEnfants,
        totalAdultes,
        totalOrphelins,
        byGenre: byGenre.map((g) => ({ genre: g.genre, count: g._count._all })),
        byClasseEcoleDimanche: byClasseEcoleDimanche.map((c) => ({
            classe: c.classeEcoleDimanche,
            count: c._count._all,
        })),
        byZone: zones.map((z) => ({ zone: z.zone, count: z._count._all })),
        byStatutMatrimonial: statutsMat.map((s) => ({
            statut: s.statutMatrimonial,
            count: s._count._all,
        })),
        baptemes: bapt.map((b) => ({
            estBaptise: b.estBaptise,
            count: b._count._all,
        })),
        topActivitesReligieuses: topActivites.map((a) => ({
            activite: a.activiteReligieuse1,
            count: a._count._all,
        })),
    });
}
async function getById(req, res) {
    const id = Number(req.params.id);
    const f = await prisma_1.prisma.fidele.findUnique({
        where: { id },
        include: {
            user: { select: { id: true, email: true, role: true } },
            departements: { include: { departement: true } },
            presences: {
                take: 50,
                orderBy: { createdAt: "desc" },
                include: { culte: true },
            },
            cotisations: { orderBy: [{ annee: "desc" }, { mois: "desc" }], take: 24 },
            dons: { orderBy: { date: "desc" }, take: 50 },
        },
    });
    if (!f)
        return res.status(404).json({ message: "Fidèle introuvable" });
    return res.json(f);
}
async function create(req, res) {
    const body = fidele_1.fideleCreateSchema.parse(req.body);
    const codeMembre = body.codeMembre || (await nextCodeMembre());
    const { codeMembre: _c, ...rest } = body;
    const f = await prisma_1.prisma.fidele.create({
        data: {
            codeMembre,
            categorie: rest.categorie ?? "ADULTE",
            nomPrenoms: rest.nomPrenoms,
            genre: rest.genre,
            contact: rest.contact ?? undefined,
            email: rest.email ?? undefined,
            dateNaissance: rest.dateNaissance ?? undefined,
            statutFamilialEnfant: rest.statutFamilialEnfant ?? undefined,
            orphelinDetail: rest.orphelinDetail ?? undefined,
            classeEcoleDimanche: rest.classeEcoleDimanche ?? undefined,
            responsableClasse: rest.responsableClasse ?? undefined,
            parentNomTuteur: rest.parentNomTuteur ?? undefined,
            parentContact: rest.parentContact ?? undefined,
            parentAdresse: rest.parentAdresse ?? undefined,
            lieuNaissance: rest.lieuNaissance ?? undefined,
            profession: rest.profession ?? undefined,
            statutProfessionnel: rest.statutProfessionnel ?? undefined,
            domaineActivite: rest.domaineActivite ?? undefined,
            statutMatrimonial: rest.statutMatrimonial ?? undefined,
            estBaptise: rest.estBaptise ?? false,
            anneeBapteme: rest.anneeBapteme ?? undefined,
            activiteReligieuse1: rest.activiteReligieuse1 ?? undefined,
            activiteReligieuse2: rest.activiteReligieuse2 ?? undefined,
            ancienneCommunaute: rest.ancienneCommunaute ?? undefined,
            ancienneteCma: rest.ancienneteCma ?? undefined,
            numeroCarte: rest.numeroCarte ?? undefined,
            lieuResidence: rest.lieuResidence ?? undefined,
            zone: rest.zone ?? undefined,
            photoUrl: rest.photoUrl ?? undefined,
            adresseComplete: rest.adresseComplete ?? undefined,
            niveauEtudes: rest.niveauEtudes ?? undefined,
            groupeCellule: rest.groupeCellule ?? undefined,
            responsabilite: rest.responsabilite ?? undefined,
            dateAdhesion: rest.dateAdhesion ?? undefined,
            estActif: rest.estActif ?? true,
            notes: rest.notes ?? undefined,
        },
    });
    return res.status(201).json(f);
}
async function update(req, res) {
    const id = Number(req.params.id);
    const body = fidele_1.fideleUpdateSchema.parse(req.body);
    try {
        const data = {};
        if (body.nomPrenoms !== undefined)
            data.nomPrenoms = body.nomPrenoms;
        if (body.categorie !== undefined)
            data.categorie = body.categorie;
        if (body.genre !== undefined)
            data.genre = body.genre;
        if (body.contact !== undefined)
            data.contact = body.contact;
        if (body.email !== undefined)
            data.email = body.email;
        if (body.dateNaissance !== undefined)
            data.dateNaissance = body.dateNaissance;
        if (body.statutFamilialEnfant !== undefined)
            data.statutFamilialEnfant = body.statutFamilialEnfant;
        if (body.orphelinDetail !== undefined)
            data.orphelinDetail = body.orphelinDetail;
        if (body.classeEcoleDimanche !== undefined)
            data.classeEcoleDimanche = body.classeEcoleDimanche;
        if (body.responsableClasse !== undefined)
            data.responsableClasse = body.responsableClasse;
        if (body.parentNomTuteur !== undefined)
            data.parentNomTuteur = body.parentNomTuteur;
        if (body.parentContact !== undefined)
            data.parentContact = body.parentContact;
        if (body.parentAdresse !== undefined)
            data.parentAdresse = body.parentAdresse;
        if (body.lieuNaissance !== undefined)
            data.lieuNaissance = body.lieuNaissance;
        if (body.profession !== undefined)
            data.profession = body.profession;
        if (body.statutProfessionnel !== undefined)
            data.statutProfessionnel = body.statutProfessionnel;
        if (body.domaineActivite !== undefined)
            data.domaineActivite = body.domaineActivite;
        if (body.statutMatrimonial !== undefined)
            data.statutMatrimonial = body.statutMatrimonial;
        if (body.estBaptise !== undefined)
            data.estBaptise = body.estBaptise;
        if (body.anneeBapteme !== undefined)
            data.anneeBapteme = body.anneeBapteme;
        if (body.activiteReligieuse1 !== undefined)
            data.activiteReligieuse1 = body.activiteReligieuse1;
        if (body.activiteReligieuse2 !== undefined)
            data.activiteReligieuse2 = body.activiteReligieuse2;
        if (body.ancienneCommunaute !== undefined)
            data.ancienneCommunaute = body.ancienneCommunaute;
        if (body.ancienneteCma !== undefined)
            data.ancienneteCma = body.ancienneteCma;
        if (body.numeroCarte !== undefined)
            data.numeroCarte = body.numeroCarte;
        if (body.lieuResidence !== undefined)
            data.lieuResidence = body.lieuResidence;
        if (body.zone !== undefined)
            data.zone = body.zone;
        if (body.photoUrl !== undefined)
            data.photoUrl = body.photoUrl;
        if (body.adresseComplete !== undefined)
            data.adresseComplete = body.adresseComplete;
        if (body.niveauEtudes !== undefined)
            data.niveauEtudes = body.niveauEtudes;
        if (body.groupeCellule !== undefined)
            data.groupeCellule = body.groupeCellule;
        if (body.responsabilite !== undefined)
            data.responsabilite = body.responsabilite;
        if (body.dateAdhesion !== undefined)
            data.dateAdhesion = body.dateAdhesion;
        if (body.estActif !== undefined)
            data.estActif = body.estActif;
        if (body.notes !== undefined)
            data.notes = body.notes;
        const f = await prisma_1.prisma.fidele.update({ where: { id }, data });
        return res.json(f);
    }
    catch {
        return res.status(404).json({ message: "Fidèle introuvable" });
    }
}
async function remove(req, res) {
    const id = Number(req.params.id);
    try {
        await prisma_1.prisma.fidele.delete({ where: { id } });
        return res.status(204).send();
    }
    catch {
        return res.status(404).json({ message: "Fidèle introuvable" });
    }
}
async function importExcel(req, res) {
    const file = req.file;
    if (!file?.buffer) {
        return res.status(400).json({ message: "Fichier Excel requis" });
    }
    const workbook = XLSX.read(file.buffer, { type: "buffer" });
    const rows = (0, excelFidele_1.parseWorkbookRows)(workbook);
    const year = new Date().getFullYear();
    const result = await (0, excelFidele_1.upsertFidelesFromRows)(prisma_1.prisma, rows, year);
    return res.json({
        message: "Import terminé",
        lignes: rows.length,
        ...result,
    });
}
async function exportExcel(_req, res) {
    const fideles = await prisma_1.prisma.fidele.findMany({ orderBy: { codeMembre: "asc" } });
    const sheet = XLSX.utils.json_to_sheet(fideles.map((f) => ({
        "CODE MEMBRE": f.codeMembre,
        "NOM ET PRENOMS": f.nomPrenoms,
        GENRE: f.genre,
        CONTACT: f.contact,
        EMAIL: f.email,
        ZONE: f.zone,
        "EST BAPTISE": f.estBaptise ? "Oui" : "Non",
        "ACTIVITE 1": f.activiteReligieuse1,
        PROFESSION: f.profession,
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, "Fideles");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    res.setHeader("Content-Disposition", 'attachment; filename="fideles-export.xlsx"');
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    return res.send(Buffer.from(buf));
}
async function anniversaires(req, res) {
    const mois = req.query.mois
        ? Number(req.query.mois)
        : new Date().getMonth() + 1;
    const fideles = await prisma_1.prisma.fidele.findMany({
        where: {
            estActif: true,
            dateNaissance: { not: null },
        },
        select: {
            id: true,
            codeMembre: true,
            nomPrenoms: true,
            dateNaissance: true,
            photoUrl: true,
            genre: true,
        },
    });
    const filtered = fideles.filter((f) => {
        if (!f.dateNaissance)
            return false;
        return f.dateNaissance.getMonth() + 1 === mois;
    });
    filtered.sort((a, b) => {
        const da = a.dateNaissance.getDate();
        const db = b.dateNaissance.getDate();
        return da - db;
    });
    return res.json(filtered);
}
async function uploadPhoto(req, res) {
    const id = Number(req.params.id);
    const file = req.file;
    if (!file) {
        return res.status(400).json({ message: "Image requise" });
    }
    const url = `/uploads/${file.filename}`;
    const f = await prisma_1.prisma.fidele.update({
        where: { id },
        data: { photoUrl: url },
    });
    return res.json(f);
}
