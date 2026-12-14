#!/bin/sh
# Applique les migrations Prisma (remplace l'ancien `prisma db push --accept-data-loss`).
# Base existante créée avec `db push` (erreur P3005 « schema is not empty ») :
# on la marque comme étant au niveau de la migration initiale 0_init, puis on applique la suite.
set -u
out=$(npx prisma migrate deploy 2>&1)
status=$?
echo "$out"
if [ $status -ne 0 ]; then
  if echo "$out" | grep -q "P3005"; then
    echo "→ Base existante sans historique de migrations : baseline 0_init"
    npx prisma migrate resolve --applied 0_init && npx prisma migrate deploy
    exit $?
  fi
  exit $status
fi
