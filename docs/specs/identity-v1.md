# Spec : service `identity` (v1)

## Problème

Une personne qui découvre l'application Synple n'a aujourd'hui aucun moyen, dans le nouveau socle, de se créer un compte de façon fiable :

- rien ne garantit que l'email saisi lui appartient vraiment ;
- une fois inscrite, elle ne peut ni se connecter, ni se déconnecter, ni modifier son profil auprès d'un service unique qui fasse autorité sur son identité.

Les implémentations existantes (dans le monorepo `api` et dans les librairies `@synple.dev/metal` et `@synple.dev/rock`) ont plusieurs défauts :

- le code de confirmation n'est pas généré de façon sûre et n'expire pas ;
- la responsabilité des comptes est floue entre plusieurs applications ;
- on ne peut pas les déployer à faible coût.

## Solution

Un service autonome, `identity`, qui est l'unique propriétaire des comptes utilisateurs et de leur authentification. Il couvre quatre parcours :

1. **L'inscription en trois étapes.**
   - L'utilisateur donne son email et reçoit un code de confirmation par mail.
   - Il saisit ce code, ce qui prouve que l'email lui appartient.
   - Il complète son profil : nom d'utilisateur et mot de passe. Son compte est alors créé, et il est directement connecté.
2. **La connexion** par email et mot de passe.
3. **La déconnexion.**
4. **La consultation et l'édition de son profil.**

Le service est déployé sur Vercel avec une base Postgres serverless (Neon). Il expose un contrat OpenAPI complet, dont le front génère ses types.

## User stories

### Pré-inscription

1. En tant que visiteur, je veux saisir mon email pour démarrer mon inscription, afin de créer un compte sans fournir tout de suite d'autres informations.
2. En tant que visiteur, je veux recevoir par mail un code de confirmation, afin de prouver que cette adresse m'appartient.
3. En tant que visiteur, je veux que le code soit court et lisible (8 caractères affichés sous la forme `XXXX-XXXX`, sans caractères ambigus comme `0`/`O` ou `1`/`I`), afin de le recopier sans erreur.
4. En tant que visiteur, je veux que la saisie du code ignore la casse et le tiret, afin de ne pas être bloqué par un détail de frappe.
5. En tant que visiteur, je veux pouvoir redemander un code en ressaisissant mon email, afin de m'en sortir si je n'ai pas reçu le premier mail ou s'il a expiré.
6. En tant que visiteur qui redemande un code, je veux que l'ancien code ne fonctionne plus, afin qu'un seul code soit valable à la fois.
7. En tant que visiteur qui redemande un code trop vite (moins de 60 s après le précédent envoi), je veux que la demande soit acceptée sans renvoyer de mail, afin de ne pas inonder ma boîte.
8. En tant que visiteur qui a déjà un compte, je veux recevoir un mail me disant que j'ai déjà un compte et m'invitant à me connecter, afin de ne pas créer de doublon par erreur.
9. En tant que titulaire d'un compte, je veux que la pré-inscription réponde exactement de la même façon que mon email soit connu ou non, afin qu'un tiers ne puisse pas découvrir que je suis inscrit.
10. En tant que visiteur, je veux être prévenu clairement si le mail n'a pas pu partir, afin de réessayer plutôt que d'attendre un mail qui n'arrivera jamais.
11. En tant que visiteur, je veux que mon email soit traité sans tenir compte des majuscules ni des espaces autour, afin que `Moi@Exemple.fr ` et `moi@exemple.fr` désignent la même adresse.

### Confirmation

