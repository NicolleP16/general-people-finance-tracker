# Stage 1: Compilación de la aplicación React con Vite
FROM node:22-alpine AS builder

WORKDIR /app

# Copiar manifiestos e instalar dependencias de forma determinista
COPY package*.json ./
RUN npm ci

# Copiar el código fuente
COPY . .

# Versión visible para la demo (inyectada en build-time para Vite)
ARG APP_VERSION=1.0.0
ENV VITE_APP_VERSION=${APP_VERSION}

# Generar artefactos estáticos en /app/dist
RUN npm run build

# Stage 2: Servidor Nginx ligero para servir el SPA y proxificar /api/
FROM nginx:1.27-alpine

ARG APP_VERSION=1.0.0
ENV APP_VERSION=${APP_VERSION}
ENV BACKEND_URL=http://backend:8000

LABEL org.opencontainers.image.version="${APP_VERSION}"

# Copiar plantilla de Nginx y el build generado
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz >/dev/null || exit 1

CMD ["nginx", "-g", "daemon off;"]