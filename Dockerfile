FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
ENV DATABASE_URL="file:/data/masar.db"
RUN npx prisma generate && npm run build

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3000
EXPOSE 3000

RUN mkdir -p /data

CMD ["sh", "-c", "npx prisma db push && npx tsx prisma/seed.ts && npx tsx server/production.ts"]