12. En tant que visiteur, je veux saisir mon email et le code reçu pour confirmer mon adresse, afin de passer à l'étape suivante.
13. En tant que visiteur, je veux que le code expire au bout de 15 minutes, afin qu'un code oublié dans une boîte mail ne reste pas exploitable.
14. En tant que visiteur, je veux un message distinct quand mon code est expiré ou quand il est faux, afin de savoir s'il faut en redemander un.
15. En tant que visiteur, je veux disposer de 10 essais par code, afin de pouvoir corriger mes fautes de frappe sans qu'un attaquant puisse deviner le code par force brute.
16. En tant que visiteur qui a épuisé ses 10 essais, je veux que ce code soit invalidé et qu'on m'indique d'en redemander un, afin de savoir comment continuer.
17. En tant que visiteur qui a confirmé son email, je veux recevoir un jeton de complétion, afin de finaliser mon inscription sans avoir à le prouver de nouveau.
18. En tant que visiteur, je veux que ce jeton de complétion soit à usage unique et valable une heure, afin qu'il ne puisse pas être réutilisé par quelqu'un d'autre.
19. En tant que visiteur qui a confirmé mais n'a pas complété, je veux pouvoir recommencer l'inscription depuis le début, afin de ne pas rester bloqué. Mon ancien jeton de complétion est alors invalidé.

### Complétion

20. En tant que visiteur confirmé, je veux choisir un nom d'utilisateur et un mot de passe, afin de créer mon compte.
21. En tant que visiteur confirmé, je veux que mon nom d'utilisateur soit affiché tel que je l'ai saisi, mais qu'il soit refusé si une variante qui ne diffère que par la casse est déjà prise, afin d'éviter les usurpations du type `Vincent` / `vincent`.
22. En tant que visiteur confirmé, je veux savoir précisément si mon nom d'utilisateur est invalide (de 3 à 32 caractères parmi lettres, chiffres, `_` et `-`) ou déjà pris, afin de le corriger.
23. En tant que visiteur confirmé, je veux pouvoir choisir n'importe quel mot de passe d'au moins 15 caractères, sans règle de composition imposée, afin de pouvoir utiliser une phrase de passe facile à retenir.
24. En tant que visiteur confirmé, je veux que mon mot de passe soit refusé au-delà de 128 caractères, avec un message clair.
25. En tant que visiteur confirmé, je veux être connecté automatiquement dès que mon compte est créé, afin de ne pas devoir me reconnecter juste après m'être inscrit.
26. En tant que visiteur confirmé, je veux recevoir mon compte et ma session dans la réponse de complétion, afin que l'application affiche directement mon espace.
27. En tant que visiteur confirmé, je veux qu'une complétion échouée (par exemple un nom d'utilisateur déjà pris) ne consomme pas mon jeton, afin de pouvoir réessayer avec un autre nom.
28. En tant que visiteur, je veux que la création du compte et la clôture de ma pré-inscription soient atomiques, afin de ne jamais me retrouver avec une inscription à moitié faite.

### Connexion et déconnexion

29. En tant qu'utilisateur inscrit, je veux me connecter avec mon email et mon mot de passe, afin d'accéder à l'application.
30. En tant qu'utilisateur inscrit, je veux recevoir un jeton de session et sa date d'expiration, afin que l'application sache combien de temps je reste connecté.
31. En tant que titulaire d'un compte, je veux qu'une connexion ratée réponde toujours « identifiants invalides », que l'email existe ou non et dans un temps comparable, afin qu'un tiers ne puisse pas découvrir que je suis inscrit.
32. En tant qu'utilisateur connecté, je veux que ma session reste valide tant que je l'utilise au moins une fois tous les 7 jours, afin de ne pas devoir me reconnecter sans cesse.
33. En tant qu'utilisateur connecté, je veux que ma session expire dans tous les cas 30 jours après sa création, afin qu'un jeton volé ne reste pas exploitable indéfiniment.
34. En tant qu'utilisateur connecté, je veux me déconnecter et que mon jeton soit révoqué immédiatement, afin que personne ne puisse le réutiliser.
35. En tant qu'utilisateur, je veux pouvoir être connecté sur plusieurs appareils à la fois, chacun avec sa propre session, afin qu'une déconnexion sur l'un ne me déconnecte pas des autres.

### Profil

