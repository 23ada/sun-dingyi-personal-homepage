FROM mirror.ccs.tencentyun.com/library/node:20-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev || true
COPY . .
EXPOSE 3000
CMD ["node", "server.js"]
