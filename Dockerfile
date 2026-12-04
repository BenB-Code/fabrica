# Image du site Fabrica : nginx, sans droits d'administrateur, qui tend des fichiers.
#
#   docker build -t fabrica .
#   docker run --rm -p 127.0.0.1:8080:8080 fabrica        puis http://localhost:8080
#
# Le site n'a rien à compiler. La première étape rassemble ce qui est publié et
# prépare les copies compressées ; la seconde pose le tout dans l'image servie.
#
# L'étiquette « stable » suit la branche stable de nginx. Pour prendre ses
# correctifs de sécurité : docker compose build --pull, puis docker compose up -d.

# ---- 1. Rassembler le site ---------------------------------------------------
FROM nginx/nginx-unprivileged:stable-alpine-slim AS site
USER root
WORKDIR /site

# La page et les dossiers qu'elle lit : la même liste que tools/lib/site.mjs
COPY index.html ./
COPY css/ css/
COPY js/ js/
COPY data/ data/
COPY assets/ assets/
COPY vendor/ vendor/
COPY docker/fabrica.conf /conf/default.conf

# Des droits de lecture pour le serveur, quel que soit l'ordinateur d'où viennent
# les fichiers. Puis une copie compressée à côté de chaque fichier qui y gagne :
# nginx la sert telle quelle (gzip_static). Elle garde la date de l'original,
# comme nginx le recommande.
RUN find /site /conf -type d -exec chmod 755 {} + \
 && find /site /conf -type f -exec chmod 644 {} + \
 && find /site -type f \( -name '*.html' -o -name '*.css' -o -name '*.js' -o -name '*.json' \
        -o -name '*.svg' -o -name '*.txt' -o -name '*.md' -o -name '*.glb' \) \
        -exec sh -c 'gzip -9 -c "$1" > "$1.gz" && touch -r "$1" "$1.gz"' _ {} \;

# ---- 2. L'image servie -------------------------------------------------------
FROM nginx/nginx-unprivileged:stable-alpine-slim
COPY --from=site /conf/default.conf /etc/nginx/conf.d/default.conf
COPY --from=site /site/ /srv/fabrica/

EXPOSE 8080

# 127.0.0.1 et non « localhost » : dans un conteneur, ce nom peut désigner
# l'adresse IPv6, que nginx n'écoute pas ici.
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/sante || exit 1
