# Build context is the REPO ROOT (workspace installs need the root
# package-lock.json): docker build -f apps/web/Dockerfile .
FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
RUN npm ci
COPY apps/web ./apps/web
ARG VITE_API_URL=http://localhost:4000
ENV VITE_API_URL=$VITE_API_URL
WORKDIR /app/apps/web
RUN npm run build && npm install -g serve && chown -R node:node /app
USER node
EXPOSE 5173
CMD ["serve", "-s", "dist", "-l", "5173"]
