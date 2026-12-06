import type { EtlLogEntry } from "@/lib/bi-schema";
import type {
  BIDashboardData,
  DataSourceRecord,
  DepartmentRecord,
  EtlRunRecord,
  IndicatorRecord,
  ObservationRecord,
} from "@/lib/bi-types";

const DEPARTMENT_SEEDS: Array<Omit<DepartmentRecord, "population"> & { population2015: number }> = [
  { id: 1, name: "Alibori", capital: "Kandi", population2015: 1_080_000, areaKm2: 26_242, lat: 11.1342, lng: 2.9386, region: "Nord" },
  { id: 2, name: "Atacora", capital: "Natitingou", population2015: 780_000, areaKm2: 20_499, lat: 10.3042, lng: 1.3796, region: "Nord" },
  { id: 3, name: "Atlantique", capital: "Allada", population2015: 1_300_000, areaKm2: 3_233, lat: 6.6655, lng: 2.1514, region: "Sud" },
  { id: 4, name: "Borgou", capital: "Parakou", population2015: 1_200_000, areaKm2: 25_856, lat: 9.3372, lng: 2.6303, region: "Nord" },
  { id: 5, name: "Collines", capital: "Dassa-Zoumè", population2015: 740_000, areaKm2: 13_931, lat: 7.75, lng: 2.18, region: "Centre" },
  { id: 6, name: "Couffo", capital: "Aplahoué", population2015: 720_000, areaKm2: 2_404, lat: 6.9333, lng: 1.6833, region: "Sud" },
  { id: 7, name: "Donga", capital: "Djougou", population2015: 510_000, areaKm2: 11_126, lat: 9.7085, lng: 1.665, region: "Nord" },
  { id: 8, name: "Littoral", capital: "Cotonou", population2015: 680_000, areaKm2: 79, lat: 6.3703, lng: 2.3912, region: "Sud" },
  { id: 9, name: "Mono", capital: "Lokossa", population2015: 520_000, areaKm2: 1_605, lat: 6.6387, lng: 1.7167, region: "Sud" },
  { id: 10, name: "Ouémé", capital: "Porto-Novo", population2015: 1_020_000, areaKm2: 1_281, lat: 6.4969, lng: 2.6289, region: "Sud" },
  { id: 11, name: "Plateau", capital: "Pobè", population2015: 590_000, areaKm2: 3_264, lat: 6.9803, lng: 2.6649, region: "Sud" },
  { id: 12, name: "Zou", capital: "Abomey", population2015: 860_000, areaKm2: 5_243, lat: 7.1829, lng: 1.9912, region: "Centre" },
];

interface IndicatorTemplate extends Omit<IndicatorRecord, "id"> {
  id: number;
  base: number;
  annualChange: number;
  departmentFactors: number[];
  jitter: number;
  minimum: number;
  maximum: number;
}

