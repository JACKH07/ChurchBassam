export const CULTE_TYPES = [
  { value: "CULTE_DIMANCHE", label: "Culte du dimanche" },
  { value: "CULTE_SEMAINE", label: "Culte de semaine" },
  { value: "CULTE_PRIERE", label: "Culte de prière" },
  { value: "CONVENTION", label: "Convention" },
  { value: "RETRAITE", label: "Retraite" },
  { value: "EVANGELISATION", label: "Évangélisation" },
  { value: "FUNERAILLE", label: "Funéraille" },
  { value: "MARIAGE", label: "Mariage" },
  { value: "BAPTEME", label: "Baptême" },
  { value: "AUTRE", label: "Autre" },
] as const;

export function culteTypeLabel(type: string) {
  return CULTE_TYPES.find((t) => t.value === type)?.label ?? type.replace(/_/g, " ");
}

export type CulteListRow = {
  id: number;
  titre: string;
  type: string;
  date: string;
  predicateur?: string | null;
  totalOffrandes?: number;
};
