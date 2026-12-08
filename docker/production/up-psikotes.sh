
#!/usr/bin/env bash

set -euo pipefail

# ============================================================
# Configuration
# ============================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="$SCRIPT_DIR/.env"

DB_COMPOSE="$SCRIPT_DIR/mariadb-compose.yaml"
APP_COMPOSE="$SCRIPT_DIR/psikotes-compose.yaml"

NETWORK_NAME="net-psikotes"
DB_VOLUME="psikotes-db-data"

# ============================================================
# Environment
# ============================================================

if [[ ! -f "$ENV_FILE" ]]; then
    if [[ -f "$SCRIPT_DIR/.env.example" ]]; then
        cp "$SCRIPT_DIR/.env.example" "$ENV_FILE"
        echo "[INFO] Created .env from .env.example"
        echo "[WARN] Configure .env and run again."
    else
        echo "[ERROR] No .env or .env.example found." >&2
    fi
    exit 1
fi

if [[ ! -f "$SCRIPT_DIR/psikotes-dump.sql.template" ]]; then
    echo "[ERROR] Initial SQL seed not found." >&2
    exit 1
fi

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

# ============================================================
# Docker Compose Helpers
# ============================================================

db_compose() {
    docker compose \
        --env-file "$ENV_FILE" \
        -f "$DB_COMPOSE" "$@"
}

app_compose() {
    docker compose \
        --env-file "$ENV_FILE" \
        -f "$APP_COMPOSE" "$@"
}

ensureNetwork() {
    if ! docker network inspect "$NETWORK_NAME" >/dev/null 2>&1; then
        docker network create "$NETWORK_NAME" >/dev/null
        echo "[INFO] Created network: $NETWORK_NAME"
    fi
}

pullDatabase() {
    echo "[INFO] Pulling database images..."
    db_compose pull
}

pullApplication() {
    echo "[INFO] Pulling application images..."
    app_compose pull
}

startDatabase() {
    echo "[INFO] Starting database..."
    db_compose up -d --wait --wait-timeout 300
}

startApplication() {
    echo "[INFO] Starting application..."
    app_compose up -d
}

# ============================================================
# Information
# ============================================================

showDatabaseInfo() {
    echo
    echo "Database"
    echo "--------------------------------------------"
    echo "phpMyAdmin : http://localhost:${PHPMYADMIN_PORT:-3317}"
    echo "MariaDB    : localhost:${MARIADB_PORT:-3306}"
    echo "Database   : ${MARIADB_DATABASE}"
}

showApplicationInfo() {
    echo
    echo "Application"
    echo "--------------------------------------------"
    echo "Frontend : http://localhost:${PSIKOTES_FRONTEND_PORT:-3000}"
    echo "Backend  : http://localhost:${PSIKOTES_BACKEND_PORT:-3005}"
}

showStatus() {
    echo
    echo "============================================================"
    echo "             PERSADA PSIKOTES IS UP"
    echo "============================================================"

    showApplicationInfo
    showDatabaseInfo

    echo
    echo "Initial SQL seed is imported on first database initialization."
    echo "============================================================"
}

# ============================================================
# Installation
# ============================================================

installEverything() {
    echo
    echo "[1/4] Ensuring Docker network..."
    ensureNetwork

    echo "[2/4] Pulling images..."
    pullDatabase
    pullApplication

    echo "[3/4] Starting database..."
    startDatabase

    echo "[4/4] Starting application..."
    startApplication

    showStatus
}

# ============================================================
# Reinstallation
# ============================================================

reinstallDB() {
    echo
    echo "[1/2] Pulling database images..."
    pullDatabase

    echo "[2/2] Recreating database containers..."
    db_compose up -d --force-recreate --wait --wait-timeout 300

    showDatabaseInfo
}

reinstallApp() {
    echo
    echo "[1/2] Pulling application images..."
    pullApplication

    echo "[2/2] Recreating application containers..."
    app_compose up -d --force-recreate

    showApplicationInfo
}

# ============================================================
# Database Reset
# ============================================================

resetDatabase() {
    echo
    echo "[WARNING] This permanently deletes all database records."
    echo "[INFO] The initial SQL seed will run again."
    echo

    read -r -p "Type RESET to continue: " confirmation

    if [[ "$confirmation" != "RESET" ]]; then
        echo "[INFO] Database reset cancelled."
        return
    fi

    echo "[1/4] Stopping database..."
    db_compose down

    echo "[2/4] Removing database volume..."
    docker volume rm "$DB_VOLUME"

    echo "[3/4] Pulling database images..."
    pullDatabase

    echo "[4/4] Starting database and importing seed..."
    startDatabase

    showDatabaseInfo
}

# ============================================================
# Container Management
# ============================================================

stopContainers() {
    echo
    echo "[1/2] Stopping application..."
    app_compose stop

    echo "[2/2] Stopping database..."
    db_compose stop

    echo "[INFO] All containers stopped."
}

startContainers() {
    echo
    echo "[1/2] Starting database..."
    db_compose start

    echo "[2/2] Starting application..."
    app_compose start

    echo "[INFO] All containers started."
}

# ============================================================
# Cleanup
# ============================================================

deleteEverything() {
    echo
    echo "[1/4] Removing application containers..."
    app_compose down --remove-orphans

    echo "[2/4] Removing database containers..."
    db_compose down --remove-orphans

    echo "[3/4] Removing application images..."
    docker image rm -f \
        ghcr.io/persada-itdev/persada-psikotes-backend:0.1.1 \
        ghcr.io/persada-itdev/persada-psikotes-frontend:0.1.1 \
        2>/dev/null || true

    echo "[4/4] Removing database images..."
    docker image rm -f mariadb:latest phpmyadmin:latest \
        2>/dev/null || true

    echo
    echo "============================================================"
    echo " ALL PSIKOTES CONTAINERS AND IMAGES REMOVED"
    echo "============================================================"
    echo "Database volume preserved: $DB_VOLUME"
}

# ============================================================
# Main Menu
# ============================================================

ensureNetwork

while true; do
    echo
    cat <<'EOF'
============================================================
                    PERSADA PSIKOTES
============================================================
1) Install everything (Pull + Start)
2) Delete everything (Containers + Images)
3) Start containers
4) Stop containers
5) Reinstall database (Preserve data)
6) Reinstall application
7) Reset database (Delete data + Reseed)
8) Quit
============================================================
EOF

    read -r -n1 -s -p "Enter your choice: " REPLY
    echo

    case "$REPLY" in
        1) installEverything ;;
        2) deleteEverything ;;
        3) startContainers ;;
        4) stopContainers ;;
        5) reinstallDB ;;
        6) reinstallApp ;;
        7) resetDatabase ;;
        8) break ;;
        *) echo "[WARN] Invalid selection." ;;
    esac
done

echo "[INFO] Goodbye."