const INDICATOR_TEMPLATES: IndicatorTemplate[] = [
  { id: 1, code: "POP_TOT", name: "Population totale", category: "Démographie", unit: "habitants", description: "Estimation annuelle de la population résidente. Jeu de démonstration synthétique.", sourceName: "INSAE · RGPH-5", format: "number", base: 10_000_000, annualChange: 0, departmentFactors: Array(12).fill(1), jitter: 0, minimum: 0, maximum: 50_000_000 },
  { id: 2, code: "GDP_PC", name: "PIB par habitant", category: "Économie", unit: "USD courants / habitant", description: "Valeur illustrative du PIB courant par habitant, sans prétention de mesure officielle.", sourceName: "Banque mondiale · BCEAO", format: "currency", base: 890, annualChange: 37, departmentFactors: [0.66, 0.7, 1.15, 0.97, 0.82, 0.75, 0.68, 2.05, 0.84, 1.03, 0.88, 0.86], jitter: 28, minimum: 100, maximum: 25_000 },
  { id: 3, code: "GDP_GROWTH", name: "Croissance du PIB réel", category: "Économie", unit: "% annuel", description: "Variation annuelle illustrative de l’activité réelle.", sourceName: "Banque mondiale · BCEAO", format: "percent", base: 4.5, annualChange: 0.05, departmentFactors: [0.9, 0.86, 1.04, 1.02, 0.98, 0.95, 0.88, 1.16, 0.97, 1.01, 0.98, 0.99], jitter: 0.75, minimum: -8, maximum: 20 },
  { id: 4, code: "POVERTY", name: "Taux de pauvreté", category: "Conditions de vie", unit: "% de la population", description: "Taux indicatif de pauvreté pour explorer les écarts territoriaux.", sourceName: "INSAE · EHCVM", format: "percent", base: 39, annualChange: -0.43, departmentFactors: [1.19, 1.16, 0.92, 1.08, 1.01, 1.06, 1.17, 0.55, 0.96, 0.91, 0.98, 0.93], jitter: 1.2, minimum: 0, maximum: 100 },
  { id: 5, code: "SCHOOL_PRIMARY_NET", name: "Scolarisation primaire nette", category: "Éducation", unit: "% des enfants d’âge primaire", description: "Part estimative des enfants d’âge primaire scolarisés.", sourceName: "MEMP · INSAE", format: "percent", base: 82, annualChange: 0.62, departmentFactors: [0.9, 0.87, 1.04, 0.95, 0.99, 0.95, 0.88, 1.16, 1.01, 1.03, 0.99, 1.02], jitter: 1.1, minimum: 0, maximum: 100 },
  { id: 6, code: "LITERACY_ADULT", name: "Alphabétisation des adultes", category: "Éducation", unit: "% des adultes", description: "Part illustrative des adultes pouvant lire et écrire.", sourceName: "MEMP · PNUD", format: "percent", base: 38, annualChange: 0.7, departmentFactors: [0.76, 0.72, 1.13, 0.87, 0.94, 0.89, 0.73, 1.58, 0.97, 1.08, 0.91, 0.94], jitter: 1.5, minimum: 0, maximum: 100 },
  { id: 7, code: "LIFE_EXPECTANCY", name: "Espérance de vie", category: "Santé", unit: "années", description: "Espérance de vie à la naissance, valeurs synthétiques pour le prototype.", sourceName: "PNUD · Banque mondiale", format: "years", base: 60, annualChange: 0.34, departmentFactors: [0.99, 0.98, 1.01, 0.99, 1, 0.99, 0.98, 1.04, 1.01, 1.02, 1, 1.01], jitter: 0.35, minimum: 30, maximum: 95 },
  { id: 8, code: "INFANT_MORTALITY", name: "Mortalité infantile", category: "Santé", unit: "décès / 1 000 naissances", description: "Taux illustratif de mortalité infantile, sans valeur officielle associée.", sourceName: "PNUD · INSAE", format: "rate", base: 68, annualChange: -1.45, departmentFactors: [1.15, 1.18, 0.95, 1.08, 1.02, 1.04, 1.2, 0.63, 0.96, 0.93, 0.99, 0.98], jitter: 2.2, minimum: 0, maximum: 200 },
  { id: 9, code: "ELECTRICITY_ACCESS", name: "Accès à l’électricité", category: "Énergie", unit: "% de la population", description: "Part estimative de la population ayant accès à l’électricité.", sourceName: "SBEE · Banque mondiale", format: "percent", base: 35, annualChange: 2.1, departmentFactors: [0.62, 0.58, 1.15, 0.73, 0.77, 0.7, 0.6, 2.08, 0.88, 1.05, 0.8, 0.85], jitter: 1.7, minimum: 0, maximum: 100 },
  { id: 10, code: "DRINKING_WATER", name: "Accès à l’eau potable", category: "Eau & assainissement", unit: "% de la population", description: "Part estimative de la population ayant accès à une source d’eau potable.", sourceName: "DG-Eau · INSAE", format: "percent", base: 67, annualChange: 0.93, departmentFactors: [1.02, 0.99, 1.03, 0.96, 0.99, 0.95, 0.97, 1.13, 1.04, 1.05, 1.01, 1.02], jitter: 1.2, minimum: 0, maximum: 100 },
  { id: 11, code: "INFORMAL_EMPLOYMENT", name: "Emploi informel", category: "Emploi", unit: "% de l’emploi total", description: "Part illustrative de l’emploi exercé dans le secteur informel.", sourceName: "INSAE · EHCVM", format: "percent", base: 90, annualChange: -0.48, departmentFactors: [1.01, 1.02, 0.97, 1.01, 1.02, 1.02, 1.03, 0.84, 1, 0.98, 1.01, 1.01], jitter: 0.8, minimum: 0, maximum: 100 },
  { id: 12, code: "INFLATION", name: "Inflation", category: "Économie", unit: "% annuel", description: "Variation illustrative des prix à la consommation.", sourceName: "BCEAO · INSAE", format: "percent", base: 1.6, annualChange: 0.12, departmentFactors: Array(12).fill(1), jitter: 1.35, minimum: -10, maximum: 30 },
  { id: 13, code: "AGRI_GDP", name: "Agriculture dans le PIB", category: "Agriculture", unit: "% du PIB", description: "Part indicative de l’agriculture dans la valeur ajoutée locale.", sourceName: "INSAE · Banque mondiale", format: "percent", base: 23, annualChange: -0.08, departmentFactors: [1.48, 1.52, 0.92, 1.4, 1.22, 1.3, 1.47, 0.35, 1.17, 0.92, 1.22, 1.17], jitter: 1, minimum: 0, maximum: 100 },
  { id: 14, code: "INTERNET_ACCESS", name: "Usage d’Internet / mobile broadband", category: "Numérique", unit: "% de la population", description: "Pénétration indicative de l’Internet et du haut débit mobile.", sourceName: "ARCEP · Banque mondiale", format: "percent", base: 12, annualChange: 5.3, departmentFactors: [0.52, 0.48, 1.45, 0.78, 0.7, 0.68, 0.45, 3.05, 0.95, 1.28, 0.78, 0.8], jitter: 2.4, minimum: 0, maximum: 100 },
  { id: 15, code: "FERTILITY", name: "Indice synthétique de fécondité", category: "Démographie", unit: "naissances / femme", description: "Indice synthétique de fécondité illustratif.", sourceName: "INSAE · RGPH-5", format: "rate", base: 5.05, annualChange: -0.062, departmentFactors: [1.09, 1.1, 0.98, 1.06, 1.01, 1.02, 1.08, 0.78, 0.99, 0.94, 1, 0.98], jitter: 0.08, minimum: 0, maximum: 12 },
];

