# ============================================================
# CAPITAINE EXPRESS - Image Docker pour deploiement en ligne
# ============================================================
# Construit l'appli (frontend) puis lance le serveur en production.
# La base SQLite est stockee dans /data (a monter sur un disque persistant).
# ============================================================

FROM node:20-bookworm-slim

# Outils necessaires a la compilation de better-sqlite3
RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Dependances (en premier pour profiter du cache Docker)
COPY package.json package-lock.json* ./
RUN npm install

# Code source
COPY . .

# Build du frontend
RUN npm run build

# La base de donnees sera dans /data (disque persistant a monter)
ENV NODE_ENV=production
ENV CAPITAINE_DATA_DIR=/data
ENV PORT=3001
ENV HOST=0.0.0.0
VOLUME ["/data"]

EXPOSE 3001

CMD ["node", "server/index.js"]
