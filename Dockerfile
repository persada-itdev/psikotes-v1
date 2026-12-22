FROM node:26.13.1-slim AS build

WORKDIR /app

COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/

RUN npm ci -w frontend --include-workspace-root=false

COPY frontend/ frontend/

WORKDIR /app/frontend

RUN npm run build


FROM node:26.13.1-slim AS production

WORKDIR /app

RUN npm install -g serve

COPY --from=build /app/frontend/dist ./dist

EXPOSE 3000

CMD ["serve", "-s", "dist", "-l", "3000"]