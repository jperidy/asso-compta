#!/bin/sh
set -eu
if ! cmp -s package-lock.json node_modules/.installed-lock; then
  npm ci --no-audit --no-fund
  cp package-lock.json node_modules/.installed-lock
fi
npx svelte-kit sync
npx prisma generate
npx prisma migrate deploy
exec npx vite dev --host 0.0.0.0 --port 8080 --strictPort