36. En tant qu'utilisateur connecté, je veux consulter mon profil (identifiant, email, nom d'utilisateur, date de création), afin de vérifier mes informations.
37. En tant qu'utilisateur connecté, je veux modifier mon nom d'utilisateur, avec les mêmes règles de format et d'unicité qu'à l'inscription.
38. En tant qu'utilisateur connecté, je veux qu'une requête de modification contenant un champ inconnu ou non modifiable (email, mot de passe) soit refusée explicitement, afin de ne pas croire à tort qu'elle a été prise en compte.
39. En tant qu'utilisateur sans session valide, je veux une erreur claire qui me dise de me reconnecter, afin de comprendre pourquoi l'accès au profil m'est refusé.

### Front et intégrateurs

40. En tant que développeur front, je veux un contrat OpenAPI complet et à jour, généré depuis les schémas de validation, afin de générer mes types et de supprimer le code de parsing côté front.
41. En tant que développeur front, je veux que chaque erreur porte un `code` stable et lisible par une machine (au format RFC 9457), afin d'afficher des messages traduits sans analyser de texte.
42. En tant que développeur front, je veux que les origines autorisées par CORS soient configurables, afin d'appeler le service depuis mon environnement local comme depuis la production.

### Exploitation

43. En tant qu'opérateur, je veux que les pré-inscriptions inactives depuis plus de 7 jours et les sessions expirées soient purgées chaque nuit, afin de ne pas conserver de données personnelles inutiles.
44. En tant qu'opérateur, je veux que la route de purge ne puisse être appelée que par le cron de Vercel, afin que personne d'autre ne puisse la déclencher.
45. En tant qu'opérateur, je veux que les logs ne contiennent jamais de code, de jeton ou de mot de passe en clair, et que les emails y soient masqués, afin qu'une fuite de logs ne compromette personne.
46. En tant qu'opérateur, je veux que chaque déploiement de preview utilise sa propre branche de base de données, afin qu'une preview ne migre ni n'altère jamais la base de production.
47. En tant qu'opérateur, je veux que les migrations de schéma s'appliquent automatiquement pendant le build, sur la base propre à chaque environnement.
48. En tant qu'opérateur, je veux pouvoir changer de fournisseur d'emails en modifiant seulement la configuration, afin de quitter le SMTP Gandi quand le volume l'exigera.
49. En tant que développeur, je veux lancer tout l'environnement local (Postgres et capture des mails) en une commande, et lire les mails envoyés dans une interface web, afin de tester les parcours sans vraie boîte mail.

### Évolutivité

