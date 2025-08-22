# Multi-stage build for production optimization
FROM node:22-alpine AS base

# Install dependencies only when needed
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Copy package files
COPY package.json yarn.lock* ./
RUN yarn install --frozen-lockfile

# Production dependencies
FROM base AS production-deps
WORKDIR /app
COPY package.json yarn.lock* ./
RUN yarn install --frozen-lockfile --production

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
RUN apk add --no-cache redis
COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN yarn prisma generate

# Build the application
RUN yarn build

# Production image, copy all the files and run nest
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production

# install wget for healthcheck command
RUN apk add --no-cache wget

# Create a non-root user
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nestjs

# Create and set permissions for the public directory


# Copy the built application
COPY --from=builder --chown=nestjs:nodejs /app/dist ./dist
COPY --from=production-deps --chown=nestjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nestjs:nodejs /app/package.json ./package.json

# Copy Prisma files for migrations
COPY --from=builder --chown=nestjs:nodejs /app/prisma ./dist/prisma
COPY --from=builder --chown=nestjs:nodejs /app/generated ./dist/generated

# Install Prisma CLI globally
RUN yarn global add prisma

# Set ownership of the /app directory to the nestjs user
RUN chown -R nestjs:nodejs /app

# Switch to non-root user
USER nestjs

# Expose the port the app runs on
EXPOSE 3000


# Start the application
# CMD ["node", "dist/src/main.js"]
# Run migrations and start app
CMD ["sh", "-c", "prisma migrate deploy --schema dist/prisma && node dist/src/main.js"]
