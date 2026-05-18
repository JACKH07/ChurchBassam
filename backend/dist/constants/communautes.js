"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.COMMUNAUTES_ZONES = void 0;
exports.normalizeCommunauteZone = normalizeCommunauteZone;
exports.communauteZoneForStorage = communauteZoneForStorage;
exports.zoneValuesForOfficial = zoneValuesForOfficial;
/** Communautés officielles CMA Grand-Bassam (zone fidèle + secrétaire). */
exports.COMMUNAUTES_ZONES = [
    "GRAND BASSAM",
    "YAOU",
    "MODESTE",
];
function normKey(s) {
    return s
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[-_]/g, " ")
        .replace(/\s+/g, " ");
}
const ALIASES = {
    "grand bassam": "GRAND BASSAM",
    "grand-bassam": "GRAND BASSAM",
    "cma grand bassam": "GRAND BASSAM",
    gb: "GRAND BASSAM",
    yaou: "YAOU",
    modeste: "MODESTE",
};
/** Ramène une saisie Excel / ancienne base vers le libellé officiel. */
function normalizeCommunauteZone(raw) {
    if (raw == null || !String(raw).trim())
        return null;
    const trimmed = String(raw).trim();
    const key = normKey(trimmed);
    if (ALIASES[key])
        return ALIASES[key];
    const upper = trimmed.toUpperCase().replace(/\s+/g, " ");
    if (exports.COMMUNAUTES_ZONES.includes(upper)) {
        return upper;
    }
    for (const z of exports.COMMUNAUTES_ZONES) {
        if (normKey(z) === key)
            return z;
    }
    return null;
}
/** Valeur à enregistrer : officielle si reconnue, sinon texte nettoyé. */
function communauteZoneForStorage(raw) {
    if (raw == null || !String(raw).trim())
        return null;
    return normalizeCommunauteZone(raw) ?? String(raw).trim();
}
/** Valeurs possibles en base pour une communauté officielle (libellé + alias Excel). */
function zoneValuesForOfficial(official) {
    const out = new Set([official]);
    for (const [alias, target] of Object.entries(ALIASES)) {
        if (target === official) {
            out.add(alias);
            out.add(alias.toUpperCase());
        }
    }
    return [...out];
}
