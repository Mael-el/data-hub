# Bénin Data Hub

Application fullstack d’exploration socio-économique et territoriale du Bénin, construite avec Next.js App Router, React, TypeScript, PostgreSQL, Drizzle ORM et Tailwind CSS. Les visualisations sont des graphiques SVG interactifs dessinés dans l’application ; la cartographie utilise les limites administratives SVG locales.

## Avertissement sur les données

Le tableau de bord livré fonctionne sans source distante : **ses observations, sources de démonstration et exécutions historiques sont synthétiques**. Elles servent à tester l’interface, les contrôles et le pipeline ; elles ne représentent ni des statistiques officielles ni des collectes attribuables aux organisations citées. Ne pas citer ni réutiliser les valeurs de démonstration comme des données réelles.

Les huit fiches du registre décrivent des connecteurs plausibles (INSAE/RGPH-5/EHCVM, Banque mondiale, BCEAO, PNUD, MEMP, ARCEP, SBEE, DG-Eau/GADM). Elles sont marquées « démo · non connectée ». Les adaptateurs officiels devront être ajoutés et validés avant toute publication de données réelles.

## Modèle de données

Les cinq tables PostgreSQL sont définies dans `lib/bi-schema.ts` :

- `departments` : les 12 départements, chefs-lieux, population indicative, superficie, coordonnées et région ;
- `indicators` : 15 indicateurs couvrant les années 2015 à 2024 ;
- `observations` : 1 950 valeurs déterministes (15 indicateurs × 10 années × 12 départements et niveau national), avec une clé métier unique et un marqueur `is_manual` ;
- `data_sources` : huit fiches de connecteurs fictifs et leurs métadonnées ;
- `etl_runs` : historique, compteurs et journaux JSON des exécutions.

`lib/demo-data.ts` est la source du seed synthétique. La résolution des communes (77 entrées) et des départements est centralisée dans `lib/communes.ts`. Le seed n’insère les données que si la table des départements est vide.

## Démarrer en local

Prérequis : Node.js 22+, npm et PostgreSQL 15+ (la clé métier utilise `UNIQUE NULLS NOT DISTINCT` pour protéger également la série nationale).

```bash
npm ci
cp .env.example .env.local
```

Renseigner `DATABASE_URL` dans `.env.local` pour activer PostgreSQL, les saisies persistées et les écritures ETL. Les migrations et le seed peuvent ensuite être lancés ainsi :

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

Sans `DATABASE_URL`, l’interface reste consultable en lecture seule avec le jeu synthétique. Au premier accès avec une base migrée mais vide, le service initialise aussi le seed de démonstration. `db:seed` est idempotent et laisse intacte une base qui contient déjà des départements.

### Variables d’environnement

| Variable | Rôle |
| --- | --- |
| `DATABASE_URL` | URL privée de connexion PostgreSQL, utilisée par Drizzle et `pg` |
| `ETL_ADMIN_TOKEN` | Jeton requis en production pour les imports manuels, les saisies et le seed |
| `CRON_SECRET` | Secret Bearer utilisé par le Cron Vercel ; peut aussi autoriser un `POST /api/etl` |

Ne jamais exposer ces valeurs dans le navigateur ou sous un nom `NEXT_PUBLIC_...`. Si PostgreSQL est fourni par Supabase, utiliser sa chaîne de connexion PostgreSQL dans `DATABASE_URL` ; la clé `service_role` n’est pas utilisée par cette couche Drizzle.

## Pipeline et règles de qualité

Le pipeline suit **Extraction → Nettoyage → Transformation → Chargement**. Il crée un run traçable, persiste les journaux et compteurs, émet une progression SSE à l’interface et charge les lots avec une transaction PostgreSQL. Le connecteur courant relit le jeu de démonstration synthétique — il ne collecte pas les sites des organismes.

Les contrôles incluent la déduplication sur indicateur × département × année, la validation des années et plages de valeurs, le rejet des lignes non résolues, l’imputation des valeurs manquantes par médiane départementale, la normalisation des unités prévues et la résolution des noms de communes. Les observations saisies manuellement restent prioritaires lors des imports. Après un run, les dates affichées dans le registre sont des horodatages d’exécution de démonstration, pas des dates de collecte des sources réelles.

En production, les écritures `POST /api/observations`, `POST /api/seed` et `POST /api/etl` sont protégées par `ETL_ADMIN_TOKEN` (le Cron utilise `CRON_SECRET`). La saisie manuelle demande le jeton côté interface ; il n’est pas sauvegardé dans les paramètres du navigateur.

## Pages de l’application

- **Vue d’ensemble** : six KPI, tendances temporelles, lecture d’écarts, donut par grande zone, classement départemental et dernier run.
- **Indicateurs** : catalogue, séries SVG, favoris locaux, filtres, pagination et export CSV UTF-8 avec BOM et séparateur `;` (Excel).
- **Cartographie** : carte choroplèthe SVG des 12 départements, palette configurable, filtres, profil départemental et comparaisons nationales.
- **Analyse statistique** : statistiques descriptives, régression/corrélation, matrice territoriale et tendances nationales base 100.
- **Données & saisie** : observation manuelle persistée en PostgreSQL et table brute filtrable/paginée avec export CSV.
- **Pipeline ETL** : progression, journaux, compteurs, durée et historique dépliable/exportable.
- **Sources** : fiches et avertissement explicite sur la provenance synthétique.

Les filtres de période, territoire et indicateur sont globaux. Les préférences d’apparence, d’accessibilité, de graphiques, de carte, de données et de pagination sont enregistrées dans `localStorage` sous `benin-data-hub-settings-v2`. Aucun secret n’y est stocké.

## API

| Méthode | Route | Usage |
| --- | --- | --- |
| `GET` | `/api/health` | État du service et de PostgreSQL |
| `GET` | `/api/observations` | Observations et catalogue ; accepte `year`, `departmentId`, `indicator` et `includeManual` |
| `POST` | `/api/observations` | Saisie/correction manuelle JSON : `{ "indicatorCode": "GDP_PC", "departmentId": 1, "year": 2024, "value": 1200 }` ; `departmentId: null` pour le national |
| `GET` | `/api/etl` | Historique des exécutions |
| `POST` | `/api/etl` | Lance le pipeline manuel et renvoie un flux SSE |
| `GET` | `/api/etl?trigger=cron` | Exécution planifiée, protégée par `CRON_SECRET` |
| `POST` | `/api/seed` | Initialise une base vide, protégé en production |

La route `GET /api/indicators` de la version précédente est conservée pour compatibilité avec son adaptateur Banque mondiale. Elle n’alimente pas le nouveau tableau de bord synthétique.

## Déploiement Vercel

Configurer les variables précédentes dans l’environnement Vercel, appliquer les migrations puis exécuter `npm run db:seed` une fois (ou appeler `POST /api/seed`). `vercel.json` programme le Cron à 06:00 UTC chaque jour sur `/api/etl?trigger=cron`. Vercel fournit `CRON_SECRET` sous l’en-tête Bearer.

Vérifications avant livraison :

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Attribution géographique

`public/data/benin-departments.geojson` contient le fond ADM1 simplifié geoBoundaries, épinglé sur la révision `9469f09592ced973a3448cf66b6100b741b64c0d`. La provenance, le hash et les nuances de licence sont documentés dans [`public/data/ATTRIBUTION.md`](public/data/ATTRIBUTION.md). Conserver cette attribution et vérifier les conditions applicables avant toute redistribution du fond de carte.