50. En tant que product owner, je veux pouvoir ajouter un champ de profil (par exemple le niveau de maîtrise de l'application) avec seulement une migration et une modification de schéma, afin de faire évoluer le profil sans refonte.

## Décisions d'implémentation

### Périmètre et responsabilités
- `identity` est l'**unique propriétaire** des comptes, des sessions et des pré-inscriptions. Aucun autre service n'écrit dans ses tables.
- Le service est neuf et ne reprend ni le code ni les librairies de l'existant (`metal`, `rock`, `api`). Le but est aussi d'essayer d'autres façons de faire.
- Le nom du paquet est `identity`. Le dossier et le repo GitHub sont renommés par le mainteneur, hors de cette spec.

### Architecture
- **NestJS 12, ESM, Vitest.**
- **Functional core, imperative shell (FCIS).** Les règles métier sont des fonctions pures, qui prennent des données et une date et renvoient une décision ou un nouvel état :
  - un code est-il valide, expiré, épuisé ?
  - un renvoi est-il autorisé ?
  - une session est-elle encore valide, et quelle est sa nouvelle échéance ?
  - normalisation de l'email et du nom d'utilisateur ;
  - génération et formatage d'un code.

  Les services Nest constituent la « coquille » : ils lisent la base, appellent le cœur, écrivent en base et envoient les mails.
- **`NodeAdapter`** (`@nestjs/platform-node`) comme adaptateur HTTP. On vérifie dès le premier déploiement sur Vercel qu'il y fonctionne, sinon on revient à Express.
- **Validation** par des schémas Zod via `StandardSchemaValidationPipe`. Les champs inconnus sont rejetés.
- **Un schéma de profil unique** qui sert à la fois :
  - à valider la complétion et l'édition ;
  - à générer la doc OpenAPI ;
  - à typer l'écriture en base.
- **OpenAPI** via `@nestjs/swagger`, servi sur `/docs`. Il faut vérifier comment il s'intègre avec les schémas Zod en Nest 12 (support natif ou adaptateur).
- **Erreurs** au format RFC 9457 (`application/problem+json`), avec un `code` stable. Codes prévus, liste non exhaustive :
  - `registration/invalid-code`, `registration/code-expired`, `registration/code-exhausted` ;
  - `registration/invalid-completion-token` ;
  - `account/username-taken`, `account/invalid-username`, `account/invalid-password` ;
  - `session/invalid-credentials`, `session/unauthenticated` ;
  - `mailer/unavailable`.

### Contrat d'API

Pas de préfixe de version. Les changements doivent rester sans rupture (ajouts uniquement) tant qu'aucun versioning n'est introduit.

| Méthode et route | Authentification | Entrée | Sortie |
|---|---|---|---|
| `POST /registrations` | aucune | `{ email }` | `204` dans tous les cas, sauf si le mail n'a pas pu partir : `503 mailer/unavailable` |
| `POST /registrations/confirmation` | aucune | `{ email, code }` | `200 { completionToken, expiresAt }` |
| `POST /registrations/completion` | Bearer, jeton de complétion | `{ username, password, …champs de profil }` | `201 { token, expiresAt, account }` |
| `POST /sessions` | aucune | `{ email, password }` | `201 { token, expiresAt }` |
| `DELETE /sessions/current` | Bearer, session | — | `204` |
| `GET /accounts/me` | Bearer, session | — | `200 { id, email, username, createdAt, …champs de profil }` |
| `PATCH /accounts/me` | Bearer, session | `{ username?, …champs de profil? }` | `200` avec le compte mis à jour |
| `GET /internal/purge` | `Authorization: Bearer <CRON_SECRET>` | — | `204` |

### Règles métier
- **Normalisation de l'email** : espaces autour supprimés, mis en minuscules. Il est unique parmi les comptes et parmi les pré-inscriptions.
- **Pré-inscription**, avec une seule pré-inscription active par email :
  - **email inconnu** : on crée la pré-inscription, on génère un code et on envoie le mail « voici votre code » ;
  - **pré-inscription en cours** : on génère un nouveau code (l'ancien et tout jeton de complétion sont invalidés), on remet le compteur d'essais à zéro et on envoie le mail. Si le dernier envoi date de moins de 60 s, on répond `204` sans rien changer ni envoyer ;
  - **compte existant** : on envoie le mail « vous avez déjà un compte ». La même règle des 60 s s'applique, pour éviter le bombardement d'emails ;
  - **dans tous les cas**, la réponse est `204` et identique.
- **Code de confirmation** :
  - 8 caractères Crockford base32, générés avec `crypto` ;
  - affichés `XXXX-XXXX`, comparés après suppression des tirets et passage en majuscules ;
  - stockés uniquement hachés ;
  - valables 15 min et limités à 10 essais, après quoi le code est invalidé.
- **Jeton de complétion** :
  - opaque, aléatoire, stocké haché ;
  - valable 1 h, consommé uniquement quand la complétion réussit.
- **Complétion** : dans une seule transaction, on crée le compte, on supprime la pré-inscription et on crée la session.
- **Nom d'utilisateur** : 3 à 32 caractères parmi `[a-zA-Z0-9_-]`. Il est conservé tel que saisi, et son unicité ne tient pas compte de la casse (contrainte d'unicité sur sa version normalisée).
- **Mot de passe** :
  - 15 à 128 caractères, sans règle de composition ni liste de blocage en v1 (cf. NIST SP 800-63B rev. 4, §3.1.1.2) ;
  - haché en argon2id (19 MiB de mémoire, 2 itérations, parallélisme de 1, selon l'OWASP Password Storage Cheat Sheet).
- **Session** :
  - jeton opaque, aléatoire, stocké haché, transmis en `Authorization: Bearer` ;
  - expiration glissante de 7 jours, repoussée à chaque utilisation, avec un maximum de 30 jours après la création ;
  - la déconnexion supprime la session.
- **Connexion** : réponse `session/invalid-credentials` unique. Si l'email est inconnu, on hache tout de même un mot de passe fictif pour que le temps de réponse soit comparable.
- **Pas de limitation de débit, pas de blocage de compte, pas de CAPTCHA en v1.** C'est un choix fait en connaissant les risques de bombardement d'emails et de credential stuffing.

### Schéma de données
Tout est en formes normales : pas de JSON ni de colonnes de liste. Clés primaires en UUIDv7 générés par l'application. Suppressions physiques, sans soft delete.

- **Compte** :
  - identifiant, email normalisé (unique) ;
  - nom d'utilisateur tel que saisi, plus sa version normalisée (unique) ;
  - hash du mot de passe ;
  - dates de création et de mise à jour ;
  - une colonne typée par futur champ de profil.
- **Pré-inscription** :
  - identifiant, email normalisé (unique) ;
  - hash du code, date d'expiration du code, nombre d'essais restants ;
  - date du dernier envoi ;
  - hash du jeton de complétion et sa date d'expiration (vides tant que le code n'est pas confirmé) ;
  - date de création.
- **Session** :
  - identifiant, compte (clé étrangère) ;
  - hash du jeton (unique) ;
  - dates de création, de dernière utilisation et d'expiration.
- **Migrations** : versionnées avec `drizzle-kit`.

### Infrastructure
- **Base** : Postgres sur **Neon**, avec Drizzle et un driver qui supporte les transactions interactives. Il faut utiliser le pooler (`pg`) ou le driver WebSocket de Neon, **pas** son driver HTTP.
- **Hébergement** : **Vercel**. L'application est une fonction unique sous Fluid compute, et Vercel détecte automatiquement le point d'entrée NestJS.
- **Previews** : l'intégration Neon–Vercel crée une branche de base par déploiement de preview. `drizzle-kit migrate` s'exécute pendant le build, sur l'URL directe (non poolée) de chaque environnement.
- **Purge** : un Cron Job Vercel (en UTC, chaque nuit) appelle `GET /internal/purge`, protégé par `CRON_SECRET`. Il supprime les pré-inscriptions inactives depuis plus de 7 jours et les sessions expirées. Ni `@nestjs/schedule` ni `@nestjs/locks`.
- **Emails** : `@nestjs/mail`, avec un transport SMTP configuré par variable d'environnement et des templates texte et HTML.
  - L'envoi a lieu pendant la requête. S'il échoue, on annule la transaction et on renvoie `503 mailer/unavailable`.
  - En v1, l'envoi passe par le SMTP Gandi (`mail.gandi.net`, port 465 ou 587) avec une adresse dédiée `no-reply@`. Il faut vérifier pendant le déploiement de test que le SMTP sortant fonctionne depuis Vercel. Sinon, on bascule vers un fournisseur qui propose une API HTTP (Brevo, Resend).
- **Configuration** : `@nestjs/config`, avec les variables `DATABASE_URL`, l'URL directe pour les migrations, `SMTP_URL`, `MAIL_FROM`, `CORS_ORIGINS`, `CRON_SECRET` et `PORT`. Un `.env.example` est versionné.
- **Local** : un `docker-compose` avec Postgres et Mailpit.
- **Observabilité** : logs structurés de Nest et Runtime Logs de Vercel. Les codes, jetons et mots de passe ne sont jamais écrits dans les logs, et les emails y sont masqués (`v***@domaine`).

## Décisions de test

- **Un bon test vérifie un comportement observable** : une réponse HTTP, un mail envoyé, une décision renvoyée par le cœur. Il ne vérifie jamais un détail d'implémentation, comme les appels internes, la structure des tables ou les mocks de services.
- **Deux points d'entrée pour les tests** :
  1. **Le cœur fonctionnel** : tests unitaires de fonctions pures, **sans aucun mock**. On leur passe des données et une date, on vérifie la décision. Ils couvrent :
     - les codes : validité, expiration, épuisement, normalisation de la saisie, alphabet et format ;
     - l'autorisation de renvoi (60 s) ;
     - les sessions : expiration glissante et plafond de 30 jours ;
     - la normalisation de l'email et du nom d'utilisateur ;
     - les règles du mot de passe.
  2. **L'API HTTP**, le point d'entrée principal : tests d'intégration sur l'application Nest complète, avec PGlite (Postgres en mémoire) et un faux transport mail en mémoire, qui capture les mails envoyés pour en extraire les codes. Cas couverts :
     - un test de bout en bout du parcours complet : pré-inscription, lecture du code dans le mail capturé, confirmation, complétion, `GET /accounts/me`, `PATCH /accounts/me`, déconnexion, et vérification que le jeton est bien révoqué ;
     - les cas d'erreur de chaque route, avec leur `code` RFC 9457 ;
     - la non-divulgation : `pre-register` répond de façon identique pour un email connu ou inconnu, et la connexion répond de façon identique pour un email inconnu ou un mauvais mot de passe ;
     - l'atomicité : un échec d'envoi de mail ne laisse aucune pré-inscription modifiée ;
     - la purge : protection par `CRON_SECRET` et suppression des données concernées.
- **Le temps est injecté** (horloge contrôlable), pour tester les expirations sans attendre.
- **Mailpit** sert uniquement au développement local, pas aux tests automatisés.
- **Antériorité** : le repo ne contient encore aucun test métier (seul l'exemple `AppController` existe). Les tests e2e de signups du monorepo `api` (Jest et supertest, numérotés `[CPT-xxx]`) donnent une idée des cas à couvrir, mais pas de la forme à suivre.

## Hors périmètre

- Mot de passe oublié et réinitialisation.
- Changement de mot de passe.
- Changement d'email (nécessite une reconfirmation).
- Suppression de compte (exigence du RGPD, à prévoir dans une prochaine version).
- JWT, jetons de rafraîchissement et validation des sessions par d'autres services (endpoint d'introspection).
- Connexion via un fournisseur tiers (Google, GitHub…).
- Limitation de débit (applicative ou dans un reverse proxy), blocage de compte, CAPTCHA.
- Liste de blocage des mots de passe courants ou ayant fuité (HIBP).
- Rôles, permissions et scopes.
- Historique et journal d'audit des actions.
- Versioning de l'API.
- Fournisseur d'emails transactionnels dédié (on utilise le SMTP Gandi en v1).
- Manifestes Kubernetes et `Dockerfile` de production.
- Migration du front existant vers ce service, assurée par le mainteneur après la v1.
- Reprise des comptes existants (contexte vide).

## Notes complémentaires

- **À vérifier tôt**, idéalement lors d'un premier déploiement du squelette :
  1. `NodeAdapter` fonctionne-t-il sur Vercel ?
  2. Le SMTP Gandi est-il joignable depuis une fonction Vercel ?
  3. `@nestjs/swagger` génère-t-il la doc depuis des schémas Zod ?
- **Risques acceptés en v1** :
  - **Bombardement d'emails** : le délai de 60 s par email en limite seulement une partie, puisqu'il reste possible de viser beaucoup d'adresses différentes.
  - **Credential stuffing** sans aucun frein.
  - **Réputation du domaine** : elle est exposée tant que les mails partent d'une boîte Gandi.
- **Préalables hors code, à la charge du mainteneur** :
  - créer le repo GitHub `identity` et brancher le remote ;
  - renommer le dossier ;
  - créer la base Neon et lier l'intégration Vercel ;
  - créer l'adresse `no-reply@` chez Gandi ;
  - définir les variables d'environnement dans Vercel.
- La configuration des skills de Matt Pocock (`/setup-matt-pocock-skills`) n'est pas terminée, faute de remote GitHub. Une fois le repo créé, il faudra la relancer pour configurer l'outil de tickets, puis publier cette spec en issue si besoin.
