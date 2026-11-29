ARG STATIC_BASE=caddy:2-alpine
FROM ${STATIC_BASE}
ARG SOURCE_REVISION
LABEL org.opencontainers.image.title="Pixel Layer Studio" \
      org.opencontainers.image.source="https://github.com/zhangran653/pixel-layer-studio" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.revision="${SOURCE_REVISION}"
# The static server listens on 8080 with an empty capability bounding set.
RUN if [ -n "$(getcap /usr/bin/caddy)" ]; then setcap -r /usr/bin/caddy; fi
WORKDIR /srv
COPY *.html *.md LICENSE ./
COPY src/ ./src/
COPY assets/ ./assets/
COPY docs/ ./docs/
COPY schemas/ ./schemas/
COPY packs/ ./packs/
COPY vendor/ ./vendor/
COPY studies/ ./studies/
COPY skills/ ./skills/
# Preserve previously published asset URLs without duplicating their contents.
COPY deploy/legacy-assets.txt /tmp/legacy-assets.txt
RUN set -eu; while read -r target; do \
      test -f "$target"; ln -s "$target" "${target##*/}"; \
    done < /tmp/legacy-assets.txt; rm /tmp/legacy-assets.txt
USER 65532:65532
EXPOSE 8080
CMD ["caddy", "file-server", "--root", "/srv", "--listen", ":8080"]
