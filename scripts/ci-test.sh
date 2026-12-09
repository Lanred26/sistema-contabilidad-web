#!/usr/bin/env bash
set -Eeuo pipefail

container="kontara-ci-${RANDOM}-$$"
password="$(openssl rand -hex 32)"

cleanup() {
  docker stop "$container" >/dev/null 2>&1 || true
}
trap cleanup EXIT

docker run --rm --detach \
  --name "$container" \
  --env "MYSQL_ROOT_PASSWORD=$password" \
  --env 'MYSQL_DATABASE=contabilidad_test' \
  --env 'MYSQL_USER=contabilidad_app' \
  --env "MYSQL_PASSWORD=$password" \
  --mount "type=bind,source=$PWD/db/schema.sql,target=/docker-entrypoint-initdb.d/001-schema.sql,readonly" \
  --mount "type=bind,source=$PWD/db/test-database.sql,target=/docker-entrypoint-initdb.d/002-test-database.sql,readonly" \
  --publish '127.0.0.1::3306' \
  mysql:8.4 >/dev/null

export NODE_ENV=test
export PORT=3013
export SESSION_COOKIE_NAME=kontara_ci_session
export SESSION_TTL_HOURS=12
export ENABLE_DEV_SEED=false
export DB_HOST=127.0.0.1
export DB_PORT="$(docker port "$container" 3306/tcp | sed -n 's/.*127\.0\.0\.1:\([0-9]*\).*/\1/p' | head -n 1)"
export DB_NAME=contabilidad_test
export TEST_DB_NAME=contabilidad_test
export DB_USER=contabilidad_app
export DB_PASSWORD="$password"
export E2E_BASE_URL=http://127.0.0.1:3013

if [[ -z "$DB_PORT" ]]; then
  echo 'No se encontró el puerto de MySQL temporal.' >&2
  exit 1
fi

ready=false
for _ in {1..30}; do
  if node -e "const mysql=require('mysql2/promise'); mysql.createConnection({host:process.env.DB_HOST,port:Number(process.env.DB_PORT),user:process.env.DB_USER,password:process.env.DB_PASSWORD,database:process.env.DB_NAME}).then(c=>c.end()).then(()=>process.exit(0)).catch(()=>process.exit(1))"; then
    ready=true
    break
  fi
  sleep 2
done

if [[ "$ready" != true ]]; then
  echo 'MySQL temporal no terminó de iniciar.' >&2
  exit 1
fi

NODE_ENV=production npm run build:frontend
npm test -- --coverage
export ENABLE_DEV_SEED=true
npm run test:e2e
