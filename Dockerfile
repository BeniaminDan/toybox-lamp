FROM node:22-alpine AS build
RUN apk add --no-cache git
WORKDIR /toy
COPY package.json ./
COPY public/ public/
RUN npm install --no-audit --no-fund

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /toy/public/ /usr/share/nginx/html/
