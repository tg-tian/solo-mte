#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ "$#" -gt 2 ]; then
    echo "Usage: bash scripts/sp-import.sh <scene.zip> [tenantId]"
    exit 1
fi
ZIP_FILE="${1:-}"
if [ -z "$ZIP_FILE" ]; then
    read -rp "Scene zip path: " ZIP_FILE
fi
if [ ! -f "$ZIP_FILE" ]; then
    echo "Error: scene zip does not exist: $ZIP_FILE"
    exit 1
fi
for command in unzip jq curl docker; do
    command -v "$command" >/dev/null 2>&1 || { echo "Error: $command is required"; exit 1; }
done

DOCKER_MYSQL="mte-mysql"
DB_USER="root"
DB_PASS="3edc@WSX!QAZ"
DB_NAME="lowcodeDemo"
BACKEND_URL="${SOLO_BACKEND_URL:-http://127.0.0.1:8080}/scenes/import"
EXTRACT_DIR="$(mktemp -d)"
trap 'rm -rf -- "$EXTRACT_DIR"' EXIT
unzip -q "$ZIP_FILE" -d "$EXTRACT_DIR"
SCENE_JSON="$EXTRACT_DIR/scene.json"
if [ ! -f "$SCENE_JSON" ]; then
    echo "Error: scene.json must exist at the root of the zip"
    exit 1
fi
jq empty "$SCENE_JSON"

# A legacy package with only userId requires an explicit, verified tenant.
TARGET_TENANT_ID="${2:-${SOLO_TENANT_ID:-}}"
SCENE_TENANT="$(jq -r '.tenantId // empty' "$SCENE_JSON")"
MANIFEST_TENANT=""
if [ -f "$EXTRACT_DIR/manifest.json" ]; then
    MANIFEST_TENANT="$(jq -r '.tenantId // empty' "$EXTRACT_DIR/manifest.json")"
fi
TARGET_TENANT_ID="${TARGET_TENANT_ID:-${SCENE_TENANT:-$MANIFEST_TENANT}}"
if ! [[ "$TARGET_TENANT_ID" =~ ^[1-9][0-9]{0,18}$ ]] ||
   [[ "${#TARGET_TENANT_ID}" == 19 && "$TARGET_TENANT_ID" > 9223372036854775807 ]]; then
    echo "Error: provide a valid tenantId in the package, as the second argument or via SOLO_TENANT_ID"
    exit 1
fi
for id in "$SCENE_TENANT" "$MANIFEST_TENANT" "$(jq -r '.domainInfo.tenantId // empty' "$SCENE_JSON")"; do
    if [[ -n "$id" && "$id" != "$TARGET_TENANT_ID" ]]; then
        echo "Error: tenantId in the package does not match the target tenant"
        exit 1
    fi
done

echo "Import scene for tenant: $TARGET_TENANT_ID"
TABLE_COUNT=$(docker exec -i "$DOCKER_MYSQL" mysql -N -B -u "$DB_USER" -p"$DB_PASS" -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = '$DB_NAME';")
if [ "$TABLE_COUNT" -eq 0 ]; then
    SQL_FILE="$EXTRACT_DIR/sql/lowcodeDemo.sql"
    if [ ! -f "$SQL_FILE" ]; then
        mapfile -t SQL_FILES < <(find "$EXTRACT_DIR" -type f -name '*.sql')
        if [ "${#SQL_FILES[@]}" -ne 1 ]; then
            echo "Error: a fresh database requires sql/lowcodeDemo.sql or exactly one schema SQL file"
            exit 1
        fi
        SQL_FILE="${SQL_FILES[0]}"
    fi
    docker exec -i "$DOCKER_MYSQL" mysql -u "$DB_USER" -p"$DB_PASS" "$DB_NAME" < "$SQL_FILE"
else
    echo "Existing database detected; schema/data import skipped ($TABLE_COUNT tables)."
fi

docker exec -i "$DOCKER_MYSQL" mysql -u "$DB_USER" -p"$DB_PASS" "$DB_NAME" < "$SCRIPT_DIR/sql/tenant-resources.sql"
docker exec -i "$DOCKER_MYSQL" mysql -u "$DB_USER" -p"$DB_PASS" "$DB_NAME" < "$SCRIPT_DIR/sql/area-root-nullable.sql"
HTTP_RESPONSE=$(curl -sS --connect-timeout 10 --max-time 300 -w "\n%{http_code}" -X POST \
    -F "file=@$ZIP_FILE" --form-string "tenantId=$TARGET_TENANT_ID" "$BACKEND_URL")
HTTP_BODY=$(echo "$HTTP_RESPONSE" | sed '$d')
HTTP_CODE=$(echo "$HTTP_RESPONSE" | tail -n1)
if [ "$HTTP_CODE" != 200 ]; then
    echo "Error: import failed (HTTP $HTTP_CODE): $HTTP_BODY"
    exit 1
fi
SCENE_ID="$(jq -er '.sceneId' <<< "$HTTP_BODY")"
if [[ "$(jq -r '.status' <<< "$HTTP_BODY")" == "1" ]]; then
    echo "Activated published scene $SCENE_ID for tenant $TARGET_TENANT_ID. Refresh IDE."
else
    echo "Imported draft $SCENE_ID for tenant $TARGET_TENANT_ID. Publish it before using it in IDE."
fi
