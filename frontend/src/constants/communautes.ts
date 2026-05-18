/** Communautés officielles — alignées sur le backend. */
export const COMMUNAUTES_ZONES = [
  "GRAND BASSAM",
  "YAOU",
  "MODESTE",
] as const;

export type CommunauteZone = (typeof COMMUNAUTES_ZONES)[number];
