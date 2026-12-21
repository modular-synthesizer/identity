# Cartographie du front (`../frontend-old`) avant sa bascule sur identity

Relevé fait le 2026-11-29 sur `../frontend-old` (commit `b2cdd70`), en lecture seule. Il sert de base au grilling sur la bascule de l'authentification du front vers identity. Il complète [la cartographie de l'API Ruby](api-ruby-cartographie.md).

## Pile technique

- **Nuxt 4** en mode SPA (`ssr: false`), Vue 3.5, Vuetify 3, vue-i18n, axios. Tests en Vitest.
- Une **migration FCIS est en cours** ([`docs/PRIORITIES.md`](../../../frontend-old/docs/PRIORITIES.md)). Les features `sessions` (connexion) et `accounts` (inscription) sont déjà migrées : processus purs dans `core/`, appels HTTP et effets dans `shell/`, et des adaptateurs `shell/legacy/` qui alimentent encore l'ancien `useSession()`.
- Toutes les requêtes passent par un **proxy Nitro** : [`server/routes/proxy/[...].ts`](../../../frontend-old/server/routes/proxy/[...].ts). Il relaie `/proxy/*` vers `API_URL`, avec la méthode, la query et le corps. **Il ne relaie aucun en-tête de la requête** : un `Authorization: Bearer` envoyé par le navigateur serait donc perdu. Il désactive aussi la vérification TLS (`rejectUnauthorized: false`).
- Comme le navigateur ne parle qu'au front (même origine), l'API n'a aujourd'hui aucun besoin de CORS.
- L'hébergement du front n'est décrit nulle part dans le dépôt : ni `vercel.json`, ni `Procfile`. **À confirmer.**

## Authentification actuelle

### Stockage : `useSession()`

[`composables/useSession.ts`](../../../frontend-old/composables/useSession.ts) conserve dans `localStorage` (clé `session`) la réponse de `POST /sessions` de l'API Ruby : `token`, `admin`, `rights[]` et `account { id, username, email }`. Il expose :

- `token`, `admin`, `username`, `accountId` ;
- `authenticated`, qui vaut `token !== ""` ;
- `can(right)`, qui cherche le libellé dans `rights` ;
- `store`, `clear`, et `reset` (qui vide puis renvoie vers `/`).

### Transport du jeton

Deux couches HTTP coexistent et ajoutent toutes deux `auth_token` et `tab_id` **dans les paramètres** :

- l'ancienne : [`composables/api.ts`](../../../frontend-old/composables/api.ts) (`api_get`, `api_post`…) et `lib/repositories`. Quelques appelants passent encore `useSession().token` en argument ;
- la nouvelle : [`features/shared/http`](../../../frontend-old/features/shared/http/), avec `axios.http.ts` (`Tokens = { auth_token, tab_id }`) et `nuxt.http.ts`, qui branche `useSession()`.

Dans les deux cas, une erreur portant `key === "auth_token"` réinitialise la session (`withAuthenticationGuard`, `make_request`). Les nouvelles erreurs de l'API pour un appelant identity portent `key: "authorization"` (`invalid` en 401, `forbidden` en 403) : **elles ne déclenchent donc plus rien**.

### Parcours

| Parcours | Code | Appel actuel |
|---|---|---|
| Connexion | `pages/login.vue`, `features/sessions` (`validateCredentials`, `receiveLogin`, `createSession.http`) | `POST /proxy/sessions` avec **`username`** et mot de passe |
| Inscription | `pages/register.vue`, `features/accounts` (`validateRegistration`, `receiveRegistration`, `createAccount.http`) | `POST /proxy/accounts`, sans confirmation de l'email |
| Rafraîchissement | `app.vue`, qui appelle `refreshAdapter()` au démarrage | `GET /proxy/sessions/:token`. `receiveRefresh` stocke la réponse si le jeton n'a pas changé entre-temps (le défaut n°2 de `PRIORITIES.md` est donc déjà corrigé) |
| Déconnexion | `WhenLogged.vue` (`logoutAdapter`) | `DELETE /proxy/sessions/:token`. Sur mobile, le menu appelle `reset` et la session reste active côté serveur |
| Garde de route | `middleware/auth.global.ts` (`guardRoute`) | Aucun appel : seulement la présence du jeton |

### Utilisations des droits et de l'identité

- `WhenLogged.vue` affiche le menu admin si `can('resources::admin')` (bureau) ou si `admin` est vrai (mobile). **`resources::admin` n'existe pas dans l'API** : le menu bureau ne s'affiche donc jamais. Le lien « Groupes » dépend de `can('groups::read')`.
- `components/synthesizer/card/Index.vue` et `pages/synthesizers/index.vue` comparent les memberships par **`username`** (`isReadMember`, `isCreatorMember`).
- Les pages `/admin` et `/groups` gèrent les groupes et droits Mongo, qui disparaîtront au nettoyage A4 de l'API.
- La recherche de membres passe par `AccountsRepository`, sur `GET /accounts/search` de l'API. Ce droit correspond à `members:search` dans identity.

