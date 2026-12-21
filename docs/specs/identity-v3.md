# Spec : service `identity` (v3) — mot de passe oublié

Cette spec complète [la v1](identity-v1.md) et [la v2](identity-v2.md). Tout ce qu'elle ne mentionne pas reste tel que ces deux specs le décrivent.

## Problème

Une personne qui a oublié son mot de passe ne peut plus se connecter : ni la v1 ni la v2 ne lui permettent de le réinitialiser (v1, « Hors périmètre »). Sa seule issue est de demander à un opérateur une intervention en base.

## Solution

`identity` permet de réinitialiser le mot de passe en deux appels, sans être connecté :

1. la personne donne son email et reçoit, si un compte l'utilise, un **code de réinitialisation** par mail, au même format que le code de confirmation de l'inscription ;
2. elle renvoie l'email, le code et un nouveau mot de passe. Le mot de passe est remplacé, toutes ses sessions sont fermées, et elle est connectée avec une nouvelle session.

Le parcours repose sur un code à saisir, et non sur un lien : `identity` n'a pas à connaître l'URL d'un front, et le même parcours servira tel quel à une éventuelle application mobile.

## User stories

### Demande

1. En tant qu'utilisateur qui a oublié son mot de passe, je veux recevoir un code par mail en donnant seulement mon email, afin de pouvoir le réinitialiser sans être connecté.
2. En tant qu'utilisateur, je veux que la demande réponde de la même façon que mon email ait un compte ou non, afin que personne ne puisse savoir si j'ai un compte.
3. En tant que personne dont l'email n'a pas de compte, je ne veux recevoir aucun mail quand quelqu'un demande une réinitialisation avec mon adresse, afin de ne pas être sollicité par des demandes qui ne me concernent pas.
4. En tant qu'utilisateur, je veux pouvoir redemander un code si je n'ai pas reçu le premier, et que le nouveau code remplace l'ancien.
5. En tant qu'utilisateur, je veux que deux demandes à moins de 60 s d'intervalle n'envoient qu'un seul mail, afin que personne ne puisse bombarder ma boîte.
6. En tant qu'utilisateur, je veux que le code expire au bout de 15 minutes et ne supporte que 10 essais, afin qu'un code oublié dans une boîte mail ou attaqué par force brute ne reste pas exploitable.

### Réinitialisation

7. En tant qu'utilisateur qui a reçu un code, je veux envoyer mon email, ce code et un nouveau mot de passe en un seul appel, afin de terminer la réinitialisation.
8. En tant qu'utilisateur, je veux que mon nouveau mot de passe suive les mêmes règles qu'à l'inscription (15 à 128 caractères, sans règle de composition), et pouvoir reprendre l'ancien si je le souhaite.
9. En tant qu'utilisateur, je veux qu'un mot de passe refusé ne me coûte ni mon code ni un essai, afin qu'une faute de frappe ne m'oblige pas à redemander un code.
10. En tant qu'utilisateur, je veux un message distinct selon que le code est faux, expiré ou épuisé, afin de savoir s'il faut le ressaisir ou en demander un autre.
11. En tant qu'utilisateur, je veux que la réinitialisation ferme toutes mes sessions, afin de reprendre la main si quelqu'un d'autre utilisait mon compte. Les JWT déjà émis restent valables jusqu'à leur expiration, soit 5 minutes au plus.
12. En tant qu'utilisateur, je veux être connecté dès que la réinitialisation réussit, afin de ne pas retaper le mot de passe que je viens de choisir.
13. En tant qu'utilisateur, je veux recevoir un mail qui m'informe que mon mot de passe a été changé, afin de réagir si ce n'est pas moi.

### Exploitation

14. En tant qu'opérateur, je veux que les demandes expirées soient purgées chaque nuit, avec les pré-inscriptions et les sessions expirées, afin de ne pas conserver de données inutiles.
15. En tant qu'opérateur, je veux que les logs ne contiennent jamais le code ni le mot de passe, et que les emails y soient masqués, comme pour le reste du service.

## Décisions d'implémentation

### Périmètre et responsabilités

- Ce lot ne concerne que le **mot de passe oublié**. Le changement de mot de passe par un utilisateur connecté reste hors périmètre.
- Il ne touche qu'`identity`. Les écrans du front viendront dans un second temps.

### Architecture

