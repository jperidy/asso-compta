#!/usr/bin/env bash
# Installs an unpacked, already verified release: backup, swap, migrate, restart, check.
# The previous code is restored on failure; the database is not.
#   apply.sh <application root> <work folder holding new/> <public URL>
set -eo pipefail
umask 077

app="$HOME/$1"
work=$2
url=$3
new="$work/new"
backups="$HOME/asso-compta-backups"
items=(build prisma package.json app.cjs prisma.config.mjs release-key.pem install.sh VERSION)

fail() {
	echo "ERREUR : $*" >&2
	exit 1
}

# cPanel gives its variables to the application only, not to this shell: ask CloudLinux for them.
# Prints nothing on a host without cPanel.
cpanel_database_url() {
	command -v cloudlinux-selector >/dev/null || return 0
	cloudlinux-selector get --json --interpreter nodejs 2>/dev/null | APP=$1 node -e '
try {
	const { available_versions } = JSON.parse(require("fs").readFileSync(0, "utf8"));
	for (const { users } of Object.values(available_versions))
		for (const { applications } of Object.values(users ?? {})) {
			const url = applications?.[process.env.APP]?.env_vars?.DATABASE_URL;
			if (url) process.stdout.write(url);
		}
} catch {
	// An unexpected answer: .env is then the only source
}
' || true
}

source "$HOME/nodevenv/$1/24/bin/activate"
cd "$app" || fail "dossier $app absent (créer l'application dans cPanel)"
# cPanel only creates this link on its first "npm install", which is never run here
if [ ! -e node_modules ] && [ ! -L node_modules ]; then
	mkdir -p "$HOME/nodevenv/$1/24/lib/node_modules"
	ln -s "$HOME/nodevenv/$1/24/lib/node_modules" node_modules
fi
[ -L node_modules ] || fail "$app/node_modules doit être un lien vers nodevenv (supprimer ce dossier)"
if [ -z "${DATABASE_URL:-}" ]; then
	database=$(cpanel_database_url "$1")
	if [ -n "$database" ]; then export DATABASE_URL="$database"; fi
fi
[ -n "${DATABASE_URL:-}" ] || [ -f .env ] ||
	fail "DATABASE_URL introuvable : la saisir dans les variables cPanel de l'application ou dans $app/.env"
modules=$(readlink -f node_modules)

installed=$(cat VERSION 2>/dev/null || true)
target=$(cat "$new/VERSION")
if [ "$installed" = "$target" ]; then
	echo "Version $target déjà installée."
	exit 0
fi
# Migrations only go forward
if [ -n "$installed" ] && [ "$(printf '%s\n' "$installed" "$target" | sort -V | tail -1)" != "$target" ]; then
	fail "la version $target est plus ancienne que la version installée ($installed)"
fi

rm -rf "$modules.next" "$modules.previous"
mv "$new/node_modules" "$modules.next"
mkdir "$work/previous"

backup="$backups/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$backup"
node "$new/backup-db.mjs" "$backup"
if [ -d data ]; then tar -czf "$backup/data.tar.gz" data; fi
echo "Sauvegarde : $backup"

restart() {
	mkdir -p tmp
	touch tmp/restart.txt
}

rollback() {
	trap - ERR
	echo "Échec : retour au code précédent. La base n'est PAS restaurée, voir $backup." >&2
	for item in "${items[@]}"; do
		rm -rf "${app:?}/$item"
		if [ -e "$work/previous/$item" ]; then mv "$work/previous/$item" .; fi
	done
	if [ -d "$modules.previous" ]; then
		rm -rf "$modules"
		mv "$modules.previous" "$modules"
	fi
	restart
	exit 1
}
trap rollback ERR

for item in "${items[@]}"; do
	if [ -e "$item" ]; then mv "$item" "$work/previous/"; fi
	mv "$new/$item" .
done
mv "$modules" "$modules.previous"
mv "$modules.next" "$modules"

node node_modules/prisma/build/index.js migrate deploy
restart
# Passenger may take up to 10 s to notice restart.txt: asking sooner would test the old process
sleep "${RESTART_DELAY:-15}"

status=000
for _ in 1 2 3 4 5 6 7 8 9 10; do
	status=$(curl -sSL -m 30 -o /dev/null -w '%{http_code}' "$url" || true)
	[ "$status" = 200 ] && break
	sleep 6
done
if [ "$status" != 200 ]; then
	echo "L'application répond $status." >&2
	rollback
fi

trap - ERR
rm -rf "$modules.previous"
# Keep the last 5 installation backups
ls -1d "$backups"/*/ | head -n -5 | xargs -r rm -rf
echo "Version $target installée."
