ARG STATIC_BASE=caddy:2-alpine
FROM ${STATIC_BASE}
ARG SOURCE_REVISION
LABEL org.opencontainers.image.title="Pixel Layer Studio" \
      org.opencontainers.image.source="https://github.com/zhangran653/pixel-layer-studio" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.revision="${SOURCE_REVISION}"
WORKDIR /srv
COPY *.html *.css *.js *.mjs *.md *.json *.png *.webp *.gif LICENSE ./
COPY packs/ ./packs/
COPY vendor/ ./vendor/
COPY studies/ ./studies/
COPY skills/ ./skills/
USER 65532:65532
EXPOSE 8080
CMD ["caddy", "file-server", "--root", "/srv", "--listen", ":8080"]
