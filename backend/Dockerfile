FROM node:20-bookworm-slim
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install

COPY prisma ./prisma
RUN npx prisma generate

COPY . .
RUN npm run build

RUN mkdir -p /app/uploads
ENV NODE_ENV=production
EXPOSE 5000

CMD ["sh", "-c", "sh scripts/migrate-deploy.sh && npx prisma db seed && node dist/index.js"]
