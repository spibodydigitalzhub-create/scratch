FROM mcr.microsoft.com/playwright:v1.49.0-jammy
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY server.mjs ./
ENV PORT=8787 NODE_ENV=production
EXPOSE 8787
CMD ["node","server.mjs"]
