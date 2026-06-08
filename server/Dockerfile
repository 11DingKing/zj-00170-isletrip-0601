FROM node:20-alpine

RUN apk add --no-cache curl

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

RUN mkdir -p /app/data && chmod 777 /app/data

ENV PORT=3001
ENV DB_PATH=/app/data/data.db
ENV NODE_ENV=production

EXPOSE 3001

CMD ["node", "index.js"]
