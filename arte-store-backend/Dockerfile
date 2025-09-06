FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
# Install all deps (dev needed for Prisma CLI)
RUN npm ci
COPY . .
# Generate Prisma client at build time
RUN npx prisma generate
ENV PORT=4000
EXPOSE 4000
# Push schema on container start, then start API
CMD ["sh","-c","npx prisma db push && node server.js"]
