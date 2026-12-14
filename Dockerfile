FROM node:24-alpine

ENV NODE_ENV=production \
    PORT=8090

WORKDIR /app

COPY --chown=root:root server.js index.html sw.js manifest.webmanifest ./
COPY --chown=root:root icons ./icons
RUN chmod -R u=rwX,go=rX /app

USER node

EXPOSE 8090

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
