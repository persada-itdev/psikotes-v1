FROM node:26.13.1-slim
WORKDIR /app

# Only the manifests first, so the install layer caches
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/

# Install only the backend workspace's dependencies
RUN npm ci -w frontend --include-workspace-root=false && npm cache clean --force

COPY frontend frontend

WORKDIR /app/frontend
EXPOSE 3000
CMD ["npm", "run", "dev"]