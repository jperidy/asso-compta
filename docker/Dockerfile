FROM almalinux:8 AS base
ARG NODE_VERSION=24.22.3
RUN dnf install -y xz openssl \
 && curl -fsSL "https://nodejs.org/dist/v${NODE_VERSION}/node-v${NODE_VERSION}-linux-x64.tar.xz" \
  | tar -xJ -C /usr/local --strip-components=1

FROM base AS build
RUN dnf install -y gcc-toolset-13 make python3.11
WORKDIR /app
COPY package.json package-lock.json prisma.config.mjs ./
COPY prisma prisma
RUN source /opt/rh/gcc-toolset-13/enable && npm_config_python=/usr/bin/python3.11 npm ci --no-audit --no-fund
COPY . .
RUN npm run build \
 && npm prune --omit=dev \
 && node -e "new (require('./node_modules/@prisma/adapter-better-sqlite3/node_modules/better-sqlite3'))(':memory:')"

FROM base
RUN dnf install -y epel-release \
 && curl -fsSL https://oss-binaries.phusionpassenger.com/yum/definitions/el-passenger.repo \
  -o /etc/yum.repos.d/passenger.repo \
 && dnf install -y httpd mod_passenger \
 && dnf clean all
COPY docker/httpd.conf /etc/httpd/conf.d/zz-app.conf
COPY docker/start.sh /usr/local/bin/start.sh
WORKDIR /home/app/application
COPY --from=build /app/package.json /app/app.cjs /app/prisma.config.mjs ./
COPY --from=build /app/build build
COPY --from=build /app/prisma prisma
COPY --from=build /app/node_modules node_modules
RUN useradd --home-dir /home/app --no-create-home app && mkdir -p data public && chown -R app:app /home/app
EXPOSE 80
CMD ["/usr/local/bin/start.sh"]