- Une nouvelle feature `src/features/password-resets/`, organisée comme `registrations` :
  - `core/processes/` : `requestReset.process.ts` et `completeReset.process.ts`, purs ;
  - `core/data/` : le type de la demande, les effets et `Constants.ts` ;
  - `shell/` : la table Drizzle, le contrôleur et ses DTO Zod, les deux mails, `effect.ts` et le service.
- Les effets sur le compte (nouveau hash) et sur les sessions (suppression de toutes les sessions du compte, ouverture d'une nouvelle) sont délégués à `runAccountsEffect` et `runSessionsEffect`, comme le fait déjà la complétion de l'inscription. Le processus réutilise les helpers purs de `sessions` (`openSession`).
- Le helper du code de confirmation (génération, format `XXXX-XXXX`, normalisation, hachage) quitte `registrations/core/shared/confirmationCode.ts` pour `features/shared/core/shared/`, afin que les deux features l'importent du même endroit.
- Chaque feature garde ses propres constantes (durée de validité, nombre d'essais, délai entre deux envois), même quand leurs valeurs sont identiques.

### Contrat d'API

**Routes ajoutées**

| Méthode et route | Authentification | Entrée | Sortie |
|---|---|---|---|
| `POST /password-resets` | aucune | `{ email }` | `204` dans tous les cas, sauf si le mail n'a pas pu partir : `503 mailer/unavailable` |
| `POST /password-resets/completion` | aucune | `{ email, code, password }` | `201 { refreshToken, refreshExpiresAt, accessToken, accessExpiresAt }`, comme `POST /sessions` |

**Nouveaux codes d'erreur** (RFC 9457), tous en `400` :

- `password-reset/invalid-code` : code faux, ou email sans compte, ou compte sans demande en cours. Le même code d'erreur couvre les trois cas, pour ne rien révéler.
- `password-reset/code-expired` : le code a dépassé ses 15 minutes.
- `password-reset/code-exhausted` : les 10 essais sont épuisés.

Un mot de passe hors des règles est refusé par la validation du DTO (`request/invalid`, avec le schéma `passwordDto` déjà utilisé par l'inscription), avant toute lecture de la demande.

### Règles métier

- **Normalisation de l'email** : celle de la v1.
- **Demande**, avec une seule demande en cours par compte :
  - **email sans compte**, y compris une pré-inscription en cours : on ne fait rien et on n'envoie aucun mail ;
  - **compte sans demande en cours** : on crée la demande, on génère un code et on envoie le mail « voici votre code de réinitialisation » ;
  - **demande en cours** : on génère un nouveau code (l'ancien est invalidé), on remet le compteur d'essais à zéro, on repousse l'expiration et on envoie le mail. Si le dernier envoi date de moins de 60 s, on répond `204` sans rien changer ni envoyer ;
  - **dans tous les cas**, la réponse est `204` et identique. Si le mail ne part pas, on répond `503 mailer/unavailable` et rien n'est enregistré, comme à l'inscription ;
  - aucune autre limitation de débit.
- **Code de réinitialisation** : mêmes règles que le code de confirmation de la v1 :
  - 8 caractères Crockford base32, générés avec `crypto`, affichés `XXXX-XXXX`, comparés après suppression des tirets et passage en majuscules ;
  - stocké uniquement haché ;
  - valable 15 minutes et limité à 10 essais. Un essai n'est décompté que si le code est faux. Après le dixième échec, le code est invalidé.
- **Réinitialisation**, dans une seule transaction :
  - on vérifie la demande et le code ;
  - on remplace le hash du mot de passe (argon2id, paramètres de la v1) ;
  - on supprime toutes les sessions du compte ;
  - on ouvre une nouvelle session et on émet un JWT d'accès, selon les règles de la v2 ;
  - on supprime la demande.
- **Notification** : après la transaction, on envoie le mail « votre mot de passe a été modifié ». S'il ne part pas, on écrit une erreur dans les logs et la réinitialisation reste acquise : on répond quand même `201`.
- **Ce qui met fin à une demande** : sa réussite, son expiration ou l'épuisement de ses essais. Une connexion réussie avec l'ancien mot de passe ne l'annule pas.
- **Suppression du compte** : la demande disparaît avec lui (clé étrangère en cascade).

### Mails

Deux mails en français, sur le gabarit `mailing/layout.ts`, **sans aucun lien** vers un front :

- **Code de réinitialisation** : le code au format `XXXX-XXXX`, sa durée de validité de 15 minutes, et « si vous n'êtes pas à l'origine de cette demande, ignorez ce message : votre mot de passe reste inchangé ».
- **Mot de passe modifié** : la date et l'heure du changement, « toutes vos sessions ont été fermées », et « si vous n'êtes pas à l'origine de ce changement, faites tout de suite une nouvelle demande de réinitialisation ».

### Schéma de données

- **Demande de réinitialisation** (table `password_resets`), une ligne par demande en cours :
  - identifiant (UUIDv7) ;
  - compte (clé étrangère **unique**, `ON DELETE CASCADE`) ;
  - hash du code, date d'expiration du code, nombre d'essais restants ;
  - date du dernier envoi ;
  - date de création.
- Pas d'email dans cette table : on retrouve la demande par le compte.
- Une nouvelle demande réécrit la ligne du compte (upsert sur le compte). Une réinitialisation réussie la supprime.
- **Migration** versionnée avec `drizzle-kit`.

### Purge

La purge nocturne (`GET /internal/purge`) supprime aussi les demandes dont le code a expiré. Une demande aux essais épuisés reste jusqu'à son expiration, soit 15 minutes au plus, ce qui ne gêne pas : une nouvelle demande la remplace.

### Observabilité

Le code, le mot de passe et son hash ne sont jamais écrits dans les logs. Les emails y sont masqués, comme ailleurs.

## Décisions de test

Les principes de la v1 s'appliquent : on vérifie des comportements observables, le cœur est testé sans mock, l'API par des tests HTTP sur l'application complète (PGlite, mailbox en mémoire, horloge contrôlable).

- **Cœur fonctionnel** :
  - demande : compte sans demande, email sans compte, demande en cours de plus de 60 s (nouveau code, compteur remis à zéro), demande en cours de moins de 60 s (rien ne change) ;
  - réinitialisation : code faux (un essai décompté), code expiré, code épuisé au dixième échec, absence de demande, succès (nouveau hash, suppression des sessions, nouvelle session, suppression de la demande) ;
  - purge : les demandes expirées sont retenues, les autres non.
- **API HTTP** :
  - parcours complet : demande, lecture du code dans la mailbox, réinitialisation, réception des jetons, connexion avec le nouveau mot de passe, refus de l'ancien, réception du mail de notification ;
  - non-divulgation : même `204` pour un email inconnu, sans mail envoyé ; même `password-reset/invalid-code` pour un email inconnu et pour un code faux ;
  - les sessions ouvertes avant la réinitialisation ne permettent plus de renouveler le JWT ;
  - un mot de passe hors des règles donne `request/invalid` sans consommer d'essai : le bon code fonctionne ensuite ;
  - la règle des 60 s (horloge avancée) et le remplacement du code ;
  - un échec d'envoi du code donne `503 mailer/unavailable` ; un échec d'envoi de la notification n'empêche pas le `201`.

## Hors périmètre

- Changement de mot de passe par un utilisateur connecté.
- Écrans du front.
- Réinitialisation par lien.
- Limitation de débit, CAPTCHA et blocage de compte.
- Envoi des mails après la réponse (`waitUntil`) pour masquer l'existence d'un compte.
- Liste de révocation des JWT : ceux émis avant la réinitialisation restent valables 5 minutes au plus.
- Les points « hors périmètre » de la v1 et de la v2 qui ne sont pas traités ici le restent.

## Notes complémentaires

- **Risques acceptés** :
  - **Existence d'un compte révélée par la demande** : un email qui a un compte se distingue d'un email inconnu par le temps de réponse (l'aller-retour SMTP n'a lieu que pour lui), et par un `503` quand le SMTP est en panne. Le fermer demanderait d'envoyer le mail après la réponse, une mécanique que le projet n'a pas encore.
  - **Pas de limitation de débit** : un attaquant peut tenter 10 codes par code émis, et obtenir un nouveau code toutes les 60 s. Sur un espace de 32⁸ codes, cela reste négligeable.
  - **Bombardement d'emails** : la règle des 60 s le limite par compte, mais pas sur un grand nombre de comptes.
  - **JWT encore valables** : une personne qui avait volé une session garde son JWT jusqu'à 5 minutes après la réinitialisation.
- **Livraison**, après relecture de cette spec :
  1. déplacement du helper du code de confirmation vers `features/shared/core/shared/` ;
  2. feature `password-resets` avec sa migration, ses mails et ses tests ;
  3. ajout des demandes expirées à la purge ;
  4. mise à jour du README. La doc OpenAPI suit les DTO.