const SOURCE_RECORDS: DataSourceRecord[] = [
  { id: 1, name: "INSAE · RGPH-5 · EHCVM", organization: "INStaD (ex-INSAE)", url: "https://instad.bj", format: "CSV · XLSX", category: "Statistiques nationales", reliability: 94, frequency: "Annuelle / enquête", lastCollected: "2026-12-04T08:12:00.000Z", status: "demo", recordsCount: 380, description: "Fiche de catalogue de démonstration. Les observations affichées sont synthétiques et ne sont pas extraites du RGPH-5 ou de l’EHCVM." },
  { id: 2, name: "Banque mondiale", organization: "World Bank · API Indicators V2", url: "https://api.worldbank.org/v2/country/BEN", format: "JSON · REST", category: "Macroéconomie", reliability: 96, frequency: "Annuelle", lastCollected: "2026-12-04T08:12:00.000Z", status: "demo", recordsCount: 260, description: "Source de référence proposée pour les séries macroéconomiques. Les valeurs de ce prototype ne sont pas une collecte officielle." },
  { id: 3, name: "BCEAO", organization: "Banque Centrale des États de l’Afrique de l’Ouest", url: "https://www.bceao.int", format: "CSV · XLSX", category: "Monétaire", reliability: 93, frequency: "Mensuelle / trimestrielle", lastCollected: "2026-12-03T10:30:00.000Z", status: "demo", recordsCount: 120, description: "Connecteur illustratif pour les séries monétaires et les prix." },
  { id: 4, name: "PNUD", organization: "Programme des Nations unies pour le développement", url: "https://www.undp.org/fr/benin", format: "CSV · XLSX", category: "Développement humain", reliability: 91, frequency: "Annuelle", lastCollected: "2026-12-03T10:30:00.000Z", status: "demo", recordsCount: 160, description: "Connecteur illustratif pour les indicateurs de santé et de développement humain." },
  { id: 5, name: "MEMP", organization: "Ministère des Enseignements Maternel et Primaire", url: "https://www.education.gouv.bj", format: "CSV · XLSX", category: "Éducation", reliability: 89, frequency: "Annuelle", lastCollected: "2026-12-02T07:45:00.000Z", status: "demo", recordsCount: 140, description: "Connecteur illustratif pour les statistiques de scolarisation et d’alphabétisation." },
  { id: 6, name: "ARCEP Bénin", organization: "Autorité de Régulation des Communications Électroniques et de la Poste", url: "https://arcep.bj", format: "CSV · XLSX", category: "Télécommunications", reliability: 90, frequency: "Trimestrielle", lastCollected: "2026-12-02T07:45:00.000Z", status: "demo", recordsCount: 110, description: "Connecteur illustratif pour l’Internet et le haut débit mobile." },
  { id: 7, name: "SBEE", organization: "Société Béninoise d’Énergie Électrique", url: "https://sbee.bj", format: "CSV · XLSX", category: "Énergie", reliability: 88, frequency: "Mensuelle", lastCollected: "2026-12-01T06:20:00.000Z", status: "demo", recordsCount: 90, description: "Connecteur illustratif pour l’accès et la distribution de l’électricité." },
  { id: 8, name: "DG-Eau · GADM", organization: "Direction Générale de l’Eau · limites administratives GADM", url: "https://eau.gouv.bj", format: "CSV · GeoJSON", category: "Eau & géographie", reliability: 86, frequency: "Annuelle / ponctuelle", lastCollected: "2026-12-01T06:20:00.000Z", status: "demo", recordsCount: 90, description: "Connecteur illustratif pour l’accès à l’eau et les métadonnées géographiques. Les frontières de la carte proviennent du GeoJSON local attribué dans la page Sources." },
];

