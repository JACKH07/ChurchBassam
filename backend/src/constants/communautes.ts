/** Communautés officielles CMA Grand-Bassam (zone fidèle + secrétaire). */
export const COMMUNAUTES_ZONES = [
  "GRAND BASSAM",
  "YAOU",
  "MODESTE",
] as const;

export type CommunauteZone = (typeof COMMUNAUTES_ZONES)[number];

function normKey(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[-_]/g, " ")
    .replace(/\s+/g, " ");
}

const ALIASES: Record<string, CommunauteZone> = {
  "grand bassam": "GRAND BASSAM",
  "grand-bassam": "GRAND BASSAM",
  "cma grand bassam": "GRAND BASSAM",
  gb: "GRAND BASSAM",
  yaou: "YAOU",
  modeste: "MODESTE",
};

/** Variantes d’écriture fréquentes en base / Excel (hors clés ALIASES). */
const EXTRA_ZONE_LABELS: Record<CommunauteZone, string[]> = {
  "GRAND BASSAM": ["Grand-Bassam", "Grand Bassam", "GRAND-BASSAM", "CMA Grand-Bassam"],
  YAOU: ["Yaou"],
  MODESTE: ["Modeste"],
};

/** Ramène une saisie Excel / ancienne base vers le libellé officiel. */
export function normalizeCommunauteZone(
  raw: string | null | undefined
): CommunauteZone | null {
  if (raw == null || !String(raw).trim()) return null;
  const trimmed = String(raw).trim();
  const key = normKey(trimmed);
  if (ALIASES[key]) return ALIASES[key];
  const upper = trimmed.toUpperCase().replace(/\s+/g, " ");
  if ((COMMUNAUTES_ZONES as readonly string[]).includes(upper)) {
    return upper as CommunauteZone;
  }
  for (const z of COMMUNAUTES_ZONES) {
    if (normKey(z) === key) return z;
  }
  return null;
}

/** Valeur à enregistrer : officielle si reconnue, sinon texte nettoyé. */
export function communauteZoneForStorage(
  raw: string | null | undefined
): string | null {
  if (raw == null || !String(raw).trim()) return null;
  return normalizeCommunauteZone(raw) ?? String(raw).trim();
}

/** Valeurs possibles en base pour une communauté officielle (libellé + alias Excel). */
export function zoneValuesForOfficial(official: CommunauteZone): string[] {
  const out = new Set<string>([official]);
  for (const [alias, target] of Object.entries(ALIASES)) {
    if (target === official) {
      out.add(alias);
      out.add(alias.toUpperCase());
      out.add(
        alias.replace(/\b\w/g, (c) => c.toUpperCase()).replace(/-/g, "-")
      );
    }
  }
  for (const label of EXTRA_ZONE_LABELS[official]) {
    out.add(label);
  }
  return [...out];
}
