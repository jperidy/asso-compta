#!/bin/sh
set -eu
mkdir -p "$DATA_DIR"
chown -R app:app "$DATA_DIR"
su app -s /bin/sh -c 'cd /home/app/application && PATH=/usr/local/bin:$PATH npx prisma migrate deploy'
exec /usr/sbin/httpd -DFOREGROUND
