#!/bin/zsh
# Prepara un PostgreSQL nativo para Nexo y copia los datos de la base de Docker (LOCAL-APP-002).
# La base de Docker no se modifica. Se puede volver a ella restaurando el puerto 5432 en .env
# y moviendo la carpeta «postgres» de Application Support.
set -eu
setopt pipefail
REPO=${0:A:h:h:h}
SUPPORT="$HOME/Library/Application Support/Nexo"
DATA="$SUPPORT/postgres"
PGBIN=/opt/homebrew/opt/postgresql@17/bin
export PATH="$HOME/.docker/bin:/usr/local/bin:/opt/homebrew/bin:$PATH"
cd "$REPO"

[[ ! -e $DATA ]] || { print -u2 "Ya existe $DATA; no cambié nada."; exit 1; }
[[ -x $PGBIN/initdb ]] || brew install postgresql@17
mkdir -p "$SUPPORT/respaldos"

docker_started=
if ! docker info >/dev/null 2>&1; then
  open -ga Docker
  docker_started=1
  for i in {1..90}; do docker info >/dev/null 2>&1 && break; sleep 1; done
fi
db_started=
[[ -n $(docker compose ps --status running -q db) ]] || db_started=1
docker compose up -d --wait db

backup="$SUPPORT/respaldos/nexo-docker-$(date +%Y%m%d-%H%M%S).sql"
docker compose exec -T db pg_dump -U nexo -d nexo --no-owner > "$backup"

# Si algo falla, se quita la base a medio crear para poder repetir.
done_ok=
cleanup() {
  [[ -n $done_ok ]] && return
  "$PGBIN/pg_ctl" -D "$DATA" -m fast stop >/dev/null 2>&1 || true
  rm -rf "$DATA"
}
trap cleanup EXIT

LC_ALL=en_US.UTF-8 "$PGBIN/initdb" -D "$DATA" -U nexo --auth=trust -E UTF8 --locale=en_US.UTF-8 >/dev/null
# Solo escucha en este Mac, en un puerto distinto al de Docker.
cat >> "$DATA/postgresql.conf" <<'CONF'

listen_addresses = '127.0.0.1'
port = 5433
unix_socket_directories = ''
CONF
LC_ALL=en_US.UTF-8 "$PGBIN/pg_ctl" -D "$DATA" -l "$SUPPORT/postgres.log" -w start >/dev/null

conn=(-h 127.0.0.1 -p 5433 -U nexo)
"$PGBIN/createdb" $conn nexo
"$PGBIN/createdb" $conn nexo_test
"$PGBIN/psql" $conn -d nexo -q -1 -v ON_ERROR_STOP=1 -f "$backup" >/dev/null

# Comprueba que cada tabla tenga las mismas filas en las dos bases.
count="select table_schema||'.'||table_name, (xpath('/row/c/text()', query_to_xml(format('select count(*) c from %I.%I', table_schema, table_name), false, true, '')))[1] from information_schema.tables where table_type='BASE TABLE' and table_schema not in ('pg_catalog','information_schema') order by 1"
old=$(docker compose exec -T db psql -U nexo -d nexo -At -c "$count")
new=$("$PGBIN/psql" $conn -d nexo -At -c "$count")
[[ $old == $new ]] || { print -u2 "Los conteos no coinciden; no cambié nada."; exit 1; }
print -r -- "Filas copiadas por tabla:"
print -r -- "$new"

sed -i '' -E 's#(@(127\.0\.0\.1|localhost)):5432/#\1:5433/#' .env
"$PGBIN/pg_ctl" -D "$DATA" -m fast -w stop >/dev/null
done_ok=1

[[ -n $db_started ]] && docker compose stop db
if [[ -n $docker_started && -z $(docker ps -q) ]]; then docker desktop stop; fi
print -r -- "Listo. Respaldo en $backup"
