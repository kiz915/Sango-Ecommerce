FROM node:24-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS build
# Railway passes a service's variables to the build when they are named here
ARG API_URL BUILD_API_URL SITE_URL SUPABASE_URL IMAGE_HOSTS
ENV API_URL=$API_URL BUILD_API_URL=$BUILD_API_URL SITE_URL=$SITE_URL SUPABASE_URL=$SUPABASE_URL IMAGE_HOSTS=$IMAGE_HOSTS NEXT_TELEMETRY_DISABLED=1
COPY . .
RUN for v in API_URL BUILD_API_URL SITE_URL SUPABASE_URL; do printenv $v | grep -q . || { echo "Set $v for this service"; exit 1; }; done
RUN npm run build && npm prune --omit=dev

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY --from=build --chown=node:node /app/package.json /app/next.config.ts ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/.next ./.next
USER node
EXPOSE 3000
CMD ["node", "node_modules/next/dist/bin/next", "start"]
