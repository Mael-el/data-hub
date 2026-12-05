# Bénin Data Hub

Plateforme d'analyse des données publiques du Bénin : collecte, normalisation, suivi des sources, tableaux de bord et exploration géographique.

## Ce qui fonctionne

- Tableau de bord en français avec indicateurs nationaux issus de l'API V2 de la Banque mondiale (8 séries, dont population, PIB, croissance, espérance de vie, emploi, inflation, accès à l'électricité et Internet).
- API serveur `GET /api/indicators`, qui interroge la Banque mondiale, valide les observations et utilise un instantané public vérifié si la source est indisponible.
- Exploration des observations et téléchargement CSV.
- Carte interactive des 12 départements : le fond de carte est disponible hors ligne. Les indicateurs affichés sont nationaux ; aucune valeur départementale n'est extrapolée.
- ETL idempotent : collecte, contrôle des codes/pays/années/valeurs, upsert dans Supabase et journalisation des exécutions.
- Synchronisation quotidienne via Vercel Cron (`/api/etl`), protégée par `CRON_SECRET`.
- Vérification de disponibilité via `GET /api/health`.
- Le tableau de bord reste consultable sans Supabase : la lecture directe de la source est prioritaire, puis la base de données, puis l'instantané de secours.

## Démarrer en local

Prérequis : Node.js 22+ et npm.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Ouvrir <http://localhost:3000>. Sans variables Supabase, le tableau de bord utilise la source publique en direct lorsque celle-ci répond, puis un instantané documenté.

Vérifications avant livraison :

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Persistance Supabase (facultative pour la lecture)

1. Créer un projet Supabase dédié, puis appliquer `supabase/migrations/20261205000100_data_hub.sql` dans le SQL Editor.
2. Renseigner côté serveur seulement :
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` (jamais `NEXT_PUBLIC_...` et jamais dans le navigateur)
   - `ETL_ADMIN_TOKEN` pour autoriser une synchronisation manuelle
   - `CRON_SECRET` pour sécuriser le Cron Vercel
3. Déployer. Vercel appellera `/api/etl` chaque jour à 06:00 UTC. Les imports sont rejouables sans doublons grâce à la clé unique `(pays, indicateur, année)`.

L'interface Pipeline peut déclencher une exécution manuelle avec `ETL_ADMIN_TOKEN`. Le jeton n'est conservé que dans la mémoire de la page et est transmis par en-tête HTTPS. En production, aucun import manuel n'est accepté sans jeton.

## Sources et limites des données

- Indicateurs nationaux : [API Banque mondiale V2](https://api.worldbank.org/v2/country/BEN/indicator) — source ouverte, sans clé API. Chaque série conserve son code et son millésime.
- Limites administratives : fichier simplifié geoBoundaries `gbOpen` ADM1, épinglé sur le commit `9469f09592ced973a3448cf66b6100b741b64c0d` (12 départements). Les métadonnées de la limite indiquent `Public Domain`, tandis que la fiche HDX décrit le jeu de données sous [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) ; l’attribution geoBoundaries est requise. La provenance, le hash et les nuances de licence sont documentés dans [`public/data/ATTRIBUTION.md`](public/data/ATTRIBUTION.md).
- Le portail national [data.gouv.bj](https://www.data.gouv.bj/apis) propose des API protégées par clé ; il n'est pas marqué « connecté » tant qu'une clé et un adaptateur ne sont pas configurés.
- La Banque mondiale ne fournit pas ces séries au niveau des départements dans l'intégration actuelle. La carte est donc une géographie administrative interactive, et non une choroplèthe socio-économique.
- L'instantané livré avec le code reprend des valeurs publiées par l'API au 11 novembre 2026. Il sert uniquement de secours hors ligne et est explicitement distingué des données live dans l'interface.

## Déploiement Vercel

Importer ce dépôt dans Vercel avec le framework Next.js, Node.js 22 et la commande de build par défaut (`npm run build`). Ajouter les variables décrites plus haut dans les environnements nécessaires, appliquer la migration Supabase puis lancer un premier import depuis Pipeline. `vercel.json` configure le Cron quotidien.

### Routes

| Méthode | Route | Usage |
| --- | --- | --- |
| `GET` | `/api/health` | Statut du service et vérification de connexion à Supabase |
| `GET` | `/api/indicators` | Tableau de bord alimenté par les sources disponibles |
| `GET` | `/api/indicators?refresh=1` | Rafraîchissement forcé de la source publique |
| `POST` | `/api/etl` | Import manuel protégé par `ETL_ADMIN_TOKEN` |
| `GET` | `/api/etl` | Import Cron protégé par `CRON_SECRET` |

## Attribution géographique

Le fichier `public/data/benin-departments.geojson` est le GeoJSON simplifié geoBoundaries ADM1, épinglé sur une révision immuable ; son hash SHA-256 et l’attribution à geoBoundaries / William & Mary geoLab ainsi que la source Wikimedia Commons figurent dans [`public/data/ATTRIBUTION.md`](public/data/ATTRIBUTION.md). La fiche HDX indique aussi les conditions de licence du jeu publié. Les noms sont normalisés uniquement à l'affichage. Conserver l'attribution et vérifier les conditions de licence avant toute redistribution.
