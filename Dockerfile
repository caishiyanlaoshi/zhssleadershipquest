FROM node:22-alpine
WORKDIR /app
COPY package*.json restore.js ./
RUN npm ci --omit=dev
COPY server server
COPY shared shared
COPY public public
RUN mkdir -p data && chown node data
USER node
ENV PORT=3000
EXPOSE 3000
CMD ["node", "server/index.js"]
