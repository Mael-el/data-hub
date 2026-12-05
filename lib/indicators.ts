export const INDICATORS = [
  {
    code: "SP.POP.TOTL",
    label: "Population totale",
    shortLabel: "Population",
    category: "Démographie",
    unit: "personnes",
    format: "population",
    color: "#18856f",
    description: "Population résidente totale, estimation annuelle.",
  },
  {
    code: "NY.GDP.MKTP.CD",
    label: "Produit intérieur brut",
    shortLabel: "PIB courant",
    category: "Économie",
    unit: "USD courants",
    format: "currency",
    color: "#d99a3b",
    description: "PIB mesuré en dollars des États-Unis courants.",
  },
  {
    code: "NY.GDP.MKTP.KD.ZG",
    label: "Croissance du PIB",
    shortLabel: "Croissance PIB",
    category: "Économie",
    unit: "% annuel",
    format: "percent",
    color: "#3384a0",
    description: "Variation annuelle du PIB en volume.",
  },
  {
    code: "SP.DYN.LE00.IN",
    label: "Espérance de vie à la naissance",
    shortLabel: "Espérance de vie",
    category: "Santé",
    unit: "années",
    format: "years",
    color: "#9667b2",
    description: "Nombre d'années qu'un nouveau-né pourrait espérer vivre.",
  },
  {
    code: "SL.UEM.TOTL.ZS",
    label: "Chômage (estimation OIT)",
    shortLabel: "Chômage · OIT",
    category: "Emploi",
    unit: "% de la population active",
    format: "percent",
    color: "#d47c65",
    description: "Estimation modélisée de l'OIT, à distinguer du sous-emploi et de l'emploi informel.",
  },
  {
    code: "FP.CPI.TOTL.ZG",
    label: "Inflation des prix à la consommation",
    shortLabel: "Inflation",
    category: "Économie",
    unit: "% annuel",
    format: "percent",
    color: "#c77945",
    description: "Variation annuelle de l'indice des prix à la consommation.",
  },
  {
    code: "EG.ELC.ACCS.ZS",
    label: "Accès à l'électricité",
    shortLabel: "Accès électricité",
    category: "Énergie",
    unit: "% de la population",
    format: "percent",
    color: "#4c9877",
    description: "Part de la population ayant accès à l'électricité.",
  },
  {
    code: "IT.NET.USER.ZS",
    label: "Utilisation d'Internet",
    shortLabel: "Accès Internet",
    category: "Numérique",
    unit: "% de la population",
    format: "percent",
    color: "#6376bc",
    description: "Part de la population utilisant Internet.",
  },
] as const;

export type IndicatorCode = (typeof INDICATORS)[number]["code"];
export type IndicatorDefinition = (typeof INDICATORS)[number];
export type IndicatorFormat = IndicatorDefinition["format"];

export function getIndicator(code: string): IndicatorDefinition | undefined {
  return INDICATORS.find((indicator) => indicator.code === code);
}

const frenchNumber = new Intl.NumberFormat("fr-FR", {
  maximumFractionDigits: 1,
});

export function formatIndicatorValue(
  value: number | null | undefined,
  indicator: Pick<IndicatorDefinition, "format">,
  compact = false,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";

  switch (indicator.format) {
    case "population": {
      if (compact && Math.abs(value) >= 1_000_000) {
        return `${frenchNumber.format(value / 1_000_000)} M`;
      }
      if (compact && Math.abs(value) >= 1_000) {
        return `${frenchNumber.format(value / 1_000)} k`;
      }
      return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(value);
    }
    case "currency": {
      if (Math.abs(value) >= 1_000_000_000) {
        return `${frenchNumber.format(value / 1_000_000_000)} Md $US`;
      }
      if (Math.abs(value) >= 1_000_000) {
        return `${frenchNumber.format(value / 1_000_000)} M $US`;
      }
      return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(value)} $US`;
    }
    case "percent":
      return `${frenchNumber.format(value)} %`;
    case "years":
      return `${frenchNumber.format(value)} ans`;
    default:
      return String(value);
  }
}

export function formatAxisValue(value: number, indicator: IndicatorDefinition): string {
  if (indicator.format === "currency") {
    if (Math.abs(value) >= 1_000_000_000) {
      return `${frenchNumber.format(value / 1_000_000_000)} Md`;
    }
    if (Math.abs(value) >= 1_000_000) {
      return `${frenchNumber.format(value / 1_000_000)} M`;
    }
  }
  if (indicator.format === "population") {
    if (Math.abs(value) >= 1_000_000) return `${frenchNumber.format(value / 1_000_000)} M`;
    if (Math.abs(value) >= 1_000) return `${frenchNumber.format(value / 1_000)} k`;
  }
  if (indicator.format === "percent") return `${frenchNumber.format(value)} %`;
  if (indicator.format === "years") return frenchNumber.format(value);
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(value);
}

export const INDICATOR_SOURCE_URL =
  "https://api.worldbank.org/v2/country/BEN/indicator";
