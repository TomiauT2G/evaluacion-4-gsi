FROM nginxinc/nginx-unprivileged:1.27-alpine

# Actualizar paquetes base de Alpine para mitigar CVEs criticos
USER root
RUN apk upgrade --no-cache && \
    chown -R 101:101 /usr/share/nginx/html /etc/nginx/conf.d

COPY --chown=101:101 nginx.conf /etc/nginx/conf.d/default.conf
COPY --chown=101:101 index.html /usr/share/nginx/html/index.html

# Ejecucion estricta como usuario no-root (UID 101 nginx)
USER 101

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
