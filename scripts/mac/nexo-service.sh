#!/bin/zsh
# Arranca y detiene lo que necesita Nexo.app (LOCAL-APP-001).
# Uso: nexo-service.sh start | stop [pid-del-arranque] | db-start | db-stop
# Base de datos: la nativa si se preparó con setup-postgres.sh (LOCAL-APP-002); si no, Docker.
set -u
REPO=${0:A:h:h:h}
SUPPORT="$HOME/Library/Application Support/Nexo"
PORT=${NEXO_PORT:-3100}
PGDATA_DIR="$SUPPORT/postgres"
PGBIN=/opt/homebrew/opt/postgresql@17/bin
export PATH="$HOME/.local/bin:$HOME/.docker/bin:/usr/local/bin:/opt/homebrew/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
mkdir -p "$SUPPORT/respaldos"
cd "$REPO" || exit 1

# «@@» es el avance que muestra la ventana; «!!», el error.
say() { print -r -- "@@$1"; }
fail() { print -r -- "!!$1"; exit 1; }

# Cierra un servidor de Nexo que haya quedado en el puerto; no toca otros programas.
stop_server() {
  local pid dir
  for pid in $(lsof -nP -tiTCP:$PORT -sTCP:LISTEN); do
    dir=$(lsof -a -p $pid -d cwd -Fn | sed -n 's/^n//p')
    [[ $dir == "$REPO" ]] || return 1
    kill $pid
  done
}

kill_tree() {
  local child
  for child in $(pgrep -P $1); do kill_tree $child; done
  kill $1 2>/dev/null
}

# Huella del código que se compila: si cambia, se vuelve a compilar.
stamp() {
  local paths=(src prisma next.config.ts package-lock.json)
  { git rev-parse HEAD:${^paths}; git diff HEAD -- $paths; git ls-files --others --exclude-standard -- $paths } 2>/dev/null | shasum | cut -d' ' -f1
}

native() { [[ -f "$PGDATA_DIR/PG_VERSION" ]]; }
native_running() { "$PGBIN/pg_ctl" -D "$PGDATA_DIR" status >/dev/null 2>&1; }

start_native() {
  [[ -x "$PGBIN/pg_ctl" ]] || fail "No encontré PostgreSQL. Instálalo con: brew install postgresql@17"
  native_running && return
  say "Encendiendo la base de datos…"
  # PostgreSQL en macOS no arranca sin una configuración regional definida.
  LC_ALL=en_US.UTF-8 "$PGBIN/pg_ctl" -D "$PGDATA_DIR" -l "$SUPPORT/postgres.log" -w start >/dev/null || fail "La base de datos no arrancó (ver $SUPPORT/postgres.log)."
  touch "$SUPPORT/db-iniciada"
}

start_docker() {
  if ! docker info >/dev/null 2>&1; then
    say "Abriendo Docker…"
    open -ga Docker || fail "No encontré Docker Desktop."
    touch "$SUPPORT/docker-iniciado"
    for i in {1..90}; do docker info >/dev/null 2>&1 && break; sleep 1; done
    docker info >/dev/null 2>&1 || fail "Docker no respondió. Ábrelo y vuelve a abrir Nexo."
  fi

  say "Encendiendo la base de datos…"
  [[ -n $(docker compose ps --status running -q db) ]] || touch "$SUPPORT/db-iniciada"
  docker compose up -d --wait db || fail "La base de datos no arrancó."
}

backup() {
  local file="$SUPPORT/respaldos/nexo-$(date +%Y%m%d-%H%M%S).sql"
  if native; then
    "$PGBIN/pg_dump" -h 127.0.0.1 -p 5433 -U nexo -d nexo > "$file"
  else
    docker compose exec -T db pg_dump -U nexo -d nexo > "$file"
  fi
}

start() {
  command -v node >/dev/null || fail "No encontré Node.js."
  stop_server || fail "El puerto $PORT está ocupado por otro programa."

  if native; then
    start_native
  else
    start_docker
  fi

  if [[ ! -d node_modules || package-lock.json -nt node_modules/.package-lock.json ]]; then
    say "Instalando dependencias…"
    npm ci || fail "No pude instalar las dependencias."
  fi

  if ! npm run -s db:status; then
    say "Actualizando la base de datos (primero hago un respaldo)…"
    backup || fail "No pude respaldar la base de datos; no cambié nada."
    npm run -s db:deploy || fail "No pude actualizar la base de datos."
  fi

  local now=$(stamp)
  if [[ ! -f .next/BUILD_ID || $now != $(cat "$SUPPORT/compilado" 2>/dev/null) ]]; then
    say "Preparando Nexo (tras un cambio tarda cerca de un minuto)…"
    npm run -s db:generate && npm run -s build || fail "No pude compilar Nexo."
    print -r -- $now > "$SUPPORT/compilado"
  fi

  say "Abriendo Nexo…"
  print -r -- "##servidor"
  exec node_modules/.bin/next start --hostname localhost --port $PORT
}

stop_db() {
  if native; then
    ! native_running || "$PGBIN/pg_ctl" -D "$PGDATA_DIR" -m fast -w stop >/dev/null
  else
    docker compose stop db
  fi
}

# Solo apaga lo que Nexo encendió.
stop() {
  [[ -n ${1:-} ]] && kill_tree $1
  stop_server
  if [[ -f "$SUPPORT/db-iniciada" ]]; then
    stop_db && rm "$SUPPORT/db-iniciada"
  fi
  if [[ -f "$SUPPORT/docker-iniciado" ]]; then
    [[ -z $(docker ps -q) ]] && docker desktop stop
    rm "$SUPPORT/docker-iniciado"
  fi
}

case ${1:-} in
  start) start ;;
  stop) stop ${2:-} ;;
  # Para desarrollar sin la aplicación (base nativa).
  db-start) native || fail "Prepara antes la base con scripts/mac/setup-postgres.sh"; start_native; rm -f "$SUPPORT/db-iniciada" ;;
  db-stop) native && stop_db; rm -f "$SUPPORT/db-iniciada" ;;
  *) print -u2 "Uso: $0 start|stop|db-start|db-stop"; exit 2 ;;
esac
