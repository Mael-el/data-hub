import { INDICATORS } from "@/lib/indicators";
import type { DashboardData, Observation } from "@/lib/types";

// Instantané de secours téléchargé depuis l'API World Bank le 11 novembre 2026.
// Il permet un premier rendu utile si la source distante est temporairement indisponible.
// Les valeurs nulles (années non publiées) sont volontairement omises.
type FallbackRow = [
  number,
  number | null,
  number | null,
  number | null,
  number | null,
  number | null,
  number | null,
  number | null,
  number | null,
];

// year, population, PIB USD, croissance PIB %, espérance de vie, chômage OIT %,
// inflation %, accès électricité %, internautes %.
const FALLBACK_ROWS: FallbackRow[] = [
  [2010, 9797484, 9535345015.78355, 2.11406472648392, 58.387, 1.04, 2.20783532536523, 34.2, 3.13],
  [2011, 10093623, 10693321363.6574, 2.96375291904201, 58.462, 2.647, 2.7042390774728, 36.9, 4.14832306562512],
  [2012, 10397657, 11141358115.8991, 4.811223315688, 58.559, 2.458, 6.74468253340712, 38.4, 4.5],
  [2013, 10708834, 12517845123.9315, 7.19143372144946, 58.863, 2.198, 0.428888888888883, 34.7, 4.900000095],
  [2014, 11030004, 13284527846.9081, 6.35767909791932, 59.008, 1.952, -0.54875755094818, 34.1, 6],
  [2015, 11360681, 11388160996.7738, 1.77815106030278, 59.123, 1.886, 0.218785923536245, 29.6, 11.25500011],
  [2016, 11697842, 11821065853.3838, 3.33967342629693, 59.283, 1.834, -0.793310145785624, 37, 14.5],
  [2017, 12039780, 12701655836.9467, 5.67156195150444, 59.528, 1.691, 0.0432648555103608, 34.5, 18.7],
  [2018, 12383347, 14262408089.9261, 6.69725362180888, 59.71, 1.426, 0.919170717886053, 39, 19],
  [2019, 12726755, 14391686313.4641, 6.86568662848335, 59.888, 1.214, 0.732849371241066, 40, 20.50099945],
  [2020, 13070169, 15686741883.934, 3.84879240030133, 60.154, 1.518, 3.02272119663759, 41, 22.12059975],
  [2021, 13413417, 17687623530.3355, 7.1554516457574, 59.61, 1.833, 1.73353962694035, 42, 28.20470047],
  [2022, 13759501, 17425405090.862, 6.25294705373625, 60.475, 1.685, 1.35077863583527, 56.5, 30.53730011],
  [2023, 14111034, 19673291004.1444, 6.3527773854442, 60.774, 1.641, 2.73870078406074, 57, 32.39400101],
  [2024, 14462724, 21482643706.4249, 7.45311566226201, 60.961, 1.637, 1.16093089640415, 59, 33.98379898],
  [2025, 14814460, 24566420903.5337, 8.07408453688336, null, 1.589, 1.10155247902977, null, null],
];

export function createFallbackDashboardData(): DashboardData {
  const observations: Observation[] = [];

  for (const row of FALLBACK_ROWS) {
    const [year, ...values] = row;
    values.forEach((value, index) => {
      if (value === null || !Number.isFinite(value)) return;
      observations.push({
        code: INDICATORS[index].code,
        year,
        value,
      });
    });
  }

  return {
    mode: "snapshot",
    sourceName: "Banque mondiale",
    sourceUpdatedAt: "2026-11-11",
    fetchedAt: new Date().toISOString(),
    observations,
    recordCount: observations.length,
    storageConfigured: false,
    latestEtlRun: null,
  };
}
