FROM node:24-alpine

ENV NODE_ENV=production \
    PORT=8080

WORKDIR /app

COPY --chown=node:node server.js index.html sw.js manifest.webmanifest ./
COPY --chown=node:node icons ./icons

USER node

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
