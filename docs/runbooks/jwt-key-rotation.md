# Runbook : rotation de la clé de signature des JWT

Les JWT d'accès sont signés avec la clé Ed25519 de `JWT_SIGNING_KEY`. Les services les vérifient avec les clés publiques de `GET /.well-known/jwks.json`, qu'ils gardent en cache jusqu'à 5 minutes (`Cache-Control: max-age=300`), et rechargent quand ils rencontrent un `kid` inconnu.

Une rotation se fait sans coupure, en publiant l'ancienne clé publique le temps que les JWT qu'elle a signés expirent.

## Quand

- **Fuite de la clé privée** (variable exposée, dépôt, log) : immédiatement. Dans ce cas, on saute l'étape de transition : on ne publie **pas** l'ancienne clé, et tous les JWT en cours sont refusés. Les utilisateurs en obtiennent un nouveau avec leur refresh token, sans se reconnecter.
- **Rotation périodique** : à la fréquence choisie par l'équipe.

## Étapes, pour un environnement (Production ou Preview)

1. Générer une clé :

   ```bash
   pnpm jwt:generate-key
   ```

   La commande affiche la nouvelle `JWT_SIGNING_KEY`, et en commentaire sa partie publique (à garder pour la prochaine rotation).

2. Dans Vercel, pour l'environnement concerné :
   - copier la partie **publique** de la clé actuelle dans `JWT_PREVIOUS_PUBLIC_KEY`. Si on ne l'a plus, la retrouver dans `/.well-known/jwks.json` (l'objet de la clé, sans `alg` ni `use`) ;
   - remplacer `JWT_SIGNING_KEY` par la nouvelle clé.

3. Redéployer : Vercel fige les variables dans chaque déploiement.

4. Vérifier que `/.well-known/jwks.json` publie deux clés, la nouvelle en premier.

5. Attendre au moins **10 minutes** : 5 minutes de vie d'un JWT, plus 5 minutes de cache du JWKS chez les services.

6. Supprimer `JWT_PREVIOUS_PUBLIC_KEY` dans Vercel et redéployer. `/.well-known/jwks.json` ne publie plus que la nouvelle clé.

## Points d'attention

- La clé de production n'existe que dans l'environnement Production de Vercel. Ne jamais la copier dans Preview ni en local.
- `JWT_PREVIOUS_PUBLIC_KEY` ne doit contenir que la partie publique : la configuration refuse une clé qui contient `d`.
