#!/usr/bin/env bash
# Installs or updates asso-compta in a cPanel Node.js application:
#   bash install.sh <application root> <public URL> [version]
set -eo pipefail
umask 077

[ $# -ge 2 ] || {
	echo "usage : bash install.sh <dossier de l'application> <adresse publique> [version]" >&2
	exit 2
}
app_dir=$1
url=$2
version=${3:-}
releases=${RELEASES_URL:-https://github.com/jperidy/asso-compta/releases}
if [ -n "$version" ]; then
	base="$releases/download/v$version"
else
	base="$releases/latest/download"
fi

# Provides node
source "$HOME/nodevenv/$app_dir/24/bin/activate"

mkdir -p "$HOME/asso-compta-incoming"
work=$(mktemp -d "$HOME/asso-compta-incoming/XXXXXX")
trap 'rm -rf "$work"' EXIT
cd "$work"

cat >release-key.pem <<'KEY'
@SIGNING_PUB@
KEY
# An installed application only trusts the key it was installed with
if [ -f "$HOME/$app_dir/release-key.pem" ]; then
	cp "$HOME/$app_dir/release-key.pem" release-key.pem
fi

curl -fsSLO "$base/SHA256SUMS"
curl -fsSLO "$base/SHA256SUMS.sig"
node -e '
const { readFileSync } = require("node:fs");
const { verify } = require("node:crypto");
const ok = verify(null, readFileSync("SHA256SUMS"), readFileSync("release-key.pem"), readFileSync("SHA256SUMS.sig"));
process.exit(ok ? 0 : 1);
' || {
	echo "ERREUR : signature invalide, rien n'est installé." >&2
	exit 1
}

archive=$(awk '{print $2}' SHA256SUMS)
[[ $archive =~ ^asso-compta-[0-9][0-9A-Za-z.-]*\.tar\.gz$ ]] || {
	echo "ERREUR : nom d'archive inattendu." >&2
	exit 1
}
if [ -n "$version" ] && [ "$archive" != "asso-compta-$version.tar.gz" ]; then
	echo "ERREUR : la version reçue n'est pas celle demandée." >&2
	exit 1
fi
echo "Téléchargement de $archive"
curl -fSLO --progress-bar "$base/$archive"
sha256sum -c --quiet SHA256SUMS

mkdir new
tar -xzf "$archive" -C new
rm "$archive"
bash new/apply.sh "$app_dir" "$work" "$url"
