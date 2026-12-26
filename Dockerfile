# ---------- Part 1: build the React app ----------
FROM node:22-slim AS frontend
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend ./
RUN npm run build

# ---------- Part 2: the server that really runs ----------
FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /app/backend
COPY backend/package*.json ./
COPY backend/prisma ./prisma
RUN npm ci --omit=dev
COPY backend/src ./src
COPY --from=frontend /app/frontend/dist /app/frontend/dist
USER node
EXPOSE 4000
# Update the database tables, create admin/demo data if missing, then start.
CMD ["sh", "-c", "node prisma/migrate.js && node prisma/setup.js && exec node src/server.js"]
