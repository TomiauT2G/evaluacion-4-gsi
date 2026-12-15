FROM node:22-alpine

# Actualizar paquetes base de Alpine para mitigar CVEs en imagen minimalista
RUN apk upgrade --no-cache

WORKDIR /app

# Copiar aplicacion con propiedad para usuario no privilegiado (UID 1000)
COPY --chown=node:node package.json server.mjs ./

ENV NODE_ENV=production \
    PORT=3000

# Ejecucion estricta como usuario no-root (NIST CM-7 / AC-6)
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1

CMD ["node", "server.mjs"]
