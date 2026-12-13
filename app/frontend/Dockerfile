FROM nginx:1.27-alpine

# gettext aporta `envsubst` para renderizar la configuración con variables de entorno.
# wget (busybox) se usa en el HEALTHCHECK.
# Parches de seguridad del sistema base (brotli, OpenSSL, etc.).
RUN apk upgrade --no-cache && apk add --no-cache gettext

# Crear directorios de trabajo y asegurar permisos para usuario no-root.
RUN chown -R nginx:nginx /usr/share/nginx/html /var/log/nginx /var/cache/nginx /etc/nginx/conf.d

# Plantilla de configuración + script de arranque que la renderiza.
COPY --chown=nginx:nginx nginx.conf.template /etc/nginx/nginx.conf.template
COPY --chown=nginx:nginx docker-entrypoint.d/30-render-nginx-conf.sh /docker-entrypoint.d/30-render-nginx-conf.sh
RUN chmod +x /docker-entrypoint.d/30-render-nginx-conf.sh

# Contenido estático
COPY --chown=nginx:nginx src/ /usr/share/nginx/html/

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz > /dev/null 2>&1 || exit 1

USER nginx

# Usamos la config renderizada en /tmp (escribible por el usuario no-root).
CMD ["nginx", "-c", "/tmp/nginx.conf", "-g", "daemon off;"]
