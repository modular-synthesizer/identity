# Cartographie de l'API Ruby (`../api`) avant sa migration vers les JWT d'identity

Relevé fait le 2026-11-29 sur `../api` (commit `c941853`), en lecture seule. Il sert de base au grilling sur la migration de l'authentification.

## Pile technique

- **Sinatra 4** et Rack 3, servis par Puma (`Procfile`), avec des vues JSON en Jbuilder.
- **MongoDB** via Mongoid 8. Collections : `accounts`, `sessions`, `groups`, `rights`, `synthesizer_memberships`, plus les données métier.
- **RabbitMQ** via Bunny, pour les notifications temps réel.
- Tests en RSpec : 53 fichiers de spec, avec des exemples partagés `authentication`, `admin`, `ownership` et `scopes`. CI sur CircleCI avec Mongo 5.
- `.env` contient `MONGODB_URL`. Le template mentionne aussi un `KUBECONFIG`.

## Authentification actuelle

Tout passe par `api_route` ([helpers/routes.rb](../../../api/helpers/routes.rb)) :

```ruby
api_route verb, path, authenticated: true (par défaut), admin:, right:, ownership:
```

- **Jeton** : `auth_token` est lu dans les **paramètres** (corps JSON ou query string), pas dans un en-tête. Le front l'ajoute à chaque requête avec `tab_id` (`frontend-old/composables/api.ts`).
- **Session** : un document `sessions` dont le `token` est un ObjectId en clair, non haché. Elle expire 30 jours après sa création, après 15 jours sans activité, ou à la déconnexion (`logged_out`). Chaque requête met à jour `last_activity_date`.
- **Erreurs** : sans jeton, `400 { key: 'auth_token', message: 'required' }` ; jeton inconnu, `404` ; session expirée ou droit manquant, `403 { key: 'auth_token', ... }`. Le front réinitialise la session dès qu'une erreur porte la clé `auth_token`.
- **Connexion** : `POST /sessions` avec `username` et `password` (bcrypt). La réponse contient `token`, `duration`, `admin`, `rights` et le compte (`id`, `username`, `email`).
- **Inscription** : `POST /accounts`, sans confirmation de l'email.
- **Premier admin** : au démarrage, `Initialization` crée un compte `administrator` (`contact@synple.app`) avec un mot de passe aléatoire jamais affiché, s'il n'existe aucun compte `admin: true`.
- `Account.jwt_secret` existe, mais n'est utilisé nulle part.

## Autorisation actuelle

Il y a trois mécanismes, cumulables sur une même route :

1. **`right:`** : un libellé du type `synthesizers::read`, au format `ressource::action` avec **deux** deux-points. L'accès est donné si l'un des **groupes** du compte détient ce droit. Les droits sont créés automatiquement au chargement des routes (`find_or_create_by`). Les groupes portent `is_default`, et `Account.all_groups` ajoute les groupes par défaut **dynamiquement**, de façon rétroactive.
   - Attention, il y a une incohérence : `check_rights` ne regarde que `account.group_ids`, sans les groupes par défaut, alors que `Rights.for_session`, utilisé dans la réponse de connexion, les inclut.
2. **`admin:`** : le booléen `Account.admin`. Il est déclaré dans `api_route`, mais aucune route ne l'utilise aujourd'hui. Il sert aussi à contourner la vérification de propriété.
3. **`ownership: true`** : la ressource `:id` doit avoir `account == session.account`, sauf pour un admin. Utilisé sur `PUT` et `DELETE /links/:id` et `GET /sessions/:id`.

Il existe en plus une autorisation **par ressource**, dans le code métier : les **memberships** (`read`, `write`, `creator`) d'un compte sur un synthétiseur. Elles sont vérifiées dans `services/synthesizers.rb`, `modules.rb`, `links.rb`, `parameters.rb`, `memberships.rb` et `features/synthesizers/*`. C'est le modèle « permission par ressource » que la spec v2 d'identity a laissé hors périmètre : il doit rester dans l'API.

### Droits déclarés ([constants/rights.rb](../../../api/constants/rights.rb))

`accounts::admin|read|write`, `applications::read|write`, `categories::read|write`, `generators::read|write`, `groups::read|write`, `rights::read|write`, `synthesizers::read|write`, `blueprints::read|write|experimental`.

