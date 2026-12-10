FROM nginx:1.27-alpine

# Crear directorio de trabajo y asegurar permisos para usuario no-root
RUN chown -R nginx:nginx /usr/share/nginx/html /var/log/nginx /var/cache/nginx /etc/nginx/conf.d

COPY --chown=nginx:nginx nginx.conf /etc/nginx/nginx.conf
COPY --chown=nginx:nginx src/ /usr/share/nginx/html/

EXPOSE 8080

USER nginx

CMD ["nginx", "-g", "daemon off;"]