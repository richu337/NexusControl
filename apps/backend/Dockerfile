FROM node:20-alpine

WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared ./packages/shared
COPY apps/backend ./apps/backend

RUN npm ci --workspace=@nexus/backend --include-workspace-root=true && \
    npm run build --workspace=@nexus/shared && \
    npm run build --workspace=@nexus/backend

ENV NODE_ENV=production
EXPOSE 8787

CMD ["node", "apps/backend/dist/index.js"]
