# identity

Service d'identité de Synple : inscription avec confirmation d'email, connexion, sessions et profil.

- Spécification : [docs/specs/identity-v1.md](docs/specs/identity-v1.md)
- Contrat d'API : `/docs` (interface Swagger) et `/docs-json` (document OpenAPI)

## Organisation

Chaque domaine vit dans `src/features/<domaine>/`, séparé en `core/` (code pur : `data/`, `processes/`, `shared/`) et `shell/` (entrées-sorties : `db/`, `http/`, `mail/`, `effect.ts`), sur le modèle de `frontend-old/features`. Les processes décident et renvoient des effets décrits comme des données ; le shell les exécute.

Le contrat OpenAPI 3.0 est servi partout sur `/docs-json` et `/docs-yaml` (le front en génère ses types). L'interface Swagger (`/docs`) est servie en local et sur les déploiements Preview, pas en production (`VERCEL_ENV=production`) ; sur Vercel, ses fichiers viennent de jsDelivr, épinglés sur la version de `swagger-ui-dist` installée. `test/docs.e2e-spec.ts` vérifie ces règles, et `test/openapi.e2e-spec.ts` en fixe les règles : schémas nommés, erreurs typées en `Problem` avec la liste de leurs `code`, noms d'opérations lisibles.

Les logs passent par `RedactingLogger` (`src/logging/`), qui masque les emails (`v***@domaine`) dans tout ce qui est écrit ; en production, ils sont au format JSON. Les erreurs inattendues sont décrites sans les paramètres de requête SQL. Les codes, jetons et mots de passe ne sont jamais logués.

## Stack

NestJS 12 (ESM, adaptateur Express), Zod, Drizzle et Postgres (Neon en production), `@nestjs/mail` (SMTP), Vitest et PGlite. Déployé sur Vercel.

## Développement local

```bash
pnpm install
cp .env.example .env        # puis renseigner CRON_SECRET : openssl rand -hex 32
docker compose up -d        # Postgres sur :5432, Mailpit sur :1025 (interface web : http://localhost:8025)
pnpm db:migrate
pnpm start:dev
```

## Commandes

| Commande | Rôle |
|---|---|
| `pnpm test` | Tests unitaires (`src/**/__tests__/*.test.ts`), essentiellement sur le core |
| `pnpm test:e2e` | Tests HTTP sur l'application complète, avec PGlite en mémoire, un faux transport mail et une horloge contrôlable (`test/**/*.e2e-spec.ts`) |
| `pnpm typecheck` / `pnpm lint` | Vérification des types, lint, et `lint:core` : le core n'importe ni le shell, ni Nest, ni Drizzle, ni `node:` |
| `pnpm db:generate` | Génère une migration à partir de `src/database/schema.ts` |
| `pnpm db:migrate` | Applique les migrations (`DATABASE_URL_UNPOOLED`, ou à défaut `DATABASE_URL`) |

## Configuration

Toutes les variables sont décrites dans [.env.example](.env.example) et validées au démarrage ([src/config/env.ts](src/config/env.ts)).

## Déploiement (Vercel)

- `vercel.json` déclare le cron de purge nocturne : `GET /internal/purge` à 3 h UTC, authentifié par `CRON_SECRET` (Vercel envoie `Authorization: Bearer <CRON_SECRET>`).
- **Migrations** : elles sont appliquées à chaque build (`buildCommand` de `vercel.json` : `pnpm db:migrate && pnpm build`), sur la base de l'environnement déployé. Un échec de migration fait échouer le build, et le déploiement précédent reste en ligne.
- **Variables d'environnement** : Vercel les fige dans chaque déploiement. Après en avoir ajouté ou modifié une (y compris via l'intégration Neon), il faut redéployer.
