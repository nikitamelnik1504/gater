FROM node:14.15.3-alpine
WORKDIR /app
COPY package.json ./
COPY package-lock.json ./
RUN npm install
COPY ./ ./
EXPOSE 8080
CMD [ "npm", "start", "--no-update-notifier" ]
