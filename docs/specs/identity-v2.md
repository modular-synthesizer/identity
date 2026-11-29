# Spec : service `identity` (v2) — JWT et permissions

Cette spec complète [la v1](identity-v1.md). Tout ce qu'elle ne mentionne pas reste tel que la v1 le décrit.

## Problème

Avec la v1, une personne connectée reçoit un jeton de session opaque que seul `identity` sait vérifier. Deux besoins ne sont pas couverts :

- les futurs services qui exposeront les données ne peuvent pas savoir qui les appelle sans interroger `identity` à chaque requête ;
- il n'existe aucune notion de droits : tous les comptes peuvent tout faire, et le front ne peut pas savoir quels écrans montrer à qui.

## Solution

`identity` émet, en plus de la session, un **JWT d'accès** de courte durée, signé avec une clé asymétrique. Ce jeton porte la liste des **permissions** du compte. N'importe quel service le vérifie localement, grâce aux clés publiques qu'`identity` publie, sans l'appeler.

Les permissions sont attribuées par des **rôles** (RBAC), administrables à chaud via une API d'administration servie par `identity`. Le même vocabulaire de permissions protège les routes des services et décide des écrans visibles dans le front.

La session opaque de la v1 devient le **refresh token** : elle sert uniquement à obtenir un nouveau JWT et conserve ses règles d'expiration et de révocation.

## User stories

### Jetons

1. En tant qu'utilisateur qui se connecte ou termine son inscription, je veux recevoir un refresh token et un JWT d'accès, chacun avec sa date d'expiration, afin d'appeler les services sans me reconnecter.
2. En tant qu'utilisateur connecté, je veux obtenir un nouveau JWT avec mon refresh token, afin de rester connecté au-delà des 5 minutes de vie d'un JWT.
3. En tant qu'utilisateur connecté, je veux que chaque renouvellement prolonge ma session selon les règles de la v1 (7 jours glissants, 30 jours au maximum), afin de ne pas devoir me reconnecter tant que j'utilise l'application.
4. En tant qu'utilisateur, je veux que mon refresh token ne soit accepté que par la route de renouvellement, afin que le jeton à longue durée de vie circule le moins possible.
5. En tant qu'utilisateur qui se déconnecte, je veux que ma session soit supprimée, afin que plus aucun JWT ne puisse être obtenu avec elle. Le JWT en cours reste valable jusqu'à son expiration, soit 5 minutes au plus.
6. En tant qu'utilisateur, je veux que mon JWT ne contienne aucune donnée personnelle (ni email, ni nom d'utilisateur), afin qu'un jeton intercepté ou écrit dans un log ne révèle rien sur moi.

### Services consommateurs

7. En tant que développeur d'un service de données, je veux vérifier un JWT localement, avec les clés publiques publiées par `identity`, afin de ne pas dépendre de sa disponibilité à chaque requête.
8. En tant que développeur d'un service de données, je veux que le JWT porte la liste complète des permissions du compte, afin de ne vérifier qu'une présence de chaîne, sans connaître les rôles.
9. En tant qu'opérateur, je veux pouvoir changer de clé de signature sans interrompre le service, afin de réagir à une fuite de clé ou de faire une rotation périodique.
10. En tant qu'opérateur, je veux qu'un JWT émis par une preview ou en local ne soit jamais accepté par un service de production, afin qu'un environnement de test ne puisse pas ouvrir d'accès en production.

### Front

11. En tant que développeur front, je veux connaître les permissions de l'utilisateur, afin de n'afficher que les écrans dont les appels seront autorisés.
12. En tant que développeur front, je veux que `GET /accounts/me` renvoie les rôles et les permissions du compte, afin de ne pas devoir décoder le JWT pour un écran « mon compte ».
13. En tant que développeur front, je veux une erreur distincte pour « pas connecté » (`401`) et « pas le droit » (`403`), afin de proposer soit une reconnexion, soit un message d'accès refusé.

### Administration des rôles