## Ce qu'identity attend du front

- **Inscription en trois temps** : `POST /registrations` (email), `POST /registrations/confirmation` (code reçu par mail, qui renvoie un jeton de complétion), puis `POST /registrations/completion` (`username` et mot de passe de 15 à 128 caractères, avec le jeton en `Bearer`).
- **Connexion par email** : `POST /sessions` renvoie `accessToken` (JWT de 5 minutes), `refreshToken` (session opaque de 7 jours glissants, 30 jours au plus) et leurs échéances.
- **Renouvellement** : `POST /sessions/current/token`, avec le refresh token en `Bearer`.
- **Déconnexion** : `DELETE /sessions/current`.
- **Profil** : `GET` et `PATCH /accounts/me`.
- **Administration des rôles** : `/roles`, `/permissions`, `/accounts/{id}/roles/{roleId}`. Elle remplace les écrans `/groups` et `/admin` pour la partie droits.
- **Les droits sont dans le claim `permissions` du JWT**, au format `ressource:action`. Le front peut les lire en décodant le JWT sans le vérifier (c'est l'API qui vérifie), ou via `GET /accounts/me`.
- **Erreurs RFC 9457** (`application/problem+json`) avec un champ `code`, et non plus `{ key, message }`.
- **CORS** : le navigateur appelle identity directement, sur un autre domaine, si l'on ne passe pas par le proxy. Il faut alors que l'origine du front figure dans `CORS_ORIGINS`. **Rappel : la variable de production a peut-être été nommée `CORS_ORIGIN`.**

## Écarts à combler

| Sujet | Front actuel | Avec identity |
|---|---|---|
| Identifiant de connexion | `username` | `email` |
| Inscription | un formulaire, compte créé tout de suite | trois étapes avec un code par mail |
| Règle du mot de passe | celle de `validateRegistration` | 15 à 128 caractères |
| Jeton stocké | `token` Ruby, durée de vie longue | JWT de 5 minutes et refresh token |
| Transport vers l'API | paramètre `auth_token` | en-tête `Authorization: Bearer`, **que le proxy perd aujourd'hui** |
| Expiration | la clé `auth_token` d'une erreur | 401 `authorization/invalid` de l'API, ou 401 d'identity : il faut renouveler et rejouer une fois, puis déconnecter |
| Droits | `rights[].label` au format `x::y`, et le booléen `admin` | claim `permissions` au format `x:y` |
| `accountId` | ObjectId Mongo | `sub` (UUIDv7). L'id Mongo de la projection n'est plus connu du front ; aujourd'hui `accountId` n'a aucun lecteur hors de `useSession` |
| Format des erreurs | `{ key, message }` | RFC 9457 pour identity, `{ key, message }` pour l'API |

## Questions ouvertes pour le grilling

1. **Hébergement et appel d'identity** : où le front est-il déployé ? Faut-il appeler identity directement depuis le navigateur (CORS), ou ajouter un second proxy `/identity/*` ?
2. **Le proxy de l'API** : doit-il relayer l'en-tête `Authorization` ? Faut-il en profiter pour réactiver la vérification TLS ?
3. **Stockage des jetons** : faut-il garder `localStorage` pour les deux, ou le refresh token en cookie `HttpOnly` posé par le proxy Nitro ? Le second est plus sûr face au XSS, mais demande du code serveur dans le front.
4. **Renouvellement** : faut-il renouveler par anticipation (minuterie avant `accessExpiresAt`), à la demande (sur 401 puis rejouer une fois), ou les deux ? Comment sérialiser les renouvellements entre onglets ?
5. **Bascule** : faut-il tout basculer d'un coup (les comptes rattachés gardent leurs données), ou garder l'ancienne connexion pendant une transition ? Que deviennent les anciens comptes de testeurs non inscrits sur identity : on leur demande de s'inscrire avec le même email, puis on relance le script de rattachement ?
6. **Périmètre** : faut-il traiter dans ce lot les écrans d'administration des rôles, ou seulement masquer `/groups` et `/admin` et administrer par l'API en attendant ? Faut-il ajouter le profil (changement de nom d'utilisateur) ?
7. **Façade `useSession()`** : faut-il la garder comme façade le temps de migrer ses 14 appelants (recommandation de `PRIORITIES.md`), en y branchant un nouveau stockage identity ?
8. **`tab_id`** : il servait aux notifications temps réel, mises de côté. Faut-il continuer à l'envoyer ?
