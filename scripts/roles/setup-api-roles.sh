#!/usr/bin/env bash
# Crée ou met à jour, par l'API d'administration d'identity, les rôles dont l'API Ruby a besoin :
# - `member`, marqué par défaut : synthesizers:read/write, generators:read, blueprints:read,
#   members:search ; donné aussi aux comptes existants qui ne l'ont pas ;
# - `admin` : complété de toutes les permissions du catalogue.
# Idempotent : on peut le relancer. Demande l'email et le mot de passe d'un compte qui détient
# roles:manage, roles:read et accounts:read, sans les afficher ; n'affiche aucun jeton.
#
# Usage : bash scripts/roles/setup-api-roles.sh [URL]   (par défaut https://identity.synple.app)
set -euo pipefail
API=${1:-https://identity.synple.app}
MEMBER_PERMISSIONS=(synthesizers:read synthesizers:write generators:read blueprints:read members:search)

read -rp "Email (compte administrateur) : " EMAIL
read -rsp "Mot de passe : " PASSWORD; echo

# Appel à l'API : affiche le corps, échoue sur un statut inattendu.
call() { # call <méthode> <chemin> <statuts acceptés> [corps JSON]
  local method=$1 path=$2 expected=$3 body=${4:-}
  local args=(-s -w '\n%{http_code}' -X "$method" "$API$path")
  [ -n "${ACCESS:-}" ] && args+=(-H "Authorization: Bearer $ACCESS")
  [ -n "$body" ] && args+=(-H 'Content-Type: application/json' -d "$body")
  local response status
  response=$(curl "${args[@]}")
  status=${response##*$'\n'}
  if [[ ! " $expected " == *" $status "* ]]; then
    echo "Échec : $method $path -> $status" >&2
    echo "${response%$'\n'*}" >&2
    exit 1
  fi
  printf '%s' "${response%$'\n'*}"
}
json() { python3 -c "import sys,json;d=json.load(sys.stdin);print($1)"; }

credentials=$(python3 -c 'import json,sys;print(json.dumps({"email":sys.argv[1],"password":sys.argv[2]}))' "$EMAIL" "$PASSWORD")
unset PASSWORD
ACCESS=$(call POST /sessions 201 "$credentials" | json 'd["accessToken"]')
trap 'call DELETE /sessions/current 204 >/dev/null || true' EXIT

# 1. Le catalogue doit déjà contenir les permissions de l'API (identity déployé avec elles).
catalog=$(call GET /permissions 200 | json '" ".join(p["name"] for p in d)')
for permission in "${MEMBER_PERMISSIONS[@]}"; do
  if [[ ! " $catalog " == *" $permission "* ]]; then
    echo "La permission $permission n'est pas dans le catalogue : déployez d'abord identity avec les permissions de l'API." >&2
    exit 1
  fi
done

role_id() { call GET /roles 200 | json "next((r['id'] for r in d if r['name']=='$1'), '')"; }

# 2. Rôle member, par défaut.
MEMBER=$(role_id member)
if [ -z "$MEMBER" ]; then
  MEMBER=$(call POST /roles 201 '{"name":"member","label":"Membre","description":"Utilisateur ordinaire de Synple.","isDefault":true}' | json 'd["id"]')
  echo "Rôle member créé."
else
  call PATCH "/roles/$MEMBER" 200 '{"isDefault":true}' >/dev/null
  echo "Rôle member déjà présent, marqué par défaut."
fi
for permission in "${MEMBER_PERMISSIONS[@]}"; do
  call PUT "/roles/$MEMBER/permissions/$permission" 204 >/dev/null
done
echo "  permissions : ${MEMBER_PERMISSIONS[*]}"

# 3. Rôle admin, complété de tout le catalogue.
ADMIN=$(role_id admin)
if [ -z "$ADMIN" ]; then
  echo "Pas de rôle admin : lancez d'abord pnpm admin:bootstrap." >&2
  exit 1
fi
for permission in $catalog; do
  call PUT "/roles/$ADMIN/permissions/$permission" 204 >/dev/null
done
echo "Rôle admin : $(wc -w <<<"$catalog") permissions."

# 4. member pour les comptes existants qui ne l'ont pas (le marquage par défaut n'est pas rétroactif).
cursor=""; given=0
while :; do
  page=$(call GET "/accounts?limit=100${cursor:+&cursor=$cursor}" 200)
  for id in $(json "' '.join(a['id'] for a in d['items'] if not any(r['name']=='member' for r in a['roles']))" <<<"$page"); do
    call PUT "/accounts/$id/roles/$MEMBER" 204 >/dev/null
    given=$((given + 1))
  done
  cursor=$(json "d['nextCursor'] or ''" <<<"$page")
  [ -z "$cursor" ] && break
done
echo "Rôle member donné à $given compte(s) existant(s)."
echo "Terminé. Les comptes concernés auront leurs nouvelles permissions à leur prochain renouvellement de jeton (5 minutes au plus)."