14. En tant qu'administrateur, je veux consulter la liste des permissions existantes, avec leur description, afin de composer des rôles.
15. En tant qu'administrateur, je veux créer, renommer, décrire et supprimer des rôles, afin d'adapter les droits sans redéploiement.
16. En tant qu'administrateur, je veux ajouter ou retirer une permission à un rôle, et que le changement s'applique à ses membres en 5 minutes au plus.
17. En tant qu'administrateur, je veux attribuer ou retirer un rôle à un compte.
18. En tant qu'administrateur, je veux marquer un ou plusieurs rôles « par défaut », afin qu'ils soient attribués automatiquement aux comptes créés ensuite. Le marquage ne change rien aux comptes existants.
19. En tant qu'administrateur, je veux lister et rechercher les comptes (par email ou nom d'utilisateur) et voir leurs rôles, afin de gérer leurs droits.
20. En tant qu'administrateur, je veux révoquer toutes les sessions d'un compte, afin de lui couper l'accès en urgence, en 5 minutes au plus.
21. En tant qu'administrateur, je veux qu'aucune opération ne puisse laisser le système sans détenteur de `roles:manage`, afin que plus personne ne se retrouve incapable d'administrer les droits.

### Exploitation

22. En tant qu'opérateur, je veux désigner le premier administrateur avec un script, qui promeut un compte existant et ne fait rien si un administrateur existe déjà, afin de démarrer sans accès direct à la base ni mot de passe en ligne de commande.
23. En tant que développeur d'un service, je veux déclarer une nouvelle permission par une PR sur le catalogue d'`identity`, afin qu'elle soit relue et synchronisée en base au déploiement.
24. En tant qu'opérateur, je veux que le retrait d'une permission du catalogue la retire aussi de tous les rôles, et que le déploiement échoue s'il laissait le système sans détenteur de `roles:manage`.

## Décisions d'implémentation

### Périmètre et responsabilités
- `identity` reste l'**unique propriétaire** des comptes et des sessions. Il devient aussi propriétaire des rôles, des permissions et de leur attribution.
- Les rôles et les permissions vivent dans une feature distincte, `src/features/authorization/` (core + shell), séparée de `accounts/` et `sessions/`. On pourra ainsi l'extraire en service autonome si le modèle évolue un jour vers des permissions par ressource.
- On ne crée pas de service `permissions` séparé : le renouvellement du JWT en dépendrait à chaque appel, et les règles qui exigent une transaction commune entre comptes et rôles (rôles par défaut à la complétion, règle du dernier administrateur) deviendraient distribuées.

### JWT d'accès
- **Signature** : EdDSA (Ed25519). L'en-tête porte `alg: "EdDSA"`, `typ: "at+jwt"` (RFC 9068) et le `kid` de la clé.
- **Durée de vie** : 5 minutes. C'est aussi le délai maximal de prise d'effet d'un retrait de droits.
- **Claims** :

  | Claim | Valeur |
  |---|---|
  | `iss` | URL publique de l'environnement (`JWT_ISSUER`) |
  | `sub` | UUID du compte |
  | `username` | nom d'utilisateur, tel qu'il est à l'émission (ajouté après la v2, voir plus bas) |
  | `aud` | audience unique de l'écosystème (`JWT_AUDIENCE`) |
  | `iat`, `exp` | émission et expiration, lues sur l'horloge injectée |
  | `jti` | UUIDv7 propre au jeton |
  | `sid` | UUID de la session qui l'a émis |
  | `permissions` | liste triée et dédoublonnée des permissions issues de tous les rôles du compte |

- **Pas d'email** dans le jeton. Le nom d'utilisateur y figure depuis la migration de l'API Ruby (voir les notes d'implémentation).
- Le JWT n'est **pas stocké** en base. Il n'existe pas de liste de révocation.

