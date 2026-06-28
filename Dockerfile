# syntax=docker/dockerfile:1

###############################################################################
# Stage 1 — build
# Installs the full dependency set (incl. dev deps: next, tailwind, typescript,
# tsx) and produces the optimized Next.js production build in .next.
###############################################################################
FROM node:20-alpine AS builder
WORKDIR /app

# Some Next.js/SWC native bits expect glibc; this shim keeps musl/alpine happy.
RUN apk add --no-cache libc6-compat

# Install deps first so this layer is cached unless the lockfile changes.
COPY package.json package-lock.json ./
RUN npm ci

# NEXT_PUBLIC_* values are inlined into the *client* bundle at build time. Left
# empty by default: with no value, the browser falls back to window.location.origin
# (see src/lib/socket/client.ts), so the app works at whatever host/IP it's served
# from. Set this build arg only once you have a fixed public domain.
ARG NEXT_PUBLIC_API_URL=
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

COPY . .
RUN npm run build

###############################################################################
# Stage 2 — runtime
# Carries only production node_modules + a global tsx (the app's entrypoint is
# executed by tsx, not compiled), the built .next output, and the source files
# the custom server needs at runtime. Build-only deps (typescript, tailwind,
# postcss, eslint, …) never reach this image.
###############################################################################
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

RUN apk add --no-cache libc6-compat

# Production dependencies only, plus tsx — server.ts is run through tsx at
# runtime (it also resolves the "@/" tsconfig path alias used by server code).
COPY package.json package-lock.json ./
RUN npm ci --omit=dev \
 && npm install -g tsx@4.22.4 \
 && npm cache clean --force

# Built assets + the exact files the tsx server touches at runtime.
COPY --from=builder /app/.next ./.next
COPY next.config.mjs tsconfig.json server.ts ./
COPY src ./src

# NEXT_PUBLIC_API_URL is intentionally left unset here: server.ts reads it for the
# Socket.io CORS origin and falls back to "allow all" when absent (origin ?? true).
# Provide it via docker-compose / `-e` once you have a real domain to lock CORS down.
ENV PORT=3000

EXPOSE 3000

CMD ["tsx", "server.ts"]
