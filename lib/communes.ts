export const COMMUNE_TO_DEPARTMENT = {
  Banikoara: "Alibori",
  Gogounou: "Alibori",
  Kandi: "Alibori",
  Karimama: "Alibori",
  Malanville: "Alibori",
  Ségbana: "Alibori",
  Boukoumbé: "Atacora",
  Cobly: "Atacora",
  Kérou: "Atacora",
  Kouandé: "Atacora",
  Matéri: "Atacora",
  Natitingou: "Atacora",
  Péhonco: "Atacora",
  Tanguiéta: "Atacora",
  Toucountouna: "Atacora",
  "Abomey-Calavi": "Atlantique",
  Allada: "Atlantique",
  Kpomassè: "Atlantique",
  Ouidah: "Atlantique",
  "Sô-Ava": "Atlantique",
  Toffo: "Atlantique",
  "Tori-Bossito": "Atlantique",
  Zè: "Atlantique",
  Bembèrèkè: "Borgou",
  Kalalé: "Borgou",
  "N'Dali": "Borgou",
  Nikki: "Borgou",
  Parakou: "Borgou",
  Pèrèrè: "Borgou",
  Sinendé: "Borgou",
  Tchaourou: "Borgou",
  Bantè: "Collines",
  "Dassa-Zoumè": "Collines",
  Glazoué: "Collines",
  Ouèssè: "Collines",
  Savalou: "Collines",
  Savè: "Collines",
  Aplahoué: "Couffo",
  Djakotomey: "Couffo",
  "Dogbo-Tota": "Couffo",
  Klouékanmè: "Couffo",
  Lalo: "Couffo",
  Toviklin: "Couffo",
  Bassila: "Donga",
  Copargo: "Donga",
  Djougou: "Donga",
  Ouaké: "Donga",
  Cotonou: "Littoral",
  Athiémé: "Mono",
  Bopa: "Mono",
  Comè: "Mono",
  "Grand-Popo": "Mono",
  Houéyogbé: "Mono",
  Lokossa: "Mono",
  Adjarra: "Ouémé",
  Adjohoun: "Ouémé",
  Aguégués: "Ouémé",
  "Akpro-Missérété": "Ouémé",
  Avrankou: "Ouémé",
  Bonou: "Ouémé",
  Dangbo: "Ouémé",
  "Porto-Novo": "Ouémé",
  "Sèmè-Kpodji": "Ouémé",
  "Adja-Ouèrè": "Plateau",
  Ifangni: "Plateau",
  Kétou: "Plateau",
  Pobè: "Plateau",
  Sakété: "Plateau",
  Abomey: "Zou",
  Agbangnizoun: "Zou",
  Bohicon: "Zou",
  Covè: "Zou",
  Djidja: "Zou",
  Ouinhi: "Zou",
  Zagnanado: "Zou",
  "Za-Kpota": "Zou",
  Zogbodomey: "Zou",
} as const;

export type CommuneName = keyof typeof COMMUNE_TO_DEPARTMENT;

function normalizePlaceName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr")
    .replace(/[^a-z0-9]/g, "");
}

const DEPARTMENT_BY_NORMALIZED_NAME = new Map<string, string>();
for (const [commune, department] of Object.entries(COMMUNE_TO_DEPARTMENT)) {
  DEPARTMENT_BY_NORMALIZED_NAME.set(normalizePlaceName(commune), department);
}
for (const department of ["Alibori", "Atacora", "Atlantique", "Borgou", "Collines", "Couffo", "Donga", "Littoral", "Mono", "Ouémé", "Plateau", "Zou"]) {
  DEPARTMENT_BY_NORMALIZED_NAME.set(normalizePlaceName(department), department);
}
DEPARTMENT_BY_NORMALIZED_NAME.set(normalizePlaceName("Atakora"), "Atacora");
DEPARTMENT_BY_NORMALIZED_NAME.set(normalizePlaceName("Oueme"), "Ouémé");

export function resolveDepartmentName(name: string): string | null {
  const normalized = normalizePlaceName(name);
  return DEPARTMENT_BY_NORMALIZED_NAME.get(normalized) ?? null;
}