## Routes (60 environ)

| Préfixe | Routes | Protection |
|---|---|---|
| `/sessions` | `POST /` (public), `GET /:id` (propriété), `DELETE /:id` | session |
| `/accounts` | `POST /` (public), `GET /search`, `GET /own` (`accounts::read`), `GET /:id`, `PUT /:id/groups` (`accounts::admin`) | droits |
| `/groups`, `/rights` | CRUD complet | `groups::*`, `rights::*` |
| `/synthesizers`, `/v2/...`, `/modules`, `/links`, `/parameters`, `/memberships` | CRUD sur les synthétiseurs | `synthesizers::*`, plus memberships et propriété |
| `/categories`, `/generators` | CRUD | `categories::*`, `generators::*` |
| `/blueprints` (et `/links`, `/nodes`, `parameters`, `ports`, `controls`) | CRUD des modèles de modules | `blueprints::*` |

## Dépendances à l'identité dans le code

On compte 65 usages de `session`, `@session` ou `session.account`, répartis dans 20 fichiers : contrôleurs, services, features et la vue de session. Presque tous lisent seulement **`session.account`**, pour trouver les memberships, filtrer « mes synthétiseurs » ou vérifier la propriété.

### Point sensible : les notifications temps réel

`Notifier#command` publie sur RabbitMQ (échange `<env>.commands`) avec **`routing_key = session.token`**, pour chaque session non expirée des comptes membres d'un synthétiseur (`Synthesizer#sessions`). Le consommateur, sans doute une passerelle websocket, **n'est dans aucun des dépôts voisins** (`frontend-old`, `processors`, `plans`). Il route donc aujourd'hui les messages par jeton de session Ruby. Sans session Ruby, cette clé de routage doit changer : par exemple `sid` du JWT, ou l'id du compte.

## Ce qui n'existe pas côté Ruby et qu'identity apporte

Confirmation de l'email, hachage des jetons de session, refresh token séparé du jeton d'accès, JWT vérifiable par d'autres services, codes d'erreur RFC 9457.

## Écarts de modèle à trancher

| Sujet | API Ruby | identity |
|---|---|---|
| Identifiant de compte | ObjectId Mongo | UUIDv7 Postgres |
| Connexion | `username` + mot de passe (bcrypt) | `email` + mot de passe (argon2id) |
| Nom d'utilisateur | 5 caractères minimum, unique sensible à la casse | 3 à 32, unique insensible à la casse |
| Mot de passe | aucune règle | 15 à 128 caractères |
| Groupes / rôles | `groups` + `rights` en base Mongo, créés par les routes | `roles` + `permissions`, catalogue dans le code |
| Format des droits | `synthesizers::read` | `synthesizers:read` |
| Rôle par défaut | dynamique, rétroactif | figé à la création du compte |
| Admin | booléen `admin` qui contourne la propriété | permission `roles:manage`, pas de contournement |
| Transport du jeton | paramètre `auth_token` | en-tête `Authorization: Bearer` |

## Questions ouvertes pour le grilling

1. **Comptes existants** : la v1 d'identity a écarté leur reprise. Combien y a-t-il de comptes Mongo réels ? Faut-il les migrer (bcrypt vers argon2id à la connexion suivante, ou nouvelle inscription), ou repartir de zéro ?
2. **Lien entre compte identity et données Mongo** : faut-il une table de correspondance `sub` vers ObjectId, réécrire les références `account_id` des memberships et des synthétiseurs avec le `sub`, ou garder un document `accounts` Mongo minimal indexé par `sub` ?
3. **Routes `/accounts`, `/sessions`, `/groups`, `/rights` de l'API** : faut-il les supprimer au profit d'identity ? `/accounts/search`, qui sert à inviter un membre sur un synthétiseur, a-t-il un équivalent ?
4. **Catalogue** : faut-il déclarer les droits Ruby (`synthesizers:read`…) dans `permissions.catalog.ts`, en passant de `::` à `:` ?
5. **Contournement admin sur la propriété** : faut-il le conserver, sous quelle permission ?
6. **Clé de routage des notifications**, et qui maintient le consommateur introuvable ?
7. **Transport** : l'API accepte-t-elle les deux (`auth_token` et `Authorization`) pendant la transition, ou bascule-t-elle d'un coup ?
