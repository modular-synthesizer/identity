# identity

Service d'identité de Synple : inscription avec confirmation d'email, connexion, sessions, mot de passe oublié, profil, et droits d'accès (JWT et rôles).

- Spécifications : [v1](docs/specs/identity-v1.md) (comptes et sessions), [v2](docs/specs/identity-v2.md) (JWT et permissions), [v3](docs/specs/identity-v3.md) (mot de passe oublié)
- Rotation de la clé de signature : [docs/runbooks/jwt-key-rotation.md](docs/runbooks/jwt-key-rotation.md)
- Contrat d'API : `/docs` (interface Swagger) et `/docs-json` (document OpenAPI)

## Organisation

Chaque domaine vit dans `src/features/<domaine>/`, séparé en `core/` (code pur : `data/`, `processes/`, `shared/`) et `shell/` (entrées-sorties : `db/`, `http/`, `mail/`, `effect.ts`), sur le modèle de `frontend-old/features`. Les processes décident et renvoient des effets décrits comme des données ; le shell les exécute.

Le contrat OpenAPI 3.0 est servi partout sur `/docs-json` et `/docs-yaml` (le front en génère ses types). L'interface Swagger (`/docs`) est servie en local et sur les déploiements Preview, pas en production (`VERCEL_ENV=production`) ; sur Vercel, ses fichiers viennent de jsDelivr, épinglés sur la version de `swagger-ui-dist` installée. `test/docs.e2e-spec.ts` vérifie ces règles, et `test/openapi.e2e-spec.ts` en fixe les règles : schémas nommés, erreurs typées en `Problem` avec la liste de leurs `code`, noms d'opérations lisibles.

## Jetons et permissions

- La connexion et la complétion renvoient un **refresh token** (opaque, la session : 7 jours glissants, 30 jours au plus) et un **JWT d'accès** (EdDSA, 5 minutes). Seul `POST /sessions/current/token` accepte le refresh token ; les autres routes exigent le JWT, sauf l'inscription, la connexion et la réinitialisation du mot de passe.
- Le JWT porte `sub`, `username`, `sid`, `jti` et `permissions`, sans email. Tout service le vérifie localement avec les clés publiées sur `/.well-known/jwks.json` (algorithme `EdDSA`, `typ` `at+jwt`, `iss`, `aud`, `exp`). Code : [src/access-tokens/](src/access-tokens/), dont `@RequirePermissions(...)` pour protéger une route.
- Les permissions sont déclarées dans [permissions.catalog.ts](src/features/authorization/core/data/permissions.catalog.ts) et synchronisées en base au build ; les rôles et leurs permissions s'administrent par l'API. Un retrait de droits s'applique au prochain renouvellement du JWT, en 5 minutes au plus.

Les logs passent par `RedactingLogger` (`src/logging/`), qui masque les emails (`v***@domaine`) dans tout ce qui est écrit ; en production, ils sont au format JSON. Les erreurs inattendues sont décrites sans les paramètres de requête SQL. Les codes, jetons et mots de passe ne sont jamais logués.

## Mot de passe oublié

`POST /password-resets` envoie un code `XXXX-XXXX` (15 minutes, 10 essais) si un compte utilise l'email, et rien sinon ; la réponse est `204` dans les deux cas. `POST /password-resets/completion` prend l'email, le code et le nouveau mot de passe : il ferme toutes les sessions du compte, en ouvre une nouvelle et envoie un mail de notification. Aucun mail ne contient de lien : le code se saisit dans l'application, quelle qu'elle soit. Code : [src/features/password-resets/](src/features/password-resets/).

## Stack

NestJS 12 (ESM, adaptateur Express), Zod, Drizzle et Postgres (Neon en production), `@nestjs/mail` (SMTP), Vitest et PGlite. Déployé sur Vercel.

## Développement local

```bash
pnpm install
cp .env.example .env        # puis renseigner CRON_SECRET : openssl rand -hex 32
docker compose up -d        # Postgres sur :5432, Mailpit sur :1025 (interface web : http://localhost:8025)
pnpm db:migrate
pnpm build && pnpm permissions:sync
pnpm start:dev
```

Sans `JWT_SIGNING_KEY`, une clé est générée au démarrage : les JWT ne survivent pas à un redémarrage (le refresh token, lui, reste valable).

## Commandes

| Commande | Rôle |
|---|---|
| `pnpm test` | Tests unitaires (`src/**/__tests__/*.test.ts`), essentiellement sur le core |
| `pnpm test:e2e` | Tests HTTP sur l'application complète, avec PGlite en mémoire, un faux transport mail et une horloge contrôlable (`test/**/*.e2e-spec.ts`) |
| `pnpm typecheck` / `pnpm lint` | Vérification des types, lint, et `lint:core` : le core n'importe ni le shell, ni Nest, ni Drizzle, ni `node:` |
| `pnpm db:generate` | Génère une migration à partir de `src/database/schema.ts` |
| `pnpm db:migrate` | Applique les migrations (`DATABASE_URL_UNPOOLED`, ou à défaut `DATABASE_URL`) |
| `pnpm permissions:sync` | Synchronise la table `permissions` avec le catalogue (code compilé : `pnpm build` avant) |
| `pnpm admin:bootstrap --email <email>` | Donne le rôle `admin` à un compte existant, si aucun compte ne détient `roles:manage` (code compilé) |
| `pnpm accounts:export --out <fichier>` | Écrit `[{ sub, email }]` de tous les comptes, pour le rattachement des comptes de l'API Ruby (code compilé ; le fichier contient des emails : le supprimer après l'import) |
| `pnpm jwt:generate-key` | Génère une clé Ed25519 pour `JWT_SIGNING_KEY` |

## Configuration

Toutes les variables sont décrites dans [.env.example](.env.example) et validées au démarrage ([src/config/env.ts](src/config/env.ts)).

## Déploiement (Vercel)

- `vercel.json` déclare le cron de purge nocturne : `GET /internal/purge` à 3 h UTC, authentifié par `CRON_SECRET` (Vercel envoie `Authorization: Bearer <CRON_SECRET>`).
- **Migrations et permissions** : à chaque build (`buildCommand` de `vercel.json` : `pnpm db:migrate && pnpm build && pnpm permissions:sync`), sur la base de l'environnement déployé, les migrations sont appliquées puis le catalogue des permissions est synchronisé. Un échec fait échouer le build, et le déploiement précédent reste en ligne.
- **Clés JWT** : `JWT_SIGNING_KEY` est obligatoire sur Vercel, avec une clé distincte pour Production et pour Preview. `JWT_ISSUER` est obligatoire en production (l'URL publique du service) ; en Preview, il vaut par défaut `https://$VERCEL_URL`.
- **Premier administrateur** : après le premier déploiement, s'inscrire par l'API, puis lancer en local, avec l'URL de la base de production, `pnpm build && pnpm admin:bootstrap --email <email>`.
- **Variables d'environnement** : Vercel les fige dans chaque déploiement. Après en avoir ajouté ou modifié une (y compris via l'intégration Neon), il faut redéployer.
