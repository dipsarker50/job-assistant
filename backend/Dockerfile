FROM node:24-alpine AS build
WORKDIR /app
RUN apk add --no-cache openssl && npm install -g pnpm@11.5.1 && npm cache clean --force
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# The download store is deleted in the same step to keep the build small.
RUN pnpm install --frozen-lockfile && rm -rf /root/.local/share/pnpm /root/.cache
COPY . .
RUN pnpm run build && CI=true pnpm prune --prod --ignore-scripts && rm -rf /root/.local/share/pnpm /root/.cache

# One image for both the API and the one-time database update (see compose.yaml).
FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
RUN apk add --no-cache openssl
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json prisma.config.ts ./
COPY prisma ./prisma
USER node
EXPOSE 4000
CMD ["node", "dist/main.js"]