### Refresh token
- C'est la **session opaque de la v1**, sans changement de stockage : jeton aléatoire stocké haché, expiration glissante de 7 jours, plafond de 30 jours, plusieurs sessions par compte.
- **Pas de rotation** à chaque renouvellement (risque accepté, voir les notes). La rotation pourra être ajoutée plus tard sans rupture.
- Le refresh token n'est accepté **que** par `POST /sessions/current/token`. Toute autre route le refuse avec `401 session/unauthenticated`.

### Clés de signature
- La clé privée Ed25519 est fournie au format JWK (avec son `kid`) dans `JWT_SIGNING_KEY`.
- `JWT_PREVIOUS_PUBLIC_KEY`, facultative, contient l'ancienne clé publique au format JWK pendant une rotation.
- `GET /.well-known/jwks.json` publie la clé publique courante et, si elle est définie, l'ancienne. La réponse est cachable (`Cache-Control: public, max-age=300`).
- **Rotation manuelle**, décrite dans un runbook : on publie la nouvelle clé, l'ancienne clé publique reste dans le JWKS au moins le temps de vie d'un JWT plus la durée de cache du JWKS, puis on la retire.
- **Une clé par environnement** : la clé de production n'existe que dans l'environnement Production de Vercel, les previews partagent une autre clé, le local et les tests génèrent la leur au démarrage. `JWT_ISSUER` vaut l'URL de l'environnement, et les services vérifient l'`iss` attendu en plus de la signature.
- Pas de KMS.