function noise(...parts: number[]): number {
  const seed = parts.reduce((value, part) => value * 31 + part, 7);
  const random = Math.sin(seed * 12.9898) * 43_758.5453;
  return (random - Math.floor(random)) * 2 - 1;
}

function roundValue(value: number, format: IndicatorRecord["format"]): number {
  if (format === "number") return Math.round(value);
  return Math.round(value * 10) / 10;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function historyLog(stage: EtlLogEntry["stage"], level: EtlLogEntry["level"], message: string, at: string, id: string): EtlLogEntry {
  return { id, at, stage, level, message };
}

const HISTORICAL_RUNS: EtlRunRecord[] = [
  {
    id: 1,
    name: "Initialisation du jeu de démonstration",
    status: "success",
    triggerType: "seed",
    rowsExtracted: 1_982,
    rowsCleaned: 1_950,
    rowsRejected: 32,
    rowsLoaded: 1_950,
    durationMs: 3_842,
    startedAt: "2026-12-01T06:00:00.000Z",
    finishedAt: "2026-12-01T06:00:03.842Z",
    log: [
      historyLog("extraction", "success", "1 982 lignes de démonstration lues depuis 8 connecteurs simulés.", "2026-12-01T06:00:00.420Z", "seed-1"),
      historyLog("nettoyage", "warning", "32 doublons ou valeurs hors plage écartés ; valeurs manquantes imputées par médiane départementale.", "2026-12-01T06:00:01.260Z", "seed-2"),
      historyLog("transformation", "success", "Unités harmonisées et alias des 77 communes normalisés vers 12 départements.", "2026-12-01T06:00:02.100Z", "seed-3"),
      historyLog("chargement", "success", "1 950 observations écrites dans le jeu de démonstration.", "2026-12-01T06:00:03.842Z", "seed-4"),
    ],
  },
  {
    id: 2,
    name: "Actualisation des séries socio-économiques",
    status: "partial",
    triggerType: "cron",
    rowsExtracted: 1_974,
    rowsCleaned: 1_950,
    rowsRejected: 24,
    rowsLoaded: 1_950,
    durationMs: 2_916,
    startedAt: "2026-12-03T06:00:00.000Z",
    finishedAt: "2026-12-03T06:00:02.916Z",
    log: [
      historyLog("extraction", "success", "1 974 lignes reçues ; 8 sources simulées contrôlées.", "2026-12-03T06:00:00.380Z", "seed-5"),
      historyLog("nettoyage", "warning", "24 lignes rejetées après déduplication et validation des plages.", "2026-12-03T06:00:01.120Z", "seed-6"),
      historyLog("chargement", "success", "1 950 observations chargées. Historique marqué comme simulation.", "2026-12-03T06:00:02.916Z", "seed-7"),
    ],
  },
  {
    id: 3,
    name: "Mise à jour de démonstration 2015–2024",
    status: "success",
    triggerType: "manual",
    rowsExtracted: 1_970,
    rowsCleaned: 1_950,
    rowsRejected: 20,
    rowsLoaded: 1_950,
    durationMs: 3_204,
    startedAt: "2026-12-04T08:12:00.000Z",
    finishedAt: "2026-12-04T08:12:03.204Z",
    log: [
      historyLog("extraction", "success", "1 970 lignes extraites depuis les jeux synthétiques configurés.", "2026-12-04T08:12:00.510Z", "seed-8"),
      historyLog("nettoyage", "warning", "20 doublons / anomalies écartés. Les statistiques publiées ne sont pas remplacées par ces valeurs synthétiques.", "2026-12-04T08:12:01.380Z", "seed-9"),
      historyLog("transformation", "success", "Unités converties dans le format standard du catalogue.", "2026-12-04T08:12:02.210Z", "seed-10"),
      historyLog("chargement", "success", "1 950 observations de démonstration chargées en base.", "2026-12-04T08:12:03.204Z", "seed-11"),
    ],
  },
];

export const DEMO_SOURCES = SOURCE_RECORDS;
export const DEMO_RUNS = HISTORICAL_RUNS;

export function createDemoDataset(): BIDashboardData {
  const departmentsWithPopulation = DEPARTMENT_SEEDS.map((department) => {
    const population = Math.round(department.population2015 * (1.026 ** 9));
    return {
      id: department.id,
      name: department.name,
      capital: department.capital,
      population,
      areaKm2: department.areaKm2,
      lat: department.lat,
      lng: department.lng,
      region: department.region,
    };
  });

  const observations: ObservationRecord[] = [];
  let observationId = 1;
  const departmentPopulationByYear = new Map<number, number[]>();

  for (let year = 2015; year <= 2024; year += 1) {
    const elapsed = year - 2015;
    departmentPopulationByYear.set(year, DEPARTMENT_SEEDS.map((department, index) => {
      const growth = 1.024 + index * 0.00034;
      return Math.round(department.population2015 * (growth ** elapsed) * (1 + noise(index + 1, year, 1) * 0.001));
    }));
  }

  for (const template of INDICATOR_TEMPLATES) {
    for (let year = 2015; year <= 2024; year += 1) {
      const elapsed = year - 2015;
      const population = departmentPopulationByYear.get(year) ?? [];
      const departmentValues = DEPARTMENT_SEEDS.map((department, index) => {
        if (template.code === "POP_TOT") return population[index] ?? department.population2015;
        const seasonal = template.code === "INFLATION" ? Math.sin((year - 2014) * 1.17) * 1.8 : 0;
        const rawValue = template.base * template.departmentFactors[index]
          + template.annualChange * elapsed
          + seasonal
          + noise(template.id, department.id, year) * template.jitter;
        return roundValue(clamp(rawValue, template.minimum, template.maximum), template.format);
      });

      departmentValues.forEach((value, index) => {
        observations.push({
          id: observationId++,
          indicatorId: template.id,
          departmentId: DEPARTMENT_SEEDS[index].id,
          year,
          value,
          isManual: false,
          createdAt: "2026-12-05T06:00:00.000Z",
        });
      });

      const nationalValue = template.code === "POP_TOT"
        ? departmentValues.reduce((sum, value) => sum + value, 0)
        : departmentValues.reduce((sum, value, index) => sum + value * (population[index] ?? 1), 0)
          / population.reduce((sum, value) => sum + value, 0);
      observations.push({
        id: observationId++,
        indicatorId: template.id,
        departmentId: null,
        year,
        value: roundValue(nationalValue, template.format),
        isManual: false,
        createdAt: "2026-12-05T06:00:00.000Z",
      });
    }
  }

  const indicators: IndicatorRecord[] = INDICATOR_TEMPLATES.map(({ id, code, name, category, unit, description, sourceName, format }) => ({
    id,
    code,
    name,
    category,
    unit,
    description,
    sourceName,
    format,
  }));

  const sources = SOURCE_RECORDS.map((source) => ({ ...source }));
  const etlRuns = HISTORICAL_RUNS.map((run) => ({ ...run, log: run.log.map((entry) => ({ ...entry })) }));

  return {
    departments: departmentsWithPopulation,
    indicators,
    observations,
    sources,
    etlRuns,
    databaseStatus: "not-configured",
    isSynthetic: true,
    updatedAt: "2026-12-05T06:00:00.000Z",
  };
}

export const INDICATOR_LIMITS = Object.fromEntries(
  INDICATOR_TEMPLATES.map(({ code, minimum, maximum }) => [code, { minimum, maximum }]),
) as Record<string, { minimum: number; maximum: number }>;

export const SOURCE_INDICATOR_IDS: Record<string, number[]> = {
  "INSAE · RGPH-5 · EHCVM": [1, 4, 6, 11, 15],
  "Banque mondiale": [2, 3, 7, 8, 9, 13, 14],
  BCEAO: [2, 3, 12],
  PNUD: [6, 7, 8],
  MEMP: [5, 6],
  "ARCEP Bénin": [14],
  SBEE: [9],
  "DG-Eau · GADM": [10],
};
