#!/usr/bin/env bash
# Builds the release archive for glibc 2.28 hosting. Run in almalinux:8:
#   package.sh <source folder> <output folder>
set -eo pipefail

source_dir=$(realpath "$1")
mkdir -p "$2"
out=$(realpath "$2")
key=${SIGNING_PUB:-$source_dir/tools/release/signing.pub}
[ -f "$key" ] || {
	echo "Clé publique absente : $key (voir docs/deployment.md)" >&2
	exit 1
}

dnf install -y -q xz openssl findutils gcc-toolset-13 make python3.11
node_version=$(sed -n 's/^ARG NODE_VERSION=//p' "$source_dir/docker/Dockerfile")
curl -fsSL "https://nodejs.org/dist/v${node_version}/node-v${node_version}-linux-x64.tar.xz" |
	tar -xJ -C /usr/local --strip-components=1

# Build a copy so that the source folder is left untouched
work=$(mktemp -d)
tar -C "$source_dir" --exclude=./node_modules --exclude=./.git --exclude=./build \
	--exclude=./data --exclude=./.env --exclude=./.svelte-kit -cf - . | tar -C "$work" -xf -
cd "$work"
version=$(node -p "require('./package.json').version")

source /opt/rh/gcc-toolset-13/enable
npm_config_python=/usr/bin/python3.11 npm ci --no-audit --no-fund
npm run build
npm prune --omit=dev
node -e "new (require('better-sqlite3'))(':memory:')"

echo "$version" >VERSION
cp "$key" release-key.pem
cp tools/release/apply.sh tools/release/backup-db.mjs .
# The first installation trusts the key embedded in the downloaded script; the copy inside the
# signed archive is the one the application runs to update itself
sed -e "/@SIGNING_PUB@/{r $key" -e 'd}' tools/release/install.sh >install.sh
cp install.sh "$out/install.sh"
tar -czf "$out/asso-compta-$version.tar.gz" \
	VERSION release-key.pem install.sh apply.sh backup-db.mjs package.json app.cjs prisma.config.mjs \
	build prisma node_modules
(cd "$out" && sha256sum "asso-compta-$version.tar.gz" >SHA256SUMS)