### Permissions et rôles
- **Modèle** : RBAC. Un compte a zéro, un ou plusieurs rôles. Un rôle donne un ensemble de permissions. Les permissions sont **globales**, sans périmètre de ressource. Le format des claims doit permettre d'ajouter un périmètre plus tard sans rupture.
- **Nom d'une permission** : `<ressource>:<action>`, en minuscules et en kebab-case, validé par `^[a-z][a-z0-9-]*:[a-z][a-z0-9-]*$` (par exemple `trips:read`, `stop-areas:write`). La ressource n'est préfixée par le nom du service qu'en cas d'ambiguïté. **Pas de joker**.
- **Un seul vocabulaire** pour les routes et les écrans : un écran est visible si l'utilisateur détient les permissions exigées par les données qu'il affiche.
- **Catalogue** : les permissions sont déclarées dans un fichier du dépôt `identity` (`src/features/authorization/core/data/`), avec une description pour chacune. Elles ne sont **pas** créables par l'API. Chaque nouvelle permission d'un service passe par une PR sur `identity`.
- **Synchronisation** : un script s'exécute pendant le build, après les migrations, sur la base de chaque environnement. Il ajoute les permissions nouvelles, met à jour les descriptions et supprime celles qui ont disparu du catalogue, en cascade sur leurs liens avec les rôles. Le script **échoue**, et le build avec lui, si la suppression laissait zéro compte détenteur de `roles:manage`.
- **Rôles** : administrables à chaud. Un rôle a un nom unique (mêmes règles de format qu'une ressource de permission : `^[a-z][a-z0-9-]{1,31}$`), un libellé, une description facultative et un marqueur `isDefault`.
- **Rôles par défaut** : plusieurs rôles peuvent être marqués. Ils sont attribués dans la transaction de complétion de l'inscription. Le marquage n'est pas rétroactif : le poser ou le retirer ne change pas les comptes existants.
- **Pas de rôle magique** : aucun rôle ne reçoit automatiquement les permissions ajoutées plus tard au catalogue. Un détenteur de `roles:manage` les ajoute à la main.
- **Permissions propres à `identity`** :
  - `roles:read` : lire les permissions et les rôles ;
  - `roles:manage` : créer, modifier et supprimer des rôles, gérer leurs permissions, attribuer les rôles aux comptes ;
  - `accounts:read` : lister et consulter les comptes ;
  - `sessions:revoke` : révoquer les sessions d'un compte.
- **Règle du dernier administrateur** : toute opération qui laisserait zéro compte détenteur de `roles:manage` est refusée avec `409 role/last-admin`. Sont concernés : le retrait d'un rôle à un compte, le retrait d'une permission à un rôle et la suppression d'un rôle. Cette vérification s'effectue dans la même transaction que l'écriture.
- **Comptes sans rôle** : les routes `/accounts/me` et la déconnexion exigent seulement un JWT valide, sans permission.

### Premier administrateur
- Un script CLI (`pnpm admin:bootstrap --email <email>`) :
  - ne fait rien et le signale si un compte détient déjà `roles:manage` ;
  - échoue si aucun compte n'a cet email ;
  - sinon, crée le rôle `admin` s'il n'existe pas, avec toutes les permissions du catalogue, et l'attribue au compte.
- Il ne crée pas de compte et ne prend aucun mot de passe. Ce n'est pas une migration.

### Contrat d'API

Pas de préfixe de version. La rupture avec la v1 est acceptée, car aucun client n'utilise encore le service en production.

**Authentification** : `JWT` désigne un JWT d'accès valide en `Authorization: Bearer`. `refresh` désigne le refresh token en `Authorization: Bearer`.

**Routes modifiées**

| Méthode et route | Authentification | Entrée | Sortie |
|---|---|---|---|
| `POST /registrations/completion` | Bearer, jeton de complétion | inchangée | `201 { refreshToken, refreshExpiresAt, accessToken, accessExpiresAt, account }` |
| `POST /sessions` | aucune | `{ email, password }` | `201 { refreshToken, refreshExpiresAt, accessToken, accessExpiresAt }` |
| `DELETE /sessions/current` | JWT (session lue dans `sid`) | — | `204` |
| `GET /accounts/me` | JWT | — | `200 { id, email, username, createdAt, …champs de profil, roles: [{ id, name, label }], permissions: string[] }` |
| `PATCH /accounts/me` | JWT | inchangée | `200` avec le compte mis à jour, au même format que `GET` |

**Routes ajoutées**

| Méthode et route | Authentification | Entrée | Sortie |
|---|---|---|---|
| `POST /sessions/current/token` | refresh | — | `200 { accessToken, accessExpiresAt }` |
| `GET /.well-known/jwks.json` | aucune | — | `200 { keys: [...] }` |
| `GET /permissions` | JWT + `roles:read` | — | `200 [{ id, name, description }]` |
| `GET /roles` | JWT + `roles:read` | — | `200 [{ id, name, label, description, isDefault, permissions }]` |
| `GET /roles/:id` | JWT + `roles:read` | — | `200` un rôle |
| `POST /roles` | JWT + `roles:manage` | `{ name, label, description?, isDefault? }` | `201` le rôle |
| `PATCH /roles/:id` | JWT + `roles:manage` | `{ name?, label?, description?, isDefault? }` | `200` le rôle |
| `DELETE /roles/:id` | JWT + `roles:manage` | — | `204` (retire le rôle à tous ses comptes) |
| `PUT /roles/:id/permissions/:permission` | JWT + `roles:manage` | — | `204`, idempotent |
| `DELETE /roles/:id/permissions/:permission` | JWT + `roles:manage` | — | `204`, idempotent |
| `GET /accounts` | JWT + `accounts:read` | `?q=` (préfixe d'email ou de nom d'utilisateur), `?cursor=`, `?limit=` | `200 { items: [{ id, email, username, createdAt, roles }], nextCursor }` |
| `GET /accounts/:id` | JWT + `accounts:read` | — | `200` le compte avec ses rôles et ses permissions |
| `PUT /accounts/:id/roles/:roleId` | JWT + `roles:manage` | — | `204`, idempotent |
| `DELETE /accounts/:id/roles/:roleId` | JWT + `roles:manage` | — | `204`, idempotent |
| `DELETE /accounts/:id/sessions` | JWT + `sessions:revoke` | — | `204` |

**Nouveaux codes d'erreur** (RFC 9457) :
- `authorization/forbidden` (`403`) : le JWT est valide mais ne porte pas la permission exigée ;
- `role/last-admin` (`409`) ;
- `role/not-found`, `permission/not-found`, `account/not-found` (`404`) ;
- `role/name-taken` (`409`), `role/invalid-name` (`400`).

Un JWT absent, mal formé, mal signé, expiré, d'un autre émetteur ou d'une autre audience donne `401 session/unauthenticated`, comme la v1.

### Vérification par les services consommateurs
- Le contrat de vérification fait partie de cette spec : récupérer le JWKS à `<iss>/.well-known/jwks.json` et le mettre en cache, puis vérifier l'algorithme (`EdDSA` uniquement), la signature, `typ`, `iss`, `aud` et `exp`. Un `kid` inconnu déclenche un seul rechargement du JWKS.
- `identity` code pour ses propres routes un guard et un décorateur `@RequirePermissions('roles:manage')`, isolés pour pouvoir être extraits. Le paquet partagé viendra avec le premier service consommateur.

### Schéma de données
Toujours en formes normales, avec des clés primaires en UUIDv7 et des suppressions physiques.

- **Permission** : identifiant, nom (unique), description.
- **Rôle** : identifiant, nom (unique), libellé, description (nullable), marqueur `is_default`, dates de création et de mise à jour.
- **Rôle–permission** : rôle et permission (clé primaire composée), en cascade sur les deux.
- **Compte–rôle** : compte et rôle (clé primaire composée), date d'attribution, en cascade sur les deux.
- Les tables de sessions et de comptes ne changent pas.

### Configuration
Variables ajoutées, à déclarer dans `.env.example` :
- `JWT_SIGNING_KEY` ;
- `JWT_PREVIOUS_PUBLIC_KEY` (facultative) ;
- `JWT_ISSUER` ;
- `JWT_AUDIENCE`.

En local et dans les tests, `JWT_SIGNING_KEY` peut être absente : une clé est alors générée au démarrage. En production, son absence empêche le démarrage.

### Observabilité
Les JWT et les refresh tokens ne sont jamais écrits dans les logs, au même titre que les autres jetons de la v1.

## Décisions de test

Les principes de la v1 s'appliquent : on vérifie des comportements observables, le cœur est testé sans mock, l'API par des tests HTTP sur l'application complète (PGlite, horloge contrôlable).

- **Cœur fonctionnel** :
  - calcul des claims à partir du compte, de la session, des rôles et de `now` ;
  - union et tri des permissions de plusieurs rôles ;
  - validation des noms de permission et de rôle ;
  - règle du dernier administrateur sur chaque type d'opération ;
  - attribution des rôles par défaut à la complétion ;
  - plan de synchronisation du catalogue (ajouts, mises à jour, suppressions, refus si la règle du dernier administrateur serait violée).
- **API HTTP** :
  - parcours complet : inscription, réception des deux jetons, appel de `/accounts/me` avec le JWT, renouvellement, déconnexion, puis refus du renouvellement ;
  - le JWT émis se vérifie avec le JWKS publié, et ses claims correspondent au contrat ;
  - le refresh token est refusé partout sauf sur la route de renouvellement, et le JWT est refusé sur la route de renouvellement ;
  - un JWT expiré (horloge avancée), mal signé, d'un autre `iss` ou d'une autre `aud` donne `401` ;
  - une permission manquante donne `403 authorization/forbidden` ;
  - un retrait de permission à un rôle apparaît dans le JWT suivant ;
  - la révocation des sessions d'un compte fait échouer son prochain renouvellement ;
  - `role/last-admin` sur chaque route concernée ;
  - le script de premier administrateur : promotion, idempotence, email inconnu.

## Hors périmètre

- Rotation du refresh token et détection de sa réutilisation.
- Refresh token en cookie `HttpOnly`. À reconsidérer quand le front et `identity` partageront un domaine.
- Permissions par ressource ou par périmètre (réseau, organisation…).
- Liste de révocation des JWT, et introspection par les services.
- Audience par service et échange de jetons.
- Déclaration des permissions par chaque service à son déploiement. Le catalogue reste centralisé dans `identity`.
- Paquet partagé de vérification pour les services consommateurs.
- Rôle super-utilisateur qui reçoit automatiquement toutes les permissions.
- Rotation automatique des clés et KMS.
- Journal d'audit des changements de droits.
- Les points « hors périmètre » de la v1 qui ne sont pas traités ici le restent (mot de passe oublié, suppression de compte, limitation de débit…).

## Notes d'implémentation

Choix faits pendant l'implémentation, en complément des décisions ci-dessus :

- **Bibliothèque JWT** : `jose`. `@nestjs/authentication` est un framework complet (sessions, connexion, refresh tokens, guard global) qui remplacerait la v1, et sa documentation ne mentionne pas EdDSA. `@nestjs/authorization` raisonne en *policies* sur un utilisateur chargé en base, pas sur une liste de permissions dans un claim.
- **`JWT_SIGNING_KEY`** est obligatoire sur tout déploiement Vercel, Preview compris : une clé générée au démarrage différerait d'une instance de fonction à l'autre.
- **`JWT_ISSUER`** est obligatoire en production. Ailleurs, il vaut par défaut `https://$VERCEL_URL` sur Vercel, et `http://localhost:$PORT` en local.
- **Script du premier administrateur** : si un rôle `admin` existe déjà, il est réutilisé et complété de toutes les permissions du catalogue.
- **Règle du dernier administrateur** : elle ne s'applique que s'il existe au moins un administrateur. Tant que personne ne détient `roles:manage`, rien n'est bloqué.
- **Concurrence** : chaque modification des rôles et la synchronisation du catalogue prennent un verrou consultatif Postgres (`pg_advisory_xact_lock`) dans leur transaction, pour que deux retraits simultanés ne laissent pas le système sans administrateur.
- **Ordre des routes** : `GET /accounts/me` est déclaré avant `GET /accounts/:id`, et `:id` est validé comme UUID.
- **`username` dans le JWT** (décidé lors du grilling de la migration de l'API Ruby, le 2026-11-29) : l'API doit afficher et chercher les membres par nom d'utilisateur sans interroger identity. Ce nom est déjà montré aux autres membres de l'application ; l'email reste exclu. Un changement de nom atteint les services en 5 minutes au plus.
- **Rotation des clés** : voir [docs/runbooks/jwt-key-rotation.md](../runbooks/jwt-key-rotation.md).

## Notes complémentaires

- **À vérifier tôt** :
  1. ~~Les paquets `@nestjs/authentication` et `@nestjs/authorization` couvrent-ils la vérification d'un JWT EdDSA et le contrôle des permissions ? Sinon, on utilise `jose` derrière un guard maison.~~ Non : voir les notes d'implémentation.
  2. Le JWKS reste-t-il servi à la racine (`/.well-known/jwks.json`) dans le déploiement Vercel ?
- **Risques acceptés** :
  - **Délai de prise d'effet** : un retrait de droits ou une révocation de session met jusqu'à 5 minutes à s'appliquer.
  - **Refresh token stable et stocké côté navigateur** : il est exposé en cas de XSS sur le front, et un vol n'est pas détecté par une rotation.
  - **Une seule audience** : un JWT volé est accepté par tous les services, dans la limite de ses permissions.
- **Préalables hors code, à la charge du mainteneur** :
  - générer les clés Ed25519 de production et de preview, et les déclarer dans Vercel avec `JWT_ISSUER` et `JWT_AUDIENCE` ;
  - lancer `pnpm admin:bootstrap` sur la production après le déploiement.
- **Livraison** : après relecture, la spec sera découpée en lots livrables indépendamment, par exemple :
  1. JWT, JWKS et route de renouvellement ;
  2. modèle des rôles et des permissions, catalogue et synchronisation ;
  3. guard et décorateur de permissions ;
  4. API d'administration ;
  5. script du premier administrateur et règle du dernier administrateur.
